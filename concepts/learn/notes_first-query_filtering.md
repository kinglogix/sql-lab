# Notes: first-query, filtering, transforming (writer A)

Lessons (all `review.status: draft`): `fq-01-what-is-a-table`, `fq-02-select-columns`, `fq-03-order-and-top`, `fq-04-aliases-distinct` (topic `intro`);
`flt-01-where-basics`, `flt-02-and-or-in`, `flt-03-like-and-ranges`, `flt-04-null-and-not` (topic `intermediate`);
`trn-01-calculated-columns`, `trn-02-nulls-in-math`, `trn-03-dates-and-text` (topic `intermediate`).
`next` chain: fq-01 > ... > fq-04 > flt-01 > ... > flt-04 > trn-01 > trn-02 > trn-03 > sum-01-one-number (writer B).

## New banks (need an entry in index.json / the build merge)
- `content/fq_exercises.json`: module `intro` (course `intro`, lesson `FQ1`), FQ1.1-FQ1.8. The `intro` course has no module in questions.json yet.
- `content/trn_exercises.json`: module `transform` (course `intermediate`, lessons `TR2`, `TR3`), TR2.1, TR3.1, TR3.2.

## Hand-offs (practice-ref ids)
- fq-01: FQ1.1, FQ1.2 | fq-02: FQ1.3, FQ1.4 | fq-03: FQ1.5, FQ1.6, 8.2, 8.1 (required 2; 8.1's "WITH TIES" is flagged as a bonus) | fq-04: FQ1.7, FQ1.8, 2.1
- flt-01: 6.1, 6.2 | flt-02: 7.1, 7.2, 7.4, 7.3 (7.3 uses COUNT(*), flagged as a stretch) | flt-03: 6.3, 7.5 | flt-04: 6.4, 6.5, 8.4
- trn-01: 4.1, 4.2, 4.3 | trn-02: 4.4, TR2.1 | trn-03: 4.5, TR3.1, TR3.2

## Visual gap (needs lead / visuals.js): `select-pick` computed column (trn-01, trn-02, trn-03)
The three trn lessons use `select-pick` with extra params that do not exist yet. Today they are ignored, so the visual shows only the plain
pick-and-slide (no new column) and the caption/alt do not match. Proposed spec (params already in the lesson files):
- `computed` (string, shown in the SQL line, e.g. `UnitPrice * Quantity`), `as` (new column header), `values` (array, one real result per row, `null` for NULL; so no expression evaluator is needed),
  `nulls` (true: NULL results drawn like the NULL cells in `where-filter`, italic muted).
- Extra phase after "slide out": "A new column is worked out for every row: <computed>"; the new column header gets the `as` name.
- Keep `select` for the plain columns that come along (all of them in these lessons).

## Things worth knowing
- Validator limits: a SQL block that returns **zero rows** fails ("no result set"), so no runnable `= NULL` demo and no empty-result predicts; those are taught in prose (flt-04) or with a non-zero twist (`<> 'LA'` hides 20 NULL rows, 8 rows come back).
- The same visual id cannot appear twice in one lesson (ids must be unique), so fq-04 uses one `select-pick` that does AS + DISTINCT together.
- `engine.compare()` ignores row order, so a pure "sort the result" question cannot be graded; FQ1.5/FQ1.6 pair ORDER BY with TOP 3 so the sort matters.
- Bank rows must be <= 60 and each reference query needs a deterministic ORDER BY (even FQ1.1-1.4, 1.7); their notes say the learner's answer is checked without regard to row order.
- Engine gaps: dividing by 0 returns NULL (SQL Server errors), string `+` concatenation gives 0 (so no text concatenation is taught), `==` runs (SQL Server rejects it). All three are covered in prose only.
- Only known concept tags are used (select, sort, filter, nulls, safe-divide, dates).
- Lessons are ~8 min: steps 2/2/2/1/1 (practice counted as 1).
