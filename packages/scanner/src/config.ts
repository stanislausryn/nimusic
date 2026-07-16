import type { ScannerConfig } from '@nimusic/types';

export const DEFAULT_CONFIG: ScannerConfig = {
  directories: [],
  ignorePatterns: ['**/node_modules/**', '**/.*/**', '**/*.tmp'],
  watchEnabled: true,
  debounceMs: 500,
  maxConcurrency: 10,
  supportedExtensions: [
    '.flac',
    '.mp3',
    '.m4a',
    '.aac',
    '.ogg',
    '.opus',
    '.wav',
    '.aiff',
    '.aif',
    '.wma',
    '.ape',
    '.wv',
    '.dsf',
    '.dff',
  ],
};
