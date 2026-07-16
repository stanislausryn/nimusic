export interface Track {
  id: string;
  title: string;
  artists: string[];
  album?: string | null;
  albumId?: string | null;
  duration: number; // milliseconds
  filePath: string;
  context?: { type: string; id: string };
}

export type PlaybackStatus = 'playing' | 'paused' | 'stopped' | 'buffering';
export type RepeatMode = 'off' | 'all' | 'one';

export type SyncCommand = 
  | { type: 'PLAY' }
  | { type: 'PAUSE' }
  | { type: 'PLAY_TRACK', payload: { track: Track } }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'SEEK', payload: { positionMs: number } }
  | { type: 'VOLUME', payload: { volume: number } };

export type SyncMode = 'remote' | 'play_along' | 'independent';

export interface PlaybackState {
  status: PlaybackStatus;
  currentTrack: Track | null;
  positionMs: number;
  durationMs: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  queueIndex: number;
  queueLength: number;
  activeDeviceId?: string | null;
  localDeviceId?: string | null;
  syncMode?: SyncMode;
}

export interface Player {
  // Playback control
  play(track?: Track): Promise<void>;
  playIndex(index: number): Promise<void>;
  pause(): void;
  resume(): Promise<void>;
  stop(): void;
  next(): Promise<void>;
  previous(): Promise<void>;
  seek(positionMs: number): void;

  // Volume
  setVolume(level: number): void;
  getVolume(): number;
  mute(): void;
  unmute(): void;

  // Queue
  getQueue(): Track[];
  addToQueue(tracks: Track[]): void;
  removeFromQueue(index: number): void;
  clearQueue(): void;
  moveInQueue(from: number, to: number): void;
  playNext(tracks: Track[]): void;

  // Modes
  setShuffle(enabled: boolean): void;
  setRepeat(mode: RepeatMode): void;

  // State
  getState(): PlaybackState;
  onStateChange(handler: (state: PlaybackState) => void): () => void;
  updateApiBaseUrl(url: string): void;
  
  // Sync
  setSyncMode(mode: SyncMode): void;
}
