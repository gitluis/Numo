// @ts-check
// The frame every page sits in: the app bar, the page column and the drawer.
import { APP_NAME } from './config.js';
import { escapeHtml } from './dom.js';
import { ENVIRONMENT_LABEL } from './environment.js';

/** @typedef {{ id: string, label: string }} NavItem */

/** Pages in the nav, in order. Others are added as they are built. */
/** @type {NavItem[]} */
export const NAV = [{ id: 'accounts', label: 'Accounts' }];

const LOGO = `<svg class="brand-tile" viewBox="0 0 48 48" width="30" height="30" aria-hidden="true" focusable="false">
  <rect class="brand-tile-bg" width="48" height="48" rx="14.4"/>
  <path class="brand-tile-mark" d="M15 34V15M15 24a9 9 0 0 1 18 0V34"/>
</svg>`;

/**
 * Renders the app bar and an empty page column into the root element.
 * @param {HTMLElement} root
 * @param {{ active: string, environment: import('./environment.js').Environment, pullRequest: number | null }} options
 */
export function renderShell(root, { active, environment, pullRequest }) {
  const base = ENVIRONMENT_LABEL[environment];
  const envLabel = base && environment === 'staging' && pullRequest !== null ? `${base} · PR ${pullRequest}` : base;
  const navLinks = NAV.map((item) => {
    const current = item.id === active;
    return `<a class="nav-link${current ? ' is-active' : ''}" href="#${escapeHtml(item.id)}"${current ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`;
  }).join('');

  root.innerHTML = `
    <header class="app-bar">
      <div class="app-bar-left">
        <a class="brand" href="#${escapeHtml(NAV[0].id)}">${LOGO}<span class="brand-name">${escapeHtml(APP_NAME)}</span></a>
        ${envLabel ? `<span class="env-pill">${escapeHtml(envLabel)}</span>` : ''}
        <button class="menu-button icon-button" type="button" aria-expanded="false" aria-controls="app-nav" aria-label="Menu">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path class="icon-menu" d="M4 6h16M4 12h16M4 18h16"/><path class="icon-close" d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
        <nav class="nav" id="app-nav" aria-label="Main">${navLinks}</nav>
      </div>
    </header>
    <main class="page" id="page" tabindex="-1"></main>
    <div class="scrim" hidden></div>
    <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" hidden>
      <div class="drawer-header">
        <h2 class="drawer-title" id="drawer-title"></h2>
        <button class="drawer-close icon-button" type="button" aria-label="Close">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="drawer-body"></div>
      <div class="drawer-footer"></div>
    </aside>`;

  const menuButton = /** @type {HTMLButtonElement} */ (root.querySelector('.menu-button'));
  const nav = /** @type {HTMLElement} */ (root.querySelector('.nav'));
  menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  });
}

/**
 * Renders a page header: the title, and the note beside it.
 * @param {HTMLElement} page
 * @param {{ title: string, note?: string }} header
 */
export function renderPageHeader(page, { title, note = '' }) {
  page.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">${escapeHtml(title)}</h1>
      ${note ? `<span class="page-note">${escapeHtml(note)}</span>` : ''}
    </div>`;
}
