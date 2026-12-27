# Where the practice engine still differs from SQL Server

The engine is SQLite underneath, taught to act like SQL Server. These are the differences we know about and chose not to fix. Everything else the benchmark checks (`bench/sqlserver/REPORT.md`) now matches real SQL Server 2022.

## Accents and letters
- **UPPER / LOWER on accented letters.** SQL Server turns `à` into `À`; the engine leaves accented letters alone. Plain English letters are fine.
- **Case-insensitive matching is for plain English letters.** `'é' = 'É'` is true in SQL Server, false here.
- **Sort order for punctuation and accents.** SQL Server's default sort mostly skips apostrophes and hyphens when ordering ("B's Beverages" lands after "Berglunds"). The engine sorts the characters as they are. Only matters when a name has punctuation or accents near the start.

## Text types
- **ISNULL cuts to the first argument's length in SQL Server.** `ISNULL(CAST(NULL AS VARCHAR(3)), 'abcdef')` gives `abc` there and `abcdef` here. COALESCE (which keeps the whole text in both) is the safer habit.
- **No fixed-length types.** Text has no declared length, so trailing-space padding of CHAR columns and "string or binary data would be truncated" errors do not happen.

## Spaces at the end of text
`=`, `<>`, `<`, `>`, `IN`, `BETWEEN`, simple `CASE`, `NULLIF`, `JOIN ON`, `GROUP BY`, `DISTINCT`, `UNION` / `EXCEPT` / `INTERSECT`, `COUNT(DISTINCT)` and `PARTITION BY` ignore them, as SQL Server does; spaces at the start count; `LEN` ignores them and `DATALENGTH` does not.
- **What a grouped or de-duplicated row shows.** Where `'Tea'` and `'Tea '` fall into one row, SQL Server and the engine may pick different ones of the two. The value shown is always one as stored, end spaces and all.
- **LIKE** treats an end space as part of the text, which is what SQL Server does for NVARCHAR (all the text columns here). For two plain VARCHAR values SQL Server ignores end spaces in the value: `'Tea ' LIKE 'Tea'` is true there, false here.
- A space that only appears in text the engine can't trace (a date turned into text, a number formatted with `STR`) still counts.

## Text read as a date
- Text such as `'19970101'`, `'1/1/1997'` or `'Jan 1, 1997'` is read as a date when it sits directly beside a date (a comparison, `BETWEEN`, `IN`, `CASE`, a date function). Times written with AM/PM are not read: the engine says so.
- It is **not** read, and compares as plain text, when the date and the text only meet later: two columns (`OrderDate >= start_date` where `start_date` is `'19970101'` from a CTE), text built by joining or by a function, a `UNION`, or `LIKE` on a date.
- Text that can't be read as a date is refused only beside a real date column. Beside a date that was worked out (`CAST`, `MIN`, a function) it is left as it is.

## One value from a subquery
The engine raises SQL Server's "more than 1 value" error for a subquery in the select list, a comparison, arithmetic, a function or `CASE`. These are still not checked and take the first row:
- the items of an `IN ( (SELECT ...), ... )` list, and a subquery after `TOP`,
- a subquery whose select list is not a single plain value.

## FORMAT
- **FORMAT** (`'yyyy-MM'`, `'N2'`, `'P0'`) is not supported. The engine stops with a clear message instead of guessing: use `CONVERT(varchar(7), OrderDate, 120)`, `YEAR()` / `MONTH()`, or `ROUND`.

## Real SQL Server that the engine can't run yet
Each stops with "SQL Lab doesn't support X yet", says it is real SQL Server, and suggests something that runs where there is one.
- ROLLUP, CUBE, GROUPING SETS, GROUPING()
- PIVOT, UNPIVOT, CROSS APPLY, OUTER APPLY
- PERCENTILE_CONT, PERCENTILE_DISC
- ALL / ANY / SOME with a subquery
- DECLARE, SET, @variables, @@ values, IF, WHILE, PRINT, EXEC, BEGIN ... END
- #temp tables, names starting with #, SELECT INTO
- STRING_SPLIT, OPENJSON, GENERATE_SERIES, FOR JSON, FOR XML, JSON functions
- Table and query hints, TABLESAMPLE, AT TIME ZONE, IGNORE / RESPECT NULLS, system views
- Less common functions (the list is `NO_FUNCTION` in `site/engine.js`)

Anything that changes data (including MERGE) is refused because the app only reads.

## ORDER BY with SELECT DISTINCT
Refused as in SQL Server only when a column in ORDER BY is surely not in the select list. With `SELECT *` or `x.*`, or with no column to check, the query runs.

## Recursive WITH
Stops at 100 levels with SQL Server's message. `OPTION (MAXRECURSION n)` is not supported.
- A recursion that branches is also stopped after 50,000 rows in one read; SQL Server would keep going. All reads of a CTE in one query (a subquery on every row reads it each time) are stopped together after 500,000 rows.
- If the CTE's column names can't be worked out, only the row limit applies (the result is cut at 50,000 rows).
- A CTE named like the table it reads (`WITH Orders AS (SELECT * FROM dbo.Orders)`) is refused here.

## UNION, EXCEPT, INTERSECT
- The column types on the two sides are not checked: text stacked on numbers runs here, while SQL Server tries to convert and can stop.

## Smaller things
- `DATETRUNC(week, ...)` counts weeks from Sunday (DATEFIRST 7), and a midnight result shows as a plain date.
- `DATALENGTH` of text that is not a quoted value is counted as NVARCHAR (two bytes a letter).
- Dates are stored as text. `GETDATE()` gives today's date without a time.
- The date style numbers supported in CONVERT: 0/100, 1-5, 10-12, 23, 101-112, 120, 121, 126.
- `TOP n PERCENT` and `WITH TIES` count rows before DISTINCT.
- Division noise: MONEY and decimal results are computed as ordinary numbers, so the last digits can differ (the app marks answers within a cent).
- Unaliased expression columns show as "(No column name)" for the things the engine rewrote, and with their SQLite text otherwise.
- The "SELECT alias / ungrouped column / BIT / comparison as a value" checks only fire when they are sure. A rare odd query SQL Server rejects can still slip through; the reverse (a valid SQL Server query rejected) is what the tests guard against.
- `SELECT DISTINCT` of a calculated text column with an `ORDER BY` on another calculation of the same column (`ORDER BY LEN(LEFT(City, 4))`): SQL Server refuses it; the engine runs it. Plain columns that are not shown are refused as in SQL Server.
