export interface PaginatedMeta {
  total: number;
  limit: number;
  cursor: string | null;
  hasMore: boolean;
  timestamp?: string;
}

export function formatSuccess(data: unknown, meta?: Record<string, unknown>) {
  return {
    data,
    meta: {
      ...meta,
      timestamp: new Date().toISOString(),
    },
  };
}

export function formatPaginated(data: unknown[], meta: PaginatedMeta) {
  return {
    data,
    meta: {
      ...meta,
      timestamp: new Date().toISOString(),
    },
  };
}

export function formatError(code: string, message: string, status = 400, details?: unknown) {
  return {
    error: {
      code,
      message,
      status,
      details,
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Encodes an object or string into a base64 cursor.
 */
export function encodeCursor(value: unknown): string {
  const json = JSON.stringify(value);
  return Buffer.from(json).toString('base64');
}

/**
 * Decodes a base64 cursor back into an object/string.
 * Returns null if parsing fails.
 */
export function decodeCursor(cursor: string): Record<string, unknown> | null {
  try {
    const json = Buffer.from(cursor, 'base64').toString('utf-8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}
