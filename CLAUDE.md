# CLAUDE.md

Read this file and [CONTRIBUTING.md](CONTRIBUTING.md) at the start of every session.

Current version: v0.1.0 — Build the app shell and hosting

## §0 Claude-only rules (read first)

**Go and approval**
- Show the plan and wait for @gitluis's go before implementing anything.
- Create an issue or a PR (drafts included) only on @gitluis's go. Typing a skill is the go for what that skill does.
- Only @gitluis approves a merge. An approval given in chat is recorded in a PR comment (who, date, exact words, session link) before merging.
- Tick a checklist item only after a passing test, and write how: `Done: <how>`.
- Issues found while working are proposed in one PR comment and filed only on a go.
- @gitluis's decisions are final. They override this file, CONTRIBUTING.md and every other doc.

**Branches**
- Never use random or auto-generated names (such as `claude/<adjective>-<name>-<id>`). If one slips through, stop and tell @gitluis.
- To work on an open PR, check out its branch. New work branches from the latest master.
- Never force-push a branch that has a PR.
- GitHub rulesets enforce these rules (CONTRIBUTING.md §6): nothing reaches master except through a PR @gitluis approves, and `claude/` branches can't be created.

**Commits, descriptions and comments**
- Claude stays the commit author, with a `Claude-Session:` trailer. No `Co-Authored-By`.
- PR descriptions, issue bodies and comments end with `Session: <link>`, or a `Sessions:` list, oldest first.
- Never add "Generated with Claude Code" or any other Claude attribution. `.claude/settings.json` turns Claude Code's off.
- Write issue and PR numbers as linked `#N`.

**Images**
- Design boards go under *Design* in the PR that carries the solution, never in issues. Build screenshots go under *Behavior*.
- Images live on the `design-images` branch (created when the first PR needs it), one folder per issue, linked by commit SHA. Only agreed boards, compressed, each checked for real data before committing.

**Skills** (in `.claude/skills/`)
- `/new-issue` files one issue. `/draft-pr` opens one draft PR. `/review-qa` reviews, tests and, when @gitluis runs it without `--no-merge`, merges one ready PR.
- The assignee is the GitHub account the session acts as.

**Planning records**
- Every new issue or PR gets a record in the Roadmap and the Merge plan as soon as it's filed or opened. Their links are in the project instructions, not in this repo.

## §1 What Numo is

Numo is a private personal finance dashboard used from a desktop browser, with a simpler phone version, a Home Screen web app, planned. It brings in bank data and shows cash flow, spending, balances, budgets, savings buckets and debt payoff.

Data is locked on the user's own devices before it leaves them. The server stores only what it cannot read, and all the math runs on the devices. Each person runs their own copy, for one user, in their own Cloudflare account.

Pages built: none yet. The design is the Clarity design. It gets written into `docs/DESIGN.md` once it's fully decided.

## §2 Tech stack

| Layer | Technology | Notes |
|---|---|---|
| App | Plain HTML, CSS and JavaScript (ES modules) | No build step, no framework. Static files served as they are. |
| CSV parsing | PapaParse | From cdnjs, pinned to an exact version with an SRI hash. |
| Charts | Chart.js | From cdnjs, pinned to an exact version with an SRI hash. |
| Dates and numbers | The browser's built-in `Intl` and `Date` | No date library. Dates are stored as `YYYY-MM-DD`. |
| Storage | IndexedDB | The working copy of the user's data, on each device. |
| Hosting | Cloudflare Workers | Production at `numodash.com`. Serves the app's files; later also a small API for sign-in and sync. |
| Server storage | Cloudflare D1 | Holds only data locked on the devices, and wrapped keys. Arrives with sync. |
| Encryption | The browser's Web Crypto API | No crypto library. |
| Sign-in | Passkeys (WebAuthn) with the PRF extension | The passkey unlocks the data key. Needs iOS 18.4 or macOS 15 and later. Arrives with sync. |
| Type checking | JSDoc type hints, checked by the TypeScript compiler | Runs with the tests only. The app's files stay plain JavaScript. |
| Logic tests | Node's built-in test runner | Pure calculations, on synthetic data. |
| Browser tests | Playwright | Every page, on synthetic sample data. |
| Local run | `npm run serve` (`tools/serve.js`) | Serves `app/` at http://localhost:8000 and adds the checked-out commit for the footer. ES modules need a server. |
| Local staging | `npm run serve:staging` (`tools/serve-staging.js`) | The staging router's own code at http://localhost:8001, with invented PRs and this checkout's `app/`: the start page, the staging bar and the Edit panel. |

