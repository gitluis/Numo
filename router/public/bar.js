// @ts-check
// Staging only: the staging bar's popovers and the Edit panel. Served by the
// staging router at /_staging/bar.js, never part of the app. It connects to
// nothing: the PR list arrives in the bar's own markup, and changes leave only
// as text copied for a PR comment.

/**
 * Whether a PR matches what's typed in the PR picker's search: a number matches
 * from its first digit (2 finds 21 and 23), and words match the title in any order.
 * @param {{ number: number, title: string }} pull
 * @param {string} query
 * @returns {boolean}
 */
export function matchesQuery(pull, query) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  if (words.length === 1 && /^#?\d+$/.test(words[0])) return String(pull.number).startsWith(words[0].replace('#', ''));
  const title = pull.title.toLowerCase();
  return words.every((word) => title.includes(word));
}

/**
 * One change tried in the Edit panel, as it's listed and copied.
 * @typedef {{ subject: string, name: string, what: string, scope: 'one' | 'all' }} ChangeText
 */

/** @type {Record<'one' | 'all', string>} */
export const SCOPE_LABEL = { one: 'this one only', all: 'all like this' };

/**
 * The text copied for a PR comment: the PR, the commit and the page, then each
 * change with its scope.
 * @param {{ pr: number | null, commit: string | null, page: string, changes: ChangeText[] }} edit
 * @returns {string}
 */
export function commentText({ pr, commit, page, changes }) {
  const head = ['Staging edits', `PR #${pr ?? '?'}${commit ? ` at ${commit}` : ''}`, page].filter(Boolean).join(' · ');
  // "Words: a → b" in the panel reads "words a → b" in the comment.
  const lines = changes.map((change, i) => {
    const what = change.what.replace(/^([^:]+): /, '$1 ');
    return `${i + 1}. ${change.subject}: ${what.charAt(0).toLowerCase()}${what.slice(1)} (${SCOPE_LABEL[change.scope]})`;
  });
  return [head, ...lines].join('\n');
}

/**
 * Text cut to a length, with "…" when cut.
 * @param {string} value
 * @param {number} max
 */
