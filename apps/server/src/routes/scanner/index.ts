import type { FastifyInstance } from 'fastify';
import { scannerService } from '../../services/scanner-service';

export default async function scannerRoutes(fastify: FastifyInstance) {
  fastify.post('/api/v1/library/scan', async (_request, reply) => {
    try {
      // Non-blocking scan initiation
      scannerService.triggerFullScan().catch((err) => {
        fastify.log.error(err);
      });
      return reply.code(202).send({ message: 'Scan initiated' });
    } catch (error) {
      return reply.code(500).send({ error: 'Failed to initiate scan' });
    }
  });
}
