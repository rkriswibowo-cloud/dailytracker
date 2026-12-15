import type { BudgetEntry } from './budget-calc';
import type { TransactionRecord } from '../transactions/calculations';

function resolveDailyLimit(budgets: BudgetEntry[], date: string): number | null {
  const override = budgets.find(
    (b) => !b.deleted_at && b.period === 'daily' && b.period_start === date && b.amount > 0,
  );
  if (override) return override.amount;

  let best: BudgetEntry | null = null;
  for (const b of budgets) {
    if (b.deleted_at || b.period !== 'daily_default' || b.amount <= 0) continue;
    if (b.period_start <= date && (!best || b.period_start > best.period_start)) {
      best = b;
    }
  }
  return best ? best.amount : null;
}

export type CalendarDayCell = {
  date: string;
  day: number;
  spent: number;
  limit: number | null;
  overBudget: boolean;
} | null;

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function buildMonthGrid(
  yearMonth: string,
  transactions: Pick<TransactionRecord, 'type' | 'amount' | 'local_date' | 'deleted_at'>[],
  budgets: BudgetEntry[],
): CalendarDayCell[] {
  const [y, m] = yearMonth.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstDayUtc = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const leadingBlanks = firstDayUtc === 0 ? 6 : firstDayUtc - 1; // Monday=0

  const dayTotals = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.deleted_at || tx.type !== 'expense') continue;
    if (!tx.local_date.startsWith(yearMonth)) continue;
    if (!Number.isSafeInteger(tx.amount) || tx.amount <= 0) continue;
    dayTotals.set(tx.local_date, (dayTotals.get(tx.local_date) ?? 0) + tx.amount);
  }

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push(null);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${yearMonth}-${String(day).padStart(2, '0')}`;
    const spent = dayTotals.get(date) ?? 0;
    const limit = resolveDailyLimit(budgets, date);
    cells.push({
      date,
      day,
      spent,
      limit,
      overBudget: limit !== null && spent > limit,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}
