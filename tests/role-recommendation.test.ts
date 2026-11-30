import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Recruitment, RecruitmentRole } from '../src/lib/types';
import { rankRoleCandidates } from '../src/lib/role-recommendation';
import { prepareRoles } from '../src/lib/recruitment-roles';
import { recruitmentInput } from '../src/lib/validation';

const designer = {
  id: '10000000-0000-4000-8000-000000000010',
  name: '디자이너',
  capacity: 1,
  joined: 0,
  external_filled: 0,
  skills: ['Figma'],
};
const pm = {
  ...designer,
  id: '10000000-0000-4000-8000-000000000020',
  name: 'PM',
  skills: [],
};
const post = {
  id: pm.id,
  status: 'open',
  deadline: '2099-01-01',
  role_slots: [designer, pm],
  skills: ['Figma', 'Python'],
  interests: ['교육'],
} as Recruitment;
const person = (id: string, roles: string[], skills: string[]) => ({
  id,
  roles,
  skills,
  interests: ['교육'],
});
test('role-specific evidence respects aliases and never infers work history from interests', () => {
  const users = [
    person('a', ['프로젝트 매니저'], ['피그마']),
    person('b', ['UI designer'], ['Figma']),
    person('c', [], []),
  ];
  const results = rankRoleCandidates(users, post, designer);
  assert.deepEqual(
    results.map((x) => x.user.id),
    ['b', 'a'],
  );
  assert.deepEqual(results[1].match.reasons, [
    '등록 역량 · 피그마',
    '공통 관심분야 · 교육',
  ]);
  assert.deepEqual(
    rankRoleCandidates(users, post, pm).map((x) => x.user.id),
    ['a'],
  );
});
test('legacy single-role posts can use post skills, multi-role posts require role-specific evidence', () => {
  const legacy: RecruitmentRole = { ...designer, skills: undefined };
  const users = [person('a', [], ['Python'])];
  assert.equal(
    rankRoleCandidates(users, { ...post, role_slots: [legacy] }, legacy).length,
    1,
  );
  assert.equal(
    rankRoleCandidates(users, { ...post, role_slots: [legacy, pm] }, legacy)
      .length,
    0,
  );
});
test('old edit payloads keep saved skills, explicit empty tags clear them', () => {
  const body = {
    project_id: pm.id,
    title: '역할 수정',
    description: '역할과 인원을 수정합니다.',
    skills: [],
    interests: [],
    weekly_hours: 2,
    mode: 'online',
    deadline: '2099-01-01',
  };
  const previous = [{ ...designer, history: 0 }];
  const edit = (extra: object) =>
    prepareRoles(
      post.id,
      recruitmentInput.parse({ ...body, ...extra }),
      previous,
    ).slots[0].skills;
  assert.deepEqual(edit({ role: designer.name, capacity: 2 }), ['Figma']);
  const slot = { id: designer.id, name: designer.name, capacity: 2 };
  assert.deepEqual(edit({ role_slots: [slot] }), ['Figma']);
  assert.deepEqual(edit({ role_slots: [{ ...slot, skills: [] }] }), []);
});
