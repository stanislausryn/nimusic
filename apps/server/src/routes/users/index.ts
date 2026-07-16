import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDB, users } from '@nimusic/database';
import { eq } from 'drizzle-orm';
import { formatSuccess, formatError } from '../../utils/api';
import { authMiddleware, adminMiddleware } from '../../middleware/auth';
import { nanoid } from 'nanoid';
import * as crypto from 'crypto';

// Reusing from auth routes, in a real app this goes to a utils/crypto.ts
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

export default async function usersRoutes(fastify: FastifyInstance) {
  fastify.get('/api/v1/users/me', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userPayload = (request as any).user;
      const db = getDB();
      const result = await db.select().from(users).where(eq(users.id, userPayload.id)).limit(1);

      if (result.length === 0) {
        return reply.status(404).send(formatError('NOT_FOUND', 'User not found', 404));
      }

      const user = result[0]!;
      return reply.send(formatSuccess({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        createdAt: user.createdAt
      }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch user', 500));
    }
  });

  fastify.put('/api/v1/users/me/password', { preHandler: [authMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userPayload = (request as any).user;
      const { password } = request.body as any;

      if (!password) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Password is required', 400));
      }

      const db = getDB();
      const newHash = hashPassword(password);
      
      await db.update(users)
        .set({ passwordHash: newHash, updatedAt: new Date() })
        .where(eq(users.id, userPayload.id));

      return reply.send(formatSuccess({ success: true }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to update password', 500));
    }
  });

  fastify.get('/api/v1/users', { preHandler: [adminMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const db = getDB();
      const allUsers = await db.select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        role: users.role,
        createdAt: users.createdAt
      }).from(users);

      return reply.send(formatSuccess(allUsers));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch users', 500));
    }
  });

  // Admin route to create user
  fastify.post('/api/v1/users', { preHandler: [adminMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { username, password, displayName, role } = request.body as any;
      
      if (!username || !password) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Username and password are required', 400));
      }

      const db = getDB();
      
      const existing = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
      if (existing.length > 0) {
        return reply.status(409).send(formatError('CONFLICT', 'Username already exists', 409));
      }

      const newUser = {
        id: nanoid(),
        username,
        displayName: displayName || null,
        passwordHash: hashPassword(password),
        role: role === 'admin' ? 'admin' : 'user',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await db.insert(users).values(newUser);

      return reply.send(formatSuccess({
        id: newUser.id,
        username: newUser.username,
        displayName: newUser.displayName,
        role: newUser.role
      }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to create user', 500));
    }
  });

  fastify.delete('/api/v1/users/:id', { preHandler: [adminMiddleware] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { id } = request.params as any;
      const db = getDB();
      
      const adminUsers = await db.select().from(users).where(eq(users.role, 'admin'));
      
      const userToDelete = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (userToDelete.length === 0) {
        return reply.status(404).send(formatError('NOT_FOUND', 'User not found', 404));
      }

      if (userToDelete[0]?.role === 'admin' && adminUsers.length <= 1) {
        return reply.status(400).send(formatError('BAD_REQUEST', 'Cannot delete the last admin', 400));
      }

      await db.delete(users).where(eq(users.id, id));
      return reply.send(formatSuccess({ success: true }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to delete user', 500));
    }
  });
}
