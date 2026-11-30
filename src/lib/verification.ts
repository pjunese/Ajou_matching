import { createHmac, randomInt } from 'node:crypto';
import nodemailer from 'nodemailer';
import { query, transaction } from './db';
import { AppError } from './auth';
import { schoolForEmail, schoolEmailGuide } from './schools';
function keyedHash(value: string) {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 32)
    throw new AppError('학교메일 인증 설정이 필요합니다.', 503);
  return createHmac('sha256', secret).update(value).digest('hex');
}
function digest(userId: string, email: string, code: string) {
  return keyedHash(`${userId}:${email}:${code}`);
}
export async function sendVerification(userId: string, email: string) {
  email = email.trim().toLowerCase();
  const school = schoolForEmail(email);
  if (!school)
    throw new AppError(`${schoolEmailGuide} 학교메일을 입력해주세요.`);
  if (
    process.env.NODE_ENV === 'production' &&
    (!process.env.SMTP_HOST || !process.env.SMTP_FROM)
  )
    throw new AppError('학교메일 발송 설정이 준비되지 않았습니다.', 503);
  const code = String(randomInt(100000, 1000000));
  // Tagged addresses share a quota. Deliver and verify the exact normalized address.
  const mailbox = email.replace(/\+[^@]*(?=@)/, '');
  const recipientHash = keyedHash(`school-mail-quota:${mailbox}`);
  await transaction(async (tx) => {
    const challenge = await tx.query(
      `INSERT INTO school_verifications(user_id,email,code_hash,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')
    ON CONFLICT(user_id) DO UPDATE SET email=EXCLUDED.email,code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,attempts=0,sent_at=now()
    WHERE school_verifications.sent_at < now()-interval '60 seconds' RETURNING user_id`,
      [userId, email, digest(userId, email, code)],
    );
    if (!challenge.rows.length)
      throw new AppError('인증 메일은 60초 뒤 다시 요청할 수 있어요.', 429);
    const quota = await tx.query(
      `INSERT INTO school_mail_daily_quota(send_day, recipient_hash, sends)
       VALUES ((now() AT TIME ZONE 'Asia/Seoul')::date, $1, 1)
       ON CONFLICT (send_day, recipient_hash) DO UPDATE SET sends=school_mail_daily_quota.sends+1
       WHERE school_mail_daily_quota.sends < 5 RETURNING sends`,
      [recipientHash],
    );
    if (!quota.rows.length)
      throw new AppError(
        '이 메일 주소의 오늘 발송 한도(5회)에 도달했어요. 한국시간 자정 이후 다시 요청해주세요.',
        429,
      );
    await tx.query(
      "DELETE FROM school_mail_daily_quota WHERE send_day < (now() AT TIME ZONE 'Asia/Seoul')::date",
    );
  });
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT || 587);
    const mail = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
      connectionTimeout: 10000,
    });
    await mail.sendMail({
      from: process.env.SMTP_FROM,
      to: email,
      subject: `CampusCrew ${school.name} 이메일 인증`,
      text: `인증번호는 ${code} 입니다. 10분 안에 입력해주세요. 요청하지 않았다면 무시해주세요.`,
    });
  } else console.info(`[Local email verification] ${email}: ${code}`);
}
export async function verifySchool(userId: string, code: string) {
  if (!/^\d{6}$/.test(code))
    throw new AppError('6자리 인증번호를 입력해주세요.');
  const row = (
    await query<{ email: string; code_hash: string }>(
      `UPDATE school_verifications SET attempts=attempts+1 WHERE user_id=$1 AND expires_at>now() AND attempts<5 RETURNING email,code_hash`,
      [userId],
    )
  )[0];
  if (!row || row.code_hash !== digest(userId, row.email, code))
    throw new AppError(
      '인증번호가 틀리거나 만료되었습니다. 다시 확인해주세요.',
    );
  // Atomic consume-and-verify: a code can be used once, unique school_email prevents duplicate accounts.
  try {
    const result = await query(
      `WITH consumed AS (DELETE FROM school_verifications WHERE user_id=$1 AND code_hash=$2 RETURNING email)
      UPDATE users SET school_email=consumed.email,school_verified_at=now() FROM consumed WHERE users.id=$1 RETURNING users.id`,
      [userId, row.code_hash],
    );
    if (!result.length) throw new AppError('이미 사용한 인증번호입니다.');
  } catch (error) {
    const pgError = error as { code?: string; constraint?: string };
    if (
      pgError.code === '23505' &&
      pgError.constraint === 'users_school_email_key'
    ) {
      throw new AppError(
        '이 학교메일은 다른 Google 계정에 연결되어 있어요. 처음 인증할 때 사용한 Google 계정으로 로그인해주세요.',
        409,
      );
    }
    throw error;
  }
}
