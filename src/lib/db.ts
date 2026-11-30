import { Pool } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { schema } from './schema';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export interface Executor {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
interface Connection {
  transaction<T>(work: (tx: Executor) => Promise<T>): Promise<T>;
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  close(): Promise<void>;
}
const globalDB = globalThis as unknown as { campusDB?: Promise<Connection> };
export async function db(): Promise<Connection> {
  if (!globalDB.campusDB) globalDB.campusDB = connect();
  return globalDB.campusDB;
}
async function connect(): Promise<Connection> {
  if (process.env.DATABASE_URL || process.env.PGHOST) {
    const pool = new Pool({
      ...(process.env.DATABASE_URL
        ? { connectionString: process.env.DATABASE_URL }
        : {}),
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
    return {
      query: async <T>(sql: string, params?: unknown[]) => ({
        rows: (await pool.query(sql, params)).rows as T[],
      }),
      transaction: async (work) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await work({
            query: async <T>(sql: string, params?: unknown[]) => ({
              rows: (await client.query(sql, params)).rows as T[],
            }),
          });
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
  }
  if (process.env.NODE_ENV === 'production' || process.env.K_SERVICE) {
    throw new Error(
      'Production requires DATABASE_URL or Cloud SQL PGHOST. Local storage is not allowed.',
    );
  }
  const directory = process.env.PGLITE_DIR || '.data/postgres';
  if (!directory.startsWith('memory://'))
    await mkdir(dirname(resolve(/* turbopackIgnore: true */ directory)), {
      recursive: true,
    });
  const pg = new PGlite(directory);
  await pg.waitReady;
  await pg.exec(schema);
  return {
    query: <T>(sql: string, params?: unknown[]) => pg.query<T>(sql, params),
    transaction: (work) => pg.transaction((tx) => work(tx)),
    close: () => pg.close(),
  };
}
export async function query<T>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return (await (await db()).query<T>(sql, params)).rows;
}
export async function closeDb() {
  if (globalDB.campusDB) {
    await (await globalDB.campusDB).close();
    delete globalDB.campusDB;
  }
}

export async function transaction<T>(work: (tx: Executor) => Promise<T>) {
  return (await db()).transaction(work);
}
