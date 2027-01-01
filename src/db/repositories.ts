import { randomUUID } from 'expo-crypto';
import type { TransactionRecord } from '../features/transactions/calculations';
import type { OutboxEntry, SyncConflict } from '../services/sync';
import { normalizeYMD } from '../utils/money';
import { getUserDatabase } from './client';

export type CategoryRecord = {
  id: string;
  user_id: string;
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
  archived: number;
  created_at: string;
  updated_at: string;
  version: number;
  deleted_at: string | null;
};

const defaultCategories: { id: string; name: string; icon: string; color: string }[] = [
  { id: 'default-makanan', name: 'Makanan', icon: 'utensils', color: '#F97316' },
  { id: 'default-transportasi', name: 'Transportasi', icon: 'car', color: '#0EA5E9' },
  { id: 'default-belanja', name: 'Belanja', icon: 'shopping-bag', color: '#EC4899' },
  { id: 'default-tagihan', name: 'Tagihan', icon: 'receipt', color: '#6366F1' },
  { id: 'default-kesehatan', name: 'Kesehatan', icon: 'heart-pulse', color: '#EF4444' },
  { id: 'default-hiburan', name: 'Hiburan', icon: 'gamepad-2', color: '#8B5CF6' },
  { id: 'default-pendidikan', name: 'Pendidikan', icon: 'book-open', color: '#14B8A6' },
  { id: 'default-lainnya', name: 'Lainnya', icon: 'tag', color: '#64748B' },
];

const defaultSavingsBanks: { id: string; name: string; color: string }[] = [
  { id: 'bank-btn', name: 'BTN', color: '#0284C7' },
  { id: 'bank-mandiri', name: 'Mandiri', color: '#F59E0B' },
  { id: 'bank-bri', name: 'BRI', color: '#1D4ED8' },
];

export async function ensureUserSeeded(userId: string, email: string, displayName?: string | null): Promise<void> {
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR IGNORE INTO users (user_id, display_name, email, timezone, created_at)
       VALUES (?, ?, ?, 'Asia/Jakarta', ?)`,
      [userId, displayName ?? null, email, now],
    );

    const countRow = await db.getFirstAsync<{ total: number }>(
      `SELECT COUNT(*) AS total FROM categories WHERE user_id = ? AND deleted_at IS NULL`,
      [userId],
    );
    if ((countRow?.total ?? 0) === 0) {
      for (const item of defaultCategories) {
        await db.runAsync(
          `INSERT OR IGNORE INTO categories (id, user_id, name, type, icon, color, archived, created_at, updated_at, version)
           VALUES (?, ?, ?, 'expense', ?, ?, 0, ?, ?, 1)`,
          [item.id, userId, item.name, item.icon, item.color, now, now],
        );
      }
    }

    const bankCountRow = await db.getFirstAsync<{ total: number }>(
      `SELECT COUNT(*) AS total FROM savings_banks WHERE user_id = ? AND deleted_at IS NULL`,
      [userId],
    );
    if ((bankCountRow?.total ?? 0) === 0) {
      for (const bank of defaultSavingsBanks) {
        await db.runAsync(
          `INSERT OR IGNORE INTO savings_banks (id, user_id, name, color, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [`${bank.id}-${userId}`, userId, bank.name, bank.color, now, now],
        );
      }
    }
  });
}

export async function listCategories(userId: string): Promise<CategoryRecord[]> {
  const db = await getUserDatabase(userId);
  return db.getAllAsync<CategoryRecord>(
    `SELECT * FROM categories WHERE user_id = ? AND deleted_at IS NULL ORDER BY archived ASC, name ASC`,
    [userId],
  );
}

