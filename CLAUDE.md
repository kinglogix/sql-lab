# SQL Lab: handoff for Claude Code

SQL Lab (formerly "Northwind SQL Lab") is a browser SQL practice and learning app built for Kennis (VP, credit risk
reporting; strong in Tableau, learning SQL Server / T-SQL). Users write SQL **from scratch** against a familiar dataset,
with a corgi companion **Sky** (named after Kennis's wife) in a calm **lofi study-room** style. Goal: a product others
can use, on web, installable app (PWA) and later Play Store / App Store (Capacitor), and a brand for sibling products
(Python Lab, R Lab).

## Kennis's standards (follow these)
- **Write from scratch.** Tools help with *typing*, never with *deciding* (no fill-in-the-blank, no word tiles, no
  answer hints). Suggestions show names in scope, never "the right" ones. Strict mode = no suggestions.
- **Calm UI.** Lofi study room, warm paper colours, hand-drawn outlines (`#lofi-wob` filter), day/night themes;
  nothing blinding or near-white. Keep the existing fonts (Fredoka, Hanken Grotesk, JetBrains Mono) and colour tokens.
- **Sky is never tacky:** cute, gentle, celebrates small wins, pouts softly on mistakes, never depressing.
- **UI makes or breaks a launch.** Phone matters as much as desktop (5–10 minute sessions in a waiting room).
- **Kennis approves big changes** before they go live. Small fixes can ship.
- Agents are welcome; split work, and have a separate tester check high-stakes work.
- Talk to Kennis in plain words; he isn't a developer by trade.

## Layout
- `src/app.html`: the app (HTML/CSS/JS). `src/build.py` inlines everything into `site/index.html` (the Claude artifact
  build). `src/build_app.py` makes the standalone installable app in `dist/` (bundled libraries/fonts, manifest,
  icons, service worker, launcher, README). The app build has no personal details (name asked on first run).
- `site/engine.js`: SQL engine = sql.js (SQLite) + T-SQL translation (TOP, ISNULL, LEN, DATEADD/DATEDIFF/EOMONTH…),
  `compare` (order-insensitive, numbers within a cent) and `diff`. Known gaps vs SQL Server: AVG of ints returns a
  decimal; DATEPART, FORMAT, STRING_AGG unsupported.
- `src/editorkit.js`: formatter, key bar (two rows, flick up to insert, suggestion chips), typing helpers, bracket
  outline (+ "run this part"), alias tracking, snap-to-keyboard. `src/sky.js` (Sky), `src/seasons.js` (seasonal rooms,
  special days), `src/visuals.js` (lesson visuals), `src/learn.js` + `concepts/learn/` (lessons; window functions done).
- Data: `site/nw.json` + `site/questions.json` (Northwind, 84 questions incl. W1–W6), `site/datasets/credit/`
  (Credit Portfolio, 50 questions). Storage: localStorage keys prefixed `nwlab.` (Backup/Restore in Settings).
- `ROADMAP.md` + the roadmap Sheet (https://claude.ai/artifact/1AFw2eGWmifs3Cuwte7urB): status of everything.
  `concepts/*/PLAN.md`: plans for multi-step work; tick items as they finish.

## Build, test, ship
- `python3 src/build.py` then `python3 src/build_app.py`.
- Tests: Playwright suites in `test/*.py` (start the server in the same command: `./test/serve.sh && python3 test/X.py`;
  helper `test/ac.py` serves CDN files offline), `node test/editorkit_fmt.js`, `python3 test/app_build.py`.
  Run them all before shipping.
- Every change ships to **both** builds (the web/app build and, while it exists, the Claude artifact).
- Commit after each piece of work. Update the roadmap when work starts, finishes or a decision lands.

## Open decisions (Kennis's call)
- Umbrella brand name (family under Sky, or neutral).
- AI tutor outside Claude: own Anthropic API key on a small server with limits, or launch without it.
- MUFG outside-activity check before anything goes public.

## Next up
See ROADMAP.md / the Sheet. Recently: three editor upgrades (run selection / run this part, alias tracking, What's
different on a failed Check); then "I have 5 minutes" + resume where you left off; an "update ready" note in the app;
brand system (Design System artifact) once the name is chosen.
