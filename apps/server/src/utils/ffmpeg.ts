import { execSync, spawn } from 'child_process';
import type { ChildProcess } from 'child_process';

let ffmpegAvailable: boolean | null = null;

/**
 * Check if ffmpeg is available on the system PATH.
 * Caches the result after the first check.
 */
export function isFfmpegAvailable(): boolean {
  if (ffmpegAvailable !== null) return ffmpegAvailable;
  
  try {
    execSync('ffmpeg -version', { stdio: 'ignore', timeout: 5000 });
    ffmpegAvailable = true;
    console.log('[Nimusic] ffmpeg detected — transcoding is available');
  } catch {
    ffmpegAvailable = false;
    console.warn('[Nimusic] ffmpeg not found — transcoding will be disabled. Install ffmpeg to enable quality settings.');
  }
  
  return ffmpegAvailable;
}

/**
 * Valid transcoding quality values.
 */
export type TranscodeQuality = 'original' | '320' | '128';

/**
 * Spawn an ffmpeg process to transcode an audio file to MP3 at the given bitrate.
 * Returns the child process — pipe its stdout to the HTTP response.
 * 
 * @param inputPath - Absolute path to the source audio file
 * @param bitrate - Target bitrate in kbps (e.g., 320, 128)
 * @returns ChildProcess with stdout as the transcoded MP3 stream
 */
export function spawnTranscode(inputPath: string, bitrate: number): ChildProcess {
  const ffmpeg = spawn('ffmpeg', [
    '-i', inputPath,           // Input file
    '-vn',                     // No video
    '-map_metadata', '-1',     // Strip metadata (smaller output)
    '-ac', '2',                // Stereo
    '-ab', `${bitrate}k`,     // Target bitrate
    '-f', 'mp3',               // Output format
    '-y',                      // Overwrite (not relevant for pipe, but safe)
    'pipe:1'                   // Output to stdout
  ], {
    stdio: ['ignore', 'pipe', 'ignore']  // stdin=ignore, stdout=pipe, stderr=ignore
  });

  return ffmpeg;
}
