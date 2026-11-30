import { readFile } from 'node:fs/promises';
import pg from 'pg';
if (!process.env.DATABASE_URL && !process.env.PGHOST)
  throw new Error('Database configuration required');
const pool = new pg.Pool({
  ...(process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {}),
  max: 1,
});
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(4192571)');
  for (const file of [
    '001_initial.sql',
    '002_matching.sql',
    '003_reapplication.sql',
    '004_recruitment_roles.sql',
    '005_school_mail_quota.sql',
    '006_role_skills.sql',
  ]) {
    const sql = await readFile(
      new URL(`../migrations/${file}`, import.meta.url),
      'utf8',
    );
    await client.query(sql);
  }
  await client.query('COMMIT');
  console.log('Migrations 001–006 applied.');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
  await pool.end();
}
