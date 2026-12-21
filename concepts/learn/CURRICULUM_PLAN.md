# SQL Lab curriculum redesign

The goal is for a new learner to turn a question into a query, inspect the result, and explain why it answers the question. Assume the learner has no SQL or spreadsheet background. Use familiar decisions such as finding a delivery company, sorting prices, or counting orders. Teach technical terms as soon as learners have something concrete to attach them to.

## One welcome, then a starting point

**First screen.** Sky says “Hi, I’m Sky. What should I call you?” Show one name field and one **Continue** button. A nickname is fine. Let a blank name continue through the same screen sequence. Remove both **Try a query** and **Before your first query** from welcome. A learner should be able to enter their name and press Enter on a phone.

**Second screen.** “How familiar are you with SQL?” Keep the existing experience choices. Use the answer to pick the next helpful experience. Move familiar-tool preferences to Settings and offer world selection when a learner first chooses practice. All opening lessons use Northwind.

| Choice | Next screen | Way to change course |
| --- | --- | --- |
| New to SQL or unsure | Lesson 1 opens with a customer request. The first action is to inspect a delivery record. | A quiet Path link lets someone who misjudged their level move ahead. |
| Used SQL before or write SQL regularly | Offer the existing placement check and explain how it recommends a starting point. | Allow choosing a lesson directly from Path. Preserve interrupted placement. |
| Returning learner | Resume the saved activity or lesson. | Path always provides access to the whole opening chapter. |

Keep direct lesson links and the Practice tab available. The old introduction link should open the corresponding activity in Lesson 1. Bring existing activity checkpoints forward and preserve completed lessons, drafts, placement results, and the chosen practice world. A learner who finished the old introduction can resume at the contact-list query. Preview startup should exercise this same flow with isolated data.

## Opening chapter storyboard

Use one continuous Northwind story, **“A customer needs help with a delivery.”** The chapter opens inside Lesson 1. The following scenes are short interactions that can share a screen or span several screens. Avoid six separate welcome cards or a vocabulary quiz before the learner can do anything. Scenes 1–6 use ordinary language and data, with no SQL statements. Save each checkpoint and selections. Let the learner look back without losing work.

### Lesson 1 · Where information comes from

**1 · The call.** Sky asks “A customer is calling about order 10249. What would help us find their delivery?” Show two short order confirmations from the same carrier, 10249 and 10251. Let the learner try the company name or the order number. Highlight both receipts for the shared company and one for the order number. Explain that a fact becomes data when we record it for later use. The order-entry system is the source of these records. A form, a file, or another system could also supply data.

**2 · Make a record.** Ask learners to put the order number, order date, and carrier on a delivery list. Populate the second row from the other receipt. Tap a row to see its original receipt, then a column to compare both dates. A single cell is one recorded value. Dates can be placed in time order. An order number is a label even though it looks numeric. Let learners undo and retry a choice.

### Lesson 2 · Why information lives in separate tables

**3 · The changed number.** Show the carrier’s current phone number copied onto both orders. Ask learners to update it in a practice copy. After the first edit, reveal that the two records now disagree. Ask which number someone would call. Offer “Keep one carrier contact” and replay the change. One edit now updates both lookups. Explain why the actual date of each order still belongs on that order. This is a simulation of current contact information, with the original records available to reset.

**4 · Follow the ID.** Place Orders above Shippers. Tap the carrier ID on either order to highlight the corresponding shipper. Both orders lead to Speedy Express. Add order 10248 as a transfer task. Its carrier ID 3 leads to Federal Shipping. Reveal the labels ShipVia and ShipperID beside the friendly names so the learner sees that linked columns can have different names. Introduce a key as the agreed identifier for a row and a relational database as a collection of tables whose values can connect related records. Ask “Which table would you change if the carrier got a new phone number?” Show the consequence of either choice.

### Lesson 3 · Asking for information

