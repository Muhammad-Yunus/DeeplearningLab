import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';

const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;

if (!DB_HOST || !DB_NAME || !DB_USER || !DB_PASSWORD) {
  throw new Error('DB_HOST, DB_NAME, DB_USER, and DB_PASSWORD environment variables are required');
}

const pool = new pg.Pool({
  host: DB_HOST,
  port: Number(DB_PORT) || 5432,
  database: DB_NAME,
  user: DB_USER,
  password: DB_PASSWORD,
  ssl: DB_HOST.includes('supabase.com') ? { rejectUnauthorized: false } : undefined,
  max: 5,
  idleTimeoutMillis: 15000,
  connectionTimeoutMillis: 10000,
  allowExitOnIdle: true,
});

pool.on('error', (err) => {
  console.error('PostgreSQL pool background error:', err?.message || err);
});

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureDatabaseSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const client = await pool.connect();
      try {
        await client.query(`
          CREATE SCHEMA IF NOT EXISTS dll;

          CREATE TABLE IF NOT EXISTS dll.users (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            username text NOT NULL UNIQUE,
            email text NOT NULL UNIQUE,
            password_hash text NOT NULL,
            role text NOT NULL DEFAULT 'engineer',
            created_at timestamp NOT NULL DEFAULT now()
          );

          CREATE TABLE IF NOT EXISTS dll.api_keys (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id uuid NOT NULL REFERENCES dll.users(id) ON DELETE CASCADE,
            name text NOT NULL,
            key_prefix text NOT NULL,
            key_hash text NOT NULL UNIQUE,
            scopes jsonb NOT NULL DEFAULT '["ingest:write","ingest:read","inference:call"]'::jsonb,
            last_used_at timestamp,
            revoked boolean NOT NULL DEFAULT false,
            created_at timestamp NOT NULL DEFAULT now()
          );

          CREATE TABLE IF NOT EXISTS dll.datasets (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id uuid NOT NULL REFERENCES dll.users(id) ON DELETE CASCADE,
            name text NOT NULL,
            task_type text NOT NULL DEFAULT 'classification',
            description text NOT NULL DEFAULT '',
            classes jsonb NOT NULL DEFAULT '[]'::jsonb,
            image_width integer NOT NULL DEFAULT 28,
            image_height integer NOT NULL DEFAULT 28,
            channels integer NOT NULL DEFAULT 1,
            preprocessing_config jsonb NOT NULL,
            created_at timestamp NOT NULL DEFAULT now()
          );

          CREATE TABLE IF NOT EXISTS dll.dataset_records (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            dataset_id uuid NOT NULL REFERENCES dll.datasets(id) ON DELETE CASCADE,
            external_id text,
            filename text NOT NULL,
            image_data text NOT NULL,
            width integer NOT NULL DEFAULT 28,
            height integer NOT NULL DEFAULT 28,
            channels integer NOT NULL DEFAULT 1,
            label text NOT NULL,
            label_index integer NOT NULL DEFAULT 0,
            annotations jsonb NOT NULL DEFAULT '[]'::jsonb,
            split text NOT NULL DEFAULT 'train',
            storage_key text,
            metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
            created_at timestamp NOT NULL DEFAULT now()
          );

          ALTER TABLE dll.dataset_records ADD COLUMN IF NOT EXISTS storage_key text;

          CREATE TABLE IF NOT EXISTS dll.projects (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id uuid NOT NULL REFERENCES dll.users(id) ON DELETE CASCADE,
            name text NOT NULL,
            description text NOT NULL DEFAULT '',
            task_type text NOT NULL DEFAULT 'classification',
            dataset_id uuid REFERENCES dll.datasets(id) ON DELETE SET NULL,
            is_sample boolean NOT NULL DEFAULT false,
            graph_json jsonb NOT NULL,
            hyperparams jsonb NOT NULL,
            created_at timestamp NOT NULL DEFAULT now(),
            updated_at timestamp NOT NULL DEFAULT now()
          );

          CREATE TABLE IF NOT EXISTS dll.training_runs (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            project_id uuid NOT NULL REFERENCES dll.projects(id) ON DELETE CASCADE,
            user_id uuid NOT NULL REFERENCES dll.users(id) ON DELETE CASCADE,
            run_name text NOT NULL,
            strategy text NOT NULL DEFAULT 'standard',
            status text NOT NULL DEFAULT 'queued',
            current_epoch integer NOT NULL DEFAULT 0,
            total_epochs integer NOT NULL DEFAULT 10,
            best_epoch integer NOT NULL DEFAULT 0,
            best_val_accuracy real NOT NULL DEFAULT 0,
            best_val_loss real NOT NULL DEFAULT 999,
            elapsed_seconds real NOT NULL DEFAULT 0,
            hyperparams_snapshot jsonb NOT NULL,
            metrics_history jsonb NOT NULL DEFAULT '[]'::jsonb,
            cv_report jsonb,
            weights_data jsonb,
            pt_storage_key text,
            onnx_storage_key text,
            report_storage_key text,
            created_at timestamp NOT NULL DEFAULT now(),
            completed_at timestamp
          );

          ALTER TABLE dll.training_runs ADD COLUMN IF NOT EXISTS pt_storage_key text;
          ALTER TABLE dll.training_runs ADD COLUMN IF NOT EXISTS onnx_storage_key text;
          ALTER TABLE dll.training_runs ADD COLUMN IF NOT EXISTS report_storage_key text;

          CREATE TABLE IF NOT EXISTS dll.deployments (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id uuid NOT NULL REFERENCES dll.users(id) ON DELETE CASCADE,
            project_id uuid NOT NULL REFERENCES dll.projects(id) ON DELETE CASCADE,
            training_run_id uuid NOT NULL REFERENCES dll.training_runs(id) ON DELETE CASCADE,
            service_name text NOT NULL UNIQUE,
            version integer NOT NULL DEFAULT 1,
            activated boolean NOT NULL DEFAULT true,
            target_type text NOT NULL DEFAULT 'this_instance',
            remote_host text,
            remote_port integer,
            endpoint_url text NOT NULL,
            last_deployed_at timestamp NOT NULL DEFAULT now(),
            created_at timestamp NOT NULL DEFAULT now()
          );

          CREATE TABLE IF NOT EXISTS dll.api_logs (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id uuid REFERENCES dll.users(id) ON DELETE SET NULL,
            deployment_id uuid REFERENCES dll.deployments(id) ON DELETE SET NULL,
            service_name text,
            log_type text NOT NULL DEFAULT 'inference',
            method text NOT NULL,
            path text NOT NULL,
            status_code integer NOT NULL,
            latency_ms real NOT NULL,
            request_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
            response_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
            created_at timestamp NOT NULL DEFAULT now()
          );
        `);
      } finally {
        client.release();
      }
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}

export function getSafeDbErrorMessage(err: any, fallback: string): string {
  const cause = err?.cause ?? err;
  const code = cause?.code;
  const rawMsg = String(cause?.message || err?.message || '');

  if (code === '23505') {
    return 'A record with those unique details already exists.';
  }
  if (code === '42P01' || rawMsg.includes('does not exist')) {
    return 'Database schema is initializing. Please try again.';
  }
  if (
    code === 'ECONNREFUSED' ||
    code === 'ETIMEDOUT' ||
    code === 'ENOTFOUND' ||
    rawMsg.includes('MaxClientsInSessionMode') ||
    rawMsg.includes('timeout')
  ) {
    return 'Database connection temporarily unavailable. Please try again.';
  }
  if (rawMsg.startsWith('Failed query:')) {
    return fallback;
  }
  return rawMsg || fallback;
}

export const db = drizzle(pool, { schema });
export { pool };

