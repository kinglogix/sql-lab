"""Exercise the SQL-free introduction and its handoff to the first query."""
import asyncio
import os
from pathlib import Path

from playwright.async_api import async_playwright, expect

from beginner_guidance import ac, FAKE, URL


async def exercise(browser, width):
    page = await browser.new_page(viewport={'width': width, 'height': 844},
                                  is_mobile=width < 500, has_touch=width < 500)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    await page.route('https://cdn.jsdelivr.net/**', ac.route)
    await page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
    await page.add_init_script(FAKE)
    await page.goto(URL + '#path')
    await page.get_by_role('button', name='Before your first query').click()
    activity = page.locator('.data-start')
    await expect(activity.get_by_role('heading')).to_have_text('Turn an event into data')
    await expect(activity.get_by_role('button', name='Continue', exact=True)).to_be_disabled()
    for order in ('10249', '10251'):
        await activity.get_by_role('button', name=f'Record order {order}').click()
    await expect(activity.locator('tbody tr')).to_have_count(2)
    await activity.get_by_role('button', name='Continue', exact=True).click()
    await page.reload()
    await expect(activity.get_by_role('heading')).to_have_text('Connect two tables')
    await activity.get_by_role('button', name='Federal Shipping').click()
    await expect(activity.get_by_role('button', name='Continue', exact=True)).to_be_disabled()
    await activity.get_by_role('button', name='Speedy Express').click()
    await expect(activity.get_by_role('status')).to_contain_text('relational database')
    await activity.get_by_role('button', name='Continue', exact=True).click()
    await activity.get_by_role('combobox', name='Source table').select_option('Orders')
    await expect(activity.get_by_role('status')).to_contain_text('Try the table')
    await activity.get_by_role('combobox', name='Source table').select_option('Shippers')
    await activity.get_by_role('checkbox', name='Company name').check()
    await activity.get_by_role('checkbox', name='Phone').check()
    shots = os.environ.get('DATA_START_SHOTS')
    if shots:
        Path(shots).mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=Path(shots) / f'contact-list-{width}.png')
    rows = await activity.locator('tbody tr').all_inner_texts()
    assert len(rows) == 3
    await expect(activity.locator('.CodeMirror')).to_have_count(0)
    await activity.get_by_role('button', name='See this list in SQL').click()
    query = page.locator('#learnv .lex').first
    await query.get_by_role('button', name='Run ▶').click()
    await expect(query.locator('.lresults th')).to_have_text(['CompanyName','Phone'])
    result = await query.locator('.lresults tbody tr').all_inner_texts()
    assert [row.split() for row in rows] == [row.split() for row in result]
    await page.goto(URL + '#before-first-query')
    await activity.get_by_role('button', name='Skip to first query').click()
    await expect(page.locator('#lstepper')).to_be_visible()
    assert not errors, errors
    await page.close()
    print(f'PASS data activities and SQL handoff at {width}px')


async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        for width in (390, 1280):
            await exercise(browser, width)
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
