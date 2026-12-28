"""Check the Learn footer at a phone width and folded and unfolded viewport sizes."""
import asyncio
import os
from pathlib import Path

from playwright.async_api import async_playwright, expect

import ac
from smoke import FAKE


ROOT = Path(__file__).resolve().parents[1]
ac.P = str(ROOT / 'dl') + '/'
URL = os.environ.get('LESSON_FOOTER_URL', 'http://localhost:8765/index.html')
SCREENSHOTS = os.environ.get('LESSON_FOOTER_SHOTS')


async def assert_docked(page):
    await page.wait_for_function("""() => {
      const reader = document.querySelector('#learnv').getBoundingClientRect();
      const footer = document.querySelector('#mnext').getBoundingClientRect();
      const navigation = document.querySelector('#bnav').getBoundingClientRect();
      return Math.abs(reader.bottom - footer.top) < 1 &&
             /* phones up to 780 tall give a lesson the menu's room, so the button docks to the screen's edge */
             (innerHeight <= 780 && innerWidth <= 760 ? !navigation.height && Math.abs(footer.bottom - innerHeight) < 1
               : Math.abs(footer.bottom - navigation.top) < 1 && Math.abs(navigation.bottom - innerHeight) < 1);
    }""")


async def check_footer(browser, size, width, height, theme):
    page = await browser.new_page(
        viewport={'width': width, 'height': height},
        is_mobile=True, has_touch=True, reduced_motion='reduce',
    )
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    await page.route('https://cdn.jsdelivr.net/**', ac.route)
    await page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
    await page.add_init_script(FAKE)
    await page.add_init_script(f"localStorage.setItem('nwlab.theme', JSON.stringify('{theme}'))")
    await page.goto(URL + '#learn-wf-02-partition-by')
    await page.locator('#lstepper li').nth(2).get_by_role('button').click()
    check = page.locator('#mnext button')
    await expect(check).to_have_text('Check')
    await assert_docked(page)
    prediction = page.get_by_role('spinbutton', name='Rows returned')
    await prediction.scroll_into_view_if_needed()
    field = await prediction.bounding_box()
    footer = await page.locator('#mnext').bounding_box()
    assert field['y'] + field['height'] <= footer['y']
    await assert_docked(page)
    if SCREENSHOTS:
        folder = Path(SCREENSHOTS)
        folder.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=folder / f'lesson-check-{size}-{theme}.png')
    await prediction.fill('12')
    await check.tap()
    await expect(page.locator('#learnv .fb')).to_contain_text('Right.')
    await expect(check).to_have_text('Next task →')
    await assert_docked(page)

    if size == 'phone':
        await page.get_by_role('button', name='Task 3').tap()
        editor = page.locator('#learnv .CodeMirror')
        await editor.scroll_into_view_if_needed()
        await editor.evaluate('(editor) => editor.CodeMirror.focus()')
        await expect(page.locator('#learnv #mnext button')).to_have_text('Check')
        await expect(page.locator('#bnav')).to_be_hidden()
        await page.set_viewport_size({'width': width, 'height': height - 250})
        await page.keyboard.type('SELECT 1;')
        # The keyboard view reserves the visible area for SQL and suggestions.
        await expect(page.locator(".editor-wrap.kbsnap")).to_be_visible()
        await expect(check).to_be_hidden()
        await page.evaluate('document.activeElement.blur()')
        await page.set_viewport_size({'width': width, 'height': height})
        await expect(page.locator('#bnav')).to_be_visible()
        await expect(check).to_be_in_viewport()
        await assert_docked(page)
        await check.tap()
        await expect(page.locator('#learnv .fb')).to_contain_text('Not yet.')

    assert not errors, errors
    await page.close()
    print(f'PASS Learn footer at {width} × {height} ({size}, {theme})')


async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        await check_footer(browser, 'folded', 344, 760, 'day')
        await check_footer(browser, 'phone', 390, 844, 'night')
        await check_footer(browser, 'unfolded', 720, 880, 'day')
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
