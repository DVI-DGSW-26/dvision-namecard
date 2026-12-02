"use client";

import { useState } from "react";
import type { Lang } from "@/lib/lang";

/**
 * 인쇄용 명함 파일 받기 — 실물 명함을 맡길 때 인쇄소·디자이너에게 넘기는 파일.
 *
 * 파일은 /c/[slug]/print 가 만듭니다(lib/card-print.ts). 여기는 언어·형식을 골라
 * 그 주소로 보내는 것뿐입니다. 서명과 같은 저장된 값으로 만들므로, 프로필을 고쳤으면
 * 저장한 뒤에 받아야 합니다.
 */

const FORMATS = [
  {
    id: "pdf",
    label: "PDF",
    detail: "인쇄소 제출용. 92x52mm(재단 90x50mm + 도련 1mm), 검정 글자는 K 단색.",
  },
  {
    id: "ai",
    label: "AI (Illustrator)",
    detail: "디자이너가 고칠 때. Illustrator 에서 바로 열립니다(PDF 호환 형식 — 내용은 PDF 와 같습니다).",
  },
  {
    id: "svg",
    label: "SVG",
    detail: "벡터 원본. Figma·Illustrator 등에 가져다 쓸 때. RGB · 90x50mm 비율.",
  },
  {
    id: "png",
    label: "PNG (300dpi)",
    detail: "이미지 파일만 받는 곳용. 1063x591px, 300dpi.",
  },
] as const;

type Format = (typeof FORMATS)[number]["id"];

/** 글자 처리 방식. lib/card-print.ts 의 PrintTextMode 와 같은 값입니다. */
const TEXT_MODES = [
  {
    id: "outline",
    label: "아웃라인 (인쇄소용)",
    detail: "글자를 도형으로 바꿔 어느 컴퓨터에서 열어도 똑같이 찍힙니다. 글자는 고칠 수 없습니다.",
  },
  {
    id: "editable",
    label: "편집 가능한 글자 (디자이너용)",
    detail:
      "Illustrator 에서 글자를 바로 고칠 수 있습니다. 고치려면 Pretendard 폰트가 설치돼 있어야 합니다(무료). 인쇄소에 낼 때는 아웃라인 처리 후 내세요.",
  },
] as const;

type TextMode = (typeof TEXT_MODES)[number]["id"];

const LANG_LABEL: Record<Lang, string> = { ko: "국문", en: "영문" };

export function PrintDownload({
  slug,
  /** 만들 수 있는 언어만. 영문명이 없으면 영문 파일은 404 라 고를 수 없게 합니다. */
  langs,
}: {
  slug: string;
  langs: Lang[];
}) {
  const [lang, setLang] = useState<Lang>(langs[0]);
  const [format, setFormat] = useState<Format>("pdf");
  const [text, setText] = useState<TextMode>("outline");

  // PNG 는 픽셀이라 글자 방식이 없습니다. 선택지를 숨기고 주소에도 싣지 않습니다.
  const hasText = format !== "png";
  const href =
    `/c/${encodeURIComponent(slug)}/print?format=${format}&lang=${lang}` + (hasText ? `&text=${text}` : "");
  const selected = FORMATS.find((item) => item.id === format) ?? FORMATS[0];
  const selectedText = TEXT_MODES.find((item) => item.id === text) ?? TEXT_MODES[0];

  const option = (active: boolean) =>
    [
      "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
      active
        ? "border-brand bg-brand text-on-brand"
        : "border-line text-fg-muted hover:bg-surface-2 hover:text-fg",
    ].join(" ");

  return (
    <section className="border-t border-line pt-section">
      <div className="flex flex-wrap items-center justify-between gap-group">
        <div>
          <h2 className="text-base font-semibold">인쇄용 명함 파일</h2>
          <p className="mt-tight text-xs text-fg-muted">
            실물 명함을 만들 때 인쇄소에 넘기는 파일입니다. 서명과 같은 모양·값으로 만들어집니다.
          </p>
        </div>
        {/* 링크라 새 창 없이 바로 내려받습니다. content-disposition 이 파일 이름을 정합니다. */}
        <a
          href={href}
          download
          className="flex h-10 w-full items-center justify-center rounded-md border border-line-strong px-4 text-sm font-semibold text-fg transition-colors hover:bg-surface-2 sm:w-auto"
        >
          {LANG_LABEL[lang]} {selected.label.split(" ")[0]} 다운로드
        </a>
      </div>

      {langs.length > 1 ? (
        <div role="group" aria-label="파일 언어" className="mt-group flex flex-wrap gap-sibling">
          {langs.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setLang(item)}
              aria-pressed={item === lang}
              className={option(item === lang)}
            >
              {LANG_LABEL[item]}
            </button>
          ))}
        </div>
      ) : null}

      <div role="group" aria-label="파일 형식" className="mt-group flex flex-wrap gap-sibling">
        {FORMATS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFormat(item.id)}
            aria-pressed={item.id === format}
            className={option(item.id === format)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className="mt-group text-xs text-fg-muted">{selected.detail}</p>

      {hasText ? (
        <>
          <div role="group" aria-label="글자 처리" className="mt-group flex flex-wrap gap-sibling">
            {TEXT_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setText(item.id)}
                aria-pressed={item.id === text}
                className={option(item.id === text)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="mt-group text-xs text-fg-muted">{selectedText.detail}</p>
        </>
      ) : null}
      <p className="mt-tight text-xs text-fg-muted">
        로고는 이미지(PNG)로 들어갑니다. 보라색 등 색이 있는 부분은 RGB 로 두어 인쇄소의 색 변환을
        따르므로, 색이 중요하면 인쇄 전 교정쇄로 확인하세요.
      </p>
    </section>
  );
}
