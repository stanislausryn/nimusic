import type { Player, PlaybackState, Track, RepeatMode } from './types';
import { SyncClient } from './sync';

export interface PlayerOptions {
  apiBaseUrl: string; // e.g., 'http://localhost:3000/api/v1'
  wsUrl?: string;     // e.g., 'ws://localhost:3000/api/v1/ws'
  token?: string;     // JWT token for auth
  deviceId?: string;  // Unique ID for this device
  onNativeMetadata?: ((track: Track, apiBaseUrl: string) => void) | undefined;
  onNativePlaybackStatus?: ((status: 'playing' | 'paused' | 'stopped' | 'buffering') => void) | undefined;
  onNativeNavigationStatus?: ((prevEnabled: boolean, nextEnabled: boolean) => void) | undefined;
}

export class HTML5PlayerEngine implements Player {
  private audio: HTMLAudioElement;
  private queue: Track[] = [];
  private originalQueue: Track[] = [];
  private state: PlaybackState;
  private listeners: Set<(state: PlaybackState) => void> = new Set();
  private apiBaseUrl: string;
  private syncClient: SyncClient | null = null;
  private onNativeMetadata?: ((track: Track, apiBaseUrl: string) => void) | undefined;
  private onNativePlaybackStatus?: ((status: 'playing' | 'paused' | 'stopped' | 'buffering') => void) | undefined;
  private onNativeNavigationStatus?: ((prevEnabled: boolean, nextEnabled: boolean) => void) | undefined;
  
  // A secondary audio element for the future gapless implementation
  // We'll leave it unused for now, just building the base.
  // private nextAudio: HTMLAudioElement;

  constructor(options: PlayerOptions) {
    this.apiBaseUrl = options.apiBaseUrl;
    this.onNativeMetadata = options.onNativeMetadata;
    this.onNativePlaybackStatus = options.onNativePlaybackStatus;
    this.onNativeNavigationStatus = options.onNativeNavigationStatus;
    this.audio = typeof Audio !== 'undefined' ? new Audio() : ({} as HTMLAudioElement);
    
    // Initialize sync client if options are provided
    if (options.wsUrl && options.token && options.deviceId) {
      this.syncClient = new SyncClient({
        wsUrl: options.wsUrl,
        token: options.token,
        deviceId: options.deviceId,
        engine: this
      });
    }
    
    this.state = {
      status: 'stopped',
      currentTrack: null,
      positionMs: 0,
      durationMs: 0,
      volume: 1.0,
      muted: false,
      shuffle: false,
      repeat: 'off',
      queueIndex: -1,
      queueLength: 0,
    };
    this.loadState();
    this.setupListeners();
  }

