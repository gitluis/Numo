// @ts-check
// The synthetic sample dataset: the same data for the same seed and day, the agreed
// contents, and the finance rules it must keep. Everything here is invented.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSampleData, SAMPLE_MONTHS, DESCRIPTION_STEMS } from '../../app/js/sample/generate.js';
import { sampleCsvFiles, centsToDecimal } from '../../app/js/sample/csv.js';
import { todayInAppTimeZone, monthsEndingIn, addDays } from '../../app/js/sample/calendar.js';

const TODAY = '2026-12-16';
const data = generateSampleData({ today: TODAY });
const rows = data.stores.transactions;
const accountId = (/** @type {string} */ key) => `sample-account-${key}`;

/**
 * An account's balance today: its starting balance plus every transaction from its
 * starting date on. Earlier rows are not counted.
 * @param {string} key
 * @returns {number} cents
 */
function balance(key) {
  const account = data.stores.accounts.find((a) => a.id === accountId(key));
  assert.ok(account);
  return rows
    .filter((row) => row.account_id === account.id && row.date >= account.start_date)
    .reduce((sum, row) => sum + row.amount_cents, account.start_balance_cents);
}

test('the same seed and day always give the same data', () => {
  assert.deepEqual(generateSampleData({ today: TODAY }), data);
  assert.notDeepEqual(generateSampleData({ today: TODAY, seed: 7 }).stores.transactions, rows);
});

test('the data follows today: 24 full months back, nothing after today', () => {
  assert.equal(data.start, '2024-12-01');
  assert.equal(data.months, SAMPLE_MONTHS.standard);
  assert.ok(rows.every((row) => row.date >= data.start && row.date <= TODAY));
  assert.ok(rows.some((row) => row.date.startsWith('2024-12')));
  assert.ok(rows.some((row) => row.date.startsWith('2026-12')));
  const later = generateSampleData({ today: '2027-03-02' });
  assert.equal(later.start, '2025-03-01');
  assert.ok(later.stores.transactions.every((row) => row.date <= '2027-03-02'));
});

