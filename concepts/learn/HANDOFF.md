# Handoff (2026-12-16, usage ran out)
Live on main: Home declutter, Path browsing accordion, key bar fixes + opt-in new key bar v2, quick cards (5 decks), sounds.
In progress (branches pushed to GitHub):
- claude/foundations: LIVE (merged to main 2026-12-16). 18 beginner lessons, 6 visuals, Path sections Foundations/Intermediate/Advanced, stops first-query/filtering/transforming/summarising/joins, exercise banks.

- claude/start-point: LIVE (merged to main 2026-12-16). "Where are you starting?" + placement cards (now including first-query) + Tested out tags on every learn stop.
- claude/world-games: Starfall Arena dataset + 12 questions (not wired into a world picker yet).
Open: issue #21 (update-tap test flake). Right-handed key bar v2 rail reads right-to-left: ask Kennis after he tries it.

## Foundations integration (2026-12-16, branch claude/foundations, not merged)
Done: group-collapse no-grouping mode (`groups:1` or `groupBy:false`; no GROUP BY line, "1 group" wording; sum-01 uses it); select-pick `computed`/`as`/`values`/`nulls`; fenced SQL in any callout renders as `pre.lsql`; Path data has `sections` + `stop.section` (Foundations / Intermediate / Advanced) rendered as phone list headers and a desktop legend + topic eyebrow; five new learn stops (first-query, filtering, transforming, summarising, joins) with topics in content/index.json (`bankLessons` maps lessons to question-bank lessons for Notes/recap); stop practice = union of `lessons` and `ids`; a topic with no bank of its own practises with the stop's existing questions; map has 11 points.
Notes: jn bank module renamed `joins-intro` (id `joins` would have replaced the existing Joins module); new topics are last in index.json so existing exercise order is unchanged; `test/foundations.py` added; home2/learn/phase1 tests updated for the new first stops. app_build.py has the known update-tap flake (#21).
Merged with the Path accordion (c46bf56): section headers render above stops in the accordion list; practice-only stops are now just Challenges (tests use it). New user Up next = Lesson 1 of Your first query (fq-01); owner build still lands on CASE WHEN.
