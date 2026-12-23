"""Drive the opening chapter from a fresh standalone app through its first query.

Set DATA_START_URL to use an already served standalone build and DATA_START_SHOTS
to save viewport screenshots. With no URL override, serve dist/app on a free port.
"""
import asyncio
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re
from threading import Thread

from playwright.async_api import async_playwright, expect
from first_run import past_first_query


ROOT = Path(__file__).resolve().parents[1]
SHOTS = os.environ.get('DATA_START_SHOTS')
VIEWPORTS = [('compact', 360, 740), ('phone', 412, 915), ('unfolded', 884, 1104), ('desktop', 1440, 900)]
SCENES = {
    'why': 'Why learn SQL?',
    'northwind': 'Meet Northwind',
    1: 'The call',
    2: 'Make a record',
    3: 'The changed number',
    4: 'Follow the ID',
    5: 'Choose the source',
    6: 'Build the answer',
}
CONTACTS = [
    ['Speedy Express', '(503) 555-9831'],
    ['United Package', '(503) 555-3199'],
    ['Federal Shipping', '(503) 555-9931'],
]
UPDATED_PHONE = '(503) 555-0146'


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


def action(scene, name):
    return scene.locator(f'[data-chapter-action="{name}"]')


async def screenshot(page, device, name):
    if SHOTS:
        directory = Path(SHOTS)
        directory.mkdir(parents=True, exist_ok=True)
        await page.evaluate('document.fonts.ready')
        await page.screenshot(path=directory / f'{device}-{name}.png', animations='disabled')


async def scene_at(page, scene_id):
    scene = page.locator(f'.data-start[data-scene="{scene_id}"]')
    await expect(scene.get_by_role('heading', name=SCENES[scene_id], exact=True)).to_be_visible()
    chapter_label = f'Activity {scene_id} of 6' if isinstance(scene_id, int) else 'Introduction'
    await expect(scene.locator('.kick')).to_have_text(f'Opening chapter · {chapter_label}')
    await expect(scene.locator('.CodeMirror, pre')).to_have_count(0)
    await expect(scene).not_to_contain_text(re.compile(r'\bnull\b', re.I))
    assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    return scene


async def check_reachable(page, selector, scroll_area):
    await page.wait_for_function('''([selector, scrollArea]) => {
        const button = document.querySelector(selector);
        if (!button || button.disabled) return false;
        const box = button.getBoundingClientRect();
        const area = document.querySelector(scrollArea).getBoundingClientRect();
        const nav = document.querySelector('#bnav').getBoundingClientRect();
        const bottom = Math.min(area.bottom, nav.height ? nav.top : innerHeight);
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return box.height > 0 && box.top >= area.top && box.bottom <= bottom && button.contains(hit);
    }''', arg=[selector, scroll_area])


async def rows(table):
    return [await row.locator('td').all_inner_texts() for row in await table.locator('tbody tr').all()]


async def reopen_chapter(page, url):
    await page.goto('about:blank')
    await page.goto(url)
    await expect(page).to_have_url(re.compile(r'#before-first-query$'))


