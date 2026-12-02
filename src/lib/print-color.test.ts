import assert from "node:assert/strict";
import { test } from "node:test";
import { neutralToK } from "./print-color";

test("글자색 같은 무채색은 K 한 판으로 갑니다", () => {
  assert.deepEqual(neutralToK([0x21, 0x21, 0x21]), [0, 0, 0, 87.1]);
  assert.deepEqual(neutralToK([0, 0, 0]), [0, 0, 0, 100]);
  assert.deepEqual(neutralToK([255, 255, 255]), [0, 0, 0, 0]);
});

test("브랜드 보라처럼 색이 있으면 RGB 로 남깁니다", () => {
  assert.equal(neutralToK([0x93, 0x1b, 0x82]), null);
});
