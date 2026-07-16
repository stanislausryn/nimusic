import type { FastifyRequest, FastifyReply } from 'fastify';
import * as jwt from 'jsonwebtoken';
import { env } from '../utils/env';
import { formatError } from '../utils/api';

export interface JwtPayload {
  id: string;
  username: string;
  role: string;
}

export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send(formatError('UNAUTHORIZED', 'Missing or invalid authorization header', 401));
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    // Attach user to request for downstream handlers
    (request as any).user = decoded;
  } catch (err) {
    return reply.status(401).send(formatError('UNAUTHORIZED', 'Invalid or expired token', 401));
  }
}

export async function adminMiddleware(request: FastifyRequest, reply: FastifyReply) {
  await authMiddleware(request, reply);
  if (reply.sent) return;

  const user = (request as any).user as JwtPayload;
  if (user.role !== 'admin') {
    return reply.status(403).send(formatError('FORBIDDEN', 'Requires administrator privileges', 403));
  }
}
