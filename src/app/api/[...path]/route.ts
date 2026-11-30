import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import {
  createConnection,
  actConnection,
  sendMessage,
  conversation,
  listConnections,
  moderation,
  createRecruitment,
  editRecruitment,
  setRecruitmentStatus,
} from '@/lib/matching';
import { z, ZodError } from 'zod';
import {
  assertOrigin,
  requireUser,
  AppError,
  isDemo,
  createSession,
  logout,
} from '@/lib/auth';
import { query } from '@/lib/db';
import { profileInput, projectInput } from '@/lib/validation';
import { sendVerification, verifySchool } from '@/lib/verification';
type Context = { params: Promise<{ path: string[] }> };
async function handle(request: Request, context: Context) {
  try {
    if (request.method !== 'GET') assertOrigin(request);
    const path = (await context.params).path;
    if (request.method === 'POST' && path.join('/') === 'auth/demo') {
      if (!isDemo()) throw new AppError('지원하지 않는 경로입니다.', 404);
      const demo = await request.json().catch(() => ({}));
      const persona = z
        .enum(['owner', 'designer', 'frontend', 'data', 'backend'])
        .parse(demo.persona || 'owner');
      const user = (
        await query<{ id: string }>(
          `SELECT id FROM users WHERE google_sub=$1`,
          [`demo:${persona}`],
        )
      )[0];
      if (!user)
        throw new AppError('먼저 npm run db:seed를 실행해주세요.', 503);
      await createSession(user.id);
      return NextResponse.json({ ok: true });
    }
    if (request.method === 'POST' && path.join('/') === 'auth/logout') {
      await logout();
      return NextResponse.json({ ok: true });
    }
    const user = await requireUser();
    if (request.method === 'GET') {
      await requireUser(true);
      if (path.join('/') === 'notifications') {
        const rows = await query<{ count: number }>(
          'SELECT count(*)::int AS count FROM notifications WHERE user_id=$1 AND read_at IS NULL',
          [user.id],
        );
        return NextResponse.json(rows[0]);
      }
      if (path.join('/') === 'connections')
        return NextResponse.json(await listConnections(user.id));
      if (path[0] === 'connections' && path.length === 2)
        return NextResponse.json(await conversation(user.id, path[1]));
      throw new AppError('지원하지 않는 요청입니다.', 404);
    }
    const data = await request.json();
    if (path[0] === 'profile' && request.method === 'PATCH') {
      const p = profileInput.parse(data);
      // A still-open legacy form can submit "busy" with its public checkbox checked.
      const publish = p.profile_public && data.participation !== 'busy';
      await query(
        `UPDATE users SET name=$2,major=$3,bio=$4,skills=$5,interests=$6,roles=$7,profile_public=$8,
          participation=CASE WHEN $8 AND participation='busy' THEN 'open' ELSE participation END
         WHERE id=$1`,
        [
          user.id,
          p.name,
          p.major,
          p.bio,
          p.skills,
          p.interests,
          p.roles,
          publish,
        ],
      );
      return NextResponse.json({ ok: true });
    }
    if (path.join('/') === 'school/send' && request.method === 'POST') {
      if (user.school_verified_at)
        return NextResponse.json({ ok: true, verified: true });
      await sendVerification(user.id, String(data.email || ''));
      return NextResponse.json({ ok: true });
    }
    if (path.join('/') === 'school/verify' && request.method === 'POST') {
      if (user.school_verified_at)
        return NextResponse.json({ ok: true, verified: true });
      await verifySchool(user.id, String(data.code || ''));
      return NextResponse.json({ ok: true });
    }
    await requireUser(true);
    if (path[0] === 'connections') {
      if (path.length === 1 && request.method === 'POST')
        return NextResponse.json(await createConnection(user.id, data));
      if (path.length === 2 && request.method === 'PATCH')
        return NextResponse.json(
          await actConnection(
            user.id,
            path[1],
            String(data.action),
            data.readThrough,
          ),
        );
      if (
        path.length === 3 &&
        path[2] === 'messages' &&
        request.method === 'POST'
      )
        return NextResponse.json(
          await sendMessage(user.id, path[1], data.body),
        );
      if (
        path.length === 3 &&
        path[2] === 'moderation' &&
        request.method === 'POST'
      )
        return NextResponse.json(
          await moderation(user.id, path[1], String(data.action), data.reason),
        );
    }
    if (path.join('/') === 'notifications/read' && request.method === 'POST') {
      await query(
        'UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL',
        [user.id],
      );
      return NextResponse.json({ ok: true });
    }
    if (
      path[0] === 'projects' &&
      path.length === 1 &&
      request.method === 'POST'
    ) {
      const p = projectInput.parse(data),
        id = randomUUID();
      await query(
        `INSERT INTO projects(id,owner_id,title,description,category,course,professor,section,current_roles) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          id,
          user.id,
          p.title,
          p.description,
          p.category,
          p.course,
          p.professor,
          p.section,
          p.current_roles,
        ],
      );
      return NextResponse.json({ id });
    }
    if (
      path[0] === 'recruitments' &&
      path.length === 1 &&
      request.method === 'POST'
    ) {
      return NextResponse.json(await createRecruitment(user.id, data));
    }
    if (
      path[0] === 'recruitments' &&
      path.length === 2 &&
      request.method === 'PATCH'
    ) {
      z.string().uuid().parse(path[1]);
      return NextResponse.json(
        data.title !== undefined
          ? await editRecruitment(user.id, path[1], data)
          : await setRecruitmentStatus(user.id, path[1], data.status),
      );
    }
    throw new AppError('지원하지 않는 요청입니다.', 404);
  } catch (error) {
    if (error instanceof AppError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    if (error instanceof ZodError)
      return NextResponse.json(
        {
          error: '필수 항목과 입력 길이를 확인해주세요.',
          fields: error.issues.map((i) => i.path.join('.')),
        },
        { status: 400 },
      );
    if ((error as { code?: string }).code === '23505')
      return NextResponse.json(
        { error: '이미 다른 계정에 등록된 정보입니다.' },
        { status: 409 },
      );
    console.error(
      'Request failed',
      error instanceof Error ? error.name : 'unknown',
    );
    return NextResponse.json(
      { error: '요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해주세요.' },
      { status: 500 },
    );
  }
}
export const POST = handle;
export const PATCH = handle;

export async function GET(request: Request, context: Context) {
  const response = await handle(request, context);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