async def carrier_activity(page, device):
    scene = await scene_at(page, 3)
    copied = scene.get_by_role('table', name='Phone copied onto both orders')
    diagram = scene.locator('.carrier-map')
    linked_orders = diagram.locator('.carrier-order')
    advance = action(scene, 'continue')
    replay = action(scene, 'reset-phone')
    old = CONTACTS[0][1]

    async def check_actions(next_action):
        await expect(action(scene, next_action)).to_be_enabled()
        if next_action != 'continue':
            await expect(advance).to_have_count(0)
            await expect(replay).to_have_count(0)
        await expect(scene.get_by_role('group', name='Which number would you call?')).to_have_count(0)
        await expect(scene).not_to_contain_text(re.compile(r'\bnull\b', re.I))

    async def check_copies(first, second, statuses, next_action):
        await expect(copied.locator('th')).to_have_text(['Order', 'Carrier phone', 'Status'])
        await expect(copied.locator('tbody td:nth-child(2)')).to_have_text([first, second])
        await expect(copied.locator('tbody td:nth-child(3)')).to_have_text(statuses)
        await expect(diagram).to_have_count(0)
        await check_actions(next_action)

    async def check_shared(phone, next_action):
        await expect(scene.get_by_role('table')).to_have_count(0)
        await expect(diagram).to_contain_text('Speedy Express')
        await expect(diagram).to_contain_text(phone)
        assert (await diagram.inner_text()).count(phone) == 1
        await expect(linked_orders).to_have_count(2)
        for row, order in enumerate(('10249', '10251')):
            await expect(linked_orders.nth(row)).to_contain_text(order)
            await expect(linked_orders.nth(row)).to_contain_text(re.compile(r'Carrier ID\s*1'))
            await expect(linked_orders.nth(row)).not_to_contain_text(phone)
        await check_actions(next_action)

    await check_copies(old, old, ['Old', 'Old'], 'edit-phone')
    await screenshot(page, device, '03-0-original')
    await action(scene, 'edit-phone').click()
    await check_copies(UPDATED_PHONE, old, ['New', 'Old'], 'keep-one-contact')
    await screenshot(page, device, '03-1-disagreement')

    await page.reload()
    await scene_at(page, 3)
    await check_copies(UPDATED_PHONE, old, ['New', 'Old'], 'keep-one-contact')
    await action(scene, 'keep-one-contact').click()
    await check_shared(old, 'edit-shared-phone')
    await screenshot(page, device, '03-2-shared')

    await action(scene, 'edit-shared-phone').click()
    await check_shared(UPDATED_PHONE, 'continue')
    await expect(diagram).not_to_contain_text(old)
    await expect(scene.get_by_role('status')).to_contain_text('edit one contact')
    await expect(replay).to_be_enabled()
    await screenshot(page, device, '03-3-updated')

    await page.reload()
    await scene_at(page, 3)
    await check_shared(UPDATED_PHONE, 'continue')
    await replay.click()
    await check_copies(old, old, ['Old', 'Old'], 'edit-phone')
    await action(scene, 'edit-phone').click()
    await action(scene, 'keep-one-contact').click()
    await action(scene, 'edit-shared-phone').click()
    await check_shared(UPDATED_PHONE, 'continue')
    await advance.click()


async def check_action_gap(scene):
    option = await action(scene, 'find-order').bounding_box()
    next_button = await action(scene, 'continue').bounding_box()
    assert next_button['y'] - (option['y'] + option['height']) >= 12, 'Continue crowds the answers'


