import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import { closeDb, query, transaction } from '../src/lib/db';
import { publicCandidates, recruitment, isOpen } from '../src/lib/repository';
import { rankRoleCandidates } from '../src/lib/role-recommendation';
import { rankCandidates } from '../src/lib/recommendation';
import { makeProfiles, projects, fixtureId } from './recommendation-fixtures';

const mode = process.argv[2];
if (
  !['seed', 'eval'].includes(mode) ||
  process.env.NODE_ENV === 'production' ||
  process.env.K_SERVICE ||
  process.env.DATABASE_URL ||
  process.env.PGHOST
)
  throw new Error('Run the lab locally without a remote database connection.');
process.env.PGLITE_DIR =
  mode === 'eval' ? 'memory://' : resolve('.data/recommendation-lab-v1');
process.env.AI_EMBEDDINGS_ENABLED = 'false';
const profiles = makeProfiles();
const owner = profiles[0].id;
const sibling = fixtureId(3, 99);
const demoNames: Record<number, [string, string]> = {
  0: ['owner', '김하늘'],
  5: ['designer', '이서윤'],
  4: ['frontend', '박도현'],
  15: ['data', '정유진'],
  1: ['backend', '최지호'],
};
async function seed() {
  await transaction(async (tx) => {
    const existing = await tx.query<{ id: string }>(
      'SELECT id FROM users LIMIT 1',
    );
    if (existing.rows.length) {
      assert(
        (
          await tx.query('SELECT id FROM users WHERE id=$1 AND google_sub=$2', [
            owner,
            'demo:owner',
          ])
        ).rows.length,
        'Unexpected DB in the lab directory',
      );
      return;
    }
    const records = profiles.map((p) => ({
      ...p,
      name: demoNames[p.i]?.[1] ?? p.name,
      sub: demoNames[p.i] ? 'demo:' + demoNames[p.i][0] : null,
    }));
    await tx.query(
      `INSERT INTO users(id,name,major,bio,roles,skills,interests,google_sub,email,school_email,school_verified_at,profile_public,participation,created_at)
     SELECT id,name,major,bio,roles,skills,interests,sub,'fixture-'||i||'@example.invalid','campuscrew-fixture-'||i||'@'||school,
     CASE WHEN verified THEN created END,public,CASE WHEN busy THEN 'busy' ELSE 'looking' END,created
     FROM jsonb_to_recordset($1::jsonb) AS f(id uuid,i int,name text,major text,bio text,roles text[],skills text[],interests text[],sub text,school text,verified bool,public bool,busy bool,created timestamptz)`,
      [JSON.stringify(records)],
    );
    for (const p of projects) {
      const description = `${p.title}의 팀원을 찾습니다. 역할을 선택해 함께할 동료를 살펴보세요.`;
      await tx.query(
        'INSERT INTO projects(id,owner_id,title,description,category) VALUES($1,$2,$3,$4,$5)',
        [p.id, owner, p.title, description, p.category],
      );
      await tx.query(
        `INSERT INTO recruitments(id,project_id,title,description,role,skills,interests,capacity,weekly_hours,mode,deadline)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,3,'hybrid','2099-12-31')`,
        [
          p.post,
          p.id,
          p.title + ' 팀원 모집',
          description,
          p.roles.map((r) => r.role).join(' · '),
          p.roles.flatMap((r) => r.skills.slice(0, 2)),
          [p.interest],
          p.roles.length * 2,
        ],
      );
      for (const [position, r] of p.roles.entries())
        await tx.query(
          'INSERT INTO recruitment_roles(id,recruitment_id,name,capacity,position,skills) VALUES($1,$2,$3,2,$4,$5)',
          [r.slot, p.post, r.role, position, r.skills.slice(0, 2)],
        );
    }
    const first = projects[0];
    await tx.query(
      `INSERT INTO recruitments(id,project_id,title,description,role,capacity,weekly_hours,mode,deadline,status)
      VALUES($1,$2,'기존 팀원 모집','이미 완료된 모집입니다.','팀원',1,2,'online','2099-12-31','closed')`,
      [sibling, first.id],
    );
    await tx.query(
      'INSERT INTO user_blocks(user_id,blocked_id) VALUES ($1,$2),($3,$1)',
      [owner, profiles[51].id, profiles[52].id],
    );
    for (const [i, index, status, kind] of [
      [53, 0, 'pending', 'invitation'],
      [54, 0, 'pending', 'application'],
      [55, 0, 'rejected', 'invitation'],
      [57, 0, 'withdrawn', 'application'],
      [58, 1, 'joined', 'application'],
    ] as const) {
      await tx.query(
        'INSERT INTO connections(id,recruitment_id,candidate_id,status,kind,message,role_id) VALUES($1,$2,$3,$4,$5,$6,$7)',
        [
          fixtureId(5, i),
          index ? sibling : first.post,
          profiles[i].id,
          status,
          kind,
          '로컬 검증용 참여 기록',
          index ? null : first.roles[0].slot,
        ],
      );
    }
  });
}
async function evaluate() {
  const labels = new Map(profiles.map((p) => [p.id, p]));
  const eligible = profiles.filter(
    (p) =>
      p.i !== 0 &&
      p.verified &&
      p.public &&
      !p.busy &&
      p.school === 'ajou.ac.kr' &&
      ![51, 52].includes(p.i),
  );
  const checkPool = (rows: { id: string }[], expected: typeof profiles) =>
    assert.deepEqual(
      rows.map((x) => x.id).sort(),
      expected.map((x) => x.id).sort(),
    );
  checkPool(await publicCandidates(owner), eligible);
  let baselineHits = 0,
    roleHits = 0,
    slots = 0,
    policyChecks = 0,
    baselineReturned = 0,
    roleReturned = 0;
  let relevantTotal = 0,
    relevantFound = 0;
  const timings: number[] = [];
  const rows: string[] = [];
  const samples: string[] = [];
  for (const p of projects) {
    const post = await recruitment(p.post);
    const pool = await publicCandidates(owner, post);
    const expected = eligible.filter(
      (u) => p !== projects[0] || ![53, 54, 55, 58].includes(u.i),
    );
    checkPool(pool, expected);
    for (const scenario of p.roles) {
      const role = post.role_slots.find((r) => r.id === scenario.slot)!;
      const truth = expected.filter((u) => u.relevant.includes(scenario.id));
      const relevant = (id: string) =>
        labels.get(id)!.relevant.includes(scenario.id);
      const baseline = (await rankCandidates(pool, post)).items.slice(0, 5);
      const results = rankRoleCandidates(pool, post, role);
      const allowed = new Set(expected.map((u) => u.id));
      for (const item of results) {
        assert(allowed.has(item.user.id));
        policyChecks++;
      }
      relevantTotal += truth.length;
      relevantFound += results.filter((x) => relevant(x.user.id)).length;
      const top = results.slice(0, 5);
      const oldHits = baseline.filter((x) => relevant(x.user.id)).length,
        hits = top.filter((x) => relevant(x.user.id)).length;
      if (truth.length >= 5) {
        slots += 5;
        baselineHits += oldHits;
        roleHits += hits;
        baselineReturned += baseline.length;
        roleReturned += top.length;
      }
      if (scenario.id === 'sign') {
        assert.equal(truth.length, 0);
        assert.equal(results.length, 0);
      }
      if (scenario.id === 'braille') {
        assert.equal(truth.length, 1);
        assert.equal(top.length, 1);
        assert(relevant(top[0].user.id));
      }
      rows.push(
        `| ${p.title} · ${role.name} | ${truth.length} | ${oldHits}/${baseline.length} | ${hits}/${top.length} | ${results.length} |`,
      );
      samples.push(
        `### ${p.title} · ${role.name}\n\n기존 상위 후보 · ${baseline.map((x) => x.user.name).join(', ')}\n\n${top.map((x) => `- ${x.user.name} (${relevant(x.user.id) ? '적합' : '비적합'}) · ${x.match.reasons.join(' / ')}`).join('\n') || '추천 후보 없음'}`,
      );
      const missed = truth.find(
        (t) => !results.some((x) => x.user.id === t.id),
      );
      if (missed)
        samples.push(
          `누락 사례 · ${missed.name} · ${missed.bio || '소개 미등록'}`,
        );
      for (let repeat = 0; repeat < 3; repeat++) {
        const start = performance.now();
        rankRoleCandidates(await publicCandidates(owner, post), post, role);
        timings.push(performance.now() - start);
      }
    }
  }
  const first = await recruitment(projects[0].post);
  const users = await publicCandidates(owner, first);
  const role = first.role_slots[0];
  for (const post of [
    { ...first, status: 'closed' as const },
    { ...first, deadline: '2000-01-01' },
  ]) {
    assert(!isOpen(post));
    assert.equal(rankRoleCandidates(users, post, role).length, 0);
  }
  const full = { ...role, external_filled: role.capacity };
  assert.equal(
    rankRoleCandidates(users, { ...first, role_slots: [full] }, full).length,
    0,
  );
  // Isolate overlapping fixture flags in the disposable evaluation database.
  // Each of these controls now satisfies the base same-school visibility policy.
  const controls = [51, 52, 53, 54, 55, 57, 58].map((i) => profiles[i].id);
  await query(
    "UPDATE users SET school_verified_at=created_at,profile_public=true,participation='looking' WHERE id=ANY($1::uuid[])",
    [controls],
  );
  const directory = new Set((await publicCandidates(owner)).map((u) => u.id));
  const scoped = new Set(
    (await publicCandidates(owner, first)).map((u) => u.id),
  );
  const other = new Set(
    (await publicCandidates(owner, await recruitment(projects[1].post))).map(
      (u) => u.id,
    ),
  );
  for (const i of [51, 52])
    assert(!directory.has(profiles[i].id) && !scoped.has(profiles[i].id));
  for (const i of [53, 54, 55, 58])
    assert(
      directory.has(profiles[i].id) &&
        other.has(profiles[i].id) &&
        !scoped.has(profiles[i].id),
    );
  assert(
    scoped.has(profiles[57].id),
    'Withdrawn applications can be invited again',
  );
  assert.equal(
    (
      await publicCandidates(
        profiles.find((p) => !p.verified && !controls.includes(p.id))!.id,
      )
    ).length,
    0,
  );
  const ms = (p: number) =>
    timings
      .toSorted((a, b) => a - b)
      [Math.ceil(timings.length * p) - 1].toFixed(1);
  const summary = `일반 역할 상위 5명 적중 · 기존 ${baselineHits}/${slots}, 역할별 ${roleHits}/${slots}. 반환 ${baselineReturned}/${roleReturned}명.\n\n전체 적합 후보·역할 조합 중 ${relevantFound}/${relevantTotal}개가 추천 목록에 포함됐습니다.\n\n추천 자격 위반 0건 / ${policyChecks}건 검사. 로컬 DB 후보 조회와 순위 계산 ${timings.length}회 · 중앙값 ${ms(0.5)}ms, 95백분위 ${ms(0.95)}ms.`;
  const diversity = `가상 프로필 ${profiles.length}명 (비교 사례 50명, 시드 생성 950명). 전공 ${new Set(profiles.map((p) => p.major)).size}개, 자기소개 없는 프로필 ${profiles.filter((p) => !p.bio).length}명, 역량 미등록 ${profiles.filter((p) => !p.skills.length).length}명, 복수 희망 역할 ${profiles.filter((p) => p.roles.length > 1).length}명. 일반 검색에 공개되는 후보 ${eligible.length}명.`;
  const report = `# 로컬 팀원 추천 평가\n\n${diversity}\n\n${summary}\n\n정답은 가상 인물이 수행한 활동에 부여한 역할입니다. 순위 계산에는 이 라벨이 전달되지 않습니다. 일반 역할 지표는 정답 후보가 5명 이상인 역할만 집계합니다. 희소 역할은 반환 수와 함께 별도 확인합니다. 동일 후보 풀에 기존 모집글 단위 규칙과 역할별 규칙을 각각 적용했습니다. 동점이면 두 방식 모두 최신 등록순을 적용합니다. 실사용자 평가 및 전체 페이지 응답 시간은 포함하지 않습니다.\n\n| 모집 · 역할 | 적합 후보 | 기존 적중/반환 | 역할별 적중/반환 | 역할별 전체 반환 |\n|---|---:|---:|---:|---:|\n${rows.join('\n')}\n\n${samples.join('\n\n')}\n`;
  await mkdir('work', { recursive: true });
  await writeFile('work/recommendation-evaluation.md', report);
  console.log(diversity + '\n' + summary + '\n' + rows.join('\n'));
}
try {
  await seed();
  if (mode === 'eval') await evaluate();
  else console.log('Local recommendation fixture database ready.');
} finally {
  await closeDb();
}
