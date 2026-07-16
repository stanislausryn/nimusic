import { getDB, albums, artists, tracks } from '@nimusic/database';
import { env } from '../utils/env';
import { initDB, closeDB } from '@nimusic/database';
import { sql } from 'drizzle-orm';

async function run() {
  initDB(env.DATABASE_URL);
  const db = getDB();
  
  console.log('Truncating tables...');
  await db.execute(sql`TRUNCATE tracks, albums, artists CASCADE`);
  console.log('Done.');
  
  await closeDB();
}

run().catch(console.error);
