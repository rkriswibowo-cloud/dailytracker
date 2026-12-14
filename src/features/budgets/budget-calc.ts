import type { TransactionRecord } from '../transactions/calculations';

function weekRangeMondayToSunday(localDate: string): { start: string; end: string } {
  const [y, m, d] = localDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const day = utc.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(utc);
  monday.setUTCDate(utc.getUTCDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return {
    start: monday.toISOString().slice(0, 10),
    end: sunday.toISOString().slice(0, 10),
  };
}

export type BudgetEntry = {
  id: string;
  period: 'daily_default' | 'daily' | 'weekly' | 'monthly';
  period_start: string;
  amount: number;
  deleted_at: string | null;
};

export type BudgetStatusKind = 'unset' | 'safe' | 'warning' | 'reached' | 'exceeded';

export type PeriodKind = 'daily' | 'weekly' | 'monthly';

export type PeriodBudgetStatus = {
  period: PeriodKind;
  periodStart: string;
  start: string;
  end: string;
  spent: number;
  limit: number | null;
  remaining: number | null;
  percentage: number | null;
  status: BudgetStatusKind;
  incomplete: boolean;
  isExplicitLimit: boolean;
};

export type PeriodReport = {
  period: PeriodKind;
  start: string;
  end: string;
  total: number;
  dailyAverage: number;
  highestDay: { date: string; amount: number } | null;
  daysOverBudget: number;
  categoryBreakdown: { categoryId: string; amount: number; percentage: number }[];
};

export function monthRange(localDate: string): { start: string; end: string } {
  const [y, m] = localDate.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return {
    start: `${y}-${mm}-01`,
    end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function periodDateRange(
  period: PeriodKind,
  targetDate: string,
): { start: string; end: string; periodStart: string } {
  if (period === 'daily') {
    return { start: targetDate, end: targetDate, periodStart: targetDate };
  }
  if (period === 'weekly') {
    const w = weekRangeMondayToSunday(targetDate);
    return { start: w.start, end: w.end, periodStart: w.start };
  }
  const m = monthRange(targetDate);
  return { start: m.start, end: m.end, periodStart: m.start };
}

export function enumerateDates(start: string, end: string): string[] {
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  const cursor = new Date(Date.UTC(sy, sm - 1, sd));
  const last = new Date(Date.UTC(ey, em - 1, ed));
  const out: string[] = [];
  while (cursor <= last) {
    out.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

export function effectiveDailyLimit(budgets: BudgetEntry[], date: string): number | null {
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

export function periodBudgetStatus(
  budgets: BudgetEntry[],
  transactions: Pick<TransactionRecord, 'type' | 'amount' | 'local_date' | 'deleted_at'>[],
  period: PeriodKind,
  targetDate: string,
): PeriodBudgetStatus {
  const { start, end, periodStart } = periodDateRange(period, targetDate);

  let spent = 0;
  for (const tx of transactions) {
    if (tx.deleted_at || tx.type !== 'expense') continue;
    if (!Number.isSafeInteger(tx.amount) || tx.amount <= 0) continue;
    if (tx.local_date >= start && tx.local_date <= end) spent += tx.amount;
  }

  let limit: number | null = null;
  let incomplete = false;
  let isExplicitLimit = false;

  if (period === 'daily') {
    limit = effectiveDailyLimit(budgets, targetDate);
  } else {
    const explicit = budgets.find(
      (b) => !b.deleted_at && b.period === period && b.period_start === periodStart && b.amount > 0,
    );
    if (explicit) {
      limit = explicit.amount;
      isExplicitLimit = true;
    } else {
      const dates = enumerateDates(start, end);
      let sum = 0;
      let hasAny = false;
      let missingAny = false;
      for (const d of dates) {
        const dayLimit = effectiveDailyLimit(budgets, d);
        if (dayLimit === null) {
          missingAny = true;
        } else {
          hasAny = true;
          sum += dayLimit;
        }
      }
      if (hasAny) {
        limit = sum;
        incomplete = missingAny;
      }
    }
  }

  if (limit === null || limit <= 0) {
    return {
      period,
      periodStart,
      start,
      end,
      spent,
      limit: null,
      remaining: null,
      percentage: null,
      status: 'unset',
      incomplete: false,
      isExplicitLimit: false,
    };
  }

  const remaining = limit - spent;
  const percentage = (spent / limit) * 100;
  let status: BudgetStatusKind = 'safe';
  if (spent > limit) status = 'exceeded';
  else if (spent === limit) status = 'reached';
  else if (percentage >= 80) status = 'warning';

  return {
    period,
    periodStart,
    start,
    end,
    spent,
    limit,
    remaining,
    percentage,
    status,
    incomplete,
    isExplicitLimit,
  };
}

export function buildPeriodReport(
  budgets: BudgetEntry[],
  transactions: Pick<TransactionRecord, 'type' | 'amount' | 'local_date' | 'category_id' | 'deleted_at'>[],
  period: PeriodKind,
  targetDate: string,
): PeriodReport {
  const { start, end } = periodDateRange(period, targetDate);
  const dates = enumerateDates(start, end);
  const dayTotals = new Map<string, number>();
  const catTotals = new Map<string, number>();
  let total = 0;

  for (const tx of transactions) {
    if (tx.deleted_at || tx.type !== 'expense') continue;
    if (!Number.isSafeInteger(tx.amount) || tx.amount <= 0) continue;
    if (tx.local_date < start || tx.local_date > end) continue;
    total += tx.amount;
    dayTotals.set(tx.local_date, (dayTotals.get(tx.local_date) ?? 0) + tx.amount);
    catTotals.set(tx.category_id, (catTotals.get(tx.category_id) ?? 0) + tx.amount);
  }

  let highestDay: { date: string; amount: number } | null = null;
  let daysOverBudget = 0;

  for (const [date, amount] of dayTotals.entries()) {
    if (!highestDay || amount > highestDay.amount) {
      highestDay = { date, amount };
    }
    const dayLimit = effectiveDailyLimit(budgets, date);
    if (dayLimit !== null && amount > dayLimit) {
      daysOverBudget += 1;
    }
  }

  const categoryBreakdown = [...catTotals.entries()]
    .map(([categoryId, amount]) => ({
      categoryId,
      amount,
      percentage: total > 0 ? Math.round((amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    period,
    start,
    end,
    total,
    dailyAverage: dates.length > 0 ? Math.round(total / dates.length) : 0,
    highestDay,
    daysOverBudget,
    categoryBreakdown,
  };
}
