# Visuals for the Foundations lessons (table, SELECT, WHERE, ORDER BY, GROUP BY, JOIN)

Same engine and look as the window and data-manipulation visuals (`src/visuals.js`, see `VISUALS_DM.md`). In a lesson:
`{"type":"visual","id":"<id>","params":{...},"caption":"…","alt":"…"}`. `alt` describes the whole animation in words (what starts,
each step, the end). Use 4–6 rows of REAL Northwind rows (defaults are real; check yours against `site/nw.json`).
Preview: `concepts/visuals/demo.html?id=<id>` or `?lessons=<lesson-id>&theme=lofi%20lofi-day`.

Every visual: Replay + Step ▸, one caption per phase (aria-live), colour **and** a label or symbol (✓/✕, pills, `tie`, arrows), fits a
360px card (headers wrap at camelCase, numbers never truncate), and with reduced motion shows the end state with every highlight in place.

**Shared param shape.** `columns` [names], `rows` [[...]] in the same order, `table` (name shown in code/labels).
Column names used in `by`, `column`, `select`, `groupBy`… must appear in `columns`. Values: numbers as numbers, missing as `null`.
A param set to `null` is ignored (the default applies); use `false` or `""` to switch an option off.

| id | use for | params (defaults in visuals.js) |
|---|---|---|
| `table-anatomy` | what a table is: name, row, column, cell | `table`, `columns`, `rows` (4–6), `row` (index of the row to point at), `column` (name of the column to point at), `rowLabel` ("one product"), `columnLabel` ("one fact about every product"), `cellLabel` ("one value"). 4 phases, highlights stay, pills numbered 1–4 like the captions. |
| `select-pick` | SELECT lists, `*`, AS, DISTINCT, TOP | `table`, `columns` (the table's, up to 5), `rows`, `select` [names] (the ones that light up and slide out), `star` true (keep all columns), `aliases` {col: alias} (renames the result header), `distinct` true (repeated result rows fold away), `top` n (keeps the first n result rows). Phases: pick, slide out, then one each for aliases / distinct / top when set. DISTINCT is applied before TOP. |
| `where-filter` | WHERE with one test, IN, BETWEEN, LIKE, IS NULL, AND / OR | `table`, `columns`, `rows`, `conditions` [{`column`, then one of: `op` + `value` (= <> < <= > >=), `in` [list], `between` [lo, hi], `like` "C%" (% and _), `isNull` true; add `not` true to negate}], `combine` "AND"/"OR" (used with 2 conditions: two tick columns plus a combined one). Shortcut: put one condition's fields at the top level (`column`, `op`, `value`…); add `and` or `or` with a second condition. NULL never passes a comparison (the caption says so when a NULL row is in play). Failing rows ghost with ✕; passing rows tint with ✓. Keep 3–4 columns when using two conditions. |
| `order-sort` | ORDER BY, DESC, second key, ties | `table`, `columns`, `rows`, `by` (column), `dir` "ASC"/"DESC", `then` {`column`, `dir`} or `false` for no second key. Header gets an arrow (▲/▼, numbered when there are two keys). Rows that tie get a `tie` pill and a coloured edge. With one key and a tie, the caption says the order is not promised. With a second key, it settles the ties in a second move. NULLs sort first in ASC (as in SQL Server). |
| `group-collapse` | GROUP BY with COUNT / SUM / AVG / MIN / MAX, HAVING | `table`, `columns`, `rows` (4–6, mix the groups so the gathering shows), `groupBy` (column), `fn`, `valueColumn` (column, or `"*"` for COUNT(*)), `decimals` (default 2), `having` {`fn`, `op`, `value`, optional `column`} or `null`. Phases: rows take a colour per group, gather into group boxes, collapse to one result row per group, and with `having`, groups that fail it are ghosted (✕) and the rest ticked, with the tested number shown. Keep to 4 groups or fewer (5 colours). |
| `join-match` | INNER JOIN, LEFT JOIN, one row matching two (row duplication), NULL on the unmatched side | `type` "inner"/"left", `left` and `right` each {`name`, `columns`, `key` (key column name), `rows`}. Show the key at the edge facing the other table (the visual moves it there). Lines connect equal keys; the result is `left.columns` + the right table's other columns. Include one left row with two right matches (it appears twice) and, for the LEFT vs INNER story, one left row with no match (INNER ghosts it, LEFT keeps it with italic muted NULLs). Right rows with no left match are dimmed. Left rows are checked against right rows by `String(a) === String(b)`. |

## Defaults (real Northwind)

- `table-anatomy`: Products 1 Chai, 2 Chang, 3 Aniseed Syrup, 10 Ikura, 13 Konbu (ProductID, ProductName, UnitPrice, UnitsInStock), pointing at Chang's UnitPrice.
- `select-pick`: Products 1, 2, 3, 10, 13, 14 with five columns; selects ProductName and UnitPrice. Try `{"select":["CategoryID"],"distinct":true}` (4 of 6 rows remain) or `{"star":true,"top":3}`.
- `where-filter`: Products 1, 9, 10, 13, 14, 16 with `UnitPrice > 20` (Mishi Kobe Niku, Ikura, Tofu pass). For `IS NULL` use Customers `Region` (ALFKI, ANATR have none).
- `order-sort`: Products 1, 2, 10, 11, 13, 14 by CategoryID ASC then UnitPrice DESC (Chai and Chang tie on category 1, Ikura and Konbu on 8).
- `group-collapse`: Products 3, 10, 11, 13, 14, 74 grouped by CategoryID, AVG(UnitPrice). Try `{"fn":"COUNT","valueColumn":"*","having":{"fn":"COUNT","op":">","value":1}}`.
- `join-match`: Customers (ALFKI, ANATR, FISSA, ANTON) with Orders (10643, 10692 and 10308, 10365): ALFKI has two orders, FISSA has none. Use `{"type":"left"}` for the LEFT JOIN version.

## Authoring notes

- Phase captions are generated from the params, so no `say` text is needed; the lesson's own `caption` and `alt` still are.
- The SQL line at the top is built from the params; keep params in step with the query the lesson shows.
- These visuals are built for the Foundations lessons but use only generic data, so they also work for the Credit Portfolio dataset.