export async function createCategory(
  userId: string,
  input: { name: string; icon?: string; color?: string },
): Promise<CategoryRecord> {
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  const id = randomUUID();
  const name = input.name.trim();
  const icon = input.icon ?? 'tag';
  const color = input.color ?? '#064E3B';
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO categories (id, user_id, name, type, icon, color, archived, created_at, updated_at, version)
       VALUES (?, ?, ?, 'expense', ?, ?, 0, ?, ?, 1)`,
      [id, userId, name, icon, color, now, now],
    );
    await db.runAsync(
      `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
       VALUES (?, ?, 'categories', ?, 'upsert', ?, 0)`,
      [randomUUID(), userId, id, JSON.stringify({ id, name, type: 'expense', icon, color, archived: 0 })],
    );
  });
  const created = await db.getFirstAsync<CategoryRecord>(`SELECT * FROM categories WHERE id = ? AND user_id = ?`, [id, userId]);
  if (!created) throw new Error('Kategori gagal disimpan.');
  return created;
}

export async function softDeleteCategory(userId: string, id: string): Promise<void> {
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<CategoryRecord>(
      `SELECT * FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
      [id, userId],
    );
    if (!existing) return;

    const countRow = await db.getFirstAsync<{ total: number }>(
      `SELECT COUNT(*) AS total FROM categories WHERE user_id = ? AND deleted_at IS NULL AND archived = 0`,
      [userId],
    );
    if ((countRow?.total ?? 0) <= 1 && existing.archived === 0) {
      throw new Error('Minimal harus ada satu kategori aktif.');
    }

    const nextVersion = existing.version + 1;
    await db.runAsync(
      `UPDATE categories
       SET deleted_at = ?, updated_at = ?, version = ?
       WHERE id = ? AND user_id = ?`,
      [now, now, nextVersion, id, userId],
    );
    await db.runAsync(
      `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
       VALUES (?, ?, 'categories', ?, 'delete', ?, ?)`,
      [randomUUID(), userId, id, JSON.stringify({ id, deleted_at: now }), existing.version],
    );
  });
}

export async function listTransactions(userId: string): Promise<TransactionRecord[]> {
  const db = await getUserDatabase(userId);
  const rows = await db.getAllAsync<TransactionRecord>(
    `SELECT * FROM transactions
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY local_date DESC, occurred_at DESC, created_at DESC`,
    [userId],
  );
  return rows.map((row) => ({ ...row, local_date: normalizeYMD(row.local_date) }));
}

export async function createExpense(
  userId: string,
  input: { amount: number; categoryId: string; localDate: string; note?: string | null },
): Promise<TransactionRecord> {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('Nominal harus berupa bilangan bulat positif.');
  }
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  const id = randomUUID();
  const note = input.note?.trim() || null;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO transactions
       (id, user_id, type, amount, category_id, wallet_id, note, occurred_at, local_date, created_at, updated_at, version, sync_state)
       VALUES (?, ?, 'expense', ?, ?, NULL, ?, ?, ?, ?, ?, 1, 'pending')`,
      [id, userId, input.amount, input.categoryId, note, now, input.localDate, now, now],
    );
    await db.runAsync(
      `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
       VALUES (?, ?, 'transactions', ?, 'upsert', ?, 0)`,
      [
        randomUUID(),
        userId,
        id,
        JSON.stringify({
          id,
          type: 'expense',
          amount: input.amount,
          category_id: input.categoryId,
          note,
          occurred_at: now,
          local_date: input.localDate,
        }),
      ],
    );
  });

  const saved = await db.getFirstAsync<TransactionRecord>(`SELECT * FROM transactions WHERE id = ? AND user_id = ?`, [id, userId]);
  if (!saved) throw new Error('Transaksi gagal disimpan.');
  return saved;
}

export async function updateExpense(
  userId: string,
  id: string,
  input: { amount: number; categoryId: string; localDate: string; note?: string | null },
): Promise<TransactionRecord> {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('Nominal harus berupa bilangan bulat positif.');
  }
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  const note = input.note?.trim() || null;

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<TransactionRecord>(
      `SELECT * FROM transactions WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
      [id, userId],
    );
    if (!existing) throw new Error('Transaksi tidak ditemukan.');

    const nextVersion = existing.version + 1;
    await db.runAsync(
      `UPDATE transactions
       SET amount = ?, category_id = ?, note = ?, local_date = ?, updated_at = ?, version = ?, sync_state = 'pending'
       WHERE id = ? AND user_id = ?`,
      [input.amount, input.categoryId, note, input.localDate, now, nextVersion, id, userId],
    );
    await db.runAsync(
      `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
       VALUES (?, ?, 'transactions', ?, 'upsert', ?, ?)`,
      [
        randomUUID(),
        userId,
        id,
        JSON.stringify({
          id,
          type: 'expense',
          amount: input.amount,
          category_id: input.categoryId,
          note,
          occurred_at: existing.occurred_at,
          local_date: input.localDate,
        }),
        existing.version,
      ],
    );
  });

  const updated = await db.getFirstAsync<TransactionRecord>(`SELECT * FROM transactions WHERE id = ? AND user_id = ?`, [id, userId]);
  if (!updated) throw new Error('Transaksi tidak ditemukan.');
  return updated;
}

