# Changelog

Every change is listed here, newest first. App changes get a version; other changes get a dated entry. Dates are in America/Puerto_Rico. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [X.Y.Z] — YYYY-MM-DD

### Added
- Staging only: a start page at dev.numodash.com that lists the open pull requests, and a staging bar above each preview to switch pull request, compare it with what's live, and try wording, layout and chart changes that are copied out as a PR comment. Nothing changes on numodash.com.
- Live on staging: /pr-N/live/ shows the version numodash.com runs, on its own database, and the footer reads "Staging · Live" with master's commit.
- Every figure is marked where it's formatted, so the Edit panel never offers to reword an amount, a date or anything calculated.
- The staging router gets Previews of its own, so a change to staging can be checked before it merges.
- `npm run serve:staging`: staging on this computer, with invented pull requests, and browser tests of the start page, the bar and the Edit panel.

## 2026-12-18 · #16

- Staging finds open PRs again after the repo's rename to `Numo`: the router matches the repo name whatever its letter case, as GitHub does, with a logic test.
- Set the router's `REPO` and the issue chooser's CONTRIBUTING link to `gitluis/Numo`.
- Pinned `package.json`'s name to `numo`, so `package-lock.json` no longer follows the folder's name.

## [0.1.0] — 2026-12-18

### Added
- The app's shell: the app bar with the Numo mark and the Accounts tab, a menu below 1000 wide, the page column and the shared drawer, in Clarity's colours, type and spacing.
- A footer always in view: the name and version on numodash.com; the environment, the PR and the commit on staging and on a local checkout.
- Hosting on Cloudflare Workers: production at numodash.com, and staging at dev.numodash.com, where /pr-N/ shows that PR's Preview. Both sit behind Cloudflare Access.
- A strict Content Security Policy in the page, and headers that forbid framing and send no referrer.
- `npm run serve` for local runs, and browser tests of the shell, including one that fails if the page requests anything outside the app and cdnjs.

## 2026-12-15 · #5

- Set up the test tools: a type check of the JSDoc in plain JavaScript, logic tests with Node's test runner and browser tests with Playwright in Chromium and WebKit, all pinned to exact versions.
- Added the Checks workflow, which runs every check on every pull request and every push to master.
- Listed the test commands in CLAUDE.md §8 and the test files in §3, and ignored the test output folders.

## 2026-12-15 · #2

- Set up how work moves through the repo: CLAUDE.md, CONTRIBUTING.md, this changelog and a .gitignore safety net for real bank files.
- Added Bug, Feature and Task issue forms and the pull request template.
- Added the tag-versions workflow, its script and a check for the script.
- Added the Claude Code skills /new-issue, /draft-pr and /review-qa.
- Renamed the app to Numo, and kept the Numo name and logo out of the license.
- Recorded the GitHub rulesets now turned on for master, version tags and branch names.
- Recorded that data stored in the browser is locked with the data key once sync ships, and that Numo locks after a while unused.
