import { MetadataParser } from '@nimusic/metadata';
import { TrackRepository } from '../repositories/track-repository';
import { ArtistRepository } from '../repositories/artist-repository';
import { AlbumRepository } from '../repositories/album-repository';
import type { ScanEvent } from '@nimusic/types';
import { artworkService } from './artwork-service';
import { lastFmService } from './lastfm-service';

export class ScanPipeline {
  private static lastFmQueue: Promise<any> = Promise.resolve();
  
  public static queueLastFm<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      ScanPipeline.lastFmQueue = ScanPipeline.lastFmQueue.then(async () => {
        try {
          const res = await fn();
          resolve(res);
        } catch (e) {
          reject(e);
        }
        await new Promise(r => setTimeout(r, 1000));
      });
    });
  }

  private metadataParser: MetadataParser;
  private trackRepository: TrackRepository;
  private artistRepository: ArtistRepository;
  private albumRepository: AlbumRepository;

  constructor() {
    this.metadataParser = new MetadataParser();
    this.trackRepository = new TrackRepository();
    this.artistRepository = new ArtistRepository();
    this.albumRepository = new AlbumRepository();
  }

  async processEvent(event: ScanEvent) {
    if (event.type === 'delete') {
      await this.trackRepository.deleteTrackByPath(event.filePath);
      return;
    }

    const metadata = await this.metadataParser.parse(event);
    
    // 1. Process artists
    const artistIds: string[] = [];
    for (const artistName of metadata.artists) {
      const artistId = await this.artistRepository.findOrCreate(artistName);
      artistIds.push(artistId);
    }

    // 2. Process album
    let albumId: string | null = null;
    if (metadata.album) {
      // Use albumArtist if available, else first artist
      const primaryArtistName = metadata.albumArtist || (metadata.artists.length > 0 ? metadata.artists[0] : null);
      let primaryArtistId: string | null = null;
      
      if (primaryArtistName) {
        // If it's one of the main artists, we might have just created it.
        // We'll call findOrCreate again which is safe.
        primaryArtistId = await this.artistRepository.findOrCreate(primaryArtistName);
      }
      
      albumId = await this.albumRepository.findOrCreate(
        metadata.album,
        primaryArtistId,
        primaryArtistName || null,
        metadata.year || null
      );
    }

    // 3. Process track
    if (metadata.artists.length > 0 && metadata.title && (!metadata.genres || metadata.genres.length === 0)) {
      const fetchedGenres = await ScanPipeline.queueLastFm(() => 
        lastFmService.fetchTrackGenres(metadata.title as string, metadata.artists[0] as string)
      );
      if (fetchedGenres.length > 0) {
        metadata.genres = fetchedGenres;
      }
    }
    
    await this.trackRepository.upsertTrack(metadata, albumId, artistIds);

    // 4. Process Artwork asynchronously
    if (albumId && metadata.album) {
      const primaryArtistName = metadata.albumArtist || (metadata.artists.length > 0 ? metadata.artists[0] : null);
      artworkService.processAlbumArtwork(albumId, event.filePath, metadata.album, primaryArtistName || null);
    }
    
    // 5. Process Artist Artwork asynchronously via Spotify
    if (metadata.artists.length > 0) {
      for (let i = 0; i < metadata.artists.length; i++) {
        const artistId = artistIds[i];
        const artistName = metadata.artists[i];
        if (artistId && artistName) {
          artworkService.processArtistArtwork(artistId, artistName);
        }
      }
    }
  }
}
