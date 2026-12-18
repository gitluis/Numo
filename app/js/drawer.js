// @ts-check
// The one shared drawer: every add and edit form in the app opens here.

/** @type {HTMLElement | null} */
let returnFocusTo = null;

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
  /** @type {HTMLElement} */ (drawer.querySelector('.drawer-close')).focus();
  return { body, footer };
}

/** Closes the drawer and returns focus to what opened it. */
export function closeDrawer() {
  const { drawer, scrim } = parts();
  if (drawer.hidden) return;
  drawer.classList.remove('is-open');
  drawer.hidden = true;
  scrim.hidden = true;
  returnFocusTo?.focus();
  returnFocusTo = null;
}

/** Wires the close button, the scrim and the Escape key. Call once after the shell renders. */
export function wireDrawer() {
  const { drawer, scrim } = parts();
  /** @type {HTMLElement} */ (drawer.querySelector('.drawer-close')).addEventListener('click', closeDrawer);
  scrim.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDrawer();
  });
}
