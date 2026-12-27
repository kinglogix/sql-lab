# SQL Lab: handoff for Claude Code

SQL Lab (formerly "Northwind SQL Lab") is a browser SQL practice and learning app built for Kennis (strong in
Tableau, learning SQL Server / T-SQL). Users write SQL **from scratch** against a familiar dataset,
with a corgi companion **Sky** in a calm **lofi study-room** style. Goal: a product others
can use, on web, installable app (PWA) and later Play Store / App Store (Capacitor), and a brand for sibling products
(Python Lab, R Lab).

## Kennis's standards (follow these)
- **The order of priorities (2026-12-26):** SQL first; then ease of use on a phone, on the go; then lofi, for comfort and good vibes.
  Lofi here is welcoming and grown-up, never a kids' app. The study picture (`concepts/study/`) is the yardstick for the look.
- **Nothing personal in the project.** No employer, job, family or contact details in any file, commit or issue; keep those in the conversation.
- **Write from scratch.** Tools help with *typing*, never with *deciding* (no fill-in-the-blank, no word tiles, no
  answer hints). Suggestions show names in scope, never "the right" ones. Strict mode = no suggestions.
- **Calm UI.** Lofi study room, warm paper colours, hand-drawn outlines (`#lofi-wob` filter), day/night themes;
  nothing blinding or near-white. Keep the existing fonts (Fredoka, Hanken Grotesk, JetBrains Mono) and colour tokens.
- **Sky is never tacky:** cute, gentle, celebrates small wins, pouts softly on mistakes, never depressing.
- **UI makes or breaks a launch.** Phone matters as much as desktop (5–10 minute sessions in a waiting room).
- **Kennis approves big changes** before they go live. Small fixes can ship.
- Agents are welcome; split work, and have a separate tester check high-stakes work.
- Talk to Kennis in plain words; he isn't a developer by trade.

## Style and essence (the brand: match this exactly)

**Made for adults (2026-12-26).** Learners are 18 to 65. Lofi is a style, not childish: calm, warm, capable. Rules and a do/don't table: `concepts/study/PLAN.md`, "Grown-up lofi". Where anything below reads younger than that, those rules win.

**The feeling.** A cosy study room you'd happily sit in for five minutes or an hour: warm paper, soft lamp light,
string lights, a plant, a corgi napping on her bed. Think lofi hip-hop study stream, hand-drawn, never corporate.
Learning feels calm and a little playful; mistakes feel safe. Every screen should pass the test "would this feel
at home on a lofi study poster?" If something looks like a default web app (flat blue, white glare, generic
icons, loud gradients, confetti), it's wrong.

**Colour** (tokens in `src/lofi/lofi.src.css`; always use tokens, never literals):
- Day, warm paper: bg `#f4ead8`, card `#fbf3e4`, panel `#f4e8d4`, line `#dcc8a8`, text `#3f2c26`, muted `#6a5244`,
  primary/brand terracotta `--sky #ad4f37`, keyword teal `--kw #2b6670`, ink outlines `--ink #4a2f2a`.
- Night, indigo dusk with lamp-amber: bg `#1c1a33`, card `#26223f`, text `#f0e4cf`, primary `--sky #e2a65a`,
  keyword `--kw #8fd0c4`, ink `#a08679`.
- Accents: pink `#d98a78` (cheeks, soft alerts), success moss `#3f6b45`, code number plum `#76508a`.
- No pure white or pure black surfaces. Contrast checked (`concepts/lofi/contrast.py`).

**Line and shape.** Decorative outlines are hand-drawn: ink-coloured strokes (~2.4px) passed through the
`#lofi-wob` SVG filter (feTurbulence baseFrequency .022, displacement 1.8, slight blur), so borders wobble like
pen on paper. Use it on card borders, outlines, icons and little pops; never on text, data grids or code.
Corners are soft (10–16px radius), pills for chips and tags. Dashed borders = "suggested / optional".

**Type.** Hanken Grotesk for UI and reading; Fredoka (500/600) for friendly headings and the wordmark;
JetBrains Mono for code, keys and table/column names. Uppercase SQL keywords in teal.