test('a leap-year February keeps its 29th', () => {
  const leap = generateSampleData({ today: '2028-03-15' });
  assert.ok(leap.stores.transactions.some((row) => row.date === '2028-02-29' && row.description === 'PAYROLL DEPOSIT'));
  assert.equal(monthsEndingIn('2028-03-15', 1)[0].last, '2028-02-29');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('about 100 transactions a month, and about twice as many for the speed setting', () => {
  assert.ok(rows.length >= 2200 && rows.length <= 2600, `standard: ${rows.length}`);
  const speed = generateSampleData({ today: TODAY, months: SAMPLE_MONTHS.speed });
  assert.equal(speed.start, '2022-12-01');
  assert.ok(speed.stores.transactions.length >= 4400 && speed.stores.transactions.length <= 5200, `speed: ${speed.stores.transactions.length}`);
});

test('money is whole cents, and IDs are unique and stable', () => {
  assert.ok(rows.every((row) => Number.isInteger(row.amount_cents) && row.amount_cents !== 0));
  for (const store of Object.values(data.stores)) {
    const ids = store.map((record) => record.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every((id) => id.startsWith('sample-')));
  }
});

test('transfers and card payments are paired legs that net to zero', () => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const moves = rows.filter((row) => ['transfer_out', 'transfer_in', 'payment'].includes(row.type));
  for (const row of moves) {
    if (row.pair_id === null) {
      assert.ok(row.review === 'one_side_only' || row.review === 'ambiguous_pair', `${row.id} has no partner`);
      continue;
    }
    const other = byId.get(row.pair_id);
    assert.ok(other, `${row.id} points at a missing row`);
    assert.equal(other.pair_id, row.id);
    assert.equal(other.amount_cents, -row.amount_cents);
    assert.notEqual(other.account_id, row.account_id);
  }
  const apart = moves.filter((row) => {
    const other = row.pair_id ? byId.get(row.pair_id) : undefined;
    return other !== undefined && other.date !== row.date;
  });
  assert.equal(apart.length, 2, 'one pair whose legs are two days apart');
  assert.equal(addDays(apart[0].date, 2), apart[1].date);
  const transfers = rows.filter((row) => row.type === 'transfer_out' || row.type === 'transfer_in');
  assert.ok(transfers.every((row) => row.category_id === 'sample-category-transfer'));
});

test('the review cases are all there', () => {
  const reasons = rows.map((row) => row.review);
  assert.equal(reasons.filter((r) => r === 'one_side_only').length, 1);
  assert.equal(reasons.filter((r) => r === 'ambiguous_pair').length, 3);
  const twins = rows.filter((row) => row.review === 'looks_identical');
  assert.equal(twins.length, 2);
  const [a, b] = twins;
  assert.deepEqual([a.account_id, a.date, a.description, a.amount_cents], [b.account_id, b.date, b.description, b.amount_cents]);
  const uncategorised = rows.filter((row) => row.review === 'uncategorised');
  assert.equal(uncategorised.length, 2);
  assert.ok(uncategorised.every((row) => row.category_id === null));
  const rules = data.stores.categorization_rules.map((rule) => rule.match_text);
  assert.ok(uncategorised.every((row) => !rules.some((text) => row.description.includes(text))));
});

test('only generic names: every description and account name is the generator\'s own', () => {
  assert.ok(rows.every((row) => DESCRIPTION_STEMS.some((stem) => row.description.startsWith(stem))));
  assert.deepEqual(data.stores.accounts.map((a) => a.name), ['Checking', 'Savings', 'Old savings', 'Rewards card', 'Travel card']);
});

test('accounts: a corrected start, a closed account, and a card that starts partway and ends in credit', () => {
  const history = data.stores.starting_balance_history.filter((h) => h.account_id === accountId('checking'));
  assert.equal(history.length, 2);
  const newest = history.reduce((a, b) => (a.saved_at > b.saved_at ? a : b));
  const checking = data.stores.accounts.find((a) => a.id === accountId('checking'));
  assert.equal(checking?.start_balance_cents, newest.start_balance_cents);

  const oldSavings = data.stores.accounts.find((a) => a.id === accountId('old-savings'));
  assert.ok(oldSavings?.closed_on);
  assert.equal(balance('old-savings'), 0);
  assert.ok(rows.every((row) => row.account_id !== oldSavings.id || row.date <= /** @type {string} */ (oldSavings.closed_on)));

  const travel = data.stores.accounts.find((a) => a.id === accountId('travel-card'));
  assert.ok(travel);
  const travelRows = rows.filter((row) => row.account_id === travel.id);
  assert.equal(travelRows.filter((row) => row.date < travel.start_date).length, 2, 'two rows before its starting date');
  assert.equal(travelRows.filter((row) => row.date === travel.start_date).length, 1, 'one row on it');
  assert.equal(balance('travel-card'), 2500, 'overpaid by $25.00, so in credit');
});

test('refunds lower spending in their own category', () => {
  const refunds = rows.filter((row) => row.type === 'credit');
  assert.equal(refunds.length, 2);
  for (const refund of refunds) {
    assert.ok(refund.amount_cents > 0);
    assert.ok(rows.some((row) => row.type === 'debit' && row.category_id === refund.category_id && row.description === refund.description && row.date < refund.date));
  }
  const full = refunds.find((row) => row.description === 'HILLTOP HOTEL');
  assert.ok(rows.some((row) => row.description === 'HILLTOP HOTEL' && row.amount_cents === -(full?.amount_cents ?? 0)));
});

test('the yearly bill and the price rise come back in both years; December spends more', () => {
  assert.equal(rows.filter((row) => row.description === 'ANNUAL MEMBERSHIP').length, 2);
  const video = new Set(rows.filter((row) => row.description === 'VIDEO STREAMING').map((row) => row.amount_cents));
  assert.equal(video.size, 3, 'a starting price and two June rises');
  assert.ok(rows.filter((row) => row.description === 'CLOUD STORAGE').length < 24, 'cancelled partway');
  const shopping = (/** @type {string} */ month) => rows.filter((row) => row.date.startsWith(month) && row.category_id === 'sample-category-shopping').length;
  assert.ok(shopping('2025-12') > shopping('2025-11'));
});

test('Savings ends $300.00 short of its named buckets', () => {
  const named = data.stores.savings_buckets.reduce((sum, bucket) => sum + bucket.saved_cents, 0);
  assert.ok(data.stores.savings_buckets.every((bucket) => bucket.account_id === accountId('savings')));
  assert.equal(balance('savings'), named - 30000);
});

test('budgets, monthly, one per category per month, changed in some months', () => {
  assert.equal(data.stores.budgets.length, 13 * (data.months + 1));
  assert.ok(data.stores.budgets.every((b) => b.period === 'monthly' && b.start_date <= b.end_date));
  const groceries = new Set(data.stores.budgets.filter((b) => b.category_id === 'sample-category-groceries').map((b) => b.target_cents));
  assert.ok(groceries.size > 1);
});

test('the CSV files: two layouts, overlapping periods, pending rows only where marked', () => {
  const files = sampleCsvFiles(data);
  assert.equal(files.length, 4);
  const signed = files.filter((f) => f.layout === 'signed');
  const split = files.filter((f) => f.layout === 'split');
  assert.ok(signed[1].from < signed[0].to && split[1].from < split[0].to, 'the periods overlap');
  assert.match(signed[0].text, /^Date,Description,Amount\n\d{2}\/\d{2}\/\d{4},/);
  assert.match(split[0].text, /^ Posted Date,Details,Debit,Credit,Status\n\d{4}-\d{2}-\d{2},/);
  for (const file of files) {
    const lines = file.text.trimEnd().split('\n').slice(1);
    const inFile = rows.filter((row) => row.account_id === file.account_id && row.date >= file.from && row.date <= file.to);
    const posted = lines.filter((line) => !line.endsWith(',Pending'));
    assert.equal(posted.length, inFile.length, file.name);
    const total = posted.reduce((sum, line) => {
      const cells = line.split(',');
      if (file.layout === 'signed') return sum + toCents(cells[2]);
      return sum - (cells[2] ? toCents(cells[2]) : 0) + (cells[3] ? toCents(cells[3]) : 0);
    }, 0);
    assert.equal(total, inFile.reduce((sum, row) => sum + row.amount_cents, 0), `${file.name} totals match`);
    const pendingLines = lines.length - posted.length;
    assert.equal(pendingLines, file.name === 'sample-rewards-card-part-2.csv' ? data.pending.length : 0);
  }
  assert.ok(data.pending.every((p) => !rows.some((row) => row.date === p.date && row.description === p.description && row.amount_cents === p.amount_cents)));
});

test('cents print without rounding', () => {
  assert.equal(centsToDecimal(0), '0.00');
  assert.equal(centsToDecimal(5), '0.05');
  assert.equal(centsToDecimal(145000), '1450.00');
  assert.throws(() => centsToDecimal(1.5));
});

test('today is worked out in Puerto Rico time, not UTC', () => {
  assert.equal(todayInAppTimeZone(new Date('2026-12-17T03:30:00Z')), '2026-12-16');
  assert.equal(todayInAppTimeZone(new Date('2026-12-17T04:30:00Z')), '2026-12-17');
});

/**
 * @param {string} decimal `-12.34`
 * @returns {number} cents
 */
function toCents(decimal) {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(decimal);
  assert.ok(match, `not a decimal: ${decimal}`);
  return (match[1] ? -1 : 1) * (Number(match[2]) * 100 + Number(match[3]));
}
