import { type NextRequest } from "next/server";
import { isPrintFormat, isPrintTextMode, printFile } from "@/lib/card-print";
import { isLang } from "@/lib/lang";

/**
 * 인쇄용 명함 파일 — /c/[slug]/print?format=pdf|ai|svg|png&lang=ko|en&text=outline|editable  (인증 불필요)
 *
 * 공개 카드·card.png 와 같은 값만 담기므로 공개 경로에 둡니다. 직원이 링크를
 * 인쇄소에 그대로 넘겨도 열립니다.
 *
 * 만드는 쪽은 lib/card-print.ts 에 있습니다. 영문명이 없는 사람의 영문 파일은
 * card.png 와 같은 이유로 404 입니다(lib/lang.ts 의 cardName).
 *
 * pdfkit·sharp 때문에 Node 런타임이어야 합니다.
 */
export const runtime = "nodejs";

type Context = {
  params: Promise<{ slug: string }>;
};

export async function GET(request: NextRequest, { params }: Context) {
  const { slug } = await params;
  const format = request.nextUrl.searchParams.get("format") ?? "pdf";
  const lang = request.nextUrl.searchParams.get("lang") ?? "ko";
  const text = request.nextUrl.searchParams.get("text") ?? "outline";

  if (!isPrintFormat(format) || !isLang(lang) || !isPrintTextMode(text)) {
    return new Response("Bad Request", { status: 400 });
  }

  const file = await printFile(slug, lang, format, text);
  if (!file) return new Response("Not Found", { status: 404 });

  return new Response(new Uint8Array(file.body), {
    headers: {
      "content-type": file.contentType,
      "content-disposition": `attachment; filename="${file.filename}"`,
      // card.png 와 같은 이유 — 프로필을 고친 뒤 받은 파일이 옛 명함이면 그대로 인쇄됩니다.
      "cache-control": "private, max-age=0, must-revalidate",
    },
  });
}
