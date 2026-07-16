import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, tracks, albums, artists } from '@nimusic/database';
import { formatSuccess, formatError } from '../../utils/api';
import { ilike, or, sql } from 'drizzle-orm';

export default async function searchRoutes(fastify: FastifyInstance) {
  fastify.get('/api/v1/search', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const query = request.query as Record<string, string | undefined>;
      const q = query['q'];
      const limitRaw = query['limit'];
      const limit = limitRaw ? parseInt(limitRaw) : 10;
      const safeLimit = Math.min(limit, 50);

      if (!q || q.trim().length === 0) {
        return reply.send(formatSuccess({ tracks: [], albums: [], artists: [] }));
      }

      // Raw pattern: keeps Unicode characters intact (Korean, Japanese, Chinese, etc.)
      const rawPattern = `%${q.trim()}%`;

      // ASCII-cleaned pattern: strips non-alphanumeric for punctuation-insensitive Latin matching
      const asciiCleaned = q.replace(/[^a-zA-Z0-9\s\u3131-\uD79D\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF]/g, '').trim();
      const cleanPattern = asciiCleaned.length > 0 ? `%${asciiCleaned}%` : null;

      // Helper: strips only ASCII punctuation from a column for fuzzy matching
      const cleanCol = (col: any) => sql`regexp_replace(${col}, '[^a-zA-Z0-9\\s\\u3131-\\uD79D\\u4E00-\\u9FFF\\u3040-\\u309F\\u30A0-\\u30FF]', '', 'g')`;

      // Build search condition: always search raw, optionally also search ASCII-cleaned
      const buildWhere = (col: any) => {
        const conditions = [ilike(col, rawPattern)];
        if (cleanPattern) {
          conditions.push(sql`${cleanCol(col)} ILIKE ${cleanPattern}`);
        }
        return or(...conditions);
      };

      // Search Tracks — search across title, album, and albumArtist
      const tracksResult = await db
        .select()
        .from(tracks)
        .where(
          or(
            buildWhere(tracks.title),
            buildWhere(tracks.album),
            buildWhere(tracks.albumArtist)
          )
        )
        .limit(safeLimit);

      // Search Albums
      const albumsResult = await db
        .select()
        .from(albums)
        .where(buildWhere(albums.title))
        .limit(safeLimit);

      // Search Artists
      const artistsResult = await db
        .select()
        .from(artists)
        .where(buildWhere(artists.name))
        .limit(safeLimit);

      return reply.send(formatSuccess({
        tracks: tracksResult,
        albums: albumsResult,
        artists: artistsResult
      }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to perform search', 500));
    }
  });
}
