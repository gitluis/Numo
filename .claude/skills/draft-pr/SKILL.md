---
name: draft-pr
description: Open one draft pull request in this repo for a branch that closes an existing issue. Use when asked to open or create a PR, or when the user types /draft-pr [branch] [short title].
---

# /draft-pr [branch] [short title]

Opens exactly one draft PR. Typing this skill, or asking for what it does, is the go for this one action. Follow CONTRIBUTING.md §4.

## 0. Preflight: stop and say why when

- No issue exists for the work. Ask for `/new-issue`; never file one from here.
- The change doesn't fully close its issue, or touches unrelated issues.
- The branch is `master`, is empty, or already has a PR.
- The branch name is random or auto-generated.
- It would stack on another open PR without @gitluis's OK recorded in a comment.

## 1. Sync with master

Rebase if the branch was never pushed; merge master in if it was. Never force-push.

## 2. Version placeholders

- **App change:** CHANGELOG heading `## [X.Y.Z] — YYYY-MM-DD`, the app's version `X.Y.Z`, and a Latest changes entry at the top (once that page exists). CLAUDE.md's *Current version* stays at master's.
- **No app change:** CHANGELOG heading `## YYYY-MM-DD · #N`. Set `#N` to this PR's number right after opening.

## 3. Run the checks

Every command in CLAUDE.md §8. Note what wasn't verified.

## 4. Images

For UI changes: the agreed boards under *Design*, build screenshots under *Behavior* (CONTRIBUTING.md §4.4).

## 5. Fill the PR template

`.github/pull_request_template.md`. Delete the parts that don't apply and every comment. *Suggested version* reads `vX.Y.Z (patch, Z)`, `(minor, Y)` or `(major, X)`, written literally, or `None (no app change)`. End with `Session: <link>`.

## 6. Open it

- Push the branch and open the PR as a draft, with the short title alone (no version, no issue number).
- Add the type labels of the issues it closes.
- For a no-app-change PR, commit the PR number into its CHANGELOG heading.
- Assign the issues it closes to the account this session acts as.
- Add the PR to the Roadmap and the Merge plan (links in the project instructions).

## Report

The PR link, its labels, the check results, images added, what wasn't verified, questions for the checklist, and any proposed new issues.
