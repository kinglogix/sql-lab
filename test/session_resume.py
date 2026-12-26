"""Cold reopen of an unfinished five-minute session on desktop and phone.

Serve site/ on port 8765 or set BASE to the built app URL. Set SHOTS=1
to capture the Home Resume card in /tmp/resume-{desktop,phone}.png.
"""

import asyncio
import json
import os
import re
from pathlib import Path

from playwright.async_api import async_playwright, expect


ROOT = Path(__file__).resolve().parents[1]
URL = os.environ.get('BASE', 'http://localhost:8765/index.html')
SHOTS = os.environ.get('SHOTS') == '1'
VENDOR = ROOT / 'docs' / 'vendor'
CM = "document.querySelector('.CodeMirror').CodeMirror"
DRAFT = "-- Working on this query\nSELECT CustomerID,\n       CompanyName\nFROM dbo.Customers\n"
EXERCISES = {
    exercise['id']: exercise
    for exercise in json.loads((ROOT / 'site' / 'questions.json').read_text())['exercises']
}
FIRST_REVIEW = '1.1'
LAST_REVIEW = '1.2'
SEED = {
    'nwlab.userName': 'Kennis',
    'nwlab.askedName': True,
    'nwlab.theme': 'day',
    'nwlab.cur': '1.3',
    'nwlab.progress': {item: 'done' for item in (FIRST_REVIEW, LAST_REVIEW)},
    'nwlab.review': {
        item: {'solvedAt': '2020-01-01', 'reviews': 1, 'nextDue': '2020-01-03'}
        for item in (FIRST_REVIEW, LAST_REVIEW)
    },
}


async def vendor_route(route):
    filename = route.request.url.rsplit('/', 1)[-1]
    if filename == 'sql.js':
        filename = 'cm-sql.js'
    file = VENDOR / filename
    if file.is_file():
        await route.fulfill(path=file, content_type='application/javascript')
    else:
        await route.continue_()


async def open_page(context, errors, seed=False):
    page = await context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    if seed:
        await page.add_init_script(f"""
            for (const [key, value] of Object.entries({json.dumps(SEED)})) {{
                localStorage.setItem(key, JSON.stringify(value));
            }}
        """)
    await page.goto(URL)
    await expect(page.locator('#home')).to_be_visible()
    await expect(page.locator('#home .hpill')).to_be_attached()   # beside today's question a phone keeps it on Practice
    return page


async def stored(page, key):
    return await page.evaluate('key => JSON.parse(localStorage.getItem(key))', f'nwlab.{key}')


async def served(page, item):
    """The question shown for a due item: itself, or a cousin labelled with it."""
    cousin = page.locator('#qcousin')
    if await cousin.is_visible():
        await expect(cousin).to_contain_text(f'A cousin of {item}')
        return await page.locator('#qid').inner_text()
    await expect(page.locator('#qid')).to_have_text(item)
    return item


async def solve_review(page, item):
    await expect(page.locator('#qsPos')).to_be_visible()
    sql = EXERCISES[await served(page, item)]['queries'][0]['tsql']
    await page.evaluate(f'sql => {CM}.setValue(sql)', sql)
    await page.locator('#checkBtn').click()
    await expect(page.locator('#status.pass')).to_be_visible()


async def next_q(pg):   # phones: the docked main button becomes the way on and the status button is hidden
    want = (await pg.text_content('#status .nextq')).strip()
    if await pg.is_visible('#status .nextq'): return await pg.click('#status .nextq')
    await pg.wait_for_timeout(450); assert (await pg.text_content('#checkBtn')).strip() == want, want
    await pg.click('#checkBtn')


