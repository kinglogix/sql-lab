# Hands-on phone test: build real queries through the key bar (taps, flicks, chips), run, check, format.
# Run: cd /home/claude/sqlapp && ./test/serve.sh && python3 test/agent_phone_queries.py [412x915|360x780]
import asyncio, sys, re, json
sys.path.insert(0, '/home/claude/sqlapp/test'); from ac import route
from playwright.async_api import async_playwright

VAL = "document.querySelector('.CodeMirror').CodeMirror.getValue()"
RESULTS = []          # (name, pass, notes)
LOG = []

class Phone:
    def __init__(self, pg, cdp): self.pg, self.cdp, self.trace = pg, cdp, []
    async def val(self): return await self.pg.evaluate(VAL)
    async def cur(self): return await self.pg.evaluate("(() => { const c = document.querySelector('.CodeMirror').CodeMirror.getCursor(); return [c.line, c.ch]; })()")
    async def fresh(self, text=''):
        await self.pg.evaluate("t => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setValue(t); cm.focus(); cm.setCursor(cm.lastLine(), 999); }", text)
        await self.pg.wait_for_timeout(120)
    async def _box(self, row, text):
        # row: 'words' | 'syms' | 'chip'; exact text match; scrolls the key into view
        js = """([row, text]) => {
          const sel = row === 'chip' ? '#keybar .kbsug .kk.chip' : row === 'words' ? '#keybar .kbkeys.words .kk' : '#keybar .kbkeys.syms .kk';
          const el = [...document.querySelectorAll(sel)].find(e => (row === 'chip' ? e.querySelector('span').textContent.trim() : e.textContent) === text);
          if (!el) return null; el.scrollIntoView({inline: 'center', block: 'nearest'});
          const r = el.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, vis: r.width > 0 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1}; }"""
        b = await self.pg.evaluate(js, [row, text])
        if not b: raise KeyError(f'{row} key {text!r} not found; words={await self.words()} chips={await self.chips()}')
        await self.pg.wait_for_timeout(60)
        b = await self.pg.evaluate(js, [row, text])
        if not b['vis']: LOG.append(f'key {text!r} ({row}) not fully on screen after scrollIntoView')
        return b
    async def tap(self, row, text):
        b = await self._box(row, text); await self.pg.touchscreen.tap(b['x'], b['y']); await self.pg.wait_for_timeout(140)
    async def flick(self, row, text, dist=150):
        b = await self._box(row, text); x, y = b['x'], b['y']
        await self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
        for k in range(1, 9):
            await self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + k, 'y': y - dist * k / 8}]}); await self.pg.wait_for_timeout(12)
        await self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await self.pg.wait_for_timeout(450)
    async def type(self, t): await self.pg.keyboard.type(t, delay=25); await self.pg.wait_for_timeout(150)
    async def words(self): return await self.pg.locator('#keybar .kbkeys.words .kk').all_text_contents()
    async def chips(self): return [c.strip() for c in await self.pg.locator('#keybar .kbsug .kk.chip span').all_text_contents()]
    async def pad(self, side, n=1):
        for _ in range(n):
            b = await self.pg.locator('#keybar .kk.pad').bounding_box()
            await self.pg.touchscreen.tap(b['x'] + (8 if side == 'L' else b['width'] - 8), b['y'] + b['height'] / 2); await self.pg.wait_for_timeout(80)
    async def do(self, steps):
        """steps: list of tuples.  w/W = tap/flick keyword, s/S = tap/flick symbol, c/C = tap/flick chip, t = type,
        cw = assert chips contain (first N), ww = record word row, pad = cursor pad, fmt = Format key, cur = record cursor"""
        notes = []
        for st in steps:
            op = st[0]
            if op in ('w', 'W'): await (self.tap if op == 'w' else self.flick)('words', st[1])
            elif op in ('s', 'S'): await (self.tap if op == 's' else self.flick)('syms', st[1])
            elif op in ('c', 'C'): await self.pg.wait_for_timeout(120); await (self.tap if op == 'c' else self.flick)('chip', st[1])
            elif op == 't': await self.type(st[1])
            elif op == 'pad': await self.pad(st[1], st[2] if len(st) > 2 else 1)
            elif op == 'chips':   # ('chips', label, predicate)
                await self.pg.wait_for_timeout(150); c = await self.chips(); ok = st[2](c)
                notes.append(f"chips@{st[1]}: {'ok' if ok else 'BAD'} {c[:6]}")
                if not ok: notes.append('  ^ unexpected chips')
            elif op == 'words':   # ('words', label, predicate)
                await self.pg.wait_for_timeout(150); w = await self.words(); ok = st[2](w)
                notes.append(f"words@{st[1]}: {'ok' if ok else 'BAD'} {w[:7]}")
            elif op == 'cur':     # ('cur', label, predicate on text-before-cursor)
                tb = await self.pg.evaluate("(() => { const cm = document.querySelector('.CodeMirror').CodeMirror; return cm.getRange({line:0,ch:0}, cm.getCursor()); })()")
                ok = st[2](tb); notes.append(f"cursor@{st[1]}: {'ok' if ok else 'BAD'} ...{tb[-25:]!r}")
            elif op == 'shot': await self.pg.screenshot(path=st[1])
            elif op == 'key': await self.pg.keyboard.press(st[1]); await self.pg.wait_for_timeout(120)
            elif op == 'tapat':   # tap in the editor just before the n-th char of the needle (st[2] = offset inside needle)
                c = await self.pg.evaluate("""([n, off]) => { const cm = document.querySelector('.CodeMirror').CodeMirror; const i = cm.getValue().indexOf(n) + off;
                    const r = cm.charCoords(cm.posFromIndex(i), 'window'); return {x: r.left + 1, y: (r.top + r.bottom) / 2}; }""", [st[1], st[2]])
                await self.pg.touchscreen.tap(c['x'], c['y']); await self.pg.wait_for_timeout(250)
                tb = await self.pg.evaluate("(() => { const cm = document.querySelector('.CodeMirror').CodeMirror; return cm.getRange({line:0,ch:0}, cm.getCursor()); })()")
                notes.append(f'tapat {st[1]!r}: cursor after ...{tb[-15:]!r}')
        return notes
    async def run(self):
        pg = self.pg
        if await pg.locator('#runBtn').is_visible(): await pg.locator('#runBtn').tap()
        else: await pg.keyboard.press('Control+Enter')
        await pg.wait_for_timeout(500)
        st = (await pg.text_content('#status') or '').strip()
        res = await pg.evaluate("""(() => { const t = document.querySelector('.results [data-pane=yours] table, .results table');
           if (!t) return {rows: -1, text: (document.querySelector('.results')||{}).innerText || ''};
           const rows = [...t.querySelectorAll('tr')].map(r => [...r.children].map(c => c.textContent).join('|'));
           return {rows: rows.length - 1, text: rows.slice(0, 6).join('\\n'), all: rows.join('\\n')}; })()""")
        return st, res
    async def format(self):
        await self.pg.locator('#fmtBtn').tap(); await self.pg.wait_for_timeout(250)

