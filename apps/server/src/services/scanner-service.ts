import { Scanner } from '@nimusic/scanner';
import { ScanPipeline } from './scan-pipeline';
import type { ScanEvent } from '@nimusic/types';

import { env } from '../utils/env';

class ScannerService {
  private scanner: Scanner;
  private pipeline: ScanPipeline;

  constructor() {
    this.scanner = new Scanner({ directories: [] });
    this.pipeline = new ScanPipeline();
    this.setupListeners();
  }

  public async updateDirectories(directories: string[]) {
    await this.scanner.setDirectories(directories);
    console.info(`[Scanner] Watching directories: ${directories.join(', ')}`);
  }

  private setupListeners() {
    const handleEvent = async (event: ScanEvent) => {
      try {
        await this.pipeline.processEvent(event);
      } catch (err) {
        console.error(`[ScannerService] Failed to process event for ${event.filePath}:`, err);
      }
    };

    this.scanner.on('scan:add', (event: ScanEvent) => {
      console.info(`[Scanner] Added: ${event.filePath}`);
      handleEvent(event);
    });

    this.scanner.on('scan:update', (event: ScanEvent) => {
      console.info(`[Scanner] Updated: ${event.filePath}`);
      handleEvent(event);
    });

    this.scanner.on('scan:delete', (event: ScanEvent) => {
      console.info(`[Scanner] Deleted: ${event.filePath}`);
      handleEvent(event);
    });

    this.scanner.on('scan:progress', (progress) => {
      console.info(`[Scanner] Progress: ${progress.phase} - ${progress.filesScanned} scanned`);
    });

    this.scanner.on('scan:error', (error) => {
      console.error(`[Scanner] Error:`, error);
    });
  }

  public async startWatchMode() {
    await this.scanner.start();
    console.info('[Scanner] Watch mode started');
  }

  public async stopWatchMode() {
    await this.scanner.stop();
    console.info('[Scanner] Watch mode stopped');
  }

  public async triggerFullScan() {
    console.info('[Scanner] Triggering full scan');
    await this.scanner.fullScan();
  }
}

export const scannerService = new ScannerService();
