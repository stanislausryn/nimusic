import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { getDB, albums, artists, playlists } from '@nimusic/database';
import { eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import mime from 'mime-types';

const artworkRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/api/v1/artwork/playlists/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const db = getDB();
    const result = await db.select({ artworkPath: playlists.artworkPath })
      .from(playlists)
      .where(eq(playlists.id, id))
      .limit(1);

    const firstResult = result[0];
    let artworkPath = firstResult?.artworkPath;

    if (!artworkPath) {
      // Fallback: try to find the artwork of the first track in the playlist
      const firstTrackResult = await db.execute(sql`
        SELECT a."artworkPath"
        FROM "playlist_tracks" pt
        JOIN "tracks" t ON t.id = pt."trackId"
        JOIN "albums" a ON a.id = t."albumId"
        WHERE pt."playlistId" = ${id}
        ORDER BY pt.position ASC
        LIMIT 1
      `);
      if (firstTrackResult.rows.length > 0 && (firstTrackResult.rows[0] as any).artworkPath) {
        artworkPath = (firstTrackResult.rows[0] as any).artworkPath;
      }
    }

    if (!artworkPath) {
      return reply.status(404).send({ error: 'Artwork not found' });
    }

    if (!existsSync(artworkPath)) {
      return reply.status(404).send({ error: 'Artwork file missing on disk' });
    }

    const contentType = mime.lookup(artworkPath) || 'image/jpeg';
    reply.header('Content-Type', contentType);
    reply.header('Cache-Control', 'public, max-age=86400'); // 1 day

    const stream = createReadStream(artworkPath);
    return reply.send(stream);
  });

  fastify.get('/api/v1/artwork/albums/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const db = getDB();
    const result = await db.select({ artworkPath: albums.artworkPath })
      .from(albums)
      .where(eq(albums.id, id))
      .limit(1);

    const firstResult = result[0];
    if (!firstResult || !firstResult.artworkPath) {
      return reply.status(404).send({ error: 'Artwork not found' });
    }

    const artworkPath = firstResult.artworkPath;

    if (!existsSync(artworkPath)) {
      return reply.status(404).send({ error: 'Artwork file missing on disk' });
    }

    const contentType = mime.lookup(artworkPath) || 'image/jpeg';
    reply.header('Content-Type', contentType);
    
    // Add caching headers
    reply.header('Cache-Control', 'public, max-age=86400'); // 1 day

    const stream = createReadStream(artworkPath);
    return reply.send(stream);
  });

  fastify.get('/api/v1/artwork/artists/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const db = getDB();

    // 1. Try to get explicit artist artwork (from Spotify)
    const artistResult = await db.select({ artworkPath: artists.artworkPath })
      .from(artists)
      .where(eq(artists.id, id))
      .limit(1);

    const firstResult = artistResult[0];
    let artworkPath = firstResult ? firstResult.artworkPath : null;

    if (!artworkPath) {
      return reply.status(404).send({ error: 'Artist artwork not found' });
    }

    if (!existsSync(artworkPath)) {
      return reply.status(404).send({ error: 'Artwork file missing on disk' });
    }

    const contentType = mime.lookup(artworkPath) || 'image/jpeg';
    reply.header('Content-Type', contentType);
    reply.header('Cache-Control', 'public, max-age=86400'); // 1 day

    const stream = createReadStream(artworkPath);
    return reply.send(stream);
  });
};

export default artworkRoutes;
