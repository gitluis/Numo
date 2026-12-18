# Contributing

How work moves through this repository: issues, branches, pull requests, approvals and versions. It applies to everyone, people and Claude alike. The owner is @gitluis. Nothing reaches master except through a pull request he approves.

## 1. Before you start

- **Privacy:** real bank data and personal figures never enter the repo, in any form: code, docs, samples, commits, issues, PRs, comments or screenshots, including metadata about them. Use synthetic sample data. Treat every commit as public; a slip means rewriting history.
- **Go first:** no issue or PR (drafts included) without @gitluis's go.
- **Contributions:** outside contributions aren't open for now. The code is licensed under [PolyForm Noncommercial 1.0.0](LICENSE.txt).
- **Language:** everything is written in English.

## 2. Issues

- Issues are the backlog of agreed work. Every change starts as an issue, and every PR closes at least one. Ideas still waiting on a decision live in the Roadmap, not in issues.
- One goal per issue. A PR may close several.
- Use a form: Bug, Feature or Task. Blank issues are off. Issues filed by Claude use the form's headings, in the same order; an empty optional field reads `_No response_`.
- **Related issues** is required: `Blocked by #N`, `Blocks #N`, `Related to #N`, or `None`. Each `Blocked by` is also set as a GitHub issue dependency.
- **Title:** the problem or goal in plain words, sentence case, no period, about 60 characters at most. A bug's title is the symptom a user sees, not the fix. No type prefix, no version.
- **Assignee:** none until someone picks it up; whoever starts assigns themselves, at the latest when the draft PR opens.
- **Needs a decision:** @mention @gitluis in a comment that says what needs deciding.
- **Milestone:** consider whether one fits, but ask @gitluis before assigning one.
- **Won't fix:** close as not planned, with the reason. **Duplicate:** close as duplicate, with a link.
- Priority and milestone go on issues only, never on PRs.

### 2.1 Labels

Exactly one type label per issue:

| Label | Form | For |
|---|---|---|
| `bug` | Bug | Something in the app is wrong |
| `new-feature` | Feature | A new page or capability |
| `enhancement` | Feature | Improving something that exists |
| `task` | Task | General work |
| `test` | Task | Test and check scripts only |
| `docs` | Task | Documentation |
| `workflow` | Task | How we work: CONTRIBUTING, CLAUDE.md, skills, templates |
| `data` | Task | Reference data and its sources |

Plus, when they fit: `design`, `accessibility`, `stacked`, `idea`.

**Priority** (`high`, `medium`, `low`) is required on every bug, judged by user impact: `high` = wrong figures, data lost or the app unusable; `medium` = broken, with a workaround; `low` = cosmetic, copy or wording.

## 3. Branches

- Never commit directly to master. Never force-push a branch that has a PR.
- **Name:** short kebab-case, lowercase letters, digits and dashes, at most 59 characters, so `<branch>-app` fits one DNS label for its staging Preview. Closing one issue: the issue number first, then a prefix, such as `12-fix-date-format`. Closing several: no number, such as `workflow-issue-forms`.
- **Prefix:** `fix-`, `feat-`, `enhance-`, `task-`, `test-`, `docs-`, `workflow-`, `data-`, usually matching the type label.
- Never use random or auto-generated names.
- Don't rename a branch that has a PR; GitHub closes the PR.
- `design-images` is the one special branch, created when the first PR needs it. It holds PR images, shares no history with master, never merges and is never deleted. Never base work on it.
- Branches are deleted automatically on merge.

## 4. Pull requests

- Every PR closes at least one issue, fully. No partial fixes: split the issue instead.
- One PR per goal. Related issues are fine; unrelated changes, or a bug fix inside a feature, are not.
- Review changes go on the PR's own branch, not a new PR.
- **Labels:** the type labels of the issues it closes, added when it opens.
- **Tests:** run the CLAUDE.md §8 checks before opening and after every new commit. Report honestly, including what wasn't verified.
- **CHANGELOG** entry from the start (§7). App changes also add their Latest changes entry from the start, once that page exists.
- **Title:** the short title alone until its version is set just before merging, then `vX.Y.Z: Short title`. No issue number in the title; the merge commit adds `(#N)`.
- Use the PR template. Delete the parts that don't apply.

### 4.1 Drafts

- Every new PR is a draft unless @gitluis says to open it ready.
- A draft has no version. Its *Suggested version* reads `vX.Y.Z (patch, Z)`, `(minor, Y)` or `(major, X)`, written literally. On its branch the CHANGELOG heading is `## [X.Y.Z] — YYYY-MM-DD`; CLAUDE.md's *Current version* stays at master's.
- A PR that changes no app files gets no version: *Suggested version: None (no app change)*, and the CHANGELOG heading is `## YYYY-MM-DD · #N`, with its own PR number.
- Until the version is set, the PR's version check reads ⏭️ Skipped, never ❌.

### 4.2 Before merging: the version or the date

