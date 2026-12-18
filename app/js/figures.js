// @ts-check
// Figures: every amount, date and calculated value the app shows is marked
// where it is formatted, so staging's Edit panel knows one without guessing and
// never offers to reword it. The mark changes nothing on numodash.com.
import { escapeHtml } from './dom.js';

/** The attribute that marks a figure. */
export const FIGURE_ATTRIBUTE = 'data-figure';

/**
 * A formatted figure as HTML, marked: `<span data-figure>$1,240.00</span>`.
 * Use it wherever a page writes an amount, a date or a calculated value.
 * @param {string} formatted  the figure as it is shown, already formatted
 * @returns {string}
 */
export function figureHtml(formatted) {
  return `<span ${FIGURE_ATTRIBUTE}>${escapeHtml(formatted)}</span>`;
}

/**
 * Marks an element that shows a figure, for figures set with textContent.
 * @template {Element} T
 * @param {T} el
 * @returns {T}
 */
export function markFigure(el) {
  el.setAttribute(FIGURE_ATTRIBUTE, '');
  return el;
}
