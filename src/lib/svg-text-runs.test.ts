import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeTextRuns } from "./svg-text-runs";

const t = (x: number, width: number, text: string, extra = "") =>
  `<text x="${x}" y="29" width="${width}" font-size="30" fill="#212121"${extra}>${text}</text>`;

test("바로 붙은 같은 모양의 조각은 한 글자 상자로 합칩니다", () => {
  const svg = `<svg>${t(0, 30, "010")}${t(30, 10, "-")}${t(40, 40, "1234")}</svg>`;
  assert.equal(mergeTextRuns(svg), `<svg>${t(0, 80, "010-1234")}</svg>`);
});

test("단어 사이 공백은 살리고 줄 앞뒤 공백은 버립니다", () => {
  const svg = `<svg>${t(0, 5, " ")}${t(5, 40, "hong")}${t(45, 5, " ")}${t(50, 30, "dvi")}${t(80, 5, " ")}</svg>`;
  // width 는 satori 가 적는 참고값이라(SVG 가 그릴 때 안 씀) 끝 공백 폭이 남아도 상관없습니다.
  assert.equal(mergeTextRuns(svg), `<svg>${t(5, 80, "hong dvi")}</svg>`);
});

test("사이가 떨어져 있으면(라벨과 값 등) 합치지 않습니다", () => {
  const svg = `<svg>${t(0, 30, "M.")}${t(62, 100, "010")}</svg>`;
  assert.equal(mergeTextRuns(svg), svg);
});

test("글꼴·색 등이 다르면 합치지 않습니다", () => {
  const bold = ` font-weight="600"`;
  const svg = `<svg>${t(0, 30, "본사", bold)}${t(30, 30, "대구")}</svg>`;
  assert.equal(mergeTextRuns(svg), svg);
});

test("다른 요소가 끼어 있으면 합치지 않습니다", () => {
  const svg = `<svg>${t(0, 30, "a")}<rect/>${t(30, 30, "b")}</svg>`;
  assert.equal(mergeTextRuns(svg), svg);
});
