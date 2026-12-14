export type TransactionType = 'expense' | 'income';

export type TransactionRecord = {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  category_id: string;
  wallet_id: string | null;
  note: string | null;
  occurred_at: string;
  local_date: string;
  created_at: string;
  updated_at: string;
  version: number;
  deleted_at: string | null;
  sync_state: 'pending' | 'synced' | 'error';
  last_sync_error: string | null;
};

export type PeriodTotals = {
  today: number;
  week: number;
  month: number;
};

export function weekRangeMondayToSunday(localDate: string): { start: string; end: string } {
  const [y, m, d] = localDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const day = utc.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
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

export function summarizeExpenses(
  transactions: Pick<TransactionRecord, 'type' | 'amount' | 'local_date' | 'deleted_at'>[],
  todayDate: string,
): PeriodTotals {
  const week = weekRangeMondayToSunday(todayDate);
  const monthPrefix = todayDate.slice(0, 7);
  let today = 0;
  let weekTotal = 0;
  let monthTotal = 0;

  for (const tx of transactions) {
    if (tx.deleted_at || tx.type !== 'expense') continue;
    if (!Number.isSafeInteger(tx.amount) || tx.amount <= 0) continue;
    if (tx.local_date === todayDate) today += tx.amount;
    if (tx.local_date >= week.start && tx.local_date <= week.end) weekTotal += tx.amount;
    if (tx.local_date.startsWith(monthPrefix)) monthTotal += tx.amount;
  }

  return { today, week: weekTotal, month: monthTotal };
}
