import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Scanner } from './scanner';
import { isSupportedAudioFile } from './utils';

describe('Scanner Utils', () => {
  it('should detect supported audio files', () => {
    const supported = ['.mp3', '.flac'];
    expect(isSupportedAudioFile('song.mp3', supported)).toBe(true);
    expect(isSupportedAudioFile('song.FLAC', supported)).toBe(true);
    expect(isSupportedAudioFile('song.txt', supported)).toBe(false);
  });
});

describe('Scanner', () => {
  let scanner: Scanner;

  beforeEach(() => {
    scanner = new Scanner({ directories: ['/mock/music'], watchEnabled: false });
  });

  afterEach(async () => {
    await scanner.stop();
  });

  it('should initialize with default config', () => {
    expect(scanner).toBeDefined();
  });

  it('should emit progress events during full scan', async () => {
    const onProgress = vi.fn();
    scanner.on('scan:progress', onProgress);

    await scanner.fullScan();

    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ phase: 'walking' }));
    expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({ phase: 'complete' }));
  });
});
