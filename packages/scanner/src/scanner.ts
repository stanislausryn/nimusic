import { EventEmitter } from 'node:events';
import { stat, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import * as chokidar from 'chokidar';
import type { ScanEvent, ScannerConfig, ScanProgress, ScannerError } from '@nimusic/types';
import { DEFAULT_CONFIG } from './config';
import { generateFileHash, isSupportedAudioFile } from './utils';

export class Scanner extends EventEmitter {
  private config: ScannerConfig;
  private watcher: chokidar.FSWatcher | null = null;
  private isScanning = false;

  // Track stats for progress reporting
  private stats = {
    scanned: 0,
    added: 0,
    updated: 0,
    deleted: 0,
    total: 0,
  };

  constructor(config?: Partial<ScannerConfig>) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Starts the watcher in the background.
   */
  public async start(): Promise<void> {
    if (this.watcher) {
      await this.stop();
    }

    if (!this.config.watchEnabled || this.config.directories.length === 0) {
      return;
    }

    this.watcher = chokidar.watch(this.config.directories, {
      ignored: this.config.ignorePatterns,
      persistent: true,
      ignoreInitial: true, // Don't emit 'add' for existing files on startup
      awaitWriteFinish: {
        stabilityThreshold: this.config.debounceMs,
        pollInterval: 100,
      },
    });

    this.watcher
      .on('add', (path) => this.handleFileEvent('add', path))
      .on('change', (path) => this.handleFileEvent('update', path))
      .on('unlink', (path) => this.handleFileEvent('delete', path))
      .on('error', (error) => this.emit('scan:error', error));
  }

  /**
   * Stops the watcher.
   */
  public async stop(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
  }

  /**
   * Updates the directories to watch/scan and restarts the watcher if enabled.
   */
  public async setDirectories(directories: string[]): Promise<void> {
    this.config.directories = directories;
    if (this.watcher) {
      await this.start();
    }
  }

  /**
   * Performs a full directory scan, emitting events for each discovered audio file.
   * This recursively walks all configured directories and emits 'scan:add' for each file.
   */
  public async fullScan(): Promise<void> {
    if (this.isScanning) {
      throw new Error('A scan is already in progress');
    }

    this.isScanning = true;
    this.resetStats();
    this.emitProgress('walking');

    try {
      // Phase 1: Walk all directories and collect audio file paths
      const audioFiles: string[] = [];

      for (const dir of this.config.directories) {
        await this.walkDirectory(dir, audioFiles);
      }

      this.stats.total = audioFiles.length;
      this.emitProgress('scanning');

      // Phase 2: Process files in batches with concurrency limit
      const concurrency = this.config.maxConcurrency;

      for (let i = 0; i < audioFiles.length; i += concurrency) {
        const batch = audioFiles.slice(i, i + concurrency);

        await Promise.all(
          batch.map((filePath) => this.handleFileEvent('add', filePath)),
        );

        // Emit progress after each batch
        this.emitProgress('scanning');
      }

      this.emitProgress('complete');
    } catch (error) {
      this.emit('scan:error', error);
    } finally {
      this.isScanning = false;
    }
  }

  /**
   * Returns whether a scan is currently running.
   */
  public get scanning(): boolean {
    return this.isScanning;
  }

  /**
   * Returns the current scan statistics.
   */
  public getStats() {
    return { ...this.stats };
  }

  /**
   * Recursively walks a directory and collects audio file paths.
   */
  private async walkDirectory(dirPath: string, results: string[]): Promise<void> {
    try {
      const entries = await readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);

        // Skip ignored patterns (basic check for dotfiles and node_modules)
        if (entry.name.startsWith('.') || entry.name === 'node_modules') {
          continue;
        }

        if (entry.isDirectory()) {
          await this.walkDirectory(fullPath, results);
        } else if (entry.isFile() && isSupportedAudioFile(fullPath, this.config.supportedExtensions)) {
          results.push(fullPath);
        }
      }
    } catch (error) {
      // Directory might be inaccessible — log and continue
      this.emit('scan:error', new Error(`Failed to read directory ${dirPath}: ${(error as Error).message}`));
    }
  }

  /**
   * Identifies the library root for a given file path.
   */
  private getLibraryRoot(filePath: string): string {
    return this.config.directories.find((dir) => filePath.startsWith(dir)) || '';
  }

  /**
   * Processes a file event from the watcher or full scanner.
   */
  private async handleFileEvent(
    type: 'add' | 'update' | 'delete',
    filePath: string,
  ): Promise<void> {
    if (!isSupportedAudioFile(filePath, this.config.supportedExtensions)) {
      return;
    }

    const libraryRoot = this.getLibraryRoot(filePath);
    const relativePath = relative(libraryRoot, filePath);

    try {
      let eventPayload: ScanEvent;

      if (type === 'delete') {
        // We can't stat a deleted file
        eventPayload = {
          type,
          filePath,
          relativePath,
          libraryRoot,
          fileStats: { size: 0, mtime: new Date(), hash: '' },
          timestamp: new Date(),
        };
        this.stats.deleted++;
      } else {
        const fileStats = await stat(filePath);

        // Skip directories if they somehow pass the extension check
        if (!fileStats.isFile()) {
          return;
        }

        const hash = generateFileHash(fileStats);

        eventPayload = {
          type,
          filePath,
          relativePath,
          libraryRoot,
          fileStats: {
            size: fileStats.size,
            mtime: fileStats.mtime,
            hash,
          },
          timestamp: new Date(),
        };

        if (type === 'add') this.stats.added++;
        if (type === 'update') this.stats.updated++;
      }

      this.stats.scanned++;
      this.emit(`scan:${type}`, eventPayload);
    } catch (error) {
      const scannerError: ScannerError = new Error(
        `Failed to process ${type} for ${filePath}: ${(error as Error).message}`,
      );
      scannerError.name = 'ScannerError';
      this.emit('scan:error', scannerError);
    }
  }

  private resetStats() {
    this.stats = { scanned: 0, added: 0, updated: 0, deleted: 0, total: 0 };
  }

  private emitProgress(phase: ScanProgress['phase']) {
    const progress: ScanProgress = {
      phase,
      filesScanned: this.stats.scanned,
      filesTotal: this.stats.total || null,
      filesAdded: this.stats.added,
      filesUpdated: this.stats.updated,
      filesDeleted: this.stats.deleted,
      startedAt: new Date(),
      estimatedCompletion: null,
    };

    this.emit('scan:progress', progress);
  }
}
