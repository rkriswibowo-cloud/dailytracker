import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { notify } from '../components/ui/AppToast';
import { closeUserDatabase } from '../db/client';
import {
  acknowledgeOutbox,
  applyPulledChanges,
  countPendingOutbox,
  createCategory,
  createExpense,
  createSavingsBank,
  createSavingsEntry,
  ensureUserSeeded,
  getSyncStatus,
  listAlertKeys,
  listBudgets,
  listCategories,
  listConflicts,
  listPendingOutbox,
  listSavingsBanks,
  listSavingsEntries,
  listTransactions,
  markAlertFired,
  markOutboxRetry,
  recordConflict,
  resolveConflictChoice,
  saveSyncCursor,
  softDeleteBudget,
  softDeleteCategory,
  softDeleteExpense,
  softDeleteSavingsBank,
  softDeleteSavingsEntry,
  updateExpense,
  updateLocalProfile,
  upsertBudget,
  type BudgetPeriod,
  type BudgetRecord,
  type CategoryRecord,
  type SavingsBankRecord,
  type SavingsEntryRecord,
} from '../db/repositories';
import { periodBudgetStatus } from '../features/budgets/budget-calc';
import type { TransactionRecord } from '../features/transactions/calculations';
import { backoffDelayMs, invokeAppsScript, type SyncConflict } from '../services/sync';
import { formatIDR, localDateInJakarta } from '../utils/money';

type FinanceState = {
  userId: string | null;
  ready: boolean;
  loading: boolean;
  syncing: boolean;
  pendingCount: number;
  lastSyncAt: string | null;
  conflicts: SyncConflict[];
  categories: CategoryRecord[];
  transactions: TransactionRecord[];
  budgets: BudgetRecord[];
  savingsBanks: SavingsBankRecord[];
  savingsEntries: SavingsEntryRecord[];
  firedAlerts: string[];
  sheetOpen: boolean;
  editingTx: TransactionRecord | null;
  loadForUser: (userId: string, email: string, displayName?: string | null) => Promise<void>;
  addExpense: (input: { amount: number; categoryId: string; localDate: string; note?: string | null }) => Promise<void>;
  editExpense: (id: string, input: { amount: number; categoryId: string; localDate: string; note?: string | null }) => Promise<void>;
  removeExpense: (id: string) => Promise<void>;
  addCategory: (input: { name: string; icon?: string; color?: string }) => Promise<CategoryRecord>;
  removeCategory: (id: string) => Promise<void>;
  addSavingsBank: (name: string) => Promise<SavingsBankRecord>;
  removeSavingsBank: (id: string) => Promise<void>;
  addSavingsEntry: (input: { bankId: string; monthKey: string; amount: number; note?: string | null }) => Promise<SavingsEntryRecord>;
  removeSavingsEntry: (id: string) => Promise<void>;
  saveBudget: (input: { period: BudgetPeriod; periodStart: string; amount: number }) => Promise<void>;
  removeBudget: (id: string) => Promise<void>;
  checkDailyAlert: (targetDate?: string) => Promise<void>;
  syncNow: (idToken: string) => Promise<void>;
  updateProfile: (displayName: string, idToken?: string) => Promise<void>;
  deleteAccount: (idToken?: string) => Promise<void>;
  resolveConflict: (conflictId: string, choice: 'local' | 'remote', idToken?: string) => Promise<void>;
  openAddSheet: () => void;
  openEditSheet: (tx: TransactionRecord) => void;
  closeSheet: () => void;
  reset: () => Promise<void>;
};

