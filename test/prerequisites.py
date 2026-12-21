"""Exercise prerequisite examples and guided counts in the standalone reader."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from data_start import ROOT, standalone_url


EXAMPLES = {
    'flt-02': ['ex-filter-count'],
    'flt-04': ['ex-count-missing'],
    'sum-03': ['ex-filter-groups'],
    'jn-02': ['ex-orders-per-customer'],
    'corr-02': ['ex-name-orders'],
    'corr-04': ['ex-sample-average', 'ex-number-orders'],
    'cte-04': ['ex-all-positions'],
}


def walkthrough(page, url, width):
    for prefix, ids in EXAMPLES.items():
        path = next((ROOT / 'dist/app/learn').glob(prefix + '-*.json'))
        lesson = json.loads(path.read_text())
        page.goto(url + '#learn-' + lesson['id'])
        expect(page.locator('#learnv')).to_contain_text(lesson['title'])
        steps = page.locator('#lstepper li')
        steps.nth(1).get_by_role('button').click()
        examples = [b for b in lesson['steps'][1]['blocks'] if b['type'] == 'sql-example']
        for eid in ids:
            i = next(i for i, b in enumerate(examples) if b['id'] == eid)
            example = page.locator('#learnv .lex').nth(i)
            expect(example).to_contain_text(examples[i]['caption'])
            example.get_by_role('button', name='Run ▶').click()
            rows = example.locator('.lresults tbody tr')
            expect(rows).to_have_count(examples[i]['expected']['rowCount'])
            if eid == 'ex-all-positions':
                positions = rows.locator('td:last-child')
                expect(positions).to_have_text(['1', '2', '3', '1', '2'])
                rows.first.evaluate("row => row.scrollIntoView({block:'center',behavior:'instant'})")
                expect(positions.first).to_be_in_viewport(ratio=0.95)
            if eid == 'ex-filter-count':
                expect(rows.first).to_contain_text('45')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if directory := os.getenv('BRIDGE_SHOTS'):
                target = example.locator('.lresults') if eid == 'ex-all-positions' else example
                target.evaluate("el => el.scrollIntoView({block:'center',behavior:'instant'})")
                page.wait_for_timeout(350)
                page.screenshot(path=Path(directory) / f'{eid}-{width}.png', animations='disabled')
        if prefix.startswith('flt'):
            tasks = lesson['steps'][2]['blocks']
            index = next(i for i, task in enumerate(tasks) if task['id'] == 'f-count')
            assert tasks[index + 1]['type'] == 'write'
            steps.nth(2).get_by_role('button').click()
            page.get_by_role('button', name=f'Task {index + 1}', exact=True).click()
            card = page.locator('#learnv .tcard')
            card.locator('input.blank').fill('COUNT(*)' if prefix == 'flt-02' else 'COUNT(Region)')
            page.get_by_role('button', name='Check', exact=True).click()
            expect(card.locator('.fb.ok')).to_be_visible()
        print('PASS', width, prefix)


if __name__ == '__main__':
    with standalone_url() as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for width in (412, 884, 1440):
            page = browser.new_page(viewport={'width': width, 'height': 915},
                                    has_touch=width < 1000, is_mobile=width < 1000)
            walkthrough(page, url, width)
            page.close()
        browser.close()
