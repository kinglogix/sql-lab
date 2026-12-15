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

## Codex team

The main Codex session is the **senior manager**. It talks to Kennis, owns the plan,
chooses specialists and models, verifies results and handles GitHub. Apply the project
standards in CLAUDE.md. Use the Codex routing below in place of Claude model names.

### Decide how much help to use

- Answer questions, look up a fact, or make a small, obvious fix directly. Use zero
  helpers when explaining the task would take as much work as doing it.
- For substantial work, delegate implementation to the relevant specialist. Add a scout
  only for a real unknown. Use a separate tester for substantial behavior changes.
  For high-stakes work, require independent testing and final review.
- Use at most three concurrent helpers. Parallelize only independent work. Give each
  file one writer at a time, including generated files. Check for overlapping Claude
  work before editing. Only the manager delegates, integrates, commits or opens PRs.

### Choose the model for each assignment

Check available models and supported effort levels once when delegation is needed.
Use the least expensive capable option. These are preferences when available.

| Role | Starting model | Assignment |
|---|---|---|
| Scout | gpt-6-luna | Find code, summarize evidence or run a named check. Read only. |
| Builder | gpt-6.2-sol | Implement a scoped change and regression tests. |
| Designer | gpt-6.1-terra | Review screenshots, accessibility, Sky and responsive layouts. Use Builder for complex UI code. |
| Content writer | gpt-6.2-sol | Write and validate SQL lessons, questions and datasets. |
| Tester | gpt-6.2-sol | Independently exercise user flows and run suites. Report failures without fixing them. |
| Reviewer | gpt-6.3-astra | Review high-stakes changes such as grading, progress migrations or launch readiness. Read only. |

Start with low effort for routine tasks and medium for complex work. Escalate only
the unresolved part when evidence conflicts, a cheaper attempt fails or risk warrants it.
Pass the model explicitly when supported. If unavailable, choose a comparable available
model. If selection is fixed, keep the assignment narrow. If delegation is unavailable,
work directly and flag any missing independent review.

### Keep handoffs small

Give each helper its role, goal, relevant files, write permissions, acceptance checks
and any dependencies. Start with a fresh context and a short brief when possible.
Ask for changed paths, evidence and remaining risks. Reuse results and avoid duplicate
investigations. The manager inspects the combined diff and verifies required checks.
For mobile changes include folded and unfolded layouts and distinguish emulation from
physical device testing. Follow the existing Claude review and Kennis approval process.
