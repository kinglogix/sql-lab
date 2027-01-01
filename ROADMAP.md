# SQL Lab roadmap

**Tasks stand on their own (live 2027-01-01).** 54 Try it tasks said "rebuild the one from See it, with one change"; each now says plainly what is wanted. The worked example is an optional "Show an example". `test/see_it_example.py` refuses a task that leans on another page.

**Summarizing 1 is two lessons, one idea a page (live 2026-12-31).** "One number from many rows" (COUNT, SUM, AVG, MIN, MAX, WHERE first) and the new "What exactly are you counting?" (blanks, DISTINCT, how many are missing), with its own picture `three-counts`. Plan for the rest: Foundations first, paged where crowded (AND/OR/IN, patterns and ranges, missing values, WHERE or HAVING, the first joins), a lighter pass elsewhere; then testing with two or three people new to SQL; then later topics.

**Clues that point the right way (live 2026-12-31).** After a wrong row count, totals, HAVING, LEFT JOIN and stacked lists got a clue that led to the wrong answer. Each kind now has its own (`predictNudge`, `test/first_hint.py`). The first Summarizing question is a choice that says why each wrong answer is wrong.

**A calmer pace for crowded lessons (live 2026-12-31).** Tidy up text taught six tools at once; it is now two lessons, each one idea a page with a quick question. Rule in `concepts/learn/LESSON_FORMAT.md` under Pace. Next candidates: Summarizing 1, Take text apart, Parts of a date, Month by month, after two or three people new to SQL have tried this one.

**Clearer practice questions, and NULLIF explained (live 2026-12-31).** 146 questions whose rules were packed into one long sentence now read: why, what to return, then one line per rule. Same rows, same answers. Transforming 2 says what NULLIF does and why, with its own small example. Writing rule in `concepts/learn/LESSON_FORMAT.md`.

**Predict questions, second pass (live 2026-12-31).** Nine more that came down to dividing, subtracting or counting now test the lesson's idea (NULLIF with a real 0 in the data, DATEDIFF's traps, totals given instead of added up).

**Look back at an earlier question (live 2026-12-31).** Where a question builds on another ("Building on 4.1"), the number opens that question and the learner's own query for it, in place, also while typing. Never the solution; not solved yet or a from-memory warm-up: the question only. On an open fold the question's outline no longer scrolls with the words, and no line starts with a comma. `lookBack` in `src/app.html`, `test/look_back.py`.

**No calculator needed (live 2026-12-31).** Predict questions that came down to arithmetic now ask about the idea, and the choices say what each number is. Rule in `concepts/learn/LESSON_FORMAT.md`; `test/taught_first.py` refuses a typed decimal answer.

**Every field in a question can be tapped (live 2026-12-31).** A chip still means "return this". Other fields the question names (a filter, a sort) read as plain words with a dotted underline and add their name the same way (`quietFields` in `src/app.html`). Quoted text, table names and a word like City at the start of a sentence stay plain. Tests: `test/tap_chips.py`, `test/column_chips.py`.

**Tap a column chip to add it (live 2026-12-31).** A column chip in a question types its name into the editor: spaced as you would type it, with a comma after another item in a SELECT, GROUP BY or ORDER BY list, finishing a half-typed name, and leaving the keyboard as it was (`addName` in `src/editorkit.js`, `colChip` in `src/app.html`). Strict mode keeps the chips plain. Test: `test/tap_chips.py`.

**Columns as chips in the question (live 2026-12-31).** The names a question asks for are the chips, in lessons, Practice, the shop story and cases, so no list repeats them (`nameSpots`, `chipCols` in `src/app.html`). A list still stands below a question that does not name every column, and in the folded question while typing on a phone. Test: `test/column_chips.py`.

**Nothing before the lesson that teaches it (live 2026-12-31).** Every lesson was checked in Path order. Counting left Filtering 2 and 4 for Summarizing 1 (which now also teaches `COUNT(DISTINCT)`), HAVING left Summarizing 3 for its own lesson, and "Aggregate, rank, then filter" (`cte-04`) moved from Named steps to Window functions, after the ranking lesson. Practice questions 6.5, 7.2, 7.3, 8.4, 3.2 and J10 moved to the topic that teaches what they need (ids unchanged, so solved stays solved); 6.9, 7.7 and 7.8 are new. Test: `test/taught_first.py`, run it after any lesson change.

