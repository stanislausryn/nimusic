import { getDB, albums } from '@nimusic/database';
import { eq, and } from 'drizzle-orm';
import { nanoid } from 'nanoid';

export class AlbumRepository {
  private cache = new Map<string, Promise<string>>();

  /**
   * Finds an album by title and artist, or creates one if it doesn't exist.
   */
  async findOrCreate(title: string, artistId: string | null, artistName: string | null, year: number | null): Promise<string> {
    const cacheKey = `${artistId || ''}::${title}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }
    
    const promise = this._findOrCreate(title, artistId, artistName, year);
    this.cache.set(cacheKey, promise);
    
    try {
      return await promise;
    } catch (e) {
      this.cache.delete(cacheKey);
      throw e;
    }
  }

  private async _findOrCreate(title: string, artistId: string | null, artistName: string | null, year: number | null): Promise<string> {
    const db = getDB();
    
    // Simplistic: assume title matches uniquely per artist.
    const condition = artistId 
      ? and(eq(albums.title, title), eq(albums.artistId, artistId))
      : eq(albums.title, title);

    const existing = await db
      .select({ id: albums.id })
      .from(albums)
      .where(condition)
      .limit(1);

    if (existing.length > 0 && existing[0]) {
      return existing[0].id;
    }

    const newId = nanoid();
    await db.insert(albums).values({
      id: newId,
      title,
      artistId,
      artistName,
      year,
      trackCount: 0,
      totalDurationMs: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return newId;
  }

  async updateArtwork(albumId: string, artworkPath: string): Promise<void> {
    const db = getDB();
    await db.update(albums)
      .set({ artworkPath, updatedAt: new Date() })
      .where(eq(albums.id, albumId));
  }
}
