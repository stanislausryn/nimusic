import * as mm from 'music-metadata';
import type { ScanEvent, TrackMetadata, MetadataConfig } from '@nimusic/types';
import { DEFAULT_CONFIG } from './config';
import { normalizeMetadata } from './normalizer';

export class MetadataParser {
  private config: MetadataConfig;

  constructor(config?: Partial<MetadataConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Parses an audio file and normalizes its metadata.
   */
  public async parse(scanEvent: ScanEvent): Promise<TrackMetadata> {
    const rawMetadata = await this.parseWithTimeout(scanEvent.filePath);
    const normalized = normalizeMetadata(rawMetadata, scanEvent, this.config);

    if (!normalized.hasEmbeddedLyrics) {
      try {
        const fs = await import('node:fs/promises');
        const path = await import('node:path');
        const parsedPath = path.parse(scanEvent.filePath);
        
        let lyricsContent: string | null = null;
        let isSynced = false;
        
        try {
          const lrcPath = path.join(parsedPath.dir, `${parsedPath.name}.lrc`);
          lyricsContent = await fs.readFile(lrcPath, 'utf8');
          isSynced = true;
        } catch {
          try {
            const txtPath = path.join(parsedPath.dir, `${parsedPath.name}.txt`);
            lyricsContent = await fs.readFile(txtPath, 'utf8');
            isSynced = false;
          } catch {
            // No sidecar file
          }
        }

        if (lyricsContent) {
          normalized.hasEmbeddedLyrics = true;
          normalized.lyrics = {
            synced: isSynced,
            content: lyricsContent.trim(),
          };
        }
      } catch (err) {
        // Ignore file system errors for sidecars
      }
    }

    return normalized;
  }

  /**
   * Wraps the music-metadata parseFile function with a configurable timeout.
   */
  private parseWithTimeout(filePath: string): Promise<mm.IAudioMetadata> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Metadata parsing timed out after ${this.config.parseTimeoutMs}ms for ${filePath}`));
      }, this.config.parseTimeoutMs);

      mm.parseFile(filePath, { duration: true, skipCovers: true })
        .then((metadata) => {
          clearTimeout(timer);
          resolve(metadata);
        })
        .catch((err) => {
          clearTimeout(timer);
          reject(err);
        });
    });
  }
}
