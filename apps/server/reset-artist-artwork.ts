import { initDB, closeDB, getDB, artists } from '@nimusic/database';
import { artworkService } from './src/services/artwork-service';
import { env } from './src/utils/env';
import fs from 'node:fs/promises';
import path from 'node:path';

async function main() {
  initDB(env.DATABASE_URL);
  const db = getDB();

  console.log('Clearing artist artwork in DB...');
  await db.update(artists).set({ artworkPath: null });

  console.log('Clearing artist artwork files...');
  const artistsCacheDir = path.join(process.cwd(), 'data', 'artwork', 'artists');
  try {
    const files = await fs.readdir(artistsCacheDir);
    for (const file of files) {
      await fs.unlink(path.join(artistsCacheDir, file));
    }
  } catch (err) {
    console.log('No files to delete or directory missing.');
  }

  console.log('Refetching artist artwork from Deezer...');
  await artworkService.init();
  
  const allArtists = await db.select().from(artists);
  for (const artist of allArtists) {
    console.log(`Fetching artwork for ${artist.name}...`);
    await artworkService.processArtistArtwork(artist.id, artist.name);
  }

  console.log('Done.');
  await closeDB();
}

main().catch(console.error);
