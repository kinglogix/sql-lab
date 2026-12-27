# The full course

*Kennis, 2026-12-27: add what is missing, expand what is thin, weight topics by how often people use them (LEFT and INNER JOIN most, outer joins little).
"By the time the user gets to the end of the app, they should be well knowledgeable in SQL." Same picture style as the café and plant lessons.*

## Rules
- Lesson ids and block ids already published never change (they are progress keys). Moving a lesson to another stop keeps its ticks.
- New lessons follow `LESSON_FORMAT.md`, short like the foundations: 8 to 10 minutes; understand (one picture, few words), see (2 examples),
  try (1 or 2 predicts, 1 rebuild, 1 fresh write), practice (solve 2 of 3), remember. No answer hints. Northwind data, real work requests with a who and a why.
- Later lessons (20+ minutes) come down to 10 to 13: at most 2 or 3 examples, 3 or 4 tries, no repeated idea. `minutes` stays an honest estimate.
- Nothing is taught before what it needs (`prerequisites`, `site/skills.json`). American dates and spelling. Grown-up lofi (`concepts/study/PLAN.md`).
- Every query runs on SQL Server as written, and every picture shows what its query really returns.

## The map (50 on the Path, 7 optional)
| Section | Stop (id) | Lessons in order (new in bold) |
|---|---|---|
| Foundations | first-query | fq-01 to fq-04 |
| | filtering | flt-01 to flt-04 |
| | transforming | trn-01, trn-02 |
| | summarising | sum-01 to sum-04 |
| | joins | jn-01, **jn-04-inner-join-at-work**, jn-02 (LEFT JOIN: keep everyone), **jn-05-find-whats-missing**, jn-03, **jn-06-three-tables**, **jn-07-join-to-itself** |
| Intermediate | dates (new) | trn-03 (parts and gaps; the text part moves out), **dt-02-whole-months**, **dt-03-month-by-month** |
| | text (new) | **tx-01-tidy-text**, **tx-02-take-text-apart**, **tx-03-change-types-safely** |
| | case-when | case-01 to case-04 |
| | stacking (new) | **st-01-stack-lists**, **st-02-compare-lists** |
| | subqueries | subq-01 to subq-04, corr-01 |
| | ctes | cte-01 to cte-04 |
| | window-functions | wf-01 to wf-06 |
| | checking (new) | **ck-01-find-duplicates**, **ck-02-totals-that-match** |
| Advanced | challenges | mixed questions (8 to 10, from 3) |
| Go deeper (optional) | correlated-subqueries | corr-02, corr-03, corr-04 |
| | analysis (new) | **an-01-quarters-and-percentiles**, **an-02-streaks-and-gaps**, **an-03-who-came-back**, **an-04-a-family-tree** |

RIGHT, FULL and CROSS JOIN: one short Reference entry each ("you will see this; here is what it does"), no lesson.
Later, needs a database people can change: CREATE TABLE, INSERT, UPDATE, DELETE, temp tables, views, indexes.

## What each new lesson teaches, and its picture
Shared facts: `Plants` and `Stock` as in `PICTURES_EVERYWHERE.md`; reuse the existing `Waterings` and `Photos` rows where those tables appear.

