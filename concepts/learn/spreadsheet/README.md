# "You already know some of this": spreadsheets beside SQL

*Asked for by Kennis, 2026-12-24.* Most people who open the app have used Excel or Google Sheets. Try-out first; not in the app yet.
Pictures: `src/pictures/sheets.js`. Try-out page: `python3 concepts/learn/spreadsheet/build.py`.

- The spreadsheet comes first, the SQL under it. Each choice writes its own line.
- A second look, not another step: the shelf stays the opening. A small "See it in a spreadsheet" button; open already for people who picked Excel or Sheets.
- Say where the match breaks (a lookup stops at the first match, a JOIN brings every match).
- Our own paper grid, never a copy of a real product's screen. Demonstration only: the learner still writes from scratch, on other data.

| They know | SQL | Lesson | Picture |
|---|---|---|---|
| Filter button | WHERE, AND | flt-01, flt-02 | `sheet-filter` (try-out) |
| Pivot table, value filter | GROUP BY, SUM, HAVING | sum-02, sum-04 | `sheet-pivot` (try-out) |
| VLOOKUP / XLOOKUP | JOIN | jn-01, jn-03 | `sheet-lookup` (try-out) |
| Sort, remove duplicates | ORDER BY, DISTINCT | fq-03, fq-04 | later |
| IF formula | CASE | case-01 | later |
| Helper tab | WITH | cte-01 | later |
| "% of total" | window functions | wf-06 | later |

Before it goes in: split the pivot over sum-02 (rows, values) and sum-04 (the two filters), so each fits a short phone; add the suites' engine checks.