function clip(value, max) {
  const flat = value.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

if (typeof document !== 'undefined') init();

function init() {
  const top = document.getElementById('stg-top');
  const dataTag = document.getElementById('stg-data');
  if (!top || !dataTag) return;
  /** @type {{ repo: string, view: 'home' | 'commit' | 'live', pr: number | null, commit: string | null }} */
  const data = JSON.parse(dataTag.textContent ?? '{}');
  wirePopovers(top);
  keepThePage(top);
  const editButton = /** @type {HTMLButtonElement | null} */ (top.querySelector('.stg-edit-button'));
  if (editButton && !editButton.disabled) wireEdit(editButton, data);
}

/**
 * The PR picker and the commit picker: open on click, close on Escape or a
 * click outside and give focus back to their button; arrow keys move through
 * the rows; the PR picker's search filters its rows.
 * @param {HTMLElement} top
 */
function wirePopovers(top) {
  const pickers = [...top.querySelectorAll('.stg-picker')].map((picker) => ({
    button: /** @type {HTMLButtonElement} */ (picker.querySelector('button')),
    pop: /** @type {HTMLElement} */ (picker.querySelector('.stg-pop')),
    picker: /** @type {HTMLElement} */ (picker),
  }));

  /** @param {{ button: HTMLButtonElement, pop: HTMLElement }} p @param {boolean} [focusButton] */
  function close(p, focusButton = false) {
    if (p.pop.hidden) return;
    p.pop.hidden = true;
    p.button.setAttribute('aria-expanded', 'false');
    if (focusButton) p.button.focus();
  }

  /** @param {HTMLElement} pop */
  function visibleRows(pop) {
    return /** @type {HTMLAnchorElement[]} */ ([...pop.querySelectorAll('a.stg-row')]).filter((row) => !row.closest('li')?.hidden);
  }

  for (const p of pickers) {
    const search = /** @type {HTMLInputElement | null} */ (p.pop.querySelector('.stg-search'));
    const empty = /** @type {HTMLElement | null} */ (p.pop.querySelector('.stg-pop-empty'));

    p.button.addEventListener('click', () => {
      if (!p.pop.hidden) {
        close(p);
        return;
      }
      for (const other of pickers) close(other);
      p.pop.hidden = false;
      p.button.setAttribute('aria-expanded', 'true');
      if (search) {
        search.focus();
      } else {
        (/** @type {HTMLAnchorElement | null} */ (p.pop.querySelector('a.stg-row.is-current')) ?? visibleRows(p.pop)[0])?.focus();
      }
    });

    p.pop.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(p, true);
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const rows = visibleRows(p.pop);
      if (rows.length === 0) return;
      event.preventDefault();
      const at = rows.indexOf(/** @type {HTMLAnchorElement} */ (document.activeElement));
      if (at === -1) {
        (event.key === 'ArrowDown' ? rows[0] : rows[rows.length - 1]).focus();
      } else if (event.key === 'ArrowUp' && at === 0 && search) {
        search.focus();
      } else {
        rows[(at + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length].focus();
      }
    });

    if (search) {
      search.addEventListener('input', () => {
        let shown = 0;
        for (const row of /** @type {HTMLAnchorElement[]} */ ([...p.pop.querySelectorAll('a.stg-row')])) {
          const li = /** @type {HTMLElement} */ (row.closest('li'));
          const match = matchesQuery({ number: Number(row.dataset.number), title: row.dataset.title ?? '' }, search.value);
          li.hidden = !match;
          if (match) shown += 1;
        }
        if (empty) empty.hidden = shown > 0;
      });
      search.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        const first = visibleRows(p.pop)[0];
        if (first) {
          event.preventDefault();
          first.click();
        }
      });
    }
  }

  document.addEventListener('click', (event) => {
    for (const p of pickers) {
      if (!p.picker.contains(/** @type {Node} */ (event.target))) close(p);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    for (const p of pickers) if (!p.pop.hidden) close(p, true);
  });
}

/**
 * Switching PR, or between the commit and Live, opens the same page of the app.
 * @param {HTMLElement} top
 */
function keepThePage(top) {
  top.addEventListener('click', (event) => {
    const link = /** @type {HTMLElement} */ (event.target).closest('a.stg-row');
    if (!(link instanceof HTMLAnchorElement) || !location.hash) return;
    const url = new URL(link.href);
    url.hash = location.hash;
    link.href = url.href;
  });
}

/** Colours offered as swatches: Core's text, fill and chart series tokens. */
const TEXT_COLOURS = ['text-heading', 'text-body', 'text-secondary', 'text-tertiary', 'text-on-fill', 'accent', 'good', 'warn', 'danger'];
const FILL_COLOURS = ['surface-card', 'surface-raised', 'surface-muted', 'accent-soft', 'good-soft', 'warn-soft', 'danger-soft', 'accent', 'text-heading'];
const SERIES_COLOURS = ['series-income', 'series-spending', 'series-savings', 'series-debt', 'series-card-payments', 'series-neutral'];
const WEIGHTS = [['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']];

/**
 * A small element builder: no HTML strings, so page text is never parsed.
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Record<string, string>} [attrs]
 * @param {(Node | string)[]} [children]
 * @returns {HTMLElementTagNameMap[K]}
 */
function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  el.append(...children);
  return el;
}

/**
 * The Edit panel: pick a piece of text, a block or a chart on the page, try
 * changes to its words, layout or style, and copy them out as a PR comment.
 * Nothing is saved.
 * @param {HTMLButtonElement} button
 * @param {{ repo: string, pr: number | null, commit: string | null }} data
 */
