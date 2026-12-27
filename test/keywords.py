"""The editor colors the join and stacking words like the other SQL keywords.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/keywords.py"""
import asyncio, sys
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER

WORDS = ['SELECT', 'LEFT', 'INNER', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'UNION', 'ALL', 'EXCEPT', 'INTERSECT', 'JOIN']

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            pg = await open_(b, url, '412', LEARNER, 'home', 'day')
            got = await pg.evaluate("""words => words.filter(w => {
              const mode = CodeMirror.getMode({}, 'text/x-mssql'), s = new CodeMirror.StringStream(w), st = CodeMirror.startState(mode);
              return mode.token(s, st) !== 'keyword'; })""", WORDS)
            check(not got, f'colored as keywords, missing: {got}')
            check(not pg.errs, f'no page errors {pg.errs[:2]}')
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())
