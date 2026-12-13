"""Build site/datasets/credit/questions.json (Credit Portfolio question bank).

Same format as site/questions.json. Every solution is run by src/credit/verify.js.
Usage (from /home/claude/sqlapp):  python3 src/credit/build_questions.py && node src/credit/verify.js
"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
NW = json.loads((ROOT / 'site/questions.json').read_text())
OUT = ROOT / 'site/datasets/credit/questions.json'

MODULES = [
    {'id': 'cr_basics', 'title': 'Exposure basics', 'course': 'intermediate'},
    {'id': 'cr_joins', 'title': 'Joining the portfolio', 'course': 'joins'},
    {'id': 'cr_manip', 'title': 'Flags, subqueries & CTEs', 'course': 'manip'},
    {'id': 'cr_window', 'title': 'Rating migration (windows)', 'course': 'window'},
    {'id': 'cr_dates', 'title': 'Month-end time series', 'course': 'dates'},
    {'id': 'cr_challenge', 'title': 'Credit reporting challenges', 'course': 'dates'},
]

LESSONS = [
    ('R1', 'cr_basics', 'Exposure basics', """**The tables.** `Borrowers` (one row per obligor) → `Facilities` (loans, one borrower has 1–3) → `MonthlySnapshots` (one row per facility per month-end, 2024-01-31 to 2025-12-31). `RatingScale` decodes RatingCode; `Defaults` has one row per defaulted facility.
- **Commitment** lives on `Facilities` (the limit). **Outstanding** lives on `MonthlySnapshots` (the drawn balance at a month-end).
- Snapshots are stacked months. Summing OutstandingBalance over all dates adds 24 months together, which is meaningless. **Always pick a SnapshotDate** (the latest is `'2025-12-31'`) unless you want a trend.
```sql
SELECT
    OnWatchList,
    COUNT(*)                AS facility_count,
    SUM(OutstandingBalance) AS total_outstanding
FROM dbo.MonthlySnapshots
WHERE SnapshotDate = '2025-12-31'
GROUP BY OnWatchList;
```
- GROUP BY ~ the dimensions on your Tableau view; WHERE ~ a dimension filter (before aggregation); HAVING ~ a measure filter (after aggregation).
- OnWatchList is 0/1, so `SUM(OnWatchList)` counts flagged rows.
- Data wrinkles: two borrowers have a NULL Region; GROUP BY puts NULLs in their own group."""),
    ('R2', 'cr_joins', 'Joins and the fan-out trap', """**Join path:** `Borrowers.BorrowerID = Facilities.BorrowerID`, `Facilities.FacilityID = MonthlySnapshots.FacilityID`, `MonthlySnapshots.RatingCode = RatingScale.RatingCode`.
- RatingCode sorts alphabetically (A, AA, B, BB…). Join `RatingScale` and ORDER BY `RatingRank` to get credit order.
- **Anti-join** (who is missing): `LEFT JOIN … WHERE right.key IS NULL`. Two new borrowers have no facilities yet, and one facility (originating January 2026) has no snapshots yet.
- **Fan-out:** a facility has up to 24 snapshot rows. Join Facilities to all snapshots and `SUM(CommitmentAmount)` counts each commitment once per month. Aggregate the many side first (CTE or subquery), then join. Tableau analogy: it is the duplicated-measure problem you get from a row-level join, which relationships/LODs normally hide.
```sql
WITH snap AS (
    SELECT FacilityID, COUNT(*) AS snapshot_rows
    FROM dbo.MonthlySnapshots
    GROUP BY FacilityID
)
SELECT ...
FROM dbo.Facilities AS f
LEFT JOIN snap AS s
    ON s.FacilityID = f.FacilityID;
```
- Joining the same table twice (two aliases) lets you put December 2024 and December 2025 side by side.
- Put a date filter for the right-hand table of a LEFT JOIN in the ON clause; in WHERE it silently turns the join into an INNER join."""),
    ('R3', 'cr_manip', 'CASE and risk flags', """**CASE turns rules into columns.** The first true WHEN wins, so order the tests.
```sql
CASE
    WHEN s.DaysPastDue >= 90 THEN 'Non-performing'
    ELSE 'Performing'
END AS performance_flag
```
- **Criticized** = Special Mention or worse (rating B, CCC, D). **Classified** = Substandard or worse (CCC, D). This dataset uses a simplified scale: B maps to Special Mention, CCC to Substandard and D to Doubtful (there is no Loss class). Investment grade = BBB or better (`IsInvestmentGrade = 1`).
- To GROUP BY a CASE, repeat the whole expression in GROUP BY (SQL Server does not let you group by the alias).
- **Conditional aggregation** ~ a Tableau calc like `SUM(IF [Criticized] THEN [Balance] END)`:
```sql
SUM(CASE WHEN rs.RegulatoryClass <> 'Pass' THEN s.OutstandingBalance ELSE 0 END)
```
- Percentages: `100.0 * part / NULLIF(total, 0)`; `100 *` with integers truncates in SQL Server.
- Labels are compared exactly, so type them as the prompt shows.
- Sort buckets in a sensible order with `ORDER BY MIN(sort_column)` rather than alphabetically."""),
    ('R4', 'cr_manip', 'Subqueries and CTEs', """**Four places a subquery can go.**
- WHERE, one value: `WHERE f.CommitmentAmount > (SELECT AVG(CommitmentAmount) FROM dbo.Facilities)`
- WHERE with IN / EXISTS: a list of keys, or "is there at least one matching row?"
- SELECT: one value repeated on every row, handy as a denominator.
- FROM: a derived table (needs an alias). A **CTE** (`WITH name AS (...)`) is the same thing written first, so the query reads top to bottom.
**Correlated subquery:** the inner query refers to the outer row and is re-evaluated per row: "latest snapshot *for this facility*", "average *for this borrower's segment*".
```sql
WHERE s.SnapshotDate = (SELECT MAX(s2.SnapshotDate)
                        FROM dbo.MonthlySnapshots AS s2
                        WHERE s2.FacilityID = s.FacilityID)
```
- Tableau analogy: a correlated aggregate is like `{FIXED [Segment] : AVG([Commitment])}` compared row by row.
- NOT IN breaks if the list contains a NULL; NOT EXISTS is safer.
- Not every facility is on the latest month-end: some matured during 2024–2025, so "latest snapshot" is per facility, not always 2025-12-31."""),
    ('R5', 'cr_window', 'Window functions and rating migration', """**A window function computes across related rows but keeps every row** (GROUP BY collapses them).
```sql
LAG(rs.RatingRank) OVER (PARTITION BY s.FacilityID
                         ORDER BY s.SnapshotDate) AS prior_rank
```
- `PARTITION BY` ~ Tableau "Compute using / restarting every" (or a FIXED LOD dimension); `ORDER BY` inside OVER ~ the table-calc sort direction.
- `LAG` / `LEAD` ~ table calc *previous value* / next value. The first row of each partition has a NULL prior.
- **Downgrade** = higher RatingRank than last month; **upgrade** = lower. A **fallen angel** moves from investment grade (prior IsInvestmentGrade = 1) to non-IG (= 0).
- `ROW_NUMBER()` numbers rows 1, 2, 3…; `RANK()` leaves gaps after ties; `DENSE_RANK()` doesn't. `ROW_NUMBER() … ORDER BY SnapshotDate DESC` = 1 picks each facility's latest row.
- Running total: `SUM(x) OVER (ORDER BY …)`; share of total: `x / SUM(x) OVER ()`.
- You cannot filter on a window result in the same WHERE (WHERE runs first). Compute it in a CTE, then filter outside.
- Ratings here are set per borrower, so all facilities of one borrower move together; counts below are facility-level unless the prompt says borrowers."""),
    ('R6', 'cr_dates', 'Month-end time series', """**Dates are month-ends.** Every SnapshotDate is the last day of its month, so the month-end is the natural time key.
- `YEAR(d)`, `MONTH(d)`; quarter = `(MONTH(d) + 2) / 3` (int / int truncates, as in SQL Server). DATEPART and DATENAME are not available in this practice engine.
- `DATEDIFF(day, start, end)` counts boundaries crossed; `DATEDIFF(month, '2025-01-31', '2025-02-01')` is 1.
- `EOMONTH(d)` gives the month-end of any date: map an OriginationDate or DefaultDate to the snapshot it first appears in.
- `DATEADD(month, -12, d)` then `EOMONTH(...)` gives the same month-end a year earlier. `DATEADD(year, -1, '2025-02-28')` returns 2024-02-28, which is not a month-end (2024 was a leap year), so wrap it in EOMONTH.
- Month-over-month: total per month first (CTE), then `LAG(total) OVER (ORDER BY SnapshotDate)`. Tableau analogy: a *percent difference from previous* table calc along SnapshotDate.
```sql
WITH m AS (
    SELECT SnapshotDate, SUM(OutstandingBalance) AS total_outstanding
    FROM dbo.MonthlySnapshots
    GROUP BY SnapshotDate
)
SELECT SnapshotDate, total_outstanding,
       total_outstanding - LAG(total_outstanding) OVER (ORDER BY SnapshotDate) AS mom_change
FROM m;
```
- Dates are stored as 'YYYY-MM-DD' text here, so literal comparisons like `>= '2025-01-01'` work as in SQL Server."""),
    ('R7', 'cr_challenge', 'Committee-pack challenges', """**Put it together.** Each challenge is a real reporting ask: migration matrix, criticized trend, early-warning backtest, loss on defaults.
