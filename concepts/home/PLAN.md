# Home, decluttered (approved by Kennis, 2026-12-16)

Problem: Home threw three competing calls to action (the Today card, the 5-minute session, the cards entry) plus links, and
the learning path sat below the fold. A new user did not know what to do. The natural flow is learn first, then practice.

Canvas files in this folder: `Main.dc.html` (returning learner, phone), `FirstOpen.dc.html` (very first open, phone).

## Rules
1. Phone Home (< 720px), above the fold, in this order: header; Sky + greeting + "Here's your next step."; ONE "Up next" card
   with ONE primary button; "Your path" strip; "Short on time?" with two quiet dashed pills ("5-min session", "Cards · no
   keyboard"). Below the fold, quiet: progress, cards to revisit, warm-up schedule note, datasets, study tools. No streak
   anywhere (stored activity data stays, harmlessly).
2. Up next is data-driven from `src/learn/path.json` plus lesson and practice progress: lesson in progress -> continue it;
   a topic's lessons done but its questions not all solved -> that practice; else the next stop's first lesson; a stop with
   questions only -> "Practice: <stop>". Card: eyebrow "Up next · <topic>", title, segmented bar, time estimate, and when
   warm-ups are due "Starts with a 2-minute warm-up you're due for." Continue runs the due warm-up(s) first, then opens the
   lesson or practice by itself (one flow). Label "Continue", or "Start" when nothing is started.
3. Your path: a window of four stops around the current one (last done ticked, current with a ring such as 1/4, two dashed).
   Tapping a stop opens the Path tab; "See all" opens it too. The Path highlights the same current stop as Home.
4. First open (no progress, not the owner's seeded profile): large Sky, "Hi <name>, I'm Sky.", one line, a "Start here" card
   with Start, and "Already know some SQL? Pick where to start" (Settings, Your courses). No pills, no stats. New installs start
   with no courses ticked, so the first stop is the first stop.
5. Desktop (>= 720px): two columns. Left: greeting, Up next, Short on time. Right: the current topic's lessons and what is
   coming up, then progress, datasets, tools. Still exactly one primary button. The room band stays.
6. Everything moved off the top is still reachable: the warm-up on its own ("Just the warm-up" link, below the fold), the
   5-minute session and cards (pills), cards to revisit (below the fold), practice and questions (Path topic panel, Practice tab).

## Code
`homeNext`, `homeNextCard`, `homePathStrip`, `homePathOverview` in `src/learn.js`; `renderHome`, `homeContinue`,
`renderHomeFirst`, `qsPill` in `src/app.html`; `cardsPill` in `src/cards.js`; styles at the end of `src/learn.css`.
Test: `test/home2.py`.

## Open for Kennis
- A topic counts as "practice done" only when every question of its set is solved (only Window functions has questions beyond
  what its lessons require). A softer threshold is a one-line change in `pathStops` (`practicePending`).

## First run: "Where are you starting?" (2026-12-16)
Rule 4 above gains a step in front: Sky asks the name, then one calm screen with three choices (New to SQL / I've used SQL before / I write SQL
regularly) and a small "Skip, I'll pick on the Path". New and Skip go on to the first-open screen; the other two run the placement check
(`placementStart`, `plRoute`, `plAdvance`, `plEnd` in `src/cards.js`; `placeApply`, `placeUndo` in `src/learn.js`; `renderHomeLevel` in `src/app.html`).
Stored: `nwlab.level`, `nwlab.placement`, and tested-out marks (`learnTopics` / `learnStops`, tagged `src:'placement'` so a redo takes back only its own marks).
Test: `test/start_point.py`.
