# Foundations: plan (the Path before CASE WHEN)

Goal: a total beginner's first step is a **lesson**, not a practice question. Rusty learners test out. Five stops, 18 lessons,
5-8 minutes each (about 2 hours end to end). Same five steps as the DM lessons (understand with a visual / see / try / practice /
remember), shorter blocks, one idea per lesson, `quickCheck` of 2 items per lesson. Northwind only. Lesson file prefix = stop prefix.

## Stops and lessons

Sorting does **not** get its own stop. `ORDER BY` + `TOP` live in first-query (lesson 3, where "the biggest 5" is the natural first question);
`ORDER BY` returns in summarising (sort by an aggregate). `Mistake` = the callout to include. `Try` = predict / fill / write mix.
Visuals marked (new) are being built; the rest exist (`query-order`).

### 1. first-query: "Your first query" (course `intro`)
| id | Title / objective | Key syntax | Mistake | Visual (params) | Try | Hands off to |
|---|---|---|---|---|---|---|
| fq-01-what-is-a-table | Read a table. Name a row, a column, a cell and the key in Shippers. | `SELECT * FROM dbo.Shippers;` | "SELECT changes my data" (it only looks) | table-anatomy {table:"Shippers", reveal:["row","column","cell","key"]} | predict x2 (rows? columns?), write | new FQ1.1-1.2 |
| fq-02-select-columns | Ask for just the columns you want, in the order you want. | `SELECT ProductName, UnitPrice FROM dbo.Products;` `[Order Details]` | Trailing comma before FROM; spaces in a name need `[ ]` | select-pick {table:"Products", pick:["ProductName","UnitPrice"]} | predict, fill (word), write | new FQ1.3-1.4 |
| fq-03-order-and-top | Sort the result and keep only the first few rows. | `ORDER BY UnitPrice DESC` `TOP 5` | TOP without ORDER BY gives arbitrary rows; default sort is low to high | order-sort {table:"Products", by:"UnitPrice", dir:"desc", top:3} | predict (which 3?), fill (clause), write | new FQ1.5-1.6, 8.1, 8.2 |
| fq-04-aliases-distinct | Rename a column and list each value once. | `AS total_price` `SELECT DISTINCT Country` | DISTINCT covers the whole row, not just the first column | select-pick {pick:["Country"], distinct:true} | predict (rowcount), fill, write | new FQ1.7-1.8, 2.1 |

### 2. filtering: "Filtering" (course `intermediate`)
| id | Title / objective | Key syntax | Mistake | Visual | Try | Hands off to |
|---|---|---|---|---|---|---|
| flt-01-where-basics | Keep only rows that pass one test. | `WHERE ShipCountry = 'Germany'` `<>` `>` | Double quotes or no quotes on text; `==` | where-filter {table:"Orders", test:"ShipCountry = 'Germany'"} | predict, fill (word), write | 6.1, 6.2 |
| flt-02-and-or-in | Combine tests and use IN for a list. | `AND` `OR` `IN ('France','Germany')` `( )` | AND runs before OR; use brackets | where-filter {mode:"and-or", test:"A OR B AND C"} | predict (rowcount), fill, write | 7.1-7.4 |
| flt-03-like-and-ranges | Match text patterns and date or number ranges. | `LIKE 'Ch%'` `BETWEEN` `>= '1997-01-01' AND < '1998-01-01'` | BETWEEN with a datetime end date drops the last day | where-filter {test:"ProductName LIKE 'Ch%'"} | predict, fill (clause), write | 6.3, 7.5 |
| flt-04-null-and-not | Find missing values and flip a test. | `IS NULL` `IS NOT NULL` `NOT (...)` | `= NULL` matches nothing; `<> 'WA'` also hides NULL rows | where-filter {mode:"null", column:"Region"} | predict (value), fill, write | 6.4, 6.5, 8.4 |

### 3. transforming: "Transforming" (course `intermediate`)
| id | Title / objective | Key syntax | Mistake | Visual | Try | Hands off to |
|---|---|---|---|---|---|---|
| trn-01-calculated-columns | Make a new column from math on old ones. | `UnitPrice * Quantity AS gross` `( )` | Integer division: 7 / 2 is 3 | select-pick {computed:"UnitPrice*Quantity", as:"gross"} | predict (value), fill, write | 4.1-4.3 |
| trn-02-nulls-in-math | Keep NULLs from breaking math and divide safely. | `ISNULL(x, 0)` `x / NULLIF(y, 0)` | NULL + anything = NULL; divide by 0 errors | select-pick {computed:"a/b", nulls:true} | predict, fill, write | 4.4, new TR2.1 |
| trn-03-dates-and-text | Pull parts out of dates and measure gaps. | `YEAR(OrderDate)` `DATEDIFF(day, a, b)` `LEN()` | DATEDIFF counts boundaries and argument order matters; NULL ship date gives NULL | select-pick {computed:"DATEDIFF(day, OrderDate, ShippedDate)"} | predict, fill, write | 4.5, new TR3.1-3.2 |