- Build in steps: one CTE per idea (pick the month-ends → attach ratings → compare), and run each step on its own before adding the next.
- Check grain at every step: one row per facility? per facility-month? per borrower?
- Reconcile: totals in the challenge should tie back to the simpler queries from earlier lessons (e.g. 2025-12-31 outstanding)."""),
]

EX = []   # filled by ex()
_counter = {}


def ex(lesson, short, prompt, hint, check, queries, note=''):
    _counter[lesson] = _counter.get(lesson, 0) + 1
    if isinstance(queries, str):
        queries = [queries]
    qs = []
    for i, q in enumerate(queries):
        label, sql = (q if isinstance(q, tuple) else ('' if i == 0 else 'Alternative', q))
        qs.append({'label': label, 'tsql': sql.strip('\n')})
    EX.append({'lesson': lesson, 'id': f'{lesson}.{_counter[lesson]}', 'prompt': prompt, 'hint': hint,
               'check': check, 'note': note, 'queries': qs, 'short': short})


# ============================================================ R1 Exposure basics
ex('R1', 'Portfolio headline',
   'Give the headline size of the loan book from dbo.Facilities: return the number of facilities, the number of distinct borrowers that have a facility, and the total CommitmentAmount.',
   'COUNT(*), COUNT(DISTINCT BorrowerID) and SUM(CommitmentAmount) in one SELECT, no GROUP BY.',
   '196 facilities across 124 borrowers, about 5.36 billion of commitments.',
   """
SELECT
    COUNT(*)                   AS facility_count,
    COUNT(DISTINCT BorrowerID) AS borrower_count,
    SUM(CommitmentAmount)      AS total_commitment
FROM dbo.Facilities;""",
   note='dbo.Borrowers has 126 rows but only 124 borrowers appear here: two new borrowers have no facilities yet (you will find them with an anti-join in R2).')

ex('R1', 'Commitment by type',
   'For each FacilityType, return FacilityType, the number of facilities, total commitment, and average commitment rounded to 2 decimals. Sort by total commitment, largest first.',
   'GROUP BY FacilityType; ROUND(AVG(CommitmentAmount), 2).',
   '3 rows; term loans carry the most commitment.',
   """
SELECT
    f.FacilityType,
    COUNT(*)                         AS facility_count,
    SUM(f.CommitmentAmount)          AS total_commitment,
    ROUND(AVG(f.CommitmentAmount), 2) AS avg_commitment
FROM dbo.Facilities AS f
GROUP BY f.FacilityType
ORDER BY total_commitment DESC;""")

ex('R1', 'Borrowers by segment',
   'Count borrowers by Segment and Region. Return Segment, Region and borrower count, sorted by Segment then Region.',
   'Two grouping columns. Look for a row where Region is NULL.',
   '10 rows, including one Middle Market row with a NULL Region (2 borrowers).',
   """
SELECT
    b.Segment,
    b.Region,
    COUNT(*) AS borrower_count
FROM dbo.Borrowers AS b
GROUP BY b.Segment, b.Region
ORDER BY b.Segment, b.Region;""",
   note='NULL Region is a data-quality gap: GROUP BY keeps it as its own group. In a report you might show it as ISNULL(b.Region, \'Unknown\').')

ex('R1', 'Outstanding by rating',
   'Using only the 2025-12-31 month-end in dbo.MonthlySnapshots, return RatingCode, the number of facilities, and total OutstandingBalance rounded to 2 decimals. Sort by total outstanding, largest first.',
   "Filter WHERE SnapshotDate = '2025-12-31' before grouping.",
   '7 rating grades, 137 facilities in total at 2025-12-31.',
   """
SELECT
    s.RatingCode,
    COUNT(*)                         AS facility_count,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.MonthlySnapshots AS s
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY s.RatingCode
ORDER BY total_outstanding DESC;""",
   note='Without the date filter you would add 24 month-ends together. Sorting by RatingCode would give A, AA, B, BB… (alphabetical, not credit order); R2 fixes that with RatingScale.')

ex('R1', 'Industry concentration',
   'Which industries have at least 10 borrowers? Return Industry and borrower count, largest first (tie-break by Industry).',
   'HAVING filters groups after counting.',
   '6 industries, led by Real Estate with 25 borrowers.',
   """
SELECT
    b.Industry,
    COUNT(*) AS borrower_count
FROM dbo.Borrowers AS b
GROUP BY b.Industry
HAVING COUNT(*) >= 10
ORDER BY borrower_count DESC, b.Industry;""")

ex('R1', 'Grades over 300M',
   'At the 2025-12-31 month-end, which rating grades hold more than 300 million of outstanding balance? Return RatingCode and total outstanding rounded to 2 decimals, largest first.',
   'WHERE for the date, HAVING SUM(...) > 300000000 for the threshold.',
   '3 rows: BBB, BB and A.',
   """
SELECT
    s.RatingCode,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.MonthlySnapshots AS s
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY s.RatingCode
HAVING SUM(s.OutstandingBalance) > 300000000
ORDER BY total_outstanding DESC;""")

ex('R1', 'Pricing by type',
   'Return FacilityType, IsSecured, the number of facilities, and the average InterestRate rounded to 2 decimals. Sort by FacilityType, then IsSecured.',
   'Group by both columns.',
   '6 rows; unsecured revolvers price highest.',
   """
SELECT
    f.FacilityType,
    f.IsSecured,
    COUNT(*)                      AS facility_count,
    ROUND(AVG(f.InterestRate), 2) AS avg_rate
FROM dbo.Facilities AS f
GROUP BY f.FacilityType, f.IsSecured
ORDER BY f.FacilityType, f.IsSecured;""")

# ============================================================ R2 Joins
ex('R2', 'Commitment by segment',
   'Join borrowers to facilities. For each Segment return Segment, the number of distinct borrowers, the number of facilities, and total commitment. Sort by total commitment, largest first.',
   'COUNT(DISTINCT b.BorrowerID) because a borrower can have several facilities.',
   '3 rows; Large Corporate has the most commitment despite having the fewest borrowers.',
   """
SELECT
    b.Segment,
    COUNT(DISTINCT b.BorrowerID) AS borrower_count,
    COUNT(*)                     AS facility_count,
    SUM(f.CommitmentAmount)      AS total_commitment
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
GROUP BY b.Segment
ORDER BY total_commitment DESC;""")

ex('R2', 'Ratings in credit order',
   'At 2025-12-31, return RatingCode, RatingRank, the number of facilities and total outstanding (rounded to 2 decimals), sorted from best rating to worst.',
   'Join dbo.RatingScale on RatingCode and ORDER BY RatingRank.',
   '7 rows from AA (rank 2) down to D (rank 8); no AAA facilities.',
   """
SELECT
    s.RatingCode,
    rs.RatingRank,
    COUNT(*)                            AS facility_count,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.MonthlySnapshots AS s
INNER JOIN dbo.RatingScale AS rs
    ON rs.RatingCode = s.RatingCode
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY s.RatingCode, rs.RatingRank
ORDER BY rs.RatingRank;""")

ex('R2', 'IG split by segment',
   'At 2025-12-31, split outstanding by Segment and investment grade. Return Segment, IsInvestmentGrade, and total outstanding rounded to 2 decimals. Sort by Segment, then IsInvestmentGrade descending.',
   'Chain three joins: Borrowers → Facilities → MonthlySnapshots → RatingScale.',
   '6 rows (3 segments × IG yes/no).',
   """
SELECT
    b.Segment,
    rs.IsInvestmentGrade,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
INNER JOIN dbo.RatingScale AS rs
    ON rs.RatingCode = s.RatingCode
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY b.Segment, rs.IsInvestmentGrade
ORDER BY b.Segment, rs.IsInvestmentGrade DESC;""")

ex('R2', 'Borrowers without loans',
   'Find borrowers that have no facilities at all. Return BorrowerID, BorrowerName and OnboardDate.',
   'LEFT JOIN Facilities, then keep rows where the facility key IS NULL.',
   '2 rows: both onboarded in late 2025.',
   ["""
SELECT
    b.BorrowerID,
    b.BorrowerName,
    b.OnboardDate
FROM dbo.Borrowers AS b
LEFT JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
WHERE f.FacilityID IS NULL;""",
    ('NOT EXISTS version', """
SELECT
    b.BorrowerID,
    b.BorrowerName,
    b.OnboardDate
FROM dbo.Borrowers AS b
WHERE NOT EXISTS (SELECT 1
                  FROM dbo.Facilities AS f
                  WHERE f.BorrowerID = b.BorrowerID);""")])

ex('R2', 'Facilities never reported',
   'Find facilities that have no rows in dbo.MonthlySnapshots. Return FacilityID, BorrowerID, OriginationDate and CommitmentAmount.',
   'Same anti-join pattern, Facilities LEFT JOIN MonthlySnapshots.',
   '1 row: facility 1196, originating 2026-01-15 (after the last month-end).',
   """
