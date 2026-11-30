import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { appURL, cookieOptions, createSession } from '@/lib/auth';
import { query } from '@/lib/db';
export async function GET(request: Request) {
  const jar = await cookies();
  const stored = jar.get('cc_oauth')?.value;
  jar.set('cc_oauth', '', {
    ...cookieOptions(),
    path: '/api/auth/google',
    maxAge: 0,
  });
  try {
    if (!stored) throw new Error('Missing OAuth state');
    const flow = JSON.parse(Buffer.from(stored, 'base64url').toString());
    const params = new URL(request.url).searchParams;
    if (
      !params.get('code') ||
      params.get('state') !== flow.state ||
      Date.now() - flow.created > 600000
    )
      throw new Error('Invalid OAuth state');
    const client = new OAuth2Client(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${appURL()}/api/auth/google/callback`,
    );
    const { tokens } = await client.getToken({
      code: params.get('code')!,
      codeVerifier: flow.verifier,
    });
    if (!tokens.id_token) throw new Error('Missing ID token');
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const info = ticket.getPayload() as ReturnType<typeof ticket.getPayload> & {
      nonce?: string;
    };
    if (
      !info?.sub ||
      !info.email ||
      !info.email_verified ||
      info.nonce !== flow.nonce
    )
      throw new Error('Invalid identity');
    const rows = await query<{ id: string }>(
      `INSERT INTO users(id,google_sub,email,name) VALUES($1,$2,$3,$4) ON CONFLICT(google_sub) DO UPDATE SET email=EXCLUDED.email RETURNING id`,
      [
        randomUUID(),
        info.sub,
        info.email.toLowerCase(),
        info.name || 'CampusCrew 사용자',
      ],
    );
    await createSession(rows[0].id);
    return NextResponse.redirect(`${appURL()}/profile`);
  } catch {
    return NextResponse.redirect(`${appURL()}/login?error=oauth`);
  }
}
