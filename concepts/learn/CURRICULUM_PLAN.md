# SQL Lab curriculum redesign

The goal is for a new learner to turn a question into a query, inspect the result, and explain why it answers the question. Assume the learner has no SQL or spreadsheet background. Use familiar decisions such as finding a delivery company, sorting prices, or counting orders. Teach technical terms as soon as learners have something concrete to attach them to.

## Before your first query

Add a short Foundations stop ahead of **Your first query**. A first-time learner sees three hands-on activities with no SQL, editor, or typing. Learners who already understand tables can skip straight to the first query and revisit this stop from the Path.

| Activity | What the learner does | What they should be able to explain |
| --- | --- | --- |
| Turn an event into data | Northwind needs to remember a new order tomorrow. Choose the facts worth recording, then add another order using the same fields. | Data is recorded information. A table gives similar records a shared structure. One row represents one order, and each column stores one kind of fact. |
| Decide what belongs together | Look at two orders shipped by the same carrier. Suppose the carrier changes its phone number. Compare updating copies on both orders with updating the carrier's row once. Follow the carrier ID from each order to that row. | Orders and Shippers describe different things. An ID identifies a carrier and lets multiple orders refer to it. A relational database stores information in tables that can be connected through matching values. |
| Build a list | Given “Show shipping company names and phone numbers,” choose the source table and the two columns. Inspect the grid and try dropping the phone column. | The table tells us where to look, and the selected columns tell us what to show. Each result row still represents one company. |

Use the same small Northwind dataset across all three activities. Let learners change a choice and see the result before continuing. Use labeled buttons and readable grids that work on a phone and with a keyboard. A short explanation belongs beside the action that makes it relevant.

## Your first query

Carry the last activity's table, column choices, and expected grid into the first SQL lesson. Treat PR #26 as prototype material for this handoff.

1. Show the SQL for the list they just built. Connect `FROM` to the source and `SELECT` to the columns they chose. Run the query and compare the result with the grid from the previous activity.
2. Change one part of the request. Remove a column and run it again. Then use `*` to ask for every column and compare the width of the result. This is the first “I asked the database and understood its answer” moment.
3. Give learners a fresh request with the worked example still available. Introduce sorting and result labels once they can explain what the basic query asks for and where the result comes from.

## How a lesson should work

- **Make a decision about data first.** Identify the source and what one result row should represent. Let the learner point, match, count, or predict from a small example before adding syntax.
- **Build in runnable pieces.** Every checkpoint answers a small question. Show what came back and what is still missing. Where the full query needs nesting, write and run the inner logic independently first when possible. For correlated work, run the inner query for one explicit example value before replacing it with the outer-row reference.
- **Keep practice open-book.** Give the learner a visible rule when they first use it. Keep a short example accessible before Check, even on the final write. Make that final task a fresh question with optional help. Use Test out for independent assessment.
- **Compare outputs.** Ask which rows or columns changed, why a row disappeared, or why a count grew. Feedback should explain how to inspect and fix the result. Reuse the idea later in another context.
- **Use the existing lesson tabs where they help.** Understand grounds the question, See it runs the next small piece, and Try it continues the teaching. Split lessons when the learner must make several new decisions at once. Keep optional terminology and reference material close to the step that uses it.

## Lesson map

The rows correspond to every lesson currently published in the Path. The prerequisite column is what the revised lesson should build on. The final column proposes a concrete activity and a result learners can inspect.

