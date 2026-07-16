import { extname } from 'node:path';
import { createHash } from 'node:crypto';
import type { Stats } from 'node:fs';

/**
 * Checks if a file extension is supported based on the configuration.
 */
export const isSupportedAudioFile = (filePath: string, supportedExtensions: string[]): boolean => {
  const ext = extname(filePath).toLowerCase();
  return supportedExtensions.includes(ext);
};

/**
 * Generates a fast composite hash using file size and modification time.
 * This avoids hashing the entire file content, which is slow for large audio files.
 */
export const generateFileHash = (stats: Stats): string => {
  const data = `${stats.size}-${stats.mtimeMs}`;
  return createHash('md5').update(data).digest('hex');
};
