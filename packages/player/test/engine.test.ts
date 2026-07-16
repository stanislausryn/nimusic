import { describe, it, expect, beforeEach } from 'vitest';
import { HTML5PlayerEngine } from '../src/engine';
import type { Track } from '../src/types';

// Mock global Audio for NodeJS environment testing
class MockAudio {
  src = '';
  currentTime = 0;
  duration = 100;
  volume = 1;
  muted = false;
  listeners: Record<string, Array<() => void>> = {};

  addEventListener(event: string, callback: () => void) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event]?.push(callback);
  }

  play() {
    this.listeners['play']?.forEach((cb) => cb());
    this.listeners['playing']?.forEach((cb) => cb());
    return Promise.resolve();
  }

  pause() {
    this.listeners['pause']?.forEach((cb) => cb());
  }

  load() {
    // mock load
  }
}

describe('HTML5PlayerEngine', () => {
  let player: HTML5PlayerEngine;

  const mockTrack: Track = {
    id: '123',
    title: 'Test Song',
    artists: ['Artist A'],
    duration: 3000,
    filePath: '/test.mp3'
  };

  const mockTrack2: Track = {
    id: '456',
    title: 'Test Song 2',
    artists: ['Artist B'],
    duration: 4000,
    filePath: '/test2.mp3'
  };

  beforeEach(() => {
    // Override global Audio
    (global as unknown as { Audio: unknown }).Audio = MockAudio;
    // Set window for engine checks
    (global as unknown as { window: unknown }).window = {};
    
    player = new HTML5PlayerEngine({ apiBaseUrl: 'http://localhost' });
  });

  it('initializes with stopped state', () => {
    const state = player.getState();
    expect(state.status).toBe('stopped');
    expect(state.queueLength).toBe(0);
  });

  it('plays a track and updates state', async () => {
    await player.play(mockTrack);
    const state = player.getState();
    
    expect(state.currentTrack?.id).toBe('123');
    expect(state.status).toBe('playing');
    expect(state.queueLength).toBe(1);
    expect(state.queueIndex).toBe(0);
  });

  it('manages the queue correctly', () => {
    player.addToQueue([mockTrack, mockTrack2]);
    expect(player.getQueue()).toHaveLength(2);
    
    player.removeFromQueue(0);
    expect(player.getQueue()).toHaveLength(1);
    expect(player.getQueue()[0].id).toBe('456');

    player.clearQueue();
    expect(player.getQueue()).toHaveLength(0);
  });

  it('pauses and resumes', async () => {
    await player.play(mockTrack);
    expect(player.getState().status).toBe('playing');
    
    player.pause();
    expect(player.getState().status).toBe('paused');

    await player.resume();
    expect(player.getState().status).toBe('playing');
  });

  it('sets volume and muting', () => {
    player.setVolume(0.5);
    expect(player.getVolume()).toBe(0.5);

    player.mute();
    expect(player.getState().muted).toBe(true);

    player.unmute();
    expect(player.getState().muted).toBe(false);
  });
});
