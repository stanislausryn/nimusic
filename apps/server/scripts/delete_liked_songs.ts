import 'dotenv/config';
import { getDB, playlists } from '@nimusic/database';
import { like } from 'drizzle-orm';

async function run() {
  try {
    const db = getDB();
    await db.delete(playlists).where(like(playlists.id, 'liked-songs-%'));
    console.log('Deleted liked songs playlists successfully.');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    process.exit(0);
  }
}

run();
