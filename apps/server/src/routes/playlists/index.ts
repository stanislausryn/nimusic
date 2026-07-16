import { FastifyPluginAsync } from 'fastify';
import { getDB, playlists, playlistTracks, tracks, albums, artists, users } from '@nimusic/database';
import { eq, desc, and, asc } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import fs from 'node:fs';
import path from 'node:path';
import { authMiddleware } from '../../middleware/auth';

const playlistsRoutes: FastifyPluginAsync = async (fastify, opts) => {
  // GET /api/v1/playlists - Get all playlists
  fastify.get('/api/v1/playlists', { preValidation: [authMiddleware] }, async (request, reply) => {
    try {
      const user = (request as any).user;
      const db = getDB();
      const allPlaylists = await db.select().from(playlists).where(eq(playlists.userId, user.id)).orderBy(desc(playlists.createdAt));

      // Fetch first track albumId for playlists without custom artwork
      const enrichedPlaylists = await Promise.all(allPlaylists.map(async (p) => {
        const enriched = { ...p, firstTrackAlbumId: null as string | null };
        if (!p.artworkPath) {
          const firstTrack = await db.select({ albumId: tracks.albumId })
            .from(playlistTracks)
            .innerJoin(tracks, eq(playlistTracks.trackId, tracks.id))
            .where(eq(playlistTracks.playlistId, p.id))
            .orderBy(asc(playlistTracks.position))
            .limit(1);
          if (firstTrack.length > 0 && firstTrack[0]?.albumId) {
            enriched.firstTrackAlbumId = firstTrack[0]?.albumId;
          }
        }
        return enriched;
      }));

      return enrichedPlaylists;
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  // POST /api/v1/playlists - Create a new playlist
  fastify.post('/api/v1/playlists', { preValidation: [authMiddleware] }, async (request, reply) => {
    try {
      const user = (request as any).user;
      const { name, description } = request.body as { name: string, description?: string };
      if (!name) return reply.status(400).send({ error: 'Name is required' });

      const db = getDB();

      const newPlaylist = {
        id: nanoid(12),
        name,
        description: description || null,
        userId: user.id,
      };

      await db.insert(playlists).values(newPlaylist);
      return reply.status(201).send(newPlaylist);
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  // GET /api/v1/playlists/:id - Get playlist details with tracks
  fastify.get('/api/v1/playlists/:id', { preValidation: [authMiddleware] }, async (request, reply) => {
    try {
      const user = (request as any).user;
      const { id } = request.params as { id: string };
      const db = getDB();

      const playlistResult = await db.select().from(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id)));
      if (playlistResult.length === 0) {
        return reply.status(404).send({ error: 'Playlist not found' });
      }

      const playlist = playlistResult[0]!;

      // Fetch tracks
      const pTracks = await db.select({
        id: tracks.id,
        title: tracks.title,
        albumId: tracks.albumId,
        albumTitle: albums.title,
        duration: tracks.audioDuration,
        artistName: artists.name,
        position: playlistTracks.position
      })
      .from(playlistTracks)
      .innerJoin(tracks, eq(playlistTracks.trackId, tracks.id))
      .leftJoin(albums, eq(tracks.albumId, albums.id))
      .leftJoin(artists, eq(albums.artistId, artists.id))
      .where(eq(playlistTracks.playlistId, id))
      .orderBy(asc(playlistTracks.position));

      const formattedTracks = pTracks.map(t => ({
        id: t.id,
        title: t.title,
        albumId: t.albumId,
        albumTitle: t.albumTitle,
        duration: t.duration,
        artists: t.artistName ? [t.artistName] : ['Unknown Artist'],
        position: t.position
      }));
      
      let firstTrackAlbumId: string | null = null;
      if (!playlist.artworkPath && formattedTracks.length > 0) {
        firstTrackAlbumId = formattedTracks[0]!.albumId;
      }

      return {
        ...playlist,
        ownerUsername: user?.username || user?.id,
        tracks: formattedTracks,
        firstTrackAlbumId
      };
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  // POST /api/v1/playlists/:id/tracks - Add a track to playlist
  fastify.post('/api/v1/playlists/:id/tracks', { preValidation: [authMiddleware] }, async (request, reply) => {
    try {
      const user = (request as any).user;
      const { id } = request.params as { id: string };
      const { trackId } = request.body as { trackId: string };
      if (!trackId) return reply.status(400).send({ error: 'trackId is required' });

      const db = getDB();

      // Check if user owns playlist
      const playlistResult = await db.select().from(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id)));
      if (playlistResult.length === 0) {
        return reply.status(404).send({ error: 'Playlist not found' });
      }

      // Get current max position
      const maxPosResult = await db.select({ pos: playlistTracks.position })
        .from(playlistTracks)
        .where(eq(playlistTracks.playlistId, id))
        .orderBy(desc(playlistTracks.position))
        .limit(1);

      const nextPosition = maxPosResult.length > 0 ? (maxPosResult[0]?.pos ?? -1) + 1 : 0;

      await db.insert(playlistTracks).values({
        playlistId: id,
        trackId,
        position: nextPosition
      });

      return reply.status(201).send({ success: true, position: nextPosition });
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  // DELETE /api/v1/playlists/:id/position/:position - Remove a track from playlist by position
  fastify.delete('/api/v1/playlists/:id/position/:position', { preValidation: [authMiddleware] }, async (request, reply) => {
    try {
      const user = (request as any).user;
      const { id, position } = request.params as { id: string; position: string };
      const posInt = parseInt(position, 10);

      const db = getDB();

      // Check if user owns playlist
      const playlistResult = await db.select().from(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id)));
      if (playlistResult.length === 0) {
        return reply.status(404).send({ error: 'Playlist not found' });
      }

      await db.delete(playlistTracks).where(
        and(eq(playlistTracks.playlistId, id), eq(playlistTracks.position, posInt))
      );

      return reply.send({ success: true });
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  // PUT /api/v1/playlists/:id/tracks - Replace/Reorder all tracks in a playlist
  fastify.put('/api/v1/playlists/:id/tracks', { preValidation: [authMiddleware] }, async (request, reply) => {
    try {
      const user = (request as any).user;
      const { id } = request.params as { id: string };
      const { trackIds } = request.body as { trackIds: string[] };

      if (!Array.isArray(trackIds)) {
        return reply.status(400).send({ error: 'trackIds must be an array' });
      }

      const db = getDB();

      // Check if user owns playlist
      const playlistResult = await db.select().from(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id)));
      if (playlistResult.length === 0) {
        return reply.status(404).send({ error: 'Playlist not found' });
      }

      // Delete all existing tracks
      await db.delete(playlistTracks).where(eq(playlistTracks.playlistId, id));

      // Re-insert tracks with new positions
      if (trackIds.length > 0) {
        const newTracks = trackIds.map((trackId, index) => ({
          playlistId: id,
          trackId,
          position: index
        }));
        
        // chunk inserts if very large, but usually < 10k is fine. Drizzle supports bulk insert.
        await db.insert(playlistTracks).values(newTracks);
      }

      return reply.send({ success: true });
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });
  // PUT /api/v1/playlists/:id - Update playlist
  fastify.put('/api/v1/playlists/:id', { preValidation: [authMiddleware] }, async (request, reply) => {
    try {
      const user = (request as any).user;
      const { id } = request.params as { id: string };
      const { name, description, artworkBase64 } = request.body as { name?: string, description?: string, artworkBase64?: string };
      
      const db = getDB();
      const playlistResult = await db.select().from(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id)));
      if (playlistResult.length === 0) {
        return reply.status(404).send({ error: 'Playlist not found' });
      }


      const updateData: any = { updatedAt: new Date() };
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;

      if (artworkBase64) {
        const match = artworkBase64.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          const buffer = Buffer.from(match[2] as string, 'base64');
          const dir = path.join(process.cwd(), 'data', 'artwork', 'playlists');
          await fs.promises.mkdir(dir, { recursive: true });
          const filepath = path.join(dir, `${id}.jpg`);
          await fs.promises.writeFile(filepath, buffer);
          updateData.artworkPath = filepath;
        }
      }

      await db.update(playlists).set(updateData).where(eq(playlists.id, id));
      return reply.send({ success: true });
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  // DELETE /api/v1/playlists/:id - Delete playlist
  fastify.delete('/api/v1/playlists/:id', { preValidation: [authMiddleware] }, async (request, reply) => {
    try {
      const user = (request as any).user;
      const { id } = request.params as { id: string };
      
      const db = getDB();
      const playlistResult = await db.select().from(playlists).where(and(eq(playlists.id, id), eq(playlists.userId, user.id)));
      if (playlistResult.length === 0) {
        return reply.status(404).send({ error: 'Playlist not found' });
      }


      await db.delete(playlistTracks).where(eq(playlistTracks.playlistId, id));
      await db.delete(playlists).where(eq(playlists.id, id));
      return reply.send({ success: true });
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });
};

export default playlistsRoutes;
