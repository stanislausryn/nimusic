import { FastifyPluginAsync } from 'fastify';
import { getDB, tracks } from '@nimusic/database';
import { sql } from 'drizzle-orm';

const genresRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/api/v1/genres', async (request, reply) => {
    const db = getDB();
    // Get all unique genres and their track counts
    const result = await db.execute(sql`
      SELECT MAX(genre) as genre, lower(genre) as id, count(*) as track_count
      FROM ${tracks}, jsonb_array_elements_text(${tracks.genres}) as genre
      GROUP BY lower(genre)
      ORDER BY track_count DESC, MAX(genre) ASC
    `);

    return {
      success: true,
      data: result.rows
    };
  });

  fastify.get<{ Params: { name: string } }>('/api/v1/genres/:name', async (request, reply) => {
    const { name } = request.params;
    const db = getDB();
    
    const result = await db.query.tracks.findMany({
      where: sql`EXISTS (SELECT 1 FROM jsonb_array_elements_text(${tracks.genres}) as g WHERE lower(g) = lower(${name}))`,
      orderBy: (tracks, { desc }) => [desc(tracks.createdAt)]
    });

    return {
      success: true,
      data: {
        id: name.toLowerCase(),
        name: name,
        description: `All tracks in the ${name} genre`,
        isPublic: true,
        tracks: result
      }
    };
  });
};

export default genresRoutes;