| Lesson | Teaches | Picture (id): facts | The trap |
|---|---|---|---|
| jn-04 | INNER JOIN + WHERE + ORDER BY + columns from both sides; a join answers with matches only | `tickets-and-prices`: Tickets (1 Tea, 2 Coffee, 3 Tea, 4 Matcha), Menu (Coffee 4, Tea 3, Cocoa 5). Three rows: 3, 4, 3 | Matcha (no price) and Cocoa (not ordered) both vanish, silently |
| jn-02 | LEFT JOIN keeps every row on the left; NULL where nothing matched; COUNT(column) vs COUNT(*) | keep `no-tag` | FISSA counts 0 only with COUNT(o.OrderID) |
| jn-05 | LEFT JOIN + IS NULL finds what is missing; a test on the right table belongs in ON, not WHERE | `dry-pots`: Plants beside Waterings; the pots with no watering stay, then only they are kept | a WHERE on the right table quietly turns LEFT into INNER |
| jn-06 | three and four tables, one ON per step; follow the keys | `follow-the-label`: ticket, to menu item, to supplier: three small tables, a thread from key to key | join in an order where each new table touches one already there |
| jn-07 | a table joined to itself with two nicknames: employees and their managers | `cuttings`: Pots (1 Kitchen aloe NULL, 2 Office aloe 1, 3 Hall aloe 1, 4 Window aloe 2), CutFrom = PotID. The same table laid out twice | the first plant has no parent: INNER drops it, LEFT keeps it |
| dt-02 | whole months with >= first day and < first day of the next | `month-drawer`: slips Jun 1 8:00, Jun 14 9:15, Jun 30 15:30, Jul 1 8:00. BETWEEN Jun 1 AND Jun 30 finds 2, the half-open range 3 | the last day's afternoon |
| dt-03 | DATEADD, EOMONTH, one row per month (first day of month), this month beside the one before | `calendar-pages`: dated slips drop onto their month's page and are counted; a second part moves a marker with DATEADD and EOMONTH (Jan 31 plus one month is Feb 28) | grouping by MONTH alone mixes years |
| tx-01 | TRIM, UPPER, LOWER, REPLACE, CONCAT, STRING_AGG | `messy-labels`: ' Coffee', 'Coffee', 'Tea ', 'T-ea' tidied; groups go from 4 to 2 | NULL with + makes NULL; CONCAT does not. (Check what SQL Server really does with trailing spaces before drawing.) |
| tx-02 | LEFT, RIGHT, SUBSTRING, CHARINDEX, LEN | `label-parts`: 'TEA-250', 'COFFEE-1000' cut at the dash | cutting at a fixed place breaks on the longer name |
| tx-03 | CAST, TRY_CAST, CONVERT; numbers and dates stored as text; integer division | `kitchen-scale`: '250', '40', '9' sort wrong as text, right as numbers; 'a pinch' becomes NULL with TRY_CAST | CAST stops the whole query, TRY_CAST marks the one bad row |
| st-01 | UNION ALL, UNION, same number and kind of columns, a label column for the source | `two-crates`: Monday (Tea, Coffee), Tuesday (Tea, Cocoa): 4 rows with UNION ALL, 3 with UNION | UNION drops real repeats |
| st-02 | EXCEPT, INTERSECT, and when a LEFT JOIN or EXISTS says it better | `two-lists`: shopping list (Tea, Coffee, Cocoa), on the shelf (Tea, Honey): EXCEPT gives Coffee, Cocoa; INTERSECT gives Tea | the order of the two lists matters |
| ck-01 | duplicates: GROUP BY key HAVING COUNT(*) > 1; keep one with ROW_NUMBER | `scanned-twice`: delivery slips 101, 102, 102, 103 | what makes a row "the same" is your decision |
| ck-02 | count rows and totals before and after a join; NULLs; a small check query beside the report | `two-receipts`: the till total before a join and after it, side by side, the doubled line circled | a report that runs is not a report that is right |
| an-01 | NTILE, PERCENT_RANK, median idea | `four-trays`: eight pots by height into four trays of two | ten into four is not even |
| an-02 | streaks: day minus ROW_NUMBER is the same within a streak | `watering-streak`: watered on days 1, 2, 3, 5, 6, 9; differences 0 0 0 1 1 3; streaks of 3, 2, 1 | duplicates in a day break it |
| an-03 | first order with MIN or FIRST_VALUE, came back later, by first month | `regulars`: café regulars' visit stamps over three months | the newest group has had less time |
| an-04 | recursive CTE: start, step, stop; levels | `plant-family`: the four aloes as a tree, levels 0, 1, 1, 2 | a circle never stops |

## Practice
Every new lesson has 3 Northwind questions of its own (its practice step asks for 2) in `content/<topic>_exercises.json`, plus 2 Starfall Arena
questions so no topic is empty in the other world. Real requests, different tables and values from the lesson, unambiguous, sort order stated only when graded.

## Order of work
- [x] Map and plumbing: stops, sections, optional section, Practice topics, skills, Reference, topic art, Starfall
- [x] Joins
- [x] Dates and text
- [x] Stacking, checking, analysis, challenges
- [x] Later lessons shortened
- [x] Independent learner walk-through and answer check
- [x] Kennis approved it (2026-12-27); live