**The example, inside the task (live 2026-12-30).** 50 Try it tasks rebuild an example from See it. The words "See it" now open that example in the task (`seeIt` in the lesson content; `linkSeeIt` in `src/learn.js`), beside the editor on an open fold and above it on a phone, with an Example button in the typing bar while the keyboard is up. The editor stays empty: writing is the default, Copy is a choice. This is the only place with Copy; the See it step has none. Decided 2026-12-30: never pre-fill the editor from an example. Test: `test/see_it_example.py`.

**Back to the task you were on (live 2026-12-30).** While a task is waiting, See it and Understand lead with "Back to task 4 →". The half-written query stays (`taskWaiting`). Test: `test/back_to_task.py`.

**Home and the Path agree on "done" (live 2026-12-30).** A topic is done when its lessons are done; Home then moves on to the next lesson, and practice questions left over are one link under the button (`leftover` in `pathStops`). A long greeting on a wide screen wraps, so Sky's room keeps its width. Test: `test/topic_done.py`.

**Open Fold, after an answer (live 2026-12-30).** With the rows across the whole width, the question's row of tables and hint is pinned and always whole; a long question scrolls above it, a short one shows all of itself. The "Completed" tag, which was cut in half there, leaves that layout: the green bar already says it. Test: `after_right` in `test/fold_wide.py`.

**Reasons to come back (live 2026-12-29).** From a review of the first month as a new learner. (1) Today at the shop keeps its card on Home every day; a waiting case finding or this week's question is one quiet line under it (`dayAside`), never in its place. (2) The opening chapter is enough for the shop's easiest question (`dayKnown`), so there is a story on day two; cases and reviews still wait for Lesson 1. "Chapter done" has "That's enough for today" and tomorrow's teaser. (3) One goodbye screen (`doneForToday`) behind every "Done for today": what they did, only if true, tomorrow at the shop by name, the reminder, Sky asleep. Never streaks, never what was missed. Test: `test/day_end.py`. Later ideas from the same review: Home introduces the first case once, one gentle choice after a long break, "3 of 10 things you can do" on Home, asking when they usually have five minutes, 60 more stories before a public launch.

**Fold edges and open layouts (live 2026-12-29).** On an open fold five pages stand beside themselves: See it (rows beside the query, in a place that is there from the start), Try it (the task beside the query and the last check), Today at the shop, case findings, and the opening chapter (a sample of Products whose columns light up as the query names them). Normal phones are unchanged. Run is back in lesson tasks on phones when the keyboard is closed. Tables sits beside an opened long question on every phone. Key rows end on a whole key. Above wide results the question keeps its tables and hint. One message, not two, for a missing column. Test: `test/fold_wide.py`.

**Typing on folds, and results that use the width (live 2026-12-29).** Opening or closing a fold in the middle of a line keeps the editor, caret and keys. The whole brief stands beside the code on an open fold, with the tables one tap away. A number box stays above Check when the keyboard is up. One tidy key row: whole keys, an arrow when there is more, symbols beside Delete, one Run at the right edge, no frame. On a short open fold the rows take the full width under the question and the query. Quiet night text is a little lighter. Test: `test/fold_wide.py`.

**Step shows the whole picture (live 2026-12-29).** The first tap on Step in a lesson picture brings all of it into view, down to its SQL, and Step stays where the thumb is. The smallest phones show as much as fits. Test: `test/fold_wide.py`.

**The wide Fold, and small things (live 2026-12-29).** While typing in a lesson, story or case on an open fold the whole question stands beside the code with Check under it; on roomy phones the sentence that says what to do wraps. Lesson pictures on an open fold put the step's words and buttons beside the drawing. A wrong column gets a question about that column, not about sorting. In a case the learner's result and the study's table stand side by side, or the repeat folds away on a phone. Home keeps Start and today's story both in view. The theme button says where a tap landed. The weather outside the window is now painted tiles (`concepts/study/weather_tiles.py`): drawn as hundreds of shapes, snow and rain could close the Android app. Tests: `test/fold_wide.py`; the Android test shows every kind of weather.

**2026-12-28, ready for real learners (fourth outside review, 8.2/10).** "Query correct" and finding the answer are two steps (`T.finding`, `findOpen`), with a quiet Skip; a task skipped after a miss is kept (`left` in the lesson record) and offered again in Practice; a wrong column order names the column, not the order; each placement card names a skill and its lesson (`skill`, `lesson` in `placement.json`); "Case files" on the study card; Home says the next small step first; wide tables fade at the edge. Test: `test/pilot_fixes.py`. Next: 5 to 10 people for two weeks, then decide from what they do.

