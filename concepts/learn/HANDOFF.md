# Handoff (2026-12-16, usage ran out)
Live on main: Home declutter, Path browsing accordion, key bar fixes + opt-in new key bar v2, quick cards (5 decks), sounds.
In progress (branches pushed to GitHub):
- claude/foundations: 6 visuals + plan + ALL 18 lessons written (fq, flt, trn, sum, jn + fq/trn/jn exercise banks; notes_*.md). TODO also: select-pick needs computed/as/values/nulls params for trn lessons (spec in notes_first-query_filtering.md).
  TODO: fix group-collapse for "no GROUP BY" (whole table -> one row; sum-01 says "1 groups"); render runnable SQL in mistake callouts; integrate stops into src/learn/path.json (sections Foundations/Intermediate/Advanced) + content/index.json per notes_*.md; run validate.js + full suite; show Kennis; merge.
- claude/start-point: "Where are you starting?" + 8-card placement (builder may be partial; check test/start_point.py).
- claude/world-games: Starfall Arena dataset + 12 questions (not wired into a world picker yet).
Open: issue #21 (update-tap test flake). Right-handed key bar v2 rail reads right-to-left: ask Kennis after he tries it.

## Foundations integration (2026-12-16, branch claude/foundations, not merged)
Done: group-collapse no-grouping mode (`groups:1` or `groupBy:false`; no GROUP BY line, "1 group" wording; sum-01 uses it); select-pick `computed`/`as`/`values`/`nulls`; fenced SQL in any callout renders as `pre.lsql`; Path data has `sections` + `stop.section` (Foundations / Intermediate / Advanced) rendered as phone list headers and a desktop legend + topic eyebrow; five new learn stops (first-query, filtering, transforming, summarising, joins) with topics in content/index.json (`bankLessons` maps lessons to question-bank lessons for Notes/recap); stop practice = union of `lessons` and `ids`; a topic with no bank of its own practises with the stop's existing questions; map has 11 points.
Notes: jn bank module renamed `joins-intro` (id `joins` would have replaced the existing Joins module); new topics are last in index.json so existing exercise order is unchanged; `test/foundations.py` added; home2/learn/phase1 tests updated for the new first stops. app_build.py has the known update-tap flake (#21).
Left: placement cards ("Where are you starting?") are on claude/start-point; Kennis should look at the screenshots before merging.
