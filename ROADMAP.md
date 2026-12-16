# SQL Lab roadmap

The live board is the Sheet "SQL Lab roadmap": https://claude.ai/artifact/1AFw2eGWmifs3Cuwte7urB
(Status: Your call / Now / Next / Later / Idea / Done). Update it whenever work starts, finishes or a decision lands.

Working rules
- Every change ships to both builds: the Claude artifact (python3 src/build.py, publish site/index.html) and the
  standalone app (python3 src/build_app.py -> dist/, re-zip for Kennis / later push to GitHub Pages).
- Run all suites before publishing (test/*.py, node test/editorkit_fmt.js, test/app_build.py).
- Commit after each piece of work; plans for multi-step work live in concepts/*/PLAN.md.
- Kennis approves big changes before they go live; lofi style, calm UI, Sky never tacky; help with typing, never deciding.

Home declutter (2026-12-16, branch claude/home-declutter, not yet shipped): one "Up next" card with one primary button, a
four-stop path strip, two quiet "Short on time?" pills, no streak; first-open screen; two columns on desktop. Plan:
concepts/home/PLAN.md. Tests: test/home2.py. Waiting on: Kennis to review screenshots, then merge and publish.