**2026-12-27, painted rooms and a softer Sky (released 2026-12-27).** The study and Home are painted pictures (`src/art/`, made by Codex, branch `codex/art-layers`) with everything that changes drawn on top by `src/study_art.js`: notes, folders, screen, steam, and life outside the glass (rain, snow, clouds, birds, city lights, leaves, petals). Day, evening, night; tall, wide and Home shapes. Sky (`src/sky.js`) has soft light instead of outlines in every pose and one drawing everywhere. On an unfolded phone the three places are on the first screen. Later, if wanted: lesson pictures in the same style, a small Christmas tree.

**2026-12-27, ready for a small pilot (third outside review).** Late-orders case corrected, with an optional last question (`further`: shippers on equal deadlines) in the case file; the learner's own rows come first in a finding, the study's table is named as such; extra practice and warm-up results are counted honestly (`wu.missed`); second clues differ from the first (`AGAIN`, `WORD_DOES` in `src/solo.js`). Next: 5 to 10 real learners, not more reviews.

**2026-12-27, fair conclusions (second outside review).** Study findings are read from one table that holds every number the finding states (`evidence` in `cases.json`, enforced by `test/study_check.js`); the shipper case no longer overclaims. After a wrong result, `coach()` in `src/solo.js` asks about the one difference that explains it; a gap's own clue comes first. "On your own": one fresh question a week, with a record of help and checks (`nwlab.solo`). The typing bar has a labeled "Full question"; a function key replaces the one tapped into. The weekly note stands in the greeting. Practice steps allow 4 minutes for two questions.

**2026-12-27, read your own results (after an outside product review).** 16 lesson tasks end with "tap the row that answers it" (`find`); a first wrong prediction gets a nudge and a second go; study findings ask what the result shows first (`read` in `cases.json`); three new cases of 3 findings; starting-point cards for every topic, and the result says what was missed or not asked; a tapped table swaps the old one; Practice opens at once. Test: `test/read_result.py`. Not done: a line after each picture that names the next task's columns.

The live board is the Sheet "SQL Lab roadmap": https://claude.ai/artifact/1AFw2eGWmifs3Cuwte7urB
(Status: Your call / Now / Next / Later / Idea / Done). Update it whenever work starts, finishes or a decision lands.

Curriculum review
- Phase 1 deployed in PR #33. First-query retries and five Practice checks.
- Phase 2 deployed in PR #34. Introduce counts, group filters, joined totals, named results and window calculations before learners use them in Practice.
- Phase 3 deployed in PR #35. Bring optional worked examples and short reminders into Try it across the path. Keep final writing free of automatic prompts and preserve independent assessments.
- Phase 4 deployed in PR #37. Each topic ends with an optional Northwind report. A matching query opens a decision about the evidence. Track query attempts and interpretation separately from required Practice.
- Mobile follow-up deployed in PR #38. Check keyboard suggestions, editing after success and bottom navigation. Continue reviewing retries and return visits across the full path.

- Phase 5 in progress in #39. Reopen interrupted Try it writes, keep the first Run and introductory actions visible on phones and check report answers against ties and exact thresholds.
- Phase 6 proposed. Pilot cumulative writing in the first four lessons. Rebuild a familiar query, change one requirement, then apply the same skill on a fresh table.
- Phase 7 proposed. Revisit writing in existing warm-ups with spaced variations.
- Phase 8 proposed. Observe beginners on real devices, including a return after several days.
- Review follow-up (25 Dec, on branch claude/r3-practice, not published): whole-list wording and feedback, calmer first practice, recall cards without old results, lesson-finished screen with an optional calendar reminder, warm-up first after a week away.

