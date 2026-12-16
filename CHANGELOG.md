# Changelog

Every change is listed here, newest first. App changes get a version; other changes get a dated entry. Dates are in America/Puerto_Rico. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [X.Y.Z] — YYYY-MM-DD

### Added
- The storage layer: one on-device database, schema version 1, with the two stores the Accounts page needs: accounts and the starting-balance history. Later pages add their own stores with a migration. Pages reach saved data only through it.
- Every record keeps a stable ID, an update time set on every change, and a delete marker instead of being removed. Reads skip deleted records, and a delete can be undone.
- Backup (plain JSON with its schema version), Restore (checks the file, then replaces everything or nothing) and Start over (erases every store on the device), as tested functions. Their buttons come with the Settings page.
- Plain messages when storage is blocked, full, unavailable, or was saved by a newer version.
- The app asks the browser to keep its data, and each staging PR folder keeps its own database.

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
