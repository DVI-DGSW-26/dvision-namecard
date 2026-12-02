/**
 * satori 가 낸 `<text>` 조각을 줄 단위로 다시 붙입니다. (편집 가능한 인쇄 파일용 — lib/card-print.ts)
 *
 * satori 는 embedFont: false 로 글자를 살려 두더라도 단어(때로는 글자)마다 `<text>` 를
 * 따로 냅니다. "010-1234-5678" 이 "010" "-" "1234" ... 로 쪼개져 있으면 Illustrator
 * 에서 글자 상자가 여섯 개가 되어, 번호 하나 고치려면 조각을 하나씩 지우고 다시 맞춰야
 * 합니다. 그래서 바로 붙어 있는 조각끼리 한 `<text>` 로 합칩니다.
 *
 * 합치는 조건 — 셋 다 맞아야 합니다:
 *  1. 문서에서 바로 이어 나온다 (사이에 다른 요소가 없다)
 *  2. x·width 를 뺀 속성(y·글꼴·크기·색·자간 …)이 모두 같다
 *  3. 앞 조각이 끝나는 x 에서 다음 조각이 시작한다 (오차 0.5px)
 *
 * 3번이 중요합니다. 연락처의 "M." 라벨과 번호, 역할 줄의 "팀장" 과 "|" 는 같은 줄
 * 같은 글꼴이지만 사이에 margin·고정 폭이 있어 붙어 있지 않습니다. 그런 건 그대로 둡니다
 * — 합치면 사이 간격이 사라져 글자가 당겨집니다.
 *
 * 줄 맨 앞·맨 뒤의 공백 조각은 버립니다. SVG 는 `<text>` 안 앞뒤 공백을 지워서 그리므로,
 * 공백으로 시작하는 조각을 남기면 그 폭만큼 글자가 왼쪽으로 당겨집니다.
 */

const RUNS = /(?:<text\b[^>]*>[^<]*<\/text>)+/g;
const ONE = /<text\b([^>]*)>([^<]*)<\/text>/g;
const ATTR = /([\w:-]+)="([^"]*)"/g;

type Run = { attrs: Map<string, string>; text: string };

function parseRun(attrText: string, text: string): Run {
  const attrs = new Map<string, string>();
  for (const [, key, value] of attrText.matchAll(ATTR)) attrs.set(key, value);
  return { attrs, text };
}

/** x·width 를 뺀 속성이 모두 같은지. */
function sameStyle(a: Run, b: Run): boolean {
  const keys = new Set([...a.attrs.keys(), ...b.attrs.keys()]);
  keys.delete("x");
  keys.delete("width");
  for (const key of keys) if (a.attrs.get(key) !== b.attrs.get(key)) return false;
  return true;
}

const num = (run: Run, key: string) => Number(run.attrs.get(key) ?? "NaN");
const blank = (run: Run) => run.text.trim() === "";

function serialize(run: Run): string {
  const attrs = [...run.attrs].map(([key, value]) => `${key}="${value}"`).join(" ");
  return `<text ${attrs}>${run.text}</text>`;
}

function mergeSequence(sequence: string): string {
  const runs = [...sequence.matchAll(ONE)].map(([, attrs, text]) => parseRun(attrs, text));

  const merged: Run[] = [];
  for (const run of runs) {
    const last = merged.at(-1);
    const touching = last && Math.abs(num(last, "x") + num(last, "width") - num(run, "x")) < 0.5;

    if (last && touching && sameStyle(last, run)) {
      last.text += run.text;
      last.attrs.set("width", String(num(last, "width") + num(run, "width")));
    } else if (!blank(run)) {
      // 새 줄이 공백으로 시작하면 그 공백은 버립니다(위 주석). 다음 글자 조각이 제 x 로 새로 섭니다.
      merged.push({ attrs: new Map(run.attrs), text: run.text });
    }
  }

  return merged
    .map((run) => {
      // 줄 끝 공백은 어차피 안 그려집니다. 남겨 두면 Illustrator 글자 상자 끝에 빈칸이 붙습니다.
      run.text = run.text.replace(/\s+$/, "");
      return serialize(run);
    })
    .join("");
}

export function mergeTextRuns(svg: string): string {
  return svg.replace(RUNS, mergeSequence);
}