See [teaching priorities](concepts/learn/LEARNING_SPEC.md#curriculum-review-and-teaching-priorities) for the follow-up sequence.


Navigation (in review). Start new questions and steps at their prompts, reveal results and feedback,
and restore the reading position and unfinished work when returning within a tab.

Gate 1B · First use (deployed in #22). Try a real query from welcome, keep setup optional, resume placement,
and keep the first writing line and keyboard focus visible. Physical Fold testing remains open.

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

- 2026-12-17: **Accessibility basics** (branch claude/a11y-basics, not yet shipped). Focus rings everywhere (teal `--focus`, day and night), accessible names
  (key bar symbols, suggestion chips "Insert Orders table", path stops), Sky and room art hidden from screen readers, results announced politely,
  dialogs/sheets/panels move focus in and give it back on Escape, closed off-canvas lesson list out of the Tab order, placeholder contrast.
  Lesson editors now dispose their key bars and window/visualViewport listeners. axe-core: serious/critical 0 (was 8 kinds). Tests: test/a11y.py
  (needs `npm install axe-core` in /tmp/axe, not shipped), test/lesson_dispose.py. Waiting on: Kennis to review.

- 2026-12-17: **Independent review + Gate 1 (product integrity).** External review answered in the doc https://claude.ai/artifact/UmW7R3PWLgfq18D9fT6ytC (plan = five evidence gates). Gate 1 done: SQL Server reference benchmark (bench/sqlserver, real SQL Server 2022 via GitHub workflow; all 230 reference answers valid and matching), engine made SQL Server-like + friendly errors for invalid T-SQL (independent opus review, 5 defects fixed), lessons showing integer AVG corrected, basic accessibility (axe: 0 serious/critical; focus rings, labels, Escape/focus return), lesson editor listener leak fixed. Next: Gate 2 mobile coding study (needs testers; a personal check on recruiting).

- 2026-12-22: **Independent curriculum review (Claude) + cleanup, PR #41.** Review doc: https://claude.ai/artifact/2B1ooHJJzdiL4nqJa3e3bR. Fixed: honest grading (stated requirements only, SQL-aware method checks, order only when asked, accurate messages, lessons = practice), friendly error hints in lessons, terms before use, phone question bar + Check while typing, ghost-tap on key-bar Run, help ladder + "solved with help", practice resume banner, report link on Path, world switch from lesson practice. Claude artifact brought up to date with Codex phases 1-5. Next: observe 6 real beginners (fresh start, lessons 1-4, interruption, transfer task "three most expensive products", 2-5 day return); then decide on cumulative writing pilot.

- 2026-12-22: **Round 2, PR #42: more real writing.** Each lesson has a blank-editor "rebuild and change one thing" write (2 writes/lesson; typed share median 46% to 71%); prompts lead with a business reason; "Bring in my query" for wrap-style finals; warm-ups include short writes with stand-alone wording; cousin practice questions; "rewritten from memory" tracked quietly. Full suite green. Left open: cte-02/cte-04 still steepest; some fill prompts still use ID ranges; launch items for Kennis (credits & licences screen, real testers).

- 2026-12-23: **Launch polish.** Calmer Home (one Up next), shorter opening chapter, Path/Practice/Reference/Settings tidied, About + licences + privacy page (`privacy.html`), eight new-user findings fixed, honest test runner (`test/run_all.sh`; earlier runs reported success without checking exit codes). Product and commercial review: https://claude.ai/artifact/9GuQemjwbq3Qn5qQJp7Pzz. Store wording draft: concepts/launch/STORE_LISTING.md. In progress: Capacitor app (claude/native), unlock built but off + section finish (claude/unlock).

- 2026-12-23: **Practice order and sort marking** (reported by Kennis). Arrows stay inside the section on screen; Next question follows the Path. A sort is required only where sorting is the skill; elsewhere a right answer passes with a note. Tests: test/practice_order.py, test/grading_alternatives.js.

- 2026-12-23: **Errors in plain words** (reported by Kennis: "no tables specified"). `plainProblem` in site/engine.js names the first thing wrong and where; raw database wording never reaches a learner. Also refused now, as SQL Server does: `OR 'USA'` without a column, JOIN without ON, `==`, an unnamed inner query in FROM, ranking without ORDER BY. INSERT/UPDATE/DELETE/DROP no longer run (they changed the shared practice data). Curly quotes and long dashes from phone keyboards work. Tests: test/plain_errors.js (9,000+ broken queries).

- 2026-12-23: **Solutions match the question** (reported by Kennis, FQ1.1). 27 Northwind solutions no longer sort unless the question asks or TOP needs it. Guard in test/grading_alternatives.js.

- 2026-12-23: **`dbo.` leads the suggestions after FROM / JOIN** (Kennis's idea), then the tables follow; padlock on the Solution tab fits narrow phones. iPhone build passes on CI (simulator). Test: test/dbo_chip.py.

- 2026-12-24: **Sky's treat shelf is the real opening** (approved try-out, branch claude/treat-shelf, not merged yet). Shelf to table to two lines of SQL, live from the first bytes (replaces the loading picture); then "Now a real shop" with a short key bar, name and level, and a four-beat opening chapter (the sorting beat left for Lesson 3; tables written without dbo.).
- 2026-12-23: **The editor is the first thing a new visitor sees** (REV-004). First screen: "Hi, I'm Sky. What's in the shop?", five glowing keys, Run, real rows; then name, level. A static poster (src/poster.py) paints with the first bytes and keeps taps. Sky only rests where every pose is clear of controls. Tests: test/first_query.py, test/roam.py.

- 2026-12-23: **One tap is one key.** On some phones a tap on a suggestion pressed the next one too, once the row had redrawn (seen on the Android build). Test: test/dbo_chip.py.

- 2026-12-23: **The opening is one story, and the tabs match it.** Opening chapter rebuilt as five short beats on the live editor (prices, Chang, priciest, who makes it, your turn); name and level on one screen; one column and position at every size, tuned for the unfolded Fold (716 px). Home shows one thing to do, sized for the Fold; Path is quiet on day one; Reference opens on what you are learning, and all 50 notes have a tested example (`test/notes_examples.js`). Practice opens on the right question, not a finished one (`practiceStart`, `test/practice_start.py`). Lesson 1 cut to what the opening does not teach (three tasks).
- 2026-12-23: **From a beginner run-through:** Undo glows when the opening goes off track; Delete key on the phone key bar in every editor; old errors clear when you type; clearer placement result; spelling nudges in lesson blanks.

- 2026-12-24: **Shelf first** (Kennis's direction, thought through together). The app opens on Sky's treat shelf: each shelf turns into a row, two lines of SQL ask it something, and only then does the learner write those lines for a real shop. No keyboard, no `dbo.`, no ORDER BY on the first screen; tappable 0.4 s into a slow load. The opening chapter is four beats. Rules: `concepts/learn/SHELF_FIRST.md`. Test: `test/shelf_opening.py`.
- 2026-12-24: **Everyday pictures in 29 lessons** (Kennis: "human perspectives first"). Shelf pictures in 7 beginner lessons; gates for AND/OR, a scarf for LIKE, receipts, a calendar, a coin sorter for CASE, an envelope for subqueries, doors for EXISTS, a measuring wall, mixing bowls for CTEs, and more. How each was chosen, the seven questions, the map and what was left alone: `concepts/learn/PICTURES.md`; cast in `src/pictures/cast.js`. They wait for the learner's tap, Step stays under the thumb, and on short screens the drawing comes before the SQL. Lessons got shorter. SQL truth reviewed; tried by three test personas. Tests: `test/shelf_visuals.py`, `test/pictures_*.py`.

- 2026-12-24: **New brand: Biscuit & Bracket** (Kennis's choice; was "Sky's Study"). Sky stays the mascot. Settings, About, share picture, licence, brand book and phone app id (`com.biscuitandbracket.sqllab`) all changed. Still to do before launch: trademark search, register the domain.

- 2026-12-24: **Lesson pictures on phones** (reported by Kennis on a folded phone). The arrow between two tables no longer covers rows (4 pictures); tables are tighter so the result is in view; Step brings the new part into view. Test: `test/picture_arrows.py`.

- 2026-12-24: **"See it in a spreadsheet"** (Kennis's idea, approved after a try-out). Ten lessons show the same idea as a sort, filter, pivot table, lookup, IF, helper tab or percent of total, with each choice writing its own line of SQL. Folded away for most people, open for those who know Excel or Sheets. `concepts/learn/spreadsheet/README.md`, test `test/pictures_sheets.py`.

- 2026-12-24: **Testing out of a lesson finishes it** (reported by Kennis: passed the test, landed on Practice, and was offered the same test again). Pass and the lesson is done, the next lesson is the big button, practice stays as an extra; anyone stuck by the old rule is put right on their next visit. Test: `test/test_out.py`.

- 2026-12-24: **Practice is its own place** (Kennis's idea, approved from real screens). Pick any topic or question, Surprise me, and a sandbox with no checking. Reference gains "Look it up": 24 words with tappable examples and pictures. The editor names the bracket you are inside, and a tap explains it. Plan: `concepts/practice/PLAN.md`. Test: `test/practice_place.py`.

- 2026-12-24: **Typing keys after the sandbox.** A question opened after using the sandbox could leave its key bar behind the phone keyboard (caught by the Android check right after release). Fixed; guarded in `test/practice_place.py`.

- 2026-12-24: **Folds get their own layout** (Kennis asked, approved from real screens). Open folds show the question beside the code; the plan and rules are in `concepts/practice/FOLDS.md`. More code in view while typing on short, wide screens; lesson pictures and Next no longer overlap there. Normal phones stay upright-first (Kennis: sideways is less useful). Test: `test/screen_shapes.py`, twelve shapes.

- 2026-12-25: **Fixes from two independent reviews.** Restore checks a backup first and never loses the old save; a second tab cannot undo it; Start over clears help notes. Marking: names swapped in one row no longer pass, an unused CTE or a typed-in number does not count, `'19970101'` works, a subquery with several rows gives SQL Server's error (independent senior review done; right answers win when unsure). Folding while typing and unfolding mid-question keep the right layout, long lines wrap, and Escape then Tab leaves the editor. Phone apps: slow storage at launch can no longer cost progress; Capacitor credited. Tests: `test/save_safety.py`, `test/keyboard_exit.py`. Next, for Kennis to see first: the "what do you already work with?" question, a simpler Home, better five-minute sessions.

- 2026-12-25: **"What do you already work with?", a simpler Home, better short sessions** (from the product review; Kennis approved the screens). One skippable question after name and level; matching lessons show one true line ("You already sort in Excel. Same idea, in SQL."). Home: one main button, one quiet alternative (a due warm-up is now optional), one line on what they can do; phones lose the path strip. Practice still never moves the Path; Test out is how to skip. People who have used SQL get three questions that build on each other. Test: `test/step2.py`. Wanted: more building sequences (only three; the joins one is weakest).

- 2026-12-25: **Project Skyfall** (Kennis's name for the last stretch; from two product reviews). Opening: one line saying what it is, and one step alone without glowing keys. Lesson 1 no longer repeats the opening. Path: "What you can do" and why each topic matters. Practice: Real requests (10 short, 6 bigger, with the conclusion the data supports), eight build-up sessions, "Next" as the big button after a right answer, the first difference shown after a wrong one. Coming back: one true line about last time, "Same idea, new question", at most three warm-ups. Reference: Excel words up front. Backup as a file. Placement asks for one written query and claims less. Tester feedback by the phone's share menu. Accessibility audit in the tests. Store listing and pictures in `concepts/launch/`. Tests: `discover`, `ladders`, `requests`, `first_alone`, `first_topic`, `comeback`, `keep_going`, `question_calm`, `axe_audit`.
- 2026-12-26: **Skyfall, rounds 3 to 7** (after four fresh product reviews and three independent engine reviews). Coming back: "Today at the shop" (30 daily stories, four levels, `concepts/daily/`, `src/daily.js`), "Sky's room" (14 keepsakes earned by learning, `src/room.js`), "Your week with Sky", lesson-complete screen, optional reminder. Practice the app picks uses only taught skills. Feedback names the wrong column and the classic mistakes, only when certain. Real SQL Server features the app can't run are named as such. One name per topic, Reference on wide screens, results beside the query on open folds, names to return stay visible while typing. `test/serve.sh` now always serves its own checkout (older suites had been testing a stale copy).
- 2026-12-26: **The study, and a grown-up look everywhere** (released 2026-12-26). The study replaces Sky's room: one case (five findings, one a day, a conclusion, a case file to copy), ten reviews of someone's wrong query, a new drawn room. Lesson pictures use a café's stock, parcels and houseplants instead of treats and dog friends; plainer wording; American dates. `concepts/study/PLAN.md`; tests `study`, `study_check`, `grown_up`. Next: three more cases after the first has been tried.
- 2026-12-26: **One picture style everywhere** (released 2026-12-26). Twelve new everyday pictures (tables, choosing columns, two-label groups, how a query runs, all six window lessons, window rewrite, count-rank-keep); older visuals sit on the same shelf tables; topic drawings on Path, Practice and finish screens; every Reference entry has a fitting picture. `concepts/learn/PICTURES_EVERYWHERE.md`; tests `pictures_basics`, `pictures_windows`, `topic_art`.
- 2026-12-27: Open foldables and other wide screens: the page stays clear of the phone's bottom bar (taskbar). Checked by `test/safe_area.py`.
- 2026-12-27: **The full course** (released 2026-12-27). 40 lessons to 57: joins 3 to 7, new topics dates, text, stacking, checking, an optional Go deeper section; later lessons 21 to 12 or 13 minutes; 17 new pictures; Northwind questions 150 to 209, Starfall 100 to 120, challenges 3 to 10; every query checked on real SQL Server 2022. `concepts/course/PLAN.md`. Next: placement cards for the new topics; writing data (CREATE, INSERT, UPDATE) as a later course.
