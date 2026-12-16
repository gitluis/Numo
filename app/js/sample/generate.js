// @ts-check
// The synthetic sample dataset that staging, local checkouts and tests run on.
// Everything here is invented: generic account names, made-up merchants, no bank
// or real company names. It never loads on numodash.com.
//
// The same seed and the same "today" always give exactly the same data, IDs
// included. Money is whole cents: negative is money out, positive is money in,
// for every account. A card's negative balance is what it owes.
import { addDays, monthsEndingIn, parts } from './calendar.js';
import { seededRandom } from './random.js';

/** Months of history before the current month. */
export const SAMPLE_MONTHS = Object.freeze({ standard: 24, speed: 48 });

/** The seed everyone uses, so every PR folder shows the same data. */
export const SAMPLE_SEED = 20261216;

/**
 * The transaction types in the data model.
 * @typedef {'income' | 'debit' | 'subscription' | 'credit' | 'transfer_out' | 'transfer_in' | 'payment'} TransactionType
 */

/**
 * Why a row waits for review, or null.
 * @typedef {'looks_identical' | 'one_side_only' | 'ambiguous_pair' | 'uncategorised' | null} ReviewReason
 */

/**
 * @typedef {object} SampleAccount
 * @property {string} id
 * @property {string} name
 * @property {'checking' | 'savings' | 'card'} kind
 * @property {number} start_balance_cents cents; a card's is negative when it owes.
 * @property {string} start_date
 * @property {string | null} last4
 * @property {string | null} closed_on
 * @property {number | null} credit_limit_cents cents; cards only.
 * @property {number | null} statement_day
 * @property {number | null} due_day
 */

/**
 * @typedef {object} SampleTransaction
 * @property {string} id
 * @property {string} account_id
 * @property {string | null} category_id
 * @property {string | null} import_id
 * @property {string | null} pair_id
 * @property {string} date
 * @property {string} description
 * @property {TransactionType} type
 * @property {number} amount_cents cents; negative is money out.
 * @property {boolean} is_bill
 * @property {string | null} fingerprint
 * @property {string[]} edited_fields
 * @property {Record<string, unknown> | null} imported_values
 * @property {string | null} original_row
 * @property {ReviewReason} review
 */

/**
 * A row a bank file still marks as pending. It appears only in the pending CSV
 * layout, never in the stores: an import skips and counts it.
 * @typedef {object} PendingRow
 * @property {string} account_id
 * @property {string} date
 * @property {string} description
 * @property {number} amount_cents cents
 */

/**
 * @typedef {object} SampleStores
 * @property {SampleAccount[]} accounts
 * @property {{ id: string, account_id: string, start_balance_cents: number, start_date: string, saved_at: string }[]} starting_balance_history
 * @property {{ id: string, name: string, colour: string | null }[]} categories
 * @property {{ id: string, category_id: string, match_text: string, type: TransactionType | 'bill' | null, created_at: string }[]} categorization_rules
 * @property {SampleTransaction[]} transactions
 * @property {{ id: string, category_id: string, period: 'monthly' | 'custom', start_date: string, end_date: string, target_cents: number }[]} budgets
 * @property {{ id: string, account_id: string, name: string, target_cents: number, saved_cents: number, monthly_cents: number }[]} savings_buckets
 * @property {{ id: string, account_id: string | null, name: string, balance_cents: number | null, apr: number, min_cents: number }[]} debts
 */

/**
 * @typedef {object} SampleData
 * @property {string} today
 * @property {string} start The first day the data covers.
 * @property {number} months
 * @property {number} seed
 * @property {SampleStores} stores Records in the stores' own shape, without updated_at and deleted_on, which the storage layer sets.
 * @property {PendingRow[]} pending
 */

/**
 * Category colours from the design's Core tab. Income, Transfer and Payment never
 * appear in spending charts, so they have none.
 * @type {readonly (readonly [string, string | null])[]}
 */
const CATEGORIES = [
  ['Housing', '#4f46e5'],
  ['Utilities', '#0284c7'],
  ['Groceries', '#0d9488'],
  ['Dining', '#d97706'],
  ['Transport', '#7c3aed'],
  ['Shopping', '#be185d'],
  ['Health', '#15803d'],
  ['Entertainment', '#c2410c'],
  ['Insurance', '#3730a3'],
  ['Debt', '#dc2626'],
  ['Travel', '#0369a1'],
  ['Software', '#6d28d9'],
  ['Cash', '#94a3b8'],
  ['Income', null],
  ['Transfer', null],
  ['Payment', null],
];

