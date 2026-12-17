# Archive: Credit Portfolio dataset

Archived on 2026-12-16 by Kennis's decision: SQL Lab focuses on Northwind for now. Nothing here was deleted. The dataset is
meant to return later as a "world" in the planned choose-your-own-dataset feature (Starfall Arena, a games world, is drafted
on branch `claude/world-games`).

Paths below keep their original relative paths (`archive/X` was `X`).

## What is here
- `datasets/credit/data.json`, `datasets/credit/questions.json`: the loan book (borrowers, facilities, ratings, 24 month-end
  snapshots) and its 76 questions (R1-R8, plus the lesson banks CAC*, SQC*, COC*, CTC*; modules `cr_*`, `*-credit`).
- `site/datasets.entry.json`: the entry that was in `site/datasets.json`.
- `src/credit/`: generator, question builder, SSMS export and verifier scripts.
- `out/CreditPortfolio_SSMS.sql`: the SQL Server script of the dataset.
- `concepts/learn/content/{case,subq,corr,cte}_credit_exercises.json`: the "at work" exercise banks for the CASE, subquery,
  correlated subquery and CTE lessons.
- `concepts/learn/content/atwork_credit_blocks.json`: the 22 "At work" callouts (one per lesson in case-*, subq-*, corr-*, cte-*,
  wf-*) taken out of the lessons. Each entry has the lesson id, the step `kind`, the block's old `index` in that step and the block.
- `concepts/learn/QUESTION_AUDIT_credit.md`: the question audit notes.
- `test/ux/walk.py`: the Credit-heavy screenshot walk (header, lesson R2, warm-up on credit).

Also changed when archiving (not copied here, see git history before this commit): `window_exercises.json` lost the words
"(credit exercise R5.1)" from one note; `test/editorkit_fmt.js`, `test/cards_check.js`, `test/ux_round2.py` and `test/td_fixes.py`
no longer use Credit; `test/no_credit.py` is new (it must be removed or inverted when Credit returns).

## How to restore
1. Move the files back (`git mv`):
   - `archive/datasets/credit` -> `site/datasets/credit`
   - `archive/src/credit` -> `src/credit`
   - `archive/out/CreditPortfolio_SSMS.sql` -> `out/`
   - `archive/concepts/learn/content/*_credit_exercises.json` -> `concepts/learn/content/`
   - `archive/concepts/learn/QUESTION_AUDIT_credit.md` -> `concepts/learn/`
   - `archive/test/ux/walk.py` -> `test/ux/`
2. Register the dataset: add the object in `archive/site/datasets.entry.json` to the array in `site/datasets.json`. With two
   datasets the app shows the header dataset switcher and the Home "Datasets" card again, by itself (they appear only when there
   is more than one dataset). Nothing in `build_app.py` or the service worker needs editing (they cover everything in `site/`).
3. Bundling: in `src/build.py` change `for key in ('exercises',):` to `('exercises', 'creditExercises')`, and in
   `concepts/learn/content/index.json` re-add, to the case-when, subqueries, correlated-subqueries and ctes topics, the line
   `"creditExercises": "<case|subq|corr|cte>_credit_exercises.json",` after their `"exercises"` line.
4. Lessons: put the 22 callouts from `atwork_credit_blocks.json` back at their `index` in the named step's `blocks`
   (`dataset: "credit"`; `src/learn.js` already renders them with a "Run on ..." button and a "Practise it at work" link, and
   hides them while the dataset is not registered). Optionally restore "(credit exercise R5.1)" in `window_exercises.json`.
5. Practice/path wiring: Credit's courses and lessons live in its own `questions.json` (no path entry; the Path is Northwind's).
   Learners' saved progress under `nwlab.credit.*` was never deleted, so it comes back with the dataset.
6. Tests: put `datasets/credit` back in `test/editorkit_fmt.js` (`sets`) and `test/cards_check.js` (`DATASETS`); restore the
   dataset-switch steps in `test/ux_round2.py` and `test/td_fixes.py`; delete or invert `test/no_credit.py`.
   Then `python3 src/build.py && python3 src/build_app.py` and run the full suite.
