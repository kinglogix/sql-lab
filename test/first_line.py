"""Check a real first tap in Practice at the Gate 1B viewport sizes."""
import asyncio
import os

from playwright.async_api import async_playwright

from ac import route

URL = os.getenv('SQL_LAB_TEST_URL', 'http://localhost:8765/index.html')
EDITOR = '#main .CodeMirror'
STARTER_D1 = '-- Tables you need: Customers, Orders\n\n'


async def check_first_line(browser, width, height, *, from_home=False, d1=False):
    mobile = width <= 760
    touch = width < 1000
    page = await browser.new_page(
        viewport={'width': width, 'height': height}, is_mobile=touch, has_touch=touch
    )
    await page.route('https://cdn.jsdelivr.net/**', route)
    if d1:
        # D1 has a wrapped starter comment and reproduced the short-phone obstruction.
        await page.add_init_script("localStorage.setItem('nwlab.cur', JSON.stringify('D1'))")
    try:
        await page.goto(URL + ('#home' if from_home else '#practice'), wait_until='domcontentloaded')
        if from_home:
            await page.locator('#app.v-home').wait_for()
            await page.locator('#bnav [data-b="practice"]').tap()
            await page.locator('#drillGo').tap()
        editor = page.locator(EDITOR)
        await editor.wait_for()
        await page.evaluate('document.fonts.ready')
        # Let the Practice view refresh CodeMirror and finish its initial layout.
        await page.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        geom = await editor.evaluate("""editor => {
            const cm = editor.CodeMirror, line = cm.charCoords({line: cm.lastLine(), ch: 0}, 'window');
            const x = line.left + 8, y = (line.top + line.bottom) / 2;
            const actions = document.querySelector('#runset').getBoundingClientRect();
            const prompt = document.querySelector('#qprompt').getBoundingClientRect();
            const top = document.querySelector('header').getBoundingClientRect().bottom;
            return {
                value: cm.getValue(), focus: cm.hasFocus(), scroll: document.querySelector('#main').scrollTop,
                promptVisible: prompt.top >= top && prompt.bottom <= (actions.top || innerHeight),
                lineClear: line.bottom <= (matchMedia('(max-width:760px)').matches ? actions.top : innerHeight),
                hit: editor.contains(document.elementFromPoint(x, y)), x, y
            };
        }""")
        assert geom['value'].startswith('-- ') and geom['value'].endswith('\n\n'), geom
        if d1:
            assert geom['value'] == STARTER_D1, geom
        assert not geom['focus'], geom
        assert geom['lineClear'] and geom['hit'], geom
        if mobile:
            assert geom['promptVisible'], geom
        if width >= 390:
            assert geom['scroll'] == 0, geom
        if touch:
            await page.touchscreen.tap(geom['x'], geom['y'])
        else:
            await page.mouse.click(geom['x'], geom['y'])
        await page.keyboard.type('SELECT C')
        after = await editor.evaluate('editor => editor.CodeMirror.getValue()')
        assert after == geom['value'] + 'SELECT C', after
        print(f'{width}×{height} from {"Home" if from_home else "#practice"}: {after.splitlines()[0]}')
    finally:
        await page.close()


async def check_saved_draft(browser):
    page = await browser.new_page(viewport={'width': 360, 'height': 640}, is_mobile=True, has_touch=True)
    await page.route('https://cdn.jsdelivr.net/**', route)
    draft = STARTER_D1 + 'SELECT CustomerID'
    await page.add_init_script(
        "localStorage.setItem('nwlab.cur', JSON.stringify('D1'));"
        f"localStorage.setItem('nwlab.drafts', JSON.stringify({{'D1': {draft!r}}}));"
    )
    try:
        await page.goto(URL + '#practice', wait_until='domcontentloaded')
        editor = page.locator(EDITOR)
        await editor.wait_for()
        await page.evaluate('document.fonts.ready')
        await page.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        assert await editor.evaluate('editor => editor.CodeMirror.getValue()') == draft
        assert await page.locator('#main').evaluate('main => main.scrollTop') == 0
    finally:
        await page.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for width, height in [(360, 640), (390, 844), (412, 915), (884, 1104), (1440, 900)]:
            await check_first_line(browser, width, height, d1=True)
        await check_first_line(browser, 360, 640)
        await check_first_line(browser, 360, 640, from_home=True)
        await check_saved_draft(browser)
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
