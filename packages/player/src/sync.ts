import type { HTML5PlayerEngine } from './engine';
import type { PlaybackState } from './types';

export interface SyncClientOptions {
  wsUrl: string; // e.g. wss://localhost/api/v1/ws
  token: string;
  deviceId: string;
  engine: HTML5PlayerEngine;
}

export class SyncClient {
  private ws: WebSocket | null = null;
  private wsUrl: string;
  public token: string;
  private deviceId: string;
  private engine: HTML5PlayerEngine;
  private reconnectTimeout: any = null;
  private isConnecting: boolean = false;
  
  // Is this specific client the one actively playing audio?
  public isActiveDevice: boolean = false;
  // What is the global active device ID?
  public globalActiveDeviceId: string | null = null;
  
  // The sync mode dictates how we handle incoming messages
  public syncMode: 'remote' | 'play_along' | 'independent' = 'remote';

  public getDeviceId() {
    return this.deviceId;
  }

  constructor(options: SyncClientOptions) {
    this.wsUrl = options.wsUrl;
    this.token = options.token;
    this.deviceId = options.deviceId;
    this.engine = options.engine;
    
    this.connect();

    // Hook into engine state changes to broadcast if we are active
    this.engine.onStateChange((state) => {
      if (this.isActiveDevice) {
        this.broadcastState(state);
      }
    });
  }

  private reconnectDelay: number = 2000;

