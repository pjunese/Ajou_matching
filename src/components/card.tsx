import { RoleProgress } from '@/components/role-progress';
import Link from 'next/link';
import { ArrowUpRight, Clock3, Users, MapPin, Sparkles } from 'lucide-react';
import { categories, modes, type Recruitment, type Match } from '@/lib/types';
import { isOpen } from '@/lib/repository';
export function RecruitmentCard({
  post,
  match,
}: {
  post: Recruitment;
  match?: Match;
}) {
  const open = isOpen(post);
  return (
    <article className={`recruitment-card ${!open ? 'is-closed' : ''}`}>
      <div className="card-top">
        <span className={`category category-${post.category}`}>
          {categories[post.category]}
        </span>
        <span className={`status ${open ? 'open' : 'closed'}`}>
          {open ? '모집중' : '모집마감'}
        </span>
      </div>
      <p className="project-name">{post.project_title}</p>
      <h3>
        <Link href={`/recruitments/${post.id}`}>
          {post.title}
          <ArrowUpRight size={19} />
        </Link>
      </h3>
      <p className="card-description">{post.description}</p>
      {post.course && (
        <p className="course-meta">
          {post.course}
          {post.professor && ` · ${post.professor}`}
          {post.section && ` · ${post.section}분반`}
        </p>
      )}
      <div className="tags">
        {post.skills
          .filter((s, i, a) => a.indexOf(s) === i)
          .slice(0, 4)
          .map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
      </div>
      <RoleProgress roles={post.role_slots} open={open} />
      <div className="card-facts">
        <span>
          <Users size={14} />
          {post.capacity}명 모집
        </span>
        <span>
          <Clock3 size={14} />주 {post.weekly_hours}시간
        </span>
        <span>
          <MapPin size={14} />
          {modes[post.mode]}
        </span>
      </div>
      {match && (
        <div className="match-reason">
          <Sparkles size={15} />
          <span>{match.reasons[0]}</span>
        </div>
      )}
      <div className="card-footer">
        <span>
          <i className="avatar tiny">{post.owner_name.slice(0, 1)}</i>
          {post.owner_name}
        </span>
        <span>{post.deadline.slice(5).replace('-', '.')}까지</span>
      </div>
    </article>
  );
}
