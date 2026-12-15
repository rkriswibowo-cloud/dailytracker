const assert = require('node:assert/strict');
const { test } = require('node:test');
const { buildMonthGrid, shiftYearMonth } = require('../src/features/budgets/calendar-utils.ts');

test('shiftYearMonth navigates across year boundaries accurately', () => {
  assert.equal(shiftYearMonth('2026-01', -1), '2025-12');
  assert.equal(shiftYearMonth('2026-12', 1), '2027-01');
});

test('buildMonthGrid aligns Monday-first grid, handles leap Feb 2024, and flags over-budget days', () => {
  const budgets = [{ id: 'b1', period: 'daily_default', period_start: '2024-02-01', amount: 50000, deleted_at: null }];
  const txs = [
    { type: 'expense', amount: 75000, local_date: '2024-02-29', deleted_at: null },
    { type: 'expense', amount: 30000, local_date: '2024-02-01', deleted_at: null },
    { type: 'expense', amount: 90000, local_date: '2024-02-01', deleted_at: '2024-02-01T10:00:00Z' },
    { type: 'income', amount: 500000, local_date: '2024-02-01', deleted_at: null },
  ];

  const cells = buildMonthGrid('2024-02', txs, budgets);
  assert.equal(cells.length % 7, 0);

  const days = cells.filter(Boolean);
  assert.equal(days.length, 29);

  const feb1 = days.find((d) => d.date === '2024-02-01');
  assert.equal(feb1.spent, 30000);
  assert.equal(feb1.overBudget, false);

  const feb29 = days.find((d) => d.date === '2024-02-29');
  assert.equal(feb29.spent, 75000);
  assert.equal(feb29.overBudget, true);
});
