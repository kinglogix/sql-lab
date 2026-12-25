"""Check grading and saved credit in dist/app. Set PRACTICE_SHOTS for screenshots."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from data_start import ROOT, standalone_url


def cases():
    bank = json.loads((ROOT / 'dist/app/questions.json').read_text())
    correlated = next(q for q in bank['exercises'] if q['id'] == 'CO2.2')
    yield ('FQ1.3',
           'SELECT ContactTitle, ContactName, CompanyName FROM dbo.Suppliers;',
           'SELECT s.CompanyName, s.ContactName, s.ContactTitle FROM dbo.Suppliers AS s ORDER BY s.City;')
    yield ('FQ1.7',
           'SELECT CompanyName, Country FROM dbo.Suppliers;',
           'SELECT CompanyName Supplier, Country HomeCountry FROM dbo.Suppliers;')
    yield ('8.4', 'SELECT 561 AS not_usa_and_not_heavy;',
           """SELECT COUNT(1) AS not_usa_and_not_heavy
FROM dbo.Orders
WHERE NOT (Freight > 100 OR ShipCountry = 'USA');""")
    yield ('CO4.2', correlated['queries'][0]['tsql'],
           """SELECT CustomerID, OrderID, OrderDate
FROM (
    SELECT CustomerID, OrderID, OrderDate,
        ROW_NUMBER() OVER (
            PARTITION BY CustomerID
            ORDER BY OrderDate DESC, OrderID
        ) AS position_in_group
    FROM dbo.Orders
    WHERE ShipCountry = 'France' AND YEAR(OrderDate) = 1998
) AS ranked
WHERE position_in_group = 1
ORDER BY CustomerID;""")
    roster = 'SELECT Name, Role, ReleasedOn FROM dbo.Characters ORDER BY ReleasedOn '
    yield ('G1.7', roster + 'ASC, Name;', roster + 'DESC, Name ASC;')


def check_case(browser, url, eid, wrong, valid):
    page = browser.new_page(viewport={'width': 1440, 'height': 950})
    dataset = 'games' if eid.startswith('G') else 'northwind'
    prefix = 'nwlab.games.' if dataset == 'games' else 'nwlab.'
    page.add_init_script(f"""
        localStorage.setItem('nwlab.dataset', JSON.stringify('{dataset}'));
        localStorage.setItem('{prefix}cur', JSON.stringify('{eid}'));
    """)
    page.goto(url + '#practice')
    expect(page.locator('#qid')).to_have_text(eid)
    editor = page.locator('#main .CodeMirror').first
    expect(editor).to_be_visible()
    feedback = {'FQ1.3': 'CompanyName', 'FQ1.7': 'HomeCountry', '8.4': 'NOT',
                'CO4.2': 'ROW_NUMBER', 'G1.7': 'ReleasedOn'}
    attempts = [(wrong, 'fail', 'tried', feedback[eid])]
    if eid == '8.4':
        attempts.append(('SELECT 561 AS not_usa_and_not_heavy WHERE NOT 1 = 0;',
                         'fail', 'tried', 'let the table work it out'))
        attempts.append((valid.replace('> 100', '> 100.20'), 'fail', 'tried', 'another set of orders'))
    if eid == 'CO4.2':
        attempts.append((valid.replace('OrderDate DESC, OrderID', 'OrderDate DESC'),
                         'fail', 'tried', 'lower ID'))
        attempts.append((valid.replace('CustomerID, OrderID', 'OrderID, CustomerID', 1),
                         'pass', 'done', 'Correct'))
    attempts.append((valid, 'pass', 'done', 'Correct'))
    if eid == 'CO4.2':   # the sort is not what this question teaches: right, with a note
        attempts.append((valid.replace('ORDER BY CustomerID;', '/* ORDER BY CustomerID */'),
                         'pass', 'done', 'sorted by CustomerID'))
    for index, (sql, verdict, credit, message) in enumerate(attempts):
        editor.evaluate('(e, sql) => e.CodeMirror.setValue(sql)', sql)
        page.locator('#checkBtn').click()
        status = page.locator('#status')
        expect(status).to_be_visible()
        if shots := os.environ.get('PRACTICE_SHOTS'):
            path = Path(shots) / f'{eid}-{index}-{verdict}.png'
            path.parent.mkdir(parents=True, exist_ok=True)
            page.evaluate('document.fonts.ready')
            page.screenshot(path=path, animations='disabled')
        saved = page.evaluate("key => JSON.parse(localStorage.getItem(key) || '{}')",
                              prefix + 'progress')
        print(eid, saved.get(eid), status.inner_text())
        assert verdict in status.get_attribute('class').split(), (eid, status.inner_text())
        expect(status).to_contain_text(message)
        assert saved.get(eid) == credit, (eid, saved)
    page.close()


if __name__ == '__main__':
    with standalone_url() as address, sync_playwright() as playwright:
        chromium = playwright.chromium.launch()
        for case in cases():
            check_case(chromium, address, *case)
        chromium.close()
