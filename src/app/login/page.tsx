import Link from 'next/link';
import { ArrowRight, ShieldCheck, Users } from 'lucide-react';
import { isDemo, currentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { ActionButton } from '@/components/actions';
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await currentUser()) redirect('/profile');
  const { error } = await searchParams;
  const ready =
    !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
  return (
    <div className="auth-wrap">
      <div className="auth-art">
        <span className="eyebrow">A BETTER START, TOGETHER</span>
        <h1>
          다음 프로젝트,
          <br />
          같이 시작해요.
        </h1>
        <div className="crew-art">
          <div>기획</div>
          <div>개발</div>
          <div>디자인</div>
          <Users size={65} />
        </div>
        <p>
          학교 구성원과 관심사를 나누고
          <br />
          서로에게 필요한 동료를 발견하세요.
        </p>
      </div>
      <section className="auth-card">
        <p className="eyebrow">WELCOME TO CAMPUSCREW</p>
        <h2>반가워요!</h2>
        <p>구글 계정으로 간편하게 시작하세요.</p>
        {error && (
          <p className="form-error" role="alert">
            {error === 'configuration'
              ? '구글 로그인 연결 설정이 필요합니다.'
              : '로그인을 완료하지 못했습니다. 다시 시도해주세요.'}
          </p>
        )}
        <a className="button google-button" href="/api/auth/google">
          <b>G</b>Google로 계속하기 <ArrowRight size={17} />
        </a>
        {!ready && (
          <p className="helper">
            구글 로그인은 OAuth 클라이언트 설정 후 사용할 수 있습니다.
          </p>
        )}
        <div className="auth-note">
          <ShieldCheck size={22} />
          <p>
            아주대·경기대 학교메일로 베타에 참여할 수 있어요.
            <br />
            <small>학교메일 인증은 구글 로그인과 별도로 진행합니다.</small>
          </p>
        </div>
        {isDemo() && (
          <div className="demo-login">
            <p>기능을 먼저 확인하고 싶다면</p>
            <ActionButton
              path="auth/demo"
              redirect="/"
              className="button secondary full"
            >
              개발용 예시 계정으로 체험
            </ActionButton>
            <p style={{ marginTop: 16 }}>지원·제안 테스트용 다른 계정</p>
            <div className="demo-personas">
              {[
                ['designer', '이서윤 · 디자인'],
                ['frontend', '박도현 · 프론트엔드'],
                ['data', '정유진 · 데이터'],
                ['backend', '최지호 · 백엔드'],
              ].map(([persona, label]) => (
                <ActionButton
                  key={persona}
                  path="auth/demo"
                  body={{ persona }}
                  redirect="/"
                  className="button secondary small"
                >
                  {label}
                </ActionButton>
              ))}
            </div>
          </div>
        )}
        <Link href="/" className="back-link">
          로그인 없이 모집 둘러보기
        </Link>
      </section>
    </div>
  );
}
