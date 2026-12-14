# Pilot topic: Window functions (Northwind)

Six sub-lessons of about 15–25 min each, following the five steps (Understand → See it → Try it → Practice → Remember).
Northwind is the main dataset. Optional "At work" callouts bridge to Credit Portfolio, linking to the existing R5 exercises.
New practice ids use the `W<lesson>.<n>` pattern (lesson `W1`…`W6`, module `window`). Numbers quoted below were
checked against the engine.

Recommended order: 1 → 2 → 3 → 4 → 5 → 6. Lessons 4 and 5 can be taken in either order after 3.
Prerequisites for the topic: aggregates, GROUP BY, CTEs.

---

## wf-01 What a window is (written in full: `samples/wf-01-what-is-a-window.json`)

- **Objective:** Use `AGG(...) OVER ()` to put a whole-result value on every row, and explain why rows don't collapse.
- **Misconception:** "A window function is a GROUP BY": they expect fewer rows. Also: "the window sees the whole table" (it only sees rows after WHERE).
- **Visuals:** `collapse-vs-window` (5 Produce rows: the left panel merges into one AVG row, the right panel keeps 5 rows with 32.37 on each); `query-order` (clause strip; 3 of 8 rows fade at WHERE; a window bracket appears at SELECT).
- **Worked example:** Produce products with `AVG(UnitPrice) OVER ()` and price minus average; then share of Produce stock.
- **Guided:** predict the row count; predict `COUNT(*) OVER ()` after a WHERE (3, not 5 or 77); fill `MIN`/`OVER ()`; fill the share expression; write the Beverages vs-average query.
- **Practice:** NEW W1.1 Norway orders vs their average (OrderID, Freight, avg_freight); W1.2 Condiments vs the top price (ProductName, UnitPrice, highest_price, lowest_price, pct_of_highest); W1.3 above the Produce average via a CTE (ProductName, UnitPrice, avg_price). Interleave: existing 5.2 and 5.3, solved again with OVER ().

## wf-02 PARTITION BY: a window per group

- **Objective:** Use `PARTITION BY` to compute a value per group on every row, and compare each row with its own group.
- **Misconception:** "PARTITION BY works like GROUP BY", so they expect one row per category. Also: putting the partition column in GROUP BY and in OVER without understanding the two layers.
- **Visual:** `partition-split`: 6 products from 2 categories (Grains/Cereals and Produce, 3 each). Rows slide into two coloured lanes; a bracket forms around each lane; that lane's AVG drops onto its own rows (e.g. 20.25 vs 32.37). Then the lanes slide back into one table, keeping their colours and values.
- **Worked example:** every product with `AVG(UnitPrice) OVER (PARTITION BY CategoryID)` and its difference from its category's average; then the same with a JOIN to show CategoryName.
- **Tableau bridge:** a table calc with "Compute using" set to the product, restarting every category, or `{FIXED [Category] : AVG([Price])}` (here they match, because there is no filter on a different dimension).
- **Guided:** predict how many distinct `cat_avg` values appear for categories 5 and 7 (2); fill `PARTITION BY [[col]]`; fill the whole OVER clause to get each product's percent of its **category's** stock; write: each order's freight as a percent of its customer's total freight.
- **Practice (NEW):**
  - W2.1 Products vs category average: ProductName, CategoryName, UnitPrice, category_avg_price (2 dp), diff_from_avg.
  - W2.2 Orders per employee per year, with each employee's share of that year's orders: order_year, EmployeeID, orders, pct_of_year (1 dp). Uses `SUM(COUNT(*)) OVER (PARTITION BY YEAR(OrderDate))`, a window over an aggregate.
  - W2.3 Customers whose largest order freight is over 3× their average freight: CustomerID, max_freight, avg_freight (CTE + filter).
- **At work:** each facility's share of its borrower's total commitment (`PARTITION BY BorrowerID`) → links to R5.7.

## wf-03 Numbering rows: ROW_NUMBER, RANK, DENSE_RANK

