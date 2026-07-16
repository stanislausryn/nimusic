import { getDB, tracks } from './src';
import { eq } from 'drizzle-orm';

async function run() {
  const db = getDB();
  const res = await db.select({
    id: tracks.id,
    hasLyrics: tracks.hasEmbeddedLyrics,
    lyrics: tracks.lyrics
  }).from(tracks).where(eq(tracks.title, 'LEMONADE'));
  console.log(JSON.stringify(res, null, 2));
  process.exit(0);
}
run().catch(e => { console.error(e); process.exit(1); });
