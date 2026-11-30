import Link from 'next/link';
import { LiveSearchForm } from '@/components/live-search-form';
import {
  Search,
  SlidersHorizontal,
  Sparkles,
  ArrowUpRight,
  Plus,
  Users,
  ArrowRight,
} from 'lucide-react';
import { currentUser } from '@/lib/auth';
import { recruitments, isOpen } from '@/lib/repository';
import { rankPosts } from '@/lib/recommendation';
import { categories, type Match } from '@/lib/types';
import { RecruitmentCard } from '@/components/card';
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams,
    q = params.q || '',
    category = params.category || '',
    status = params.status || '',
    sort = params.sort === 'ai' ? 'ai' : 'latest';
  const user = await currentUser();
  const posts = await recruitments(q, category, status);
  const ranked = sort === 'ai' && user ? await rankPosts(posts, user) : null;
  const items =
    ranked?.items ||
    posts.map((post) => ({ post, match: undefined as Match | undefined }));
  const link = (changes: Record<string, string>) => {
    const p = new URLSearchParams({ q, category, status, sort, ...changes });
    return `/?${p}`;
  };
  return (
    <div className="container">
      <section className="discovery-heading">
        <div>
          <p className="eyebrow">OUR CAMPUS, YOUR NEXT CREW</p>
          <h1>함께할 사람이 필요한 순간.</h1>
          <p>
            수업 팀플부터 사이드프로젝트까지,
            <br className="mobile-only" /> 아주대에서 다음 크루를 만나보세요.
          </p>
        </div>
        <Link href="/recruitments/new" className="invite-tile">
          <span className="tile-graphic">
            <Plus size={27} />
            <Users size={25} />
          </span>
          <strong>생각해둔 프로젝트가 있나요?</strong>
          <span>
            첫 번째 팀원을 만나보세요 <ArrowUpRight size={18} />
          </span>
        </Link>
      </section>
      <LiveSearchForm className="search-bar">
        <Search size={21} />
        <input
          name="q"
          aria-label="모집글 검색"
          placeholder="과목명, 교수님, 관심 있는 프로젝트를 검색해보세요"
          defaultValue={q}
        />
        <input type="hidden" name="category" value={category} />
        <input type="hidden" name="sort" value={sort} />
        <input type="hidden" name="status" value={status} />
        <button className="button" type="submit">
          검색
        </button>
      </LiveSearchForm>
      <div className="discovery-layout">
        <aside className="filters">
          <div className="filter-title">
            <SlidersHorizontal size={16} />
            어떤 활동을 찾나요?
          </div>
          <Link
            href={link({ category: '' })}
            className={!category ? 'filter-item selected' : 'filter-item'}
          >
            전체 모집<span>ALL</span>
          </Link>
          {Object.entries(categories).map(([key, label]) => (
            <Link
              key={key}
              className={`filter-item ${category === key ? 'selected' : ''}`}
              href={link({ category: key })}
            >
              {label}
            </Link>
          ))}
          <div className="filter-divider" />
          <span className="filter-title">모집 상태</span>
          {[
            ['', '전체'],
            ['open', '모집중'],
            ['closed', '모집마감'],
          ].map(([key, label]) => (
            <Link
              key={key}
              className="status-filter"
              href={link({ status: key })}
            >
              <span className={`radio ${status === key ? 'checked' : ''}`} />
              {label}
            </Link>
          ))}
          <div className="sidebar-note">
            <span className="mini-symbol">✳</span>
            <strong>
              좋은 팀의 시작은
              <br />
              서로를 아는 것부터.
            </strong>
            <Link href="/profile">
              내 프로필 채우기 <ArrowRight size={15} />
            </Link>
          </div>
        </aside>
        <section className="results">
          <div className="results-toolbar">
            <h2>
              {q
                ? `‘${q}’ 검색 결과`
                : category
                  ? categories[category as keyof typeof categories]
                  : '지금, 새로운 팀을 찾고 있어요'}
              <span>{posts.length}</span>
            </h2>
            <div className="sort-control">
              <Link
                className={sort === 'latest' ? 'active' : ''}
                href={link({ sort: 'latest' })}
              >
                최신순
              </Link>
              <Link
                className={sort === 'ai' ? 'active' : ''}
                href={link({ sort: 'ai' })}
              >
                <Sparkles size={14} />
                AI 추천
              </Link>
            </div>
          </div>
          {sort === 'ai' && (
            <div className="recommendation-notice">
              <Sparkles size={17} />
              <span>
                {!user ? (
                  <>
                    <Link href="/login">로그인</Link>하면 내 프로필에 맞춘
                    추천순으로 볼 수 있어요. 지금은 최신순입니다.
                  </>
                ) : ranked?.ai ? (
                  'AI가 관심분야의 의미와 역할·역량을 함께 비교했어요. 전체 검색 결과는 유지됩니다.'
                ) : (
                  '지금은 프로필의 역할·역량·관심분야를 비교한 조건 기반 추천입니다. AI 연결과 색인이 준비되면 의미 기반 추천이 더해집니다.'
                )}
              </span>
            </div>
          )}
          {items.length ? (
            <div className="card-grid">
              {items.map(({ post, match }) => (
                <RecruitmentCard key={post.id} post={post} match={match} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Search size={30} />
              <h3>아직 일치하는 모집글이 없어요</h3>
              <p>검색어를 줄이거나 모집 유형을 바꿔보세요.</p>
              <Link href="/" className="button secondary">
                전체 모집 보기
              </Link>
            </div>
          )}
          <div className="results-bottom">
            {posts.filter(isOpen).length}개의 모집이 새로운 동료를 기다리고
            있어요.
          </div>
        </section>
      </div>
    </div>
  );
}