### 4. summarising: "Summarising" (course `intermediate`)
| id | Title / objective | Key syntax | Mistake | Visual | Try | Hands off to |
|---|---|---|---|---|---|---|
| sum-01-one-number | Squash many rows into one number. | `COUNT(*)` `COUNT(col)` `SUM` `AVG` `MIN` `MAX` | COUNT(col) skips NULLs; AVG ignores them too | group-collapse {groups:1} | predict (value), fill, write | 1.1-1.5 |
| sum-02-group-by | One number per group. | `GROUP BY ShipCountry` | Every non-aggregate column in SELECT must be in GROUP BY (SQL Server error 8120; SQL Lab runs it anyway, so teach in prose) | group-collapse {by:"ShipCountry"} | predict (rowcount), fill, write | 2.2-2.5 |
| sum-03-groups-and-sorting | Group by two columns and sort by the total. | `GROUP BY a, b` `ORDER BY COUNT(*) DESC` | Missing combinations never appear as zero rows | group-collapse {by:["ShipCountry","ShipVia"]} | predict, fill, write | 3.1-3.4 |
| sum-04-where-vs-having | Filter rows before grouping, groups after. | `WHERE` then `HAVING COUNT(*) > 50` | Aggregate inside WHERE | `query-order` (existing) + group-collapse {having:true} | predict (choice), fill, write | 10.1-10.3 |

### 5. joins: "Joins" (course `joins`)
| id | Title / objective | Key syntax | Mistake | Visual | Try | Hands off to |
|---|---|---|---|---|---|---|
| jn-01-keys-and-why | See why data is split into tables and how a key links them. | `Orders.CustomerID = Customers.CustomerID` | Joining on names instead of keys | table-anatomy {tables:["Orders","Customers"], link:"CustomerID"} | predict x2, write (simple INNER JOIN) | J1 (first half) |
| jn-02-inner-and-left | Keep only matches, or keep everything on the left. | `INNER JOIN ... ON` `LEFT JOIN` `WHERE o.OrderID IS NULL` | Filtering the right table in WHERE turns LEFT into INNER | join-match {left:"Customers", right:"Orders", mode:"left"} | predict (rowcount), fill, write | J1, J4, J5 |
| jn-03-join-then-count | Join, group and not double count. | table aliases `c.`, `o.`; `COUNT(DISTINCT ...)` | Fan-out: joining to a many side repeats the one side's amounts | join-match {mode:"fan-out"} | predict (value), fill, write | J2, J3, J10 (J6-J9 stay as stretch) |

New practice banks needed: `fq_exercises.json` (8 questions, FQ1.1-1.8; the `intro` course has **no** practice questions today) and
`trn_exercises.json` (TR2.1, TR3.1-3.2). Each lesson also needs a `quickCheck`.

## Path changes (`src/learn/path.json`)
Add a top-level `"sections": [{"id":"foundations","title":"Foundations","to":"joins"},{"id":"intermediate","title":"Intermediate","from":"case-when","to":"ctes"},{"id":"advanced","title":"Advanced","from":"window-functions"}]` and `"section"` on each stop. All five stops become `kind: "learn"`; keep `lessons`/`ids` so the existing practice stays reachable (same trick `subqueries` uses with `"lessons":["D"]`).

| stop id | section | course (Your courses) | topic | practice kept via |
|---|---|---|---|---|
| first-query (new) | foundations | intro | first-query | `ids`: FQ1.x, 8.1, 8.2, 2.1 |
| filtering | foundations | intermediate | filtering | `lessons`: L6, L7, `ids`: 8.4 |
| transforming | foundations | intermediate | transforming | `ids`: 4.1-4.5, TR* |
| summarising | foundations | intermediate | summarising | `lessons`: L1, L2, L3, `ids`: 10.1-10.3 |
| joins | foundations | joins | joins | `lessons`: ["J"] |

Open choices for Kennis:
- **L5 and L9 leave Transforming.** L5 needs CTEs, subqueries or windows (ids 5.1/5.5 are already under `ctes`); L9 and 10.4-10.6, 8.3 are CASE and belong in the `case-when` stop as interleave.
- `intro` marks only first-query done; `intermediate` marks three stops done at once (the current behaviour); lesson progress is what really moves the Path.

## Placement check: "Where are you starting?"
Eight cards (CARDS_FORMAT kinds), one thumb, no typing. Offer "I'm brand new" (skip the cards, start at lesson 1) and "Start at the beginning anyway".

| # | Stop | Kind | Card |
|---|---|---|---|
| 1 | first-query | predict | `SELECT ProductName, UnitPrice FROM dbo.Products;` how many columns come back? |
| 2 | first-query | which | "The 5 priciest products": pick the query with `ORDER BY UnitPrice DESC` and `TOP 5` |
| 3 | filtering | bug | `WHERE ShipCountry = Germany` (tap the line missing quotes) |
| 4 | filtering | predict | `WHERE Region <> 'WA'` on 5 rows with a NULL: how many rows? |
| 5 | transforming | predict | `SELECT 7 / 2, 7 / 2.0`: pick the pair (3 and 3.5) |
| 6 | summarising | bug | `WHERE COUNT(*) > 50` (tap the line; fix is `HAVING`) |
| 7 | summarising | which | "Orders per country, most first": pick the right GROUP BY + ORDER BY |
| 8 | joins | words | `FROM Customers c LEFT JOIN Orders o ON ... WHERE o.OrderID IS NULL`: pick "customers who never ordered" |

Rule: a stop is **tested out** (lessons marked skipped-as-known, shown with the skipped mark on the Path; practice stays open) when every card
for that stop is right on the first tap. Stops with one card (transforming, joins) also need the stop before them tested out, so one lucky tap
can't skip a lesson. Wrong cards go in the warm-up as "fuzzy". The Path then opens at the first stop not tested out. Never fail anyone:
the result is "Here's where we'll start", with Sky and no score.
