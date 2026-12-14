const assert = require('node:assert/strict');
const { test } = require('node:test');
const { parsePositiveIDR, formatIDR } = require('../src/utils/money.ts');
const { summarizeExpenses, weekRangeMondayToSunday } = require('../src/features/transactions/calculations.ts');

test('parsePositiveIDR accepts positive rupiah integers and rejects zero or invalid input', () => {
  assert.equal(parsePositiveIDR('25000'), 25000);
  assert.equal(parsePositiveIDR('Rp 150.000'), 150000);
  assert.equal(parsePositiveIDR('0'), null);
  assert.equal(parsePositiveIDR(''), null);
  assert.match(formatIDR(65000), /65\.000/);
});

test('weekRangeMondayToSunday computes Monday to Sunday bounds including Sunday', () => {
  assert.deepEqual(weekRangeMondayToSunday('2026-12-15'), { start: '2026-12-14', end: '2026-12-20' });
  assert.deepEqual(weekRangeMondayToSunday('2026-12-20'), { start: '2026-12-14', end: '2026-12-20' });
});

test('summarizeExpenses totals today, week, and month while excluding deleted and income records', () => {
  const rows = [
    { type: 'expense', amount: 25000, local_date: '2026-12-15', deleted_at: null },
    { type: 'expense', amount: 40000, local_date: '2026-12-14', deleted_at: null },
    { type: 'expense', amount: 100000, local_date: '2026-12-01', deleted_at: null },
    { type: 'expense', amount: 50000, local_date: '2026-12-15', deleted_at: '2026-12-15T10:00:00Z' },
    { type: 'income', amount: 500000, local_date: '2026-12-15', deleted_at: null },
    { type: 'expense', amount: 75000, local_date: '2026-11-30', deleted_at: null },
  ];

  assert.deepEqual(summarizeExpenses(rows, '2026-12-15'), {
    today: 25000,
    week: 65000,
    month: 165000,
  });
});