**5 · Choose the source.** A colleague wants a phone list for every carrier. Ask whether one line on that list should represent a delivery or a company. Let learners inspect both tables. Selecting Orders reveals repeated carrier IDs. Selecting Shippers reveals one record per carrier. Bring the source choice back into view without marking an exploratory tap wrong.

**6 · Build the answer.** Select company name and phone. Update a three-row result immediately. Remove Phone, inspect the source table, and add Phone back. The original values are still there. Explain that a query is a request for information and the result is the answer. Then ask “What if you needed a fresh list every Monday?” A saved request can be run again as data changes. That is the reason to learn a database language.

### First SQL lesson · Express the request

**7 · Recognize the query.** Bring the contact list forward. Sky says “You picked the table and the columns. Here’s how to ask the database for that list again.” Introduce Structured Query Language (SQL). Place the two choices beside their matching lines.

```sql
SELECT CompanyName, Phone
FROM dbo.Shippers;
```

Explain that the whole instruction is a statement. SELECT names the output, the comma separates columns, and FROM identifies the table. Explain dbo as the group containing the table and the semicolon as the statement ending. Keep those last two details available on tap. Press Run. Compare the names, numbers and row count with the learner’s list. Show where to edit, where the result appears, and how to restore the example.

**8 · Change one decision.** Predict which part of the list will change when Phone is removed. Run it, then replace the selected names with a star to request every column. Point out the new ID column. Ask the learner to build a fresh phone-only request. Keep the previous example a tap away before Check. If the query fails, help them inspect one line at a time. If it runs, ask whether the result answers the request.

**9 · Return later.** In the next lesson, ask for product names and prices. Let the learner choose a source and columns before writing. Offer a reminder of the earlier contact list. A learner who can explain why Products is the source has transferred the idea even if they look up the comma.

## How to evaluate the opening

Observe a first-time learner starting at the name field, a learner familiar with spreadsheets, and someone who already writes queries. Give each the delivery request without coaching. Record the first point at which the app asks them to make a decision they cannot explain. Distinguish trouble understanding a concept from difficulty reading a grid or operating the phone.

- Can a beginner reach the delivery story without selecting a separate introduction? Can an experienced learner reach placement without repeating it?
- Can the learner explain why two orders can lead to one shipper and identify where a current phone number belongs?
- Before Run, can they predict which columns will appear? After Run, can they identify the source and explain why the original phone values survived a change to the request?
- Can they use a reminder without losing an edit and return after closing the app? Check folded and unfolded phone layouts, keyboard navigation, focus order, screen-reader labels, and visible feedback.
- If the learner can complete a task by following highlighted buttons alone, try a new example without the highlights. Use the explanation and the new attempt to decide what needs more teaching.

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
| fq-01 · Reading a table | Opening chapter on data, relationships and requests | Run the query for the list already built, change one column, then ask for all columns. |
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
2. **Pilot two ends of the curriculum.** Integrate the activities shipped in PR #28 into the opening chapter. Keep existing lesson IDs stable and add checkpoints for the new scenes. Verify the name-to-experience route, placement, and resume before expanding. Build one intermediate prototype in WHERE subqueries with visible intermediate results. Use those pilots to verify the interaction and decide whether existing editable examples are enough or whether learners need a way to carry a query into the next checkpoint.
3. **Roll out in Path order.** First revise the foundations, then CASE and nested queries, then windows and cross-topic synthesis. Reuse effective visuals and working examples. Review the first task and the final write of each lesson for open-book support.
4. **Validate learning and app behavior.** Observe whether a first-time learner can explain why Orders and Shippers are separate, choose the first query's source and output, and solve a similar question with help available in place. For the nesting pilot, ask what the inner query returns and what changes when it is placed inside the outer query. Include a phone run with the keyboard open and record where people lose their place or go back for help. For implementation PRs, run the lesson validator, both builds, Learn and Foundations regressions, and targeted checks for any changed navigation or assessment behavior.

This is a design proposal. The existing 40-lesson map below the storyboard is an inventory for revision. The opening chapter takes precedence over the current numbering when planning the new learner experience.
