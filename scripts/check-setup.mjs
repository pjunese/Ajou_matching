// Read-only: never prints secret values or sends email.
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

if (existsSync('.env.local')) loadEnvFile('.env.local');
const env = process.env;
const production = process.argv.includes('--production');
let missing = 0;
function report(label, ready, detail) {
  if (!ready) missing += 1;
  console.log(
    `${ready ? 'OK' : 'TODO'}  ${label}${detail ? ` — ${detail}` : ''}`,
  );
}
const filled = (key) =>
  Boolean(env[key]?.trim()) && !/^replace-|^YOUR_/.test(env[key]);
report('Google Cloud 프로젝트', filled('GOOGLE_CLOUD_PROJECT'));
report(
  'Google 로그인',
  filled('GOOGLE_CLIENT_ID') && filled('GOOGLE_CLIENT_SECRET'),
  filled('GOOGLE_CLIENT_ID') && filled('GOOGLE_CLIENT_SECRET')
    ? '키 설정됨, 실제 로그인 검증은 별도'
    : 'OAuth 웹 클라이언트 필요',
);
report(
  '학교메일 발송',
  ['SMTP_HOST', 'SMTP_FROM', 'SMTP_USER', 'SMTP_PASSWORD'].every(filled),
  'SMTP 발신 도메인 인증은 공급자에서 별도로 확인',
);
report('인증코드 보호 키', filled('APP_SECRET') && env.APP_SECRET.length >= 32);
if (production) {
  let url;
  try {
    url = new URL(env.APP_URL);
  } catch {
    /* Report invalid URL below. */
  }
  report(
    '운영 HTTPS 주소',
    !!url &&
      url.protocol === 'https:' &&
      !['localhost', '127.0.0.1'].includes(url.hostname),
  );
  report(
    '운영 데이터베이스',
    filled('DATABASE_URL') ||
      ['PGHOST', 'PGDATABASE', 'PGUSER', 'PGPASSWORD'].every(filled),
  );
  report('개발 로그인 비활성화', env.ENABLE_DEMO !== 'true');
}
console.log(
  `INFO  AI 의미 추천: ${env.AI_EMBEDDINGS_ENABLED === 'true' ? '활성화 설정됨 — 권한과 색인 별도 확인 필요' : '아직 비활성화 — 조건 기반 추천 사용'}`,
);
console.log(
  '\n이 점검은 설정 유무만 확인합니다. 실제 로그인·메일 수신·DB 연결·배포 성공을 보장하지 않습니다.',
);
process.exitCode = missing ? 1 : 0;
