"""The opening chapter in the standalone app: one story in the shop, five beats, something to do on each.

Walks the whole path by taps from a fresh install, then wrong answers, Show me, Back, reload mid-beat,
saved state from the old chapter, the done screen and revisiting from the Path.
Set DATA_START_URL to use an already served standalone build and DATA_START_SHOTS
to save screenshots. With no URL override, serve dist/app on a free port.
"""
import asyncio
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from threading import Thread

from playwright.async_api import async_playwright, expect
from first_run import past_first_query


ROOT = Path(__file__).resolve().parents[1]
VIEWPORTS = [('compact', 360, 740), ('phone', 412, 915), ('unfolded', 884, 1104), ('desktop', 1440, 900)]   # apply.py and report_edges.py use these
SHOTS = os.environ.get('DATA_START_SHOTS')
# name, width, height, theme, reduced motion
RUNS = [('360', 360, 740, 'day', False), ('360n', 360, 740, 'night', True), ('412', 412, 915, 'night', False),
        ('716', 716, 940, 'day', False), ('716n', 716, 940, 'night', False), ('884', 884, 1104, 'day', False), ('1366', 1366, 900, 'day', True)]
ONE = 'SELECT ProductName, UnitPrice\nFROM dbo.Products'
THREE = ONE + '\nORDER BY UnitPrice DESC'
LEARNER = dict(userName='Sam', askedName=True, level='new', firstQuery='done', worldAsked=True)
TITLES = ['Just the prices.', 'What does Chang cost?', "What's the priciest thing here?", 'Who makes it?', 'Your turn.']


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, _format, *_args):
        pass


