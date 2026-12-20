"""Check that beginners can open a worked example before entering an answer."""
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
                if SHOTS and lesson['id'].startswith('fq-01'):
                    Path(SHOTS).mkdir(parents=True, exist_ok=True)
                    await page.screenshot(path=Path(SHOTS) / f'first-query-example-{width}.png')
                await details.locator('summary').click()
                await expect(details.locator('.lmd')).to_be_hidden()
                await page.locator('#learnv .mto' if width < 500 else '#railTestOut').click()
                await expect(page.locator('#lstepper')).to_contain_text('Test out')
                await expect(page.locator('.task-example, .task-coach')).to_have_count(0)
                print(f'PASS {width}px {lesson["id"]}')
            await page.close()
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
