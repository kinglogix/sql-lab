# SQL Lab roadmap

The live board is the Sheet "SQL Lab roadmap": https://claude.ai/artifact/1AFw2eGWmifs3Cuwte7urB
(Status: Your call / Now / Next / Later / Idea / Done). Update it whenever work starts, finishes or a decision lands.

Working rules
- Every change ships to both builds: the Claude artifact (python3 src/build.py, publish site/index.html) and the
  standalone app (python3 src/build_app.py -> dist/, re-zip for Kennis / later push to GitHub Pages).
- Run all suites before publishing (test/*.py, node test/editorkit_fmt.js, test/app_build.py).
- Commit after each piece of work; plans for multi-step work live in concepts/*/PLAN.md.
- Kennis approves big changes before they go live; lofi style, calm UI, Sky never tacky; help with typing, never deciding.

Credit Portfolio archived (2026-12-16, Kennis's decision: focus on Northwind): dataset, credit exercise banks, lesson "At work"
callouts, generator scripts and the credit-only walk test moved to archive/ (nothing deleted); the app shows Northwind only, hides
the dataset switcher while there is one dataset, and falls back to Northwind if a learner's stored dataset is credit (saved credit
progress kept). Plan to bring it back as a "world" in the choose-your-own-dataset feature: archive/README.md. Tests: test/no_credit.py.

Home declutter (2026-12-16, branch claude/home-declutter, not yet shipped): one "Up next" card with one primary button, a
four-stop path strip, two quiet "Short on time?" pills, no streak; first-open screen; two columns on desktop. Plan:
concepts/home/PLAN.md. Tests: test/home2.py. Waiting on: Kennis to review screenshots, then merge and publish.

"Where are you starting?" (2026-12-16, branch claude/start-point, not yet shipped): first run asks the name, then three choices
(New to SQL / I've used SQL before / I write SQL regularly, or skip). The last two run an 8-card placement check in the quick-cards
UI (concepts/learn/content/cards/placement.json; one card per Path stop, predict/which/words/bug); a right card marks its stop
tested out (learn stops like a topic Test out, others in 'learnStops'); it stops at two misses in a row; Up next becomes the first
stop not tested out. Settings has the level and "Redo placement check"; the Path shows a soft "Tested out" tag. The owner build skips
it. Tests: test/start_point.py. Waiting on: Kennis to review screenshots (/tmp/startpt/).

- 2026-12-17: **Worlds live.** World picker ("What are you into?"), header switcher, Settings "Your worlds"; lessons stay Northwind; skills count across worlds (2 solves per skill). Starfall Arena filled to 100 questions covering all 49 skills. Credit archived (archive/README.md).
