import { getDB, settings } from '@nimusic/database';
import { eq } from 'drizzle-orm';

const STOP_WORDS = ['favorite', 'love', 'pls', 'seen live', 'awesome', 'best', 'my', 'the', 'is', 'darth vader', 'sarah bear'];
const GENRE_MAPPINGS: Record<string, string> = {
  'electropop': 'electro pop',
  'synthpop': 'synth pop',
  'indiepop': 'indie pop',
  'altrock': 'alt rock',
  'hiphop': 'hip hop',
  'postpunk': 'post punk',
  'kpop': 'k-pop',
  'jpop': 'j-pop'
};

export class LastFmService {
  private async getApiKey(): Promise<string | null> {
    const db = getDB();
    const row = await db.select().from(settings).where(eq(settings.key, 'lastfm_api_key')).limit(1);
    if (row.length > 0 && row[0]?.value) {
      return row[0]?.value as string;
    }
    return null;
  }

  public normalizeTags(tags: any[]): string[] {
    if (!tags) return [];
    const tagArray = Array.isArray(tags) ? tags : [tags];
    
    const processed = tagArray
      .map((t: any) => (typeof t === 'string' ? t : t?.name || ''))
      .filter((t: string) => typeof t === 'string')
      .map((t: string) => {
        let cleaned = t.trim().toLowerCase();
        // apply known mappings
        if (GENRE_MAPPINGS[cleaned]) cleaned = GENRE_MAPPINGS[cleaned] as string;
        return cleaned;
      })
      .filter((t: string) => {
        // Heuristic filtering
        if (!t || t.length < 2 || t.length > 25) return false; // reject too short/long
        if (/\d/.test(t) && !t.includes('2-step') && !t.includes('80s') && !t.includes('90s')) return false; // reject dates/years
        if (t.split(' ').length > 3) return false; // reject phrases with more than 3 words
        
        // reject stop words / weird phrases
        for (const stop of STOP_WORDS) {
          if (t.includes(stop)) return false;
        }

        return true;
      })
      // Title case the results
      .map((t: string) => t.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '));
      
    return [...new Set(processed)];
  }

  public async fetchTrackGenres(title: string, artistName: string): Promise<string[]> {
    try {
      const apiKey = await this.getApiKey();
      if (!apiKey) return [];

      const query = new URLSearchParams({
        method: 'track.getInfo',
        api_key: apiKey,
        artist: artistName,
        track: title,
        format: 'json',
        autocorrect: '1'
      });

      const res = await fetch(`http://ws.audioscrobbler.com/2.0/?${query.toString()}`);
      if (!res.ok) return [];

      const data = await res.json();
      if (data.track && data.track.toptags && data.track.toptags.tag) {
        const tags = data.track.toptags.tag;
        return this.normalizeTags(tags);
      }
      return [];
    } catch (err) {
      console.warn(`[LastFmService] Failed to fetch genres for track ${title}:`, err);
      return [];
    }
  }
  public async fetchArtistMetadata(artistName: string): Promise<{ bio: string | null; tags: string[] }> {
    try {
      const apiKey = await this.getApiKey();
      if (!apiKey) return { bio: null, tags: [] };

      const query = new URLSearchParams({
        method: 'artist.getInfo',
        api_key: apiKey,
        artist: artistName,
        format: 'json',
        autocorrect: '1'
      });

      const res = await fetch(`http://ws.audioscrobbler.com/2.0/?${query.toString()}`);
      if (!res.ok) return { bio: null, tags: [] };
      const data = await res.json();
      
      let bio = null;
      let tags: string[] = [];

      if (data.artist) {
        if (data.artist.bio && data.artist.bio.summary) {
          bio = data.artist.bio.summary.split('<a href')[0].trim(); // Remove the "Read more on Last.fm" link
        }
        if (data.artist.tags && data.artist.tags.tag) {
          tags = this.normalizeTags(data.artist.tags.tag);
        }
      }

      return { bio, tags };
    } catch (err) {
      console.warn(`[LastFmService] Failed to fetch metadata for artist ${artistName}:`, err);
      return { bio: null, tags: [] };
    }
  }

  public async fetchAlbumMetadata(albumTitle: string, artistName: string): Promise<{ wiki: string | null; tags: string[] }> {
    try {
      const apiKey = await this.getApiKey();
      if (!apiKey) return { wiki: null, tags: [] };

      const query = new URLSearchParams({
        method: 'album.getInfo',
        api_key: apiKey,
        artist: artistName,
        album: albumTitle,
        format: 'json',
        autocorrect: '1'
      });

      const res = await fetch(`http://ws.audioscrobbler.com/2.0/?${query.toString()}`);
      if (!res.ok) return { wiki: null, tags: [] };
      const data = await res.json();

      let wiki = null;
      let tags: string[] = [];

      if (data.album) {
        if (data.album.wiki && data.album.wiki.summary) {
          wiki = data.album.wiki.summary.split('<a href')[0].trim();
        }
        if (data.album.tags && data.album.tags.tag) {
          tags = this.normalizeTags(data.album.tags.tag);
        }
      }

      return { wiki, tags };
    } catch (err) {
      console.warn(`[LastFmService] Failed to fetch metadata for album ${albumTitle}:`, err);
      return { wiki: null, tags: [] };
    }
  }
}

export const lastFmService = new LastFmService();
