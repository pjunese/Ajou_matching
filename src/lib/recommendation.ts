import { createHash } from 'node:crypto';
import { GoogleAuth } from 'google-auth-library';
import { query } from './db';
import { remainingSeats } from './types';
import type { Recruitment, User, Match } from './types';

const normalized = (s: string) => s.trim().toLocaleLowerCase();
export const overlap = (a: string[], b: string[]) =>
  a.filter((v) => b.some((x) => normalized(x) === normalized(v)));
function matchingRole(
  user: Pick<User, 'roles'>,
  post: Pick<Recruitment, 'role'> & Partial<Pick<Recruitment, 'role_slots'>>,
) {
  const names = post.role_slots
    ?.filter((r) => remainingSeats(r) > 0)
    .map((r) => r.name) ?? [post.role];
  return names.find((name) =>
    user.roles.some((v) => normalized(v) === normalized(name)),
  );
}
export function matchProfile(
  user: Pick<User, 'skills' | 'interests' | 'roles'>,
  post: Pick<Recruitment, 'skills' | 'interests' | 'role'> &
    Partial<Pick<Recruitment, 'role_slots'>>,
): Match {
  const skills = overlap(post.skills, user.skills),
    interests = overlap(post.interests, user.interests);
  const role = matchingRole(user, post);
  const reasons: string[] = [];
  let score = 0;
  if (role) {
    score += 37.5;
    reasons.push(`희망 역할 ‘${role}’와 일치해요`);
  }
  if (skills.length) {
    score += (37.5 * skills.length) / Math.max(post.skills.length, 1);
    reasons.push(`${skills.join(' · ')} 역량이 맞아요`);
  }
  if (interests.length) {
    score += (25 * interests.length) / Math.max(post.interests.length, 1);
    reasons.push(`${interests.join(' · ')}에 함께 관심이 있어요`);
  }
  if (!reasons.length) reasons.push('관심분야와 역할을 직접 비교해보세요');
  return { score, reasons };
}
export function profileText(
  u: Pick<User, 'bio' | 'skills' | 'interests' | 'roles'>,
) {
  return `관심 활동: ${u.bio}\n희망 역할: ${u.roles.join(', ')}\n기술: ${u.skills.join(', ')}\n관심분야: ${u.interests.join(', ')}`;
}
export function postText(p: Recruitment) {
  return `프로젝트: ${p.project_title}\n${p.project_description}\n모집: ${p.title}\n${p.description}\n역할: ${p.role}\n기술: ${p.skills.join(', ')}\n관심분야: ${p.interests.join(', ')}`;
}
const model = () =>
  process.env.VERTEX_EMBEDDING_MODEL || 'gemini-embedding-001';
export const embeddingKey = (text: string) =>
  createHash('sha256')
    .update(`${model()}:768:SEMANTIC_SIMILARITY:${text}`)
    .digest('hex');
export function cosine(a: number[], b: number[]) {
  if (a.length !== b.length || !a.length) return 0;
  const dot = a.reduce((sum, n, i) => sum + n * b[i], 0);
  return (
    dot /
    (Math.sqrt(a.reduce((s, n) => s + n * n, 0)) *
      Math.sqrt(b.reduce((s, n) => s + n * n, 0)) || 1)
  );
}
export async function cachedEmbedding(text: string): Promise<number[] | null> {
  const row = (
    await query<{ values: number[] }>(
      'SELECT values FROM embeddings WHERE cache_key=$1',
      [embeddingKey(text)],
    )
  )[0];
  return row?.values || null;
}
// Explicit indexing job only: browsing never silently sends profiles to an AI API.
export async function indexEmbedding(text: string) {
  if (await cachedEmbedding(text)) return;
  if (
    process.env.AI_EMBEDDINGS_ENABLED !== 'true' ||
    !process.env.GOOGLE_CLOUD_PROJECT
  )
    throw new Error('Configure Vertex AI before indexing');
  const auth = new GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  const token = await auth.getAccessToken();
  const location = process.env.VERTEX_LOCATION || 'us-central1';
  const endpoint = `https://${location}-aiplatform.googleapis.com/v1/projects/${process.env.GOOGLE_CLOUD_PROJECT}/locations/${location}/publishers/google/models/${model()}:predict`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      instances: [
        { content: text.slice(0, 6000), task_type: 'SEMANTIC_SIMILARITY' },
      ],
      parameters: { outputDimensionality: 768, autoTruncate: true },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new Error(`Vertex embedding failed (${response.status})`);
  const result = await response.json();
  const vector = result.predictions?.[0]?.embeddings?.values;
  if (
    !Array.isArray(vector) ||
    vector.length !== 768 ||
    !vector.every(Number.isFinite)
  )
    throw new Error('Invalid embedding response');
  await query(
    'INSERT INTO embeddings(cache_key,values) VALUES($1,$2::jsonb) ON CONFLICT(cache_key) DO NOTHING',
    [embeddingKey(text), JSON.stringify(vector)],
  );
}
export async function rankPosts(posts: Recruitment[], user: User) {
  const enabled = process.env.AI_EMBEDDINGS_ENABLED === 'true';
  const uv = enabled ? await cachedEmbedding(profileText(user)) : null;
  const vectors = uv
    ? await Promise.all(posts.map((p) => cachedEmbedding(postText(p))))
    : [];
  const ai = !!uv && posts.length > 0 && vectors.every(Boolean);
  return {
    ai,
    items: posts
      .map((post, i) => {
        const match = matchProfile(user, post);
        if (ai)
          match.score =
            match.score * 0.65 + 35 * Math.max(0, cosine(uv!, vectors[i]!));
        return { post, match };
      })
      .sort(
        (a, b) =>
          b.match.score - a.match.score ||
          new Date(b.post.created_at).getTime() -
            new Date(a.post.created_at).getTime(),
      ),
  };
}
export async function rankCandidates<
  T extends Pick<User, 'skills' | 'roles' | 'bio' | 'interests'>,
>(users: T[], post: Recruitment) {
  const pv =
    process.env.AI_EMBEDDINGS_ENABLED === 'true'
      ? await cachedEmbedding(postText(post))
      : null;
  const vectors = pv
    ? await Promise.all(users.map((u) => cachedEmbedding(profileText(u))))
    : [];
  const ai = !!pv && users.length > 0 && vectors.every(Boolean);
  return {
    ai,
    items: users
      .map((user, i) => {
        const match = matchProfile(user, post);
        const role = matchingRole(user, post);
        if (role && !post.current_roles.includes(role)) {
          match.score += 10;
          match.reasons.unshift(`팀의 부족한 ‘${role}’ 역할을 보완해요`);
        }
        if (ai)
          match.score =
            match.score * 0.65 + 35 * Math.max(0, cosine(pv!, vectors[i]!));
        return { user, match };
      })
      .sort((a, b) => b.match.score - a.match.score),
  };
}