  private connect() {
    if (this.isConnecting || (this.ws && this.ws.readyState === WebSocket.OPEN)) return;
    
    this.isConnecting = true;
    const url = `${this.wsUrl}?token=${this.token}&deviceId=${this.deviceId}`;
    
    this.ws = new WebSocket(url);
    
    this.ws.onopen = () => {
      console.log('[SyncClient] Connected to WebSocket');
      this.isConnecting = false;
      this.reconnectDelay = 2000; // Reset backoff on success
      if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
      
      // If we are active, send our state immediately
      if (this.isActiveDevice) {
        this.broadcastState(this.engine.getState());
      }
    };
    
    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.handleMessage(data);
      } catch (e) {
        console.error('[SyncClient] Failed to parse message', e);
      }
    };
    
    this.ws.onclose = () => {
      console.log('[SyncClient] Disconnected, reconnecting in', this.reconnectDelay, 'ms...');
      this.isConnecting = false;
      this.ws = null;
      this.reconnectTimeout = setTimeout(() => this.connect(), this.reconnectDelay);
      this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, 10000); // Backoff, max 10s
    };
    
    this.ws.onerror = (err) => {
      console.error('[SyncClient] WebSocket error', err);
    };
  }

  private handleMessage(data: any) {
    if (data.type === 'PONG') return;
    
    // If we are completely independent, we ignore all remote sync commands
    if (this.syncMode === 'independent') {
      return;
    }
    
    if (data.type === 'STATE_UPDATE') {
      const payload = data.payload as PlaybackState & { queue: any[], contextUri?: string };
      this.globalActiveDeviceId = data.deviceId;
      
      if (this.globalActiveDeviceId === this.deviceId) {
        this.isActiveDevice = true;
      } else {
        this.isActiveDevice = false;
        
        // We are NOT the active device. 
        if (this.syncMode === 'remote') {
          // Pause our local audio if it's playing
          if (this.engine.getState().status === 'playing') {
            this.engine._pauseLocal();
          }
        } else if (this.syncMode === 'play_along') {
          // Multi-room playback! Don't pause. Instead, try to sync audio position if we are playing
          if (payload.status === 'playing' && payload.currentTrack) {
            // Check if we need to seek to catch up (if difference is > 200ms)
            const localPos = this.engine.getState().positionMs;
            if (Math.abs(localPos - payload.positionMs) > 500) {
              this.engine.seek(payload.positionMs);
            }
            if (this.engine.getState().status !== 'playing') {
              // Ah! `resume()` sends a remote command if we aren't active!
              // So calling `this.engine.resume()` will cause it to send a PLAY command to the remote instead of playing locally!
              this.engine._resumeLocal();
            }
          } else {
             if (this.engine.getState().status === 'playing') {
               this.engine._pauseLocal();
             }
          }
        }
        
        // Sync our local state to mirror the remote active device
        this.engine._setState({
          status: payload.status,
          currentTrack: payload.currentTrack,
          positionMs: payload.positionMs,
          durationMs: payload.durationMs,
          queueIndex: payload.queueIndex,
          queueLength: payload.queueLength,
          volume: payload.volume,
          muted: payload.muted,
          shuffle: payload.shuffle,
          repeat: payload.repeat
        });
        
        // Also sync the queue if needed
        if (payload.queue) {
          this.engine._setQueue(payload.queue);
        }
      }
    } else if (data.type === 'COMMAND') {
      // If the command is to set active device
      if (data.command === 'SET_ACTIVE') {
        const targetDeviceId = data.args.deviceId;
        this.globalActiveDeviceId = targetDeviceId;
        
        if (targetDeviceId === this.deviceId) {
          this.isActiveDevice = true;
          // We took over playback!
          if (data.args.play) {
            this.engine.resume();
          }
          this.broadcastState(this.engine.getState());
        } else {
          this.isActiveDevice = false;
          if (this.syncMode === 'remote') {
            this.engine._pauseLocal();
          }
        }
        this.engine._forceEmitState();
        return;
      }
      
      // Other commands only execute if WE are the active device
      if (this.isActiveDevice) {
        switch (data.command) {
          case 'PLAY':
            this.engine.resume();
            break;
          case 'PAUSE':
            this.engine.pause();
            break;
          case 'NEXT':
            this.engine.next();
            break;
          case 'PREV':
            this.engine.previous();
            break;
          case 'SEEK':
            this.engine.seek(data.args.positionMs);
            break;
          case 'VOLUME':
            this.engine.setVolume(data.args.volume);
            break;
          case 'PLAY_TRACK':
            // The remote device wants us to play a specific track
            // It sent the track in args.track
            if (data.args.track) {
              this.engine.play(data.args.track);
            }
            break;
        }
      }
    }
  }

  private lastBroadcastMs: number = 0;
  private lastBroadcastState: string = '';

  public broadcastState(state: PlaybackState) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    
    // Do not broadcast state if we are independent, so we don't mess up global session
    if (this.syncMode === 'independent') return;

    const now = Date.now();
    const stateNoPos = { ...state, positionMs: 0 };
    const stateStr = JSON.stringify(stateNoPos);
    
    const isMajorChange = stateStr !== this.lastBroadcastState;
    const isTimeUpdate = now - this.lastBroadcastMs > 1000;
    
    if (isMajorChange || isTimeUpdate) {
      this.lastBroadcastState = stateStr;
      this.lastBroadcastMs = now;
      
      this.ws.send(JSON.stringify({
        type: 'SYNC_STATE',
        payload: {
          ...state,
          // Only send the massive queue array on major state changes
          queue: isMajorChange ? this.engine.getQueue() : undefined
        }
      }));
    }
  }

  public async takeControl(play: boolean = true) {
    this.isActiveDevice = true;
    this.globalActiveDeviceId = this.deviceId;
    
    try {
      // Create HTTP URL from WS URL for the REST endpoint
      // e.g. wss://localhost/api/v1/ws -> https://localhost/api/v1/me/devices/transfer
      const httpUrl = this.wsUrl
        .replace(/^wss:/, 'https:')
        .replace(/^ws:/, 'http:')
        .replace(/\/ws$/, '/me/devices/transfer');
        
      await fetch(httpUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ deviceId: this.deviceId, play })
      });
      
      this.broadcastState(this.engine.getState());
    } catch (err) {
      console.error('[SyncClient] Failed to take control', err);
    }
  }

  // Send a command to the active device (from a remote device)
  public sendCommand(command: string, args: any = {}) {
    // If we are independent, commands execute locally
    if (this.syncMode === 'independent') {
      if (command === 'PLAY') this.engine.resume();
      else if (command === 'PAUSE') this.engine.pause();
      else if (command === 'NEXT') this.engine.next();
      else if (command === 'PREV') this.engine.previous();
      else if (command === 'SEEK') this.engine.seek(args.positionMs);
      else if (command === 'PLAY_TRACK') this.engine.play(args.track);
      return;
    }

    // If we are already active, just execute locally
    if (this.isActiveDevice) {
      if (command === 'PLAY') this.engine.resume();
      else if (command === 'PAUSE') this.engine.pause();
      else if (command === 'NEXT') this.engine.next();
      else if (command === 'PREV') this.engine.previous();
      else if (command === 'SEEK') this.engine.seek(args.positionMs);
      else if (command === 'PLAY_TRACK') this.engine.play(args.track);
      return;
    }
    
    // Otherwise route it via WebSocket
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'COMMAND',
        command,
        args
      }));
    }
  }

  public destroy() {
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
