<!--
Fill in each section. Delete the parts that don't apply, and every comment, before opening.
Sections use ##, subsections ###. No --- separators. <details> is fine for tall images.
-->

<!-- Only when order matters: -->
**Merge order:** #NN → **#MM (this PR)** → #KK

<!-- Only for a stacked PR, with the owner's OK recorded in a comment: -->
> **Stacked on #NN**

## Summary

What the change is, in a few lines. The problem is described in the issue.

**Suggested version:** vX.Y.Z (patch, Z)
<!-- Or: (minor, Y) / (major, X), written literally. A PR that changes no app files: **Suggested version:** None (no app change) -->

## Issues

- Closes #N
- Blocked by #N (open / closed)
- Related to #N: why it's left out

## Root cause

<!-- Bugs only: why it happened. -->

## What changed

### Files

Files touched and what changed in each.

### Design

<!-- UI changes only: the agreed design's canvas link, one line on what was chosen, and the chosen boards. -->

### Behavior

What the user sees differently, and where the build differs from the design.

### Trade-offs

Choices made and what they cost.

### New issues found

Links to issues filed with the owner's go, or "None".

## Testing

### Automated checks

**Environment:** <!-- OS, browser --> · **Commit:** `<!-- short SHA -->` · **Passed:** <!-- n/total -->

| Check | Result | Notes |
|---|---|---|
| Version matches CHANGELOG, app and CLAUDE.md, and is next after master | ⏭️ Skipped | No version yet |

### Not verified

What the tests couldn't cover.

### Manual QA steps

**Setup:** check out `<!-- branch -->`, run `python3 -m http.server 8000`, open http://localhost:8000 in a private window, load the sample data.

1. Follow the steps in #N → you should see *What should happen* from #N.
2. Click **…** → you should see …

## Checklist before merge

- [ ] #N: *Done when* is met
- [ ] Latest changes entry (app change only)
- [ ] Decisions for @gitluis

Session: <!-- session link, or a Sessions: list, oldest first -->
