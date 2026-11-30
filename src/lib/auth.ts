import { randomBytes, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { query } from './db';
import type { User } from './types';
export const sha = (v: string) => createHash('sha256').update(v).digest('hex');
export function isDemo() {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.ENABLE_DEMO === 'true' &&
    !process.env.K_SERVICE
  );
}
export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
});
export function appURL() {
  const url = process.env.APP_URL || 'http://localhost:3000';
  if (process.env.NODE_ENV === 'production' && !url.startsWith('https://'))
    throw new Error('HTTPS APP_URL required');
  return new URL(url).origin;
}
export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get('cc_session')?.value;
  if (!token) return null;
  return (
    (
      await query<User>(
        `SELECT u.id,u.name,u.email,u.major,u.bio,u.skills,u.interests,u.roles,u.school_email,u.school_verified_at,
          (u.profile_public AND u.participation<>'busy') AS profile_public
         FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now()`,
        [sha(token)],
      )
    )[0] || null
  );
}
export async function createSession(userId: string) {
  const jar = await cookies();
  const old = jar.get('cc_session')?.value;
  if (old) await query('DELETE FROM sessions WHERE token_hash=$1', [sha(old)]);
  const token = randomBytes(32).toString('base64url');
  await query(
    `INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')`,
    [sha(token), userId],
  );
  jar.set('cc_session', token, { ...cookieOptions(), maxAge: 604800 });
}
export async function logout() {
  const jar = await cookies();
  const token = jar.get('cc_session')?.value;
  if (token)
    await query('DELETE FROM sessions WHERE token_hash=$1', [sha(token)]);
  jar.delete('cc_session');
}
export function assertOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const allowed = [appURL()];
  if (process.env.NODE_ENV === 'development')
    allowed.push('http://127.0.0.1:3000');
  if (!origin || !allowed.includes(origin))
    throw new AppError('허용되지 않은 요청입니다.', 403);
}
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function requireUser(verified = false) {
  const user = await currentUser();
  if (!user) throw new AppError('먼저 로그인해주세요.', 401);
  if (verified && !user.school_verified_at)
    throw new AppError('학교메일 인증이 필요합니다.', 403);
  return user;
}