export async function softDeleteExpense(userId: string, id: string): Promise<void> {
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<TransactionRecord>(
      `SELECT * FROM transactions WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
      [id, userId],
    );
    if (!existing) return;

    const nextVersion = existing.version + 1;
    await db.runAsync(
      `UPDATE transactions
       SET deleted_at = ?, updated_at = ?, version = ?, sync_state = 'pending'
       WHERE id = ? AND user_id = ?`,
      [now, now, nextVersion, id, userId],
    );
    await db.runAsync(
      `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
       VALUES (?, ?, 'transactions', ?, 'delete', ?, ?)`,
      [randomUUID(), userId, id, JSON.stringify({ id, deleted_at: now }), existing.version],
    );
  });
}

export type BudgetPeriod = 'daily_default' | 'daily' | 'weekly' | 'monthly';

export type BudgetRecord = {
  id: string;
  user_id: string;
  period: BudgetPeriod;
  period_start: string;
  amount: number;
  created_at: string;
  updated_at: string;
  version: number;
  deleted_at: string | null;
  sync_state: 'pending' | 'synced' | 'error';
  last_sync_error: string | null;
};

export async function listBudgets(userId: string): Promise<BudgetRecord[]> {
  const db = await getUserDatabase(userId);
  return db.getAllAsync<BudgetRecord>(
    `SELECT * FROM budgets WHERE user_id = ? AND deleted_at IS NULL ORDER BY period ASC, period_start DESC`,
    [userId],
  );
}

export async function upsertBudget(
  userId: string,
  input: { period: BudgetPeriod; periodStart: string; amount: number },
): Promise<BudgetRecord> {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('Batas pengeluaran harus berupa bilangan bulat positif.');
  }
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  let targetId = '';

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<BudgetRecord>(
      `SELECT * FROM budgets WHERE user_id = ? AND period = ? AND period_start = ? AND deleted_at IS NULL`,
      [userId, input.period, input.periodStart],
    );

    if (existing) {
      targetId = existing.id;
      const nextVersion = existing.version + 1;
      await db.runAsync(
        `UPDATE budgets
         SET amount = ?, updated_at = ?, version = ?, sync_state = 'pending'
         WHERE id = ? AND user_id = ?`,
        [input.amount, now, nextVersion, targetId, userId],
      );
      await db.runAsync(
        `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
         VALUES (?, ?, 'budgets', ?, 'upsert', ?, ?)`,
        [
          randomUUID(),
          userId,
          targetId,
          JSON.stringify({ id: targetId, period: input.period, period_start: input.periodStart, amount: input.amount }),
          existing.version,
        ],
      );
    } else {
      targetId = randomUUID();
      await db.runAsync(
        `INSERT INTO budgets
         (id, user_id, period, period_start, amount, created_at, updated_at, version, sync_state)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'pending')`,
        [targetId, userId, input.period, input.periodStart, input.amount, now, now],
      );
      await db.runAsync(
        `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
         VALUES (?, ?, 'budgets', ?, 'upsert', ?, 0)`,
        [
          randomUUID(),
          userId,
          targetId,
          JSON.stringify({ id: targetId, period: input.period, period_start: input.periodStart, amount: input.amount }),
        ],
      );
    }
  });

  const saved = await db.getFirstAsync<BudgetRecord>(`SELECT * FROM budgets WHERE id = ? AND user_id = ?`, [targetId, userId]);
  if (!saved) throw new Error('Batas pengeluaran gagal disimpan.');
  return saved;
}

export async function softDeleteBudget(userId: string, id: string): Promise<void> {
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<BudgetRecord>(
      `SELECT * FROM budgets WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
      [id, userId],
    );
    if (!existing) return;

    const nextVersion = existing.version + 1;
    await db.runAsync(
      `UPDATE budgets
       SET deleted_at = ?, updated_at = ?, version = ?, sync_state = 'pending'
       WHERE id = ? AND user_id = ?`,
      [now, now, nextVersion, id, userId],
    );
    await db.runAsync(
      `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
       VALUES (?, ?, 'budgets', ?, 'delete', ?, ?)`,
      [randomUUID(), userId, id, JSON.stringify({ id, deleted_at: now }), existing.version],
    );
  });
}

