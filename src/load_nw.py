import re, sys, duckdb
src, out = sys.argv[1], sys.argv[2]
text = open(src, encoding='utf-8').read()

WANT = {
 'Orders': ('OrderID INT, CustomerID VARCHAR, EmployeeID INT, OrderDate DATE, RequiredDate DATE, ShippedDate DATE, ShipVia INT, Freight DECIMAL(19,4), ShipName VARCHAR, ShipAddress VARCHAR, ShipCity VARCHAR, ShipRegion VARCHAR, ShipPostalCode VARCHAR, ShipCountry VARCHAR', {3,4,5}),
 'Order Details': ('OrderID INT, ProductID INT, UnitPrice DECIMAL(19,4), Quantity INT, Discount FLOAT', set()),
 'Products': ('ProductID INT, ProductName VARCHAR, SupplierID INT, CategoryID INT, QuantityPerUnit VARCHAR, UnitPrice DECIMAL(19,4), UnitsInStock INT, UnitsOnOrder INT, ReorderLevel INT, Discontinued INT', set()),
 'Customers': ('CustomerID VARCHAR, CompanyName VARCHAR, ContactName VARCHAR, ContactTitle VARCHAR, Address VARCHAR, City VARCHAR, Region VARCHAR, PostalCode VARCHAR, Country VARCHAR, Phone VARCHAR, Fax VARCHAR', set()),
 'Shippers': ('ShipperID INT, CompanyName VARCHAR, Phone VARCHAR', set()),
 'Categories': ('CategoryID INT, CategoryName VARCHAR, Description VARCHAR, Picture VARCHAR', set()),
}

def parse_values(s, i):
    vals = []; tok = None
    while True:
        c = s[i]
        if c in ' \t\r\n,':
            i += 1; continue
        if c == ')':
            return vals, i
        if c in 'Nn' and s[i+1] == "'":
            i += 1; c = "'"
        if c == "'":
            j = i + 1; buf = []
            while True:
                if s[j] == "'":
                    if s[j+1] == "'": buf.append("'"); j += 2; continue
                    break
                buf.append(s[j]); j += 1
            vals.append(''.join(buf)); i = j + 1; continue
        m = re.match(r'(NULL|0x[0-9A-Fa-f]*|-?[0-9.]+)', s[i:])
        t = m.group(1)
        vals.append(None if t == 'NULL' else ('<bin>' if t.startswith('0x') else t))
        i += len(t)

rows = {k: [] for k in WANT}
for m in re.finditer(r'INSERT\s+(?:INTO\s+)?"([^"]+)"\s*(?:\([^)]*\))?\s*VALUES\s*\(', text):
    t = m.group(1)
    if t not in WANT: continue
    vals, _ = parse_values(text, m.end())
    rows[t].append(vals)

con = duckdb.connect(out)
for t, (ddl, datecols) in WANT.items():
    con.execute(f'DROP TABLE IF EXISTS "{t}"')
    con.execute(f'CREATE TABLE "{t}" ({ddl})')
    fixed = []
    for r in rows[t]:
        r = list(r)
        for d in datecols:
            if r[d]:
                mo, da, yr = r[d].split('/'); r[d] = f'{yr}-{int(mo):02d}-{int(da):02d}'
        fixed.append(r)
    ph = ','.join(['?'] * len(fixed[0]))
    con.executemany(f'INSERT INTO "{t}" VALUES ({ph})', fixed)
    print(t, con.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0])