def ws(s): return re.sub(r'\s+', ' ', s).strip()

async def query(ph, name, steps, intended, min_rows=1, extra=None):
    await ph.pg.tap('.CodeMirror-code'); await ph.fresh('')
    notes = []
    try: notes = await ph.do(steps)
    except Exception as e:
        RESULTS.append((name, False, [f'STEP ERROR {e}'])); print('##', name, 'STEP ERROR', e); return
    v = await ph.val()
    probs = []
    if ws(v) != ws(intended): probs.append(f'text differs from intended:\n      got     {v!r}\n      wanted  {intended!r}')
    if re.search(r'[ \t]+\n', v): probs.append('trailing spaces before a newline: ' + repr([l for l in v.split('\n') if l != l.rstrip()]))
    if v.count('(') != v.count(')'): probs.append('unbalanced brackets')
    if v.count("'") % 2: probs.append('odd number of quotes')
    if any('BAD' in n for n in notes): probs.append('step check: ' + '; '.join(n for n in notes if 'BAD' in n))
    st, res = await ph.run()
    if res['rows'] < min_rows or re.search(r'error|near|syntax|invalid', st, re.I): probs.append(f'run: status={st!r} rows={res["rows"]} {res["text"][:150]!r}')
    # format and re-run
    await ph.pg.tap('.CodeMirror-code'); await ph.pg.wait_for_timeout(100)
    await ph.format(); fv = await ph.val()
    st2, res2 = await ph.run()
    if res2.get('all') != res.get('all'): probs.append(f'after Format results differ: status={st2!r} rows {res["rows"]}->{res2["rows"]}\n      formatted={fv!r}')
    if extra: probs += await extra(ph)
    ok = not probs
    RESULTS.append((name, ok, probs + notes))
    print(f"## {'PASS' if ok else 'FAIL'} {name}  rows={res['rows']} status={st!r}\n   text: {v!r}\n   fmt:  {fv!r}")
    for p in probs: print('   - ' + p)
    for n in notes: print('   . ' + n)

