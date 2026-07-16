import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, artists, albums, tracks, trackArtists } from '@nimusic/database';
import { formatSuccess, formatPaginated, formatError, encodeCursor, decodeCursor } from '../../utils/api';
import { asc, gt, eq, inArray } from 'drizzle-orm';

export default async function artistsRoutes(fastify: FastifyInstance) {
  fastify.get('/api/v1/artists', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const query = request.query as Record<string, string | undefined>;
      const limitRaw = query['limit'];
      const limit = limitRaw ? parseInt(limitRaw) : 50;
      const safeLimit = Math.min(limit, 200);
      
      const cursorStr = query['cursor'];
      const cursorObj = cursorStr ? decodeCursor(cursorStr) : null;
      
      let q = db.select().from(artists).$dynamic();
        
      if (cursorObj && typeof cursorObj['id'] === 'string') {
        q = q.where(gt(artists.id, cursorObj['id']));
      }

      const results = await q.orderBy(asc(artists.id)).limit(safeLimit + 1);
      
      const hasMore = results.length > safeLimit;
      const data = hasMore ? results.slice(0, safeLimit) : results;
      
      const lastItem = data[data.length - 1];
      const nextCursor = lastItem ? encodeCursor({ id: lastItem.id }) : null;

      return reply.send(formatPaginated(data, {
        total: 0, 
        limit: safeLimit,
        cursor: nextCursor,
        hasMore,
      }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch artists', 500));
    }
  });

  fastify.get('/api/v1/artists/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const params = request.params as Record<string, string | undefined>;
      const id = params['id'];
      
      if (!id) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing ID parameter', 400));
      }

      // Fetch artist
      const artistResult = await db.select().from(artists).where(eq(artists.id, id)).limit(1);
      if (artistResult.length === 0) {
        return reply.status(404).send(formatError('ARTIST_NOT_FOUND', `Artist with ID '${id}' was not found.`, 404));
      }
      const artist = artistResult[0];

      // Fetch artist's albums
      const artistAlbums = await db
        .select()
        .from(albums)
        .where(eq(albums.artistId, id))
        .orderBy(asc(albums.year));

      // Fetch artist's tracks (through track_artists)
      // Limit to 50 for the detail page, could paginate later
      const artistTrackRelations = await db
        .select({ trackId: trackArtists.trackId })
        .from(trackArtists)
        .where(eq(trackArtists.artistId, id))
        .limit(50);
        
      let artistTracks: any[] = [];
      if (artistTrackRelations.length > 0) {
        const trackIds = artistTrackRelations.map(r => r.trackId);
        artistTracks = await db
          .select()
          .from(tracks)
          .where(inArray(tracks.id, trackIds));
      }

      return reply.send(formatSuccess({ ...artist, albums: artistAlbums, tracks: artistTracks }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch artist detail', 500));
    }
  });
}
