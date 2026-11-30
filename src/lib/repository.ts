import { query } from './db';
import { koreanDate } from './validation';
import type { Recruitment, Project, User } from './types';
export const recruitmentSelect = `SELECT r.*, to_char(r.deadline,'YYYY-MM-DD') as deadline,
  (SELECT jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'skills',coalesce(rr.skills,'{}'::text[]),'capacity',s.capacity,'joined',s.joined,'external_filled',s.external_filled) ORDER BY s.position,s.id)
    FROM recruitment_role_status s LEFT JOIN recruitment_roles rr ON rr.id=s.id AND rr.recruitment_id=s.recruitment_id WHERE s.recruitment_id=r.id) AS role_slots,
  p.owner_id, p.title AS project_title, p.description AS project_description, p.category,
  p.course, p.professor, p.section, p.current_roles, u.name AS owner_name,
  CASE WHEN u.school_verified_at IS NOT NULL THEN lower(split_part(u.school_email,'@',2)) END AS owner_school_domain
  FROM recruitments r JOIN projects p ON r.project_id=p.id JOIN users u ON p.owner_id=u.id`;
export async function recruitments(
  search = '',
  category = '',
  status = '',
  ownerId?: string,
) {
  const params: unknown[] = [];
  const conditions: string[] = [];
  if (ownerId) {
    params.push(ownerId);
    conditions.push(`p.owner_id=$${params.length}`);
  }
  if (search.trim()) {
    for (const term of search.trim().slice(0, 200).split(/\s+/).slice(0, 8)) {
      // "팀플" is a category synonym as well as a title/body query.
      params.push(`%${term.replace(/[\\%_]/g, '\\$&')}%`);
      const n = params.length;
      conditions.push(
        `concat_ws(' ',r.title,r.description,r.role,p.title,p.description,p.course,p.professor,p.section,array_to_string(r.skills,' '),array_to_string(r.interests,' '),CASE WHEN p.category='course' THEN '팀플 팀프로젝트 전공 교양' ELSE '' END) ILIKE $${n}`,
      );
    }
  }
  if (category) {
    params.push(category);
    conditions.push(`p.category=$${params.length}`);
  }
  if (status === 'open') {
    params.push(koreanDate());
    conditions.push(
      `r.status='open' AND r.deadline >= $${params.length}::date`,
    );
  }
  if (status === 'closed') {
    params.push(koreanDate());
    conditions.push(
      `(r.status='closed' OR r.deadline < $${params.length}::date)`,
    );
  }
  return query<Recruitment>(
    `${recruitmentSelect}${conditions.length ? ' WHERE ' + conditions.join(' AND ') : ''} ORDER BY r.created_at DESC, r.id`,
    params,
  );
}
export async function recruitment(id: string) {
  return (
    await query<Recruitment>(`${recruitmentSelect} WHERE r.id=$1`, [id])
  )[0];
}
export async function ownedProjects(userId: string) {
  return query<Project>(
    'SELECT * FROM projects WHERE owner_id=$1 ORDER BY created_at DESC',
    [userId],
  );
}
// The profile visibility setting grants access to verified members of the same school.
export const visibleCandidateSource = `FROM users c JOIN users viewer
  ON lower(split_part(c.school_email,'@',2))=lower(split_part(viewer.school_email,'@',2))
  WHERE viewer.id=$1 AND viewer.school_verified_at IS NOT NULL AND c.id<>viewer.id
    AND c.school_verified_at IS NOT NULL AND c.profile_public=true AND c.participation<>'busy'`;
export async function publicCandidates(
  viewerId: string,
  post?: Pick<Recruitment, 'id' | 'project_id'>,
) {
  return query<
    Pick<
      User,
      'id' | 'name' | 'major' | 'bio' | 'skills' | 'interests' | 'roles'
    > & { school_domain: string }
  >(
    `SELECT c.id,c.name,c.major,c.bio,c.skills,c.interests,c.roles,
      lower(split_part(c.school_email,'@',2)) AS school_domain ${visibleCandidateSource}
      AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.user_id=viewer.id AND b.blocked_id=c.id) OR (b.blocked_id=viewer.id AND b.user_id=c.id))
      ${
        post
          ? `AND NOT EXISTS (SELECT 1 FROM connections x WHERE x.candidate_id=c.id AND x.recruitment_id=$2 AND x.status<>'withdrawn')
      AND NOT EXISTS (SELECT 1 FROM connections x JOIN recruitments other ON other.id=x.recruitment_id
        WHERE x.candidate_id=c.id AND x.status='joined' AND other.project_id=$3)`
          : ''
      }
      ORDER BY c.created_at DESC,c.id`,
    post ? [viewerId, post.id, post.project_id] : [viewerId],
  );
}
export function isOpen(r: Pick<Recruitment, 'status' | 'deadline'>) {
  return r.status === 'open' && r.deadline >= koreanDate();
}
