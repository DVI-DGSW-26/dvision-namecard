import { SpinnerIcon } from "@/components/icons";

/**
 * 모든 화면의 불러오는 중 표시. 화면마다 명함 서버를 거쳐 오므로 열리기까지 빈 화면이었습니다.
 * 루트에 하나만 두면 /c · /edit · /admin 아래 모든 페이지가 이걸 씁니다.
 */
export default function Loading() {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-fg-subtle">
      <SpinnerIcon className="size-6 animate-spin" aria-hidden />
      <span className="text-sm">불러오는 중</span>
    </div>
  );
}
