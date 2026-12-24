# "You already know some of this": spreadsheets beside SQL

*Asked for by Kennis, 2026-12-24, and approved the same day after a try-out ("I am a visual learner, and this helps me connect my learnings to concepts
I already understand").* Most people who open the app have used Excel or Google Sheets.
Pictures: `src/pictures/sheets.js`. All ten on one page for looking at: `python3 concepts/learn/spreadsheet/build.py`. Test: `test/pictures_sheets.py`.
In a lesson: a `{"type": "sheet", "id", "alt"}` block in Understand, just before the tool tip (`renderSheet` in `src/learn.js`).

- The spreadsheet comes first, the SQL under it. Each choice writes its own line.
- A second look, not another step: the shelf stays the opening. A small "See it in a spreadsheet" button; open already for people who picked Excel or Sheets.
- Say where the match breaks (a lookup stops at the first match, a JOIN brings every match).
- Our own paper grid, never a copy of a real product's screen. Demonstration only: the learner still writes from scratch, on other data.

| They know | SQL | Lesson | Picture | Where the match breaks |
|---|---|---|---|---|
| Sort button | ORDER BY, TOP | fq-03 | `sheet-sort` | sorting moves the real rows; ORDER BY sorts only the answer |
| Remove duplicates | DISTINCT | fq-04 | `sheet-distinct` | the button deletes; DISTINCT deletes nothing |
| Filter button | WHERE | flt-01 | `sheet-filter` | none: hidden, not deleted, in both |
| Two ticks, two columns | IN, AND, OR | flt-02 | `sheet-ticks` | filter buttons cannot say OR across columns |
| Pivot rows and values | GROUP BY, SUM | sum-02 | `sheet-pivot` | |
| Pivot filter, value filter | WHERE, HAVING | sum-04 | `sheet-totals` | |
| VLOOKUP / XLOOKUP | JOIN | jn-01 | `sheet-lookup` | a lookup stops at the first match |
| Nested IF | CASE | case-01 | `sheet-if` | |
| Helper tab | WITH | cte-01 | `sheet-helper` | the tab stays in the file; WITH lasts one query |
| Percent of total, $ signs | SUM(SUM()) OVER () | wf-06 | `sheet-share` | |

Ideas for later: IFERROR / blank cells (ISNULL), running total formula (frames), RANK, COUNTIF (SUM of CASE).