**Pinned libraries.** cdnjs is the only outside host. Each script from it is listed here with its exact version, URL and SRI hash once the first Accounts PR adds it. Bump one deliberately, in its own PR, and recompute the hash.

**Browsers.** Chrome, Edge and Safari on desktop, and the same three on iPhone for the phone version. All three behave the same: the app uses no feature that only some of them have, such as access to a folder on the computer.

**Never.**
- No AI features.
- No phone layouts until the phone version is designed, no dark theme, no translations: light theme only, English only.
- No native app: the phone version is a Home Screen web app.
- No build step, bundler or framework.

## §3 Project structure

```
/
├── README.md           What the app is, and its license
├── LICENSE.txt         PolyForm Noncommercial 1.0.0, with the Required Notice and the name clause
├── CLAUDE.md           This file
├── CONTRIBUTING.md     How work moves: issues, branches, PRs, approvals, versions
├── CHANGELOG.md        Every change; versions for app changes, dated entries otherwise
├── .claude/            Claude Code settings and skills
├── .github/            Issue forms, PR template, workflows
├── package.json        Test and local tools only, pinned; the app has no dependencies
├── package-lock.json   Locks those tools
├── tsconfig.json       Type-checks the JSDoc in plain .js files; emits nothing
├── playwright.config.js  Browser tests in Chromium and WebKit, against `npm run serve` and `npm run serve:staging`
├── wrangler.jsonc      The app's Worker, `app`: serves app/ on numodash.com; other branches get a Preview
├── app/                The app, the only folder served
│   ├── index.html      The one page, with the Content Security Policy
│   ├── _headers        Response headers when hosted (no framing, no referrer, no sniffing); not served
│   ├── css/            fonts.css, tokens.css (Clarity's CSS variables), base.css, shell.css
│   ├── fonts/          Inter and DM Mono, latin subset, with their licenses
│   └── js/
│       ├── main.js         Entry point: renders the shell and the current page
│       ├── config.js       The app's name and version
│       ├── environment.js  Production, staging or local, the staging PR number, and the Live view
│       ├── footer.js       The footer line, and the commit the server added to the page
│       ├── shell.js        App bar, page column, footer and the drawer's markup
│       ├── drawer.js       The one shared drawer
│       ├── figures.js      Marks every amount, date and calculated value where it's formatted
│       └── dom.js          escapeHtml() and $()
├── router/             The staging Worker, `staging-router`, on dev.numodash.com; other branches get a Preview of it
│   ├── wrangler.jsonc  Its configuration and bindings (its files, and Live); secrets live in the dashboard
│   ├── src/            index.js (the Worker: GitHub, Previews, Live), handler.js (what it answers),
│   │                   routing.js, pulls.js and pages.js (pure rules, the PR list, the start page and the bar; unit-tested)
│   └── public/         bar.css and bar.js: the staging bar, its popovers and the Edit panel; never part of the app
├── tests/
│   ├── unit/           Logic tests, Node's test runner
│   └── browser/        Browser tests, Playwright
└── tools/              Maintainer scripts and checks, serve.js and serve-staging.js for local runs; not part of the app
```

