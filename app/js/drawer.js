// @ts-check
// The one shared drawer: every add and edit form in the app opens here.
// While it's open, everything behind it is inert, and Tab and Shift+Tab move
// through the drawer's own controls only, wrapping at both ends.

/** @type {HTMLElement | null} */
let returnFocusTo = null;

/** What can take focus inside the drawer, in the page's order. */
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * The drawer's controls that can take focus right now, in order.
 * @param {HTMLElement} drawer
 * @returns {HTMLElement[]}
 */
function focusablesIn(drawer) {
  return /** @type {HTMLElement[]} */ ([...drawer.querySelectorAll(FOCUSABLE)]).filter(
    (el) => !el.closest('[hidden]') && el.getClientRects().length > 0,
  );
}

/**
 * Makes everything beside the drawer and its scrim inert, or live again.
 * @param {HTMLElement} drawer
 * @param {HTMLElement} scrim
 * @param {boolean} inert
 */
function setBackgroundInert(drawer, scrim, inert) {
  const parent = drawer.parentElement;
  if (!parent) return;
  for (const el of /** @type {HTMLElement[]} */ ([...parent.children])) {
    if (el !== drawer && el !== scrim) el.inert = inert;
  }
}

function parts() {
  const drawer = /** @type {HTMLElement} */ (document.querySelector('.drawer'));
  const scrim = /** @type {HTMLElement} */ (document.querySelector('.scrim'));
  return { drawer, scrim };
}

/**
 * Opens the drawer with a title. The caller fills its body and footer.
 * @param {string} title
 * @returns {{ body: HTMLElement, footer: HTMLElement }}
 */
export function openDrawer(title) {
  const { drawer, scrim } = parts();
  returnFocusTo = /** @type {HTMLElement | null} */ (document.activeElement);
  /** @type {HTMLElement} */ (drawer.querySelector('.drawer-title')).textContent = title;
  const body = /** @type {HTMLElement} */ (drawer.querySelector('.drawer-body'));
  const footer = /** @type {HTMLElement} */ (drawer.querySelector('.drawer-footer'));
  body.replaceChildren();
  footer.replaceChildren();
  scrim.hidden = false;
  drawer.hidden = false;
  drawer.classList.add('is-open');
  setBackgroundInert(drawer, scrim, true);
  /** @type {HTMLElement} */ (drawer.querySelector('.drawer-close')).focus();
  return { body, footer };
}

/** Closes the drawer and returns focus to what opened it. */
export function closeDrawer() {
  const { drawer, scrim } = parts();
  if (drawer.hidden) return;
  setBackgroundInert(drawer, scrim, false);
  drawer.classList.remove('is-open');
  drawer.hidden = true;
  scrim.hidden = true;
  returnFocusTo?.focus();
  returnFocusTo = null;
}

/**
 * Moves focus to the drawer's next or previous control, wrapping at both ends.
 * Every Tab is handled here, so all browsers step through the same controls.
 * @param {HTMLElement} drawer
 * @param {boolean} backwards
 */
function cycleFocus(drawer, backwards) {
  const items = focusablesIn(drawer);
  if (items.length === 0) return;
  const at = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
  const next = at === -1 ? (backwards ? items.length - 1 : 0) : (at + (backwards ? -1 : 1) + items.length) % items.length;
  items[next].focus();
}

/** Wires the close button, the scrim, Escape and Tab. Call once after the shell renders. */
export function wireDrawer() {
  const { drawer, scrim } = parts();
  /** @type {HTMLElement} */ (drawer.querySelector('.drawer-close')).addEventListener('click', closeDrawer);
  scrim.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (event) => {
    if (drawer.hidden) return;
    if (event.key === 'Escape') {
      closeDrawer();
    } else if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      cycleFocus(drawer, event.shiftKey);
    }
  });
}
