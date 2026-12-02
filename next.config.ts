import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
    pdfkit 은 첫 페이지를 열 때 자기 폴더의 글꼴 지표 파일(js/data/*.afm)을 fs 로
    읽습니다. 번들에 섞이면 __dirname 이 바뀌어 그 파일을 못 찾고(ENOENT) 인쇄용 PDF 가
    500 이 됩니다. node_modules 에서 그대로 불러오게 빼 둡니다. (lib/card-print.ts)
  */
  serverExternalPackages: ["pdfkit", "svg-to-pdfkit"],
  outputFileTracingIncludes: {
    "/c/[slug]/print": ["./node_modules/pdfkit/js/data/**"],
  },
};

export default nextConfig;
