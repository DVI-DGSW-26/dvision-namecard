import { unstable_cache } from "next/cache";
import PDFDocument from "pdfkit";
import satori from "satori";
import sharp from "sharp";
import SVGtoPDF from "svg-to-pdfkit";
import { CARDS_TAG, cardTag } from "@/lib/card-cache";
import { H, W, brandAssetUrls, cardElement, cardFonts, type CardAssets } from "@/lib/card-image";
import type { Lang } from "@/lib/lang";
import { neutralToK } from "@/lib/print-color";
import { mergeTextRuns } from "@/lib/svg-text-runs";

/**
 * 인쇄용 명함 파일 — 실물 명함을 맡길 때 인쇄소·디자이너에게 넘기는 파일입니다.
 *
 * 배치는 서명 PNG 와 같은 cardElement() 를 씁니다. 다른 건 굽는 엔진뿐입니다:
 * PNG 는 next/og 가 픽셀로 굽고, 여기서는 satori 가 내는 SVG(벡터)를 그대로 씁니다.
 * satori 는 글자를 전부 윤곽선(path)으로 바꿔 내보내므로, 받는 쪽에 Pretendard 가
 * 없어도 글자가 바뀌지 않습니다 — 인쇄소가 "아웃라인 처리해서 주세요" 라고 하는 그 상태입니다.
 *
 * 크기 — 캔버스 900x500 이 재단 크기 90x50mm 에 그대로 대응합니다(1px = 0.1mm).
 * card-image.tsx 의 글자 크기를 이 비율로 옮기면 이름 약 12.5pt, 연락처 약 8.5pt,
 * 주소 약 7pt 로, 종이 명함의 보통 크기 안에 들어갑니다.
 *
 * 로고(심볼·워드마크)는 public/brand 의 PNG 라 벡터가 아닙니다. 256px 심볼이 6.4mm
 * 자리에 들어가므로 약 1000dpi 로, 인쇄에 모자라지 않습니다.
 */

export const PRINT_FORMATS = ["pdf", "ai", "svg", "png"] as const;
export type PrintFormat = (typeof PRINT_FORMATS)[number];

export function isPrintFormat(value: string): value is PrintFormat {
  return (PRINT_FORMATS as readonly string[]).includes(value);
}

const MM = 72 / 25.4; // 1mm 를 pt 로
const TRIM_W = 90;
const TRIM_H = 50;
/**
 * 도련(재단 여유) — 사방 1mm, 작업 크기 92x52mm. 국내 명함 인쇄소 대부분의 규격입니다.
 * 명함 바탕이 흰색이라 도련 자리는 비어 있어도 됩니다. 크기만 맞춰서 인쇄소가
 * 파일을 받자마자 "작업 사이즈가 다릅니다" 로 돌려보내지 않게 합니다.
 */
const BLEED = 1;

/**
 * 로고를 직접 받아 data URI 로 넣습니다.
 *
 * satori 에 주소를 그대로 주면 satori 가 받아 가는데, 0.6x 부터 사설·루프백 주소를
 * SSRF 방어로 막아서 로컬(localhost)에서는 파일이 아예 안 만들어집니다. 받는 건 우리
 * 자신의 public/brand 라 막을 이유가 없으니 여기서 받습니다. 결과 SVG 에도 어차피
 * data URI 로 박혀야 인쇄소에서 열립니다.
 */
