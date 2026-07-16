import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, albums, tracks } from '@nimusic/database';
import { formatSuccess, formatPaginated, formatError, encodeCursor, decodeCursor } from '../../utils/api';
import { asc, gt, eq } from 'drizzle-orm';

export default async function albumsRoutes(fastify: FastifyInstance) {
  fastify.get('/api/v1/albums', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const query = request.query as Record<string, string | undefined>;
      const limitRaw = query['limit'];
      const limit = limitRaw ? parseInt(limitRaw) : 50;
      const safeLimit = Math.min(limit, 200);
      
      const cursorStr = query['cursor'];
      const cursorObj = cursorStr ? decodeCursor(cursorStr) : null;
      
      let q = db.select().from(albums).$dynamic();
        
      if (cursorObj && typeof cursorObj['id'] === 'string') {
        q = q.where(gt(albums.id, cursorObj['id']));
      }

      const results = await q.orderBy(asc(albums.id)).limit(safeLimit + 1);
      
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
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch albums', 500));
    }
  });

  fastify.get('/api/v1/albums/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const params = request.params as Record<string, string | undefined>;
      const id = params['id'];
      
      if (!id) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing ID parameter', 400));
      }

      // Fetch album
      const albumResult = await db.select().from(albums).where(eq(albums.id, id)).limit(1);
      if (albumResult.length === 0) {
        return reply.status(404).send(formatError('ALBUM_NOT_FOUND', `Album with ID '${id}' was not found.`, 404));
      }
      
      const album = albumResult[0];

      // Fetch tracks for this album
      const albumTracks = await db
        .select()
        .from(tracks)
        .where(eq(tracks.albumId, id))
        .orderBy(asc(tracks.discNumber), asc(tracks.trackNumber));

      const albumData = { ...album, tracks: albumTracks };

      return reply.send(formatSuccess(albumData));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch album', 500));
    }
  });

  fastify.patch('/api/v1/albums/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const { adminMiddleware } = await import('../../middleware/auth');
    await adminMiddleware(request, reply);
    if (reply.sent) return;

    try {
      const db = getDB();
      const params = request.params as Record<string, string>;
      const id = params['id'];
      
      if (!id) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing ID parameter', 400));
      }

      const updates = request.body as any;
      if (!updates) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing update body', 400));
      }

      // Filter to only allowed editable fields
      const allowedFields = ['title', 'artistName', 'year', 'genres'];
      const updateData: any = {};
      
      for (const field of allowedFields) {
        if (updates[field] !== undefined) {
          updateData[field] = updates[field];
        }
      }

      if (Object.keys(updateData).length === 0) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'No valid fields to update', 400));
      }
      
      updateData.updatedAt = new Date();

      const result = await db.update(albums)
        .set(updateData)
        .where(eq(albums.id, id))
        .returning();
        
      if (result.length === 0) {
        return reply.status(404).send(formatError('ALBUM_NOT_FOUND', `Album with ID '${id}' was not found.`, 404));
      }

      return reply.send(formatSuccess(result[0]));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to update album', 500));
    }
  });
}
