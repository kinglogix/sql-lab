# Question audit: Northwind practice set

Scope: 116 of the 130 Northwind exercises in `site/questions.json` (the 14 Foundations-bank questions FQ1, TR2, TR3, JN1 are another agent's). Grading as checked in `site/engine.js` `compare()`: columns by position (count must match, names ignored, order ignored), rows order-insensitive, numbers within a cent.

Source of truth: the 69 original questions (lessons L1-L10, CH, J, D) live only in `site/questions.json` and were edited there. The 47 bank questions (W*, CA*, SQ*, CO*, CT*) are generated from `concepts/learn/content/*_exercises.json`; they already had clear Return lines and ordering, all validate, alternative answers tested pass, and no changes were needed.

Categories: 1 clear output, 2 data visible/spelling, 3 one reading, 4 solution/prompt match, 5 fair grading, 6 hints.

## Changes (id · category · problem and fix)

- **1.1** · 1 · No Return line; added.
- **1.2** · 1 · Columns and rounding not stated.
- **1.3** · 1,3 · Two questions with no stated shape; one row with two columns now explicit.
- **1.4** · 1,3 · Prompt named COUNT forms but not the columns; the "why" is now clearly a thinking prompt, not graded.
- **1.5** · 1 · No Return line.
- **2.1** · 1 · No Return line.
- **2.2** · 1 · Columns not stated.
- **2.3** · 1,3 · "Who took the most?" was an extra question with no output; folded into the sort.
- **2.4** · 3,5 · Second reference query was just "look up Categories": a learner who ran only that lookup would pass without grouping anything. Removed it from grading; the prompt still points at dbo.Categories.
- **2.5** · 1 · Columns and rounding not stated.
- **3.1** · 1 · Columns not stated.
- **3.2** · 1 · Columns not stated.
- **3.3** · 1,4 · Note claimed the top averages rest on a handful of orders; the data says the top three have 28-31 orders. Note corrected; prompt now lists columns.
- **3.4** · 1,3 · Prompt referred to 3.1 results and asked a second, ungraded "which reason" question; reduced to one graded query.
- **4.1** · 1 · Columns not stated.
- **4.2** · 1,3 · "Discount amount" was undefined and columns not listed.
- **4.3** · 1 · Columns not stated.
- **4.4** · 1,3 · Decimal vs whole-number result, NULL for zero stock and columns were not stated.
- **4.5** · 1 · Columns not stated.
- **5.1** · 1,3 · Reference used SELECT *, so the column set was implicit; prompt now lists them (solution lists them too, same result).
- **5.2** · 1 · Columns and rounding not stated.
- **5.3** · 1 · Columns not stated.
- **5.4** · 1 · Columns and rounding not stated.
- **5.5** · 1,3 · Said "verify" without a clear output; it is now one number, and unrounded shares are stated.
- **6.1** · 1,2 · Columns not stated; exact country spelling now given.
- **6.2** · 1 · Columns not stated.
- **6.3** · 3,5 · Two separate tasks graded as alternatives: either answer would pass, so the other half was never checked. Merged into one query (8 customers) using OR.
- **6.4** · 1 · Columns not stated.
- **6.5** · 1 · Columns not stated.
- **7.1** · 1,2 · Columns not stated; exact spelling of USA now given.
- **7.2** · 1 · Columns not stated; the two forms are true alternatives so either passes.
- **7.3** · 3,5 · Asked for two different counts (127 and 45) and "which is right", but grading accepted either; one reading now (45), with the trap explained in the check and note.
- **7.4** · 1 · Columns not stated.
- **7.5** · 1,2 · Columns and date format not stated.
- **8.1** · 3,5 · Prompt told learners to try TOP 10 WITH TIES, which this lab's engine rejects with a syntax error. Removed from the task; kept as a note.
- **8.2** · 1 · Columns not stated.
- **8.3** · 1 · Columns were implicit (SELECT *); now listed.
- **8.4** · 1,3,5 · Prompt said "list orders" but the reference counted them; and a second reference (the count without NOT, 269) would also pass. Prompt says count, one reference.
- **9.1** · 1 · Columns not stated.
- **9.2** · 1,3 · Prompt asked a yes/no question but the graded output is the counts; now says so.
- **9.3** · 1 · Columns not stated.
- **9.4** · 1 · Columns not stated.
- **9.5** · 1 · Columns and rounding not stated.
- **10.1** · 1 · Columns not stated.
- **10.2** · 1 · Columns not stated.
- **10.3** · 1 · Columns not stated.
- **10.4** · 1,3 · Denominator for the late percentage was only in the note (all orders vs shipped orders was an open reading); now stated.
- **10.5** · 1 · Columns not stated (alias renamed to be self-explanatory; names are not graded).
- **10.6** · 1,3 · Prompt named three counts but the reference returned five columns; now lists all five.
- **C1** · 1,3 · Net value and boundaries were loose; columns and rounding not stated.
- **C2** · 1,3 · Share before vs after the filter was left as a hint question (two readings); now stated. Share rounded to 2 decimals so rounded answers pass.
- **C3** · 1,3 · Late-percent denominator was only in the note and the hint asked a question; average days precision unstated (integer AVG would fail). All now stated.
- **J1** · 1 · Columns not stated.
- **J2** · 1,6 · Columns not stated; the old hint restated the definition so it now points at the join instead.
- **J3** · 1,3 · "Net sales" and rounding not defined.
- **J4** · 1 · Columns not stated.
- **J5** · 1 · Columns not stated.
- **J6** · 1,3 · "Order value" undefined and columns not stated.
- **J7** · 1 · Columns not stated.
- **J8** · 1 · Columns and rounding not stated.
- **J9** · 1,3 · Which orders count in OrderCount vs the denominator was only in the hint; stated.
- **J10** · 3,5 · Two separate one-number queries were graded as alternatives, so running either one passed. Now a single query returning both numbers.
- **D1** · 1 · Columns not stated.
- **D2** · 1 · Columns not stated.
- **D3** · 1,3 · "Order value" undefined; "average per order first" was confusing; rephrased as two clear steps.
- **D4** · 1 · Columns and rounding not stated.
- **D5** · 1 · Columns not stated.
- **D6** · 1,3 · "Late" undefined; columns not stated.

## Left alone, for Kennis

- **8.5** (Verify flags by hand): a concept question with no SQL answer (Mark complete only). Not write-from-scratch practice. Suggest replacing it with a real query (e.g. return the late orders with a `days_late` column) or moving it to a lesson note.
- **Engine gap (not changed):** `CAST(x AS DECIMAL(p,s))` keeps whole numbers in the engine, so `CAST(UnitsOnOrder AS DECIMAL(10,2)) / NULLIF(UnitsInStock,0)` fails on 4.4 though it is correct in SQL Server. 4.4's hint now suggests `* 1.0`. Also `TOP n WITH TIES` is a syntax error in the engine (removed from 8.1's task).
- Question 3.4 and 8.x/J-series show an empty-result or multi-query shape in the Return strip; fine now that each question has one graded answer.
