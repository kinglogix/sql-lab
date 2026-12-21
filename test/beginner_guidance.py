"""Check that beginners can use the table guide and open worked examples."""
import asyncio
import json
import os
from pathlib import Path

from playwright.async_api import async_playwright, expect

import ac
from smoke import FAKE


ROOT = Path(__file__).resolve().parents[1]
ac.P = str(ROOT / 'dl') + '/'
SHOTS = os.environ.get('BEGINNER_SHOTS')
URL = os.environ.get('LESSON_URL', 'http://localhost:8765/index.html')


async def screenshot(page, width, name):
    if SHOTS:
        Path(SHOTS).mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=Path(SHOTS) / f'{name}-{width}.png')


async def check_table_guide(page, width):
    await page.get_by_role('button', name='Task 3', exact=True).click()
    card = page.locator('#learnv .tcard')
    guide = card.locator('.pdata')
    await expect(guide.get_by_text('Northwind tables', exact=True)).to_be_visible()
    await expect(guide.locator('thead th')).to_have_text(['What you need', 'Table name'])
    await expect(guide.locator('tbody tr')).to_have_count(3)
    await expect(guide.locator('tbody tr > :last-child')).to_have_text(['Shippers', 'Categories', 'Customers'])
    assert await guide.evaluate('''guide => {
        const table = guide.querySelector('table');
        const frame = table.parentElement;
        return frame.scrollWidth <= frame.clientWidth + 1 &&
            table.getBoundingClientRect().right <= innerWidth;
    }'''), 'Table guide overflows horizontally'
    blank = card.get_by_placeholder('Table name', exact=True)
    await expect(blank).to_be_visible()
    await expect(blank).to_have_value('')
    await screenshot(page, width, 'task-3-table-guide')

    await blank.fill('Shippers')
    await page.get_by_role('button', name='Check', exact=True).click()
    await expect(card.locator('.fb.no')).to_contain_text('Not yet')
    await expect(guide).to_be_visible()
    await expect(blank).to_be_enabled()
    retry = page.get_by_role('button', name='Check again', exact=True)
    await expect(retry).to_be_visible()
    await blank.fill('dbo.Categories')
    await retry.click()
    await expect(card.locator('.fb.no')).to_contain_text('already includes')
    await expect(card.locator('.fb.no table')).to_have_count(0)
    await page.wait_for_timeout(400)
    await screenshot(page, width, 'task-3-retry')
    await blank.fill('Categories')
    await retry.click()
    await expect(card.locator('.fb.ok')).to_contain_text('Correct')
    await expect(card.locator('.fb.ok tbody tr')).to_have_count(8)
    await screenshot(page, width, 'task-3-categories-result')

    await page.get_by_role('button', name='Next task →', exact=True).click()
    await expect(card.get_by_role('button', name='Task 4', exact=True)).to_have_attribute('aria-current', 'step')
    await card.locator('.task-example summary').click()
    reminder = card.locator('.task-example .lmd')
    await expect(reminder).to_be_visible()
    await expect(reminder).to_contain_text('*')
    await expect(reminder).to_contain_text('every column')
    await screenshot(page, width, 'task-4-star-guide')
    await card.locator('input.blank').fill('*')
    await page.get_by_role('button', name='Check', exact=True).click()
    await expect(card.locator('.fb.ok')).to_contain_text('Correct')
    await page.get_by_role('button', name='Next task →', exact=True).click()
    await expect(card.get_by_role('button', name='Task 5', exact=True)).to_have_attribute('aria-current', 'step')
    await expect(card.locator('.task.t-write')).to_contain_text('Customers')
    editor = card.locator('.CodeMirror')
    await expect(editor).to_be_visible()
    assert await editor.evaluate('node => node.CodeMirror.getValue()') == ''
    await screenshot(page, width, 'task-5-blank-editor')


async def main():
    lessons = sorted((ROOT / 'site/learn').glob('fq-0*.json'))
    assert len(lessons) == 4
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        for width in (390, 1280):
            page = await browser.new_page(viewport={'width': width, 'height': 844},
                                          is_mobile=width < 500, has_touch=width < 500)
            await page.route('https://cdn.jsdelivr.net/**', ac.route)
            await page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
            await page.add_init_script(FAKE)
            for path in lessons:
                lesson = json.loads(path.read_text())
                tasks = lesson['steps'][2]['blocks']
                example_index = next(i for i, task in enumerate(tasks) if task.get('example'))
                assert any(task.get('coach') for task in tasks)
                assert tasks[-1]['type'] == 'write' and not tasks[-1].get('coach')
                await page.goto(URL + '#learn-' + lesson['id'])
                if lesson['id'] == 'fq-01-what-is-a-table':
                    await expect(page.locator('#learnv')).to_contain_text('relational database')
                    await expect(page.locator('#learnv')).to_contain_text('ShipVia')
                    await page.locator('#lstepper li').nth(1).get_by_role('button').click()
                    first = page.locator('#learnv .lex').first
                    await first.get_by_role('button', name='Run ▶').click()
                    await expect(first.locator('.lresults th')).to_have_text(['CompanyName', 'Phone'])
                    await expect(first.locator('.lresults tbody tr')).to_have_count(3)
                    await first.locator('.CodeMirror').evaluate(
                        r"node => node.CodeMirror.setValue('SELECT Phone\nFROM dbo.Shippers;')")
                    await first.get_by_role('button', name='Run ▶').click()
                    await expect(first.locator('.lresults th')).to_have_text(['Phone'])
                await page.locator('#lstepper li').nth(2).get_by_role('button').click()
                await page.get_by_role('button', name=f'Task {example_index + 1}', exact=True).click()
                details = page.locator('.task-example')
                await expect(details).to_be_visible()
                await expect(details.locator('.lmd')).to_be_hidden()
                await details.locator('summary').click()
                await expect(details.locator('.lmd')).to_be_visible()
                await expect(page.locator('#learnv .fb')).to_be_hidden()
                if lesson['id'].startswith('fq-01'):
                    await screenshot(page, width, 'first-query-example')
                await details.locator('summary').click()
                await expect(details.locator('.lmd')).to_be_hidden()
                if lesson['id'] == 'fq-01-what-is-a-table':
                    await check_table_guide(page, width)
                await page.locator('#learnv .mto' if width < 500 else '#railTestOut').click()
                await expect(page.locator('#lstepper')).to_contain_text('Test out')
                await expect(page.locator('.task-example, .task-coach')).to_have_count(0)
                print(f'PASS {width}px {lesson["id"]}')
            await page.close()
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
