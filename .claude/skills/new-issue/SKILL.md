---
name: new-issue
description: File one GitHub issue in this repo using its Bug, Feature or Task form. Use when asked to file, open or create an issue, or when the user types /new-issue [bug|feature|task] [about].
---

# /new-issue [bug|feature|task] [about]

Files exactly one issue. Typing this skill, or asking for what it does, is the go for this one action. Follow CONTRIBUTING.md §2.

## Steps

1. **One goal.** If the request covers more than one goal, propose a split and stop.
2. **Pick the form** (Bug, Feature or Task) and its type label (CONTRIBUTING.md §2.1). If the type is unclear, ask.
3. **Search for duplicates** among open and closed issues. If one exists, link it and stop.
4. **Title:** the problem or goal in plain words, sentence case, no period, about 60 characters at most. A bug's title is the symptom, not the fix. No type prefix, no version.
5. **Body:** the form's field labels as `### ` headings, in the form's order. `_No response_` for an empty optional field. Read `.github/ISSUE_TEMPLATE/<form>.yml` for the exact labels.
6. **Privacy:** check the whole body for real bank data or personal information. Only then tick the privacy box (`- [x] …` with the form's exact text).
7. End the body with `Session: <link>`.
8. **Labels:** exactly one type label. Priority (`high`, `medium`, `low`) is required on every bug; if unsure, ask. Add `design`, `accessibility` or `idea` when they fit.
9. **Assignee:** none, unless the person in this session is taking it.
10. **Milestone:** never assign one. Suggest one in the report if it fits.
11. **File it.** Then set each `Blocked by #N` as a GitHub dependency:
    `POST /repos/{owner}/{repo}/issues/{n}/dependencies/blocked_by` with `issue_id` = the blocking issue's numeric id.
12. **Re-read** the filed issue to confirm the body, labels and dependencies.
13. **Decisions:** if something needs @gitluis's decision, @mention him in a comment that says what needs deciding.
14. Add the issue to the Roadmap and the Merge plan (links in the project instructions).

## Report

The issue link, its labels, any suggested milestone, dependencies set, and any assumptions made.

## Stop and ask when

The type, the priority or a dependency is unclear.