SELECT
    f.FacilityID,
    f.BorrowerID,
    f.OriginationDate,
    f.CommitmentAmount
FROM dbo.Facilities AS f
LEFT JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE s.FacilityID IS NULL;""",
   note='An INNER JOIN from Facilities to snapshots silently drops this 12.5M commitment. That is why commitment totals from a joined query may not tie to dbo.Facilities.')

ex('R2', 'Top 10 borrowers',
   'At 2025-12-31, list the 10 borrowers with the largest total outstanding across all their facilities. Return BorrowerName, Segment and total outstanding rounded to 2 decimals, largest first.',
   'Join three tables, group by borrower, TOP 10 with ORDER BY total DESC.',
   '10 rows; all but one are Large Corporate.',
   """
SELECT TOP 10
    b.BorrowerName,
    b.Segment,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY b.BorrowerID, b.BorrowerName, b.Segment
ORDER BY total_outstanding DESC, b.BorrowerName;""")

ex('R2', 'Fan-out trap',
   'For each Segment, return Segment, total commitment (each facility counted once, including facilities with no snapshots) and the total number of monthly snapshot rows for that segment\'s facilities. Sort by Segment.',
   'Count snapshots per facility in a CTE first, then LEFT JOIN it to Facilities and Borrowers. Joining raw snapshots makes SUM(CommitmentAmount) roughly 18× too big.',
   '3 rows; the commitment column should add up to the same total as R1.1.',
   ["""
WITH snap AS (
    SELECT
        s.FacilityID,
        COUNT(*) AS snapshot_rows
    FROM dbo.MonthlySnapshots AS s
    GROUP BY s.FacilityID
)
SELECT
    b.Segment,
    SUM(f.CommitmentAmount)        AS total_commitment,
    SUM(ISNULL(sn.snapshot_rows, 0)) AS snapshot_rows
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
LEFT JOIN snap AS sn
    ON sn.FacilityID = f.FacilityID
GROUP BY b.Segment
ORDER BY b.Segment;""",
    ('Count-side join, commitment from a subquery', """
SELECT
    b.Segment,
    (SELECT SUM(f2.CommitmentAmount)
     FROM dbo.Facilities AS f2
     INNER JOIN dbo.Borrowers AS b2
         ON b2.BorrowerID = f2.BorrowerID
     WHERE b2.Segment = b.Segment) AS total_commitment,
    COUNT(s.FacilityID)            AS snapshot_rows
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
LEFT JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
GROUP BY b.Segment
ORDER BY b.Segment;""")],
   note='Try the naive version: join Facilities to MonthlySnapshots and SUM(f.CommitmentAmount). Each commitment is added once per month-end it appears in, so the total is inflated by about 18×.')

ex('R2', 'Year-on-year downgrades',
   'Compare each facility\'s rating at 2024-12-31 with its rating at 2025-12-31. List the facilities that were downgraded. Return FacilityID, rating_2024, rating_2025 and notches_down (the increase in RatingRank). Sort by notches_down descending, then FacilityID.',
   'Join MonthlySnapshots twice (one alias per date) and RatingScale twice (one per rating).',
   '16 facilities were downgraded; the worst moved 3 notches.',
   """
SELECT
    s24.FacilityID,
    s24.RatingCode                    AS rating_2024,
    s25.RatingCode                    AS rating_2025,
    r25.RatingRank - r24.RatingRank   AS notches_down
FROM dbo.MonthlySnapshots AS s24
INNER JOIN dbo.MonthlySnapshots AS s25
    ON s25.FacilityID = s24.FacilityID
   AND s25.SnapshotDate = '2025-12-31'
INNER JOIN dbo.RatingScale AS r24
    ON r24.RatingCode = s24.RatingCode
INNER JOIN dbo.RatingScale AS r25
    ON r25.RatingCode = s25.RatingCode
WHERE s24.SnapshotDate = '2024-12-31'
  AND r25.RatingRank > r24.RatingRank
ORDER BY notches_down DESC, s24.FacilityID;""")

# ============================================================ R3 CASE and flags
ex('R3', 'Criticized vs Pass',
   "At 2025-12-31, label each facility 'Criticized' if its rating is B, CCC or D and 'Pass' otherwise. Return credit_flag, the number of facilities and total outstanding rounded to 2 decimals.",
   'GROUP BY the whole CASE expression.',
   '2 rows: 32 criticized facilities with about 367.3 million outstanding.',
   ["""
SELECT
    CASE
        WHEN s.RatingCode IN ('B', 'CCC', 'D') THEN 'Criticized'
        ELSE 'Pass'
    END                                 AS credit_flag,
    COUNT(*)                            AS facility_count,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.MonthlySnapshots AS s
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY
    CASE
        WHEN s.RatingCode IN ('B', 'CCC', 'D') THEN 'Criticized'
        ELSE 'Pass'
    END;""",
    ('Using RatingScale', """
SELECT
    CASE WHEN rs.RegulatoryClass = 'Pass' THEN 'Pass' ELSE 'Criticized' END AS credit_flag,
    COUNT(*)                            AS facility_count,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.MonthlySnapshots AS s
INNER JOIN dbo.RatingScale AS rs
    ON rs.RatingCode = s.RatingCode
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY CASE WHEN rs.RegulatoryClass = 'Pass' THEN 'Pass' ELSE 'Criticized' END;""")],
   note='Driving the flag from RatingScale.RegulatoryClass is better practice: if the scale changes, the query does not.')

ex('R3', 'Commitment size bands',
   "Band every facility by CommitmentAmount: 'Small' (under 5,000,000), 'Medium' (5,000,000 up to but not including 25,000,000), 'Large' (25,000,000 or more). Return size_band, the number of facilities and total commitment, sorted from Small to Large.",
   'CASE WHEN … < 5000000 THEN … WHEN … < 25000000 THEN … ELSE … END. Sort with ORDER BY MIN(CommitmentAmount).',
   '3 rows; Large facilities are under a third of the count but most of the commitment.',
   """
SELECT
    CASE
        WHEN f.CommitmentAmount < 5000000  THEN 'Small'
        WHEN f.CommitmentAmount < 25000000 THEN 'Medium'
        ELSE 'Large'
    END                     AS size_band,
    COUNT(*)                AS facility_count,
    SUM(f.CommitmentAmount) AS total_commitment
FROM dbo.Facilities AS f
GROUP BY
    CASE
        WHEN f.CommitmentAmount < 5000000  THEN 'Small'
        WHEN f.CommitmentAmount < 25000000 THEN 'Medium'
        ELSE 'Large'
    END
ORDER BY MIN(f.CommitmentAmount);""")

ex('R3', 'Maturity buckets',
   "For facilities on the book at 2025-12-31, bucket MaturityDate as 'Matures 2026', 'Matures 2027', 'Matures 2028' or 'Matures 2029+'. Return maturity_bucket, the number of facilities and total outstanding (2025-12-31) rounded to 2 decimals, in date order.",
   'Join Facilities to the 2025-12-31 snapshots. CASE on YEAR(f.MaturityDate). ORDER BY MIN(f.MaturityDate).',
   '4 rows covering 137 facilities.',
   """
SELECT
    CASE
        WHEN YEAR(f.MaturityDate) = 2026 THEN 'Matures 2026'
        WHEN YEAR(f.MaturityDate) = 2027 THEN 'Matures 2027'
        WHEN YEAR(f.MaturityDate) = 2028 THEN 'Matures 2028'
        ELSE 'Matures 2029+'
    END                                 AS maturity_bucket,
    COUNT(*)                            AS facility_count,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.Facilities AS f
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY
    CASE
        WHEN YEAR(f.MaturityDate) = 2026 THEN 'Matures 2026'
        WHEN YEAR(f.MaturityDate) = 2027 THEN 'Matures 2027'
        WHEN YEAR(f.MaturityDate) = 2028 THEN 'Matures 2028'
        ELSE 'Matures 2029+'
    END
ORDER BY MIN(f.MaturityDate);""")

ex('R3', '% criticized by segment',
   'At 2025-12-31, for each Segment return Segment, total outstanding, criticized outstanding (rating B, CCC or D) and criticized as a percent of total. Round all three to 2 decimals. Sort by percent criticized, highest first.',
   'SUM(CASE WHEN … THEN s.OutstandingBalance ELSE 0 END), then 100.0 * part / NULLIF(total, 0).',
   '3 rows; overall about 16.2% of the 2025-12-31 book is criticized.',
   """
