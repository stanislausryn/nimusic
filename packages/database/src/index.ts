import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

let dbPool: Pool | null = null;

/**
 * Initializes the database connection pool.
 */
export function initDB(connectionString: string) {
  if (!dbPool) {
    dbPool = new Pool({ connectionString });
  }
  return drizzle(dbPool, { schema });
}

/**
 * Gets the current initialized database client.
 * Throws if not initialized.
 */
export function getDB() {
  if (!dbPool) {
    throw new Error('Database not initialized. Call initDB first.');
  }
  return drizzle(dbPool, { schema });
}

/**
 * Closes the database pool.
 */
export async function closeDB() {
  if (dbPool) {
    await dbPool.end();
    dbPool = null;
  }
}

export * from './schema';
