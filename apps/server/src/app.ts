import Fastify from 'fastify';
import { initDB, closeDB, getDB, users, settings, devices } from '@nimusic/database';
import { sql, eq } from 'drizzle-orm';
import * as crypto from 'crypto';
import { nanoid } from 'nanoid';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import path from 'node:path';
import scannerRoutes from './routes/scanner';
import tracksRoutes from './routes/tracks';
import albumsRoutes from './routes/albums';
import artistsRoutes from './routes/artists';
import streamRoutes from './routes/stream';
import meRoutes from './routes/me';
import searchRoutes from './routes/search';
import authRoutes from './routes/auth';
import usersRoutes from './routes/users';
import artworkRoutes from './routes/artwork';
import homeRoutes from './routes/home';
import playlistsRoutes from './routes/playlists';
import settingsRoutes from './routes/settings';
import genresRoutes from './routes/genres';
import systemRoutes from './routes/system';
import deviceRoutes from './routes/me/devices';
import websocketRoutes from './websocket';
import { env } from './utils/env';

export function build() {
  const fastify = Fastify({
    logger: true,
    bodyLimit: 10485760, // 10MB
  });

  fastify.register(cors, {
    origin: '*', // For development. In production, we'd lock this down.
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  fastify.get('/api/v1/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // Redirect root to app login
  fastify.get('/', async (request, reply) => {
    reply.redirect('/app/login');
  });

  fastify.register(scannerRoutes);
  fastify.register(tracksRoutes);
  fastify.register(albumsRoutes);
  fastify.register(artistsRoutes);
  fastify.register(streamRoutes);
  fastify.register(meRoutes);
  fastify.register(searchRoutes);
  fastify.register(authRoutes);
  fastify.register(usersRoutes);
  fastify.register(artworkRoutes);
  fastify.register(homeRoutes);
  fastify.register(playlistsRoutes);
  fastify.register(settingsRoutes);
  fastify.register(genresRoutes);
  fastify.register(systemRoutes);
  fastify.register(deviceRoutes);
  
  // Register WebSockets
  fastify.register(websocketRoutes);

  fastify.register(fastifyStatic, {
    root: path.join(process.cwd(), 'public', 'app'),
    prefix: '/app/',
  });
  
  // Catch-all for React Router on /app
  fastify.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/app')) {
      reply.sendFile('index.html');
    } else {
      reply.status(404).send({ error: 'Not Found' });
    }
  });

  return fastify;
}

export async function start() {
  const fastify = build();

  try {
    initDB(env.DATABASE_URL);
    fastify.log.info('Database initialized');

    const db = getDB();

    // Cleanup "ghost" devices that were left active when the server was killed
    await db.update(devices).set({ isActive: false }).execute().catch(console.error);

    // Ensure at least one admin user exists
    const adminCount = await db.execute(sql`SELECT count(*) as count FROM ${users} WHERE role = 'admin'`);
    if (adminCount.rows.length === 0 || Number((adminCount.rows[0] as any).count) === 0) {
      fastify.log.info('No admin users found. Creating default admin user (admin / admin).');
      const salt = crypto.randomBytes(16).toString('hex');
      const derivedKey = crypto.scryptSync('admin', salt, 64).toString('hex');
      await db.insert(users).values({
        id: nanoid(),
        username: 'admin',
        passwordHash: `${salt}:${derivedKey}`,
        role: 'admin',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Initialize directories from settings or fallback to env
    let directories: string[] = [];
    const settingsResult = await db.select().from(settings).where(eq(settings.key, 'music_directories')).limit(1);
    
    if (settingsResult.length > 0) {
      try {
        directories = typeof settingsResult[0]?.value === 'string' 
          ? JSON.parse(settingsResult[0]?.value as string) 
          : settingsResult[0]?.value as any;
      } catch (e) {
        directories = env.MUSIC_DIRECTORIES;
      }
    } else {
      directories = env.MUSIC_DIRECTORIES;
      await db.insert(settings).values({
        id: 'music_directories',
        key: 'music_directories',
        value: JSON.stringify(directories),
        updatedAt: new Date()
      });
    }

    // Start scanning local directories automatically
    const { scannerService } = await import('./services/scanner-service');
    await scannerService.updateDirectories(directories);
    const { artworkService } = await import('./services/artwork-service');
    await artworkService.init();
    await scannerService.startWatchMode();
    // Trigger a full scan to ensure existing files are picked up
    await scannerService.triggerFullScan();

    await fastify.listen({ port: env.PORT, host: env.HOST });
  } catch (err) {
    fastify.log.error(err);
    await closeDB();
    process.exit(1);
  }
}

// Automatically start if this is the main module
if (require.main === module) {
  start();
}