SELECT
    b.Segment,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding,
    ROUND(SUM(CASE WHEN s.RatingCode IN ('B', 'CCC', 'D') THEN s.OutstandingBalance ELSE 0 END), 2)
                                        AS criticized_outstanding,
    ROUND(100.0 * SUM(CASE WHEN s.RatingCode IN ('B', 'CCC', 'D') THEN s.OutstandingBalance ELSE 0 END)
          / NULLIF(SUM(s.OutstandingBalance), 0), 2) AS pct_criticized
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY b.Segment
ORDER BY pct_criticized DESC;""")

ex('R3', 'Delinquency buckets',
   "Across all 24 month-ends, bucket DaysPastDue as 'Current' (0), '1-59 DPD', '60-89 DPD' and '90+ DPD'. Return dpd_bucket, the number of snapshot rows, and the number of distinct facilities that ever appear in that bucket. Sort from Current to 90+.",
   'COUNT(*) and COUNT(DISTINCT s.FacilityID); ORDER BY MIN(s.DaysPastDue). Buckets with no rows simply do not appear.',
   '4 rows; the 90+ bucket holds only the 4 defaulted facilities.',
   """
SELECT
    CASE
        WHEN s.DaysPastDue = 0  THEN 'Current'
        WHEN s.DaysPastDue < 60 THEN '1-59 DPD'
        WHEN s.DaysPastDue < 90 THEN '60-89 DPD'
        ELSE '90+ DPD'
    END                          AS dpd_bucket,
    COUNT(*)                     AS snapshot_rows,
    COUNT(DISTINCT s.FacilityID) AS facilities
FROM dbo.MonthlySnapshots AS s
GROUP BY
    CASE
        WHEN s.DaysPastDue = 0  THEN 'Current'
        WHEN s.DaysPastDue < 60 THEN '1-59 DPD'
        WHEN s.DaysPastDue < 90 THEN '60-89 DPD'
        ELSE '90+ DPD'
    END
ORDER BY MIN(s.DaysPastDue);""")

ex('R3', 'Watch list by class',
   'At 2025-12-31, for each RegulatoryClass return RegulatoryClass, the number of facilities, the number on the watch list, and the percent on the watch list rounded to 2 decimals. Sort from best class to worst.',
   'SUM(s.OnWatchList) counts flags; ORDER BY MIN(rs.RatingRank).',
   '4 rows; every Substandard and Doubtful facility is on the watch list.',
   """
SELECT
    rs.RegulatoryClass,
    COUNT(*)           AS facility_count,
    SUM(s.OnWatchList) AS on_watch,
    ROUND(100.0 * SUM(s.OnWatchList) / NULLIF(COUNT(*), 0), 2) AS pct_on_watch
FROM dbo.MonthlySnapshots AS s
INNER JOIN dbo.RatingScale AS rs
    ON rs.RatingCode = s.RatingCode
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY rs.RegulatoryClass
ORDER BY MIN(rs.RatingRank);""")

# ============================================================ R4 Subqueries and CTEs
ex('R4', 'Above 3× average',
   'List facilities whose CommitmentAmount is more than 3 times the average commitment of all facilities. Return FacilityID, BorrowerID, FacilityType and CommitmentAmount, largest first (tie-break by FacilityID).',
   'A scalar subquery in WHERE: (SELECT AVG(CommitmentAmount) FROM dbo.Facilities).',
   '14 facilities; the largest is a 145 million term loan.',
   """
SELECT
    f.FacilityID,
    f.BorrowerID,
    f.FacilityType,
    f.CommitmentAmount
FROM dbo.Facilities AS f
WHERE f.CommitmentAmount > 3 * (SELECT AVG(f2.CommitmentAmount)
                                FROM dbo.Facilities AS f2)
ORDER BY f.CommitmentAmount DESC, f.FacilityID;""")

ex('R4', 'Segment share of book',
   'At 2025-12-31, return Segment, total outstanding rounded to 2 decimals, and that segment\'s percent of the whole portfolio\'s 2025-12-31 outstanding (rounded to 2 decimals). Sort by share, largest first.',
   'Use a scalar subquery in SELECT for the portfolio total as the denominator.',
   '3 rows; the shares add up to 100.',
   """
SELECT
    b.Segment,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding,
    ROUND(100.0 * SUM(s.OutstandingBalance)
          / (SELECT SUM(s2.OutstandingBalance)
             FROM dbo.MonthlySnapshots AS s2
             WHERE s2.SnapshotDate = '2025-12-31'), 2) AS pct_of_portfolio
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY b.Segment
ORDER BY pct_of_portfolio DESC;""")

ex('R4', 'Defaulted borrowers',
   'Which borrowers have at least one facility in dbo.Defaults? Use nested IN subqueries (no joins). Return BorrowerID, BorrowerName and Segment, sorted by BorrowerID.',
   'Work inside out: which FacilityIDs defaulted → which BorrowerIDs own those facilities → which borrowers those are.',
   '3 borrowers (4 defaulted facilities: one borrower defaulted on two).',
   """
SELECT
    b.BorrowerID,
    b.BorrowerName,
    b.Segment
FROM dbo.Borrowers AS b
WHERE b.BorrowerID IN (SELECT f.BorrowerID
                       FROM dbo.Facilities AS f
                       WHERE f.FacilityID IN (SELECT d.FacilityID
                                              FROM dbo.Defaults AS d))
ORDER BY b.BorrowerID;""")

ex('R4', 'Watch list in 2025',
   'Using EXISTS, list borrowers that had any facility on the watch list at any 2025 month-end. Return BorrowerID and BorrowerName, sorted by BorrowerID.',
   "Inside EXISTS, look for any 2025 watch-list snapshot of a facility that belongs to the outer borrower. The link to the outer query is BorrowerID.",
   '34 borrowers.',
   ["""
SELECT
    b.BorrowerID,
    b.BorrowerName
FROM dbo.Borrowers AS b
WHERE EXISTS (SELECT 1
              FROM dbo.Facilities AS f
              INNER JOIN dbo.MonthlySnapshots AS s
                  ON s.FacilityID = f.FacilityID
              WHERE f.BorrowerID = b.BorrowerID
                AND s.OnWatchList = 1
                AND s.SnapshotDate >= '2025-01-01')
ORDER BY b.BorrowerID;""",
    ('Join + DISTINCT version', """
SELECT DISTINCT
    b.BorrowerID,
    b.BorrowerName
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE s.OnWatchList = 1
  AND YEAR(s.SnapshotDate) = 2025
ORDER BY b.BorrowerID;""")],
   note='The join version needs DISTINCT because one borrower matches many facility-months. EXISTS stops at the first match and never duplicates.')

ex('R4', 'Big for its segment',
   'Using a correlated subquery, list facilities whose CommitmentAmount is more than twice the average commitment of facilities in the same borrower Segment. Return FacilityID, Segment and CommitmentAmount, sorted by Segment then CommitmentAmount descending (tie-break FacilityID).',
   'Inside the subquery join Facilities to Borrowers again (new aliases) and filter b2.Segment = b.Segment.',
   '17 facilities; none are Large Corporate, where big facilities are the norm.',
   ["""
SELECT
    f.FacilityID,
    b.Segment,
    f.CommitmentAmount
FROM dbo.Facilities AS f
INNER JOIN dbo.Borrowers AS b
    ON b.BorrowerID = f.BorrowerID
WHERE f.CommitmentAmount > 2 * (SELECT AVG(f2.CommitmentAmount)
                                FROM dbo.Facilities AS f2
                                INNER JOIN dbo.Borrowers AS b2
                                    ON b2.BorrowerID = f2.BorrowerID
                                WHERE b2.Segment = b.Segment)
ORDER BY b.Segment, f.CommitmentAmount DESC, f.FacilityID;""",
    ('CTE version', """
WITH seg_avg AS (
    SELECT
        b.Segment,
        AVG(f.CommitmentAmount) AS avg_commitment
    FROM dbo.Facilities AS f
    INNER JOIN dbo.Borrowers AS b
        ON b.BorrowerID = f.BorrowerID
    GROUP BY b.Segment
)
SELECT
    f.FacilityID,
    b.Segment,
    f.CommitmentAmount
FROM dbo.Facilities AS f
INNER JOIN dbo.Borrowers AS b
    ON b.BorrowerID = f.BorrowerID
INNER JOIN seg_avg AS sa
    ON sa.Segment = b.Segment
WHERE f.CommitmentAmount > 2 * sa.avg_commitment
ORDER BY b.Segment, f.CommitmentAmount DESC, f.FacilityID;""")])

ex('R4', 'Exited during 2025',
   'Some facilities left the book (matured or were resolved) before the final month-end. Using a correlated subquery to find each facility\'s latest SnapshotDate, list facilities whose latest snapshot is in 2025 but before 2025-12-31. Return FacilityID, last_snapshot, OutstandingBalance and RatingCode on that last snapshot, sorted by last_snapshot then FacilityID.',
   'Keep a snapshot row only if its date equals that facility’s own latest date, found by a subquery that refers back to the outer row’s FacilityID. Then filter to 2025.',
   '24 facilities.',
   """
SELECT
    s.FacilityID,
    s.SnapshotDate AS last_snapshot,
    s.OutstandingBalance,
    s.RatingCode
FROM dbo.MonthlySnapshots AS s
WHERE s.SnapshotDate = (SELECT MAX(s2.SnapshotDate)
                        FROM dbo.MonthlySnapshots AS s2
                        WHERE s2.FacilityID = s.FacilityID)
  AND s.SnapshotDate >= '2025-01-01'
  AND s.SnapshotDate < '2025-12-31'
