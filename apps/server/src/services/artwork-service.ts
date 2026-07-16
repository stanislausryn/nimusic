import fs from 'node:fs/promises';
import { existsSync, createWriteStream } from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { AlbumRepository } from '../repositories/album-repository';
import { ArtistRepository } from '../repositories/artist-repository';
import { getDB, albums, artists } from '@nimusic/database';
import { eq } from 'drizzle-orm';
import { env } from '../utils/env';

const albumRepo = new AlbumRepository();
const artistRepo = new ArtistRepository();

export class ArtworkService {
  private albumsCacheDir: string;
  private artistsCacheDir: string;
  private processingLocks = new Set<string>();

  constructor() {
    this.albumsCacheDir = path.join(process.cwd(), 'data', 'artwork', 'albums');
    this.artistsCacheDir = path.join(process.cwd(), 'data', 'artwork', 'artists');
  }

  public async init() {
    await fs.mkdir(this.albumsCacheDir, { recursive: true });
    await fs.mkdir(this.artistsCacheDir, { recursive: true });
  }

  /**
   * Resolves artwork for an album, checking locally first, then falling back online.
   */
  public async processAlbumArtwork(albumId: string, trackFilePath: string, albumTitle: string, artistName: string | null) {
    if (this.processingLocks.has(albumId)) return;
    
    // Check if album already has artwork
    const db = getDB();
    const existing = await db.select({ artworkPath: albums.artworkPath }).from(albums).where(eq(albums.id, albumId)).limit(1);
    if (existing.length > 0 && existing[0]?.artworkPath) return;

    this.processingLocks.add(albumId);

    try {
      // 1. Try Local Filesystem First
      const trackDir = path.dirname(trackFilePath);
      const possibleNames = ['cover.jpg', 'cover.png', 'folder.jpg', 'folder.png', 'front.jpg', 'front.png', 'Artwork.jpg'];
      
      let localFoundPath: string | null = null;
      for (const name of possibleNames) {
        const checkPath = path.join(trackDir, name);
        if (existsSync(checkPath)) {
          localFoundPath = checkPath;
          break;
        }
      }

      if (localFoundPath) {
        console.info(`[ArtworkService] Found local directory artwork for album ${albumTitle}: ${localFoundPath}`);
        await albumRepo.updateArtwork(albumId, localFoundPath);
        return;
      }

      // 1.5. Try Embedded Artwork in the Audio File
      try {
        const mm = await import('music-metadata');
        const metadata = await mm.parseFile(trackFilePath, { skipCovers: false });
        if (metadata.common.picture && metadata.common.picture.length > 0) {
          const pic = metadata.common.picture[0]!;
          const ext = pic.format === 'image/png' ? '.png' : '.jpg';
          const destinationPath = path.join(this.albumsCacheDir, `${albumId}_embedded${ext}`);
          await fs.writeFile(destinationPath, pic.data);
          console.info(`[ArtworkService] Extracted embedded artwork for album ${albumTitle}`);
          await albumRepo.updateArtwork(albumId, destinationPath);
          return;
        }
      } catch (err) {
        console.warn(`[ArtworkService] Failed to parse embedded artwork for ${albumTitle}:`, err);
      }

      // 2. Fallback to iTunes API
      const artworkPath = await this.fetchFromiTunes(albumId, albumTitle, artistName);
      if (artworkPath) {
        console.info(`[ArtworkService] Downloaded iTunes artwork for album ${albumTitle}`);
        await albumRepo.updateArtwork(albumId, artworkPath);
      } else {
        console.info(`[ArtworkService] No artwork found for album ${albumTitle}`);
      }

    } catch (err) {
      console.error(`[ArtworkService] Failed to process artwork for album ${albumTitle}`, err);
    } finally {
      this.processingLocks.delete(albumId);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async fetchFromiTunes(albumId: string, albumTitle: string, artistName: string | null): Promise<string | null> {
    const query = encodeURIComponent(`${albumTitle} ${artistName || ''}`.trim());
    const url = `https://itunes.apple.com/search?term=${query}&entity=album&limit=1`;

    try {
      const response = await this.fetchJson(url);
      if (response && response.results && response.results.length > 0) {
        const result = response.results[0];
        if (result.artworkUrl100) {
          // Replace 100x100 with high-res 1000x1000
          const highResUrl = result.artworkUrl100.replace('100x100bb.jpg', '1000x1000bb.jpg');
          const ext = path.extname(new URL(highResUrl).pathname) || '.jpg';
          const destinationPath = path.join(this.albumsCacheDir, `${albumId}${ext}`);
          
          await this.downloadImage(highResUrl, destinationPath);
          return destinationPath;
        }
      }
    } catch (err) {
      console.error(`[ArtworkService] iTunes fetch error:`, err);
    }
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private fetchJson(url: string): Promise<any> {
    return new Promise((resolve, reject) => {
      https.get(url, { headers: { 'User-Agent': 'Nimusic/1.0' } }, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`Status Code: ${res.statusCode}`));
          return;
        }
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
        });
      }).on('error', reject);
    });
  }

  public async processArtistArtwork(artistId: string, artistName: string) {
    if (this.processingLocks.has(artistId)) return;

    const db = getDB();
    const existing = await db.select({ artworkPath: artists.artworkPath }).from(artists).where(eq(artists.id, artistId)).limit(1);
    if (existing.length > 0 && existing[0]?.artworkPath) return;

    this.processingLocks.add(artistId);

    try {
      const artworkPath = await this.fetchFromDeezer(artistId, artistName);
      if (artworkPath) {
        console.info(`[ArtworkService] Downloaded Deezer artwork for artist ${artistName}`);
        await db.update(artists).set({ artworkPath }).where(eq(artists.id, artistId));
      } else {
        console.info(`[ArtworkService] No artwork found on Deezer for artist ${artistName}`);
      }
    } catch (err) {
      console.error(`[ArtworkService] Failed to process artwork for artist ${artistName}`, err);
    } finally {
      this.processingLocks.delete(artistId);
    }
  }

  private async fetchFromDeezer(artistId: string, artistName: string): Promise<string | null> {
    const query = encodeURIComponent(artistName);
    const url = `https://api.deezer.com/search/artist?q=${query}`;

    try {
      const response = await this.fetchJson(url);
      if (response && response.data && response.data.length > 0) {
        const artist = response.data[0];
        const imageUrl = artist.picture_xl || artist.picture_big || artist.picture_medium || artist.picture;
        
        if (imageUrl && !imageUrl.includes('default')) {
          const ext = path.extname(new URL(imageUrl).pathname) || '.jpg';
          const destinationPath = path.join(this.artistsCacheDir, `${artistId}${ext}`);
          await this.downloadImage(imageUrl, destinationPath);
          return destinationPath;
        }
      }
    } catch (err) {
      console.error(`[ArtworkService] Deezer fetch error:`, err);
    }
    return null;
  }

  private downloadImage(url: string, destination: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const file = createWriteStream(destination);
      https.get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`Failed to download image: ${res.statusCode}`));
          return;
        }
        res.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve();
        });
      }).on('error', (err) => {
        fs.unlink(destination).catch(() => {});
        reject(err);
      });
    });
  }
}

export const artworkService = new ArtworkService();