async def main(vp):
    w, h = vp
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/index.html#practice'); await pg.wait_for_selector('.CodeMirror'); await pg.wait_for_timeout(800)
        cdp = await ctx.new_cdp_session(pg); ph = Phone(pg, cdp)
        await all_queries(ph, w)
        print('\nPAGE ERRORS:', errs); print('LOG:', LOG)
        print('\nSUMMARY'); [print(('PASS ' if ok else 'FAIL ') + n) for n, ok, _ in RESULTS]
        await b.close()


# ------------------------------------------------------------------ the queries
has = lambda *xs: (lambda c: all(x in c for x in xs))
first = lambda x: (lambda c: bool(c) and c[0] == x)
starts = lambda *xs: (lambda c: c[:len(xs)] == list(xs))
before = lambda tail: (lambda t: t.endswith(tail))
allc = lambda L: (lambda w: bool(w) and all(x.startswith(L) for x in w))

async def all_queries(ph, W):
    S = f'/tmp/agent_{W}_'
    # ---------------- easy
    await query(ph, 'E1 SELECT * FROM Products', [
        ('w', 'SELECT'), ('s', '*'), ('W', 'FROM'), ('chips', 'after FROM', has('Products', 'Orders')), ('c', 'Products')],
        'SELECT *\nFROM Products')
    await query(ph, 'E2 TOP 5 ... ORDER BY DESC', [
        ('w', 'SELECT'), ('w', 'TOP'), ('t', '5 '), ('t', 'ProductN'), ('chips', 'ProductN (no FROM yet)', has('ProductName')), ('c', 'ProductName'),
        ('s', ','), ('t', ' Unit'), ('chips', 'Unit', has('UnitPrice')), ('c', 'UnitPrice'), ('W', 'FROM'), ('c', 'Products'),
        ('w', 'ORDER BY'), ('t', 'Unit'), ('chips', 'ORDER BY Unit', first('UnitPrice')), ('c', 'UnitPrice'), ('w', 'DESC')],
        'SELECT TOP 5 ProductName, UnitPrice\nFROM Products\nORDER BY UnitPrice DESC', min_rows=5)
    await query(ph, 'E3 COUNT(*) of Orders', [
        ('w', 'SELECT'), ('w', 'COUNT'), ('cur', 'COUNT -> inside brackets', before('COUNT(')), ('s', '*'), ('s', ')'),
        ('cur', 'after ) step-over', before('COUNT(*)')), ('w', 'FROM'), ('t', 'Orders')],
        'SELECT COUNT(*)\nFROM Orders')
    await query(ph, "E4 WHERE string literal", [
        ('w', 'SELECT'), ('t', 'Comp'), ('c', 'CompanyName'), ('s', ','), ('t', ' City'), ('w', 'FROM'), ('t', 'Customers'),
        ('w', 'WHERE'), ('t', 'Coun'), ('chips', 'WHERE Coun', first('Country')), ('c', 'Country'), ('t', ' '), ('s', '='), ('t', ' '),
        ('S', "'"), ('cur', "quote auto-closed", before("= '")), ('t', 'Germany'), ('s', "'")],
        "SELECT CompanyName, City\nFROM Customers\nWHERE Country = 'Germany'")
    await query(ph, "E5 WHERE number (no typed spaces round >)", [
        ('w', 'SELECT'), ('t', 'ProductName'), ('w', 'FROM'), ('t', 'Products'), ('w', 'WHERE'), ('t', 'UnitPrice'), ('s', '>'), ('t', '50')],
        "SELECT ProductName\nFROM Products\nWHERE UnitPrice > 50")
    # ---------------- medium
    await query(ph, 'M1 GROUP BY + HAVING COUNT/SUM', [
        ('w', 'SELECT'), ('t', 'Cust'), ('c', 'CustomerID'), ('s', ','), ('w', 'COUNT'), ('s', '*'), ('s', ')'), ('w', 'AS'), ('t', 'n'), ('s', ','),
        ('W', 'SUM'), ('t', 'Freight'), ('s', ')'), ('w', 'AS'), ('t', 'total'), ('w', 'FROM'), ('t', 'Orders'),
        ('t', ' gr'), ('words', '"gr"', lambda w: w[:1] == ['GROUP BY']), ('w', 'GROUP BY'), ('words', 'after GROUP BY', first('SELECT')),
        ('t', 'Cust'), ('c', 'CustomerID'), ('w', 'HAVING'), ('w', 'COUNT'), ('s', '*'), ('s', ')'), ('t', ' '), ('s', '>'), ('t', ' 10')],
        'SELECT CustomerID, COUNT(*) AS n, SUM(Freight) AS total\nFROM Orders\nGROUP BY CustomerID\nHAVING COUNT(*) > 10')
    await query(ph, 'M2 JOIN with aliases, alias chips, edit back', [
        ('w', 'SELECT'), ('s', '*'), ('w', 'FROM'), ('c', 'Orders'), ('t', ' o'), ('w', 'JOIN'), ('chips', 'after JOIN', has('Customers')), ('c', 'Customers'), ('t', ' c'),
        ('w', 'ON'), ('chips', 'after ON (idle)', lambda c: any(x.startswith('o.') for x in c) and any(x.startswith('c.') for x in c)),
        ('t', 'o.Cust'), ('chips', 'o.Cust', first('CustomerID')), ('c', 'CustomerID'), ('t', ' '), ('s', '='), ('t', ' c.'), ('chips', 'c.', has('CustomerID', 'CompanyName')), ('c', 'CustomerID'),
        ('tapat', '*', 1), ('key', 'Backspace'), ('chips', 'SELECT list (idle, 2 tables)', lambda c: c[:1] == ['o.OrderID'] and 'c.CompanyName' in c), ('c', 'o.OrderID'),
        ('s', ','), ('t', ' '), ('c', 'c.CompanyName')],
        'SELECT o.OrderID, c.CompanyName\nFROM Orders o\nJOIN Customers c ON o.CustomerID = c.CustomerID', min_rows=800)
    await query(ph, 'M3 LEFT JOIN ... IS NULL (alias then ON tap)', [
        ('w', 'SELECT'), ('t', 'c.CompanyName'), ('w', 'FROM'), ('t', 'Customers c'), ('w', 'LEFT JOIN'), ('t', 'Orders o'), ('w', 'ON'),
        ('t', 'o.CustomerID'), ('t', ' '), ('s', '='), ('t', ' c.CustomerID'), ('w', 'WHERE'), ('t', 'o.OrderID'), ('w', 'IS NULL')],
        'SELECT c.CompanyName\nFROM Customers c\nLEFT JOIN Orders o ON o.CustomerID = c.CustomerID\nWHERE o.OrderID IS NULL', min_rows=2)
    await query(ph, 'M4 IN list with quotes', [
        ('w', 'SELECT'), ('t', 'CompanyName'), ('s', ','), ('t', ' Country'), ('w', 'FROM'), ('t', 'Customers'), ('w', 'WHERE'), ('t', 'Coun'), ('c', 'Country'),
        ('w', 'IN'), ('s', '('), ('s', "'"), ('t', 'UK'), ('s', "'"), ('s', ','), ('t', ' '), ('S', "'"), ('t', 'France'), ('s', "'"), ('s', ')'), ('cur', 'end', before("'France')"))],
        "SELECT CompanyName, Country\nFROM Customers\nWHERE Country IN ('UK', 'France')")
    await query(ph, 'M5 BETWEEN dates', [
        ('w', 'SELECT'), ('t', 'OrderID'), ('s', ','), ('t', ' OrderDate'), ('w', 'FROM'), ('t', 'Orders'), ('w', 'WHERE'), ('t', 'OrderDate'),
        ('w', 'BETWEEN'), ('s', "'"), ('t', '1997-01-01'), ('s', "'"), ('w', 'AND'), ('s', "'"), ('t', '1997-01-31'), ('s', "'")],
        "SELECT OrderID, OrderDate\nFROM Orders\nWHERE OrderDate BETWEEN '1997-01-01' AND '1997-01-31'")
    await query(ph, 'M6 LIKE', [
        ('w', 'SELECT'), ('t', 'ProductName'), ('w', 'FROM'), ('t', 'Products'), ('w', 'WHERE'), ('t', 'ProductName'), ('W', 'LIKE'), ('s', "'"), ('t', 'Ch%'), ('s', "'")],
        "SELECT ProductName\nFROM Products\nWHERE ProductName LIKE 'Ch%'")
    # ---------------- longer
    await query(ph, 'L1 WHERE ... IN (SELECT ...)', [
        ('w', 'SELECT'), ('t', 'CompanyName'), ('w', 'FROM'), ('t', 'Customers'), ('w', 'WHERE'), ('t', 'CustomerID'), ('w', 'IN'), ('s', '('), ('w', 'SELECT'),
        ('t', 'CustomerID'), ('w', 'FROM'), ('chips', 'subquery FROM', has('Orders')), ('t', 'Orders'), ('w', 'WHERE'), ('t', 'ShipC'), ('chips', 'subquery ShipC', first('ShipCountry')), ('c', 'ShipCountry'),
        ('t', ' '), ('s', '='), ('t', ' '), ('s', "'"), ('t', 'Brazil'), ('s', "'"), ('s', ')'), ('cur', 'after )', before("'Brazil')"))],
        "SELECT CompanyName\nFROM Customers\nWHERE CustomerID IN (SELECT CustomerID\nFROM Orders\nWHERE ShipCountry = 'Brazil')")
    await query(ph, 'L2 EXISTS correlated', [
        ('w', 'SELECT'), ('t', 'c.CompanyName'), ('w', 'FROM'), ('t', 'Customers c'), ('w', 'WHERE'), ('t', 'ex'), ('words', '"ex"', has('EXISTS')), ('w', 'EXISTS'),
        ('cur', 'EXISTS(', before('EXISTS(')), ('w', 'SELECT'), ('t', '1'), ('w', 'FROM'), ('t', 'Orders o'), ('w', 'WHERE'), ('t', 'o.Cust'), ('chips', 'inner o.Cust', first('CustomerID')), ('c', 'CustomerID'),
        ('t', ' '), ('s', '='), ('t', ' c.CustomerID'), ('w', 'AND'), ('t', 'o.Freight'), ('t', ' '), ('s', '>'), ('t', ' 500'), ('s', ')')],
        "SELECT c.CompanyName\nFROM Customers c\nWHERE EXISTS(SELECT 1\nFROM Orders o\nWHERE o.CustomerID = c.CustomerID AND o.Freight > 500)")
    await query(ph, 'L3 derived table in FROM', [
        ('w', 'SELECT'), ('t', 't.CustomerID'), ('s', ','), ('t', ' t.n'), ('w', 'FROM'), ('s', '('), ('w', 'SELECT'), ('t', 'Cust'), ('chips', 'inner (no FROM yet)', lambda c: True),
        ('t', 'omerID'), ('s', ','), ('w', 'COUNT'), ('s', '*'), ('s', ')'), ('w', 'AS'), ('t', 'n'), ('w', 'FROM'), ('t', 'Orders'), ('w', 'GROUP BY'), ('t', 'CustomerID'),
        ('s', ')'), ('w', 'AS'), ('t', 't'), ('w', 'WHERE'), ('t', 't.'), ('chips', 't. (derived cols)', has('CustomerID', 'n')), ('t', 'n'), ('t', ' '), ('s', '>'), ('t', ' 20')],
        "SELECT t.CustomerID, t.n\nFROM (SELECT CustomerID, COUNT(*) AS n\nFROM Orders\nGROUP BY CustomerID) AS t\nWHERE t.n > 20")
    await query(ph, 'L4 one CTE', [
        ('w', 'WITH'), ('t', 't'), ('w', 'AS'), ('s', '('), ('w', 'SELECT'), ('t', 'CustomerID'), ('s', ','), ('w', 'SUM'), ('t', 'Freight'), ('s', ')'), ('w', 'AS'), ('t', 'f'),
        ('w', 'FROM'), ('t', 'Orders'), ('w', 'GROUP BY'), ('t', 'CustomerID'), ('s', ')'), ('key', 'Enter'), ('w', 'SELECT'), ('s', '*'), ('w', 'FROM'), ('chips', 'FROM (CTE name offered?)', has('t')),
        ('t', 't'), ('w', 'WHERE'), ('t', 'f'), ('chips', 'WHERE f (CTE column)', has('f')), ('t', ' '), ('s', '>'), ('t', ' 1000'), ('w', 'ORDER BY'), ('t', 'f'), ('w', 'DESC')],
        "WITH t AS (SELECT CustomerID, SUM(Freight) AS f\nFROM Orders\nGROUP BY CustomerID)\nSELECT *\nFROM t\nWHERE f > 1000\nORDER BY f DESC")
    await query(ph, 'L5 two CTEs (alias "a" then AS)', [
        ('w', 'WITH'), ('t', 'a'), ('w', 'AS'), ('s', '('), ('w', 'SELECT'), ('t', 'CustomerID'), ('s', ','), ('w', 'COUNT'), ('s', '*'), ('s', ')'), ('w', 'AS'), ('t', 'n'),
        ('w', 'FROM'), ('t', 'Orders'), ('w', 'GROUP BY'), ('t', 'CustomerID'), ('s', ')'), ('s', ','), ('key', 'Enter'),
        ('t', 'b'), ('w', 'AS'), ('s', '('), ('w', 'SELECT'), ('t', 'CustomerID'), ('s', ','), ('t', ' Country'), ('w', 'FROM'), ('t', 'Customers'), ('s', ')'), ('key', 'Enter'),
        ('w', 'SELECT'), ('t', 'b.Country'), ('s', ','), ('w', 'SUM'), ('t', 'a.'), ('chips', 'a. (CTE cols)', has('n')), ('t', 'n'), ('s', ')'), ('w', 'AS'), ('t', 'orders'),
        ('w', 'FROM'), ('t', 'a'), ('w', 'JOIN'), ('t', 'b'), ('w', 'ON'), ('t', 'a.CustomerID'), ('t', ' '), ('s', '='), ('t', ' b.CustomerID'),
        ('w', 'GROUP BY'), ('t', 'b.Country'), ('w', 'ORDER BY'), ('t', 'orders'), ('w', 'DESC')],
        "WITH a AS (SELECT CustomerID, COUNT(*) AS n\nFROM Orders\nGROUP BY CustomerID),\nb AS (SELECT CustomerID, Country\nFROM Customers)\nSELECT b.Country, SUM(a.n) AS orders\nFROM a\nJOIN b ON a.CustomerID = b.CustomerID\nGROUP BY b.Country\nORDER BY orders DESC")
    await query(ph, 'L6 ROW_NUMBER OVER (PARTITION BY .. ORDER BY ..)', [
        ('w', 'SELECT'), ('t', 'OrderID'), ('s', ','), ('t', ' CustomerID'), ('s', ','), ('t', ' row'), ('words', '"row"', has('ROW_NUMBER')), ('w', 'ROW_NUMBER'),
        ('cur', 'ROW_NUMBER(', before('ROW_NUMBER(')), ('s', ')'), ('w', 'OVER'), ('cur', 'OVER (', before('OVER (')), ('w', 'PARTITION BY'), ('t', 'CustomerID'), ('w', 'ORDER BY'),
        ('t', 'OrderDate'), ('s', ')'), ('w', 'AS'), ('t', 'rn'), ('w', 'FROM'), ('t', 'Orders')],
        "SELECT OrderID, CustomerID, ROW_NUMBER() OVER (PARTITION BY CustomerID ORDER BY OrderDate) AS rn\nFROM Orders", min_rows=800)
    await query(ph, 'L7 SUM() OVER (ORDER BY)', [
        ('w', 'SELECT'), ('t', 'OrderID'), ('s', ','), ('t', ' Freight'), ('s', ','), ('w', 'SUM'), ('t', 'Freight'), ('s', ')'), ('w', 'OVER'), ('w', 'ORDER BY'), ('t', 'OrderID'), ('s', ')'),
        ('w', 'AS'), ('t', 'running'), ('w', 'FROM'), ('t', 'Orders'), ('w', 'WHERE'), ('t', 'CustomerID'), ('t', ' '), ('s', '='), ('t', ' '), ('s', "'"), ('t', 'ALFKI'), ('s', "'")],
        "SELECT OrderID, Freight, SUM(Freight) OVER (ORDER BY OrderID) AS running\nFROM Orders\nWHERE CustomerID = 'ALFKI'", min_rows=6)
    await query(ph, 'L8 LAG', [
        ('w', 'SELECT'), ('t', 'OrderID'), ('s', ','), ('t', ' OrderDate'), ('s', ','), ('t', ' la'), ('words', '"la"', has('LAG')), ('W', 'LAG'), ('t', 'OrderDate'), ('s', ')'),
        ('w', 'OVER'), ('w', 'ORDER BY'), ('t', 'OrderDate'), ('s', ')'), ('w', 'AS'), ('t', 'prev'), ('w', 'FROM'), ('t', 'Orders'),
        ('w', 'WHERE'), ('t', 'CustomerID'), ('t', ' '), ('s', '='), ('t', ' '), ('s', "'"), ('t', 'ALFKI'), ('s', "'")],
        "SELECT OrderID, OrderDate, LAG(OrderDate) OVER (ORDER BY OrderDate) AS prev\nFROM Orders\nWHERE CustomerID = 'ALFKI'", min_rows=6)
    await query(ph, 'L9 CASE WHEN', [
        ('w', 'SELECT'), ('t', 'ProductName'), ('s', ','), ('t', ' c'), ('words', '"c"', lambda w: allc('C')(w) and 'COUNT' in w and 'CASE' in w and 'CAST' in w), ('w', 'CASE'),
        ('words', 'after CASE', first('SELECT')), ('w', 'WHEN'), ('t', 'UnitPrice'), ('t', ' '), ('s', '>'), ('t', ' 50'), ('w', 'THEN'), ('s', "'"), ('t', 'High'), ('s', "'"),
        ('w', 'ELSE'), ('s', "'"), ('t', 'Low'), ('s', "'"), ('w', 'END'), ('w', 'AS'), ('t', 'band'), ('w', 'FROM'), ('t', 'Products')],
        "SELECT ProductName, CASE WHEN UnitPrice > 50 THEN 'High' ELSE 'Low' END AS band\nFROM Products", min_rows=77)
    await query(ph, 'L10 ROUND(AVG(x), 2)', [
        ('w', 'SELECT'), ('t', 'CategoryID'), ('s', ','), ('t', ' ro'), ('words', '"ro"', has('ROUND')), ('w', 'ROUND'), ('w', 'AVG'), ('cur', 'ROUND(AVG(', before('ROUND(AVG(')),
        ('t', 'UnitPrice'), ('s', ')'), ('s', ','), ('t', ' 2'), ('s', ')'), ('cur', 'end of ROUND', before('2)')), ('w', 'AS'), ('t', 'avgp'), ('w', 'FROM'), ('t', 'Products'), ('w', 'GROUP BY'), ('t', 'CategoryID')],
        "SELECT CategoryID, ROUND(AVG(UnitPrice), 2) AS avgp\nFROM Products\nGROUP BY CategoryID", min_rows=8)
    await query(ph, 'L11 YEAR / DATEDIFF / CAST', [
        ('w', 'SELECT'), ('t', 'OrderID'), ('s', ','), ('t', ' ye'), ('w', 'YEAR'), ('t', 'OrderDate'), ('s', ')'), ('w', 'AS'), ('t', 'y'), ('s', ','),
        ('t', ' dated'), ('words', '"dated"', has('DATEDIFF')), ('w', 'DATEDIFF'), ('t', 'day'), ('s', ','), ('t', ' OrderDate'), ('s', ','), ('t', ' ShippedDate'), ('s', ')'), ('w', 'AS'), ('t', 'days'), ('s', ','),
        ('t', ' cas'), ('w', 'CAST'), ('t', 'Freight'), ('w', 'AS'), ('t', 'INT'), ('s', ')'), ('w', 'AS'), ('t', 'f'), ('w', 'FROM'), ('t', 'Orders'),
        ('w', 'WHERE'), ('t', 'ye'), ('w', 'YEAR'), ('t', 'OrderDate'), ('s', ')'), ('t', ' '), ('s', '='), ('t', ' 1997')],
        "SELECT OrderID, YEAR(OrderDate) AS y, DATEDIFF(DAY, OrderDate, ShippedDate) AS days, CAST(Freight AS INT) AS f\nFROM Orders\nWHERE YEAR(OrderDate) = 1997", min_rows=400)

if __name__ == '__main__':
    vp = (412, 915)
    if len(sys.argv) > 1: vp = tuple(int(x) for x in sys.argv[1].split('x'))
    asyncio.run(main(vp))
