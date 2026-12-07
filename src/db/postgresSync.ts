import { Pool } from 'pg';

const databaseUrl = process.env.DATABASE_URL?.trim();
const pool = databaseUrl ? new Pool({ connectionString: databaseUrl, max: 5 }) : null;

let initialized = false;

export async function initPostgresBackup(): Promise<void> {
  if (!pool || initialized) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pg_users_snapshot (
        id INTEGER PRIMARY KEY,
        emp_id TEXT UNIQUE NOT NULL,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS pg_files_snapshot (
        id TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS pg_audit_logs (
        id BIGSERIAL PRIMARY KEY,
        event_type VARCHAR(64) NOT NULL,
        client_ip INET,
        details JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_pg_audit_logs_created_at ON pg_audit_logs(created_at DESC);
    `);
    initialized = true;
    console.log('[POSTGRES] Connected to campus-shared-db and ensured snapshot & audit tables.');
  } catch (err: any) {
    console.warn('[POSTGRES] Init warning (falling back to SQLite):', err?.message || err);
  }
}

export function mirrorUsersToPostgres(users: any[]): void {
  if (!pool) return;
  void (async () => {
    try {
      await initPostgresBackup();
      for (const u of users) {
        await pool.query(
          `INSERT INTO pg_users_snapshot (id, emp_id, payload, updated_at)
           VALUES ($1, $2, $3::jsonb, NOW())
           ON CONFLICT (emp_id) DO UPDATE SET id = EXCLUDED.id, payload = EXCLUDED.payload, updated_at = NOW()`,
          [Number(u.id), String(u.emp_id), JSON.stringify(u)]
        );
      }
    } catch {
      // Non-fatal mirror
    }
  })();
}

export function mirrorFilesToPostgres(files: any[]): void {
  if (!pool) return;
  void (async () => {
    try {
      await initPostgresBackup();
      for (const f of files) {
        await pool.query(
          `INSERT INTO pg_files_snapshot (id, payload, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          [String(f.id), JSON.stringify(f)]
        );
      }
    } catch {
      // Non-fatal mirror
    }
  })();
}

export function mirrorAuditLogToPostgres(eventType: string, details: any, clientIp?: string): void {
  if (!pool) return;
  void (async () => {
    try {
      await initPostgresBackup();
      const ip = clientIp && clientIp !== 'unknown' ? clientIp.split(',')[0].trim() : null;
      await pool.query(
        `INSERT INTO pg_audit_logs (event_type, client_ip, details) VALUES ($1, $2::inet, $3::jsonb)`,
        [eventType.slice(0, 64), ip, JSON.stringify(details)]
      );
    } catch {
      // Non-fatal mirror
    }
  })();
}
