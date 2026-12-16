---
name: review-qa
description: Review, test and (on the owner's run) merge one ready pull request in this repo. Use when the user types /review-qa [effort] [flags] [--no-merge] <PR|branch|commit|range|path>.
---

# /review-qa [effort] [flags] [--no-merge] <PR|branch|commit|range|path>

Reviews, tests and ticks one ready PR, and merges it when @gitluis runs it without `--no-merge`. Follow CONTRIBUTING.md §4–§6.

- Takes the same arguments as `/code-review`, plus `--fix` and `--comment` on PRs.
- Typed by @gitluis without `--no-merge`: approval to merge once every check passes. It covers the commits this run adds.
- Anyone else's run counts as `--no-merge`.

## Preflight: stop and say why when

No such PR; it's a draft; it's closed; its stack base hasn't merged; its branch name is random; or it closes no issue.

## Steps

1. **Sync:** merge the latest master in. If conflicts were resolved, say so in a PR comment.
2. **Review:** one round. Sort each finding into *fix in this PR*, *new issue* or *not a bug*. Undo `--fix` edits for the last two. Commit fixes as `<what> (review fix)`. Reply to and resolve every thread this run posted. A second, low-effort round only if fixes touched risky code.
3. **Description:** update it in place. Post deferred findings as one `## Proposed new issues` comment.
4. **QA:** run every *Manual QA step* in a fresh browser profile with sample data only. Desk-check steps that can't be run, marked ⏭️ Skipped with the reason. Post `## QA results: <n>/<total> pass` with a table. Screenshots of failures stay in the session.
5. **Version or date:** one commit (CONTRIBUTING.md §4.2). Dates use `TZ=America/Puerto_Rico date +%F`.
6. **Checklist:** tick items this run tested (`Done: <how>` or `Failed: <why>`). Add the note "Boxes ticked by Claude during /review-qa on <date>." Make sure each closed issue has its type label, an assignee and, for bugs, a priority.
7. **Merge** only when everything holds: every box ticked, version or date set, title right, checks green, QA passed, threads resolved, no foreign commits, merge order respected, no open blockers, and it's @gitluis's run. First record the approval in a PR comment (who, date, exact words, session link). Merge commit title: `<PR title> (#N)`.
8. Update the Roadmap and the Merge plan (links in the project instructions).

## Report

A table of fixes made; a table of proposed issues with recommendations; PRs now behind master; QA results; checklist items left for @gitluis; and the outcome (merged, or why not).
