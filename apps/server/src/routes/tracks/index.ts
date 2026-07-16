import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, tracks, userTrackStats } from '@nimusic/database';
import { formatSuccess, formatPaginated, formatError, encodeCursor, decodeCursor } from '../../utils/api';
import { gt, asc, eq, and } from 'drizzle-orm';
import * as jwt from 'jsonwebtoken';
import { env } from '../../utils/env';

function getUserId(request: FastifyRequest): string | null {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(authHeader.substring(7), env.JWT_SECRET) as any;
    return decoded.id;
  } catch {
    return null;
  }
}

export default async function tracksRoutes(fastify: FastifyInstance) {
  fastify.get('/api/v1/tracks', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const userId = getUserId(request);
      const query = request.query as Record<string, string | undefined>;
      const limitRaw = query['limit'];
      const limit = limitRaw ? parseInt(limitRaw) : 50;
      const safeLimit = Math.min(limit, 200);
      
      const cursorStr = query['cursor'];
      const cursorObj = cursorStr ? decodeCursor(cursorStr) : null;
      
      let q = db.select({
        track: tracks,
        stats: userTrackStats,
      }).from(tracks)
      .leftJoin(userTrackStats, and(
        eq(userTrackStats.trackId, tracks.id),
        userId ? eq(userTrackStats.userId, userId) : eq(userTrackStats.userId, '___null___')
      )).$dynamic();
      
      if (cursorObj && typeof cursorObj['id'] === 'string') {
        q = q.where(gt(tracks.id, cursorObj['id']));
      }

      const rawResults = await q.orderBy(asc(tracks.id)).limit(safeLimit + 1);
      
      const results = rawResults.map(r => ({
        ...r.track,
        isFavorite: r.stats?.isFavorite || false,
        playCount: r.stats?.playCount || 0,
      }));
      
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
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch tracks', 500));
    }
  });

  fastify.get('/api/v1/tracks/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const userId = getUserId(request);
      const params = request.params as Record<string, string | undefined>;
      const id = params['id'];
      
      if (!id) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing ID parameter', 400));
      }

      const result = await db.select({
        track: tracks,
        stats: userTrackStats,
      })
      .from(tracks)
      .leftJoin(userTrackStats, and(
        eq(userTrackStats.trackId, tracks.id),
        userId ? eq(userTrackStats.userId, userId) : eq(userTrackStats.userId, '___null___')
      ))
      .where(eq(tracks.id, id))
      .limit(1);
      
      if (result.length === 0) {
        return reply.status(404).send(formatError('TRACK_NOT_FOUND', `Track with ID '${id}' was not found.`, 404));
      }
      
      const trackData = {
        ...result[0]!.track,
        isFavorite: result[0]!.stats?.isFavorite || false,
        playCount: result[0]!.stats?.playCount || 0,
      };

      return reply.send(formatSuccess(trackData));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch track', 500));
    }
  });

  // Need admin middleware for this route
  // We dynamically import it here if it's not imported at the top, or better, add it to imports
  fastify.patch('/api/v1/tracks/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    // Dynamic import to avoid circular dep if any, or just direct import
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
      const allowedFields = ['title', 'artists', 'album', 'year', 'genres'];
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

      const result = await db.update(tracks)
        .set(updateData)
        .where(eq(tracks.id, id))
        .returning();
        
      if (result.length === 0) {
        return reply.status(404).send(formatError('TRACK_NOT_FOUND', `Track with ID '${id}' was not found.`, 404));
      }

      return reply.send(formatSuccess(result[0]));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to update track', 500));
    }
  });
  // Record a play for a track
  fastify.post('/api/v1/tracks/:id/play', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const userId = getUserId(request) || '___null___';
      const params = request.params as Record<string, string>;
      const id = params['id'];
      
      if (!id) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing ID parameter', 400));
      }

      // Ensure track exists
      const trackCheck = await db.select().from(tracks).where(eq(tracks.id, id)).limit(1);
      if (trackCheck.length === 0) {
        return reply.status(404).send(formatError('TRACK_NOT_FOUND', `Track with ID '${id}' was not found.`, 404));
      }

      // Upsert stats
      const existingStat = await db.select().from(userTrackStats).where(and(
        eq(userTrackStats.userId, userId),
        eq(userTrackStats.trackId, id)
      )).limit(1);

      if (existingStat.length > 0) {
        await db.update(userTrackStats).set({
          playCount: existingStat[0]!.playCount + 1,
          updatedAt: new Date(),
        }).where(and(
          eq(userTrackStats.userId, userId),
          eq(userTrackStats.trackId, id)
        ));
      } else {
        await db.insert(userTrackStats).values({
          userId: userId,
          trackId: id,
          playCount: 1,
          isFavorite: false,
        });
      }

      return reply.send(formatSuccess({ success: true }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to record play', 500));
    }
  });
}
