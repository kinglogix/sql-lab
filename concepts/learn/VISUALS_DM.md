# Visuals for the Data Manipulation lessons (CASE, subqueries, correlated, CTEs)

Same engine and look as the window visuals (`src/visuals.js`). In a lesson: `{"type":"visual","id":"<id>","params":{...},"caption":"…","alt":"…"}`.
`alt` describes the whole animation in words (what starts, each step, the end). Use 4–6 rows of REAL data from the lesson's own query
(run it through the engine) so the picture matches the example. Preview: `concepts/visuals/demo.html?lessons=<lesson-id>&theme=lofi%20lofi-day`.

| id | use for | params (defaults in visuals.js) |
|---|---|---|
| `case-bands` | CASE labels, custom sort order, NULL falling to ELSE | `rows` [[label, value]], `columns` [labelCol, valueCol], `column` (tested col), `newColumn`, `bands` [{`when` (SQL text), `label`, one test: `lt`/`lte`/`gt`/`gte` number, `eq` value or list, `isNull`:true, optional `key` for order mode}], `elseLabel`, `mode` "group" (counts per WHEN) or "order" (rows re-sort by sort key). NULL values: use `null`. |
| `cond-agg` | SUM/COUNT(CASE WHEN …) pivot | `rows` [[label, category, value?]], `label`, `test` (column name shown in code), `cols` [{`name`, `match`}], `fn` "SUM"/"COUNT", `elseNull` (shows NULL instead of 0). With a 3rd value per row and SUM, it sums the values. |
| `subq-feed` | subquery in WHERE (scalar or IN list), scalar subquery in SELECT | `rows`, `columns`, `mode` "filter" / "in" / "column", `column`, `op`, `fn`, `innerSql`, `value` (scalar answer), `keyColumn` + `list` (for "in"), `newColumn` (for "column"). |
| `exists-probe` | EXISTS / NOT EXISTS | `outer` [[key, name]], `inner` [[id, key]], `outerName`, `innerName`, `key`, `not`. |
| `correlated-rerun` | correlated subquery per row (vs own group avg, latest per entity with MAX and `op` "=") | `rows` [[label, group, value]], `columns`, `groupBy`, `column`, `fn`, `op`, `innerSql` with `{g}`, optional `values` {group: answer} when the rows are a sample of a bigger group, `keep` false to skip the WHERE phase. Values may be date strings. |
| `named-steps` | derived tables (`keyword` "AS"), CTEs, chained CTEs, a CTE read twice, pre-aggregate then JOIN | `keyword` "WITH"/"AS", `steps` [{`name` (null = final SELECT), `sql` (one line, short), `columns`, `rows` (≤5), `uses` [names it reads], optional `say` caption}]. |
| `partition-split` | window rewrite of a correlated subquery | as in wf-02 (`fn`:"AVG", `valueColumn`, `newColumn`). |
| `topn-filter` | rank inside a CTE, filter outside | as in wf-06 (`filterLabel`). |
