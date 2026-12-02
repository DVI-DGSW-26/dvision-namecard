"use client";

import { useState } from "react";
import { zipSync } from "fflate";

/**
 * 선택한 직원들의 인쇄용 명함 파일을 zip 하나로 받기. (임직원 관리 → 체크박스로 고르면 나오는 띠)
 *
 * 파일은 한 사람씩 /c/[slug]/print 에서 받아(본인이 /edit/signature 에서 받는 것과
 * 같은 주소·같은 파일) 브라우저에서 묶습니다.
 *
 * 서버에서 묶지 않는 이유: Vercel 함수 응답은 4.5MB 가 한도인데 PDF 한 장이 130KB
 * 안팎이라 35명쯤에서 넘습니다. 사람 수만큼 함수가 길게 도는 것도 피합니다. 브라우저에서
 * 묶으면 한 번에 한 장씩이라 둘 다 걸리지 않습니다.
 *
 * 영문명이 없는 사람의 영문 파일, 중지된 사람의 파일은 404 라 건너뛰고 이름을 알려 줍니다.
 */

export type BulkCardTarget = { slug: string; nameKo: string };

const FORMATS = [
  { id: "pdf", label: "PDF" },
  { id: "ai", label: "AI" },
  { id: "svg", label: "SVG" },
  { id: "png", label: "PNG" },
] as const;

const LANGS = [
  { id: "ko", label: "국문" },
  { id: "en", label: "영문" },
  { id: "both", label: "국문+영문" },
] as const;

const TEXT_MODES = [
  { id: "outline", label: "아웃라인 (인쇄소용)" },
  { id: "editable", label: "편집 가능 (디자이너용)" },
] as const;

/** 동시에 받는 수. 첫 요청은 서버가 명함을 새로 굽기 때문에 한꺼번에 몰지 않습니다. */
const CONCURRENCY = 4;

/** zip 안 파일 이름에 못 쓰는 글자를 지웁니다(Windows 탐색기 기준). */
const safeName = (value: string) => value.replace(/[\\/:*?"<>|]/g, "").trim() || "noname";

const selectClass =
  "h-9 rounded-md border border-line-strong bg-surface px-sibling text-xs hover:border-fg-subtle focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-fg-faint";

export function BulkCardDownload({
  count,
  getTargets,
}: {
  /** 선택한 사람 수. 버튼 문구용입니다. */
  count: number;
  /** 누르는 순간의 대상. 페이지를 넘겨 고른 사람까지 표가 찾아 줍니다(EmployeeTable 의 seenRowsRef). */
  getTargets: () => BulkCardTarget[];
}) {
  const [format, setFormat] = useState<(typeof FORMATS)[number]["id"]>("pdf");
  const [lang, setLang] = useState<(typeof LANGS)[number]["id"]>("ko");
  const [text, setText] = useState<(typeof TEXT_MODES)[number]["id"]>("outline");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function download() {
    const langs = lang === "both" ? (["ko", "en"] as const) : ([lang] as const);
    const jobs = getTargets().flatMap((target) => langs.map((l) => ({ target, lang: l })));

    setMessage(null);
    setProgress({ done: 0, total: jobs.length });

    const files: Record<string, Uint8Array> = {};
    const skipped: string[] = [];
    let failed = 0;
    let done = 0;
    let cursor = 0;

    async function worker() {
      while (cursor < jobs.length) {
        const job = jobs[cursor++];
        const query = new URLSearchParams({ format, lang: job.lang });
        if (format !== "png") query.set("text", text);
        try {
          const response = await fetch(`/c/${encodeURIComponent(job.target.slug)}/print?${query}`);
          if (response.status === 404) {
            skipped.push(`${job.target.nameKo}(${job.lang === "en" ? "영문" : "국문"})`);
          } else if (!response.ok) {
            failed += 1;
          } else {
            // 이름을 앞에 둬야 zip 을 풀었을 때 사람을 바로 찾습니다. 동명이인은 slug 가 가릅니다.
            const suffix = format !== "png" && text === "editable" ? "-editable" : "";
            const name = `${safeName(job.target.nameKo)}_${job.target.slug}_${job.lang}${suffix}.${format}`;
            files[name] = new Uint8Array(await response.arrayBuffer());
          }
        } catch {
          failed += 1;
        }
        done += 1;
        setProgress({ done, total: jobs.length });
      }
    }

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));

    const fileCount = Object.keys(files).length;
    if (fileCount > 0) {
      // PDF·PNG 는 이미 압축된 형식이라 다시 눌러 봐야 시간만 듭니다. 묶기만 합니다(level 0).
      const zip = zipSync(files, { level: 0 });
      const url = URL.createObjectURL(new Blob([new Uint8Array(zip)], { type: "application/zip" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `명함_${format}_${new Date().toISOString().slice(0, 10)}_${fileCount}개.zip`;
      anchor.click();
      // 클릭이 다운로드를 시작할 시간을 주고 나서 메모리를 놓습니다.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }

    const notes = [
      fileCount > 0 ? `${fileCount}개 파일을 받았습니다.` : "받은 파일이 없습니다.",
      skipped.length > 0
        ? `건너뜀 ${skipped.length}개 — 영문명이 없거나 중지된 사람입니다: ${skipped.join(", ")}`
        : null,
      failed > 0 ? `${failed}개는 오류로 받지 못했습니다. 다시 시도해 보세요.` : null,
    ].filter(Boolean);

    setMessage(notes.join(" "));
    setProgress(null);
  }

  const busy = progress !== null;

  return (
    <div className="flex w-full flex-col gap-tight">
      <div className="flex flex-wrap items-center gap-sibling">
        <p className="text-xs font-medium text-fg-muted">명함 파일</p>
        <select
          value={lang}
          disabled={busy}
          onChange={(event) => setLang(event.target.value as typeof lang)}
          aria-label="명함 파일 언어"
          className={selectClass}
        >
          {LANGS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
        <select
          value={format}
          disabled={busy}
          onChange={(event) => setFormat(event.target.value as typeof format)}
          aria-label="명함 파일 형식"
          className={selectClass}
        >
          {FORMATS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
        {/* PNG 는 픽셀이라 글자 방식이 없습니다. */}
        {format !== "png" ? (
          <select
            value={text}
            disabled={busy}
            onChange={(event) => setText(event.target.value as typeof text)}
            aria-label="글자 처리"
            className={selectClass}
          >
            {TEXT_MODES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        ) : null}
        <button
          type="button"
          onClick={download}
          disabled={busy || count === 0}
          className="h-9 rounded-md bg-brand px-3 text-xs font-semibold text-on-brand transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-surface-3 disabled:text-fg-faint"
        >
          {busy ? `받는 중 ${progress.done}/${progress.total}` : `${count}명 zip 으로 받기`}
        </button>
      </div>
      {message ? <p className="text-xs text-fg-muted">{message}</p> : null}
    </div>
  );
}