export async function listAlertKeys(userId: string): Promise<string[]> {
  const db = await getUserDatabase(userId);
  const rows = await db.getAllAsync<{ alert_key: string }>(
    `SELECT alert_key FROM budget_alerts WHERE user_id = ?`,
    [userId],
  );
  return rows.map((r) => r.alert_key);
}

export async function markAlertFired(userId: string, alertKey: string): Promise<void> {
  const db = await getUserDatabase(userId);
  await db.runAsync(
    `INSERT OR IGNORE INTO budget_alerts (alert_key, user_id, fired_at) VALUES (?, ?, ?)`,
    [alertKey, userId, new Date().toISOString()],
  );
}

export async function listPendingOutbox(userId: string, nowIso = new Date().toISOString()): Promise<OutboxEntry[]> {
  const db = await getUserDatabase(userId);
  return db.getAllAsync<OutboxEntry>(
    `SELECT * FROM outbox WHERE user_id = ? AND (next_retry_at IS NULL OR next_retry_at <= ?) ORDER BY rowid ASC LIMIT 5`,
    [userId, nowIso],
  );
}

export async function countPendingOutbox(userId: string): Promise<number> {
  const db = await getUserDatabase(userId);
  const row = await db.getFirstAsync<{ total: number }>(`SELECT COUNT(*) AS total FROM outbox WHERE user_id = ?`, [userId]);
  return row?.total ?? 0;
}

export async function getSyncStatus(userId: string): Promise<{ cursor: number; lastSuccessAt: string | null }> {
  const db = await getUserDatabase(userId);
  const row = await db.getFirstAsync<{ cursor: number; last_success_at: string | null }>(
    `SELECT cursor, last_success_at FROM sync_cursor WHERE user_id = ?`,
    [userId],
  );
  return { cursor: row?.cursor ?? 0, lastSuccessAt: row?.last_success_at ?? null };
}

export async function saveSyncCursor(userId: string, cursor: number, lastSuccessAt: string): Promise<void> {
  const db = await getUserDatabase(userId);
  await db.runAsync(
    `INSERT INTO sync_cursor (user_id, cursor, last_success_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET cursor = excluded.cursor, last_success_at = excluded.last_success_at`,
    [userId, cursor, lastSuccessAt],
  );
}

