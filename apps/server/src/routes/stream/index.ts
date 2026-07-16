import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, tracks } from '@nimusic/database';
import { eq } from 'drizzle-orm';
import { formatError } from '../../utils/api';
import * as fs from 'fs';
import * as path from 'path';
import { isFfmpegAvailable, spawnTranscode, type TranscodeQuality } from '../../utils/ffmpeg';

export default async function streamRoutes(fastify: FastifyInstance) {
  // Check ffmpeg availability at startup
  isFfmpegAvailable();

  fastify.get('/api/v1/tracks/:id/stream', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const params = request.params as Record<string, string | undefined>;
      const query = request.query as Record<string, string | undefined>;
      const id = params['id'];
      
      if (!id) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing ID parameter', 400));
      }

      // 1. Fetch track from database
      const result = await db.select({ title: tracks.title, filePath: tracks.filePath, fileSize: tracks.fileSize }).from(tracks).where(eq(tracks.id, id)).limit(1);
      
      if (result.length === 0) {
        return reply.status(404).send(formatError('TRACK_NOT_FOUND', `Track with ID '${id}' was not found.`, 404));
      }
      
      const track = result[0];
      if (!track) {
        return reply.status(404).send(formatError('TRACK_NOT_FOUND', `Track with ID '${id}' was not found.`, 404));
      }
      
      const filePath = track.filePath;

      // Ensure the file exists
      if (!fs.existsSync(filePath)) {
         return reply.status(404).send(formatError('FILE_NOT_FOUND', `The audio file could not be found on the server.`, 404));
      }

      // 2. Check if transcoding is requested
      const quality = (query['quality'] || 'original') as TranscodeQuality;
      
      if (quality !== 'original' && (quality === '320' || quality === '128')) {
        // ─── Transcoded Stream ───────────────────────────────────────────
        if (!isFfmpegAvailable()) {
          return reply.status(503).send(formatError(
            'FFMPEG_UNAVAILABLE', 
            'Transcoding requires ffmpeg to be installed on the server. Please install ffmpeg or use Original quality.', 
            503
          ));
        }

        const bitrate = parseInt(quality, 10);
        const ffmpeg = spawnTranscode(filePath, bitrate);

        if (!ffmpeg.stdout) {
          return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to start transcoding process.', 500));
        }

        // Transcoded streams don't support Range requests (no seeking during transcode)
        reply.raw.writeHead(200, {
          'Content-Type': 'audio/mpeg',
          'Transfer-Encoding': 'chunked',
          'Cache-Control': 'no-cache',
        });

        ffmpeg.stdout.pipe(reply.raw);

        // Clean up on client disconnect
        request.raw.on('close', () => {
          ffmpeg.kill('SIGTERM');
        });

        // Handle ffmpeg errors
        ffmpeg.on('error', (err) => {
          request.log.error(err, 'ffmpeg error');
          if (!reply.raw.headersSent) {
            reply.status(500).send(formatError('TRANSCODE_ERROR', 'Transcoding failed.', 500));
          }
        });

        return reply;
      }

      // ─── Original Stream (unchanged behavior) ──────────────────────────

      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const ext = path.extname(filePath).toLowerCase();
      
      // Determine content type
      let contentType = 'audio/mpeg'; // Default to mp3
      if (ext === '.flac') contentType = 'audio/flac';
      else if (ext === '.m4a') contentType = 'audio/mp4';
      else if (ext === '.ogg') contentType = 'audio/ogg';
      if (ext === '.wav') contentType = 'audio/wav';

      if (query['download'] === 'true') {
        const safeTitle = track.title.replace(/[^\w\s.-]/g, '');
        reply.header('Content-Disposition', `attachment; filename="${safeTitle}${ext}"`);
      }

      const range = request.headers.range;

      if (range) {
        // Parse range header (e.g., "bytes=0-1023")
        const parts = range.replace(/bytes=/, "").split("-");
        const startStr = parts[0];
        const endStr = parts[1];
        
        const start = startStr ? parseInt(startStr, 10) : 0;
        const end = endStr ? parseInt(endStr, 10) : fileSize - 1;

        if (start >= fileSize) {
          reply.status(416)
               .header('Content-Range', `bytes */${fileSize}`);
          return reply.send();
        }

        const chunksize = (end - start) + 1;
        const fileStream = fs.createReadStream(filePath, { start, end });

        reply.status(206)
             .header('Content-Range', `bytes ${start}-${end}/${fileSize}`)
             .header('Accept-Ranges', 'bytes')
             .header('Content-Length', chunksize)
             .header('Content-Type', contentType);

        return reply.send(fileStream);
      } else {
        // No range requested, stream the whole file
        reply.status(200)
             .header('Content-Length', fileSize)
             .header('Content-Type', contentType)
             .header('Accept-Ranges', 'bytes');
             
        const fileStream = fs.createReadStream(filePath);
        return reply.send(fileStream);
      }
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to stream track', 500));
    }
  });
}
