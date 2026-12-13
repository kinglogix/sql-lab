"""Write a SQL Server script that creates the CreditPortfolio database with all tables and rows.
Usage: python3 src/credit/export_ssms.py site/datasets/credit/data.json out.sql"""
import json, sys
data = json.load(open(sys.argv[1]))
PK = {'Borrowers': ['BorrowerID'], 'Facilities': ['FacilityID'], 'RatingScale': ['RatingCode'],
      'MonthlySnapshots': ['SnapshotDate', 'FacilityID'], 'Defaults': ['FacilityID']}
FK = {'Facilities': [('BorrowerID', 'Borrowers', 'BorrowerID')],
      'MonthlySnapshots': [('FacilityID', 'Facilities', 'FacilityID'), ('RatingCode', 'RatingScale', 'RatingCode')],
      'Defaults': [('FacilityID', 'Facilities', 'FacilityID')]}
ORDER = ['RatingScale', 'Borrowers', 'Facilities', 'MonthlySnapshots', 'Defaults']
ORDER += [t for t in data if t not in ORDER]
def coltype(t, c, ty, rows, i):
    if c.endswith('Date'): return 'DATE'
    if ty == 'INTEGER': return 'INT'
    if ty == 'REAL':
        return 'DECIMAL(18,2)' if any(k in c for k in ('Amount', 'Balance', 'Exposure', 'Recovery')) else 'DECIMAL(9,4)'
    n = max([len(str(r[i])) for r in rows if r[i] is not None] + [1])
    return f'NVARCHAR({max(10, min(200, n * 2))})'
def lit(v, sqlt):
    if v is None: return 'NULL'
    if sqlt in ('INT',) or sqlt.startswith('DECIMAL'): return repr(v)
    return "N'" + str(v).replace("'", "''") + "'"
out = ["-- Credit Portfolio practice database (fictional data) for SQL Server / SSMS",
       "-- Generated from the SQL Lab dataset. Run the whole script once (F5).",
       "IF DB_ID(N'CreditPortfolio') IS NULL CREATE DATABASE CreditPortfolio;", "GO", "USE CreditPortfolio;", "GO"]
for t in reversed(ORDER):
    out.append(f"IF OBJECT_ID(N'dbo.[{t}]', N'U') IS NOT NULL DROP TABLE dbo.[{t}];")
out.append("GO")
types = {}
for t in ORDER:
    spec = data[t]; cols = spec['columns']; rows = spec['rows']
    types[t] = [coltype(t, c, ty, rows, i) for i, (c, ty) in enumerate(zip(cols, spec['types']))]
    defs = [f"    [{c}] {types[t][i]}{' NOT NULL' if c in PK.get(t, []) else ' NULL'}" for i, c in enumerate(cols)]
    if t in PK: defs.append(f"    CONSTRAINT PK_{t} PRIMARY KEY ({', '.join('['+c+']' for c in PK[t])})")
    for c, rt, rc in FK.get(t, []): defs.append(f"    CONSTRAINT FK_{t}_{rt} FOREIGN KEY ([{c}]) REFERENCES dbo.[{rt}]([{rc}])")
    out.append(f"CREATE TABLE dbo.[{t}] (\n" + ",\n".join(defs) + "\n);")
out.append("GO")
for t in ORDER:
    spec = data[t]; cols = spec['columns']; rows = spec['rows']; tt = types[t]
    collist = ', '.join('[' + c + ']' for c in cols)
    for i in range(0, len(rows), 500):
        chunk = rows[i:i+500]
        vals = ",\n".join('(' + ', '.join(lit(v, tt[j]) for j, v in enumerate(r)) + ')' for r in chunk)
        out.append(f"INSERT INTO dbo.[{t}] ({collist}) VALUES\n{vals};")
    out.append("GO")
out.append("-- Row counts\n" + "\nUNION ALL\n".join(f"SELECT N'{t}' AS TableName, COUNT(*) AS RowsLoaded FROM dbo.[{t}]" for t in ORDER) + ";")
open(sys.argv[2], 'w', encoding='utf-8').write("\n".join(out) + "\n")
print('wrote', sys.argv[2])