function wireEdit(button, data) {
  const found = document.getElementById('app');
  if (!found) return;
  const app = found;
  const root = document.documentElement;

  /**
   * @typedef {ChangeText & { el: Element, key: string, undo: () => void }} Change
   */
  /** @type {Change[]} */
  const changes = [];
  /** @type {HTMLElement | null} */
  let picked = null;
  /** @type {HTMLElement | null} */
  let hovered = null;
  /** @type {'one' | 'all'} */
  let scope = 'one';
  let confirmingDiscard = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let discardTimer;

  const closeButton = h('button', { class: 'stg-control stg-icon', type: 'button', 'aria-label': 'Close the Edit panel' }, ['×']);
  const body = h('div', { class: 'stg-edit-body' });
  const copy = h('button', { class: 'stg-primary', type: 'button', disabled: '' }, ['Copy as PR comment']);
  const discard = h('button', { class: 'stg-ghost', type: 'button', disabled: '' }, ['Discard all']);
  const status = h('p', { class: 'stg-status', role: 'status', hidden: '' });
  const panel = h('aside', { class: 'stg-edit', 'aria-label': 'Edit', hidden: '' }, [
    h('div', { class: 'stg-edit-head' }, [h('h2', { class: 'stg-edit-title' }, ['Edit']), closeButton]),
    body,
    h('div', { class: 'stg-edit-foot' }, [
      copy,
      discard,
      status,
      h('p', { class: 'stg-foot-note' }, ['Nothing is saved. Reloading, or switching PR or commit, clears these changes.']),
    ]),
  ]);
  document.body.append(panel);

  /** @param {string} token */
  const tokenValue = (token) => getComputedStyle(root).getPropertyValue(`--${token}`).trim();

  /**
   * A colour's token name when it is one of Core's, else the colour itself.
   * @param {string} computed
   * @param {string[]} tokens
   */
  function colourName(computed, tokens) {
    const probe = document.createElement('span');
    document.body.append(probe);
    let name = computed;
    for (const token of tokens) {
      probe.style.color = `var(--${token})`;
      if (getComputedStyle(probe).color === computed) {
        name = token;
        break;
      }
    }
    probe.remove();
    return name;
  }

  /** @param {Element} el */
  function isStaging(el) {
    return !!el.closest('.stg-top, .stg-edit');
  }

  /** @param {Element} el */
  function ownText(el) {
    return [...el.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '');
  }

  /**
   * What a click on the page picks: a chart, a piece of text, or a block.
   * @param {Element} target
   * @returns {{ el: HTMLElement, kind: 'chart' | 'text' | 'block' } | null}
   */
  function pickOf(target) {
    if (!app || !app.contains(target) || target === app || isStaging(target)) return null;
    const chart = target.closest('[data-chart], canvas');
    if (chart instanceof HTMLElement && app.contains(chart)) return { el: chart, kind: 'chart' };
    if (!(target instanceof HTMLElement)) return null;
    if (ownText(target).length > 0) return { el: target, kind: 'text' };
    return { el: target, kind: 'block' };
  }

  /**
   * How an element is named in the panel and the comment: "Button · Add account".
   * @param {HTMLElement} el
   * @param {'chart' | 'text' | 'block'} kind
   */
  function nameOf(el, kind) {
    const tag = el.tagName;
    const cls = el.className.toString();
    let label = 'Text';
    if (kind === 'chart') label = 'Chart';
    else if (tag === 'BUTTON') label = 'Button';
    else if (tag === 'A') label = 'Link';
    else if (/^H[1-6]$/.test(tag)) label = 'Heading';
    else if (tag === 'LABEL') label = 'Label';
    else if (tag === 'TH') label = 'Column header';
    else if (tag === 'TD') label = 'Cell';
    else if (kind === 'block') label = /tile/.test(cls) ? 'Tile' : /panel|card/.test(cls) ? 'Panel' : /bar/.test(cls) ? 'Bar' : 'Block';
    const heading = kind === 'text' ? el.textContent ?? '' : el.getAttribute('aria-label') ?? el.querySelector('h1, h2, h3, h4, .page-title')?.textContent ?? '';
    const words = clip(heading, 40);
    return { name: words ? `${label} · ${words}` : label, subject: words ? `${label} "${words}"` : label };
  }

  /**
   * The elements a style change reaches: this one, or every one like it on the
   * page (the same tag and classes).
   * @param {HTMLElement} el
   */
  function reach(el) {
    if (scope === 'one') return [el];
    const classes = [...el.classList].filter((c) => !c.startsWith('stg-')).sort().join(' ');
    return /** @type {HTMLElement[]} */ ([...app.querySelectorAll(el.tagName)]).filter(
      (other) => [...other.classList].filter((c) => !c.startsWith('stg-')).sort().join(' ') === classes,
    );
  }

  /**
   * Records a change. A second change to the same field of the same element and
   * scope updates the first, so typing a size step by step stays one change.
   * @param {Change} change
   */
  function record(change) {
    const last = changes.at(-1);
    if (last && last.key === change.key && last.el === change.el && last.scope === change.scope) {
      last.what = `${last.what.split(' → ')[0]} → ${change.what.split(' → ')[1]}`;
    } else {
      changes.push(change);
    }
    status.hidden = true;
    renderPanel();
  }

  /**
   * Sets a style on the picked element, or on every one like it.
   * @param {HTMLElement} el
   * @param {string} property
   * @param {string} value
   * @param {string} field
   * @param {string} from
   * @param {string} to
   * @param {{ name: string, subject: string }} named
   */
  function setStyle(el, property, value, field, from, to, named) {
    const targets = reach(el);
    const before = targets.map((t) => [t.style.getPropertyValue(property), t.style.getPropertyPriority(property)]);
    for (const t of targets) t.style.setProperty(property, value);
    const prior = changes.at(-1);
    const merges = prior && prior.key === property && prior.el === el && prior.scope === scope;
    record({
      ...named,
      el,
      key: property,
      scope,
      what: `${field}: ${from} → ${to}`,
      undo: merges ? prior.undo : () => targets.forEach((t, i) => t.style.setProperty(property, before[i][0], before[i][1])),
    });
  }

  /** @param {string} label @param {Node} control */
  function field(label, control) {
    return h('div', { class: 'stg-field' }, [h('span', { class: 'stg-field-label' }, [label]), control]);
  }

  /**
   * A number field in px that changes a style on change.
   * @param {HTMLElement} el
   * @param {string} label
   * @param {string} property
   * @param {{ name: string, subject: string }} named
   */
  function pxField(el, label, property, named) {
    const now = Math.round(parseFloat(getComputedStyle(el).getPropertyValue(property)) || 0);
    const input = h('input', { class: 'stg-input', type: 'number', min: '0', step: '1', value: String(now), 'aria-label': label });
    input.addEventListener('change', () => {
      const next = Math.max(0, Math.round(Number(input.value) || 0));
      const from = Math.round(parseFloat(getComputedStyle(el).getPropertyValue(property)) || 0);
      if (next === from) return;
      setStyle(el, property, `${next}px`, label, String(from), String(next), named);
    });
    return field(label, input);
  }

  /**
   * Colour swatches from Core's tokens.
   * @param {HTMLElement} el
   * @param {string} label
   * @param {string} property
   * @param {string[]} tokens
   * @param {{ name: string, subject: string }} named
   * @param {(token: string) => void} [apply]  instead of a style, for charts
   */
  function swatches(el, label, property, tokens, named, apply) {
    const current = colourName(getComputedStyle(el).getPropertyValue(property), tokens);
    const row = h('div', { class: 'stg-swatches', role: 'group', 'aria-label': label });
    for (const token of tokens) {
      const swatch = h('button', { class: 'stg-swatch', type: 'button', title: token, 'aria-label': token, 'aria-pressed': String(token === current) });
      swatch.style.background = `var(--${token})`;
      swatch.addEventListener('click', () => {
        if (apply) {
          apply(token);
          return;
        }
        const from = colourName(getComputedStyle(el).getPropertyValue(property), tokens);
        if (from === token) return;
        setStyle(el, property, `var(--${token})`, label, from, token, named);
      });
      row.append(swatch);
    }
    return field(label, row);
  }

  /**
   * The text fields: Words (not for figures), size, weight, colours, corners and padding.
   * @param {HTMLElement} el
   * @param {{ name: string, subject: string }} named
   */
  function textFields(el, named) {
    const out = [];
    if (el.closest('[data-figure]')) {
      out.push(h('p', { class: 'stg-edit-fixed' }, ['Figures come from the data and can’t be reworded.']));
    } else {
      const nodes = ownText(el);
      const words = clip(nodes.map((n) => n.textContent ?? '').join(' '), 500);
      const input = h('input', { class: 'stg-input', type: 'text', value: words, 'aria-label': 'Words' });
      input.addEventListener('change', () => {
        const next = input.value;
        const was = ownText(el);
        const from = clip(was.map((n) => n.textContent ?? '').join(' '), 500);
        if (next === from) return;
        const before = was.map((n) => n.textContent);
        was.forEach((n, i) => { n.textContent = i === 0 ? next : ''; });
        record({ ...named, el, key: 'words', scope: 'one', what: `Words: "${from}" → "${next}"`, undo: () => was.forEach((n, i) => { n.textContent = before[i]; }) });
      });
      out.push(field('Words', input));
    }
    out.push(pxField(el, 'Text size', 'font-size', named));
    const weights = h('div', { class: 'stg-segments', role: 'group', 'aria-label': 'Weight' });
    const nowWeight = getComputedStyle(el).fontWeight;
    for (const [value, label] of WEIGHTS) {
      const seg = h('button', { class: 'stg-segment', type: 'button', 'aria-pressed': String(nowWeight === value) }, [label]);
      seg.addEventListener('click', () => {
        const fromValue = getComputedStyle(el).fontWeight;
        if (fromValue === value) return;
        const from = WEIGHTS.find(([v]) => v === fromValue)?.[1] ?? fromValue;
        setStyle(el, 'font-weight', value, 'Weight', from, label, named);
      });
      weights.append(seg);
    }
    out.push(field('Weight', weights));
    out.push(swatches(el, 'Text colour', 'color', TEXT_COLOURS, named));
    out.push(swatches(el, 'Fill', 'background-color', FILL_COLOURS, named));
    out.push(pxField(el, 'Corner radius', 'border-top-left-radius', named));
    out.push(pxField(el, 'Padding', 'padding-top', named));
    return out;
  }

  /**
   * The block fields: Move earlier, Move later and Hide, then fill, corners and padding.
   * @param {HTMLElement} el
   * @param {{ name: string, subject: string }} named
   */
  function blockFields(el, named) {
    const siblingsOf = () => [...(el.parentElement?.children ?? [])].filter((s) => !isStaging(s));
    const earlier = h('button', { class: 'stg-small-button', type: 'button' }, ['Move earlier']);
    const later = h('button', { class: 'stg-small-button', type: 'button' }, ['Move later']);
    const hide = h('button', { class: 'stg-small-button', type: 'button' }, [el.hidden ? 'Show' : 'Hide']);
    const at = siblingsOf().indexOf(el);
    earlier.disabled = at <= 0;
    later.disabled = at === -1 || at >= siblingsOf().length - 1;

    /** @param {-1 | 1} step */
    function move(step) {
      const siblings = siblingsOf();
      const i = siblings.indexOf(el);
      const other = siblings[i + step];
      if (!other) return;
      const swap = () => {
        const now = siblingsOf().indexOf(el);
        const next = siblingsOf()[now + step];
        if (!next) return;
        if (step === -1) next.before(el);
        else next.after(el);
      };
      const back = () => {
        const now = siblingsOf().indexOf(el);
        const prev = siblingsOf()[now - step];
        if (!prev) return;
        if (step === -1) prev.after(el);
        else prev.before(el);
      };
      swap();
      changes.push({ ...named, el, key: `move-${changes.length}`, scope: 'one', what: `Order: moved ${step === -1 ? 'earlier' : 'later'}`, undo: back });
      status.hidden = true;
      renderPanel();
    }
    earlier.addEventListener('click', () => move(-1));
    later.addEventListener('click', () => move(1));
    hide.addEventListener('click', () => {
      if (el.hidden) {
        const i = changes.findIndex((c) => c.el === el && c.key === 'hide');
        if (i !== -1) undoAt(i);
        else el.hidden = false;
        renderPanel();
        return;
      }
      el.hidden = true;
      changes.push({ ...named, el, key: 'hide', scope: 'one', what: 'Hidden', undo: () => { el.hidden = false; } });
      status.hidden = true;
      renderPanel();
    });
    return [
      field('Layout', h('div', { class: 'stg-row-buttons' }, [earlier, later, hide])),
      swatches(el, 'Fill', 'background-color', FILL_COLOURS, named),
      pxField(el, 'Corner radius', 'border-top-left-radius', named),
      pxField(el, 'Padding', 'padding-top', named),
    ];
  }

  /**
   * The chart fields: Height and Series colour.
   * @param {HTMLElement} el
   * @param {{ name: string, subject: string }} named
   */
  function chartFields(el, named) {
    const box = el instanceof HTMLCanvasElement && el.parentElement ? el.parentElement : el;
    /** @type {any} */
    const chartLib = /** @type {any} */ (window).Chart;
    const chart = el instanceof HTMLCanvasElement && chartLib?.getChart ? chartLib.getChart(el) : null;
    const seriesNow = chart ? String(chart.data.datasets[0]?.borderColor ?? '') : '';
    return [
      pxField(box, 'Height', 'height', named),
      swatches(el, 'Series colour', 'color', SERIES_COLOURS, named, (token) => {
        const value = tokenValue(token);
        const from = colourName(seriesNow, SERIES_COLOURS) || 'as drawn';
        if (chart) {
          const dataset = chart.data.datasets[0];
          const before = [dataset.borderColor, dataset.backgroundColor];
          dataset.borderColor = value;
          dataset.backgroundColor = value;
          chart.update();
          record({ ...named, el, key: 'series', scope: 'one', what: `Series colour: ${from} → ${token}`, undo: () => { [dataset.borderColor, dataset.backgroundColor] = before; chart.update(); } });
        } else {
          record({ ...named, el, key: 'series', scope: 'one', what: `Series colour: ${from} → ${token}`, undo: () => {} });
        }
      }),
      h('p', { class: 'stg-edit-fixed' }, ['The values a chart draws come from the data and can’t be changed.']),
    ];
  }

  /** @param {number} index */
  function undoAt(index) {
    const [change] = changes.splice(index, 1);
    change?.undo();
    status.hidden = true;
  }

  function renderPanel() {
    const content = [];
    if (!picked) {
      content.push(h('p', { class: 'stg-edit-hint' }, ['Click anything on the page to change its words, its layout or its style.']));
    } else {
      const pick = pickOf(picked) ?? { el: picked, kind: /** @type {'block'} */ ('block') };
      const named = nameOf(pick.el, pick.kind);
      content.push(h('p', { class: 'stg-edit-name' }, [named.name]));
      if (pick.kind === 'chart') content.push(...chartFields(pick.el, named));
      else if (pick.kind === 'text') content.push(...textFields(pick.el, named));
      else content.push(...blockFields(pick.el, named));
      const scopes = h('div', { class: 'stg-segments', role: 'group', 'aria-label': 'Applies to' });
      for (const [value, label] of /** @type {const} */ ([['one', 'This one only'], ['all', 'All like this']])) {
        const seg = h('button', { class: 'stg-segment', type: 'button', 'aria-pressed': String(scope === value) }, [label]);
        seg.addEventListener('click', () => { scope = value; renderPanel(); });
        scopes.append(seg);
      }
      content.push(field('Applies to', scopes));
      content.push(h('p', { class: 'stg-scope-note' }, [scope === 'one' ? 'Changes go to this one only.' : 'Style changes go to every one like this on the page. Words and layout change this one only.']));
    }
    if (changes.length > 0) {
      content.push(h('p', { class: 'stg-changes-head' }, [`Changes · ${changes.length}`]));
      const list = h('ul', { class: 'stg-changes' });
      changes.forEach((change, i) => {
        const undo = h('button', { class: 'stg-small-button', type: 'button', 'aria-label': `Undo: ${change.name}, ${change.what}` }, ['Undo']);
        undo.addEventListener('click', () => { undoAt(i); renderPanel(); });
        list.append(h('li', { class: 'stg-change' }, [
          h('span', { class: 'stg-change-text' }, [
            h('span', { class: 'stg-change-name' }, [change.name]),
            h('span', { class: 'stg-change-what' }, [change.what]),
            h('span', { class: 'stg-change-what' }, [SCOPE_LABEL[change.scope].replace(/^./, (c) => c.toUpperCase())]),
          ]),
          undo,
        ]));
      });
      content.push(list);
    }
    body.replaceChildren(...content);
    copy.disabled = changes.length === 0;
    discard.disabled = changes.length === 0;
    if (changes.length === 0) resetDiscard();
  }

  function resetDiscard() {
    confirmingDiscard = false;
    clearTimeout(discardTimer);
    discard.textContent = 'Discard all';
  }

  /** @param {HTMLElement | null} el @param {string} cls */
  function mark(el, cls) {
    for (const old of document.querySelectorAll(`.${cls}`)) old.classList.remove(cls);
    el?.classList.add(cls);
  }

  /** @param {MouseEvent} event */
  function onOver(event) {
    const pick = pickOf(/** @type {Element} */ (event.target));
    hovered = pick?.el ?? null;
    mark(hovered, 'stg-hover');
  }

  /** @param {MouseEvent} event */
  function onClick(event) {
    const pick = pickOf(/** @type {Element} */ (event.target));
    if (!pick) return;
    event.preventDefault();
    event.stopPropagation();
    picked = pick.el;
    mark(picked, 'stg-picked');
    renderPanel();
  }

  function open() {
    panel.hidden = false;
    document.body.classList.add('stg-editing');
    button.setAttribute('aria-pressed', 'true');
    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('click', onClick, true);
    renderPanel();
  }

  function close() {
    panel.hidden = true;
    document.body.classList.remove('stg-editing');
    button.setAttribute('aria-pressed', 'false');
    document.removeEventListener('mouseover', onOver, true);
    document.removeEventListener('click', onClick, true);
    mark(null, 'stg-hover');
    mark(null, 'stg-picked');
    picked = null;
    button.focus();
  }

  button.addEventListener('click', () => (panel.hidden ? open() : close()));
  closeButton.addEventListener('click', close);

  copy.addEventListener('click', async () => {
    const page = clip(document.querySelector('.page-title')?.textContent ?? document.title, 60);
    const comment = commentText({ pr: data.pr, commit: data.commit, page, changes });
    try {
      await navigator.clipboard.writeText(comment);
    } catch {
      const area = h('textarea', {}, [comment]);
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    const url = `https://github.com/${data.repo}/pull/${data.pr}`;
    status.replaceChildren(`Copied. Paste it into PR #${data.pr} on GitHub.`, h('a', { href: url, rel: 'noreferrer', target: '_blank' }, [`Open PR #${data.pr}`]));
    status.hidden = false;
  });

  discard.addEventListener('click', () => {
    if (!confirmingDiscard) {
      confirmingDiscard = true;
      discard.textContent = 'Click again to discard all';
      discardTimer = setTimeout(resetDiscard, 4000);
      return;
    }
    while (changes.length > 0) changes.pop()?.undo();
    resetDiscard();
    status.hidden = true;
    renderPanel();
  });
}
