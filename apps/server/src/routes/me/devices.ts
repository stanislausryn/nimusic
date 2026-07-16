import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, devices, playbackState } from '@nimusic/database';
import { eq, and } from 'drizzle-orm';
import { formatSuccess, formatError } from '../../utils/api';
import { authMiddleware } from '../../middleware/auth';
import { broadcastToUser } from '../../websocket';

export default async function deviceRoutes(fastify: FastifyInstance) {
  
  fastify.get('/api/v1/me/devices', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      const db = getDB();
      const userDevices = await db.select().from(devices).where(
        and(eq(devices.userId, user.id), eq(devices.isActive, true))
      );
      
      const state = await db.select().from(playbackState).where(eq(playbackState.userId, user.id)).limit(1);
      const activeDeviceId = state.length > 0 ? state[0]?.activeDeviceId : null;

      return reply.send(formatSuccess({
        devices: userDevices,
        activeDeviceId
      }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch devices', 500));
    }
  });

  fastify.post('/api/v1/me/devices', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      const { id, name, type } = request.body as any;
      
      if (!id || !name) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing id or name', 400));
      }

      const db = getDB();
      const existing = await db.select().from(devices).where(eq(devices.id, id)).limit(1);

      if (existing.length > 0) {
        await db.update(devices)
          .set({ name, type: type || 'web', isActive: true, lastSeenAt: new Date() })
          .where(eq(devices.id, id));
      } else {
        await db.insert(devices)
          .values({ id, userId: user.id, name, type: type || 'web', isActive: true });
      }

      return reply.send(formatSuccess({ success: true }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to register device', 500));
    }
  });

  fastify.post('/api/v1/me/devices/transfer', { preValidation: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = (request as any).user;
      const { deviceId, play } = request.body as any;
      
      if (!deviceId) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Missing deviceId', 400));
      }

      const db = getDB();
      
      // Update playback state
      const state = await db.select().from(playbackState).where(eq(playbackState.userId, user.id)).limit(1);
      if (state.length > 0) {
        await db.update(playbackState)
          .set({ activeDeviceId: deviceId, updatedAt: new Date() })
          .where(eq(playbackState.userId, user.id));
      } else {
        await db.insert(playbackState)
          .values({ userId: user.id, activeDeviceId: deviceId });
      }

      // Notify devices
      broadcastToUser(user.id, {
        type: 'COMMAND',
        command: 'SET_ACTIVE',
        args: { deviceId, play: !!play }
      });

      return reply.send(formatSuccess({ success: true }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to transfer playback', 500));
    }
  });
}
