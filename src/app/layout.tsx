import type { Metadata } from 'next';
import Link from 'next/link';
import { NotificationLink } from '@/components/notification-link';
import { Plus } from 'lucide-react';
import { currentUser, isDemo } from '@/lib/auth';
import { ActionButton } from '@/components/actions';
import './globals.css';
export const metadata: Metadata = {
  title: {
    default: 'CampusCrew | 아주대에서 함께 시작하기',
    template: '%s | CampusCrew',
  },
  description:
    '아주대학교 프로젝트와 스터디 모집. 함께할 팀과 사람을 찾아보세요.',
  icons: { icon: '/favicon.svg' },
};
export const dynamic = 'force-dynamic';
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  return (
    <html lang="ko" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">
          본문으로 이동
        </a>
        {isDemo() && (
          <div className="demo-bar">
            로컬 개발 미리보기{' '}
            <span>등록된 예시 모집글과 프로필은 가상 데이터입니다.</span>
          </div>
        )}
        <header className="header">
          <div className="header-inner">
            <Link href="/" className="brand">
              <span className="brand-icon">
                <i />
                <i />
                <i />
              </span>
              CampusCrew<span className="school-label">AJOU</span>
            </Link>
            <nav aria-label="주 메뉴">
              <Link href="/">모집 둘러보기</Link>
              <Link href="/people">팀원 찾기</Link>
              <Link href="/dashboard">내 프로젝트</Link>
              {user && (
                <>
                  <Link href="/connections">지원·대화</Link>
                  {user.school_verified_at ? (
                    <NotificationLink />
                  ) : (
                    <Link href="/notifications">알림</Link>
                  )}
                </>
              )}
            </nav>
            <div className="header-actions">
              {user ? (
                <>
                  <Link
                    className="profile-link"
                    href="/profile"
                    aria-label="내 프로필"
                  >
                    <span className="avatar">{user.name.slice(0, 1)}</span>
                    <span>{user.name}</span>
                  </Link>
                  <div className="header-logout">
                    <ActionButton
                      path="auth/logout"
                      className="text-button"
                      redirect="/"
                    >
                      로그아웃
                    </ActionButton>
                  </div>
                </>
              ) : (
                <Link href="/login" className="text-button">
                  로그인
                </Link>
              )}
              <Link href="/recruitments/new" className="button small">
                <Plus size={17} />
                모집글 쓰기
              </Link>
            </div>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="footer">
          <span className="footer-brand">
            CampusCrew <small>아주대에서 시작한 팀원 모집 서비스</small>
          </span>
          <span>개인 프로젝트 · 학교 공식 서비스가 아닙니다</span>
        </footer>
      </body>
    </html>
  );
}
