import { db, closeDb } from '../src/lib/db';
import { schema } from '../src/lib/schema';
try {
  await (await db()).query(schema);
  console.log('Schema version 6 ready.');
} finally {
  await closeDb();
}
