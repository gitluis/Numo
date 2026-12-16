// @ts-check
// Plain calendar dates as `YYYY-MM-DD` strings, for the synthetic sample data.
// Dates carry no time zone: "today" is worked out once, in Puerto Rico time, and
// everything else counts whole days from it, so the data never shifts by a day.

/** The time zone the app's dates are in. */
export const APP_TIME_ZONE = 'America/Puerto_Rico';

/**
 * Today's date in the app's time zone.
 * @param {Date} [now]
 * @returns {string} `YYYY-MM-DD`
 */
export function todayInAppTimeZone(now = new Date()) {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIME_ZONE }).format(now);
}

/**
 * @param {string} date `YYYY-MM-DD`
 * @returns {{ year: number, month: number, day: number }} month counts from 1
 */
export function parts(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new TypeError(`Not a YYYY-MM-DD date: ${date}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/**
 * @param {number} year
 * @param {number} month 1 to 12
 * @param {number} day
 * @returns {string} `YYYY-MM-DD`
 */
export function dateOf(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * @param {number} year
 * @param {number} month 1 to 12
 * @returns {number}
 */
export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * The date `days` after `date` (before, when negative).
 * @param {string} date
 * @param {number} days
 * @returns {string}
 */
export function addDays(date, days) {
  const { year, month, day } = parts(date);
  const moved = new Date(Date.UTC(year, month - 1, day + days));
  return dateOf(moved.getUTCFullYear(), moved.getUTCMonth() + 1, moved.getUTCDate());
}

/**
 * A calendar month, with the day clamped to its last day: day 31 of February is
 * February 28 or 29.
 * @typedef {object} Month
 * @property {number} year
 * @property {number} month 1 to 12
 * @property {(day: number) => string} on The date of that day in this month, clamped.
 * @property {string} first
 * @property {string} last
 */

/**
 * @param {number} year
 * @param {number} month 1 to 12
 * @returns {Month}
 */
export function monthOf(year, month) {
  const length = daysInMonth(year, month);
  return {
    year,
    month,
    on: (day) => dateOf(year, month, Math.min(Math.max(day, 1), length)),
    first: dateOf(year, month, 1),
    last: dateOf(year, month, length),
  };
}

/**
 * Every month from `count` months before `today`'s month through `today`'s month:
 * `count` full months, then the current, partial one.
 * @param {string} today
 * @param {number} count
 * @returns {Month[]}
 */
export function monthsEndingIn(today, count) {
  const { year, month } = parts(today);
  /** @type {Month[]} */
  const months = [];
  for (let back = count; back >= 0; back -= 1) {
    const index = year * 12 + (month - 1) - back;
    months.push(monthOf(Math.floor(index / 12), (index % 12) + 1));
  }
  return months;
}

/**
 * `YYYY-MM-DD` as `MM/DD/YYYY`.
 * @param {string} date
 * @returns {string}
 */
export function toUsDate(date) {
  const { year, month, day } = parts(date);
  return `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}/${year}`;
}