ORDER BY last_snapshot, s.FacilityID;""")

ex('R4', 'Borrowers over 75M',
   'Write a CTE that totals 2025-12-31 outstanding per BorrowerID, then join it to dbo.Borrowers and keep borrowers with more than 75,000,000. Return BorrowerName, Segment and total outstanding rounded to 2 decimals, largest first.',
   'CTE: Facilities JOIN MonthlySnapshots, GROUP BY f.BorrowerID. Outer query: JOIN Borrowers, WHERE total > 75000000.',
   '6 borrowers, all Large Corporate.',
   """
WITH borrower_exposure AS (
    SELECT
        f.BorrowerID,
        SUM(s.OutstandingBalance) AS total_outstanding
    FROM dbo.Facilities AS f
    INNER JOIN dbo.MonthlySnapshots AS s
        ON s.FacilityID = f.FacilityID
    WHERE s.SnapshotDate = '2025-12-31'
    GROUP BY f.BorrowerID
)
SELECT
    b.BorrowerName,
    b.Segment,
    ROUND(be.total_outstanding, 2) AS total_outstanding
FROM borrower_exposure AS be
INNER JOIN dbo.Borrowers AS b
    ON b.BorrowerID = be.BorrowerID
WHERE be.total_outstanding > 75000000
ORDER BY be.total_outstanding DESC, b.BorrowerName;""")

ex('R4', 'Recovered credits',
   'Find facilities that were criticized (RatingRank 6 or worse) at some month-end but are back to Pass (RatingRank 5 or better) at 2025-12-31. Return FacilityID, worst_rank (the highest RatingRank they ever had) and current_rating, sorted by FacilityID.',
   'CTE 1: worst RatingRank per facility (MAX). CTE 2 or join: the 2025-12-31 snapshot with its rank. Filter worst_rank >= 6 AND current rank <= 5.',
   '3 facilities, all back to BB.',
   """
WITH worst AS (
    SELECT
        s.FacilityID,
        MAX(rs.RatingRank) AS worst_rank
    FROM dbo.MonthlySnapshots AS s
    INNER JOIN dbo.RatingScale AS rs
        ON rs.RatingCode = s.RatingCode
    GROUP BY s.FacilityID
)
SELECT
    w.FacilityID,
    w.worst_rank,
    s.RatingCode AS current_rating
FROM worst AS w
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = w.FacilityID
   AND s.SnapshotDate = '2025-12-31'
INNER JOIN dbo.RatingScale AS rs
    ON rs.RatingCode = s.RatingCode
WHERE w.worst_rank >= 6
  AND rs.RatingRank <= 5
ORDER BY w.FacilityID;""")

# ============================================================ R5 Window functions
ex('R5', 'Latest row per facility',
   'Use ROW_NUMBER() to pick each facility\'s most recent snapshot (whatever its date). Then return RatingCode, the number of facilities whose latest rating is that code, and their total balance on that latest snapshot rounded to 2 decimals, best rating first.',
   'ROW_NUMBER() OVER (PARTITION BY FacilityID ORDER BY SnapshotDate DESC) in a CTE; keep rn = 1; then join RatingScale and group.',
   '195 facilities in total (every facility except the one with no snapshots).',
   """
WITH ranked AS (
    SELECT
        s.FacilityID,
        s.RatingCode,
        s.OutstandingBalance,
        ROW_NUMBER() OVER (PARTITION BY s.FacilityID
                           ORDER BY s.SnapshotDate DESC) AS rn
    FROM dbo.MonthlySnapshots AS s
)
SELECT
    r.RatingCode,
    COUNT(*)                            AS facility_count,
    ROUND(SUM(r.OutstandingBalance), 2) AS total_balance
FROM ranked AS r
INNER JOIN dbo.RatingScale AS rs
    ON rs.RatingCode = r.RatingCode
WHERE r.rn = 1
GROUP BY r.RatingCode, rs.RatingRank
ORDER BY rs.RatingRank;""")

ex('R5', 'Prior-month rating',
   'For facility 1105, show its rating history with the previous month\'s rating alongside. Return SnapshotDate, RatingCode, prior_rating and OnWatchList (watch when the watch flag switches on relative to the downgrade), oldest first.',
   'LAG(RatingCode) OVER (ORDER BY SnapshotDate) with WHERE FacilityID = 1105.',
   '24 rows; the first prior_rating is NULL. Watch OnWatchList switch on two months before the BBB → BB move in January 2025.',
   """
SELECT
    s.SnapshotDate,
    s.RatingCode,
    LAG(s.RatingCode) OVER (PARTITION BY s.FacilityID
                            ORDER BY s.SnapshotDate) AS prior_rating,
    s.OnWatchList
FROM dbo.MonthlySnapshots AS s
WHERE s.FacilityID = 1105
ORDER BY s.SnapshotDate;""")

ex('R5', 'Upgrades vs downgrades',
   'Count month-over-month rating moves at facility level. For each calendar year, return the year, the number of downgrades (RatingRank higher than the facility\'s prior month) and upgrades (lower). Sort by year.',
   'CTE with LAG(rs.RatingRank) OVER (PARTITION BY FacilityID ORDER BY SnapshotDate), then SUM(CASE …) grouped by YEAR(SnapshotDate).',
   '2 rows; downgrades outnumber upgrades in both years.',
   """
WITH moves AS (
    SELECT
        s.FacilityID,
        s.SnapshotDate,
        rs.RatingRank,
        LAG(rs.RatingRank) OVER (PARTITION BY s.FacilityID
                                 ORDER BY s.SnapshotDate) AS prior_rank
    FROM dbo.MonthlySnapshots AS s
    INNER JOIN dbo.RatingScale AS rs
        ON rs.RatingCode = s.RatingCode
)
SELECT
    YEAR(m.SnapshotDate)                                      AS snapshot_year,
    SUM(CASE WHEN m.RatingRank > m.prior_rank THEN 1 ELSE 0 END) AS downgrades,
    SUM(CASE WHEN m.RatingRank < m.prior_rank THEN 1 ELSE 0 END) AS upgrades
FROM moves AS m
GROUP BY YEAR(m.SnapshotDate)
ORDER BY snapshot_year;""")

ex('R5', 'Fallen angels',
   'Find every fallen-angel event: a facility-month where the prior month was investment grade and this month is not. Return FacilityID, BorrowerName, SnapshotDate, prior_rating and RatingCode. Sort by SnapshotDate, then FacilityID.',
   'LAG both RatingCode and IsInvestmentGrade in a CTE; filter prior_ig = 1 AND IsInvestmentGrade = 0 outside the CTE.',
   '19 events (19 facilities at 13 borrowers).',
   """
WITH hist AS (
    SELECT
        s.FacilityID,
        s.SnapshotDate,
        s.RatingCode,
        rs.IsInvestmentGrade,
        LAG(s.RatingCode) OVER (PARTITION BY s.FacilityID
                                ORDER BY s.SnapshotDate) AS prior_rating,
        LAG(rs.IsInvestmentGrade) OVER (PARTITION BY s.FacilityID
                                        ORDER BY s.SnapshotDate) AS prior_ig
    FROM dbo.MonthlySnapshots AS s
    INNER JOIN dbo.RatingScale AS rs
        ON rs.RatingCode = s.RatingCode
)
SELECT
    h.FacilityID,
    b.BorrowerName,
    h.SnapshotDate,
    h.prior_rating,
    h.RatingCode
FROM hist AS h
INNER JOIN dbo.Facilities AS f
    ON f.FacilityID = h.FacilityID
INNER JOIN dbo.Borrowers AS b
    ON b.BorrowerID = f.BorrowerID
WHERE h.prior_ig = 1
  AND h.IsInvestmentGrade = 0
ORDER BY h.SnapshotDate, h.FacilityID;""",
   note='You cannot write WHERE LAG(...) = 1 directly: WHERE runs before window functions. That is why the LAG lives in a CTE.')

ex('R5', 'Top 3 per segment',
   'At 2025-12-31, rank borrowers by total outstanding within their Segment and keep the top 3 per segment. Return Segment, BorrowerName, total outstanding rounded to 2 decimals and exposure_rank (1 = largest). Sort by Segment, then rank.',
   'CTE: borrower totals. Then RANK() OVER (PARTITION BY Segment ORDER BY total DESC) in a second step, filter rank <= 3.',
   '9 rows, 3 per segment.',
   """
WITH borrower_total AS (
    SELECT
        b.Segment,
        b.BorrowerName,
        SUM(s.OutstandingBalance) AS total_outstanding
    FROM dbo.Borrowers AS b
    INNER JOIN dbo.Facilities AS f
        ON f.BorrowerID = b.BorrowerID
    INNER JOIN dbo.MonthlySnapshots AS s
        ON s.FacilityID = f.FacilityID
    WHERE s.SnapshotDate = '2025-12-31'
    GROUP BY b.Segment, b.BorrowerID, b.BorrowerName
),
ranked AS (
    SELECT
        bt.Segment,
        bt.BorrowerName,
        bt.total_outstanding,
        RANK() OVER (PARTITION BY bt.Segment
                     ORDER BY bt.total_outstanding DESC) AS exposure_rank
    FROM borrower_total AS bt
)
SELECT
    r.Segment,
    r.BorrowerName,
    ROUND(r.total_outstanding, 2) AS total_outstanding,
    r.exposure_rank
