import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;

if (!DB_HOST || !DB_NAME || !DB_USER || !DB_PASSWORD) {
  throw new Error('DB_HOST, DB_NAME, DB_USER, and DB_PASSWORD environment variables are required');
}

export default defineConfig({
  schema: './server/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['dll'],
  dbCredentials: {
    host: DB_HOST,
    port: Number(DB_PORT) || 5432,
    database: DB_NAME,
    user: DB_USER,
    password: DB_PASSWORD,
    ssl: DB_HOST.includes('supabase.com') ? { rejectUnauthorized: false } : undefined,
  },
});