/**
 * Monthly budget targets, in cents, and the month (counted from the first) from
 * which a changed target applies.
 * @type {Readonly<Record<string, { cents: number, changes?: { from: number, cents: number }[] }>>}
 */
const BUDGETS = {
  Housing: { cents: 145000 },
  Utilities: { cents: 30000 },
  Groceries: { cents: 60000, changes: [{ from: 12, cents: 65000 }] },
  Dining: { cents: 30000, changes: [{ from: 18, cents: 25000 }] },
  Transport: { cents: 25000 },
  Shopping: { cents: 30000, changes: [{ from: 6, cents: 35000 }] },
  Health: { cents: 8000 },
  Entertainment: { cents: 9000 },
  Insurance: { cents: 15000 },
  Debt: { cents: 39000 },
  Travel: { cents: 20000 },
  Software: { cents: 6000 },
  Cash: { cents: 12000 },
};

/**
 * Every description the generator writes starts with one of these, so tests can
 * prove no real bank or company name slips in.
 */
export const DESCRIPTION_STEMS = Object.freeze([
  'PAYROLL DEPOSIT', 'SAVINGS INTEREST', 'FREELANCE PAYMENT', 'RENT PAYMENT', 'AUTO INSURANCE',
  'ELECTRIC UTILITY', 'WATER UTILITY', 'INTERNET SERVICE', 'MOBILE PHONE PLAN', 'CAR LOAN PAYMENT',
  'ANNUAL MEMBERSHIP', 'GYM MEMBERSHIP', 'VIDEO STREAMING', 'MUSIC STREAMING', 'CLOUD STORAGE',
  'MAIN ST SUPERMARKET', 'CORNER CAFE', 'HARBOR GRILL', 'NOODLE HOUSE', 'GAS STATION', 'CITY TRANSIT',
  'ONLINE STORE', 'HOME GOODS', 'CITY PHARMACY', 'MOVIE THEATER', 'ATM WITHDRAWAL', 'HILLTOP HOTEL',
  'AIRLINE TICKET', 'TRANSFER TO SAVINGS', 'TRANSFER FROM CHECKING', 'TRANSFER TO CHECKING',
  'TRANSFER FROM SAVINGS', 'TRANSFER FROM OLD SAVINGS', 'TRANSFER TO SAVINGS FROM OLD',
  'PAYMENT TO CARD', 'PAYMENT THANK YOU', 'HARBOR ST', 'NORTHSIDE CLINIC',
]);

/**
 * Builds the whole sample dataset.
 * @param {{ today: string, months?: number, seed?: number }} options
 *   `today` is the last day the data reaches, `YYYY-MM-DD`, in Puerto Rico time.
 * @returns {SampleData}
 */