export async function acknowledgeOutbox(userId: string, operationId: string, entity: string, entityId: string, version?: number): Promise<void> {
  const db = await getUserDatabase(userId);
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM outbox WHERE operation_id = ? AND user_id = ?`, [operationId, userId]);
    if (entity === 'transactions' || entity === 'budgets') {
      await db.runAsync(
        `UPDATE ${entity} SET sync_state = 'synced', last_sync_error = NULL, version = COALESCE(?, version) WHERE id = ? AND user_id = ?`,
        [version ?? null, entityId, userId],
      );
    }
  });
}

export async function markOutboxRetry(userId: string, operationId: string, nextRetryAt: string): Promise<void> {
  const db = await getUserDatabase(userId);
  await db.runAsync(
    `UPDATE outbox SET attempts = attempts + 1, next_retry_at = ? WHERE operation_id = ? AND user_id = ?`,
    [nextRetryAt, operationId, userId],
  );
}

export async function recordConflict(
  userId: string,
  operation: OutboxEntry,
  remoteRecord: Record<string, unknown>,
): Promise<void> {
  const db = await getUserDatabase(userId);
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM outbox WHERE operation_id = ? AND user_id = ?`, [operation.operation_id, userId]);
    await db.runAsync(
      `INSERT INTO sync_conflicts (id, user_id, entity, entity_id, local_payload, remote_payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [randomUUID(), userId, operation.entity, operation.entity_id, operation.payload, JSON.stringify(remoteRecord), new Date().toISOString()],
    );
  });
}

export async function listConflicts(userId: string): Promise<SyncConflict[]> {
  const db = await getUserDatabase(userId);
  return db.getAllAsync<SyncConflict>(`SELECT * FROM sync_conflicts WHERE user_id = ? ORDER BY created_at DESC`, [userId]);
}

export async function updateLocalProfile(userId: string, displayName: string): Promise<void> {
  const db = await getUserDatabase(userId);
  await db.runAsync(`UPDATE users SET display_name = ? WHERE user_id = ?`, [displayName.trim(), userId]);
}

export async function applyPulledChanges(
  userId: string,
  changes: { entity: string; record: Record<string, unknown> }[],
  cursor: number,
  updateCursor = true,
): Promise<void> {
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  const ordered = [...changes].sort((a, b) => {
    const rank = (e: string) => (e === 'categories' ? 0 : e === 'budgets' ? 1 : 2);
    return rank(a.entity) - rank(b.entity);
  });

  await db.withTransactionAsync(async () => {
    for (const change of ordered) {
      const r = change.record;
      const id = String(r.id || '');
      if (!id) continue;
      if (change.entity === 'categories') {
        await db.runAsync(
          `INSERT INTO categories (id, user_id, name, type, icon, color, archived, created_at, updated_at, version, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name, icon = excluded.icon, color = excluded.color,
             archived = excluded.archived, updated_at = excluded.updated_at,
             version = excluded.version, deleted_at = excluded.deleted_at`,
          [
            id, userId, String(r.name || ''), String(r.type || 'expense'), String(r.icon || 'tag'),
            String(r.color || '#64748B'), Number(r.archived || 0), String(r.created_at || now),
            String(r.updated_at || now), Number(r.version || 1), r.deleted_at ? String(r.deleted_at) : null,
          ],
        );
      } else if (change.entity === 'transactions') {
        const catId = String(r.category_id || 'default-lainnya');
        await db.runAsync(
          `INSERT OR IGNORE INTO categories (id, user_id, name, type, icon, color, archived, created_at, updated_at, version)
           VALUES (?, ?, 'Lainnya', 'expense', 'tag', '#64748B', 0, ?, ?, 1)`,
          [catId, userId, now, now],
        );
        const localDate = normalizeYMD(r.local_date, now.slice(0, 10));
        await db.runAsync(
          `INSERT INTO transactions
           (id, user_id, type, amount, category_id, wallet_id, note, occurred_at, local_date, created_at, updated_at, version, deleted_at, sync_state)
           VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, 'synced')
           ON CONFLICT(id) DO UPDATE SET
             amount = excluded.amount, category_id = excluded.category_id, note = excluded.note,
             local_date = excluded.local_date, updated_at = excluded.updated_at,
             version = excluded.version, deleted_at = excluded.deleted_at, sync_state = 'synced'`,
          [
            id, userId, String(r.type || 'expense'), Number(r.amount || 0), catId,
            r.note ? String(r.note) : null, String(r.occurred_at || now), localDate,
            String(r.created_at || now), String(r.updated_at || now), Number(r.version || 1),
            r.deleted_at ? String(r.deleted_at) : null,
          ],
        );
      } else if (change.entity === 'budgets') {
        const periodStart = normalizeYMD(r.period_start, now.slice(0, 10));
        await db.runAsync(
          `INSERT INTO budgets
           (id, user_id, period, period_start, amount, created_at, updated_at, version, deleted_at, sync_state)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')
           ON CONFLICT(id) DO UPDATE SET
             amount = excluded.amount, updated_at = excluded.updated_at,
             version = excluded.version, deleted_at = excluded.deleted_at, sync_state = 'synced'`,
          [
            id, userId, String(r.period || 'daily_default'), periodStart,
            Number(r.amount || 0), String(r.created_at || now), String(r.updated_at || now),
            Number(r.version || 1), r.deleted_at ? String(r.deleted_at) : null,
          ],
        );
      }
    }
    if (updateCursor) {
      await db.runAsync(
        `INSERT INTO sync_cursor (user_id, cursor, last_success_at) VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET cursor = excluded.cursor, last_success_at = excluded.last_success_at`,
        [userId, cursor, now],
      );
    }
  });
}

export async function resolveConflictChoice(
  userId: string,
  conflictId: string,
  choice: 'local' | 'remote',
): Promise<void> {
  const db = await getUserDatabase(userId);
  const conflict = await db.getFirstAsync<SyncConflict>(
    `SELECT * FROM sync_conflicts WHERE id = ? AND user_id = ?`,
    [conflictId, userId],
  );
  if (!conflict) return;
  const remote = JSON.parse(conflict.remote_payload) as Record<string, unknown>;
  const remoteVersion = Number(remote.version || 1);

  if (choice === 'remote') {
    await applyPulledChanges(userId, [{ entity: conflict.entity, record: remote }], 0, false);
    await db.runAsync(`DELETE FROM sync_conflicts WHERE id = ? AND user_id = ?`, [conflictId, userId]);
    return;
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO outbox (operation_id, user_id, entity, entity_id, action, payload, base_version)
       VALUES (?, ?, ?, ?, 'upsert', ?, ?)`,
      [randomUUID(), userId, conflict.entity, conflict.entity_id, conflict.local_payload, remoteVersion],
    );
    await db.runAsync(`DELETE FROM sync_conflicts WHERE id = ? AND user_id = ?`, [conflictId, userId]);
  });
}

