/**
 * 무채색(회색·검정) → K 한 판 (CMYK 0~100). 색이 있으면 null — RGB 그대로 둡니다.
 *
 * 글자: RGB 회색을 인쇄소가 자동 변환하면 C·M·Y·K 네 판에 다 걸리는 "리치 블랙" 이
 * 됩니다. 명함의 작은 글자는 판이 조금만 어긋나도 테두리에 색이 번집니다. 그래서
 * 글자색(#212121)처럼 R=G=B 인 색은 여기서 K 한 판으로 고정합니다.
 *
 * 브랜드색: 프로파일 없는 공식으로 CMYK 를 만들면 보라(#931B82)에서 C 가 0 이 되어
 * 자주·적갈색으로 찍힙니다(직접 확인함 — 공식은 R 이 제일 큰 색에서 C 를 못 만듭니다).
 * 그래서 색은 RGB 로 남겨 인쇄소의 ICC 변환에 맡깁니다. 로고 PNG 도 RGB 라, 같은 경로로
 * 변환돼야 로고 보라와 인증 글자 보라가 같은 색으로 나옵니다.
 */
export function neutralToK([r, g, b]: number[]): [number, number, number, number] | null {
  if (Math.max(r, g, b) - Math.min(r, g, b) > 2) return null;
  return [0, 0, 0, Math.round((1 - (r + g + b) / 3 / 255) * 1000) / 10];
}