**The room.** The editor toolbar is a strip of the room (string lights, shelf/ledge, Sky's bed, bowls, plant,
chalkboard with shortcuts on desktop). The Home page has a wider room band. Seasons dress the room (Christmas:
stockings, wreath, tree, snow at the window, Sky's Santa hat) and can be turned off; special days give Sky a party
hat. Decorations sit in named slots (`src/ROOM_SLOTS.md`) and never cover buttons or text.

**Sky** (`src/sky.js`): a red-and-white corgi in clean cel-anime style. She naps, wanders between bed, plant and
bowls, perks up when you type, catches a treat tossed when an answer is right, and gives a small soft pout (never
sad or guilt-tripping) when it isn't. She celebrates small wins and stays out of the way. Respect reduced motion.
The logo is `[Sky]`: Sky curled between two hand-drawn terracotta SQL brackets.

**Voice.** Short, warm, plain words; encouraging, never pushy or cutesy-overload; no exclamation spam, no
guilt, no streak pressure. Speak like a kind study buddy who knows SQL Server. Examples in use:
"Nice query!", "Errors are just clues. Peek at the message?", "Every row you return is right; some are missing.
Is a filter or a JOIN too strict?", "What should Sky call you?", "Table and column names show up here as you type".
Explain SQL with SQL Server habits (and, for Kennis's own build, Tableau analogies when they genuinely help).

**Motion and feel.** Small, satisfying, physical: keys flick up into the editor with a tilt and land with an ink
pop; the Format wand wiggles; Sky hops. Quick (150–500ms), eased, never bouncy-loud; all off under reduced motion.
Phones are first-class: thumb-reachable controls, nothing hidden behind the keyboard, 5–10 minute sessions.

**Design references in the repo:** `concepts/lofi/` (theme + screenshots), `concepts/sky*/` (Sky concepts),
`concepts/logo/` (logo set), `concepts/seasons/` (seasonal art), `concepts/editor/PLAN.md` (editor decisions).

## How beginners are taught: "Shelf first"
Show the thing, let it become a table, ask in plain words, then show the SQL, then the learner writes it on real data. Sky's treat shelf
(`src/shelf.js`, lesson pictures `shelf-*`) is the shared picture for this. Rules, lesson map and where NOT to use it:
`concepts/learn/SHELF_FIRST.md`. Read it before changing the opening or adding a beginner picture. The same idea across every topic (Sky's
friends, gates, receipts, envelopes, bowls; `src/pictures/`): `concepts/learn/PICTURES.md`, including the questions to ask before drawing.
Spreadsheets as a bridge ("See it in a spreadsheet", ten lessons): `concepts/learn/spreadsheet/README.md`.

## Layout
- `src/app.html`: the app (HTML/CSS/JS). `src/build.py` inlines everything into `site/index.html` (the Claude artifact
  build). `src/build_app.py` makes the standalone installable app in `dist/` (bundled libraries/fonts, manifest,
  icons, service worker, launcher, README). The app build has no personal details (name asked on first run).
- `site/engine.js`: SQL engine = sql.js (SQLite) + T-SQL translation (TOP, ISNULL, LEN, DATEADD/DATEDIFF/EOMONTH…),
  `compare` (order-insensitive, numbers within a cent) and `diff`. Behaves like SQL Server's default setup
  (case-insensitive text, integer AVG, DECIMAL rounding, LEFT/DATEPART/CONVERT/STRING_AGG/TOP WITH TIES/OFFSET…) and
  rejects invalid T-SQL with friendly errors (alias in WHERE, ungrouped columns, LIMIT, divide by zero…). Checked
  against real SQL Server: `bench/sqlserver/` (GitHub workflow runs the corpus on SQL Server 2022; REPORT.md;
  remaining gaps in KNOWN_DIFFERENCES.md, e.g. FORMAT gives a clear "not supported" error). Engine changes need
  `test/engine_tsql.js` green and an independent review.
- `src/editorkit.js`: formatter, key bar (two rows, flick up to insert, suggestion chips), typing helpers, bracket
  outline (+ "run this part"), alias tracking, snap-to-keyboard. `src/sky.js` (Sky), `src/seasons.js` (seasonal rooms,
  special days), `src/visuals.js` (lesson visuals), `src/learn.js` + `concepts/learn/` (lessons; window functions done).
  `src/practice.js` (Practice front page, topics, sandbox) and `src/lookup.js` (Reference: Look it up), plan in `concepts/practice/PLAN.md`.
- Coming back: `src/daily.js` + `concepts/daily/` (Today at the shop, Your week with Sky; rules for adding days in its README) and **the study**
  (`src/study.js`, art in `src/study_art.js`, content and plan in `concepts/study/`: cases, case files, reviews; it replaced Sky's room).
  Never show a daily or case list's rows before it is solved; never count days in a row. The "Grown-up lofi" rules in `concepts/study/PLAN.md` apply to every screen and every line of text.
- Data: `site/nw.json` + `site/questions.json` (Northwind, 150 questions) and the Starfall Arena world (100 questions), registered in `site/datasets.json`;
  40 lessons plus the opening chapter.
  Credit Portfolio is **archived** (2026-12-16, Kennis's decision) in `archive/`: see `archive/README.md` for what is there and how
  to restore it as a "world" later. The app supports several datasets (header switcher and Home picker appear only when
  `datasets.json` lists more than one). Storage: localStorage keys prefixed `nwlab.` (Backup/Restore in Settings); saved
  `nwlab.credit.*` keys are kept.
- `ROADMAP.md` + the roadmap Sheet (https://claude.ai/artifact/1AFw2eGWmifs3Cuwte7urB): status of everything.
  `concepts/*/PLAN.md`: plans for multi-step work; tick items as they finish.

## Build, test, ship
- `python3 src/build.py` then `python3 src/build_app.py`.
- Tests: Playwright suites in `test/*.py` (start the server in the same command: `./test/serve.sh && python3 test/X.py`;
  helper `test/ac.py` serves CDN files offline), `node test/editorkit_fmt.js`, `python3 test/app_build.py`.
  Run them all before shipping with `test/run_all.sh <out-dir>` (honest exit codes, resumable; stop leftover servers first).
- Every change ships to **both** builds (the web/app build and, while it exists, the Claude artifact).
- Commit after each piece of work. Update the roadmap when work starts, finishes or a decision lands.

## Agent org (how work is split, and on which model)

The main session is the **senior manager**: it talks to Kennis, plans, splits work into small scoped tasks,
assigns them, reviews results and ships. It does not do long coding itself. Team (`.claude/agents/`):

| Role | Model | Use for |
|---|---|---|
| scout | haiku | finding things in the code, summaries, running one suite and reporting |
| builder | sonnet | implementing a scoped feature or fix, with tests |
| designer | sonnet | look and feel, room art, Sky, motion, brand system |
| content-writer | sonnet | lessons, questions, datasets |
| tester | sonnet | independent user-style testing (phone + desktop) and all suites; never fixes |
| reviewer | opus | final review of high-stakes changes only (checker/engine logic, public launch) |
| Codex (OpenAI) | n/a | self-contained tickets on their own branch + pull request (see AGENTS.md) |

**Budget rules** (Kennis's usage limits matter):
- Default to the cheapest model that can do the job: haiku to look, sonnet to build, opus only to plan big work
  and for final reviews. Pass `model` explicitly when delegating; never let helpers silently inherit opus.
- At most **3 agents at a time**; prefer sequential when tasks touch the same files.
- Scope tasks tightly (one feature, named files, clear "done" = tests pass). Ask agents for short reports.
- Tests are scripts: run them instead of re-reading code to "check".
- Big or visual changes: show Kennis screenshots first. Small fixes: ship after tests pass.

**Work tracking:** each task is a GitHub issue (template in `.github/ISSUE_TEMPLATE/task.md`) on the SQL Lab
project board, with owner role, model and status; work happens on a branch, lands via pull request, and the
roadmap Sheet/ROADMAP.md is updated when something finishes. Claude and Codex never edit the same files at once.

## Brand family
- Brand system (Design System artifact): https://claude.ai/artifact/VF1RXERWCYf8MyZ86bgadK — source in `concepts/brand/`. New screens and products follow it.
**Biscuit & Bracket** is the umbrella brand (decided 2026-12-24; it was "Sky's Study", dropped because "Sky" names are crowded). Sky stays the mascot. Products keep their own names underneath:
"SQL Lab by Biscuit & Bracket", later "Python Lab", "R Lab". Optional tagline: "Study with Sky". Before a public launch:
formal trademark search and register the domain.

## Open decisions (Kennis's call)
- AI tutor outside Claude: own Anthropic API key on a small server with limits, or launch without it.

## Next up
Launch prep (2026-12-23): `concepts/launch/STORE_LISTING.md`; About, licences and privacy live in `src/about.js`.
See ROADMAP.md / the Sheet. Recently: three editor upgrades (run selection / run this part, alias tracking, What's
different on a failed Check); then "I have 5 minutes" + resume where you left off; an "update ready" note in the app;
brand system (Design System artifact) once the name is chosen.