**Load order.** `index.html` loads `fonts.css`, `tokens.css`, `base.css` and `shell.css`, then `js/main.js` as a module. `main.js` renders the shell into `#app`, wires the drawer, then renders the current page into `#page`. Each page's own files are added here with its PR.

**Footer commit.** The app has no build step, so it can't know its own commit. The server adds `<meta name="app-commit">` to each page: the staging router from the PR's latest commit on GitHub (master's on Live), and `npm run serve` from the local checkout. Production adds none and shows the version instead.

**Staging bar.** The staging router adds the bar to every preview page on the way out: its markup at the start of the body, `/_staging/bar.css` and `/_staging/bar.js` in the head. Nothing of it lives in `app/`, and a test fails if `app/` mentions it.

## §4 Core rules

- Money is whole cents. Round once, at display.
- Derived numbers are never stored. They're computed from transactions.
- No hard-coded figures that come from input data.
- Data is locked on the device before it leaves. The server stores only locked data and wrapped keys, and never holds a key that opens them.
- All money math, duplicate checks and pairing run on the devices, in one shared module, so every device shows the same numbers.
- No runtime network calls beyond the app's own files, its pinned CDN libraries and its own Worker.
- The repo holds nothing about anyone's personal setup: devices, passkey manager, backup places or accounts.
- Privacy by default: store nothing identifying beyond what the user imported.
- No bank names anywhere: code, samples, docs. Say "bank".
- Storage names are generic, never the app's name, so a rename touches no saved data.

### Security

- **Escape everything from data.** A transaction description is untrusted text. It reaches the page through `escapeHtml()` or `textContent`, never as raw HTML.
- **Content Security Policy,** set in the page itself so it holds locally and when hosted: no inline scripts or handlers, scripts only from the app and cdnjs, and `connect-src 'none'` so no code on the page can send data anywhere. When sync ships, it becomes `connect-src 'self'`: the app's own Worker and nothing else.
- **One outside host:** cdnjs, for the pinned libraries, each with an SRI hash and `crossorigin="anonymous"`. No analytics, no cookies, no outside images or fonts.
- **Proof:** a browser test fails when any page requests anything beyond the app's own files, its own Worker and cdnjs.
- **When hosted,** response headers also forbid framing by other sites and send no referrer. Cloudflare Access sits in front of production and staging.
- **Staging** (also development and testing) runs at `dev.numodash.com`, one `/pr-N` folder per PR, on synthetic data only. Cloudflare builds a preview of each PR's branch, and a small router Worker on `dev.numodash.com` sends `/pr-N/` to it. Staging stays on its own host, never in a folder of production's, because browsers share storage and passkeys by host.
- **Staging's start page and bar:** `/` lists the open PRs, and each preview has the staging bar on top: a PR picker, a commit picker (the PR's latest commit, or Live at `/pr-N/live/`, the version numodash.com runs, through a direct link to the app Worker) and the Edit panel. The router, never the app, asks GitHub's public API for the PRs and remembers the answer for a minute. Every staging response says not to index it. A router change is checked on the router's own Preview, behind Access, before it merges.
- **Encryption (with sync).** One random data key locks all synced data. It is wrapped by the user's passkey through the PRF extension, and again by a recovery code shown at setup. Only wrapped copies may be stored on the server. The data key is never sent unwrapped, logged, or put in Worker secrets, the repo or test fixtures.
- **The bank download job** holds only a public key: it can lock new data, never unlock anything. It sees each batch in readable form only while locking it, and stores nothing readable.
- **Secrets** (the bank aggregator's keys and tokens) are Worker secrets. Never in the repo, and never in a local file git doesn't ignore.
- **Data in the browser** is locked too, once sync ships, with the same data key. Each record is locked on its own; only its store, ID, last-updated time and deleted marker stay readable. Until sync ships there is no data key, so the device's own login and disk encryption protect it.
- **Switching over,** the first time sync is set up: the key is made and the recovery code saved first; a locked copy of every record is written beside the old one and checked (it opens, the counts match); only then is the unlocked copy deleted. The backup taken before the switch is locked too, so no unlocked copy is made.
- **Locking after a while unused:** Numo locks after 5, 10, 15 or 30 minutes with no key press, click, scroll or tap (10 by default), measured by the clock, in every open tab at once. Locking drops the unlocked key from memory and shows the Locked screen; saved work is never lost.

### Storage

- **One database:** IndexedDB, with a generic name and one store per table in the data model. Pages reach it only through the storage layer.
- **On staging only,** each `/pr-N` folder, and its Live view at `/pr-N/live/`, keeps its own database, loaded from the shared synthetic sample dataset, with a Reset sample data button. All folders share one browser address, so this keeps one PR's schema changes, deletes or bugs out of another PR's data.
- **Every record** has a stable ID that never changes and a last-updated date and time.
- **Deletes leave a marker.** A deleted record keeps a "deleted on" date instead of being removed, so sync can carry the delete and it can be undone. Reads skip marked records.
- **Schema changes:** the database has a numbered schema version. Every change to its shape ships a migration with a test, and the app saves a backup before a migration runs.
- **Backup:** a Download backup button, the same in every browser, and a reminder every 3 days until sync ships. With sync, the Worker also offers a signed-in export of the locked data, so a scheduled tool can keep copies outside Cloudflare.
- **The backup file** records its schema version. Once sync ships, it is locked with the data key, like the synced copy, and opens only with the passkey or the recovery code. Until then it is plain JSON.
- **Restore replaces everything,** after showing what the file holds and asking to confirm. It never merges.
- **Start over** erases every store on the device through one code path. A new store is added to that path in the same PR. It never touches the synced copy: erasing that is a separate action, with its own confirmation, once sync ships.
- The app asks the browser to keep its storage (`navigator.storage.persist()`).

## §5 Coding standards

- Every file starts with `// @ts-check`, and every function that takes or returns money says so in its JSDoc types. Cents and dollars are never the same type.
- Build HTML with template literals, and pass every value that came from data through `escapeHtml()`.
- Every amount, date and calculated value is marked where it's formatted, with `figureHtml()` or `markFigure()`, so staging's Edit panel never offers to reword one.
- Wire events with `addEventListener`. No inline handlers, no `eval`, no `new Function`: the Content Security Policy forbids them.
- Read and write storage only through the storage layer's functions, never IndexedDB directly from a page.
- Lock, unlock and handle keys only through the crypto layer. Nothing else touches a key.
- Draw charts after the page's HTML is in the document.
- No hard-coded colours: CSS variables only.
- Pure calculations live apart from the pages, so Node can test them without a browser.

## §6 Naming conventions

- The app's name, Numo, lives in one constant. Storage names stay generic, never the app's name, so a rename touches no saved data.
- Branches, issues and PRs: see CONTRIBUTING.md.

## §7 What NOT to do

- No real personal data or figures anywhere in the repo, in any form, including metadata about them (which accounts or periods exist). Treat every commit as public.
- No keys, tokens or secrets in the repo, not even in tests.
- No served file named like a tracker (ad blockers block it).
- No unsourced numbers.
- No new storage without updating the "Start over" path that erases it.
- Never name earlier projects in the repo, its docs or code.

## §8 Testing

Run before opening a PR and after every new commit:

```
npm ci
npx playwright install chromium webkit
npm test
python3 tools/check_tag_versions.py
```

`npm ci` and `npx playwright install` are needed once per checkout, and again when the tools' versions change. `npm test` runs the type check, the logic tests and the browser tests in Chromium and WebKit. The Checks workflow runs all of them on every pull request.

Report honestly, including what wasn't verified.

## §9 Changelog discipline

See [CONTRIBUTING.md §7](CONTRIBUTING.md#7-versions-and-the-changelog).
