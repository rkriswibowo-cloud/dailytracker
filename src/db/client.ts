import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

const DB_VERSION = 4;
const dbCache = new Map<string, Promise<SQLiteDatabase>>();

function sanitizeUid(uid: string): string {
  return uid.replace(/[^a-zA-Z0-9_-]/g, '_');
}

async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const current = row?.user_version ?? 0;
  if (current >= DB_VERSION) return;

  await db.withTransactionAsync(async () => {
    if (current < 1) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS users (
          user_id TEXT PRIMARY KEY,
          display_name TEXT,
          email TEXT NOT NULL,
          timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          type TEXT NOT NULL DEFAULT 'expense',
          icon TEXT NOT NULL,
          color TEXT NOT NULL,
          archived INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          version INTEGER NOT NULL DEFAULT 1,
          deleted_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS transactions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          type TEXT NOT NULL DEFAULT 'expense',
          amount INTEGER NOT NULL,
          category_id TEXT NOT NULL,
          wallet_id TEXT,
          note TEXT,
          occurred_at TEXT NOT NULL,
          local_date TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          version INTEGER NOT NULL DEFAULT 1,
          deleted_at TEXT,
          sync_state TEXT NOT NULL DEFAULT 'pending',
          last_sync_error TEXT,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
          FOREIGN KEY (category_id) REFERENCES categories(id)
        );

        CREATE TABLE IF NOT EXISTS outbox (
          operation_id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          entity TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          action TEXT NOT NULL,
          payload TEXT NOT NULL,
          base_version INTEGER NOT NULL DEFAULT 0,
          attempts INTEGER NOT NULL DEFAULT 0,
          next_retry_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_transactions_user_date
          ON transactions(user_id, local_date);
        CREATE INDEX IF NOT EXISTS idx_transactions_user_category
          ON transactions(user_id, category_id);
        CREATE INDEX IF NOT EXISTS idx_outbox_user_retry
          ON outbox(user_id, next_retry_at);
      `);
    }
    if (current < 2) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS budgets (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          period TEXT NOT NULL,
          period_start TEXT NOT NULL,
          amount INTEGER NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          version INTEGER NOT NULL DEFAULT 1,
          deleted_at TEXT,
          sync_state TEXT NOT NULL DEFAULT 'pending',
          last_sync_error TEXT,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );

        CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_unique_period
          ON budgets(user_id, period, period_start) WHERE deleted_at IS NULL;

        CREATE TABLE IF NOT EXISTS budget_alerts (
          alert_key TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          fired_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
      `);
    }
    if (current < 3) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS sync_cursor (
          user_id TEXT PRIMARY KEY,
          cursor INTEGER NOT NULL DEFAULT 0,
          last_success_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS sync_conflicts (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          entity TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          local_payload TEXT NOT NULL,
          remote_payload TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );
      `);
    }
    if (current < 4) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS savings_banks (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          color TEXT NOT NULL DEFAULT '#0F766E',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS savings_entries (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          bank_id TEXT NOT NULL,
          month_key TEXT NOT NULL,
          amount INTEGER NOT NULL,
          note TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
          FOREIGN KEY (bank_id) REFERENCES savings_banks(id)
        );

        CREATE INDEX IF NOT EXISTS idx_savings_entries_user_month
          ON savings_entries(user_id, month_key);
        CREATE INDEX IF NOT EXISTS idx_savings_entries_user_bank
          ON savings_entries(user_id, bank_id);
      `);
    }
    await db.execAsync(`PRAGMA user_version = ${DB_VERSION};`);
  });
}

export function getUserDatabase(userId: string): Promise<SQLiteDatabase> {
  const key = sanitizeUid(userId);
  let pending = dbCache.get(key);
  if (!pending) {
    pending = (async () => {
      const db = await openDatabaseAsync(`dailyspend_${key}.db`);
      await migrate(db);
      return db;
    })();
    dbCache.set(key, pending);
  }
  return pending;
}

export async function closeUserDatabase(userId: string): Promise<void> {
  const key = sanitizeUid(userId);
  const pending = dbCache.get(key);
  if (!pending) return;
  dbCache.delete(key);
  const db = await pending.catch(() => null);
  if (db) await db.closeAsync().catch(() => {});
}
