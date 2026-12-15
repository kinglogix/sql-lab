# SQL Lab: instructions for Codex (and any other coding agent)

Read **CLAUDE.md** first: it is the source of truth for what SQL Lab is, Kennis's standards, the brand
("Style and essence"), the project layout, and how to build and test. Everything there applies to you.

The essentials, in short:
- Users write SQL **from scratch**. Tools help with typing, never with deciding: no fill-in-the-blank, no answer hints.
- Lofi study-room look: colour tokens only (`src/lofi/lofi.src.css`), fonts Fredoka / Hanken Grotesk / JetBrains Mono,
  hand-drawn outlines via the `#lofi-wob` filter, day and night themes, nothing blinding. Sky the corgi is gentle,
  never tacky. Phones are first-class.
- Build: `python3 src/build.py && python3 src/build_app.py`. Test: all `test/*.py` (start `./test/serve.sh` in the same
  command), `node test/editorkit_fmt.js`, `python3 test/app_build.py`. All must pass.

How Codex works on this repo:
- Take one GitHub issue at a time. Work on a branch named `codex/<issue-number>-<short-name>`; never commit to main.
- Touch only the files the issue names; if you need others, say so in the pull request instead.
- Open a pull request that says what changed, which tests ran, and screenshots for anything visual.
  A Claude reviewer checks it before merge. Kennis approves big or visual changes.
