#!/usr/bin/env python3
"""Tag the merge commit with the version at the top of CHANGELOG.md.

Runs on every push to master (.github/workflows/tag-versions.yml) and can be
run by hand. Tags are never made, moved or deleted any other way.

What it does, in order:
- Reads the top entry of CHANGELOG.md.
- A dated entry (no app change), "## YYYY-MM-DD · #N", is skipped: no tag.
- A versioned entry, "## [X.Y.Z] — YYYY-MM-DD", is checked and tagged vX.Y.Z,
  annotated, on HEAD, with the merge commit's PR title as the message.
- From v1.0.0 on, it also prints the entry's notes for the GitHub Release.

It fails loudly, and tags nothing, when:
- a placeholder is left over (X.Y.Z, YYYY-MM-DD or #N),
- the version doesn't match "Current version" in CLAUDE.md, or the app's
  version (once APP_VERSION_FILES lists where the app keeps it),
- the version isn't higher than the newest existing tag (missing bump),
- the tag already exists on another commit (taken version).
A tag that already exists on HEAD is fine: a rerun only rewrites the release
notes, so a failed release step can be retried.

Usage: python3 tools/tag_versions.py [--repo PATH] [--no-push] [--notes FILE]
"""

import argparse
import re
import subprocess
import sys
from pathlib import Path

# Files that hold the app's version, with a regex whose group 1 is the version.
# Empty until the first Accounts PR decides where the app keeps its version.
APP_VERSION_FILES: list[tuple[str, str]] = []

VERSIONED = re.compile(r"^## \[(\d+)\.(\d+)\.(\d+)\] — (\d{4}-\d{2}-\d{2})$")
DATED = re.compile(r"^## (\d{4}-\d{2}-\d{2}) · #(\d+)$")
CURRENT = re.compile(r"^Current version: v(\d+\.\d+\.\d+)\b", re.M)
TAG = re.compile(r"^v(\d+)\.(\d+)\.(\d+)$")
PLACEHOLDERS = ("X.Y.Z", "YYYY-MM-DD", "#N")


class Fail(Exception):
    pass


def git(repo: Path, *args: str) -> str:
    out = subprocess.run(["git", "-C", str(repo), *args],
                         capture_output=True, text=True)
    if out.returncode != 0:
        raise Fail(f"git {' '.join(args)} failed: {out.stderr.strip()}")
    return out.stdout.strip()


def top_entry(changelog: str) -> tuple[str, str]:
    """Return the first '## ' heading and the body under it."""
    lines = changelog.splitlines()
    for i, line in enumerate(lines):
        if line.startswith("## "):
            body = []
            for nxt in lines[i + 1:]:
                if nxt.startswith("## "):
                    break
                body.append(nxt)
            return line.strip(), "\n".join(body).strip()
    raise Fail("CHANGELOG.md has no '## ' entry")


def write_notes(notes_file: str | None, ver: tuple[int, ...], body: str) -> None:
    """From v1.0.0 on, write the entry's notes for the GitHub Release."""
    if notes_file and ver[0] >= 1:
        Path(notes_file).write_text(body + "\n", encoding="utf-8")


def run(repo: Path, push: bool, notes_file: str | None) -> str:
    changelog_path = repo / "CHANGELOG.md"
    if not changelog_path.exists():
        raise Fail("CHANGELOG.md not found")
    heading, body = top_entry(changelog_path.read_text(encoding="utf-8"))

    for p in PLACEHOLDERS:
        if p in heading:
            raise Fail(f"leftover placeholder {p!r} in the top CHANGELOG "
                       f"heading: {heading}")

    if DATED.match(heading):
        return f"skipped: dated entry, no app change ({heading})"

    m = VERSIONED.match(heading)
    if not m:
        raise Fail(f"top CHANGELOG heading isn't '## [X.Y.Z] — YYYY-MM-DD' "
                   f"or '## YYYY-MM-DD · #N': {heading}")
    if "X.Y.Z" in body:
        raise Fail("leftover placeholder 'X.Y.Z' in the top CHANGELOG entry")
    ver = tuple(int(x) for x in m.group(1, 2, 3))
    version = "%d.%d.%d" % ver
    tag = "v" + version

    claude = repo / "CLAUDE.md"
    cm = CURRENT.search(claude.read_text(encoding="utf-8")) if claude.exists() else None
    if not cm:
        raise Fail("CLAUDE.md has no 'Current version: vX.Y.Z' line")
    if cm.group(1) != version:
        raise Fail(f"version mismatch: CHANGELOG says {version}, "
                   f"CLAUDE.md says {cm.group(1)}")
    for rel, pattern in APP_VERSION_FILES:
        text = (repo / rel).read_text(encoding="utf-8")
        am = re.search(pattern, text)
        if not am:
            raise Fail(f"no version found in {rel}")
        if am.group(1) != version:
            raise Fail(f"version mismatch: CHANGELOG says {version}, "
                       f"{rel} says {am.group(1)}")

    head = git(repo, "rev-parse", "HEAD")
    existing = git(repo, "tag", "--list", "v*").split()
    if tag in existing:
        tagged = git(repo, "rev-list", "-n", "1", tag)
        if tagged == head:
            write_notes(notes_file, ver, body)
            return f"ok: {tag} already on HEAD, nothing to do"
        raise Fail(f"version taken: {tag} already tags {tagged[:7]}, "
                   f"not HEAD {head[:7]}")
    older = [tuple(int(x) for x in t.group(1, 2, 3))
             for t in (TAG.match(e) for e in existing) if t]
    if older and ver <= max(older):
        raise Fail(f"missing bump: {tag} isn't higher than "
                   "v%d.%d.%d" % max(older))

    subject = git(repo, "log", "-1", "--format=%s")
    title = re.sub(r" \(#\d+\)$", "", subject)
    git(repo, "tag", "-a", tag, "-m", title, head)
    if push:
        git(repo, "push", "origin", tag)
    write_notes(notes_file, ver, body)
    return f"tagged {tag} on {head[:7]}: {title}"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--repo", default=".")
    ap.add_argument("--no-push", action="store_true",
                    help="create the tag locally only")
    ap.add_argument("--notes",
                    help="from v1.0.0 on, write the entry's notes here")
    a = ap.parse_args()
    try:
        print(run(Path(a.repo), push=not a.no_push, notes_file=a.notes))
    except Fail as e:
        print(f"::error::{e}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
