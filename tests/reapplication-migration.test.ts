import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('upgrade preserves existing cancelled request and applies idempotently', async () => {
  const db = new PGlite();
  try {
    for (const f of ['001_initial.sql', '002_matching.sql'])
      await db.exec(
        await readFile(new URL(`../migrations/${f}`, import.meta.url), 'utf8'),
      );
    const owner = '10000000-0000-4000-8000-000000000001',
      candidate = '10000000-0000-4000-8000-000000000002';
    const project = '20000000-0000-4000-8000-000000000001',
      post = '30000000-0000-4000-8000-000000000001',
      old = '40000000-0000-4000-8000-000000000001',
      fresh = '40000000-0000-4000-8000-000000000002';
    for (const id of [owner, candidate])
      await db.query(
        "INSERT INTO users(id,email,name) VALUES($1,$2,'기존 사용자')",
        [id, id + '@test.invalid'],
      );
    await db.query(
      "INSERT INTO projects(id,owner_id,title,description,category) VALUES($1,$2,'기존 프로젝트','기존 소개','side')",
      [project, owner],
    );
    await db.query(
      "INSERT INTO recruitments(id,project_id,title,role,description,capacity,weekly_hours,mode,deadline) VALUES($1,$2,'기존 모집','개발','기존 소개',1,4,'online','2099-12-31')",
      [post, project],
    );
    await db.query(
      "INSERT INTO connections(id,recruitment_id,candidate_id,kind,message,status) VALUES($1,$2,$3,'application','기존 지원','withdrawn')",
      [old, post, candidate],
    );
    const migration = await readFile(
      new URL('../migrations/003_reapplication.sql', import.meta.url),
      'utf8',
    );
    await db.exec(migration);
    await db.exec(migration);
    await db.query(
      "INSERT INTO connections(id,recruitment_id,candidate_id,kind,message) VALUES($1,$2,$3,'application','새 지원')",
      [fresh, post, candidate],
    );
    const result = await db.query<{ id: string; status: string }>(
      'SELECT id,status FROM connections ORDER BY id',
    );
    assert.deepEqual(result.rows, [
      { id: old, status: 'withdrawn' },
      { id: fresh, status: 'pending' },
    ]);
    await assert.rejects(() =>
      db.query(
        "INSERT INTO connections(id,recruitment_id,candidate_id,kind,message) VALUES('40000000-0000-4000-8000-000000000003',$1,$2,'application','중복 지원')",
        [post, candidate],
      ),
    );
  } finally {
    await db.close();
  }
});