  private loadState() {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem('nimusic_playback_state');
      if (stored) {
        const data = JSON.parse(stored);
        if (data.queue) this.queue = data.queue;
        if (data.originalQueue) this.originalQueue = data.originalQueue;
        if (data.state) {
          // Restore positionMs and set status to 'paused' so the player bar stays visible and ready
          this.state = { ...this.state, ...data.state, status: 'paused' };
        }
        if (this.state.volume !== undefined) {
          this.audio.volume = this.state.volume;
        }
        if (this.state.currentTrack && this.state.queueIndex >= 0) {
          // Pre-load the track but don't play
          const quality = localStorage.getItem('nimusic_settings') ? JSON.parse(localStorage.getItem('nimusic_settings')!).streamingQuality : 'original';
          this.audio.src = `${this.apiBaseUrl}/tracks/${this.state.currentTrack.id}/stream?quality=${quality}`;
          this.audio.load();
          
          if (this.state.positionMs > 0) {
            const onLoadedMetadata = () => {
              this.audio.currentTime = this.state.positionMs / 1000;
              this.audio.removeEventListener('loadedmetadata', onLoadedMetadata);
            };
            this.audio.addEventListener('loadedmetadata', onLoadedMetadata);
          }
          
          // Immediately update native SMTC with the restored track
          this.updateMediaMetadata(this.state.currentTrack);
        }
      }
    } catch (err) {
      console.error('Failed to load playback state', err);
    }
  }

  private saveState() {
    if (typeof window === 'undefined') return;
    try {
      const data = {
        queue: this.queue,
        originalQueue: this.originalQueue,
        state: this.state
      };
      localStorage.setItem('nimusic_playback_state', JSON.stringify(data));
    } catch (err) {
      // ignore
    }
  }

  private playReported: boolean = false;

  private setupListeners() {
    if (typeof window === 'undefined') return;

    this.audio.addEventListener('timeupdate', () => {
      this.updateState({ positionMs: this.audio.currentTime * 1000 });
      
      // Report play count if > 30s
      if (!this.playReported && this.audio.currentTime >= 30 && this.state.currentTrack) {
        this.playReported = true;
        // Don't wait for this to finish, fire and forget
        fetch(`${this.apiBaseUrl}/tracks/${this.state.currentTrack.id}/play`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.syncClient?.token || ''}`
          }
        }).catch(err => console.error('Failed to report play', err));
      }
    });

    this.audio.addEventListener('durationchange', () => {
      this.updateState({ durationMs: this.audio.duration * 1000 });
    });

    this.audio.addEventListener('play', () => {
      this.updateState({ status: 'playing' });
    });

    this.audio.addEventListener('pause', () => {
      if (this.state.status !== 'stopped') {
        this.updateState({ status: 'paused' });
      }
    });

    this.audio.addEventListener('ended', () => {
      this.next().catch(console.error);
    });

    this.audio.addEventListener('waiting', () => {
      this.updateState({ status: 'buffering' });
    });

    this.audio.addEventListener('playing', () => {
      this.updateState({ status: 'playing' });
    });

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator && !this.onNativeMetadata) {
      navigator.mediaSession.setActionHandler('play', () => this.resume());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.previous());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
    }
  }

  private updateState(partial: Partial<PlaybackState>) {
    this.state = { ...this.state, ...partial };
    
    if (partial.status !== undefined) {
      this.updateNativePlaybackStatus(partial.status);
    }

    if (partial.queueIndex !== undefined || partial.queueLength !== undefined) {
      this.updateNativeNavigationStatus();
    }
    
    this.saveState();
    this.emitState();
  }

  private emitState() {
    const fullState = this.getState();
    for (const listener of this.listeners) {
      listener(fullState);
    }
  }

  public getState(): PlaybackState {
    return { 
      ...this.state,
      activeDeviceId: this.syncClient?.globalActiveDeviceId || null,
      localDeviceId: this.syncClient?.getDeviceId() || null,
      syncMode: this.syncClient?.syncMode || 'remote'
    };
  }

  public setSyncMode(mode: 'remote' | 'play_along' | 'independent'): void {
    if (this.syncClient) {
      this.syncClient.syncMode = mode;
      
      // If we switched to independent, we immediately pause if we were playing along?
      // Or if we switch to play_along, we try to sync?
      // For now, let the user manually hit play or it will catch up on the next tick.
      
      this.emitState(); // Re-emit so UI updates
    }
  }

  public _forceEmitState() {
    this.emitState();
  }

  // Internal method for SyncClient to force state (without broadcasting)
  public _setState(partial: Partial<PlaybackState>) {
    this.state = { ...this.state, ...partial };
    if (partial.positionMs !== undefined) {
      this.audio.currentTime = partial.positionMs / 1000;
    }
    if (partial.volume !== undefined) {
      this.audio.volume = partial.volume;
    }
    if (partial.currentTrack) {
      if (!this.audio.src.includes(partial.currentTrack.id)) {
        this.playReported = false;
        const quality = localStorage.getItem('nimusic_settings') ? JSON.parse(localStorage.getItem('nimusic_settings')!).streamingQuality : 'original';
        this.audio.src = `${this.apiBaseUrl}/tracks/${partial.currentTrack.id}/stream?quality=${quality}`;
        this.audio.load();
      }
    }
    this.emitState();
  }

  // Internal method to just pause local audio element without sending commands
  public _pauseLocal(): void {
    if (typeof window !== 'undefined') {
      this.audio.pause();
    }
  }

  // Internal method to just play local audio element without sending commands
  public _resumeLocal(): void {
    if (typeof window !== 'undefined' && this.audio.src) {
      this.audio.play().catch(console.error);
    }
  }

  // Internal method for SyncClient to force queue
  public _setQueue(queue: Track[]) {
    this.queue = queue;
  }

  public updateApiBaseUrl(url: string): void {
    this.apiBaseUrl = url;
  }

  public onStateChange(handler: (state: PlaybackState) => void): () => void {
    this.listeners.add(handler);
    handler(this.state); // Emit immediate state
    return () => this.listeners.delete(handler);
  }

  // --- Playback Control ---

  public async play(track?: Track): Promise<void> {
    if (this.syncClient && !this.syncClient.isActiveDevice) {
      if (!this.syncClient.globalActiveDeviceId) {
        this.syncClient.takeControl(true).catch(console.error);
      } else {
        if (track) {
          this.syncClient.sendCommand('PLAY_TRACK', { track });
        } else {
          this.syncClient.sendCommand('PLAY');
        }
        return;
      }
    }
    
    if (track) {
      const existingIndex = this.queue.findIndex(t => t.id === track.id);
      if (existingIndex !== -1) {
        await this.playIndex(existingIndex);
      } else {
        this.queue = [track];
        this.originalQueue = [track];
        this.updateState({ queueIndex: 0, queueLength: 1, currentTrack: track });
        await this.loadAndPlay(track);
      }
      return;
    }

    if (this.state.queueIndex >= 0 && this.state.queueIndex < this.queue.length) {
      await this.resume();
    } else if (this.queue.length > 0) {
      const nextTrack = this.queue[0];
      if (nextTrack) {
        this.updateState({ queueIndex: 0, queueLength: this.queue.length });
        await this.loadAndPlay(nextTrack);
      }
    }
  }

  public async playIndex(index: number): Promise<void> {
    if (index >= 0 && index < this.queue.length) {
      const track = this.queue[index];
      if (track) {
        this.updateState({ queueIndex: index, queueLength: this.queue.length, currentTrack: track });
        await this.loadAndPlay(track);
      }
    }
  }

  private async loadAndPlay(track: Track): Promise<void> {
    if (typeof window === 'undefined') return;
    
    this.playReported = false;
    this.updateState({ currentTrack: track, status: 'buffering' });
    
    this.updateMediaMetadata(track);

    if (track.filePath && track.filePath !== 'dummy' && !track.filePath.startsWith('http') && typeof window !== 'undefined' && '__TAURI__' in window) {
      // Local file — use Tauri's convertFileSrc to get an asset: URL
      try {
        const convertFileSrc = (window as any).__TAURI__?.core?.convertFileSrc;
        if (convertFileSrc) {
          this.audio.src = convertFileSrc(track.filePath);
        } else {
          // Fallback if Tauri isn't globally available for some reason
          this.audio.src = `asset://${track.filePath}`;
        }
      } catch (e) {
        console.error('Failed to convert local file path', e);
        this.audio.src = track.filePath;
      }
    } else {
      let quality = 'original';
      if (typeof localStorage !== 'undefined') {
        try {
          const settings = localStorage.getItem('nimusic_settings');
          if (settings) quality = JSON.parse(settings).streamingQuality || 'original';
        } catch(e) {}
      }
      this.audio.src = `${this.apiBaseUrl}/tracks/${track.id}/stream?quality=${quality}`;
    }

    this.audio.load();
    await this.audio.play();
  }

  public pause(): void {
    if (typeof window !== 'undefined') {
      this.audio.pause();
    }
    // Remote pause via sync client if not active
    if (this.syncClient && !this.syncClient.isActiveDevice) {
      this.syncClient.sendCommand('PAUSE');
    }
  }

  public async resume(): Promise<void> {
    if (this.syncClient && !this.syncClient.isActiveDevice) {
      if (!this.syncClient.globalActiveDeviceId) {
        this.syncClient.takeControl(true).catch(console.error);
      } else {
        this.syncClient.sendCommand('PLAY');
        return;
      }
    }
    if (typeof window !== 'undefined') {
      if (this.state.currentTrack) {
        this.updateMediaMetadata(this.state.currentTrack);
      }
      await this.audio.play();
    }
  }

  private updateMediaMetadata(track: Track) {
    if ('mediaSession' in navigator && !this.onNativeMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artists ? track.artists.join(', ') : 'Unknown Artist',
        album: track.album || 'Unknown Album',
        artwork: track.albumId ? [
          { src: `${this.apiBaseUrl}/artwork/albums/${track.albumId}`, sizes: '1000x1000', type: 'image/jpeg' }
        ] : []
      });
    }

    // Update native SMTC via Tauri if available
    this.updateNativeMediaMetadata(track);
  }

  private updateNativeMediaMetadata(track: Track) {
    if (this.onNativeMetadata) {
      this.onNativeMetadata(track, this.apiBaseUrl);
    }
  }

  private updateNativePlaybackStatus(status: 'playing' | 'paused' | 'stopped' | 'buffering') {
    if (this.onNativePlaybackStatus) {
      this.onNativePlaybackStatus(status);
    }
  }

  private updateNativeNavigationStatus() {
    if (this.onNativeNavigationStatus) {
      const prevEnabled = this.state.queueIndex > 0 || this.state.repeat === 'all';
      const nextEnabled = this.state.queueIndex < this.queue.length - 1 || this.state.repeat === 'all' || this.state.repeat === 'one';
      this.onNativeNavigationStatus(prevEnabled, nextEnabled);
    }
  }

  public stop(): void {
    if (typeof window !== 'undefined') {
      this.audio.pause();
      this.audio.currentTime = 0;
    }
    this.updateState({ status: 'stopped', positionMs: 0 });
  }

  public async next(): Promise<void> {
    if (this.syncClient && !this.syncClient.isActiveDevice) {
      this.syncClient.sendCommand('NEXT');
      return;
    }
    const nextIndex = this.state.queueIndex + 1;
    
    const nextTrack = this.queue[nextIndex];
    if (nextIndex < this.queue.length && nextTrack) {
      this.updateState({ queueIndex: nextIndex });
      await this.loadAndPlay(nextTrack);
    } else {
      if (this.state.repeat === 'all' && this.queue.length > 0) {
        const firstTrack = this.queue[0];
        if (firstTrack) {
          this.updateState({ queueIndex: 0 });
          await this.loadAndPlay(firstTrack);
        }
      } else if (this.state.repeat === 'one' && this.state.currentTrack) {
        // Just seek to 0 and play again
        this.seek(0);
        await this.resume();
      } else {
        this.stop();
      }
    }
  }

  public async previous(): Promise<void> {
    if (this.syncClient && !this.syncClient.isActiveDevice) {
      this.syncClient.sendCommand('PREV');
      return;
    }
    // If playing for more than 3 seconds, just restart track
    if (this.state.positionMs > 3000) {
      this.seek(0);
      return;
    }

    const prevIndex = this.state.queueIndex - 1;
    const prevTrack = this.queue[prevIndex];
    if (prevIndex >= 0 && prevTrack) {
      this.updateState({ queueIndex: prevIndex });
      await this.loadAndPlay(prevTrack);
    } else {
      this.seek(0);
    }
  }

  public seek(positionMs: number): void {
    if (this.syncClient && !this.syncClient.isActiveDevice) {
      this.syncClient.sendCommand('SEEK', { positionMs });
      return;
    }
    if (typeof window !== 'undefined') {
      this.audio.currentTime = positionMs / 1000;
      this.updateState({ positionMs });
    }
  }

  // --- Volume ---

  public setVolume(level: number): void {
    const vol = Math.max(0, Math.min(1, level));
    if (typeof window !== 'undefined') {
      this.audio.volume = vol;
    }
    this.updateState({ volume: vol });
    if (this.syncClient && !this.syncClient.isActiveDevice) {
      this.syncClient.sendCommand('VOLUME', { volume: vol });
    }
  }

  public getVolume(): number {
    return this.state.volume;
  }

  public mute(): void {
    if (typeof window !== 'undefined') {
      this.audio.muted = true;
    }
    this.updateState({ muted: true });
  }

  public unmute(): void {
    if (typeof window !== 'undefined') {
      this.audio.muted = false;
    }
    this.updateState({ muted: false });
  }

  // --- Queue ---

  public getQueue(): Track[] {
    return [...this.queue];
  }

  public addToQueue(tracks: Track[]): void {
    this.queue.push(...tracks);
    if (this.state.shuffle) {
      this.originalQueue.push(...tracks);
    } else {
      this.originalQueue = [...this.queue];
    }
    this.updateState({ queueLength: this.queue.length });
  }

  public removeFromQueue(index: number): void {
    if (index >= 0 && index < this.queue.length) {
      this.queue.splice(index, 1);
      
      let newQueueIndex = this.state.queueIndex;
      if (index < newQueueIndex) {
        newQueueIndex--;
      } else if (index === newQueueIndex) {
        // The currently playing track was removed
        // We should skip to next, but for simplicity we just stop if it's empty
        if (this.queue.length === 0) {
          this.stop();
          newQueueIndex = -1;
        } else {
          // Play the one that slid into its place
          if (newQueueIndex >= this.queue.length) {
            newQueueIndex = 0; // Wrap to start if we removed the last item
          }
          const replaceTrack = this.queue[newQueueIndex];
          if (replaceTrack) {
            this.updateState({ queueIndex: newQueueIndex, queueLength: this.queue.length });
            this.loadAndPlay(replaceTrack).catch(console.error);
            return; // avoid double state update below
          }
        }
      }
      this.updateState({ queueIndex: newQueueIndex, queueLength: this.queue.length });
    }
  }

  public clearQueue(): void {
    this.queue = [];
    this.originalQueue = [];
    this.stop();
    this.updateState({ queueIndex: -1, queueLength: 0, currentTrack: null });
  }

  public moveInQueue(from: number, to: number): void {
    if (from >= 0 && from < this.queue.length && to >= 0 && to < this.queue.length) {
      const item = this.queue.splice(from, 1)[0];
      if (item) {
        this.queue.splice(to, 0, item);
        
        // Update queueIndex if it was affected
        let newIndex = this.state.queueIndex;
        if (from === newIndex) {
          newIndex = to;
        } else if (from < newIndex && to >= newIndex) {
          newIndex--;
        } else if (from > newIndex && to <= newIndex) {
          newIndex++;
        }
        this.updateState({ queueIndex: newIndex });
      }
    }
  }

  public playNext(tracks: Track[]): void {
    // Insert immediately after current track
    const spliceIndex = this.state.queueIndex >= 0 ? this.state.queueIndex + 1 : 0;
    this.queue.splice(spliceIndex, 0, ...tracks);
    if (this.state.shuffle) {
      // Approximate: just append to originalQueue so they aren't lost
      this.originalQueue.push(...tracks);
    } else {
      this.originalQueue = [...this.queue];
    }
    this.updateState({ queueLength: this.queue.length });
  }

  // --- Modes ---

  public setShuffle(enabled: boolean): void {
    if (this.state.shuffle === enabled) return;
    
    if (enabled) {
      this.originalQueue = [...this.queue];
      const currentTrack = this.queue[this.state.queueIndex];
      
      // Fisher-Yates shuffle
      const newQueue = [...this.queue];
      for (let i = newQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = newQueue[i] as Track;
        newQueue[i] = newQueue[j] as Track;
        newQueue[j] = temp;
      }
      
      // Ensure current track is first
      if (currentTrack) {
        const currentIdx = newQueue.findIndex(t => t.id === currentTrack.id);
        if (currentIdx !== -1) {
          newQueue.splice(currentIdx, 1);
          newQueue.unshift(currentTrack);
        }
      }
      
      this.queue = newQueue;
      this.updateState({ shuffle: true, queueIndex: currentTrack ? 0 : -1 });
    } else {
      const currentTrack = this.queue[this.state.queueIndex];
      this.queue = [...this.originalQueue];
      
      let newIndex = -1;
      if (currentTrack) {
        newIndex = this.queue.findIndex(t => t.id === currentTrack.id);
      }
      this.updateState({ shuffle: false, queueIndex: newIndex });
    }
  }

  public setRepeat(mode: RepeatMode): void {
    this.updateState({ repeat: mode });
  }
}