| Lesson | Bring forward | Build and inspect |
| --- | --- | --- |
| fq-01 · Reading a table | SQL-free practice choosing a table and columns | Run the query for the list already built, change one column, then ask for all columns. |
| fq-02 · Choosing columns | A table source and one selected column | Add one requested column, swap the two, and check the headers before addressing spaces in table names. |
| fq-03 · Sorting and top rows | Rows and selected columns | Sort a short price list by hand, run the sort, then add a limit. Compare with tied values and decide a tie-breaker. |
| fq-04 · Renaming and unique values | Result headers and sorting | Rename a header and verify the values stay put. Separately collapse repeated countries, then add city and inspect what counts as a duplicate row. |
| flt-01 · WHERE | One result row per table row | Mark France orders in a tiny grid, run the query before and after WHERE, and explain the rows that disappeared. |
| flt-02 · AND, OR, IN | A single true-or-false condition | Run two tests on the same set, compare intersection and union, then rewrite repeated equality tests with IN. |
| flt-03 · Patterns and ranges | Comparisons and text values | Predict the two boundaries and the text wildcard separately. Change one boundary or pattern and inspect which rows move. |
| flt-04 · Missing values | Conditions and known values | Compare an empty-looking value with an unknown value. Run equality, IS NULL, and a negated condition on the same visible sample. |
| trn-01 · Calculated columns | One result row per source row | Calculate a value for one order line by hand, then run it across rows and compare the original inputs with the added column. |
| trn-02 · Safe arithmetic | Calculated columns and NULL | Try normal, missing, and zero inputs. Decide what the report should display before building a safe division. |
| trn-03 · Dates and text | A calculation that returns one value per row | Identify which part of the source value answers the question. Build a date example and a text example separately, checking units and result headers. |
| sum-01 · One number | Rows, blanks, and calculated values | Tally a few freight values by hand, run a summary, then compare COUNT(*) and COUNT(column) on visibly missing values. |
| sum-02 · One number per group | One summary number from many rows | Sort a few orders into piles by country. Predict one output row per country and then run GROUP BY. |
| sum-03 · Sorting groups | Group labels and totals | Produce the grouped grid first, then order its totals. Compare sorting by label with sorting by total. |
| sum-04 · WHERE and HAVING | Filtering rows and creating groups | Check which source rows enter the totals and which totals pass a threshold. Run each filter separately before using both. |
| jn-01 · Keys and first join | Related tables and one row per entity | Match two orders to customer IDs by hand, then run a join with the two IDs and add the company name. |
| jn-02 · INNER and LEFT | Join keys and matches | Predict an unmatched row on each side. Run both joins against the same inputs and identify the preserved row and its NULL values. |
| jn-03 · Join then count | Join multiplicity and groups | Inspect the detail rows after joining, then count. Compare a joined-row count with an entity count and explain the difference. |
| case-01 · Freight bands | Row conditions and calculated columns | Assign labels to three values by hand, including a boundary. Implement one rule, add another, and compare overlapping rules. |
| case-02 · Custom order | CASE labels and ORDER BY | Show a sort key beside each label, then sort by it. Separate mapping a label from choosing an order. |
| case-03 · Conditional aggregation | CASE and group totals | Print the per-row flags before summing them. Verify a group by tracing its contributing rows. |
| case-04 · Missing values | NULL and CASE | Decide how missing data should be shown. Compare raw, display replacement, and zero when each has different meaning. |
| subq-01 · WHERE subqueries | A filter and a summary | Run the benchmark or ID list alone, use its result as a literal filter, then replace the literal with the query. Contrast a one-value comparison with IN. |
| subq-02 · Derived tables | Grouped rows and joins | Run a grouped result alone, identify its key and row count, then join it as a named source and check for duplicate rows. |
| subq-03 · Scalar SELECT | Output columns and single-value queries | Run an inner query and verify it has one value before adding it to SELECT. Contrast the repeated benchmark with the outer row's value. |
| subq-04 · EXISTS | Related tables and filtering | Check whether one customer has any matching orders. Substitute the outer ID and compare EXISTS with NOT EXISTS. |
| corr-01 · Own group average | A benchmark subquery and aliases | Compute the benchmark for one known category. Replace the fixed category with the outer product's category and compare two products from different categories. |
| corr-02 · Latest per customer | Correlation and dates | Inspect one customer's order dates, calculate the maximum, then apply the query per customer. Check what happens when two dates tie. |
| corr-03 · JOIN rewrite | Own-group benchmark and grouped joins | Build one benchmark per group and verify its keys before joining. Compare row counts and answers against the correlated version. |
| corr-04 · Window rewrite | Correlation, windows, and filter after calculation | Calculate a per-row benchmark without filtering, then wrap and filter. Compare with the correlated version after completing the relevant windows lesson. |
| cte-01 · Name a query step | Standalone queries and grouped results | Run a grouped SELECT, give it a name with WITH, then read from the name and apply a filter. |
| cte-02 · Chain steps | CTE outputs and joins | Identify what each step returns and run a SELECT from each in turn. Add the next step only after checking its input. |
| cte-03 · Reuse a result | CTEs and two uses of a value | Inspect the shared result first. Use it for each consumer separately and compare the combined output. |
| cte-04 · Aggregate, rank, filter | CTEs and ranking | Inspect one row per group, add rank, then filter ranks. Use as a synthesis after ranking has been taught. |
| wf-01 · What a window is | Aggregates and result rows | Run an ordinary summary and a window summary against the same rows. Count the result rows before explaining OVER. |
| wf-02 · Partitioning | Window totals and ordinary grouping | Predict a per-category total, inspect it beside each product, and find where it resets. |
| wf-03 · Row number and rank | Partitions, ordering, and ties | Rank a tied list by hand, then compare three result columns. Explicitly choose when to break ties for ROW_NUMBER. |
| wf-04 · Running total and frames | Window order and cumulative sums | Add one row at a time by hand, then change the frame and compare several rows including the start. |
| wf-05 · Previous and next row | Window order, partitions, and NULL | Lay out the current and previous values before calculating the difference. Check the first row and partition boundaries. |
| wf-06 · Share and top N | Partitions, safe division, ranking, and CTEs | Inspect the denominator or rank as a regular result column first, then calculate a share or filter to N. Teach the two applications separately if needed. |
| Challenges · Mixed practice | Choosing tools from earlier stops | Offer optional milestones for planning, inspecting intermediate results, and debugging. Keep independent assessment separate. |

## Sequencing decisions and rollout

1. **Fix prerequisite crossings.** The current Path places the correlated window rewrite and CTE rank-and-filter lesson before windows. Keep basic CTEs before windows, since early window content can use them. Surface both advanced combinations after learners can calculate a window value and filter it in an outer query. Preserve lesson IDs, routes, and completion records. Check placement and Test out behavior before moving any lesson.
2. **Pilot two ends of the curriculum.** Prototype the SQL-free stop and reuse PR #26 for the handoff into runnable SQL. Verify that new learners are offered the new stop, experienced learners can skip it, and returning learners keep their saved place. Build one intermediate prototype in WHERE subqueries with visible intermediate results. Use those pilots to verify the interaction and decide whether existing editable examples are enough or whether learners need a way to carry a query into the next checkpoint.
3. **Roll out in Path order.** First revise the foundations, then CASE and nested queries, then windows and cross-topic synthesis. Reuse effective visuals and working examples. Review the first task and the final write of each lesson for open-book support.
4. **Validate learning and app behavior.** Observe whether a first-time learner can explain why Orders and Shippers are separate, choose the first query's source and output, and solve a similar question with help available in place. For the nesting pilot, ask what the inner query returns and what changes when it is placed inside the outer query. Include a phone run with the keyboard open and record where people lose their place or go back for help. For implementation PRs, run the lesson validator, both builds, Learn and Foundations regressions, and targeted checks for any changed navigation or assessment behavior.

This plan changes no deployed lessons. PR #26 remains a focused prototype pending the sequencing decision.
