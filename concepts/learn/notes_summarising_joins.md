# Notes: summarising + joins (writer B)

Lessons: `sum-01-one-number`, `sum-02-group-by`, `sum-03-groups-and-sorting`, `sum-04-where-vs-having` (topic `intermediate`);
`jn-01-keys-and-why`, `jn-02-inner-and-left`, `jn-03-join-then-count` (topic `joins`). Bank: `content/jn_exercises.json` (JN1.1-JN1.3, lesson JN1, module `joins`).

## Hand-offs (practice-ref ids, existing questions unless noted)
- sum-01: 1.1-1.5 | sum-02: 2.2-2.5 | sum-03: 3.1-3.4 | sum-04: 10.1-10.3
- jn-01: JN1.1-JN1.3 (NEW, in jn_exercises.json; needs adding to index.json and to the `joins` stop)
- jn-02: J4, J1, J5 | jn-03: J2, J3, J10 (J6-J9 stay stretch)
- Lead: add `jn_exercises.json` to a topic entry in index.json; add lesson JN1 to the Joins course in questions.json (or merge bank at build). Each lesson's `next` chains sum-01 > ... > sum-04 > jn-01 > jn-03 > case-01-freight-bands.

## Visual gaps (lead / visuals.js)
1. `sum-01` uses `group-collapse` with `groups:1` (not implemented). Fallback works: all 4 rows share one key, so the visual shows one box, but its code line reads `SELECT ShipCountry, SUM(Freight) FROM Orders GROUP BY ShipCountry` and a caption says "1 groups". A no-GROUP-BY mode (hide GROUP BY, "1 group" wording) would be better.
2. `sum-03` uses `order-sort` on a grouped result (table name `orders_by_country`) instead of a two-column `group-collapse` (groupBy takes one column only).
3. `sum-04` uses `query-order` with `windowAt:"none"` and `noteAt` on WHERE/HAVING; works, no window tag appears.
4. `jn-01` uses `join-match` (inner) rather than `table-anatomy {tables, link}` (not implemented). jn-03 uses `join-match` for fan-out (no `mode:"fan-out"`): shows order repeated per line, works.

## Other
- Callout `mistake` in sum-04 and jn-02 carries a runnable `sql` + `expected` (error / rowCount 3); check the app renders it.
- sum-02 mistake callout teaches error 8120 in prose only (SQL Lab runs it).
- Placement-card idea: jn-02 `qc-write` (anti-join) matches the card 8 wording.