One commit, just before merging (usually by `/review-qa`):
- **App change:** set the version `vX.Y.Z`: the next version after master's for the PR's bump. Replace every `X.Y.Z`, set the CHANGELOG date, update CLAUDE.md's *Current version* and every other version spot, retitle the PR `vX.Y.Z: …` and replace *Suggested version*.
- **No app change:** first re-check that it really changes no app files, then fill in the date: `## YYYY-MM-DD · #N`.
- "The day" is the day in America/Puerto_Rico: `TZ=America/Puerto_Rico date +%F`, never UTC.
- If master takes that number before the merge, set it again.

### 4.3 Independent PRs, stacks and merge order

- Independent by default: branch from the latest master and target master. Never base work on another open PR's branch.
- Need unmerged code? Wait for it to merge, or prepare locally and rebase before pushing.
- Stacking only with @gitluis's OK, recorded in a PR comment (who, date, exact words, session link). Then: base on that branch, add the `stacked` label and a stacked note with the merge order at the top, merge earlier commits forward, and retarget to master after the base merges.
- When order matters, put a merge order line at the top: `**Merge order:** #NN → **#MM (this PR)** → #KK`.
- A PR explains its effect on other PRs only in its own description; never edit another PR's description. When it must merge before an existing PR, set `Blocked by` on that PR's issue as a GitHub dependency.

### 4.4 Images

- Designs come first. The agreed boards go under *Design* in the PR, never in the issue.
- Build screenshots go under *Behavior*: before and after, wherever the change shows.
- Images are stored on the `design-images` branch, one folder per issue (`<issue>/<board>.png`, `<issue>/screens/<name>.png`), and linked by commit SHA so they survive branch deletion. Nothing on master.
- Only agreed boards, compressed, each checked for real data before committing (git keeps images forever).

## 5. Syncing with master

When GitHub says a PR is out of date or conflicts:
- Merge the latest master into the PR branch. Never rebase or force-push a PR branch. In CHANGELOG, keep master's entries and put this PR's on top.
- Keep version placeholders. If the version was already set and master now has that number or higher, set it again.
- Comment on the PR: conflicts resolved, and any renumbering (old → new).

## 6. Approval and merging

- Only @gitluis approves a merge: on GitHub, in chat with Claude, or by running `/review-qa` without `--no-merge`. Chat and `/review-qa` approvals are recorded in a PR comment before merging.
- New commits after an approval need a fresh one, except commits added during @gitluis's own `/review-qa` run when every check passes.
- **Checklist:** one *Done when* item per closed issue, plus decisions for @gitluis. Ticked only after testing (`Done: <how>`). Items that can't be tested (taste, wording, a real device, real data) stay for @gitluis.
- No merge while a `Blocked by` issue is open, or before PRs ahead in the merge order.
- Merge commits are titled `<PR title> (#N)`. GitHub closes the `Closes #N` issues and deletes the branch.

**Enforcement.** GitHub rulesets enforce these rules. @gitluis turned them on on 2026-12-14. All are Active, and no one can bypass them, @gitluis included:

| Ruleset | Target | Rules |
|---|---|---|
| Protect master | `master` | PR required (0 approvals), conversations resolved, no force-push, no deletion |
| Version tags | tags `v*` | No deletion, no update or move, no force-push; creation allowed for the workflow |
| Block Claude from pushing random branches | `claude/**/*` | No creation, no force-push |
| Protect design-images | `design-images` | No deletion, no force-push |

- PRs need 0 approvals because GitHub doesn't let the owner approve his own PR; @gitluis's approval is recorded in a PR comment, as above.
- Once the checks workflow is on master, Protect master also requires the `checks` status check to pass, from GitHub Actions, with the branch up to date with master.
- Settings, General: automatically delete head branches is on.

Any change to them is recorded here.

## 7. Versions and the changelog

Every change gets a CHANGELOG entry; only app changes get a version. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

```
## [0.2.0] — 2026-12-20

### Added
- …

### Fixed
- …
```

A change with no app files:

```
## 2026-12-20 · #14

- …
```

**Bumps** (`vX.Y.Z`, from the biggest app change in the PR):
- **Patch (Z):** bug fixes, minor changes, refactors under 70% of the app's code.
- **Minor (Y):** new features, or a storage change that migrates or clears saved data. Resets Z.
- **Major (X):** a refactor of 70% or more of the app's own code, a redesign, or an idea shift. Resets Y and Z.
- The repo starts at **v0.1.0** and stays on 0.x until the 1.0.0 checklist is met; until then a major change bumps the minor. The checklist is written here once it's agreed.

On every bump, update: CHANGELOG, the version in the app, *Current version* in CLAUDE.md, and the PR's Latest changes entry (once that page exists).

**Tags and releases.** `.github/workflows/tag-versions.yml` runs on every push to master. It reads the top CHANGELOG entry, checks it, and tags the merge commit `vX.Y.Z` (annotated, with the PR title as its message). Dated entries are skipped. It fails loudly on a leftover placeholder, a version mismatch, a missing bump or a taken version; fix it in a new PR. From v1.0.0 on it also creates a GitHub Release with the CHANGELOG entry as notes. Tags are never made, moved or deleted by hand. Every Action is pinned to a full commit SHA, with its version in a comment.
