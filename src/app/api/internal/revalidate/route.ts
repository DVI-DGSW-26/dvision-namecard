import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { invalidateOrgCache } from "@/lib/org-store";

/**
 * 명함 서버(Spring)가 저장 직후 부르는 캐시 비우기.
 *
 * 하이요는 띵동을 거치지 않고 명함 서버를 바로 부릅니다(/me, /admin). 그러면 띵동의
 * revalidateTag 가 돌지 않아 명함 이미지는 최대 60초, 조직 목록은 최대 300초 옛 값이
 * 나갑니다. 그래서 명함 서버가 저장에 성공하면 여기를 부릅니다.
 *
 * 카드 하나만 고르지 않고 이미지 전부와 조직 목록을 같이 지웁니다 — 직원이 백 명 남짓이고
 * 저장은 드물어서, 어느 태그를 지울지 서버가 고르게 하는 것보다 단순한 쪽이 낫습니다.
 *
 * 세션이 아니라 공유 키(NAMECARD_API_KEY = 서버의 NAMECARD_INTERNAL_KEY)로만 받습니다.
 */
export async function POST(request: NextRequest) {
  const expected = process.env.NAMECARD_API_KEY ?? "";
  const given = request.headers.get("x-internal-key") ?? "";
  if (!expected || !same(given, expected)) {
    return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
  }
  invalidateOrgCache();
  return NextResponse.json({ ok: true });
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
