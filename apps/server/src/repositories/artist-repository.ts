import { getDB, artists } from '@nimusic/database';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';

export class ArtistRepository {
  private cache = new Map<string, Promise<string>>();

  /**
   * Finds an artist by name, or creates one if it doesn't exist.
   */
  async findOrCreate(name: string): Promise<string> {
    if (this.cache.has(name)) {
      return this.cache.get(name)!;
    }
    const promise = this._findOrCreate(name);
    this.cache.set(name, promise);
    
    try {
      return await promise;
    } catch (e) {
      this.cache.delete(name);
      throw e;
    }
  }

  private async _findOrCreate(name: string): Promise<string> {
    const db = getDB();
    
    const existing = await db
      .select({ id: artists.id })
      .from(artists)
      .where(eq(artists.name, name))
      .limit(1);

    if (existing.length > 0 && existing[0]) {
      return existing[0].id;
    }

    const newId = nanoid();
    // Simplified sort name logic
    const sortName = name.replace(/^(The|A|An)\s+/i, '');
    
    await db.insert(artists).values({
      id: newId,
      name,
      sortName,
      trackCount: 0,
      albumCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return newId;
  }
}