- **Objective:** Pick the right numbering function for a ranking with ties, and add a tiebreaker so results are repeatable.
- **Misconception:** "RANK and ROW_NUMBER are the same": they ignore ties. Also: "ORDER BY in OVER sorts my output" (it doesn't; you still need the outer ORDER BY).
- **Visual:** `rank-ties`: 6 ship countries ordered by order count, with Germany and USA tied at 122. Three number columns fill in one row at a time: ROW_NUMBER 1,2,3…, RANK 1,1,3…, DENSE_RANK 1,1,2…. The tied pair pulses, and the gap after the tie in RANK is circled.
- **Worked example:** ship countries ranked by order count with all three functions side by side; then Beverages by price (four products tied at 18.00).
- **Guided:** predict the RANK value of the country after the Germany/USA tie (3); choice: which function gives exactly one "#1" row per category even with ties (ROW_NUMBER); fill `ROW_NUMBER() OVER (PARTITION BY [[a]] ORDER BY [[b]])`; write: employees ranked by 1997 order count.
- **Mistake callout:** ROW_NUMBER with a tie and no tiebreaker can return different "winners" between runs. Add `ProductID` as the last ORDER BY column.
- **Practice (NEW):**
  - W3.1 Ship countries ranked by orders: ShipCountry, orders, country_rank (RANK), dense_rank.
  - W3.2 Most expensive product per category, ties kept: CategoryName, ProductName, UnitPrice (RANK = 1 in a CTE).
  - W3.3 Each customer's first order: CustomerID, OrderID, OrderDate (ROW_NUMBER with OrderID as tiebreaker; 89 rows).
- **At work:** latest snapshot per facility → R5.1.

## wf-04 Running totals and frames

- **Objective:** Build a running total and a moving average with `ORDER BY` and `ROWS` frames inside OVER.
- **Misconception:** "Adding ORDER BY just sorts": they don't realise it changes the default frame to "start to current row". Also: duplicate dates make the default (RANGE) running total jump in steps.
- **Visual:** `frame-slide`: 6 months of sales. A bracket starts at row 1 and grows down one row at a time while the running total ticks up. Then a mode switch: a 3-row bracket slides down for the moving average. Finally two rows with the same date: RANGE includes both at once, ROWS goes one by one.
- **Worked example:** monthly net sales (CTE over Orders + Order Details, YEAR/MONTH) with a year-to-date running total `PARTITION BY y ORDER BY mo ROWS UNBOUNDED PRECEDING`, and a 3-month moving average.
- **SQLite vs SQL Server:** both default to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` when ORDER BY is present, so results match. SQL Server only allows RANGE with UNBOUNDED/CURRENT ROW, while SQL Lab's engine also accepts `RANGE n PRECEDING` and `GROUPS`. Teach and check `ROWS` only. Recommend writing `ROWS` explicitly (faster in SQL Server and no tie surprises). Example to show the difference: orders 10260–10261 share 1996-07-19, so the default running freight shows 58.14 on both rows, while ROWS shows 55.09 then 58.14.
- **Guided:** predict the running total on row 2 with a duplicate date (58.14 vs 55.09); fill the frame `ROWS BETWEEN [[n]] PRECEDING AND CURRENT ROW`; write a YTD running total per year.
- **Practice (NEW):**
  - W4.1 Running freight by order date for 1996: OrderID, OrderDate, Freight, running_freight (ROWS, OrderID tiebreaker).
  - W4.2 Monthly net sales with YTD: order_year, order_month, net_sales, ytd_sales (restarts each January).
  - W4.3 3-month moving average of monthly order count: order_year, order_month, orders, moving_avg_3m.
- **Mistake callout:** May 1998 is a partial month (data ends 1998-05-06), so its sales look like a crash.
- **At work:** cumulative commitments → R5.6.

## wf-05 LAG and LEAD: compare with the previous period

- **Objective:** Use LAG/LEAD to bring the previous or next row's value onto the current row for period-over-period change.
- **Misconception:** "LAG takes the previous row in the table": they forget ORDER BY or PARTITION BY, so values leak across customers or years. Also: NULL on the first row breaks the % change.
- **Visual:** `lag-shift`: 5 months of sales. A ghost copy of the sales column slides down one row into a `prev` column, and the top cell becomes NULL. Then partitions: the shift restarts at each colour boundary, so no value crosses from customer A to customer B.
- **Worked example:** monthly net sales with `LAG(sales) OVER (ORDER BY y, mo)`, change and % change with `NULLIF`; then days between a customer's orders: `DATEDIFF(day, LAG(OrderDate) OVER (PARTITION BY CustomerID ORDER BY OrderDate, OrderID), OrderDate)` (ALFKI gaps: NULL, 39, 10, 94, 60, 24).
- **Tableau bridge:** `LOOKUP(SUM([Sales]), -1)` and the "Difference From / Percent Difference From" quick table calcs.
- **Guided:** predict the first row's `prev` (NULL); choice: what happens without PARTITION BY CustomerID (a gap is computed across two customers); fill `LAG([[col]], 1, 0)`; write month-over-month % change.
- **Practice (NEW):**
  - W5.1 Month-over-month sales: order_year, order_month, net_sales, prev_month_sales, pct_change (1 dp, NULLIF-safe).
  - W5.2 Days between orders per customer: CustomerID, OrderID, OrderDate, days_since_prev.
  - W5.3 Customers whose gap between two orders exceeded 180 days: CustomerID, OrderDate, days_since_prev (CTE + filter).
- **At work:** prior-month rating and upgrades/downgrades → R5.2, R5.3, R5.4, R5.8.

## wf-06 Share of total and top N per group (capstone)

- **Objective:** Combine windows with GROUP BY (window over an aggregate), and filter "top N per group" with a CTE.
- **Misconception:** "I can't use SUM inside SUM", so they fall back to a subquery, unaware that `SUM(SUM(x)) OVER ()` works because the window runs after grouping. Also: filtering `rn <= 3` in the same SELECT.
- **Visuals:** `share-bar`: 5 countries' order counts become segments of one 100% bar, and the denominator `SUM(COUNT(*)) OVER ()` is highlighted. `topn-filter`: 2 categories × 4 products numbered 1–4; rows 4 fade out in the outer query.
- **Worked example:** orders per ship country with `100.0 * COUNT(*) / SUM(COUNT(*)) OVER ()` (Germany and USA 14.7% each); then the top 3 products by revenue in each category (24 rows) via CTE + ROW_NUMBER.
- **Guided:** predict the sum of all `pct` values (100); fill `SUM([[agg]]) OVER ()`; fill the CTE skeleton with clause-size blanks (`WITH ranked AS (...) SELECT … WHERE [[filter]]`); write the top 2 customers by freight in each country.
- **Practice (NEW):**
  - W6.1 Ship country share of orders: ShipCountry, orders, pct_of_orders.
  - W6.2 Top 3 products by net revenue per category: CategoryName, ProductName, net_revenue, rank_in_category (24 rows).
  - W6.3 Each category's share of revenue and its best product: CategoryName, category_revenue, pct_of_total, top_product.
  - W6.4 (challenge, interleaved) Employee scorecard for 1997: EmployeeID, orders, rank, pct_of_orders, orders vs the previous year (LAG). Draws on lessons 2–5.
- **At work:** top 3 per segment, industry share → R5.5, R5.7.

---

## Topic wrap-up

- **Topic checkpoint (optional, 10 min):** 4 mixed questions with no hints, drawn one each from W2–W6.
- Unlocks a suggestion on the Today card: "Next: Time Series in SQL Server". LAG and running totals carry straight over.
- Warm-up enrolment: about 2–3 items per lesson (≈15 for the topic), interleaved with earlier topics by the existing scheduler.
