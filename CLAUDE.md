# CLAUDE.md

Read this file and [CONTRIBUTING.md](CONTRIBUTING.md) at the start of every session.

Current version: none yet. The first versioned PR (the foundation shell) takes v0.1.0.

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
- Until GitHub rulesets can be turned on, these rules are enforced by process: nothing reaches master except through a PR @gitluis approves.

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

## §1 What Finance is

Finance (a stand-in name) is a private personal finance dashboard that runs in a desktop browser. It reads bank CSV exports and shows cash flow, spending, balances, budgets, savings buckets and debt payoff. The user's data never leaves the browser.

Pages built: none yet. The design is the Clarity design. It gets written into `docs/DESIGN.md` once it's fully decided.

## §2 Tech stack

| Layer | Technology | Notes |
|---|---|---|
| App | Plain HTML, CSS and JavaScript (ES modules) | No build step, no framework. Static files served as they are. |
| CSV parsing | PapaParse | From cdnjs, pinned to an exact version with an SRI hash. |
| Charts | Chart.js | From cdnjs, pinned to an exact version with an SRI hash. |
| Dates and numbers | The browser's built-in `Intl` and `Date` | No date library. Dates are stored as `YYYY-MM-DD`. |
| Storage | IndexedDB | The working copy of the user's data. |
| Type checking | JSDoc type hints, checked by the TypeScript compiler | Runs with the tests only. The app's files stay plain JavaScript. |
| Logic tests | Node's built-in test runner | Pure calculations, on synthetic data. |
| Browser tests | Playwright | Every page, on synthetic sample data. |
| Local run | `python3 -m http.server 8000` | ES modules need a server. |

**Pinned libraries.** cdnjs is the only outside host. Each script from it is listed here with its exact version, URL and SRI hash once the foundation shell adds it. Bump one deliberately, in its own PR, and recompute the hash.

**Browsers.** Chrome, Edge and Safari on desktop. Safari can't save to a folder on the computer, so there the app runs on browser storage only and says so.

**Never.**
- No AI features.
- No phone layouts, no dark theme, no translations: desktop only, light theme only, English only.
- No build step, bundler or framework.

## §3 Project structure

```
/
├── README.md           What the app is, and its license
├── LICENSE.txt         PolyForm Noncommercial 1.0.0, with the Required Notice
├── CLAUDE.md           This file
├── CONTRIBUTING.md     How work moves: issues, branches, PRs, approvals, versions
├── CHANGELOG.md        Every change; versions for app changes, dated entries otherwise
├── .claude/            Claude Code settings and skills
├── .github/            Issue forms, PR template, workflows
└── tools/              Maintainer scripts and checks, not part of the app
```

The app's files, page slots and load order are added here with the foundation shell.

## §4 Core rules

- Money is whole cents. Round once, at display.
- Derived numbers are never stored. They're computed from transactions.
- No hard-coded figures that come from input data.
- Nothing leaves the browser: no uploads, no runtime network calls beyond the app's own files and its pinned CDN libraries.
- Privacy by default: store nothing identifying beyond what the user imported.
- No bank names anywhere: code, samples, docs. Say "bank".
- Storage names are generic, never the app's name, so a rename touches no saved data.

### Security

- **Escape everything from data.** A transaction description is untrusted text. It reaches the page through `escapeHtml()` or `textContent`, never as raw HTML.
- **Content Security Policy,** set in the page itself so it holds locally and when hosted: no inline scripts or handlers, scripts only from the app and cdnjs, and `connect-src 'none'` so no code on the page can send data anywhere.
- **One outside host:** cdnjs, for the pinned libraries, each with an SRI hash and `crossorigin="anonymous"`. No analytics, no cookies, no outside images or fonts.
- **Proof:** a browser test fails when any page requests anything beyond the app's own files and cdnjs.
- **When hosted,** response headers also forbid framing by other sites and send no referrer.
- **Saved data isn't encrypted,** and the app has no sign-in. The computer's own login and disk encryption protect it. Don't add either without @gitluis's go.

### Storage

- **One database:** IndexedDB, with a generic name and one store per table in the data model. Pages reach it only through the storage layer.
- **Every record** has a stable ID that never changes and a last-updated date and time.
- **Deletes leave a marker.** A deleted record keeps a "deleted on" date instead of being removed, so sync can carry the delete and it can be undone. Reads skip marked records.
- **Schema changes:** the database has a numbered schema version. Every change to its shape ships a migration with a test, and the app saves a backup before a migration runs.
- **Backup:** in Chrome and Edge, a folder the user picks once, written after every change: the current file plus one copy per day for the last 7 days. In Safari, a Download backup button and a reminder every 3 days.
- **The backup file** is plain JSON and records its schema version.
- **Restore replaces everything,** after showing what the file holds and asking to confirm. It never merges.
- **Start over** erases every store and forgets the folder, through one code path. A new store is added to that path in the same PR.
- The app asks the browser to keep its storage (`navigator.storage.persist()`).

## §5 Coding standards

- Every file starts with `// @ts-check`, and every function that takes or returns money says so in its JSDoc types. Cents and dollars are never the same type.
- Build HTML with template literals, and pass every value that came from data through `escapeHtml()`.
- Wire events with `addEventListener`. No inline handlers, no `eval`, no `new Function`: the Content Security Policy forbids them.
- Read and write storage only through the storage layer's functions, never IndexedDB directly from a page.
- Draw charts after the page's HTML is in the document.
- No hard-coded colours: CSS variables only.
- Pure calculations live apart from the pages, so Node can test them without a browser.

## §6 Naming conventions

- Storage names: generic, never the app's name.
- Branches, issues and PRs: see CONTRIBUTING.md.

## §7 What NOT to do

- No real personal data or figures anywhere in the repo, in any form, including metadata about them (which accounts or periods exist). Treat every commit as public.
- No served file named like a tracker (ad blockers block it).
- No unsourced numbers.
- No new storage without updating the "Start over" path that erases it.
- Never name earlier projects in the repo, its docs or code.

## §8 Testing

Run before opening a PR and after every new commit:

```
python3 tools/check_tag_versions.py
```

Report honestly, including what wasn't verified.

## §9 Changelog discipline

See [CONTRIBUTING.md §7](CONTRIBUTING.md#7-versions-and-the-changelog).
