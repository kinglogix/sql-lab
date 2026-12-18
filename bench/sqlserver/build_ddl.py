#!/usr/bin/env python3
"""Turn the app's datasets into SQL Server DDL + INSERTs (T-SQL batches separated by GO lines).

  python3 bench/sqlserver/build_ddl.py [outdir]     -> outdir/northwind.sql, outdir/starfall.sql

Types follow what learners would see in real Northwind (MONEY prices, DATETIME dates, BIT flags, NCHAR(5) keys).
One database per world, everything in dbo, table names exactly as the app uses them (e.g. [Order Details]).
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

WORLDS = {
    'northwind': {'db': 'NorthwindLab', 'data': 'site/nw.json', 'file': 'northwind.sql'},
    'games':     {'db': 'StarfallLab',  'data': 'site/datasets/games/data.json', 'file': 'starfall.sql'},
}

# (table, column) -> SQL Server type. Anything not listed falls back to the rules in sql_type().
OVERRIDES = {
    # real Northwind
    ('Orders', 'OrderID'): 'INT NOT NULL', ('Orders', 'CustomerID'): 'NCHAR(5)', ('Orders', 'Freight'): 'MONEY',
    ('Orders', 'OrderDate'): 'DATETIME', ('Orders', 'RequiredDate'): 'DATETIME', ('Orders', 'ShippedDate'): 'DATETIME',
    ('Order Details', 'UnitPrice'): 'MONEY NOT NULL', ('Order Details', 'Quantity'): 'SMALLINT NOT NULL',
    ('Order Details', 'Discount'): 'REAL NOT NULL',
    ('Products', 'ProductID'): 'INT NOT NULL', ('Products', 'UnitPrice'): 'MONEY', ('Products', 'UnitsInStock'): 'SMALLINT',
    ('Products', 'UnitsOnOrder'): 'SMALLINT', ('Products', 'ReorderLevel'): 'SMALLINT', ('Products', 'Discontinued'): 'BIT NOT NULL',
    ('Customers', 'CustomerID'): 'NCHAR(5) NOT NULL',
    ('Employees', 'BirthDate'): 'DATETIME', ('Employees', 'HireDate'): 'DATETIME',
    ('Categories', 'Description'): 'NVARCHAR(MAX)',
    # Starfall Arena. Won is TINYINT, not BIT: SQL Server cannot SUM() a BIT and the reference answers do SUM(Won).
    ('Players', 'JoinedOn'): 'DATE', ('Characters', 'ReleasedOn'): 'DATE', ('Seasons', 'StartsOn'): 'DATE',
    ('Seasons', 'EndsOn'): 'DATE', ('Friendships', 'Since'): 'DATE',
    ('Matches', 'PlayedAt'): 'DATETIME2(0)', ('Purchases', 'PurchasedAt'): 'DATETIME2(0)', ('Purchases', 'RefundedAt'): 'DATETIME2(0)',
    ('MatchPlayers', 'Won'): 'TINYINT NOT NULL',
}


def sql_type(table, col, base, values):
    if (table, col) in OVERRIDES:
        return OVERRIDES[(table, col)]
    if base == 'INTEGER':
        return 'INT NOT NULL' if col.lower().endswith('id') and None not in values else 'INT'
    if base == 'REAL':
        return 'DECIMAL(19,4)'
    n = max([len(str(v)) for v in values if v is not None] or [1])
    size = next((s for s in (20, 40, 60, 100, 255, 1000, 4000) if n <= s), None)
    return f'NVARCHAR({size})' if size else 'NVARCHAR(MAX)'


def lit(v, typ):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return repr(v)
    s = str(v).replace("'", "''")
    t = typ.upper()
    if t == 'DATETIME' and len(s) == 10:
        s += 'T00:00:00'  # language-proof ISO form
    if t.startswith('DATE'):
        return f"'{s}'"
    return f"N'{s}'"


def build(world):
    w = WORLDS[world]
    data = json.load(open(os.path.join(ROOT, w['data'])))
    out = [f"IF DB_ID('{w['db']}') IS NOT NULL BEGIN ALTER DATABASE [{w['db']}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{w['db']}]; END",
           'GO', f"CREATE DATABASE [{w['db']}]", 'GO', f"USE [{w['db']}]", 'GO']
    for t, spec in data.items():
        cols, base, rows = spec['columns'], spec['types'], spec['rows']
        types = [sql_type(t, c, base[i], [r[i] for r in rows]) for i, c in enumerate(cols)]
        out.append(f"CREATE TABLE dbo.[{t}] ({', '.join(f'[{c}] {ty}' for c, ty in zip(cols, types))})")
        out.append('GO')
        head = f"INSERT INTO dbo.[{t}] ({', '.join(f'[{c}]' for c in cols)}) VALUES\n"
        for i in range(0, len(rows), 500):
            vals = ',\n'.join('(' + ', '.join(lit(v, types[j]) for j, v in enumerate(r)) + ')' for r in rows[i:i + 500])
            out.append(head + vals)
            out.append('GO')
    return '\n'.join(out) + '\n'


if __name__ == '__main__':
    outdir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), 'sql')
    os.makedirs(outdir, exist_ok=True)
    for world, w in WORLDS.items():
        p = os.path.join(outdir, w['file'])
        open(p, 'w', encoding='utf-8').write(build(world))
        print('wrote', p)
