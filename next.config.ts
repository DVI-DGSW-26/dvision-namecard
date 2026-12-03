import type { NextConfig } from "next";

/*
  명함 편집·관리는 HR(하이요)로 옮겼습니다 (2026-12-03). 옛 주소는 302 로 넘깁니다.
  남기는 것: 공개 명함 /c/** (메일 서명 이미지·사진을 HR 앱도 씁니다), /api/**,
  메일 서명 복사 /edit/signature 와 그 로그인 /gate — HR 에 아직 없는 기능입니다.
*/
const HR = "https://hr.dvi-ind.com/profile/namecard";
const HR_ADMIN = "https://hr-admin.dvi-ind.com/namecard";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/", destination: HR, statusCode: 302 },
      { source: "/edit", destination: HR, statusCode: 302 },
      { source: "/edit/password", destination: HR, statusCode: 302 },
      { source: "/admin", destination: HR_ADMIN, statusCode: 302 },
      { source: "/admin/employees", destination: HR_ADMIN, statusCode: 302 },
      { source: "/admin/company", destination: `${HR_ADMIN}/company`, statusCode: 302 },
      { source: "/admin/org", destination: `${HR_ADMIN}/org`, statusCode: 302 },
    ];
  },
};

export default nextConfig;