export type SavingsBankRecord = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type SavingsEntryRecord = {
  id: string;
  user_id: string;
  bank_id: string;
  month_key: string;
  amount: number;
  note: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const BANK_COLORS = ['#0284C7', '#F59E0B', '#1D4ED8', '#0F766E', '#7C3AED', '#DB2777', '#059669', '#EA580C'];

export async function listSavingsBanks(userId: string): Promise<SavingsBankRecord[]> {
  const db = await getUserDatabase(userId);
  return db.getAllAsync<SavingsBankRecord>(
    `SELECT * FROM savings_banks WHERE user_id = ? AND deleted_at IS NULL ORDER BY name ASC`,
    [userId],
  );
}

export async function createSavingsBank(userId: string, name: string): Promise<SavingsBankRecord> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Nama bank wajib diisi.');
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  const id = randomUUID();
  const existing = await listSavingsBanks(userId);
  const color = BANK_COLORS[existing.length % BANK_COLORS.length];

  await db.runAsync(
    `INSERT INTO savings_banks (id, user_id, name, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, userId, trimmed, color, now, now],
  );
  const created = await db.getFirstAsync<SavingsBankRecord>(
    `SELECT * FROM savings_banks WHERE id = ? AND user_id = ?`,
    [id, userId],
  );
  if (!created) throw new Error('Bank gagal disimpan.');
  return created;
}

export async function softDeleteSavingsBank(userId: string, id: string): Promise<void> {
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const countRow = await db.getFirstAsync<{ total: number }>(
      `SELECT COUNT(*) AS total FROM savings_banks WHERE user_id = ? AND deleted_at IS NULL`,
      [userId],
    );
    if ((countRow?.total ?? 0) <= 1) {
      throw new Error('Minimal harus ada satu bank penyimpanan.');
    }
    await db.runAsync(
      `UPDATE savings_banks SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [now, now, id, userId],
    );
  });
}

export async function listSavingsEntries(userId: string): Promise<SavingsEntryRecord[]> {
  const db = await getUserDatabase(userId);
  return db.getAllAsync<SavingsEntryRecord>(
    `SELECT * FROM savings_entries
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY month_key DESC, created_at DESC`,
    [userId],
  );
}

export async function createSavingsEntry(
  userId: string,
  input: { bankId: string; monthKey: string; amount: number; note?: string | null },
): Promise<SavingsEntryRecord> {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('Nominal tabungan harus lebih dari 0.');
  }
  if (!/^\d{4}-\d{2}$/.test(input.monthKey)) {
    throw new Error('Format bulan tidak valid (YYYY-MM).');
  }
  if (!input.bankId) {
    throw new Error('Pilih bank penyimpanan.');
  }
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  const id = randomUUID();
  const note = input.note?.trim() || null;

  await db.runAsync(
    `INSERT INTO savings_entries (id, user_id, bank_id, month_key, amount, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, input.bankId, input.monthKey, input.amount, note, now, now],
  );
  const created = await db.getFirstAsync<SavingsEntryRecord>(
    `SELECT * FROM savings_entries WHERE id = ? AND user_id = ?`,
    [id, userId],
  );
  if (!created) throw new Error('Tabungan gagal disimpan.');
  return created;
}

export async function softDeleteSavingsEntry(userId: string, id: string): Promise<void> {
  const db = await getUserDatabase(userId);
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE savings_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    [now, now, id, userId],
  );
}