@contextmanager
def standalone_url():
    url = os.environ.get('DATA_START_URL')
    if url:
        yield url
        return
    root = ROOT / 'dist' / 'app'
    assert (root / 'index.html').is_file(), f'Build the standalone app at {root} first'
    handler = partial(QuietHandler, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/index.html'
        finally:
            server.shutdown()
            thread.join()


async def open_(browser, url, width=412, height=915, theme='day', reduced=False, state=None, hsh='home'):
    context = await browser.new_context(viewport={'width': width, 'height': height}, is_mobile=width < 700,
                                        has_touch=width < 900, service_workers='block',
                                        reduced_motion='reduce' if reduced else 'no-preference')
    data = dict(state or {}, theme=theme)
    await context.add_init_script("if (!sessionStorage.ds) { sessionStorage.ds = 1; const s = %s; for (const k in s) localStorage.setItem('nwlab.' + k, JSON.stringify(s[k])); }" % json.dumps(data))
    page = await context.new_page()
    page.errors = []
    page.touch = width < 900
    page.on('pageerror', lambda error: page.errors.append(str(error)))
    await page.goto(url + '#' + hsh)
    return page


async def close(page):
    assert not page.errors, page.errors
    await page.context.close()


async def press(page, locator):
    await (locator.tap() if page.touch else locator.click())
    await page.wait_for_timeout(120)


def action(page, name):
    return page.locator(f'#chapterLive [data-chapter-action="{name}"]')


async def key(page, text):
    index = await page.evaluate("""t => [...document.querySelectorAll('#chapterLive .keybar:not([hidden]) .kk')]
        .findIndex(e => (e.dataset.text || e.textContent).trim() === t)""", text)
    assert index >= 0, f'no key {text!r}'
    await press(page, page.locator('#chapterLive .keybar:not([hidden]) .kk').nth(index))


async def value(page):
    return await page.evaluate("document.querySelector('#chapterLive .CodeMirror').CodeMirror.getValue()")


async def set_value(page, sql):
    await page.evaluate("s => document.querySelector('#chapterLive .CodeMirror').CodeMirror.setValue(s)", sql)


async def glow(page):
    return await page.evaluate("[...document.querySelectorAll('.fqnext')].map(e => e.id || (e.dataset.text || e.textContent).trim())")


async def saved(page):
    return await page.evaluate("JSON.parse(localStorage.getItem('nwlab.dataChapter'))")


async def beat(page, number):
    box = page.locator(f'#chapterLive[data-scene="{number}"]')
    await expect(box.get_by_role('heading', name=TITLES[number - 1], exact=True)).to_be_visible()
    await expect(box.locator('.CodeMirror')).to_have_count(1)
    await expect(box.get_by_role('img', name=f'Beat {number} of 5')).to_be_visible()
    await expect(box.locator('.fqroom .sky')).to_have_count(1)
    await expect(page.locator('#bnav')).to_be_hidden()
    words = len((await box.locator('h1').inner_text() + ' ' + await box.locator('.chask').inner_text()).split())
    assert words <= 30, f'beat {number}: {words} words before acting'
    assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'sideways scroll'
    return box


async def heading(page, selector):
    """font, weight and size: one heading style on every first-run screen"""
    return await page.locator(selector).evaluate("e => { const c = getComputedStyle(e); return [c.fontFamily.split(',')[0], c.fontWeight, c.fontSize]; }")


async def number_side(page):
    return await page.evaluate("""[...new Set([...document.querySelectorAll('#chapterLive .grid td.num')]
        .map(td => getComputedStyle(td.querySelector('.chcell') || td).textAlign))]""")


async def in_reach(page, locator):
    """On screen without scrolling by hand, and nothing on top of it."""
    await page.wait_for_timeout(500)
    assert await locator.evaluate("""e => { const r = e.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.top >= 0 && r.bottom <= innerHeight + 1 && e.contains(hit); }""")


async def screenshot(page, device, name):
    if SHOTS:
        Path(SHOTS).mkdir(parents=True, exist_ok=True)
        await page.wait_for_timeout(600)
        await page.screenshot(path=Path(SHOTS) / f'{device}-{name}.png')


async def whole_path(browser, url, device, width, height, theme, reduced):
    page = await open_(browser, url, width, height, theme, reduced)
    await past_first_query(page)
    await expect(page.locator('#levelHi')).to_have_text('Nice to meet you.')
    await expect(page.locator('#nameAsk button')).to_have_count(0)
    assert await page.evaluate("(() => { const h = document.querySelector('#home'); return h.scrollHeight - h.clientHeight; })()") <= 1, 'name and level: one screen'
    await screenshot(page, device, '0-level')
    style = await heading(page, '#levelHi')
    assert style[0].strip('"') == 'Fredoka', style
    await page.locator('#welcomeName').fill('Casey')
    await press(page, page.locator('#lv-new'))
    assert await page.evaluate("JSON.parse(localStorage.getItem('nwlab.userName'))") == 'Casey', 'choosing a level saves the name'
    await expect(page).to_have_url(re.compile(r'#before-first-query$'))

    # 1. SELECT picks columns: the * is out, the glow leads, the taps land where it was
    box = await beat(page, 1)
    await expect(box.locator('h1')).to_be_focused()
    await expect(action(page, 'back')).to_have_count(0)
    assert (await value(page)).split() == ['SELECT', 'FROM', 'dbo.Products']
    await screenshot(page, device, '1a')
    assert await heading(page, '#data-chapter-title') == style, (style, await heading(page, '#data-chapter-title'))
    await expect(box.locator('.chask')).to_have_text('* means every column. This time, pick two: ProductName and UnitPrice.')
    top = (await box.locator('h1').bounding_box())['y']
    for k in ('ProductName', ',', 'UnitPrice'):
        assert await glow(page) == [k], (k, await glow(page))
        await key(page, k)
    assert (await value(page)).split() == ONE.split(), await value(page)
    assert await glow(page) == ['chRun']
    await press(page, page.locator('#chRun'))
    await expect(box.locator('.gridmeta')).to_contain_text('77 rows · 2 columns')
    await expect(box.locator('#chOut th')).to_have_text(['ProductName', 'UnitPrice'])
    await expect(box.locator('.chsay')).to_have_text('2 columns, still 77 rows. SELECT picks columns.')
    await in_reach(page, action(page, 'continue'))
    assert await number_side(page) == ['right']
    await screenshot(page, device, '1b')
    await press(page, action(page, 'continue'))

    # 2. rows and columns: a wrong cell is nudged, the right one crosses
    box = await beat(page, 2)
    await expect(action(page, 'back')).to_be_visible()
    await screenshot(page, device, '2a')
    assert await number_side(page) == ['right']
    await press(page, box.get_by_role('button', name='ProductName Chang, row Chang', exact=True))
    await expect(box.locator('.chsay')).to_have_text("That's Chang's name. Slide across to the price.")
    await press(page, box.get_by_role('button', name='UnitPrice 18, row Chai', exact=True))
    await expect(box.locator('.chsay')).to_have_text("That's the price of Chai. Find the Chang row.")
    await press(page, box.get_by_role('button', name='UnitPrice 19, row Chang', exact=True))
    await expect(box.locator('.chsay')).to_contain_text('Yes, $19. Each row is one product')
    await expect(box.locator('.chgrid td.cross.at')).to_have_text('19')
    await expect(box.locator('.chgrid td.cross')).to_have_count(4)   # the Chang row and the UnitPrice column
    assert await number_side(page) == ['right'], 'numbers stay put after a tap'
    await in_reach(page, action(page, 'continue'))
    await screenshot(page, device, '2b')
    await press(page, action(page, 'continue'))

    # 3. ORDER BY, on the query they already wrote
    box = await beat(page, 3)
    assert (await value(page)).split() == ONE.split(), 'the query carries over'
    await screenshot(page, device, '3a')
    for k in ('ORDER BY', 'UnitPrice', 'DESC'):
        assert await glow(page) == [k], (k, await glow(page))
        await key(page, k)
    await press(page, page.locator('#chRun'))
    await expect(box.locator('#chOut tbody tr').first).to_contain_text('Côte de Blaye')
    await expect(box.locator('#chOut tbody tr').first).to_contain_text('263.5')
    await expect(box.locator('.chsay')).to_have_text('Côte de Blaye, $263.50. DESC means biggest first.')
    await in_reach(page, action(page, 'continue'))
    await screenshot(page, device, '3b')
    await press(page, action(page, 'continue'))

    # 4. an ID points to another table
    box = await beat(page, 4)
    await expect(box.locator('.chsupplier')).to_have_count(0)
    await screenshot(page, device, '4a')
    await press(page, box.get_by_role('button', name='SupplierID 18, find this supplier'))
    await expect(box.locator('.chsupplier')).to_contain_text('Aux joyeux ecclésiastiques')
    await expect(box.locator('.chsupplier')).to_contain_text('Paris, France')
    await expect(box.locator('.chsay')).to_have_text('Tables point to each other with ID numbers.')
    await expect(box.locator('details.chwhy')).not_to_have_attribute('open', '')
    await in_reach(page, action(page, 'continue'))
    await screenshot(page, device, '4b')
    await press(page, action(page, 'continue'))

    # 5. on their own: blank editor, no glow, hint on request
    box = await beat(page, 5)
    assert await value(page) == ''
    assert await glow(page) == []
    await expect(box.locator('.chhint')).to_be_hidden()
    await press(page, action(page, 'hint'))
    await expect(box.locator('.chhint')).to_be_visible()
    await press(page, action(page, 'hint'))
    await screenshot(page, device, '5a')
    for k in ('SELECT', '*', 'FROM', 'dbo.', 'Categories'):
        await key(page, k)
        assert await glow(page) == []
    await press(page, page.locator('#chRun'))
    await expect(box.locator('#chOut tbody tr')).to_have_count(8)
    await expect(box.locator('.chsay')).to_have_text('8 kinds of food. You wrote that yourself.')
    await screenshot(page, device, '5b')
    await press(page, action(page, 'continue'))

    done = page.locator('.data-start[data-scene="done"]')
    await expect(done.get_by_role('heading', name='Chapter done', exact=True)).to_be_visible()
    await expect(done).to_contain_text('You picked columns, sorted by price, followed an ID and wrote one on your own.')
    await expect(done.locator('button')).to_have_count(1)
    await expect(done.locator('.sky')).to_have_count(1)
    await screenshot(page, device, '6done')
    assert await heading(page, '#data-chapter-title') == style
    assert abs((await done.locator('h1').bounding_box())['y'] - top) <= 1, 'the done heading sits where the beats have theirs'
    await press(page, done.get_by_role('button', name='Start Lesson 1', exact=True))
    await expect(page).to_have_url(re.compile(r'#learn-fq-01-what-is-a-table'))
    query = page.locator('#learnv .lex').first
    await expect(query).to_be_visible()   # Lesson 1 opens at See it
    await expect(query.locator('.CodeMirror-code')).to_contain_text('CompanyName, Phone')
    await close(page)
    print(f'PASS whole chapter by taps at {device} ({width}x{height}, {theme})', flush=True)


async def at_beat(browser, url, step, **extra):
    page = await open_(browser, url, 360, 740, state=dict(LEARNER, dataChapter=dict(v=2, step=step, done=False, wrap=False, q={}), **extra),
                       hsh='before-first-query')
    await beat(page, step + 1)
    return page


async def stuck_and_back(browser, url):
    # beat 1: a tap out of place glows Undo, and nothing else
    page = await at_beat(browser, url, 0)
    undo = page.locator('#chapterLive .fqundo')
    await expect(undo).to_be_hidden()
    await key(page, 'FROM')
    assert await glow(page) == ['Undo'], await glow(page)
    await press(page, undo)
    await page.wait_for_timeout(150)
    assert await glow(page) == ['ProductName'] and (await value(page)).split() == ['SELECT', 'FROM', 'dbo.Products'], (await glow(page), await value(page))
    await expect(undo).to_be_hidden()
    await set_value(page, 'SELECT Prod\nFROM dbo.Products')   # half a word is not off track
    await expect(undo).to_be_hidden()
    await set_value(page, '')
    assert await glow(page) == ['SELECT']
    await close(page)

    # beat 3: an old error goes as soon as the text changes, and Run stays where it is
    page = await at_beat(browser, url, 2)
    await set_value(page, ONE + '\nORDER BY UnitPrise')
    await press(page, page.locator('#chRun'))
    await expect(page.locator('#chOut .status.err')).to_be_visible()
    y = (await page.locator('#chRun').bounding_box())['y']
    await set_value(page, ONE + '\nORDER BY UnitPris')
    await expect(page.locator('#chOut .status.err')).to_be_hidden()
    assert abs((await page.locator('#chRun').bounding_box())['y'] - y) <= 1, 'Run holds still'
    await press(page, page.locator('#chRun'))
    await press(page, page.locator('#chRun'))
    await press(page, action(page, 'show'))
    await expect(page.locator('#chapterLive .chsay')).to_have_text('There it is. Press Run.')
    await expect(page.locator('#chOut .status')).to_be_hidden()
    await expect(page.locator('#chapterLive .chask')).to_have_text('Sort by price, biggest first: ORDER BY UnitPrice DESC.')
    # solved, then Continue and Back: the beat comes back solved
    await press(page, page.locator('#chRun'))
    await press(page, action(page, 'continue'))
    await press(page, action(page, 'back'))
    await beat(page, 3)
    await expect(action(page, 'continue')).to_be_visible()
    await expect(page.locator('#chOut tbody tr').first).to_contain_text('Côte de Blaye')
    await press(page, action(page, 'continue'))
    await press(page, page.get_by_role('button', name='SupplierID 18, find this supplier'))
    await press(page, action(page, 'back'))
    await press(page, action(page, 'continue'))
    await expect(page.locator('.chsupplier')).to_contain_text('Paris, France')
    await expect(action(page, 'continue')).to_be_visible()
    await close(page)

    # beat 5: a misspelt table is nudged by name, no tab is mentioned, nothing glows
    page = await at_beat(browser, url, 4)
    await set_value(page, 'SELECT * FROM dbo.Catagories')
    await press(page, page.locator('#chRun'))
    await expect(page.locator('#chOut .status.err')).to_contain_text('Did you mean Categories?')
    await expect(page.locator('#chapterLive .fqundo')).to_be_hidden()
    await close(page)
    print('PASS Undo, stale messages and Back in the chapter', flush=True)


async def misses_and_show_me(browser, url):
    # beat 1: plain-words nudges and errors, never blocked, Show me after two
    page = await at_beat(browser, url, 0)
    status = page.locator('#chapterLive .chsay')
    await set_value(page, 'SELECT * FROM dbo.Products')
    await press(page, page.locator('#chRun'))
    await expect(status).to_have_text("That's 10 columns. Keep just the name and the price.")
    await expect(action(page, 'show')).to_be_hidden()
    await set_value(page, 'SELECT ProductNam FROM dbo.Products')
    await press(page, page.locator('#chRun'))
    await expect(page.locator('#chOut .status.err')).to_contain_text('ProductNam')
    await press(page, action(page, 'show'))
    assert await value(page) == ONE
    await press(page, page.locator('#chRun'))
    await expect(action(page, 'continue')).to_be_visible()
    await expect(action(page, 'show')).to_be_hidden()
    await close(page)

    # beat 2
    page = await at_beat(browser, url, 1)
    for _ in range(2):
        await press(page, page.get_by_role('button', name='ProductName Chai, row Chai', exact=True))
    await press(page, action(page, 'show'))
    await expect(page.locator('#chapterLive .chsay')).to_contain_text('Yes, $19')
    await close(page)

    # beat 3
    page = await at_beat(browser, url, 2)
    status = page.locator('#chapterLive .chsay')
    await press(page, page.locator('#chRun'))
    await expect(status).to_have_text('Same order as before. Add ORDER BY UnitPrice DESC.')
    await set_value(page, ONE + '\nORDER BY UnitPrice')
    await press(page, page.locator('#chRun'))
    await expect(status).to_have_text('That put the cheapest first. Add DESC at the end.')
    await press(page, action(page, 'show'))
    assert await value(page) == THREE
    await press(page, page.locator('#chRun'))
    await expect(status).to_contain_text('DESC means biggest first')
    await close(page)

    # beat 4
    page = await at_beat(browser, url, 3)
    for _ in range(2):
        await press(page, page.get_by_role('button', name='ProductName Côte de Blaye', exact=True))
    await press(page, action(page, 'show'))
    await expect(page.locator('.chsupplier')).to_contain_text('Paris, France')
    await close(page)

    # beat 5: any query that returns the eight names counts
    page = await at_beat(browser, url, 4)
    status = page.locator('#chapterLive .chsay')
    await set_value(page, 'SELECT * FROM dbo.Products')
    await press(page, page.locator('#chRun'))
    await expect(status).to_have_text('That is a different table. Look in Categories.')
    await set_value(page, 'SELECT CategoryID FROM dbo.Categories')
    await press(page, page.locator('#chRun'))
    await expect(status).to_have_text('Close. Ask for the column with the names too.')
    await press(page, action(page, 'show'))
    await press(page, page.locator('#chRun'))
    await expect(status).to_have_text('8 kinds of food.')
    await press(page, action(page, 'continue'))
    await expect(page.locator('.chdone')).to_contain_text('and found the kinds of food')
    await close(page)

    page = await at_beat(browser, url, 4)
    await set_value(page, 'SELECT CategoryName, Description FROM Categories ORDER BY CategoryName DESC')
    await press(page, page.locator('#chRun'))
    await expect(action(page, 'continue')).to_be_visible()
    await close(page)
    print('PASS wrong answers, plain errors and Show me on every beat', flush=True)


async def back_reload_path(browser, url):
    page = await at_beat(browser, url, 0)
    await key(page, 'ProductName')
    await page.reload()
    await beat(page, 1)
    assert (await value(page)).split() == ['SELECT', 'ProductName', 'FROM', 'dbo.Products'], await value(page)
    assert await glow(page) == [',']
    await set_value(page, ONE)
    await press(page, page.locator('#chRun'))
    await press(page, action(page, 'continue'))
    await press(page, page.get_by_role('button', name='UnitPrice 19, row Chang', exact=True))
    await page.reload()
    await beat(page, 2)
    await expect(action(page, 'continue')).to_be_visible()   # a solved beat stays solved
    await expect(page.locator('#chapterLive .chsay')).to_contain_text('Yes, $19')
    await press(page, action(page, 'back'))
    await beat(page, 1)
    assert await value(page) == ONE
    await press(page, page.locator('#chapterLive a.data-path'))
    await expect(page).to_have_url(re.compile(r'#path'))
    await expect(page.locator('#bnav')).to_be_visible()
    await expect(page.locator('#chapterLive')).to_have_count(0)
    await expect(page.locator('body > .keybar:visible')).to_have_count(0)
    await expect(page.locator('[data-chapter-row="in progress"]:visible').first).to_be_visible()
    await press(page, page.locator('#bnav [data-b=home]'))
    await expect(page.locator('#home')).to_contain_text('About 3 minutes')
    await close(page)
    print('PASS Back, reload mid-beat and the Path link', flush=True)


async def saved_state(browser, url):
    # midway in the old chapter: the new one from beat 1
    page = await open_(browser, url, state=dict(LEARNER, dataChapter={'intro': None, 'step': 3, 'done': False}), hsh='before-first-query')
    await beat(page, 1)
    assert (await saved(page))['v'] == 2
    await close(page)
    # finished in either earlier shape stays finished, and can be revisited from the Path
    for state in (dict(dataChapter={'intro': None, 'step': 5, 'done': True, 'wrap': True}), dict(dataStart=3)):
        page = await open_(browser, url, state=dict(LEARNER, **state))
        await page.wait_for_selector('#upTitle')
        assert 'Opening chapter' not in await page.locator('#upTitle').inner_text()
        await page.goto(url + '#path')
        row = page.locator('[data-chapter-row="done, open to revisit"]:visible').first
        await press(page, row)
        await beat(page, 1)
        assert (await saved(page))['done'] is True
        await close(page)
    page = await open_(browser, url, state=dict(LEARNER, dataChapter={'step': 5, 'done': True, 'wrap': True}), hsh='before-first-query')
    await expect(page.locator('.chdone')).to_be_visible()
    await close(page)
    print('PASS saved state: old midway restarts, finished stays finished, revisit', flush=True)


async def main(url):
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        try:
            for run in RUNS:
                await whole_path(browser, url, *run)
            await stuck_and_back(browser, url)
            await misses_and_show_me(browser, url)
            await back_reload_path(browser, url)
            await saved_state(browser, url)
        finally:
            await browser.close()


if __name__ == '__main__':
    with standalone_url() as app_url:
        asyncio.run(main(app_url))
