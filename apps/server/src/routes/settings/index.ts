import { FastifyPluginAsync } from 'fastify';
import { getDB, settings } from '@nimusic/database';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { scannerService } from '../../services/scanner-service';

const settingsRoutes: FastifyPluginAsync = async (fastify, _opts) => {
  // GET /api/v1/settings
  fastify.get('/api/v1/settings', async (request, reply) => {
    try {
      const db = getDB();
      const allSettings = await db.select().from(settings);
      
      const config: Record<string, string> = {};
      for (const row of allSettings) {
        config[row.key] = row.value as string;
      }
      return config;
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  // POST /api/v1/settings
  fastify.post('/api/v1/settings', async (request, reply) => {
    try {
      const updates = request.body as Record<string, string>;
      const db = getDB();

      for (const [key, value] of Object.entries(updates)) {
        await db.insert(settings)
          .values({ id: key, key, value })
          .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
      }

      if (updates['music_directories']) {
        try {
          const dirs = typeof updates['music_directories'] === 'string' 
            ? JSON.parse(updates['music_directories']) 
            : updates['music_directories'];
          await scannerService.updateDirectories(dirs);
        } catch(e) {
          fastify.log.error(e, 'Failed to parse and update music directories');
        }
      }

      return { success: true };
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });
};

export default settingsRoutes;
