import {
  remainingSeats,
  type Recruitment,
  type RecruitmentRole,
  type User,
} from './types';
import { isOpen } from './repository';

const normalize = (value: string) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s_-]+/gu, '');
const aliases = [
  ['백엔드', '백엔드 개발자', '서버 개발', 'backend', 'backend developer'],
  ['프론트엔드', '프론트엔드 개발자', 'frontend', 'frontend developer'],
  ['디자인', '디자이너', 'UI 디자이너', 'UI/UX 디자이너', 'UI designer'],
  ['PM', '프로젝트 매니저', 'project manager'],
  ['데이터 분석', '데이터 분석가', 'data analyst'],
  ['사용자 조사', 'UX 리서치', 'UX 리서처', 'UX research'],
  ['자료 조사', '문헌 조사', '문헌조사 담당'],
  ['발표', '발표자', '발표 담당', '발표 진행'],
  ['영상 편집', '영상 편집자', 'video editor'],
  ['홍보', '홍보 담당', '마케팅', '마케터'],
  ['스터디 진행', '스터디 리더', '스터디 운영'],
  ['Python', '파이썬'],
  ['Figma', '피그마'],
  ['React', '리액트'],
  ['PostgreSQL', 'Postgres'],
  ['인터뷰', '사용자 인터뷰'],
  ['영상 컷편집', '컷편집'],
  ['TypeScript', '타입스크립트'],
  ['JavaScript', '자바스크립트'],
];
const vocabulary = new Map(
  aliases.flatMap((group) =>
    group.map((tag) => [normalize(tag), normalize(group[0])] as const),
  ),
);
function key(tag: string) {
  const word = normalize(tag);
  return vocabulary.get(word) ?? word;
}
function evidence(requested: string[], declared: string[]) {
  const actual = new Map(declared.map((tag) => [key(tag), tag]));
  return [...new Set(requested.map(key))].flatMap((term) =>
    actual.has(term) ? [actual.get(term)!] : [],
  );
}

export function rankRoleCandidates<
  T extends Pick<User, 'roles' | 'skills' | 'interests' | 'id'>,
>(users: T[], post: Recruitment, role: RecruitmentRole) {
  if (
    !isOpen(post) ||
    !post.role_slots.some(
      (slot) => slot.id === role.id && remainingSeats(slot) > 0,
    )
  )
    return [];
  const skills = role.skills?.length
    ? role.skills
    : post.role_slots.length === 1
      ? post.skills
      : [];
  const skillCount = new Set(skills.map(key)).size;
  const interestCount = new Set(post.interests.map(key)).size;
  return (
    users
      .flatMap((user) => {
        const declaredRole = evidence([role.name], user.roles)[0];
        const matchedSkills = evidence(skills, user.skills);
        if (!declaredRole && !matchedSkills.length) return [];
        const interests = evidence(post.interests, user.interests);
        const reasons = [];
        if (declaredRole) reasons.push(`희망 역할에 ‘${declaredRole}’ 등록`);
        if (matchedSkills.length)
          reasons.push(`등록 역량 · ${matchedSkills.join(', ')}`);
        if (interests.length)
          reasons.push(`공통 관심분야 · ${interests.join(', ')}`);
        const score =
          (declaredRole ? 55 : 0) +
          (40 * matchedSkills.length) / Math.max(skillCount, 1) +
          (5 * interests.length) / Math.max(interestCount, 1);
        return [{ user, match: { score, reasons } }];
      })
      // Preserve the directory order (newest first, then ID) for equally good matches.
      .sort((a, b) => b.match.score - a.match.score)
  );
}
