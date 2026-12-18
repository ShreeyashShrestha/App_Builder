import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@/db/schema';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required to connect to CloudHike Postgres');

const globalForDatabase = globalThis as typeof globalThis & { appBuilderPostgres?: ReturnType<typeof postgres> };
const client = globalForDatabase.appBuilderPostgres ?? postgres(databaseUrl, { prepare: false, max: 5 });
if (process.env.NODE_ENV !== 'production') globalForDatabase.appBuilderPostgres = client;

export const db = drizzle({ client, schema });
export * from '@/db/schema';
