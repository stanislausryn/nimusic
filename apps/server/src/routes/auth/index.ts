import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, users } from '@nimusic/database';
import { eq } from 'drizzle-orm';
import { formatSuccess, formatError } from '../../utils/api';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import { env } from '../../utils/env';

// Utility to verify passwords
function verifyPassword(password: string, hash: string): boolean {
  const [salt, key] = hash.split(':');
  if (!salt || !key) return false;
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return key === derivedKey;
}

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post('/api/v1/auth/login', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { username, password } = request.body as any;
      if (!username || !password) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Username and password are required', 400));
      }

      const db = getDB();
      const result = await db.select().from(users).where(eq(users.username, username)).limit(1);

      if (result.length === 0) {
        return reply.status(401).send(formatError('UNAUTHORIZED', 'Invalid username or password', 401));
      }

      const user = result[0]!;
      if (!verifyPassword(password, user.passwordHash)) {
        return reply.status(401).send(formatError('UNAUTHORIZED', 'Invalid username or password', 401));
      }

      const payload = { id: user.id, username: user.username, role: user.role };
      const accessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '15m' });
      const refreshToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '7d' });

      return reply.send(formatSuccess({
        user: { id: user.id, username: user.username, displayName: user.displayName, role: user.role },
        tokens: { accessToken, refreshToken }
      }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Authentication failed', 500));
    }
  });

  fastify.post('/api/v1/auth/refresh', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { refreshToken } = request.body as any;
      if (!refreshToken) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Refresh token is required', 400));
      }

      const decoded = jwt.verify(refreshToken, env.JWT_SECRET) as any;
      const payload = { id: decoded.id, username: decoded.username, role: decoded.role };
      
      const newAccessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '15m' });
      const newRefreshToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '7d' });

      return reply.send(formatSuccess({
        tokens: { accessToken: newAccessToken, refreshToken: newRefreshToken }
      }));
    } catch (err) {
      return reply.status(401).send(formatError('UNAUTHORIZED', 'Invalid refresh token', 401));
    }
  });

  fastify.post('/api/v1/auth/logout', async (_request: FastifyRequest, reply: FastifyReply) => {
    // In a stateless JWT setup, logout on the server just means the client deletes the token.
    // We could implement a token blacklist here in the future.
    return reply.send(formatSuccess({ message: 'Logged out successfully' }));
  });
}
