import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { env } from '@/lib/env';
import * as schema from './schema';

export type Schema = typeof schema;
/** Every server function that touches the DB takes a `Db`, so tests can inject PGlite. */
export type Db = PgDatabase<PgQueryResultHKT, Schema>;

const globalForDb = globalThis as unknown as { kymkPool?: Pool };

function createPool(): Pool {
  return new Pool({ connectionString: env.DATABASE_URL, max: 10, idleTimeoutMillis: 10_000 });
}

// Reuse one pool across hot reloads in development and across requests on a warm instance.
const pool = globalForDb.kymkPool ?? createPool();
if (env.NODE_ENV !== 'production') globalForDb.kymkPool = pool;

export const db: NodePgDatabase<Schema> = drizzle(pool, { schema });
