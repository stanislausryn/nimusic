import { initDB, getDB, playlists, playlistTracks } from '@nimusic/database';
import { like } from 'drizzle-orm';

async function run() {
  initDB('postgresql://nimusic:nimusic@localhost:5432/nimusic');
  const db = getDB();
  await db.delete(playlistTracks).where(like(playlistTracks.playlistId, 'liked-songs-%'));
  await db.delete(playlists).where(like(playlists.id, 'liked-songs-%'));
  console.log('Deleted liked songs playlists');
  process.exit(0);
}

run().catch(console.error);
