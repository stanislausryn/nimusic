// ─── User Types ───────────────────────────────────────────────────────────────

export interface User {
  id: string;
  username: string;
  displayName: string | null;
  role: 'admin' | 'user';
  createdAt: Date;
  updatedAt: Date;
}

// ─── Artist Types ─────────────────────────────────────────────────────────────

export interface Artist {
  id: string;
  name: string;
  sortName: string | null;
  artworkPath: string | null;
  trackCount: number;
  albumCount: number;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Album Types ──────────────────────────────────────────────────────────────

export interface Album {
  id: string;
  title: string;
  artistId: string | null;
  artistName: string | null;
  year: number | null;
  artworkPath: string | null;
  genres: string[];
  trackCount: number;
  totalDurationMs: number;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Scanner Module Types ─────────────────────────────────────────────────────

export interface ScanEvent {
  type: 'add' | 'update' | 'delete';
  filePath: string;
  relativePath: string;
  libraryRoot: string;
  fileStats: {
    size: number;
    mtime: Date;
    hash: string;
  };
  timestamp: Date;
}

export interface ScanProgress {
  phase: 'walking' | 'scanning' | 'complete';
  filesScanned: number;
  filesTotal: number | null; // null if unknown (watch mode)
  filesAdded: number;
  filesUpdated: number;
  filesDeleted: number;
  startedAt: Date;
  estimatedCompletion: Date | null;
}

export interface ScannerConfig {
  directories: string[];
  ignorePatterns: string[];
  watchEnabled: boolean;
  debounceMs: number;
  maxConcurrency: number;
  supportedExtensions: string[];
}

export class ScannerError extends Error {
  constructor(
    message: string,
    public readonly filePath?: string,
  ) {
    super(message);
    this.name = 'ScannerError';
  }
}

// ─── Metadata Module Types ────────────────────────────────────────────────────

export interface LyricsData {
  synced: boolean;
  content: string; // the lyrics text or LRC string
}

export interface TrackMetadata {
  // Identity
  title: string;
  artists: string[]; 
  albumArtist: string | null;
  album: string | null;
  year: number | null;
  trackNumber: number | null;
  discNumber: number | null;
  totalTracks: number | null;
  totalDiscs: number | null;

  // Classification
  genres: string[]; 
  comment: string | null;
  composer: string | null;
  conductor: string | null;
  isCompilation: boolean;

  // Audio Information
  audio: {
    codec: string; 
    bitrate: number; 
    sampleRate: number; 
    bitDepth: number | null; 
    channels: number;
    duration: number; 
    lossless: boolean;
  };

  // ReplayGain
  replayGain: {
    trackGain: number | null; 
    trackPeak: number | null;
    albumGain: number | null; 
    albumPeak: number | null;
  } | null;

  // File Information
  file: {
    path: string;
    size: number; 
    hash: string;
    format: string; 
    mtime: Date;
  };

  // Embedded Content
  hasEmbeddedArtwork: boolean;
  hasEmbeddedLyrics: boolean;
  lyrics: LyricsData | null;
  artworkRef: string | null; 

  // Raw tags
  rawTags: Record<string, string | string[]>;
}

export interface MetadataConfig {
  artistSeparators: string[]; 
  genreSeparators: string[]; 
  unknownArtist: string; 
  unknownAlbum: string; 
  parseTimeoutMs: number; 
  preserveRawTags: boolean; 
}
