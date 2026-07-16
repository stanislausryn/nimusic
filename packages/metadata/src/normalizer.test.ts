import { describe, it, expect } from 'vitest';
import { normalizeMetadata } from './normalizer';
import { DEFAULT_CONFIG } from './config';
import type { IAudioMetadata } from 'music-metadata';
import type { ScanEvent } from '@nimusic/types';

describe('normalizeMetadata', () => {
  const mockScanEvent: ScanEvent = {
    type: 'add',
    filePath: '/music/album/01 - song.mp3',
    relativePath: 'album/01 - song.mp3',
    libraryRoot: '/music',
    fileStats: {
      size: 1024,
      mtime: new Date('2023-01-01'),
      hash: 'testhash',
    },
    timestamp: new Date(),
  };

  it('should fallback to filename for missing title', () => {
    const raw = {
      common: { track: { no: null, of: null }, disk: { no: null, of: null } },
      format: {},
    };
    
    const result = normalizeMetadata(raw as unknown as IAudioMetadata, mockScanEvent, DEFAULT_CONFIG);
    expect(result.title).toBe('01 - song');
  });

  it('should apply unknown artist fallback', () => {
    const raw = {
      common: { track: { no: null, of: null }, disk: { no: null, of: null } },
      format: {},
    };
    
    const result = normalizeMetadata(raw as unknown as IAudioMetadata, mockScanEvent, DEFAULT_CONFIG);
    expect(result.artists).toEqual(['Unknown Artist']);
  });

  it('should split multiple artists correctly', () => {
    const raw = {
      common: { 
        artist: 'Artist A feat. Artist B / Artist C; Artist D',
        track: { no: null, of: null }, 
        disk: { no: null, of: null } 
      },
      format: {},
    };
    
    const result = normalizeMetadata(raw as unknown as IAudioMetadata, mockScanEvent, DEFAULT_CONFIG);
    expect(result.artists).toEqual(['Artist A', 'Artist B', 'Artist C', 'Artist D']);
  });

  it('should parse year correctly from date string', () => {
    const raw = {
      common: { 
        date: '2021-05-12',
        track: { no: null, of: null }, 
        disk: { no: null, of: null } 
      },
      format: {},
    };
    
    const result = normalizeMetadata(raw as unknown as IAudioMetadata, mockScanEvent, DEFAULT_CONFIG);
    expect(result.year).toBe(2021);
  });
});
