import type { FastifyInstance, FastifyRequest } from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import * as jwt from 'jsonwebtoken';
import { env } from '../utils/env';
import { getDB, devices, playbackState } from '@nimusic/database';
import { eq, and } from 'drizzle-orm';
import type { JwtPayload } from '../middleware/auth';

interface ClientConnection {
  socket: any; // WebSocket
  deviceId: string;
  userId: string;
}

// Global state of connected clients
export const connectedClients = new Map<string, Set<ClientConnection>>();

export function broadcastToUser(userId: string, message: any, excludeDeviceId?: string) {
  const userClients = connectedClients.get(userId);
  if (!userClients) return;
  
  const payload = JSON.stringify(message);
  for (const client of userClients) {
    if (client.deviceId !== excludeDeviceId && client.socket.readyState === 1 /* OPEN */) {
      client.socket.send(payload);
    }
  }
}

export default async function websocketRoutes(fastify: FastifyInstance) {
  fastify.register(fastifyWebsocket);

  fastify.register(async function (fastify) {
    fastify.get('/api/v1/ws', { websocket: true }, (connection, req: FastifyRequest) => {
      const socket = connection.socket;
      
      let authenticated = false;
      let currentUser: JwtPayload | null = null;
      let currentDeviceId: string = '';
      let clientRef: ClientConnection | null = null;

      // Authenticate via token in query params or first message
      const token = (req.query as any).token;
      const deviceId = (req.query as any).deviceId;

      if (token && deviceId) {
        try {
          currentUser = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
          currentDeviceId = deviceId;
          authenticated = true;
          
          clientRef = { socket, deviceId: currentDeviceId, userId: currentUser.id };
          if (!connectedClients.has(currentUser.id)) {
            connectedClients.set(currentUser.id, new Set());
          }
          connectedClients.get(currentUser.id)!.add(clientRef);
          
          // Mark device as active in DB
          getDB().update(devices)
            .set({ isActive: true, lastSeenAt: new Date() })
            .where(eq(devices.id, currentDeviceId))
            .execute().catch(console.error);
            
        } catch (err) {
          socket.send(JSON.stringify({ type: 'ERROR', payload: 'Invalid token' }));
          socket.close(1008, 'Invalid token');
          return;
        }
      } else {
        socket.close(1008, 'Missing token or deviceId');
        return;
      }

      socket.on('message', async (message: Buffer) => {
        if (!authenticated || !currentUser || !currentDeviceId) return;

        try {
          const data = JSON.parse(message.toString());
          
          switch (data.type) {
            case 'SYNC_STATE': {
              // The active device is sending its current playback state
              // Broadcast to other devices
              broadcastToUser(currentUser.id, {
                type: 'STATE_UPDATE',
                payload: data.payload,
                deviceId: currentDeviceId
              }, currentDeviceId);

              // Update DB
              const db = getDB();
              const existing = await db.select().from(playbackState).where(eq(playbackState.userId, currentUser.id)).limit(1);
              if (existing.length > 0) {
                await db.update(playbackState).set({
                  trackId: data.payload.currentTrack?.id || null,
                  positionMs: Math.round(data.payload.positionMs || 0),
                  queue: data.payload.queue !== undefined ? data.payload.queue : (existing[0]?.queue || []),
                  contextUri: data.payload.contextUri || null,
                  updatedAt: new Date(),
                  activeDeviceId: currentDeviceId
                }).where(eq(playbackState.userId, currentUser.id));
              } else {
                await db.insert(playbackState).values({
                  userId: currentUser.id,
                  trackId: data.payload.currentTrack?.id || null,
                  positionMs: Math.round(data.payload.positionMs || 0),
                  queue: data.payload.queue || [],
                  contextUri: data.payload.contextUri || null,
                  activeDeviceId: currentDeviceId
                });
              }
              break;
            }
            case 'COMMAND': {
              // A remote device is sending a command (PLAY, PAUSE, NEXT, PREV, SEEK, SET_ACTIVE)
              // Forward it to ALL devices or specific active device
              broadcastToUser(currentUser.id, {
                type: 'COMMAND',
                command: data.command, // 'PLAY', 'PAUSE', etc.
                args: data.args,
                fromDeviceId: currentDeviceId
              }); // We don't exclude sender for SET_ACTIVE because they need to know
              break;
            }
            case 'PING': {
              socket.send(JSON.stringify({ type: 'PONG' }));
              break;
            }
          }
        } catch (err) {
          console.error('WS Error:', err);
        }
      });

      socket.on('close', () => {
        if (currentUser && clientRef) {
          const userClients = connectedClients.get(currentUser.id);
          if (userClients) {
            userClients.delete(clientRef);
            if (userClients.size === 0) {
              connectedClients.delete(currentUser.id);
            }
          }
        }
        if (currentDeviceId) {
          // Grace period: only mark inactive if the device doesn't reconnect within 15s
          // This prevents "ghost" flickering during server restarts or brief network drops
          const disconnectedDeviceId = currentDeviceId;
          const disconnectedUserId = currentUser?.id;
          setTimeout(async () => {
            // Check if the device has reconnected (another WS with same deviceId exists)
            if (disconnectedUserId) {
              const userClients = connectedClients.get(disconnectedUserId);
              if (userClients) {
                for (const client of userClients) {
                  if (client.deviceId === disconnectedDeviceId) {
                    // Device reconnected, don't mark inactive
                    return;
                  }
                }
              }
            }
            // Device did not reconnect — mark inactive
            const db = getDB();
            db.update(devices)
              .set({ isActive: false, lastSeenAt: new Date() })
              .where(eq(devices.id, disconnectedDeviceId))
              .execute().catch(console.error);
              
            // If this was the active device, clear it from playback state
            if (disconnectedUserId) {
              db.update(playbackState)
                .set({ activeDeviceId: null })
                .where(and(eq(playbackState.userId, disconnectedUserId), eq(playbackState.activeDeviceId, disconnectedDeviceId)))
                .execute().catch(console.error);
                
              // Broadcast state update to remaining devices so they know there is no active device
              broadcastToUser(disconnectedUserId, {
                type: 'STATE_UPDATE',
                payload: { status: 'paused' },
                deviceId: ''
              });
            }
          }, 15000);
        }
      });
    });
  });
}
