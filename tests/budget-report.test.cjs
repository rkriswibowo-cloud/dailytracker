const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  effectiveDailyLimit,
  periodBudgetStatus,
  buildPeriodReport,
  monthRange,
} = require('../src/features/budgets/budget-calc.ts');

test('unset budget returns unset status without division by zero', () => {
  const status = periodBudgetStatus([], [{ type: 'expense', amount: 50000, local_date: '2026-12-15', deleted_at: null }], 'daily', '2026-12-15');
  assert.equal(status.status, 'unset');
  assert.equal(status.limit, null);
  assert.equal(status.remaining, null);
  assert.equal(status.percentage, null);
  assert.equal(status.spent, 50000);
});

test('budget thresholds distinguish 79%, 80%, 99%, 100% reached, and 101%+ exceeded with negative remaining', () => {
  const budgets = [{ id: 'b1', period: 'daily_default', period_start: '2026-12-01', amount: 100000, deleted_at: null }];
  const makeTx = (amount) => [{ type: 'expense', amount, local_date: '2026-12-15', deleted_at: null }];

  assert.equal(periodBudgetStatus(budgets, makeTx(79000), 'daily', '2026-12-15').status, 'safe');
  assert.equal(periodBudgetStatus(budgets, makeTx(80000), 'daily', '2026-12-15').status, 'warning');
  assert.equal(periodBudgetStatus(budgets, makeTx(99000), 'daily', '2026-12-15').status, 'warning');

  const exact = periodBudgetStatus(budgets, makeTx(100000), 'daily', '2026-12-15');
  assert.equal(exact.status, 'reached');
  assert.equal(exact.remaining, 0);

  // PRD example: 100.000 limit, 65.000 + 40.000 = 105.000 -> remaining -5.000, 105%
  const over = periodBudgetStatus(
    budgets,
    [
      { type: 'expense', amount: 65000, local_date: '2026-12-15', deleted_at: null },
      { type: 'expense', amount: 40000, local_date: '2026-12-15', deleted_at: null },
    ],
    'daily',
    '2026-12-15',
  );
  assert.equal(over.status, 'exceeded');
  assert.equal(over.remaining, -5000);
  assert.equal(Math.round(over.percentage), 105);
});

test('historical daily_default effective dates and daily overrides take precedence correctly', () => {
  const budgets = [
    { id: 'b1', period: 'daily_default', period_start: '2026-12-01', amount: 80000, deleted_at: null },
    { id: 'b2', period: 'daily_default', period_start: '2026-12-10', amount: 120000, deleted_at: null },
    { id: 'b3', period: 'daily', period_start: '2026-12-12', amount: 200000, deleted_at: null },
  ];

  assert.equal(effectiveDailyLimit(budgets, '2026-11-30'), null);
  assert.equal(effectiveDailyLimit(budgets, '2026-12-05'), 80000);
  assert.equal(effectiveDailyLimit(budgets, '2026-12-11'), 120000);
  assert.equal(effectiveDailyLimit(budgets, '2026-12-12'), 200000);
  assert.equal(effectiveDailyLimit(budgets, '2026-12-15'), 120000);
});

test('weekly/monthly derived budgets sum daily limits, flag incomplete ranges, and respect explicit overrides', () => {
  const budgets = [
    { id: 'b1', period: 'daily_default', period_start: '2026-12-16', amount: 50000, deleted_at: null },
  ];
  // Week of 2026-12-15 is 2026-12-14..2026-12-20; 14 & 15 have no limit, 16..20 have 50k (5 days = 250k)
  const partialWeek = periodBudgetStatus(budgets, [], 'weekly', '2026-12-15');
  assert.equal(partialWeek.limit, 250000);
  assert.equal(partialWeek.incomplete, true);
  assert.equal(partialWeek.isExplicitLimit, false);

  const withExplicit = [
    ...budgets,
    { id: 'w1', period: 'weekly', period_start: '2026-12-14', amount: 400000, deleted_at: null },
  ];
  const explicitWeek = periodBudgetStatus(withExplicit, [], 'weekly', '2026-12-15');
  assert.equal(explicitWeek.limit, 400000);
  assert.equal(explicitWeek.incomplete, false);
  assert.equal(explicitWeek.isExplicitLimit, true);
});

test('monthRange handles leap year February and buildPeriodReport computes metrics', () => {
  assert.deepEqual(monthRange('2024-02-15'), { start: '2024-02-01', end: '2024-02-29' });
  assert.deepEqual(monthRange('2025-02-15'), { start: '2025-02-01', end: '2025-02-28' });

  const budgets = [{ id: 'b1', period: 'daily_default', period_start: '2026-12-01', amount: 50000, deleted_at: null }];
  const txs = [
    { type: 'expense', amount: 80000, local_date: '2026-12-14', category_id: 'food', deleted_at: null },
    { type: 'expense', amount: 40000, local_date: '2026-12-15', category_id: 'transport', deleted_at: null },
    { type: 'expense', amount: 30000, local_date: '2026-12-15', category_id: 'food', deleted_at: null },
  ];

  const report = buildPeriodReport(budgets, txs, 'weekly', '2026-12-15');
  assert.equal(report.total, 150000);
  assert.deepEqual(report.highestDay, { date: '2026-12-14', amount: 80000 });
  assert.equal(report.daysOverBudget, 2);
  assert.deepEqual(report.categoryBreakdown, [
    { categoryId: 'food', amount: 110000, percentage: 73 },
    { categoryId: 'transport', amount: 40000, percentage: 27 },
  ]);
});
