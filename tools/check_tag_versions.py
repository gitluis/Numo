#!/usr/bin/env python3
"""Check tools/tag_versions.py against throwaway git repos.

Each case builds a fresh repo in a temp folder, runs the tagging script with
--no-push and checks the outcome. Nothing touches this repository.

Usage: python3 tools/check_tag_versions.py
"""

import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / "tag_versions.py"

sys.path.insert(0, str(HERE))
import tag_versions as tv  # noqa: E402


def sh(repo: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(repo), *args], check=True,
                          capture_output=True, text=True).stdout.strip()


def make_repo(tmp: Path, changelog: str, current: str = "0.1.0",
              subject: str = "v0.1.0: Build the shell (#2)") -> Path:
    repo = tmp / "repo"
    repo.mkdir()
    sh(repo, "init", "-q", "-b", "master")
    sh(repo, "config", "user.name", "check")
    sh(repo, "config", "user.email", "check@example.com")
    (repo / "CHANGELOG.md").write_text(changelog, encoding="utf-8")
    (repo / "CLAUDE.md").write_text(
        f"# CLAUDE.md\n\nCurrent version: v{current} — test\n", encoding="utf-8")
    write_app_version(repo, current)
    sh(repo, "add", ".")
    sh(repo, "commit", "-q", "-m", subject)
    return repo


def write_app_version(repo: Path, version: str) -> None:
    config = repo / "app" / "js" / "config.js"
    config.parent.mkdir(parents=True, exist_ok=True)
    config.write_text(f"export const APP_VERSION = '{version}';\n", encoding="utf-8")


def commit(repo: Path, changelog: str, current: str, subject: str) -> None:
    (repo / "CHANGELOG.md").write_text(changelog, encoding="utf-8")
    (repo / "CLAUDE.md").write_text(
        f"# CLAUDE.md\n\nCurrent version: v{current} — test\n", encoding="utf-8")
    write_app_version(repo, current)
    sh(repo, "commit", "-qam", subject)


def cl(heading: str, body: str = "### Added\n- Something.") -> str:
    return f"# Changelog\n\n{heading}\n\n{body}\n\n## 2026-12-01 · #1\n\n- Older.\n"


def outcome(repo: Path, notes: Path | None = None) -> tuple[bool, str]:
    try:
        return True, tv.run(repo, push=False,
                            notes_file=str(notes) if notes else None)
    except tv.Fail as e:
        return False, str(e)


CASES = []


def case(fn):
    CASES.append(fn)
    return fn


@case
def dated_entry_is_skipped(tmp):
    repo = make_repo(tmp, cl("## 2026-12-09 · #3"),
                     subject="Set up the workflow (#3)")
    ok, msg = outcome(repo)
    assert ok and msg.startswith("skipped"), msg
    assert sh(repo, "tag") == "", "a dated entry must not be tagged"


@case
def versioned_entry_is_tagged(tmp):
    repo = make_repo(tmp, cl("## [0.1.0] — 2026-12-09"))
    ok, msg = outcome(repo)
    assert ok and msg.startswith("tagged v0.1.0"), msg
    assert sh(repo, "tag") == "v0.1.0"
    assert sh(repo, "tag", "-l", "--format=%(contents:subject)", "v0.1.0") == \
        "v0.1.0: Build the shell", "message is the PR title without (#N)"
    assert sh(repo, "cat-file", "-t", "v0.1.0") == "tag", "must be annotated"


@case
def rerun_on_same_commit_is_fine(tmp):
    repo = make_repo(tmp, cl("## [0.1.0] — 2026-12-09"))
    outcome(repo)
    ok, msg = outcome(repo)
    assert ok and "already on HEAD" in msg, msg


@case
def leftover_version_placeholder_fails(tmp):
    repo = make_repo(tmp, cl("## [X.Y.Z] — 2026-12-09"))
    ok, msg = outcome(repo)
    assert not ok and "X.Y.Z" in msg, msg


@case
def leftover_date_placeholder_fails(tmp):
    repo = make_repo(tmp, cl("## YYYY-MM-DD · #3"))
    ok, msg = outcome(repo)
    assert not ok and "YYYY-MM-DD" in msg, msg


@case
def leftover_pr_placeholder_fails(tmp):
    repo = make_repo(tmp, cl("## 2026-12-09 · #N"))
    ok, msg = outcome(repo)
    assert not ok and "#N" in msg, msg


@case
def claude_md_mismatch_fails(tmp):
    repo = make_repo(tmp, cl("## [0.2.0] — 2026-12-09"), current="0.1.0")
    ok, msg = outcome(repo)
    assert not ok and "mismatch" in msg, msg


@case
def app_version_mismatch_fails(tmp):
    repo = make_repo(tmp, cl("## [0.1.0] — 2026-12-09"))
    write_app_version(repo, "X.Y.Z")
    sh(repo, "commit", "-qam", "Leave the app's version unset")
    ok, msg = outcome(repo)
    assert not ok and "app/js/config.js says X.Y.Z" in msg, msg
    assert sh(repo, "tag") == "", "a mismatch must not be tagged"


@case
def missing_bump_fails(tmp):
    repo = make_repo(tmp, cl("## [0.2.0] — 2026-12-09"), current="0.2.0")
    outcome(repo)
    commit(repo, cl("## [0.1.5] — 2026-12-10"), "0.1.5", "v0.1.5: Older (#4)")
    ok, msg = outcome(repo)
    assert not ok and "missing bump" in msg, msg


@case
def taken_version_fails(tmp):
    repo = make_repo(tmp, cl("## [0.1.0] — 2026-12-09"))
    outcome(repo)
    commit(repo, cl("## [0.1.0] — 2026-12-10"), "0.1.0", "v0.1.0: Again (#4)")
    ok, msg = outcome(repo)
    assert not ok and "taken" in msg, msg


@case
def bad_heading_fails(tmp):
    repo = make_repo(tmp, cl("## Unreleased"))
    ok, msg = outcome(repo)
    assert not ok and "heading" in msg, msg


@case
def release_notes_only_from_1_0_0(tmp):
    repo = make_repo(tmp, cl("## [0.9.0] — 2026-12-09"), current="0.9.0")
    notes = tmp / "notes.md"
    outcome(repo, notes)
    assert not notes.exists(), "no release notes before v1.0.0"
    commit(repo, cl("## [1.0.0] — 2026-12-10", "### Added\n- First release."),
           "1.0.0", "v1.0.0: First usable release (#5)")
    ok, msg = outcome(repo, notes)
    assert ok, msg
    assert notes.read_text(encoding="utf-8").strip() == \
        "### Added\n- First release."


@case
def rerun_rewrites_release_notes(tmp):
    repo = make_repo(tmp, cl("## [1.0.0] — 2026-12-10", "### Added\n- First release."),
                     current="1.0.0", subject="v1.0.0: First usable release (#5)")
    outcome(repo)
    notes = tmp / "notes.md"
    ok, msg = outcome(repo, notes)
    assert ok and "already on HEAD" in msg, msg
    assert notes.exists(), "a rerun must write the notes so a failed release can be retried"


def main() -> int:
    failed = 0
    for fn in CASES:
        with tempfile.TemporaryDirectory() as d:
            try:
                fn(Path(d))
                print(f"✅ {fn.__name__}")
            except AssertionError as e:
                failed += 1
                print(f"❌ {fn.__name__}: {e}")
    print(f"{len(CASES) - failed}/{len(CASES)} passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