async def chapter(page, device, url):
    await past_first_query(page)
    name = page.locator('#nameAsk input')
    await expect(name).to_be_visible()
    await expect(page.locator('#tryQuery')).to_have_count(0)
    await expect(page.get_by_role('button', name='Before your first query', exact=True)).to_have_count(0)
    await screenshot(page, device, '00-welcome')
    await name.fill('Casey')
    await name.press('Enter')
    await expect(page.get_by_role('heading', name='How familiar are you with SQL?')).to_be_visible()
    await expect(page.locator('#toolsTitle, #worldTitle')).to_have_count(0)
    await screenshot(page, device, '00-experience')
    await page.locator('#lv-new').click()
    await expect(page).to_have_url(re.compile(r'#before-first-query$'))

    scene = await scene_at(page, 'why')
    await screenshot(page, device, '00-why')
    await action(scene, 'continue').click()
    scene = await scene_at(page, 'northwind')
    await expect(scene).to_contain_text('10249')
    await screenshot(page, device, '00-northwind')
    await action(scene, 'back').click()
    scene = await scene_at(page, 'why')
    await action(scene, 'continue').click()
    await scene_at(page, 'northwind')
    await reopen_chapter(page, url)
    scene = await scene_at(page, 'northwind')
    await expect(scene).to_contain_text('10249')
    await action(scene, 'continue').click()

    scene = await scene_at(page, 1)
    await expect(action(scene, 'continue')).to_be_disabled()
    await check_action_gap(scene)
    await screenshot(page, device, '01-the-call')
    await action(scene, 'find-company').click()
    await expect(scene.locator('.data-receipts [data-match=true]')).to_have_count(2)
    await action(scene, 'find-order').click()
    await check_action_gap(scene)
    matches = scene.locator('.data-receipts [data-match=true]')
    await expect(matches).to_have_count(1)
    await expect(matches).to_contain_text('10249')
    await action(scene, 'continue').click()

    scene = await scene_at(page, 2)
    advance = action(scene, 'continue')
    receipts = action(scene, 'show-receipt')
    await expect(advance).to_be_disabled()
    await expect(receipts).to_have_count(0)
    await screenshot(page, device, '02-empty')
    await action(scene, 'record-order').click()
    await expect(advance).to_be_disabled()
    await expect(receipts).to_have_count(1)
    await screenshot(page, device, '02-one')
    await action(scene, 'record-order').click()
    await expect(receipts).to_have_count(2)
    await expect(advance).to_be_enabled()
    await expect(action(scene, 'compare-dates')).to_have_count(0)
    await expect(scene.get_by_role('status')).to_contain_text(re.compile(r'July 5.*July 8', re.I))
    # Earlier builds saved a separate flag for the optional date comparison.
    await page.evaluate('''() => {
        const key = 'nwlab.dataChapter';
        const state = JSON.parse(localStorage.getItem(key));
        localStorage.setItem(key, JSON.stringify({...state, dates: false}));
    }''')
    await page.reload()
    scene = await scene_at(page, 2)
    await expect(receipts).to_have_count(2)
    await expect(advance).to_be_enabled()
    await screenshot(page, device, '02-make-a-record')

    await action(scene, 'undo-record').click()
    await expect(receipts).to_have_count(1)
    await expect(advance).to_be_disabled()
    await page.reload()
    scene = await scene_at(page, 2)
    await expect(receipts).to_have_count(1)
    await expect(advance).to_be_disabled()
    await action(scene, 'record-order').click()
    await expect(advance).to_be_enabled()
    for receipt in await receipts.all():
        await receipt.click()
        await expect(receipt).to_have_attribute('aria-pressed', 'true')
        await expect(advance).to_be_enabled()
    await advance.click()

    await carrier_activity(page, device)

    scene = await scene_at(page, 4)
    shippers = scene.get_by_role('table', name='Shippers', exact=True)
    speedys_contact = shippers.get_by_role('row').filter(has_text='Speedy Express')
    await expect(speedys_contact).to_contain_text(UPDATED_PHONE)
    await expect(speedys_contact).not_to_contain_text(CONTACTS[0][1])
    await expect(scene).not_to_contain_text(re.compile(r'ShipVia|ShipperID'))
    await expect(action(scene, 'continue')).to_be_disabled()   # docked and disabled, with its reason
    await screenshot(page, device, '04-0-initial')
    for order in ('10249', '10251'):
        await action(scene, f'follow-{order}').click()
        await expect(scene.locator('.data-grid tr[data-match=true]').filter(has_text='Speedy Express')).to_have_count(1)
        await expect(speedys_contact).to_contain_text(UPDATED_PHONE)
        await expect(action(scene, 'continue')).to_be_disabled()
        if order == '10249':
            await screenshot(page, device, '04-1-first-match')
    await action(scene, 'follow-10248').click()
    await expect(scene.locator('.data-grid tr[data-match=true]').filter(has_text='Federal Shipping')).to_have_count(1)
    await expect(scene).not_to_contain_text(re.compile(r'ShipVia|ShipperID'))
    await expect(action(scene, 'change-shippers')).to_be_enabled()
    await expect(action(scene, 'continue')).to_be_disabled()
    await screenshot(page, device, '04-2-question')
    await action(scene, 'change-orders').click()
    await expect(action(scene, 'continue')).to_be_disabled()
    await action(scene, 'change-shippers').click()
    await expect(action(scene, 'continue')).to_be_enabled()
    await check_reachable(page, '.data-start [data-chapter-action="continue"]', '#pathv')
    await expect(speedys_contact).to_contain_text(UPDATED_PHONE)
    details = scene.locator('details').filter(has_text='ShipVia')
    await expect(details).to_be_visible()
    await expect(details.locator('summary')).to_be_visible()
    await expect(details.locator('summary')).not_to_contain_text(re.compile(r'ShipVia|ShipperID'))
    await expect(scene.get_by_text(re.compile(r'ShipVia|ShipperID')).first).to_be_hidden()
    await screenshot(page, device, '04-3-success')
    await details.locator('summary').click()
    await expect(details.get_by_text(re.compile(r'ShipVia|ShipperID')).first).to_be_visible()
    await expect(details).to_contain_text('ShipVia')
    await expect(details).to_contain_text('ShipperID')
    await action(scene, 'continue').click()

    scene = await scene_at(page, 5)
    await expect(scene).to_contain_text('The practice phone change is over')
    await action(scene, 'row-delivery').click()
    await action(scene, 'source-orders').click()
    await expect(action(scene, 'continue')).to_be_disabled()
    await expect(scene.get_by_role('status')).to_contain_text('Carrier ID 1 appears twice')
    await screenshot(page, device, '05-choose-the-source')
    await action(scene, 'row-company').click()
    await action(scene, 'source-shippers').click()
    original_contact = scene.get_by_role('table', name='Shippers', exact=True).get_by_role('row').filter(has_text='Speedy Express')
    await expect(original_contact).to_contain_text(CONTACTS[0][1])
    await expect(scene).not_to_contain_text(UPDATED_PHONE)
    await check_reachable(page, '.data-start [data-chapter-action="continue"]', '#pathv')
    await screenshot(page, device, '05-reset')
    await action(scene, 'continue').click()

    await reopen_chapter(page, url)
    scene = await scene_at(page, 6)
    await action(scene, 'column-company').click()
    await action(scene, 'column-phone').click()
    result = scene.get_by_role('table', name='Your result', exact=True)
    await expect(result.locator('th')).to_have_text(['Company name', 'Phone'])
    await expect(result.locator('tbody tr')).to_have_count(3)
    assert await rows(result) == CONTACTS
    await action(scene, 'column-phone').click()
    await expect(result.locator('th')).to_have_text(['Company name'])
    await action(scene, 'inspect-source').click()
    source = scene.get_by_role('table', name='Source: Shippers')
    await expect(source.get_by_text(CONTACTS[0][1], exact=True)).to_be_visible()
    await action(scene, 'inspect-source').click()
    await action(scene, 'column-phone').click()
    await action(scene, 'fresh-list').click()
    await check_reachable(page, '.data-start [data-chapter-action="continue"]', '#pathv')
    await screenshot(page, device, '06-ready')
    await action(scene, 'back').click()
    scene = await scene_at(page, 5)
    await expect(action(scene, 'continue')).to_be_enabled()
    await action(scene, 'continue').click()
    await page.reload()
    scene = await scene_at(page, 6)
    assert await rows(scene.get_by_role('table', name='Your result', exact=True)) == CONTACTS
    await expect(action(scene, 'continue')).to_be_enabled()
    await screenshot(page, device, '06-build-the-answer')
    await action(scene, 'continue').click()

    done = page.locator('.data-start[data-scene="done"]')
    await expect(done.get_by_role('heading', name='Chapter done', exact=True)).to_be_visible()
    await expect(done).to_contain_text('You can now find one record')
    await expect(done.locator('button')).to_have_count(1)
    await screenshot(page, device, '06-done')
    await done.get_by_role('button', name='Start Lesson 1', exact=True).click()

    await expect(page).to_have_url(re.compile(r'#learn-fq-01-what-is-a-table$'))
    query = page.locator('#learnv .lex').first
    await expect(query).to_be_visible()
    await expect(query.locator('.CodeMirror-code')).to_contain_text('CompanyName, Phone')
    await expect(query.locator('.CodeMirror-code')).to_contain_text('dbo.Shippers')
    await check_reachable(page, '#learnv .lex .runb', '#learnv')
    await screenshot(page, device, '07-see-it-ready')
    await query.get_by_role('button', name='Run ▶', exact=True).click()
    result = query.locator('.lresults')
    await expect(result.locator('th')).to_have_text(['CompanyName', 'Phone'])
    await expect(result.locator('tbody tr')).to_have_count(3)
    assert await rows(result) == CONTACTS
    await screenshot(page, device, '07-first-query')
    await page.reload()
    await expect(query).to_be_visible()
    await query.get_by_role('button', name='Run ▶', exact=True).click()
    await expect(result.locator('tbody tr')).to_have_count(3)
    assert await rows(result) == CONTACTS


async def exercise(browser, url, device, width, height):
    context = await browser.new_context(viewport={'width': width, 'height': height},
                                        is_mobile=device != 'desktop', has_touch=device != 'desktop',
                                        reduced_motion='reduce', service_workers='block')
    try:
        page = await context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        await page.goto(url + '#home')
        await chapter(page, device, url)
        assert not errors, errors
        print(f'PASS opening chapter, checkpoint reload and first query at {device} {width}×{height}', flush=True)
    finally:
        await context.close()


async def main(url):
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        try:
            for device, width, height in VIEWPORTS:
                await exercise(browser, url, device, width, height)
        finally:
            await browser.close()


if __name__ == '__main__':
    with standalone_url() as app_url:
        asyncio.run(main(app_url))