async function inlineAssets(): Promise<CardAssets> {
  const urls = brandAssetUrls();
  const toDataUri = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`로고를 받지 못했습니다: ${url} (${response.status})`);
    return `data:image/png;base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
  };
  const [symbol, wordmark] = await Promise.all([toDataUri(urls.symbol), toDataUri(urls.wordmark)]);
  return { symbol, wordmark };
}

/**
 * 글자 처리 방식.
 *
 * - outline: 글자를 도형으로 바꿉니다. 받는 쪽 폰트와 상관없이 똑같이 찍혀서 인쇄소 제출용입니다.
 *   대신 글자를 고칠 수 없습니다.
 * - editable: 글자를 글자로 둡니다. Illustrator 에서 문자 도구로 바로 고칠 수 있어
 *   디자이너용입니다. PDF·AI 에는 Pretendard 를 (쓴 글자만) 넣어 두므로 폰트가 없는
 *   컴퓨터에서도 모양은 그대로 보이지만, 글자를 고치려면 Pretendard 가 설치돼 있어야
 *   합니다. SVG 는 폰트를 담을 수 없어 이름만 적힙니다.
 */
export const PRINT_TEXT_MODES = ["outline", "editable"] as const;
export type PrintTextMode = (typeof PRINT_TEXT_MODES)[number];

export function isPrintTextMode(value: string): value is PrintTextMode {
  return (PRINT_TEXT_MODES as readonly string[]).includes(value);
}

/** SVG 는 언어·사람·글자 방식별로 한 번 굽고 캐시합니다. 무효화 규칙은 card.png 와 같습니다. */
async function renderSvg(slug: string, lang: Lang, text: PrintTextMode): Promise<string | null> {
  const element = await cardElement(slug, lang, await inlineAssets());
  if (!element) return null;
  const svg = await satori(element, {
    width: W,
    height: H,
    fonts: await cardFonts(),
    embedFont: text === "outline",
  });
  if (text === "outline") return svg;
  // satori 는 글꼴 이름을 소문자로 적습니다. 설치된 폰트 이름(Pretendard)과 대소문자까지
  // 맞춰야 Illustrator·Figma 가 SVG 를 열 때 대체 폰트로 바꾸지 않습니다.
  return mergeTextRuns(svg).replaceAll('font-family="pretendard"', 'font-family="Pretendard"');
}

const cachedSvg = (slug: string, lang: Lang, text: PrintTextMode) =>
  unstable_cache(() => renderSvg(slug, lang, text), ["card-svg", slug, lang, text], {
    tags: [cardTag(slug), CARDS_TAG],
    revalidate: 60,
  })();

/**
 * PDF 에 넣을 폰트 이름. satori 가 600 으로 적은 글자를 svg-to-pdfkit 은 bold 로 읽습니다.
 * 아웃라인 SVG 에는 <text> 가 없어 이 콜백이 불리지 않습니다.
 */
const PDF_FONT = { regular: "Pretendard", semibold: "Pretendard-SemiBold" };

/**
 * PDF 에 넣는 폰트는 .otf 가 아니라 .ttf 입니다.
 *
 * satori 가 쓰는 .otf(CFF 윤곽)를 pdfkit 에 넣으면 글자를 골라 담는(subset) 단계에서
 * 모양이 깨집니다 — 획이 빠지고 "00" 처럼 같은 글자가 이어지면 둘째 글자가 사라졌습니다
 * (직접 확인함). 같은 Pretendard 의 .ttf(TrueType 윤곽)는 문제가 없어 그걸 씁니다.
 * 글자 폭은 두 파일이 같아서 satori 가 잡은 배치와 어긋나지 않습니다.
 *
 * 받는 방식은 card-image.tsx 의 loadFonts 와 같습니다 — 프로세스당 한 번, 실패하면 비움.
 */
const PRETENDARD_TTF =
  "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@1.3.9/packages/pretendard/dist/public/static/alternative";

let pdfFonts: Promise<[ArrayBuffer, ArrayBuffer]> | null = null;

function loadPdfFonts(): Promise<[ArrayBuffer, ArrayBuffer]> {
  pdfFonts ??= Promise.all([
    fetch(`${PRETENDARD_TTF}/Pretendard-Regular.ttf`).then((r) => r.arrayBuffer()),
    fetch(`${PRETENDARD_TTF}/Pretendard-SemiBold.ttf`).then((r) => r.arrayBuffer()),
  ]).catch((error) => {
    pdfFonts = null;
    throw error;
  }) as Promise<[ArrayBuffer, ArrayBuffer]>;
  return pdfFonts;
}

async function svgToPdf(svg: string, title: string, text: PrintTextMode): Promise<Buffer> {
  // 아웃라인 SVG 에는 글자가 없어 폰트가 필요 없습니다. 5MB 남짓을 괜히 받지 않습니다.
  const fonts = text === "editable" ? await loadPdfFonts() : null;
  const pageW = (TRIM_W + BLEED * 2) * MM;
  const pageH = (TRIM_H + BLEED * 2) * MM;

  const doc = new PDFDocument({
    size: [pageW, pageH],
    margin: 0,
    autoFirstPage: true,
    info: { Title: title, Creator: "dvision-namecard" },
  });

  /*
    재단선 정보. 인쇄소 프로그램(과 Illustrator)이 이 상자를 보고 어디를 자를지 압니다.
    좌표는 PDF 기준(왼쪽 아래 원점)이지만 도련이 사방 같아서 위아래가 뒤집혀도 같습니다.
  */
  const trim = [BLEED * MM, BLEED * MM, (BLEED + TRIM_W) * MM, (BLEED + TRIM_H) * MM];
  // @types/pdfkit 의 페이지 사전 타입에는 상자 키가 없습니다. 값은 PDF 규격 그대로 씁니다.
  const page = doc.page.dictionary.data as Record<string, unknown>;
  page.TrimBox = trim;
  page.BleedBox = [0, 0, pageW, pageH];

  // 쓴 글자만 골라 넣습니다(subset). 한글 전체를 넣으면 파일이 수 MB 가 됩니다.
  if (fonts) {
    doc.registerFont(PDF_FONT.regular, Buffer.from(fonts[0]));
    doc.registerFont(PDF_FONT.semibold, Buffer.from(fonts[1]));
  }

  SVGtoPDF(doc, svg, BLEED * MM, BLEED * MM, {
    fontCallback: (_family, bold) => (bold ? PDF_FONT.semibold : PDF_FONT.regular),
    width: TRIM_W * MM,
    height: TRIM_H * MM,
    // 이게 있어야 바깥 svg 가 width·height 상자에 맞춰 줄어듭니다. 없으면 900 단위 그대로 찍혀 종이 밖으로 나갑니다.
    preserveAspectRatio: "xMidYMid meet",
    colorCallback: (color) => {
      if (!color || !Array.isArray(color[0]) || color[0].length !== 3) return color;
      const k = neutralToK(color[0]);
      return k ? [k, color[1]] : color;
    },
  });

  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

/**
 * 고해상도 PNG — 300dpi 재단 크기(1063x591). 인쇄소가 이미지 파일만 받는 경우용입니다.
 * 서명용 card.png(900x500)는 화면용이라 인쇄하면 글자 가장자리가 흐립니다.
 */
async function svgToPng(svg: string): Promise<Buffer> {
  const dpi = 300;
  const width = Math.round((TRIM_W / 25.4) * dpi);
  return sharp(Buffer.from(svg), { density: (72 * width) / W })
    .resize(width)
    .flatten({ background: "#FFFFFF" })
    .withMetadata({ density: dpi })
    .png()
    .toBuffer();
}

const CONTENT_TYPE: Record<PrintFormat, string> = {
  pdf: "application/pdf",
  // Illustrator 가 "PDF 호환" 으로 저장한 .ai 와 같은 구조입니다. 아래 printFile 주석 참고.
  ai: "application/illustrator",
  svg: "image/svg+xml",
  png: "image/png",
};

/**
 * 인쇄 파일 한 개. 없는 카드면 null.
 *
 * AI 파일 — Illustrator 의 .ai 는 CS 이후로 PDF 를 바탕으로 한 형식이고, Illustrator 는
 * PDF 내용을 .ai 확장자로 받아도 그대로 엽니다. 그래서 .ai 는 위 PDF 와 같은 내용을
 * 확장자만 바꿔 내립니다. 디자이너가 열면 글자·선·로고가 각각 개체로 잡힙니다.
 * 글자를 고쳐야 하면 text = "editable" 로 받습니다(PrintTextMode 주석).
 * (Illustrator 전용 편집 정보 — 레이어 이름 등 — 는 없습니다)
 */
export async function printFile(
  slug: string,
  lang: Lang,
  format: PrintFormat,
  text: PrintTextMode = "outline",
): Promise<{ body: Buffer; contentType: string; filename: string } | null> {
  // PNG 는 픽셀이라 글자 방식이 의미가 없습니다. 캐시를 한 벌로 두려고 outline 으로 고정합니다.
  const mode = format === "png" ? "outline" : text;
  const svg = await cachedSvg(slug, lang, mode);
  if (!svg) return null;

  // 두 방식을 받아 둔 사람이 파일을 헷갈리지 않게 이름에 표시합니다.
  const filename = `${slug}-card-${lang}${mode === "editable" ? "-editable" : ""}.${format}`;
  const title = `${slug} business card (${lang})`;

  const body =
    format === "svg"
      ? Buffer.from(svg)
      : format === "png"
        ? await svgToPng(svg)
        : await svgToPdf(svg, title, mode);

  return { body, contentType: CONTENT_TYPE[format], filename };
}
