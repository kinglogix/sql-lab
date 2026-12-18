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
