"""Export Northwind tables from Microsoft's instnwnd.sql into a compact JSON file for the browser.
Usage: python3 -I export_nw.py <instnwnd.sql> <out.json>"""
import re, sys, json

src, out = sys.argv[1], sys.argv[2]
text = open(src, encoding='utf-8').read()

# table -> list of (column, sqlite type, kind) ; kind: i=int, r=real, t=text, d=date
TABLES = {
 'Orders': [('OrderID','INTEGER','i'),('CustomerID','TEXT','t'),('EmployeeID','INTEGER','i'),('OrderDate','TEXT','d'),
            ('RequiredDate','TEXT','d'),('ShippedDate','TEXT','d'),('ShipVia','INTEGER','i'),('Freight','REAL','r'),
            ('ShipName','TEXT','t'),('ShipAddress','TEXT','t'),('ShipCity','TEXT','t'),('ShipRegion','TEXT','t'),
            ('ShipPostalCode','TEXT','t'),('ShipCountry','TEXT','t')],
 'Order Details': [('OrderID','INTEGER','i'),('ProductID','INTEGER','i'),('UnitPrice','REAL','r'),('Quantity','INTEGER','i'),('Discount','REAL','r')],
 'Products': [('ProductID','INTEGER','i'),('ProductName','TEXT','t'),('SupplierID','INTEGER','i'),('CategoryID','INTEGER','i'),
              ('QuantityPerUnit','TEXT','t'),('UnitPrice','REAL','r'),('UnitsInStock','INTEGER','i'),('UnitsOnOrder','INTEGER','i'),
              ('ReorderLevel','INTEGER','i'),('Discontinued','INTEGER','i')],
 'Customers': [('CustomerID','TEXT','t'),('CompanyName','TEXT','t'),('ContactName','TEXT','t'),('ContactTitle','TEXT','t'),
               ('Address','TEXT','t'),('City','TEXT','t'),('Region','TEXT','t'),('PostalCode','TEXT','t'),('Country','TEXT','t'),
               ('Phone','TEXT','t'),('Fax','TEXT','t')],
 'Categories': [('CategoryID','INTEGER','i'),('CategoryName','TEXT','t'),('Description','TEXT','t'),('Picture','TEXT','skip')],
 'Shippers': [('ShipperID','INTEGER','i'),('CompanyName','TEXT','t'),('Phone','TEXT','t')],
 'Employees': [('EmployeeID','INTEGER','i'),('LastName','TEXT','t'),('FirstName','TEXT','t'),('Title','TEXT','t'),
               ('TitleOfCourtesy','TEXT','t'),('BirthDate','TEXT','d'),('HireDate','TEXT','d'),('Address','TEXT','skip'),
               ('City','TEXT','t'),('Region','TEXT','t'),('PostalCode','TEXT','skip'),('Country','TEXT','t'),
               ('HomePhone','TEXT','skip'),('Extension','TEXT','skip'),('Photo','TEXT','skip'),('Notes','TEXT','skip'),
               ('ReportsTo','INTEGER','i'),('PhotoPath','TEXT','skip')],
 'Suppliers': [('SupplierID','INTEGER','i'),('CompanyName','TEXT','t'),('ContactName','TEXT','t'),('ContactTitle','TEXT','t'),
               ('Address','TEXT','skip'),('City','TEXT','t'),('Region','TEXT','t'),('PostalCode','TEXT','skip'),
               ('Country','TEXT','t'),('Phone','TEXT','t'),('Fax','TEXT','skip'),('HomePage','TEXT','skip')],
}

def parse_values(s, i):
    vals = []
    while True:
        c = s[i]
        if c in ' \t\r\n,':
            i += 1; continue
        if c == ')':
            return vals
        if c in 'Nn' and s[i+1] == "'":
            i += 1; c = "'"
        if c == "'":
            j = i + 1; buf = []
            while True:
                if s[j] == "'":
                    if s[j+1] == "'":
                        buf.append("'"); j += 2; continue
                    break
                buf.append(s[j]); j += 1
            vals.append(''.join(buf)); i = j + 1; continue
        m = re.match(r'(NULL|0x[0-9A-Fa-f]*|-?[0-9.]+)', s[i:])
        t = m.group(1)
        vals.append(None if t == 'NULL' else ('<bin>' if t.startswith('0x') else t))
        i += len(t)

def conv(v, kind):
    if v is None: return None
    if kind == 'i': return int(float(v))
    if kind == 'r': return round(float(v), 4)
    if kind == 'd':
        mo, da, yr = v.split(' ')[0].split('/')
        return f'{yr}-{int(mo):02d}-{int(da):02d}'
    return v

out_obj = {}
for m in re.finditer(r'INSERT\s+(?:INTO\s+)?"([^"]+)"\s*(?:\([^)]*\))?\s*VALUES\s*\(', text):
    t = m.group(1)
    if t not in TABLES: continue
    vals = parse_values(text, m.end())
    cols = TABLES[t]
    row = [conv(v, k) for v, (_, _, k) in zip(vals, cols) if k != 'skip']
    out_obj.setdefault(t, []).append(row)

result = {}
for t, cols in TABLES.items():
    keep = [(n, ty) for n, ty, k in cols if k != 'skip']
    result[t] = {'columns': [n for n, _ in keep], 'types': [ty for _, ty in keep], 'rows': out_obj[t]}
    print(t, len(out_obj[t]))
json.dump(result, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
