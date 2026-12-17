"use client";

import { useState } from "react";
import { SSO_REFRESH_PATH } from "@/lib/oidc";

/**
 * 로그아웃. 통합 로그인으로 들어왔으면 통합 로그인까지 끝냅니다.
 *
 * 공용 비밀번호 구조라 회원/관리자를 바꾸려면 세션을 끊는 수밖에 없습니다.
 * 이게 없으면 한 번 회원으로 들어간 사람은 브라우저 쿠키를 직접 지우지 않는 한
 * 관리자 화면을 볼 방법이 없습니다.
 */
export function LogoutButton() {
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    if (!window.confirm("로그아웃하시겠습니까?\n회사 계정을 쓰는 다른 사내 서비스에서도 로그아웃됩니다.")) return;
    setBusy(true);
    const request = () => fetch(SSO_REFRESH_PATH, { method: "DELETE" }).then((res) => res.json());
    // 다른 탭이 갱신하는 중이면 끝나기를 기다립니다. 갱신으로 바뀐 refresh token 을 써야 합니다.
    const result = await (navigator.locks ? navigator.locks.request("dvi-sso-refresh", request) : request()).catch(
      () => null,
    );
    // manual·error 가 있으면 게이트가 통합 로그인으로 바로 보내지 않습니다.
    window.location.assign(
      result?.ssoEnded ? "/gate?manual=1" : `/gate?error=${encodeURIComponent("이 서비스에서만 로그아웃했습니다. 다른 사내 서비스는 로그인되어 있을 수 있으니 서비스 허브에서 로그아웃해 주세요.")}`,
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={busy}
      className="h-10 rounded-lg px-3 text-sm font-medium text-fg-muted hover:bg-surface-2 hover:text-fg disabled:cursor-not-allowed disabled:text-fg-faint"
    >
      로그아웃
    </button>
  );
}
