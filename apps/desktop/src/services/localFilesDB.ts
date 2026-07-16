export interface LocalTrackData {
  filePath: string;
  title: string;
  artists: string[];
  album: string;
  albumArtist: string;
  trackNumber?: number;
  discNumber?: number;
  durationMs: number;
  genre: string;
  year?: number;
  hasCoverArt: boolean;
  fileSize: number;
}

export interface LocalAlbumData {
  albumKey: string;
  title: string;
  artistName: string;
  tracks: LocalTrackData[];
  year?: number | undefined;
  genre?: string | undefined;
  coverArtPath?: string | undefined; // We'll store a representative file path to fetch cover art
}

const DB_NAME = 'NimusicLocalDB';
const DB_VERSION = 1;
const STORE_TRACKS = 'localTracks';

class LocalFilesDB {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    if (this.db) return;
    
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      
      request.onerror = () => reject(request.error);
      
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_TRACKS)) {
          const store = db.createObjectStore(STORE_TRACKS, { keyPath: 'filePath' });
          store.createIndex('albumKey', ['album', 'albumArtist'], { unique: false });
        }
      };
    });
  }

  async addTracks(tracks: LocalTrackData[]): Promise<void> {
    await this.init();
    return new Promise((resolve, reject) => {
      if (!this.db) return reject(new Error('DB not initialized'));
      
      const transaction = this.db.transaction(STORE_TRACKS, 'readwrite');
      const store = transaction.objectStore(STORE_TRACKS);
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      
      tracks.forEach(track => {
        store.put(track);
      });
    });
  }

  async getAlbums(): Promise<LocalAlbumData[]> {
    await this.init();
    return new Promise((resolve, reject) => {
      if (!this.db) return reject(new Error('DB not initialized'));
      
      const transaction = this.db.transaction(STORE_TRACKS, 'readonly');
      const store = transaction.objectStore(STORE_TRACKS);
      const request = store.getAll();
      
      request.onsuccess = () => {
        const allTracks: LocalTrackData[] = request.result;
        
        // Group tracks by albumKey
        const albumMap = new Map<string, LocalAlbumData>();
        
        allTracks.forEach(track => {
          const albumKey = `${track.album}|${track.albumArtist}`;
          if (!albumMap.has(albumKey)) {
            albumMap.set(albumKey, {
              albumKey,
              title: track.album,
              artistName: track.albumArtist,
              tracks: [],
              year: track.year,
              genre: track.genre,
              coverArtPath: track.hasCoverArt ? track.filePath : undefined
            });
          }
          
          const album = albumMap.get(albumKey)!;
          album.tracks.push(track);
          // If we didn't have a cover art path yet, but this track has one, set it
          if (!album.coverArtPath && track.hasCoverArt) {
            album.coverArtPath = track.filePath;
          }
        });
        
        // Sort tracks within each album
        for (const album of albumMap.values()) {
          album.tracks.sort((a, b) => {
            const discA = a.discNumber || 1;
            const discB = b.discNumber || 1;
            if (discA !== discB) return discA - discB;
            
            const trackA = a.trackNumber || 0;
            const trackB = b.trackNumber || 0;
            return trackA - trackB;
          });
        }
        
        // Sort albums by title
        const albums = Array.from(albumMap.values()).sort((a, b) => a.title.localeCompare(b.title));
        resolve(albums);
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  async getAlbum(albumKey: string): Promise<LocalAlbumData | null> {
    const albums = await this.getAlbums();
    return albums.find(a => a.albumKey === albumKey) || null;
  }

  async clearAll(): Promise<void> {
    await this.init();
    return new Promise((resolve, reject) => {
      if (!this.db) return reject(new Error('DB not initialized'));
      const transaction = this.db.transaction(STORE_TRACKS, 'readwrite');
      const store = transaction.objectStore(STORE_TRACKS);
      const request = store.clear();
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

export const localDB = new LocalFilesDB();