async def interrupted_session(browser, viewport, name, stop=False):
    context = await browser.new_context(**viewport)
    errors = []
    try:
        await context.clock.set_fixed_time('2026-12-14T10:00:00')   # a short-session day: on other days the row is a real request
        await context.route('https://cdn.jsdelivr.net/**', vendor_route)
        await context.route('https://fonts.googleapis.com/**', lambda route: route.fulfill(content_type='text/css', body=''))
        page = await open_page(context, errors, seed=True)
        await expect(page.locator('#wuBtn')).to_have_text('Warm-up · 2 due')
        await page.evaluate('window.__sqlLabQuick()')
        await expect(page.locator('#qsPos')).to_have_text('1 of 3')
        await solve_review(page, FIRST_REVIEW)
        review_after_first = await stored(page, 'review')
        assert review_after_first[FIRST_REVIEW]['reviews'] == 2, review_after_first
        assert review_after_first[LAST_REVIEW] == SEED['nwlab.review'][LAST_REVIEW]

        await next_q(page)
        await expect(page.locator('#qsPos')).to_have_text('2 of 3')
        item = await page.locator('#qid').inner_text()
        assert item not in (FIRST_REVIEW, LAST_REVIEW), item
        draft = DRAFT
        await page.evaluate(f'sql => {CM}.setValue(sql)', draft)
        await page.wait_for_function(
            "([id, draft]) => JSON.parse(localStorage.getItem('nwlab.drafts'))?.[id] === draft",
            arg=[item, draft],
        )
        assert (await stored(page, 'place'))['quick']['session']['i'] == 1
        await page.close()

        page = await open_page(context, errors)
        await expect(page.locator('#qsBtn')).to_have_text('Resume 5 min · 2 of 3')
        await expect(page.locator('#qsBtn')).to_have_attribute('title', re.compile('1 done so far'))
        assert await stored(page, 'review') == review_after_first
        if SHOTS and not stop:
            await page.evaluate('document.fonts.ready')
            await page.locator('#qsBtn').scroll_into_view_if_needed()
            await page.screenshot(path=f'/tmp/resume-{name}.png')

        # Leaving Home before resuming also preserves the interrupted session.
        await page.close()
        page = await open_page(context, errors)
        await expect(page.locator('#qsBtn')).to_have_text('Resume 5 min · 2 of 3')
        if stop:
            # An edit to the same question in regular Practice takes precedence.
            await page.evaluate("location.hash = 'practice'")
            await expect(page.locator('#qid')).to_have_text(item)
            draft += '-- newer practice edit'
            await page.evaluate(f'sql => {CM}.setValue(sql)', draft)
            await page.goto('about:blank')
            await page.goto(URL)
            await expect(page.locator('.resumenote')).to_be_visible()
            assert await page.evaluate(f'{CM}.getValue()') == draft
            await page.locator('.resumenote button').click()
            await expect(page.locator('#qsBtn')).to_have_text('Resume 5 min · 2 of 3')
        await page.locator('#qsBtn').click()
        await expect(page.locator('#qsPos')).to_have_text('2 of 3')
        await expect(page.locator('#qid')).to_have_text(item)
        assert await page.evaluate(f'{CM}.getValue()') == draft
        dots = page.locator('#wustrip .wdots i')
        await expect(dots.nth(0)).to_have_class('pass')
        await expect(dots.nth(1)).to_have_class('cur')

        if stop:
            await page.locator('#wuExit').click()
            await expect(page.locator('#qsDoneTitle')).to_have_text(re.compile(r'^1 done in '))
            expected_review = review_after_first
        else:
            await page.locator('#wuSkip').click()
            await expect(page.locator('#qsPos')).to_have_text('3 of 3')
            await expect(dots.nth(1)).to_have_class('skip')
            await solve_review(page, LAST_REVIEW)
            expected_review = await stored(page, 'review')
            assert expected_review[FIRST_REVIEW] == review_after_first[FIRST_REVIEW]
            assert expected_review[LAST_REVIEW]['reviews'] == 2, expected_review

            # Rechecking an already passed review after reopening must not reschedule it.
            await page.close()
            page = await open_page(context, errors)
            await expect(page.locator('#qsBtn')).to_have_text('Resume 5 min · 3 of 3')
            await page.locator('#qsBtn').click()
            last = await served(page, LAST_REVIEW)
            await expect(page.locator('#wustrip .wdots i').nth(1)).to_have_class('skip')
            await expect(page.locator('#wustrip .wdots i').nth(2)).to_have_class('pass')
            await expect(page.locator('#status .nextq')).to_have_text('Finish')
            assert await page.evaluate(f'{CM}.getValue()') == EXERCISES[last]['queries'][0]['tsql']
            await page.locator('#checkBtn').click()
            await expect(page.locator('#status.pass')).to_be_visible()
            assert await stored(page, 'review') == expected_review
            await next_q(page)
            await expect(page.locator('#qsDoneTitle')).to_have_text(re.compile(r'^2 done in '))

        await page.locator('#qsHome').click()
        row = 'Warm-up · 1 due' if stop else 'Got 5 minutes? Practice a little'
        await expect(page.locator('#home .hpill')).to_have_text(row)
        await page.close()
        page = await open_page(context, errors)
        await expect(page.locator('#home .hpill')).to_have_text(row)
        assert await stored(page, 'review') == expected_review
        assert not errors, errors
        print(f"PASS {name} cold resume and {'stop' if stop else 'finish'}")
    finally:
        await context.close()


async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        for name, viewport in (
            ('desktop', {'viewport': {'width': 1300, 'height': 850}}),
            ('phone', {'viewport': {'width': 412, 'height': 915}, 'has_touch': True, 'is_mobile': True}),
        ):
            await interrupted_session(browser, viewport, name)
            await interrupted_session(browser, viewport, name, stop=True)
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
