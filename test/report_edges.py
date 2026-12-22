"""Check report rules that visible Northwind rows cannot distinguish."""
from playwright.sync_api import expect, sync_playwright

from apply import saved, scenarios
from data_start import standalone_url


def variants(cases):
    lid = 'sum-04-where-vs-having'
    yield lid, cases[lid]['solution'].replace('>= 50', '> 50'), """
        SELECT ShipCountry, COUNT(1) AS deliveries
        FROM dbo.Orders
        GROUP BY ShipCountry
        HAVING COUNT(1) > 49;
    """
    lid = 'cte-04-rank-and-filter'
    yield lid, cases[lid]['solution'].replace('units > 40', 'units >= 40'), """
        SELECT OrderID, SUM(Quantity) AS units, SUM(Quantity) - 40 AS extra_units
        FROM dbo.[Order Details]
        WHERE OrderID BETWEEN 10248 AND 10252
        GROUP BY OrderID
        HAVING SUM(Quantity) >= 41;
    """
    lid = 'corr-04-window-rewrite'
    ranked = """
        SELECT CategoryID, ProductName, UnitPrice
        FROM (
            SELECT CategoryID, ProductName, UnitPrice,
                DENSE_RANK() OVER (PARTITION BY CategoryID ORDER BY UnitPrice) AS position
            FROM dbo.Products
            WHERE CategoryID IN (1, 3, 4, 7)
        ) AS ranked
        WHERE position = 1;
    """
    yield lid, ranked.replace('DENSE_RANK()', 'ROW_NUMBER()'), ranked


def check_case(browser, url, lid, case, wrong, valid):
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    try:
        page.add_init_script("""
            localStorage.setItem('nwlab.world', JSON.stringify('games'));
            localStorage.setItem('nwlab.dataset', JSON.stringify('games'));
        """)
        page.goto(url + '#learn-' + lid)
        page.locator('#lstepper li').nth(3).get_by_role('button').click()
        page.locator('#learnv .apply-open').click()
        card = page.locator('#learnv .apply-card')
        editor = card.locator('.CodeMirror').first
        expect(editor).to_be_visible()
        assert page.evaluate("""() => ({
            world: JSON.parse(localStorage.getItem('nwlab.world')),
            data: JSON.parse(localStorage.getItem('nwlab.dataset'))
        })""") == {
            'world': 'games', 'data': 'northwind'
        }
        solution = case['solution']
        check = page.locator('#lnext:visible')
        choices = card.locator('.apply-choices button')
        preview = card.locator('.wout tbody tr')

        def rows(locator):
            return sorted(locator.evaluate_all(
                '(rows) => rows.map(row => Array.from(row.cells, cell => cell.textContent))'
            ))

        def run(sql):
            editor.evaluate('(e, sql) => e.CodeMirror.setValue(sql)', sql)
            card.get_by_role('button', name='Run').click()
            expect(preview.first).to_be_visible()
            return rows(preview)

        original = run(solution)
        assert run(wrong) == original, lid
        check.click()
        expect(card.get_by_role('status')).to_contain_text(case['probe']['feedback'])
        expect(check).to_have_text('Check again')
        expect(choices).to_have_count(0)
        assert rows(preview) == original, lid
        attempt = saved(page, lid)
        assert attempt['attempts'] == 1 and not attempt.get('sqlOK'), attempt
        assert run(solution) == original, lid

        editor.evaluate('(e, sql) => e.CodeMirror.setValue(sql)', valid)
        check.click()
        expect(choices).to_have_count(3)
        attempt = saved(page, lid)
        assert attempt['attempts'] == 2 and attempt['sqlOK'], attempt
        saved_rows = sorted([str(value) for value in row] for row in attempt['result']['rows'])
        assert saved_rows == original, attempt
        assert rows(card.locator('tbody tr')) == original, lid
        print('PASS', lid)
    finally:
        page.close()


if __name__ == '__main__':
    cases = scenarios()
    with standalone_url() as address, sync_playwright() as playwright:
        chromium = playwright.chromium.launch()
        for lesson, incorrect, equivalent in variants(cases):
            check_case(chromium, address, lesson, cases[lesson], incorrect, equivalent)
        chromium.close()
