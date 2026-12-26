"""Exercise placement recovery against the normal site build served on port 8765."""
import asyncio
import json
import os
from pathlib import Path

from playwright.async_api import async_playwright, expect
from first_run import past_first_query

ROOT = Path(__file__).resolve().parents[1]
APP = os.environ.get('SQL_LAB_SITE_URL', 'http://localhost:8765/index.html')
VENDOR = ROOT / 'docs/vendor'
CARDS = {
    card['id']: card
    for card in json.loads((ROOT / 'site/learn/cards/placement.json').read_text())['cards']
}


async def cdn(route):
    name = route.request.url.rsplit('/', 1)[-1]
    local = VENDOR / ('cm-sql.js' if name == 'sql.js' else name)
    if local.is_file():
        await route.fulfill(path=local)
    else:
        await route.abort()


async def saved(page, key):
    return await page.evaluate("key => JSON.parse(localStorage.getItem('nwlab.' + key))", key)


async def pick(page, right):
    attempt = await saved(page, 'placement.session')
    card = CARDS[attempt['ids'][attempt['i']]]
    kind = card['kind']
    options = card['lines'] if kind == 'bug' else card['options']
    index = card['answer'] if right else (card['answer'] + 1) % len(options)
    if kind == 'bug':
        choice = page.locator('.ckline').nth(index)
    elif kind == 'predict':
        choice = page.locator('.ckopt').nth(index)
    else:
        choice = page.locator(f'.ckopt[data-k="{index}"]')
    await choice.click()
    await expect(page.locator('#plNext')).to_be_enabled()


async def advance(page, right):
    await pick(page, right)
    await page.locator('#plNext').click()


async def redo(page):
    await page.locator('#setBtn').click(); await page.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)")
    await page.locator('#redoPlacement').click()
    await expect(page.locator('.ckcard')).to_be_visible()


async def recommend(page):
    for right in (True, True, False, False):
        await advance(page, right)
    await expect(page.locator('#plTitle')).to_be_visible()


async def prove(page):   # past the first stop, the furthest claim gets one written query before Continue
    top = (await saved(page, 'placement.session'))['pl']['result']['proof']
    await page.locator('#plSql .CodeMirror').wait_for()
    await page.evaluate("id => document.querySelector('#plSql .CodeMirror').CodeMirror.setValue(window.__t('PL_PROOF')[id][2])", top)
    await page.locator('#plCheck').click()


async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        page = await browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        await page.route('https://cdn.jsdelivr.net/**', cdn)

        async def peek(r):   # lets the test read the proof query's reference solution
            res = await r.fetch(); html = await res.text()
            await r.fulfill(response=res, body=html.replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1))
        await page.route('**/index.html*', peek)
        await page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
        await page.add_init_script("""(() => {
            if (!sessionStorage.getItem('placementFixture')) {
                sessionStorage.setItem('placementFixture', 'true');
                localStorage.setItem('nwlab.userName', JSON.stringify('Sam'));
                localStorage.setItem('nwlab.askedName', 'true');
                localStorage.setItem('nwlab.tools', '[]');
                localStorage.setItem('nwlab.worldAsked', 'true');
            }
            window.placementMarkWrites = 0;
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function (key, value) {
                if (['nwlab.placement', 'nwlab.learn', 'nwlab.learnTopics', 'nwlab.learnStops'].includes(key)) {
                    window.placementMarkWrites++;
                }
                write.call(this, key, value);
            };
        })()""")
        await page.goto(f'{APP}#home')
        await past_first_query(page)
        await page.locator('#lv-some').click()
        await expect(page.locator('.ckcard')).to_be_visible()

        await advance(page, True)
        await pick(page, False)
        await page.locator('.ckclose').click()
        resume = page.locator('#resumePlacement')
        await expect(resume).to_be_visible()
        attempt = await saved(page, 'placement.session')
        assert attempt['i'] == 1 and attempt['res'] == ['got']

        # A previously saved placement in the quick-card slot must survive opening another deck first.
        await page.evaluate("localStorage.removeItem('nwlab.placement.session')")
        await page.reload()  # Boot the new build with only the legacy saved attempt.
        # Opening another deck leaves the placement attempt available from Home.
        await page.goto(f'{APP}#cards-window-functions')
        await expect(page.locator('.ckcard')).to_be_visible()
        assert (await saved(page, 'cards.session'))['topic'] == 'window-functions'
        await page.goto(f'{APP}#home')
        await resume.click()
        await expect(page.locator('#plNext')).to_be_disabled()
        assert await saved(page, 'placement.session') == attempt

        for right in (True, False, False):
            await advance(page, right)
        title = page.locator('#plTitle')
        await expect(title).to_be_visible()
        recommendation = await title.text_content()
        marks = await saved(page, 'placement')
        assert len(marks['tested']) == 2
        assert (await saved(page, 'cards.session'))['topic'] == 'window-functions'

        await page.reload()
        await expect(title).to_have_text(recommendation)
        await expect(page.locator('#plProof')).to_be_visible()   # the unanswered query survives a reload
        await expect(page.locator('#plContinue')).to_have_count(0)
        await expect(page.locator('#plReview')).to_be_visible()
        assert await page.evaluate('window.placementMarkWrites') == 0
        await page.locator('.ckclose').click()
        await resume.click()
        await expect(title).to_have_text(recommendation)
        assert await page.evaluate('window.placementMarkWrites') == 0
        await prove(page)
        await expect(page.locator('#plContinue')).to_be_visible()
        assert await saved(page, 'placement') == marks
        await page.locator('#plContinue').click()
        await expect(resume).to_have_count(0)
        assert await saved(page, 'placement') == marks
        assert await saved(page, 'placement.session') is None

        await redo(page)
        await recommend(page)
        await page.reload()
        await page.locator('#plReview').click()
        await expect(resume).to_have_count(0)
        assert (await saved(page, 'placement'))['tested'] == []
        assert not await saved(page, 'learnTopics') and not await saved(page, 'learnStops')
        assert await saved(page, 'placement.session') is None

        await redo(page)
        await recommend(page)
        pending = await saved(page, 'placement.session')
        await page.locator('.ckclose').click()
        await redo(page)
        fresh = await saved(page, 'placement.session')
        assert fresh['pl']['attempt'] != pending['pl']['attempt']
        assert fresh['i'] == 0 and fresh['res'] == [] and 'result' not in fresh['pl']
        await advance(page, False)
        await advance(page, False)
        await expect(title).to_be_visible()
        assert (await saved(page, 'placement'))['tested'] == []
        assert not await saved(page, 'learnTopics') and not await saved(page, 'learnStops')
        assert not errors, errors
        await browser.close()
    print('PASS placement recovery, review, and retake')


if __name__ == '__main__':
    asyncio.run(main())
