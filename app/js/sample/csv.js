// @ts-check
// The sample transactions as the CSV files a bank might export, in two layouts and
// over overlapping periods, to test the mapping setup and duplicate checks.
//   signed:  Date,Description,Amount             MM/DD/YYYY, one signed amount
//   split:    Posted Date,Details,Debit,Credit,Status   YYYY-MM-DD, money out and in
//            apart, a header with a leading space, and pending rows marked Pending.
import { toUsDate } from './calendar.js';

/** @typedef {import('./generate.js').SampleData} SampleData */

/**
 * @typedef {object} SampleCsvFile
 * @property {string} name A file name with no account digits.
 * @property {string} account_id
 * @property {'signed' | 'split'} layout
 * @property {string} from First date covered.
 * @property {string} to Last date covered.
 * @property {string} text
 */

/**
 * Cents as a plain decimal, worked out in whole numbers so nothing rounds.
 * @param {number} cents cents, zero or more
 * @returns {string}
 */
export function centsToDecimal(cents) {
  if (!Number.isInteger(cents) || cents < 0) throw new RangeError(`Not whole, non-negative cents: ${cents}`);
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

/**
 * @param {string} value
 * @returns {string}
 */
function field(value) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * The CSV files for the sample data: Checking in the signed layout and the Rewards
 * card in the split layout, each as two files whose periods overlap by about three
 * months. The second Rewards card file ends with the rows still pending.
 * @param {SampleData} data
 * @returns {SampleCsvFile[]}
 */
export function sampleCsvFiles(data) {
  const dates = [...new Set(data.stores.transactions.map((row) => row.date))].sort();
  const firstDate = data.start;
  const lastDate = data.today;
  const middle = dates[Math.floor(dates.length / 2)];
  const overlapStart = dates[Math.max(0, Math.floor(dates.length / 2) - Math.floor(dates.length / 8))];
  /** @type {SampleCsvFile[]} */
  const files = [];
  for (const [key, layout] of /** @type {const} */ ([['checking', 'signed'], ['rewards-card', 'split']])) {
    const accountId = `sample-account-${key}`;
    const periods = [
      { part: 1, from: firstDate, to: middle },
      { part: 2, from: overlapStart, to: lastDate },
    ];
    for (const period of periods) {
      const rows = data.stores.transactions.filter(
        (row) => row.account_id === accountId && row.date >= period.from && row.date <= period.to,
      );
      const pending = layout === 'split' && period.part === 2
        ? data.pending.filter((row) => row.account_id === accountId)
        : [];
      const lines = layout === 'signed'
        ? [
            'Date,Description,Amount',
            ...rows.map((row) => [toUsDate(row.date), field(row.description), (row.amount_cents < 0 ? '-' : '') + centsToDecimal(Math.abs(row.amount_cents))].join(',')),
          ]
        : [
            ' Posted Date,Details,Debit,Credit,Status',
            ...rows.map((row) => splitLine(row.date, row.description, row.amount_cents, 'Posted')),
            ...pending.map((row) => splitLine(row.date, row.description, row.amount_cents, 'Pending')),
          ];
      files.push({
        name: `sample-${key}-part-${period.part}.csv`,
        account_id: accountId,
        layout,
        from: period.from,
        to: period.to,
        text: `${lines.join('\n')}\n`,
      });
    }
  }
  return files;
}

/**
 * @param {string} date
 * @param {string} description
 * @param {number} amountCents cents; negative is money out.
 * @param {'Posted' | 'Pending'} status
 * @returns {string}
 */
function splitLine(date, description, amountCents, status) {
  const debit = amountCents < 0 ? centsToDecimal(-amountCents) : '';
  const credit = amountCents > 0 ? centsToDecimal(amountCents) : '';
  return [date, field(description), debit, credit, status].join(',');
}
