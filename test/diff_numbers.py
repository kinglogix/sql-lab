"""The difference box and the result table show numbers without float noise (667.2900000000001 reads 667.29).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/diff_numbers.py"""
import asyncio, re, sys
import home_calm as H
from playwright.async_api import async_playwright

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await H.open_(b, url, state=dict(H.LEARNER, homeStarted=True, firstQuery='done', cur='FQ1.6'), hsh='practice')
        await pg.wait_for_selector('#main .CodeMirror')
        await pg.evaluate("document.querySelector('#main .CodeMirror').CodeMirror.setValue('SELECT TOP 3 OrderID, CAST(667.29 AS float) + 0.0000000000001 AS Freight FROM dbo.Orders')")
        await pg.click('#checkBtn'); await pg.wait_for_selector('.whatdiff')
        cells = await pg.eval_on_selector_all('#pane td', 'els => els.map(e => e.textContent)')
        verdict = await pg.text_content('#status')
        H.check('667.29' in cells and not any(re.search(r'\.\d{5}', c) for c in cells + verdict.split()), f'no float noise: {verdict!r} {cells}')
        H.check(not pg.errs, f'no errors {pg.errs}')
        await b.close()

with H.app_url() as u: asyncio.run(main(u))
print(f'{len(H.fails)} failures'); sys.exit(1 if H.fails else 0)
