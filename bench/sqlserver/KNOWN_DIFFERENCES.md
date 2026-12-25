# Where the practice engine still differs from SQL Server

The engine is SQLite underneath, taught to act like SQL Server. These are the differences we know about and chose not to fix. Everything else the benchmark checks (`bench/sqlserver/REPORT.md`) now matches real SQL Server 2022.

## Accents and letters
- **UPPER / LOWER on accented letters.** SQL Server turns `à` into `À`; the engine leaves accented letters alone. Plain English letters are fine.
- **Case-insensitive matching is for plain English letters.** `'é' = 'É'` is true in SQL Server, false here.
- **Sort order for punctuation and accents.** SQL Server's default sort mostly skips apostrophes and hyphens when ordering ("B's Beverages" lands after "Berglunds"). The engine sorts the characters as they are. Only matters when a name has punctuation or accents near the start.

## Text types
- **ISNULL cuts to the first argument's length in SQL Server.** `ISNULL(CAST(NULL AS VARCHAR(3)), 'abcdef')` gives `abc` there and `abcdef` here. COALESCE (which keeps the whole text in both) is the safer habit.
- **No fixed-length types.** Text has no declared length, so trailing-space padding of CHAR columns and "string or binary data would be truncated" errors do not happen.
- **Trailing spaces and `=`.** SQL Server ignores them (`'a' = 'a   '`). The engine copies that for text built by an expression, and when a column is compared with a quoted text that ends in spaces (`CustomerID = 'ALFKI '`). Between two plain columns it compares exactly.

## Text read as a date
- Text such as `'19970101'`, `'1/1/1997'` or `'Jan 1, 1997'` is read as a date when it sits directly beside a date (a comparison, `BETWEEN`, `IN`, `CASE`, a date function). Times written with AM/PM are not read: the engine says so.
- It is **not** read, and compares as plain text, when the date and the text only meet later: two columns (`OrderDate >= start_date` where `start_date` is `'19970101'` from a CTE), text built by joining or by a function, a `UNION`, or `LIKE` on a date.
- Names are matched by their spelling, not by where they come from. If a CTE or inner query gives a non-date the same name as a date column, text beside that name is left alone outside queries that read real tables only.

## One value from a subquery
The engine raises SQL Server's "more than 1 value" error for a subquery in the select list, a comparison, arithmetic, a function or `CASE`. These are still not checked and take the first row:
- the items of an `IN ( (SELECT ...), ... )` list, and a subquery after `TOP`,
- a subquery whose select list is not a single plain value.

## FORMAT
- **FORMAT** (`'yyyy-MM'`, `'N2'`, `'P0'`) is not supported. The engine stops with a clear message instead of guessing: use `CONVERT(varchar(7), OrderDate, 120)`, `YEAR()` / `MONTH()`, or `ROUND`.

## Smaller things
- Dates are stored as text. `GETDATE()` gives today's date without a time.
- The date style numbers supported in CONVERT: 0/100, 1-5, 10-12, 23, 101-112, 120, 121, 126.
- `> ALL (subquery)` / `>= ANY (...)` are not supported by SQLite.
- `TOP n PERCENT` and `WITH TIES` count rows before DISTINCT.
- Division noise: MONEY and decimal results are computed as ordinary numbers, so the last digits can differ (the app marks answers within a cent).
- Unaliased expression columns show as "(No column name)" for the things the engine rewrote, and with their SQLite text otherwise.
- The "SELECT alias / ungrouped column / BIT / comparison as a value" checks only fire when they are sure. A rare odd query SQL Server rejects can still slip through; the reverse (a valid SQL Server query rejected) is what the tests guard against.
