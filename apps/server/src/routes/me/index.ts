import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, playbackState, userTrackStats, userAlbumStats, userArtistStats, tracks, playHistory, playlistTracks, albums, artists } from '@nimusic/database';
import { eq, and, desc } from 'drizzle-orm';
import { formatSuccess, formatError } from '../../utils/api';
import { nanoid } from 'nanoid';
import { authMiddleware } from '../../middleware/auth';

export default async function meRoutes(fastify: FastifyInstance) {
  
  // ─── Player State (Spotify Connect style) ──────────────────────────

  fastify.get('/api/v1/me/player/state', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const db = getDB();
      const state = await db.select().from(playbackState).where(eq(playbackState.userId, user.id)).limit(1);

      if (state.length === 0) {
        return reply.send(formatSuccess(null));
      }

      return reply.send(formatSuccess(state[0]));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch player state', 500));
    }
  });

  fastify.post('/api/v1/me/player/state', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const { trackId, positionMs } = request.body as any;
      const db = getDB();

      const existing = await db.select().from(playbackState).where(eq(playbackState.userId, user.id)).limit(1);

      if (existing.length > 0) {
        await db.update(playbackState)
          .set({ trackId: trackId || null, positionMs: positionMs || 0, updatedAt: new Date() })
          .where(eq(playbackState.userId, user.id));
      } else {
        await db.insert(playbackState)
          .values({ userId: user.id, trackId: trackId || null, positionMs: positionMs || 0 });
      }

      return reply.send(formatSuccess({ success: true }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to save player state', 500));
    }
  });

  // ─── Track Interactions ──────────────────────────────────────────────

  fastify.get('/api/v1/me/tracks/favorites', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const db = getDB();
      const results = await db.select({ trackId: userTrackStats.trackId })
        .from(userTrackStats)
        .where(and(eq(userTrackStats.userId, user.id), eq(userTrackStats.isFavorite, true)));
        
      return reply.send(formatSuccess(results.map(r => r.trackId)));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch favorites', 500));
    }
  });

  fastify.post('/api/v1/me/tracks/:id/favorite', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const { id } = request.params as { id: string };
      const { isFavorite } = request.body as any;
      const db = getDB();

      const existing = await db.select().from(userTrackStats).where(and(eq(userTrackStats.userId, user.id), eq(userTrackStats.trackId, id))).limit(1);

      if (existing.length > 0) {
        await db.update(userTrackStats)
          .set({ isFavorite: !!isFavorite, updatedAt: new Date() })
          .where(and(eq(userTrackStats.userId, user.id), eq(userTrackStats.trackId, id)));
      } else {
        await db.insert(userTrackStats)
          .values({ userId: user.id, trackId: id, isFavorite: !!isFavorite });
      }

      return reply.send(formatSuccess({ success: true, isFavorite: !!isFavorite }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to update favorite status', 500));
    }
  });

  fastify.post('/api/v1/me/tracks/:id/play', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const { id } = request.params as { id: string };
      const db = getDB();

      const existing = await db.select().from(userTrackStats).where(and(eq(userTrackStats.userId, user.id), eq(userTrackStats.trackId, id))).limit(1);

      if (existing.length > 0) {
        await db.update(userTrackStats)
          .set({ playCount: existing[0]!.playCount + 1, lastPlayedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(userTrackStats.userId, user.id), eq(userTrackStats.trackId, id)));
      } else {
        await db.insert(userTrackStats)
          .values({ userId: user.id, trackId: id, playCount: 1, lastPlayedAt: new Date() });
      }
      
      // Also record to play history
      await db.insert(playHistory)
        .values({ id: nanoid(), userId: user.id, trackId: id, playedAt: new Date() });

      return reply.send(formatSuccess({ success: true }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to record play', 500));
    }
  });

  // ─── Album Interactions ──────────────────────────────────────────────

  fastify.get('/api/v1/me/albums/favorites', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const db = getDB();
      const query = request.query as Record<string, string>;
      if (query['full'] === 'true') {
        const results = await db.select({ album: albums })
          .from(userAlbumStats)
          .innerJoin(albums, eq(albums.id, userAlbumStats.albumId))
          .where(and(eq(userAlbumStats.userId, user.id), eq(userAlbumStats.isFavorite, true)));
        return reply.send(formatSuccess(results.map(r => r.album)));
      } else {
        const results = await db.select({ albumId: userAlbumStats.albumId })
          .from(userAlbumStats)
          .where(and(eq(userAlbumStats.userId, user.id), eq(userAlbumStats.isFavorite, true)));
        return reply.send(formatSuccess(results.map(r => r.albumId)));
      }
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch favorite albums', 500));
    }
  });

  fastify.post('/api/v1/me/albums/:id/favorite', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const { id } = request.params as { id: string };
      const { isFavorite } = request.body as any;
      const db = getDB();

      const existing = await db.select().from(userAlbumStats).where(and(eq(userAlbumStats.userId, user.id), eq(userAlbumStats.albumId, id))).limit(1);

      if (existing.length > 0) {
        await db.update(userAlbumStats)
          .set({ isFavorite: !!isFavorite, updatedAt: new Date() })
          .where(and(eq(userAlbumStats.userId, user.id), eq(userAlbumStats.albumId, id)));
      } else {
        await db.insert(userAlbumStats)
          .values({ userId: user.id, albumId: id, isFavorite: !!isFavorite });
      }

      return reply.send(formatSuccess({ success: true, isFavorite: !!isFavorite }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to update album favorite status', 500));
    }
  });

  // ─── Artist Interactions ─────────────────────────────────────────────

  fastify.get('/api/v1/me/artists/favorites', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const db = getDB();
      const query = request.query as Record<string, string>;
      if (query['full'] === 'true') {
        const results = await db.select({ artist: artists })
          .from(userArtistStats)
          .innerJoin(artists, eq(artists.id, userArtistStats.artistId))
          .where(and(eq(userArtistStats.userId, user.id), eq(userArtistStats.isFavorite, true)));
        return reply.send(formatSuccess(results.map(r => r.artist)));
      } else {
        const results = await db.select({ artistId: userArtistStats.artistId })
          .from(userArtistStats)
          .where(and(eq(userArtistStats.userId, user.id), eq(userArtistStats.isFavorite, true)));
        return reply.send(formatSuccess(results.map(r => r.artistId)));
      }
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch favorite artists', 500));
    }
  });

  fastify.post('/api/v1/me/artists/:id/favorite', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      if (!user) return reply.status(401).send(formatError('UNAUTHORIZED', 'Not authenticated', 401));

      const { id } = request.params as { id: string };
      const { isFavorite } = request.body as any;
      const db = getDB();

      const existing = await db.select().from(userArtistStats).where(and(eq(userArtistStats.userId, user.id), eq(userArtistStats.artistId, id))).limit(1);

      if (existing.length > 0) {
        await db.update(userArtistStats)
          .set({ isFavorite: !!isFavorite, updatedAt: new Date() })
          .where(and(eq(userArtistStats.userId, user.id), eq(userArtistStats.artistId, id)));
      } else {
        await db.insert(userArtistStats)
          .values({ userId: user.id, artistId: id, isFavorite: !!isFavorite });
      }

      return reply.send(formatSuccess({ success: true, isFavorite: !!isFavorite }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to update artist favorite status', 500));
    }
  });

}
