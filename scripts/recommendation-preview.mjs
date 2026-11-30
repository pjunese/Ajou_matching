// Keep the regular dev server's build cache, OAuth configuration and database separate.
import { mkdtemp, cp, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { constants } from 'node:fs';
import { resolve, join } from 'node:path';
import net from 'node:net';
if (
  process.env.K_SERVICE ||
  process.env.NODE_ENV === 'production' ||
  process.env.DATABASE_URL ||
  process.env.PGHOST
)
  throw new Error('Start this preview locally without a remote DB connection.');
const port = 3107;
const server = net.createServer();
await new Promise((ok, fail) =>
  server.once('error', fail).listen(port, '127.0.0.1', () => server.close(ok)),
);
const root = process.cwd();
const run = await mkdtemp(join(tmpdir(), 'campuscrew-recommendations-'));
for (const file of ['src', 'public', 'node_modules'])
  await cp(join(root, file), join(run, file), {
    recursive: true,
    verbatimSymlinks: true,
    mode: constants.COPYFILE_FICLONE,
  });
for (const file of [
  'next.config.ts',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'next-env.d.ts',
])
  await cp(join(root, file), join(run, file));
const env = {
  ...process.env,
  NODE_ENV: 'development',
  PGLITE_DIR: resolve('.data/recommendation-lab-v1'),
  ENABLE_DEMO: 'true',
  DATABASE_URL: '',
  PGHOST: '',
  SMTP_HOST: '',
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
  APP_URL: `http://127.0.0.1:${port}`,
  APP_SECRET: 'local-synthetic-recommendation-preview-only',
  AI_EMBEDDINGS_ENABLED: 'false',
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_DIST_DIR: '.next',
};
const seed = spawnSync(
  process.execPath,
  ['--import', 'tsx', 'scripts/recommendation-lab.ts', 'seed'],
  { env, stdio: 'inherit' },
);
if (seed.status !== 0) process.exit(seed.status ?? 1);
const child = spawn(
  process.execPath,
  [
    join(run, 'node_modules/next/dist/bin/next'),
    'dev',
    '--turbopack',
    '--hostname',
    '127.0.0.1',
    '--port',
    String(port),
  ],
  { cwd: run, env, stdio: 'inherit' },
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => child.kill(signal));
child.on('exit', async (code) => {
  await rm(run, { recursive: true, force: true });
  process.exit(code ?? 0);
});