FROM ranked AS r
WHERE r.exposure_rank <= 3
ORDER BY r.Segment, r.exposure_rank;""")

ex('R5', 'Running commitments',
   'By origination year, return the year, the number of facilities originated, their total commitment, and a running total of commitment from the earliest year onward. Sort by year.',
   'Group by YEAR(OriginationDate), then SUM(SUM(CommitmentAmount)) OVER (ORDER BY year), or do the grouping in a CTE first.',
   '9 rows (2018 to 2026); the last running total equals total commitment from R1.1.',
   ["""
WITH by_year AS (
    SELECT
        YEAR(f.OriginationDate) AS orig_year,
        COUNT(*)                AS facility_count,
        SUM(f.CommitmentAmount) AS total_commitment
    FROM dbo.Facilities AS f
    GROUP BY YEAR(f.OriginationDate)
)
SELECT
    y.orig_year,
    y.facility_count,
    y.total_commitment,
    SUM(y.total_commitment) OVER (ORDER BY y.orig_year
                                  ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_commitment
FROM by_year AS y
ORDER BY y.orig_year;""",
    ('Window over an aggregate', """
SELECT
    YEAR(f.OriginationDate) AS orig_year,
    COUNT(*)                AS facility_count,
    SUM(f.CommitmentAmount) AS total_commitment,
    SUM(SUM(f.CommitmentAmount)) OVER (ORDER BY YEAR(f.OriginationDate)) AS running_commitment
FROM dbo.Facilities AS f
GROUP BY YEAR(f.OriginationDate)
ORDER BY orig_year;""")],
   note='Tableau analogy: a Running Total quick table calc along Year. Spelling out ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW avoids surprises when the ORDER BY has ties.')

ex('R5', 'Industry share',
   'At 2025-12-31, return Industry, total outstanding rounded to 2 decimals, and the industry\'s percent of all 2025-12-31 outstanding rounded to 2 decimals, using a window function (no subquery). Sort by share, largest first.',
   '100.0 * SUM(x) / SUM(SUM(x)) OVER () — the empty OVER () means "all rows of the result".',
   '10 industries; Real Estate is the largest.',
   """
SELECT
    b.Industry,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding,
    ROUND(100.0 * SUM(s.OutstandingBalance)
          / SUM(SUM(s.OutstandingBalance)) OVER (), 2) AS pct_of_total
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE s.SnapshotDate = '2025-12-31'
GROUP BY b.Industry
ORDER BY pct_of_total DESC;""",
   note='Tableau analogy: Percent of Total table calc, or SUM([x]) / {FIXED : SUM([x])}.')

ex('R5', 'Biggest revolver draws',
   'For Revolver facilities, find the 10 largest month-over-month increases in OutstandingBalance during 2025 (the prior month may be December 2024). Return FacilityID, SnapshotDate, prior_balance, OutstandingBalance and increase, all money rounded to 2 decimals. Sort by increase descending, then FacilityID.',
   'LAG(OutstandingBalance) per facility in a CTE over all months; filter to 2025 and Revolver outside; TOP 10.',
   '10 rows; the largest single draw is about 11.35 million (facility 1039, March 2025).',
   """
WITH bal AS (
    SELECT
        s.FacilityID,
        s.SnapshotDate,
        s.OutstandingBalance,
        LAG(s.OutstandingBalance) OVER (PARTITION BY s.FacilityID
                                        ORDER BY s.SnapshotDate) AS prior_balance
    FROM dbo.MonthlySnapshots AS s
)
SELECT TOP 10
    b.FacilityID,
    b.SnapshotDate,
    ROUND(b.prior_balance, 2)                        AS prior_balance,
    ROUND(b.OutstandingBalance, 2)                   AS OutstandingBalance,
    ROUND(b.OutstandingBalance - b.prior_balance, 2) AS increase
FROM bal AS b
INNER JOIN dbo.Facilities AS f
    ON f.FacilityID = b.FacilityID
WHERE f.FacilityType = 'Revolver'
  AND b.SnapshotDate >= '2025-01-01'
ORDER BY increase DESC, b.FacilityID;""",
   note='Filtering to 2025 inside the CTE would make January 2025 lose its prior month: filter after the LAG.')

# ============================================================ R6 Dates and time series
ex('R6', 'Month-end trend',
   'Return one row per month-end: SnapshotDate, the number of facilities reported, and total outstanding rounded to 2 decimals, oldest first.',
   'GROUP BY SnapshotDate.',
   '24 rows; the book shrinks from about 2.83 billion to 2.26 billion.',
   """
SELECT
    s.SnapshotDate,
    COUNT(*)                            AS facility_count,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding
FROM dbo.MonthlySnapshots AS s
GROUP BY s.SnapshotDate
ORDER BY s.SnapshotDate;""")

ex('R6', 'Month-over-month change',
   'For each month-end return SnapshotDate, total outstanding, prior month total, change, and percent change. Round money and percent to 2 decimals. Oldest first.',
   'Total per month in a CTE, then LAG(total) OVER (ORDER BY SnapshotDate).',
   '24 rows; the first row has NULL prior, change and percent.',
   """
WITH monthly AS (
    SELECT
        s.SnapshotDate,
        SUM(s.OutstandingBalance) AS total_outstanding
    FROM dbo.MonthlySnapshots AS s
    GROUP BY s.SnapshotDate
),
with_prior AS (
    SELECT
        m.SnapshotDate,
        m.total_outstanding,
        LAG(m.total_outstanding) OVER (ORDER BY m.SnapshotDate) AS prior_total
    FROM monthly AS m
)
SELECT
    w.SnapshotDate,
    ROUND(w.total_outstanding, 2)                 AS total_outstanding,
    ROUND(w.prior_total, 2)                       AS prior_total,
    ROUND(w.total_outstanding - w.prior_total, 2) AS mom_change,
    ROUND(100.0 * (w.total_outstanding - w.prior_total) / NULLIF(w.prior_total, 0), 2) AS mom_pct
FROM with_prior AS w
ORDER BY w.SnapshotDate;""")

ex('R6', 'Maturing in 180 days',
   'For facilities on the book at 2025-12-31, list those maturing 180 days or fewer after that date. Return FacilityID, BorrowerName, MaturityDate, days_to_maturity and OutstandingBalance, soonest first (tie-break FacilityID).',
   "Start from the 2025-12-31 snapshots, join to Facilities for the maturity date, and use DATEDIFF in days.",
   '18 facilities; the soonest matures 2026-01-03 (3 days out).',
   """
SELECT
    f.FacilityID,
    b.BorrowerName,
    f.MaturityDate,
    DATEDIFF(day, s.SnapshotDate, f.MaturityDate) AS days_to_maturity,
    s.OutstandingBalance
FROM dbo.MonthlySnapshots AS s
INNER JOIN dbo.Facilities AS f
    ON f.FacilityID = s.FacilityID
INNER JOIN dbo.Borrowers AS b
    ON b.BorrowerID = f.BorrowerID
WHERE s.SnapshotDate = '2025-12-31'
  AND DATEDIFF(day, s.SnapshotDate, f.MaturityDate) <= 180
ORDER BY days_to_maturity, f.FacilityID;""")

ex('R6', 'Originations by quarter',
   'For facilities originated in 2024 or 2025, return orig_year, orig_quarter (1–4), the number of facilities and total commitment. Sort by year, then quarter.',
   'Quarter = (MONTH(d) + 2) / 3; integer division truncates, as in SQL Server. Group by both expressions.',
   '8 rows; 2025 Q3 has the most new commitment (227.5 million).',
   """
SELECT
    YEAR(f.OriginationDate)              AS orig_year,
    (MONTH(f.OriginationDate) + 2) / 3       AS orig_quarter,
    COUNT(*)                             AS facility_count,
    SUM(f.CommitmentAmount)              AS total_commitment
FROM dbo.Facilities AS f
WHERE f.OriginationDate >= '2024-01-01'
  AND f.OriginationDate < '2026-01-01'
GROUP BY YEAR(f.OriginationDate), (MONTH(f.OriginationDate) + 2) / 3
ORDER BY orig_year, orig_quarter;""",
   note='MONTH() returns a whole number, so (MONTH(d) + 2) / 3 truncates to the quarter, just like in SQL Server. SQL Server also has DATEPART(quarter, d), which this practice engine does not support.')

ex('R6', 'First snapshot = EOMONTH',
   'For facilities originated in 2025, return FacilityID, OriginationDate, EOMONTH(OriginationDate) as orig_month_end, and the facility\'s first SnapshotDate. Sort by FacilityID.',
   'MIN(s.SnapshotDate) grouped by facility; EOMONTH on the origination date.',
   '22 facilities; orig_month_end equals first_snapshot on every row.',
   """
SELECT
    f.FacilityID,
    f.OriginationDate,
    EOMONTH(f.OriginationDate) AS orig_month_end,
    MIN(s.SnapshotDate)        AS first_snapshot
FROM dbo.Facilities AS f
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE YEAR(f.OriginationDate) = 2025
GROUP BY f.FacilityID, f.OriginationDate
ORDER BY f.FacilityID;""",
   note='This is a reconciliation check: the first month-end a loan is reported should be the month-end of its booking date. The facility originating 2026-01-15 has no snapshots and is not in 2025, so it does not appear.')

ex('R6', 'Default timing',
   'For each default, return FacilityID, DefaultDate, the month-end of the default (EOMONTH), months_on_book (DATEDIFF in months from OriginationDate to DefaultDate), and loss_pct = 100 × (ExposureAtDefault − RecoveryAmount) / ExposureAtDefault rounded to 2 decimals. Sort by DefaultDate.',
   'Join Defaults to Facilities for OriginationDate.',
   '4 rows; the first default is 2024-10-23.',
   """
SELECT
    d.FacilityID,
    d.DefaultDate,
    EOMONTH(d.DefaultDate)                           AS default_month_end,
    DATEDIFF(month, f.OriginationDate, d.DefaultDate) AS months_on_book,
    ROUND(100.0 * (d.ExposureAtDefault - d.RecoveryAmount)
          / NULLIF(d.ExposureAtDefault, 0), 2)      AS loss_pct
FROM dbo.Defaults AS d
INNER JOIN dbo.Facilities AS f
    ON f.FacilityID = d.FacilityID
ORDER BY d.DefaultDate;""")

ex('R6', 'Dec 2024 vs Dec 2025',
   'For each Segment return Segment, outstanding at 2024-12-31, outstanding at 2025-12-31, and the change, all rounded to 2 decimals. Sort by Segment.',
   "Filter both dates with IN, then SUM(CASE WHEN s.SnapshotDate = '2024-12-31' THEN … ELSE 0 END).",
   '3 rows; every segment shrank.',
   """
SELECT
    b.Segment,
    ROUND(SUM(CASE WHEN s.SnapshotDate = '2024-12-31' THEN s.OutstandingBalance ELSE 0 END), 2) AS outstanding_2024,
    ROUND(SUM(CASE WHEN s.SnapshotDate = '2025-12-31' THEN s.OutstandingBalance ELSE 0 END), 2) AS outstanding_2025,
    ROUND(SUM(CASE WHEN s.SnapshotDate = '2025-12-31' THEN s.OutstandingBalance ELSE 0 END)
        - SUM(CASE WHEN s.SnapshotDate = '2024-12-31' THEN s.OutstandingBalance ELSE 0 END), 2) AS change
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
INNER JOIN dbo.MonthlySnapshots AS s
    ON s.FacilityID = f.FacilityID
WHERE s.SnapshotDate IN ('2024-12-31', '2025-12-31')
GROUP BY b.Segment
ORDER BY b.Segment;""")

ex('R6', 'Same month last year',
   'For each 2025 month-end return SnapshotDate, total outstanding, total outstanding at the same month-end one year earlier, and the year-over-year change, all rounded to 2 decimals. Oldest first.',
   'Monthly totals in a CTE, then join the CTE to itself ON prior.SnapshotDate = EOMONTH(DATEADD(month, -12, cur.SnapshotDate)).',
   '12 rows. February must match 2024-02-29: without EOMONTH, DATEADD lands on 2024-02-28 and February drops out.',
   ["""
WITH monthly AS (
    SELECT
        s.SnapshotDate,
        SUM(s.OutstandingBalance) AS total_outstanding
    FROM dbo.MonthlySnapshots AS s
    GROUP BY s.SnapshotDate
)
SELECT
    cur.SnapshotDate,
    ROUND(cur.total_outstanding, 2)                       AS total_outstanding,
    ROUND(py.total_outstanding, 2)                        AS prior_year_outstanding,
    ROUND(cur.total_outstanding - py.total_outstanding, 2) AS yoy_change
FROM monthly AS cur
INNER JOIN monthly AS py
    ON py.SnapshotDate = EOMONTH(DATEADD(month, -12, cur.SnapshotDate))
WHERE YEAR(cur.SnapshotDate) = 2025
ORDER BY cur.SnapshotDate;""",
    ('LAG 12 version', """
WITH monthly AS (
    SELECT
        s.SnapshotDate,
        SUM(s.OutstandingBalance) AS total_outstanding
    FROM dbo.MonthlySnapshots AS s
    GROUP BY s.SnapshotDate
),
lagged AS (
    SELECT
        m.SnapshotDate,
        m.total_outstanding,
        LAG(m.total_outstanding, 12) OVER (ORDER BY m.SnapshotDate) AS prior_year_outstanding
    FROM monthly AS m
)
SELECT
    l.SnapshotDate,
    ROUND(l.total_outstanding, 2)                            AS total_outstanding,
    ROUND(l.prior_year_outstanding, 2)                       AS prior_year_outstanding,
    ROUND(l.total_outstanding - l.prior_year_outstanding, 2) AS yoy_change
FROM lagged AS l
WHERE YEAR(l.SnapshotDate) = 2025
ORDER BY l.SnapshotDate;""")],
   note='LAG(x, 12) works only because there is exactly one row per month with no gaps; the EOMONTH/DATEADD join is safer when months can be missing.')

# ============================================================ R7 Challenges
ex('R7', 'Migration matrix',
   'Build a rating migration matrix from 2024-12-31 to 2025-12-31 for facilities reported on both dates, in long form. Return rating_2024, rating_2025 and facility_count. Sort by the 2024 rank, then the 2025 rank.',
   'Self-join snapshots on FacilityID (one alias per date), join RatingScale twice, group by both codes and both ranks.',
   '18 rows covering 115 facilities; 85 of them kept the same rating (the diagonal).',
   """
SELECT
    s24.RatingCode AS rating_2024,
    s25.RatingCode AS rating_2025,
    COUNT(*)       AS facility_count
FROM dbo.MonthlySnapshots AS s24
INNER JOIN dbo.MonthlySnapshots AS s25
    ON s25.FacilityID = s24.FacilityID
   AND s25.SnapshotDate = '2025-12-31'
INNER JOIN dbo.RatingScale AS r24
    ON r24.RatingCode = s24.RatingCode
INNER JOIN dbo.RatingScale AS r25
    ON r25.RatingCode = s25.RatingCode
WHERE s24.SnapshotDate = '2024-12-31'
GROUP BY s24.RatingCode, r24.RatingRank, s25.RatingCode, r25.RatingRank
ORDER BY r24.RatingRank, r25.RatingRank;""",
   note='In Tableau you would put rating_2024 on Rows and rating_2025 on Columns. SQL Server can pivot with SUM(CASE …) per column; the long form is what you would feed Tableau.')

ex('R7', 'Criticized trend 2025',
   'For each 2025 month-end return SnapshotDate, total outstanding, criticized outstanding (Special Mention or worse), classified outstanding (Substandard or worse) and percent criticized. Round all to 2 decimals. Oldest first.',
   'Join RatingScale and use SUM(CASE WHEN rs.RegulatoryClass IN (...) …) for each bucket.',
   '12 rows; percent criticized climbs from about 12.1% in January to about 17.5% in June.',
   """
SELECT
    s.SnapshotDate,
    ROUND(SUM(s.OutstandingBalance), 2) AS total_outstanding,
    ROUND(SUM(CASE WHEN rs.RegulatoryClass <> 'Pass' THEN s.OutstandingBalance ELSE 0 END), 2) AS criticized_outstanding,
    ROUND(SUM(CASE WHEN rs.RegulatoryClass IN ('Substandard', 'Doubtful') THEN s.OutstandingBalance ELSE 0 END), 2) AS classified_outstanding,
    ROUND(100.0 * SUM(CASE WHEN rs.RegulatoryClass <> 'Pass' THEN s.OutstandingBalance ELSE 0 END)
          / NULLIF(SUM(s.OutstandingBalance), 0), 2) AS pct_criticized
FROM dbo.MonthlySnapshots AS s
INNER JOIN dbo.RatingScale AS rs
    ON rs.RatingCode = s.RatingCode
WHERE s.SnapshotDate >= '2025-01-01'
GROUP BY s.SnapshotDate
ORDER BY s.SnapshotDate;""")

ex('R7', 'Watch list backtest',
   'Does the watch list predict downgrades? For every snapshot row that has a snapshot three months later for the same facility (use LEAD(…, 3)), excluding rows already rated D, compare RatingRank now with RatingRank three snapshots later. Return OnWatchList, the number of facility-months, the number whose RatingRank three snapshots later is higher (worse) than now, and percent downgraded rounded to 2 decimals. Sort by OnWatchList.',
   'CTE with LEAD(rs.RatingRank, 3) OVER (PARTITION BY FacilityID ORDER BY SnapshotDate); outside, WHERE future_rank IS NOT NULL AND RatingCode <> \'D\'; then conditional aggregation by OnWatchList.',
   '2 rows; flagged facility-months are downgraded far more often (about 28.6% vs 2.4%).',
   """
WITH fwd AS (
    SELECT
        s.FacilityID,
        s.SnapshotDate,
        s.OnWatchList,
        s.RatingCode,
        rs.RatingRank,
        LEAD(rs.RatingRank, 3) OVER (PARTITION BY s.FacilityID
                                     ORDER BY s.SnapshotDate) AS future_rank
    FROM dbo.MonthlySnapshots AS s
    INNER JOIN dbo.RatingScale AS rs
        ON rs.RatingCode = s.RatingCode
)
SELECT
    w.OnWatchList,
    COUNT(*) AS facility_months,
    SUM(CASE WHEN w.future_rank > w.RatingRank THEN 1 ELSE 0 END) AS downgraded_3m,
    ROUND(100.0 * SUM(CASE WHEN w.future_rank > w.RatingRank THEN 1 ELSE 0 END)
          / NULLIF(COUNT(*), 0), 2) AS pct_downgraded
FROM fwd AS w
WHERE w.future_rank IS NOT NULL
  AND w.RatingCode <> 'D'
GROUP BY w.OnWatchList
ORDER BY w.OnWatchList;""",
   note='This is the same logic as an early-warning backtest: hit rate of the flag versus the base rate. Rows near the end of the window (or near maturity) have no snapshot three months ahead and are excluded.')

ex('R7', 'Default post-mortem',
   'For each defaulted facility return BorrowerName, FacilityID, DefaultDate, ExposureAtDefault, RecoveryAmount, the first month-end the facility was on the watch list (first_watch), and months_of_warning = months from first_watch to the default month-end. Sort by DefaultDate.',
   'Correlated subquery (or CTE) for MIN(SnapshotDate) WHERE OnWatchList = 1; DATEDIFF(month, first_watch, EOMONTH(DefaultDate)).',
   '4 rows; every default was on the watch list 6 to 8 months before the default month-end.',
   """
WITH first_watch AS (
    SELECT
        s.FacilityID,
        MIN(s.SnapshotDate) AS first_watch
    FROM dbo.MonthlySnapshots AS s
    WHERE s.OnWatchList = 1
    GROUP BY s.FacilityID
)
SELECT
    b.BorrowerName,
    d.FacilityID,
    d.DefaultDate,
    d.ExposureAtDefault,
    d.RecoveryAmount,
    fw.first_watch,
    DATEDIFF(month, fw.first_watch, EOMONTH(d.DefaultDate)) AS months_of_warning
FROM dbo.Defaults AS d
INNER JOIN dbo.Facilities AS f
    ON f.FacilityID = d.FacilityID
INNER JOIN dbo.Borrowers AS b
    ON b.BorrowerID = f.BorrowerID
LEFT JOIN first_watch AS fw
    ON fw.FacilityID = d.FacilityID
ORDER BY d.DefaultDate, d.FacilityID;""")

ex('R7', 'Fallen-angel borrowers',
   'Which borrowers were investment grade at 2024-12-31 and below investment grade at 2025-12-31? Return BorrowerName, Segment, rating_2024, rating_2025 and total 2025-12-31 outstanding rounded to 2 decimals. Sort by outstanding, largest first.',
   'Self-join snapshots (2024 and 2025 aliases) through Facilities, join RatingScale twice, filter IG = 1 then IG = 0, group by borrower and the two ratings.',
   '8 borrowers; two fell all the way to CCC.',
   """
SELECT
    b.BorrowerName,
    b.Segment,
    s24.RatingCode                        AS rating_2024,
    s25.RatingCode                        AS rating_2025,
    ROUND(SUM(s25.OutstandingBalance), 2) AS outstanding_2025
FROM dbo.Borrowers AS b
INNER JOIN dbo.Facilities AS f
    ON f.BorrowerID = b.BorrowerID
INNER JOIN dbo.MonthlySnapshots AS s24
    ON s24.FacilityID = f.FacilityID
   AND s24.SnapshotDate = '2024-12-31'
INNER JOIN dbo.MonthlySnapshots AS s25
    ON s25.FacilityID = f.FacilityID
   AND s25.SnapshotDate = '2025-12-31'
INNER JOIN dbo.RatingScale AS r24
    ON r24.RatingCode = s24.RatingCode
INNER JOIN dbo.RatingScale AS r25
    ON r25.RatingCode = s25.RatingCode
WHERE r24.IsInvestmentGrade = 1
  AND r25.IsInvestmentGrade = 0
GROUP BY b.BorrowerID, b.BorrowerName, b.Segment, s24.RatingCode, s25.RatingCode
ORDER BY outstanding_2025 DESC, b.BorrowerName;""",
   note='Year-end to year-end comparisons miss facilities that fell and recovered within the year, or that exited before year-end. R5.4 (month by month) catches every event.')

# ------------------------------------------------------------ skill tags + difficulty
VOCAB = ["select", "filter", "aggregate", "group-by", "having", "join", "anti-join", "fan-out", "case",
         "conditional-agg", "safe-divide", "subquery", "correlated", "exists", "cte", "window", "lag-lead",
         "rank", "running-total", "dates", "month-end", "nulls", "data-quality"]
META = {
    'R1.1': (['aggregate'], 1),
    'R1.2': (['group-by', 'aggregate'], 1),
    'R1.3': (['group-by', 'nulls', 'data-quality'], 1),
    'R1.4': (['group-by', 'filter', 'month-end'], 2),
    'R1.5': (['having', 'group-by'], 2),
    'R1.6': (['having', 'filter', 'group-by'], 2),
    'R1.7': (['group-by', 'aggregate'], 1),
    'R2.1': (['join', 'group-by', 'aggregate'], 2),
    'R2.2': (['join', 'group-by', 'month-end'], 2),
    'R2.3': (['join', 'group-by', 'month-end'], 3),
    'R2.4': (['anti-join', 'nulls', 'data-quality'], 2),
    'R2.5': (['anti-join', 'data-quality'], 2),
    'R2.6': (['join', 'group-by', 'filter'], 3),
    'R2.7': (['fan-out', 'cte', 'join', 'data-quality'], 4),
    'R2.8': (['join', 'month-end', 'filter'], 3),
    'R3.1': (['case', 'group-by', 'month-end'], 2),
    'R3.2': (['case', 'group-by'], 2),
    'R3.3': (['case', 'join', 'dates'], 3),
    'R3.4': (['conditional-agg', 'safe-divide', 'join'], 3),
    'R3.5': (['case', 'group-by', 'aggregate'], 2),
    'R3.6': (['conditional-agg', 'safe-divide', 'join'], 3),
    'R4.1': (['subquery', 'filter'], 2),
    'R4.2': (['subquery', 'join', 'safe-divide'], 3),
    'R4.3': (['subquery', 'filter'], 2),
    'R4.4': (['exists', 'correlated', 'join'], 3),
    'R4.5': (['correlated', 'subquery', 'join'], 3),
    'R4.6': (['correlated', 'subquery', 'month-end'], 3),
    'R4.7': (['cte', 'join', 'filter'], 3),
    'R4.8': (['cte', 'join', 'aggregate'], 4),
    'R5.1': (['window', 'rank', 'cte'], 3),
    'R5.2': (['lag-lead', 'window'], 2),
    'R5.3': (['lag-lead', 'cte', 'conditional-agg'], 4),
    'R5.4': (['lag-lead', 'cte', 'join'], 4),
    'R5.5': (['rank', 'window', 'cte'], 4),
    'R5.6': (['running-total', 'window', 'cte'], 3),
    'R5.7': (['window', 'safe-divide', 'join'], 3),
    'R5.8': (['lag-lead', 'cte', 'filter'], 4),
    'R6.1': (['month-end', 'group-by'], 1),
    'R6.2': (['month-end', 'lag-lead', 'cte', 'safe-divide'], 3),
    'R6.3': (['dates', 'join', 'filter'], 2),
    'R6.4': (['dates', 'group-by'], 2),
    'R6.5': (['month-end', 'dates', 'data-quality'], 3),
    'R6.6': (['dates', 'month-end', 'safe-divide'], 2),
    'R6.7': (['conditional-agg', 'month-end', 'join'], 3),
    'R6.8': (['month-end', 'dates', 'cte', 'lag-lead'], 4),
    'R7.1': (['join', 'group-by', 'month-end'], 4),
    'R7.2': (['conditional-agg', 'safe-divide', 'month-end'], 4),
    'R7.3': (['lag-lead', 'cte', 'conditional-agg', 'safe-divide'], 5),
    'R7.4': (['cte', 'dates', 'month-end', 'join'], 5),
    'R7.5': (['join', 'month-end', 'group-by'], 5),
}
for e in EX:
    c, d = META[e['id']]
    assert 1 <= len(c) <= 4 and all(t in VOCAB for t in c) and 1 <= d <= 5, e['id']
    e['concepts'], e['difficulty'] = c, d
assert set(META) == {e['id'] for e in EX}, set(META) ^ {e['id'] for e in EX}

# ------------------------------------------------------------ write
out = {
    'courses': NW['courses'],
    'default_done': NW['default_done'],
    'default_current': NW['default_current'],
    'modules': MODULES,
    'lessons': [{'id': i, 'module': m, 'title': t, 'notes': n} for i, m, t, n in LESSONS],
    'exercises': EX,
}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False))
print('wrote', OUT, OUT.stat().st_size, 'bytes,', len(EX), 'exercises')