export const useFinanceStore = create<FinanceState>((set, get) => ({
  userId: null,
  ready: false,
  loading: false,
  syncing: false,
  pendingCount: 0,
  lastSyncAt: null,
  conflicts: [],
  categories: [],
  transactions: [],
  budgets: [],
  savingsBanks: [],
  savingsEntries: [],
  firedAlerts: [],
  sheetOpen: false,
  editingTx: null,

  async loadForUser(userId, email, displayName) {
    set({ loading: true, userId });
    try {
      await ensureUserSeeded(userId, email, displayName);
      const [
        categories,
        transactions,
        budgets,
        savingsBanks,
        savingsEntries,
        firedAlerts,
        pendingCount,
        syncStatus,
        conflicts,
      ] = await Promise.all([
        listCategories(userId),
        listTransactions(userId),
        listBudgets(userId),
        listSavingsBanks(userId),
        listSavingsEntries(userId),
        listAlertKeys(userId),
        countPendingOutbox(userId),
        getSyncStatus(userId),
        listConflicts(userId),
      ]);
      if (get().userId === userId) {
        set({
          categories,
          transactions,
          budgets,
          savingsBanks,
          savingsEntries,
          firedAlerts,
          pendingCount,
          lastSyncAt: syncStatus.lastSuccessAt,
          conflicts,
          ready: true,
          loading: false,
        });
      }
    } catch (error) {
      if (get().userId === userId) set({ loading: false });
      throw error;
    }
  },

  async addExpense(input) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    const created = await createExpense(userId, input);
    const pendingCount = await countPendingOutbox(userId);
    set((state) => ({ transactions: [created, ...state.transactions], pendingCount }));
    await get().checkDailyAlert(input.localDate);
  },

  async editExpense(id, input) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    const updated = await updateExpense(userId, id, input);
    const pendingCount = await countPendingOutbox(userId);
    set((state) => ({
      transactions: state.transactions.map((tx) => (tx.id === id ? updated : tx)),
      pendingCount,
    }));
    await get().checkDailyAlert(input.localDate);
  },

  async removeExpense(id) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    await softDeleteExpense(userId, id);
    const pendingCount = await countPendingOutbox(userId);
    set((state) => ({
      transactions: state.transactions.filter((tx) => tx.id !== id),
      pendingCount,
    }));
  },

  async addCategory(input) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    const created = await createCategory(userId, input);
    const pendingCount = await countPendingOutbox(userId);
    set((state) => ({
      categories: [...state.categories, created].sort((a, b) => a.name.localeCompare(b.name)),
      pendingCount,
    }));
    return created;
  },

  async removeCategory(id) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    await softDeleteCategory(userId, id);
    const pendingCount = await countPendingOutbox(userId);
    set((state) => ({
      categories: state.categories.filter((c) => c.id !== id),
      pendingCount,
    }));
  },

  async addSavingsBank(name) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    const created = await createSavingsBank(userId, name);
    set((state) => ({
      savingsBanks: [...state.savingsBanks, created].sort((a, b) => a.name.localeCompare(b.name)),
    }));
    return created;
  },

  async removeSavingsBank(id) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    await softDeleteSavingsBank(userId, id);
    set((state) => ({
      savingsBanks: state.savingsBanks.filter((b) => b.id !== id),
    }));
  },

  async addSavingsEntry(input) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    const created = await createSavingsEntry(userId, input);
    set((state) => ({
      savingsEntries: [created, ...state.savingsEntries].sort((a, b) =>
        b.month_key.localeCompare(a.month_key) || b.created_at.localeCompare(a.created_at),
      ),
    }));
    return created;
  },

  async removeSavingsEntry(id) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    await softDeleteSavingsEntry(userId, id);
    set((state) => ({
      savingsEntries: state.savingsEntries.filter((e) => e.id !== id),
    }));
  },

  async saveBudget(input) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    const saved = await upsertBudget(userId, input);
    const pendingCount = await countPendingOutbox(userId);
    set((state) => {
      const rest = state.budgets.filter((b) => b.id !== saved.id);
      return { budgets: [saved, ...rest], pendingCount };
    });
    if (input.period === 'daily' || input.period === 'daily_default') {
      await get().checkDailyAlert(localDateInJakarta());
    }
  },

  async removeBudget(id) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    const removed = get().budgets.find((b) => b.id === id);
    await softDeleteBudget(userId, id);
    const pendingCount = await countPendingOutbox(userId);
    set((state) => ({
      budgets: state.budgets.filter((b) => b.id !== id),
      pendingCount,
    }));
    if (removed && (removed.period === 'daily' || removed.period === 'daily_default')) {
      await get().checkDailyAlert(localDateInJakarta());
    }
  },

  async checkDailyAlert(targetDate = localDateInJakarta()) {
    const { userId, budgets, transactions, firedAlerts } = get();
    if (!userId || targetDate !== localDateInJakarta()) return;

    const status = periodBudgetStatus(budgets, transactions, 'daily', targetDate);
    if (status.status === 'unset' || status.status === 'safe') return;

    const alertKey = `daily:${targetDate}:${status.status}`;
    if (firedAlerts.includes(alertKey)) return;

    await markAlertFired(userId, alertKey);
    set((state) => ({
      firedAlerts: state.firedAlerts.includes(alertKey) ? state.firedAlerts : [...state.firedAlerts, alertKey],
    }));

    if (status.status === 'warning') {
      notify('warning', 'Mendekati batas harian', `Pengeluaran hari ini sudah ${Math.round(status.percentage ?? 0)}% (${formatIDR(status.spent)}).`);
    } else if (status.status === 'reached') {
      notify('warning', 'Batas harian tercapai', `Pengeluaran hari ini tepat ${formatIDR(status.spent)} (100% batas).`);
    } else if (status.status === 'exceeded') {
      notify('error', 'Melebihi batas harian', `Pengeluaran hari ini ${formatIDR(status.spent)} (sisa ${formatIDR(status.remaining ?? 0)}).`);
    }
  },

  async syncNow(idToken) {
    const { userId, syncing } = get();
    if (!userId || syncing) return;
    const endpoint = process.env.EXPO_PUBLIC_APPS_SCRIPT_URL;
    if (!endpoint) {
      throw new Error('EXPO_PUBLIC_APPS_SCRIPT_URL belum diatur.');
    }

    set({ syncing: true });
    try {
      const initialStatus = await getSyncStatus(userId);
      if (!initialStatus.lastSuccessAt) {
        const bootRes = await invokeAppsScript<{ cursor: number }>(
          endpoint,
          'bootstrap',
          idToken,
          randomUUID(),
          {},
        );
        if (!bootRes.ok) throw new Error(bootRes.error.message);
      }

      while (true) {
        const outbox = await listPendingOutbox(userId);
        if (outbox.length === 0) break;
        const pushRes = await invokeAppsScript<{
          results: { operationId: string; status: string; version?: number; remoteRecord?: Record<string, unknown> }[];
        }>(
          endpoint,
          'sync.push',
          idToken,
          randomUUID(),
          {
            operations: outbox.map((item) => ({
              operationId: item.operation_id,
              entity: item.entity,
              entityId: item.entity_id,
              action: item.action,
              baseVersion: item.base_version,
              record: JSON.parse(item.payload) as Record<string, unknown>,
            })),
          },
        );
        if (!pushRes.ok) {
          if (pushRes.error.retryable) {
            for (const item of outbox) {
              const retryAt = new Date(Date.now() + backoffDelayMs(item.attempts)).toISOString();
              await markOutboxRetry(userId, item.operation_id, retryAt);
            }
          }
          throw new Error(pushRes.error.message);
        }

        const outboxMap = new Map(outbox.map((o) => [o.operation_id, o]));
        for (const r of pushRes.data.results) {
          const op = outboxMap.get(r.operationId);
          if (!op) continue;
          if (r.status === 'ACK' || r.status === 'ACK_DUPLICATE') {
            await acknowledgeOutbox(userId, op.operation_id, op.entity, op.entity_id, r.version);
          } else if (r.status === 'CONFLICT' && r.remoteRecord) {
            await recordConflict(userId, op, r.remoteRecord);
          }
        }
      }

      const status = await getSyncStatus(userId);
      let cursor = status.cursor;
      let hasMore = true;
      while (hasMore) {
        const pullRes = await invokeAppsScript<{
          changes: { entity: string; record: Record<string, unknown>; cursor: number }[];
          cursor: number;
          hasMore: boolean;
        }>(endpoint, 'sync.pull', idToken, randomUUID(), { cursor, limit: 100 });
        if (!pullRes.ok) throw new Error(pullRes.error.message);

        if (pullRes.data.changes.length > 0) {
          await applyPulledChanges(userId, pullRes.data.changes, pullRes.data.cursor);
        } else {
          await saveSyncCursor(userId, pullRes.data.cursor, new Date().toISOString());
        }
        cursor = pullRes.data.cursor;
        hasMore = pullRes.data.hasMore;
      }

      const [categories, transactions, budgets, pendingCount, syncStatus, conflicts] = await Promise.all([
        listCategories(userId),
        listTransactions(userId),
        listBudgets(userId),
        countPendingOutbox(userId),
        getSyncStatus(userId),
        listConflicts(userId),
      ]);
      set({
        categories,
        transactions,
        budgets,
        pendingCount,
        lastSyncAt: syncStatus.lastSuccessAt,
        conflicts,
      });
    } finally {
      set({ syncing: false });
    }
  },

  async updateProfile(displayName, idToken) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    await updateLocalProfile(userId, displayName);
    const endpoint = process.env.EXPO_PUBLIC_APPS_SCRIPT_URL;
    if (endpoint && idToken) {
      const res = await invokeAppsScript<{ profile: unknown }>(
        endpoint,
        'profile.update',
        idToken,
        randomUUID(),
        { display_name: displayName.trim(), timezone: 'Asia/Jakarta' },
      );
      if (!res.ok) throw new Error(res.error.message);
    }
  },

  async deleteAccount(idToken) {
    const { userId } = get();
    if (!userId) throw new Error('Sesi belum siap.');
    const endpoint = process.env.EXPO_PUBLIC_APPS_SCRIPT_URL;
    if (endpoint && idToken) {
      const res = await invokeAppsScript<{ deleted: boolean }>(
        endpoint,
        'account.delete',
        idToken,
        randomUUID(),
        {},
      );
      if (!res.ok) throw new Error(res.error.message);
    }
    await get().reset();
  },

  async resolveConflict(conflictId, choice, idToken) {
    const { userId } = get();
    if (!userId) return;
    await resolveConflictChoice(userId, conflictId, choice);
    const [categories, transactions, budgets, pendingCount, conflicts] = await Promise.all([
      listCategories(userId),
      listTransactions(userId),
      listBudgets(userId),
      countPendingOutbox(userId),
      listConflicts(userId),
    ]);
    set({ categories, transactions, budgets, pendingCount, conflicts });
    if (choice === 'local' && idToken) {
      await get().syncNow(idToken);
    }
  },

  openAddSheet: () => set({ sheetOpen: true, editingTx: null }),
  openEditSheet: (tx) => set({ sheetOpen: true, editingTx: tx }),
  closeSheet: () => set({ sheetOpen: false, editingTx: null }),

  async reset() {
    const prevUserId = get().userId;
    set({
      userId: null,
      ready: false,
      loading: false,
      syncing: false,
      pendingCount: 0,
      lastSyncAt: null,
      conflicts: [],
      categories: [],
      transactions: [],
      budgets: [],
      savingsBanks: [],
      savingsEntries: [],
      firedAlerts: [],
      sheetOpen: false,
      editingTx: null,
    });
    if (prevUserId) await closeUserDatabase(prevUserId);
  },
}));
