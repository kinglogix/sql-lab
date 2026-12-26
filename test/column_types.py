"""Reference > Tables names column types as SQL Server does (src/column_types.json), in both worlds; the engine keeps its own.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/column_types.py"""
import asyncio, json, sys
import home_calm as H
from playwright.async_api import async_playwright

T = json.loads((H.ROOT / 'src/column_types.json').read_text())
for ds, f in (('northwind', 'nw.json'), ('games', 'datasets/games/data.json')):
    for name, spec in json.loads((H.ROOT / 'site' / f).read_text()).items():
        H.check(list(T[ds].get(name, {})) == spec['columns'], f'{ds} {name}: every column has a type, in order')

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for ds, table in (('northwind', 'Orders'), ('northwind', '[Order Details]'), ('games', 'Matches')):
            st = dict(H.LEARNER, homeStarted=True, firstQuery='done', dtab='tables', world=ds, dataset=ds)
            pg = await H.open_(b, url, '1366', st, hsh='practice')
            await pg.wait_for_selector('#main .CodeMirror')
            await pg.evaluate("document.querySelectorAll('.tbl').forEach(d => d.open = true)")
            got = await pg.evaluate("t => { const d = [...document.querySelectorAll('.tbl')].find(x => x.querySelector('summary span:not(.used)').textContent === t); if (!d) return null; const s = [...d.querySelectorAll('.cols span')].map(x => x.textContent), o = {}; for (let i = 0; i < s.length; i += 2) o[s[i]] = s[i + 1]; return o; }", table)
            if got is None:
                await pg.evaluate("document.querySelector('#refBtn, [data-v=reference], #bnav button[data-b=reference]')?.click()"); await pg.wait_for_timeout(500)
            H.check(got == T[ds][table.strip('[]')], f'{ds} {table}: {got}')
            H.check(not pg.errs, f'{ds}: no errors {pg.errs}'); await pg.context.close()
        await b.close()

with H.app_url() as u: asyncio.run(main(u))
print(f'{len(H.fails)} failures'); sys.exit(1 if H.fails else 0)