export function generateSampleData({ today, months = SAMPLE_MONTHS.standard, seed = SAMPLE_SEED }) {
  parts(today);
  if (!Number.isInteger(months) || months < 12) throw new RangeError('The sample needs at least 12 months');
  const random = seededRandom(seed);
  const calendar = monthsEndingIn(today, months);
  const start = calendar[0].first;
  const noon = (/** @type {string} */ date) => `${date}T16:00:00.000Z`;

  // Categories and rules.
  const categories = CATEGORIES.map(([name, colour]) => ({ id: `sample-category-${slug(name)}`, name, colour }));
  const category = (/** @type {string} */ name) => `sample-category-${slug(name)}`;
  /** @type {SampleStores['categorization_rules']} */
  const categorization_rules = [
    ['MAIN ST SUPERMARKET', 'Groceries', null],
    ['CORNER CAFE', 'Dining', null],
    ['HARBOR GRILL', 'Dining', null],
    ['GAS STATION', 'Transport', null],
    ['RENT PAYMENT', 'Housing', 'bill'],
    ['ELECTRIC UTILITY', 'Utilities', 'bill'],
    ['TRANSFER TO SAVINGS', 'Transfer', 'transfer_out'],
    ['PAYMENT THANK YOU', 'Payment', 'payment'],
  ].map(([match_text, name, type], index) => ({
    id: `sample-rule-${index + 1}`,
    category_id: category(/** @type {string} */ (name)),
    match_text: /** @type {string} */ (match_text),
    type: /** @type {TransactionType | 'bill' | null} */ (type),
    created_at: noon(addDays(start, index)),
  }));

  // Accounts. Travel card starts partway; Old savings closes partway.
  const travelStart = calendar[months - 8].first;
  const oldSavingsClose = calendar[5].last;
  /** @type {SampleAccount[]} */
  const accounts = [
    account('checking', 'Checking', 'checking', 320000, start, '0421'),
    account('savings', 'Savings', 'savings', 730000, start, '7730'),
    { ...account('old-savings', 'Old savings', 'savings', 120000, start, null), closed_on: oldSavingsClose },
    { ...account('rewards-card', 'Rewards card', 'card', -64000, start, '1188'), credit_limit_cents: 500000, statement_day: 24, due_day: 25 },
    { ...account('travel-card', 'Travel card', 'card', 0, travelStart, '5602'), credit_limit_cents: 300000, statement_day: 18, due_day: 20 },
  ];
  const id = (/** @type {string} */ key) => `sample-account-${key}`;
  const starting_balance_history = [
    { id: 'sample-start-1', account_id: id('checking'), start_balance_cents: 315000, start_date: start, saved_at: noon(start) },
    { id: 'sample-start-2', account_id: id('checking'), start_balance_cents: 320000, start_date: start, saved_at: noon(addDays(start, 7)) },
    { id: 'sample-start-3', account_id: id('savings'), start_balance_cents: 730000, start_date: start, saved_at: noon(start) },
    { id: 'sample-start-4', account_id: id('old-savings'), start_balance_cents: 120000, start_date: start, saved_at: noon(start) },
    { id: 'sample-start-5', account_id: id('rewards-card'), start_balance_cents: -64000, start_date: start, saved_at: noon(start) },
    { id: 'sample-start-6', account_id: id('travel-card'), start_balance_cents: 0, start_date: travelStart, saved_at: noon(travelStart) },
  ];

  // Transactions.
  /** @type {SampleTransaction[]} */
  const transactions = [];
  let counter = 0;
  /**
   * @param {string} accountKey
   * @param {string} date
   * @param {string} description
   * @param {TransactionType} type
   * @param {number} amount_cents cents
   * @param {string | null} categoryName
   * @param {{ is_bill?: boolean, review?: ReviewReason }} [extra]
   * @returns {SampleTransaction | null} null when the date is after today.
   */
  const add = (accountKey, date, description, type, amount_cents, categoryName, extra = {}) => {
    if (date > today || date < start) return null;
    counter += 1;
    /** @type {SampleTransaction} */
    const row = {
      id: `sample-transaction-${String(counter).padStart(5, '0')}`,
      account_id: id(accountKey),
      category_id: categoryName ? category(categoryName) : null,
      import_id: null,
      pair_id: null,
      date,
      description,
      type,
      amount_cents,
      is_bill: extra.is_bill ?? false,
      fingerprint: null,
      edited_fields: [],
      imported_values: null,
      original_row: null,
      review: extra.review ?? null,
    };
    transactions.push(row);
    return row;
  };
  /**
   * Two legs that net to zero, paired with each other.
   * @param {{ from: string, to: string, date: string, toDate?: string, cents: number, out: string, in: string, kind: 'transfer' | 'payment' }} move
   */
  const pair = (move) => {
    const isPayment = move.kind === 'payment';
    const outLeg = add(move.from, move.date, move.out, isPayment ? 'payment' : 'transfer_out', -move.cents, isPayment ? 'Payment' : 'Transfer');
    const inLeg = add(move.to, move.toDate ?? move.date, move.in, isPayment ? 'payment' : 'transfer_in', move.cents, isPayment ? 'Payment' : 'Transfer');
    if (outLeg && inLeg) {
      outLeg.pair_id = inLeg.id;
      inLeg.pair_id = outLeg.id;
    } else {
      // A leg past today: keep neither, so every pair in the data is whole.
      for (const leg of [outLeg, inLeg]) if (leg) transactions.splice(transactions.indexOf(leg), 1);
    }
  };

  const freelanceMonth = Math.floor(months / 3);
  const cloudCancelledFrom = months - 10;
  const yearlyBillMonth = 3; // March, each year
  const travelIndex = months - 8;

  calendar.forEach((month, index) => {
    const december = month.month === 12;

    // Income.
    add('checking', month.on(15), 'PAYROLL DEPOSIT', 'income', 260000, 'Income');
    add('checking', month.last, 'PAYROLL DEPOSIT', 'income', 260000, 'Income');
    add('savings', month.last, 'SAVINGS INTEREST', 'income', random.int(1800, 3600), 'Income');
    if (index === freelanceMonth) add('checking', month.on(9), 'FREELANCE PAYMENT', 'income', 85000, 'Income');

    // Bills, from Checking and the Rewards card.
    add('checking', month.on(1), 'RENT PAYMENT', 'debit', -145000, 'Housing', { is_bill: true });
    add('checking', month.on(5), 'AUTO INSURANCE', 'debit', -14200, 'Insurance', { is_bill: true });
    add('checking', month.on(8), 'ELECTRIC UTILITY', 'debit', -random.int(8800, 16400), 'Utilities', { is_bill: true });
    if (index % 2 === 0) add('checking', month.on(12), 'WATER UTILITY', 'debit', -random.int(3400, 4200), 'Utilities', { is_bill: true });
    add('checking', month.on(10), 'CAR LOAN PAYMENT', 'debit', -38900, 'Debt', { is_bill: true });
    add('rewards-card', month.on(18), 'INTERNET SERVICE', 'debit', -6500, 'Utilities', { is_bill: true });
    add('rewards-card', month.on(20), 'MOBILE PHONE PLAN', 'debit', -5500, 'Utilities', { is_bill: true });
    if (month.month === yearlyBillMonth) add('rewards-card', month.on(14), 'ANNUAL MEMBERSHIP', 'debit', -9900, 'Entertainment', { is_bill: true });

    // Subscriptions. The video price rises every June; cloud storage is cancelled partway.
    add('rewards-card', month.on(3), 'GYM MEMBERSHIP', 'subscription', -4000, 'Health');
    const videoRises = calendar.slice(0, index + 1).filter((m) => m.month === 6).length;
    add('rewards-card', month.on(7), 'VIDEO STREAMING', 'subscription', -(1549 + 150 * videoRises), 'Entertainment');
    add('rewards-card', month.on(11), 'MUSIC STREAMING', 'subscription', -1099, 'Software');
    if (index < cloudCancelledFrom) add('rewards-card', month.on(22), 'CLOUD STORAGE', 'subscription', -299, 'Software');

    // Everyday spending on the Rewards card, more of it in December.
    const busy = december ? 2 : 1;
    for (let n = 0; n < 11; n += 1) add('rewards-card', month.on(1 + random.int(0, 27)), 'MAIN ST SUPERMARKET', 'debit', -random.int(2400, 9800), 'Groceries');
    for (let n = 0; n < 24; n += 1) add('rewards-card', month.on(1 + random.int(0, 27)), 'CORNER CAFE', 'debit', -random.int(350, 950), 'Dining');
    for (let n = 0; n < 8; n += 1) add('rewards-card', month.on(1 + random.int(0, 27)), random.pick(['HARBOR GRILL', 'NOODLE HOUSE']), 'debit', -random.int(1800, 5400), 'Dining');
    for (let n = 0; n < 6; n += 1) add('rewards-card', month.on(1 + random.int(0, 27)), 'GAS STATION', 'debit', -random.int(3200, 5800), 'Transport');
    for (let n = 0; n < 18; n += 1) add('rewards-card', month.on(1 + random.int(0, 27)), 'CITY TRANSIT', 'debit', -275, 'Transport');
    for (let n = 0; n < 7 * busy; n += 1) add('rewards-card', month.on(1 + random.int(0, 27)), random.pick(['ONLINE STORE', 'HOME GOODS']), 'debit', -random.int(1500, 8900), 'Shopping');
    add('rewards-card', month.on(1 + random.int(0, 27)), 'CITY PHARMACY', 'debit', -random.int(900, 3800), 'Health');
    if (index % 2 === 1) add('rewards-card', month.on(1 + random.int(0, 27)), 'MOVIE THEATER', 'debit', -random.int(1400, 3200), 'Entertainment');
    for (let n = 0; n < 2; n += 1) add('checking', month.on(1 + random.int(0, 27)), 'ATM WITHDRAWAL', 'debit', -random.pick([4000, 6000, 8000]), 'Cash');

    // Moving money: Checking to Savings every month, the card paid off on the 25th.
    pair({ from: 'checking', to: 'savings', date: month.on(16), cents: 40000, out: 'TRANSFER TO SAVINGS', in: 'TRANSFER FROM CHECKING', kind: 'transfer' });
    if (index === 4) {
      // The one pair whose legs land two days apart.
      pair({ from: 'checking', to: 'savings', date: month.on(26), toDate: month.on(28), cents: 25000, out: 'TRANSFER TO SAVINGS', in: 'TRANSFER FROM CHECKING', kind: 'transfer' });
    }
    if (index === 5) {
      pair({ from: 'old-savings', to: 'savings', date: month.on(15), cents: 120000, out: 'TRANSFER TO SAVINGS FROM OLD', in: 'TRANSFER FROM OLD SAVINGS', kind: 'transfer' });
    }
    const owed = index === 0 ? 64000 : -sumFor(transactions, id('rewards-card'), calendar[index - 1].first, calendar[index - 1].last, (row) => row.type !== 'payment');
    if (owed > 0) pair({ from: 'checking', to: 'rewards-card', date: month.on(25), cents: owed, out: 'PAYMENT TO CARD', in: 'PAYMENT THANK YOU', kind: 'payment' });

    // The Travel card: two rows before its starting date (not counted), one on it,
    // a hotel refunded in full, then paid with $25.00 too much, so it ends in credit.
    if (index === travelIndex - 1) {
      add('travel-card', month.on(26), 'AIRLINE TICKET', 'debit', -32800, 'Travel');
      add('travel-card', month.on(27), 'HILLTOP HOTEL', 'debit', -18900, 'Travel');
    }
    if (index === travelIndex) {
      add('travel-card', month.first, 'AIRLINE TICKET', 'debit', -41200, 'Travel');
      add('travel-card', month.on(12), 'HILLTOP HOTEL', 'debit', -26400, 'Travel');
      add('travel-card', month.on(19), 'HILLTOP HOTEL', 'credit', 26400, 'Travel');
      add('travel-card', month.on(21), 'NOODLE HOUSE', 'debit', -3600, 'Dining');
    }
    if (index === travelIndex + 1) {
      // A partial refund, in its spending category.
      add('rewards-card', month.on(6), 'ONLINE STORE', 'debit', -12000, 'Shopping');
      add('rewards-card', month.on(13), 'ONLINE STORE', 'credit', 4500, 'Shopping');
    }
    if (index === travelIndex + 2) {
      const travelOwed = -sumFor(transactions, id('travel-card'), travelStart, month.last, () => true);
      pair({ from: 'checking', to: 'travel-card', date: month.on(20), cents: travelOwed + 2500, out: 'PAYMENT TO CARD', in: 'PAYMENT THANK YOU', kind: 'payment' });
    }
  });

  // The review cases, in the last few weeks so they wait in Review.
  const recent = (/** @type {number} */ back) => addDays(today, -back);
  add('checking', recent(9), 'TRANSFER TO SAVINGS', 'transfer_out', -30000, 'Transfer', { review: 'one_side_only' });
  add('checking', recent(6), 'PAYMENT TO CARD', 'payment', -15000, 'Payment', { review: 'ambiguous_pair' });
  add('rewards-card', recent(6), 'PAYMENT THANK YOU', 'payment', 15000, 'Payment', { review: 'ambiguous_pair' });
  add('rewards-card', recent(5), 'PAYMENT THANK YOU', 'payment', 15000, 'Payment', { review: 'ambiguous_pair' });
  add('rewards-card', recent(4), 'CORNER CAFE', 'debit', -450, 'Dining', { review: 'looks_identical' });
  add('rewards-card', recent(4), 'CORNER CAFE', 'debit', -450, 'Dining', { review: 'looks_identical' });
  add('rewards-card', recent(3), 'HARBOR ST 0042', 'debit', -1820, null, { review: 'uncategorised' });
  add('checking', recent(1), 'NORTHSIDE CLINIC', 'debit', -4000, null, { review: 'uncategorised' });

  // Buckets on Savings. A withdrawal on the last day before today leaves the account
  // $300.00 short of its named buckets, so the over-assigned case shows.
  /** @type {SampleStores['savings_buckets']} */
  const savings_buckets = [
    ['emergency-fund', 'Emergency fund', 1000000, 600000, 25000],
    ['vacation', 'Vacation', 300000, 180000, 15000],
    ['new-laptop', 'New laptop', 180000, 90000, 10000],
    ['car-maintenance', 'Car maintenance', 120000, 60000, 5000],
  ].map(([key, name, target, saved, monthly]) => ({
    id: `sample-bucket-${key}`,
    account_id: id('savings'),
    name: /** @type {string} */ (name),
    target_cents: /** @type {number} */ (target),
    saved_cents: /** @type {number} */ (saved),
    monthly_cents: /** @type {number} */ (monthly),
  }));
  const inBuckets = savings_buckets.reduce((sum, bucket) => sum + bucket.saved_cents, 0);
  const savingsNow = 730000 + sumFor(transactions, id('savings'), start, today, () => true);
  const withdrawal = savingsNow - (inBuckets - 30000);
  if (withdrawal > 0) {
    pair({ from: 'savings', to: 'checking', date: recent(2), cents: withdrawal, out: 'TRANSFER TO CHECKING', in: 'TRANSFER FROM SAVINGS', kind: 'transfer' });
  }

  transactions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));

  // Budgets: one per category per month, monthly.
  /** @type {SampleStores['budgets']} */
  const budgets = [];
  calendar.forEach((month, index) => {
    for (const [name, rule] of Object.entries(BUDGETS)) {
      const change = (rule.changes ?? []).filter((c) => index >= c.from).at(-1);
      budgets.push({
        id: `sample-budget-${month.first.slice(0, 7)}-${slug(name)}`,
        category_id: category(name),
        period: 'monthly',
        start_date: month.first,
        end_date: month.last,
        target_cents: change ? change.cents : rule.cents,
      });
    }
  });

  /** @type {SampleStores['debts']} */
  const debts = [
    { id: 'sample-debt-car-loan', account_id: null, name: 'Car loan', balance_cents: 1240000, apr: 6.9, min_cents: 38900 },
    { id: 'sample-debt-student-loan', account_id: null, name: 'Student loan', balance_cents: 1875000, apr: 4.5, min_cents: 21000 },
    { id: 'sample-debt-rewards-card', account_id: id('rewards-card'), name: 'Rewards card', balance_cents: null, apr: 24.9, min_cents: 3500 },
  ];

  // Rows still pending at the bank: only in the pending CSV layout.
  /** @type {PendingRow[]} */
  const pending = [
    { account_id: id('rewards-card'), date: today, description: 'CORNER CAFE', amount_cents: -525 },
    { account_id: id('rewards-card'), date: today, description: 'GAS STATION', amount_cents: -4410 },
    { account_id: id('rewards-card'), date: addDays(today, -1), description: 'ONLINE STORE', amount_cents: -2399 },
  ];

  return {
    today,
    start,
    months,
    seed,
    stores: { accounts, starting_balance_history, categories, categorization_rules, transactions, budgets, savings_buckets, debts },
    pending,
  };
}

/**
 * @param {string} key
 * @param {string} name
 * @param {SampleAccount['kind']} kind
 * @param {number} start_balance_cents cents
 * @param {string} start_date
 * @param {string | null} last4
 * @returns {SampleAccount}
 */
function account(key, name, kind, start_balance_cents, start_date, last4) {
  return {
    id: `sample-account-${key}`,
    name,
    kind,
    start_balance_cents,
    start_date,
    last4,
    closed_on: null,
    credit_limit_cents: null,
    statement_day: null,
    due_day: null,
  };
}

/**
 * The sum of an account's transactions between two dates, both included.
 * @param {SampleTransaction[]} rows
 * @param {string} accountId
 * @param {string} from
 * @param {string} to
 * @param {(row: SampleTransaction) => boolean} keep
 * @returns {number} cents
 */
function sumFor(rows, accountId, from, to, keep) {
  let cents = 0;
  for (const row of rows) {
    if (row.account_id === accountId && row.date >= from && row.date <= to && keep(row)) cents += row.amount_cents;
  }
  return cents;
}

/**
 * @param {string} name
 * @returns {string}
 */
function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}
