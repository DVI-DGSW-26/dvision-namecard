import Link from "next/link";
import { redirect } from "next/navigation";
import { resolveEditTarget } from "@/lib/current-employee";
import { LANGS, cardName } from "@/lib/lang";
import { renderSignature, renderSignatureText } from "@/lib/signature";
import { SignatureStaleBanner } from "@/components/SignatureStaleBanner";
import { AppShell } from "@/components/AppShell";
import { PrintDownload } from "./PrintDownload";
import { SignaturePanel, type SignatureVariant } from "./SignaturePanel";

/**
 * 이메일 서명 복사 + 설치 안내. (쿠키 필요 — middleware 가 보호)
 *
 * 서명 HTML 은 서버에서 만듭니다. renderSignature() 가 NEXT_PUBLIC_BASE_URL 로
 * 절대 URL 을 만들고 사용자 입력을 이스케이프하는데, 이걸 클라이언트로 옮기면
 * 두 벌이 되어 어긋납니다.
 *
 * 대상 직원 선택은 /edit 과 같은 규칙입니다 — ?e=<slug>, 없으면 첫 ACTIVE.
 */

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ e?: string }>;
};

function Notice({ title, detail }: { title: string; detail: string }) {
  return (
    <main className="mx-auto w-full max-w-[720px] px-group py-section sm:px-section sm:py-block">
      <p className="text-xs text-fg-muted">내 명함</p>
      <h1 className="mt-tight text-xl font-semibold">{title}</h1>
      <p className="mt-group text-sm text-fg-muted">{detail}</p>
      <Link href="/edit" className="mt-section inline-block text-xs font-semibold text-brand-fg">
        프로필 편집으로 가기
      </Link>
    </main>
  );
}

export default async function SignaturePage({ searchParams }: Props) {
  const { e } = await searchParams;
  const result = await resolveEditTarget(e);

  if (result.kind === "no-session") redirect("/gate?next=%2Fedit%2Fsignature");

  if (result.kind === "db-error") {
    return (
      <Notice title="데이터를 불러오지 못했습니다" detail="데이터베이스에 연결하지 못했습니다." />
    );
  }

  if (result.kind === "no-self") {
    return (
      <Notice
        title="등록된 명함이 없습니다"
        detail="아직 직원이 등록되지 않아 서명을 만들 수 없습니다. 임직원 관리에서 직원을 추가하세요."
      />
    );
  }

  if (result.kind === "not-found") {
    return <Notice title="데이터가 아직 없습니다" detail="직원 또는 회사 정보를 찾을 수 없습니다." />;
  }

  const { role, employee, company } = result;

  /*
    만들 수 있는 언어만 탭에 올립니다. 영문명을 안 채운 사람은 영문 서명을 아예
    만들지 않습니다 — 공개 카드가 같은 이유로 404 를 내는 규칙과 한 벌입니다
    (lib/lang.ts). 이름 자리에 한글이 박힌 영문 서명은 한 번 넣으면 그대로 거래처에
    계속 나가서, 없는 것보다 나쁩니다.
  */
  const langs = LANGS.filter((lang) => cardName(employee, lang));

  let variants: SignatureVariant[];
  try {
    variants = langs.map((lang) => ({
      lang,
      html: renderSignature(employee, company, lang),
      text: renderSignatureText(employee, company, lang),
    }));
  } catch {
    // renderSignature 는 NEXT_PUBLIC_BASE_URL 이 없으면 던집니다. 메일에 localhost
    // 링크가 박혀 나가는 것보다 여기서 막히는 편이 낫습니다.
    return (
      <Notice
        title="서명을 만들지 못했습니다"
        detail="NEXT_PUBLIC_BASE_URL 환경변수가 설정되지 않았습니다. .env 를 확인하세요."
      />
    );
  }


  return (
    <AppShell role={role} email={employee.email} current="/edit/signature" title="이메일 서명">
      {/* 복사 버튼이 바로 아래에 있으므로 다른 화면으로 보내는 링크는 달지 않습니다. */}
      <SignatureStaleBanner
        employeeId={employee.id}
        profileUpdatedAt={employee.updatedAt.toISOString()}
        linkToSignature={false}
      />
      <div className="mx-auto w-full max-w-[960px] p-4 md:p-6">
        {/* 화면 제목은 헤더 h1 에 있습니다. 여기는 설명 줄만 둡니다. */}
        <header>
          <p className="text-sm text-fg-muted">
            아래 서명을 복사해 메일 프로그램에 넣으세요. 프로필을 수정하면 서명 안의 명함
            링크가 가리키는 내용도 함께 바뀝니다.
          </p>
          <Link
            href="/edit"
            className="mt-sibling inline-block text-sm font-semibold text-brand-fg hover:text-brand-hover hover:underline"
          >
            프로필 편집으로 돌아가기
          </Link>
        </header>

        <div className="mt-section">
          <SignaturePanel employeeId={employee.id} variants={variants} />
        </div>

        {/* 언어 규칙은 서명 탭과 같습니다 — 영문명이 없으면 영문 파일도 없습니다. */}
        <div className="mt-section">
          <PrintDownload slug={employee.slug} langs={langs} />
        </div>
      </div>
    </AppShell>
  );
}
