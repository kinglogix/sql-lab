"""Exercise startup preview and restart in the standalone app (python3 test/restart.py)."""

import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import time

from playwright.sync_api import expect, sync_playwright
from first_run import past_first_query_sync


APP_DIR = Path(__file__).resolve().parents[1] / 'dist' / 'app'
SCREENSHOTS = os.environ.get('SQL_LAB_SETTINGS_SHOTS')
DRAFT = 'SELECT * FROM dbo.Seasons; -- saved before restart'
PREFERENCES = {
    'nwlab.theme': 'night',
    'nwlab.skyTalk': False,
    'nwlab.skyRoam': False,
    'nwlab.sounds': False,
    'nwlab.soundsTyping': False,
    'nwlab.soundsVol': 'low',
    'nwlab.edHelp': 'strict',
    'nwlab.kb2hand': 'L',
    'nwlab.seasonMode': 'off',
    'nwlab.credit.progress': {'C1.1': 'done'},
    'nwlab.credit.drafts': {'C1.2': 'SELECT 99; -- archived world draft'},
    'other-app.theme': 'day',
    'other-app.progress': {'example': 'done'},
}


def world_progress(prefix, solved, current, draft):
    records = {
        'progress': {solved: 'done', current: 'tried'},
        'drafts': {current: draft},
        'courses': {'intro': 'current'},
        'cur': current,
        'review': {solved: {'solvedAt': '2025-10-01', 'reviews': 1, 'nextDue': '2025-10-03'}},
        'checked': {current: 2},
        'peeks': {current: 1},
        'activity': ['2025-10-01'],
        'generated': [{'id': 'AI-SAVED', 'lesson': 'AI', 'prompt': 'A saved AI question',
                       'queries': [{'tsql': 'SELECT 123;'}], 'ai': True}],
    }
    return {f'nwlab.{prefix}{key}': value for key, value in records.items()}


def learner_data():
    now = int(time() * 1000) - 1000
    return {
        **world_progress('', '1.1', '1.2', 'SELECT 12; -- old Northwind draft'),
        **world_progress('games.', 'G1.1', 'G1.2', DRAFT),
        'nwlab.userName': 'Sam',
        'nwlab.askedName': True,
        'nwlab.tools': ['tableau'],
        'nwlab.level': 'some',
        'nwlab.homeStarted': True,
        'nwlab.firstQuery': 'done',
        'nwlab.firstQueryDraft': 'SELECT *',
        'nwlab.world': 'games',
        'nwlab.dataset': 'games',
        'nwlab.worldAsked': True,
        'nwlab.learn': {'select-basics': {'steps': {'understand': 'done'}}},
        'nwlab.learnTopics': {'window-functions': {'testedOut': '2025-10-01'}},
        'nwlab.learnStops': {'joins': {'testedOut': '2025-10-01', 'src': 'placement'}},
        'nwlab.learnCards': {'select-basics:review': {'lesson': 'select-basics', 'block': {}}},
        'nwlab.placement': {'level': 'some', 'tested': ['joins'], 'start': 'select-basics'},
        'nwlab.placement.session': {'topic': 'placement', 'ids': ['select'], 'i': 0, 't': now,
                                    'pl': {'level': 'some', 'attempt': 'before-restart'}},
        'nwlab.cards': {'row-number': {'t': 'window-functions', 'seen': 1, 'fuzzy': True}},
        'nwlab.cards.session': {'topic': 'window-functions', 'ids': ['row-number'], 'i': 0, 't': now},
        'nwlab.place': {'k': 'q', 'ds': 'games', 'id': 'G1.2', 't': now,
                        'quick': {'ds': 'games', 't': now, 'draft': 'SELECT 123;', 'session': {
                            'ids': ['G1.2'], 'i': 0, 'res': [], 'peek': [], 'checked': [],
                            'qs': {'t0': now - 1000, 'elapsed': 1000, 'kinds': ['new']}}}},
    }


def saved(page, keys):
    return page.evaluate('keys => Object.fromEntries(keys.map(key => [key, '
                         'JSON.parse(localStorage.getItem(key))]))', list(keys))


def assert_values(page, expected):
    actual = saved(page, expected)
    differences = {key: (expected[key], actual[key]) for key in expected if actual[key] != expected[key]}
    assert not differences, differences


def assert_practice(page):
    expect(page.locator('#qid')).to_have_text('G1.2')
    expect(page.locator('#main .CodeMirror')).to_be_visible()
    assert page.locator('#main .CodeMirror').evaluate('(node) => node.CodeMirror.getValue()') == DRAFT
    assert page.evaluate('location.hash') == '#practice'


def assert_welcome(page):
    past_first_query_sync(page)
    expect(page.locator('#levelHi')).to_have_text('Nice to meet you.')
    expect(page.locator('#nameAsk input')).to_have_value('')
    expect(page.locator('#nameAsk button')).to_have_text('Continue')
    expect(page.locator('#tryQuery')).to_have_count(0)
    expect(page.locator('#resumePlacement')).to_have_count(0)
    expect(page.locator('#qsBtn')).to_have_count(0)


def screenshot(page, name):
    if SCREENSHOTS:
        output = Path(SCREENSHOTS)
        output.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=output / f'{name}.png')


def open_restart(page):
    if not page.locator('.sheet.settings').is_visible():
        page.locator('#setBtn').click()
    page.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)")
    if not page.locator('#restartApp').is_visible():
        page.locator('#setDanger summary').click()
    page.locator('#restartApp').click()
    expect(page.locator('#confirmRestart')).to_be_visible()
    expect(page.locator('#restartBackup')).to_be_visible()


def exercise(browser, origin, device, width, height):
    state = learner_data()
    original = {**state, **PREFERENCES}
    local_storage = [{'name': key, 'value': json.dumps(value)} for key, value in original.items()]
    with browser.new_context(viewport={'width': width, 'height': height}, reduced_motion='reduce',
                             is_mobile=width < 800, has_touch=width < 800,
                             storage_state={'cookies': [], 'origins': [
                                 {'origin': origin, 'localStorage': local_storage},
                             ]}) as context:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(f'{origin}/#practice')
        assert_practice(page)
        # Navigation may update the last-location timestamp during these interactions.
        before = saved(page, original)
        before.pop('nwlab.place')

        page.locator('#setBtn').click()
        screenshot(page, f'{device}-settings')
        open_restart(page)
        assert_values(page, before)
        screenshot(page, f'{device}-restart-confirmation')
        page.locator('#cancelRestart').click()
        expect(page.locator('#confirmRestart')).to_be_hidden()
        assert_values(page, before)

        open_restart(page)
        page.locator('#restartBackup').click()
        expect(page.locator('#confirmRestart')).to_be_hidden()
        backup_text = page.get_by_role('textbox', name='Backup text').input_value()
        backup = json.loads(backup_text)
        assert backup['app'] == 'sql-lab'
        for key, value in before.items():
            if key.startswith('nwlab.') and value is not None:
                assert json.loads(backup['data'][key]) == value, key
        assert_values(page, before)

        if not page.locator('.sheet.settings').is_visible():
            page.locator('#setBtn').click()
        page.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)")
        page.locator('#previewStartup').click()
        preview = page.frame_locator('#startupFrame')
        assert_welcome(preview)
        screenshot(page, f'{device}-startup-preview')
        preview.locator('#nameAsk input').fill('Preview Learner')
        preview.locator('#nameAsk input').press('Enter')
        expect(preview.locator('#levelTitle')).to_have_text('How familiar are you with SQL?')
        preview.locator('#lv-new').click()
        intro = preview.locator('.data-start[data-scene="why"]')
        expect(intro.get_by_role('heading', name='Why learn SQL?', exact=True)).to_be_visible()
        intro.locator('[data-chapter-action="continue"]').click()
        northwind = preview.locator('.data-start[data-scene="northwind"]')
        expect(northwind.get_by_role('heading', name='Meet Northwind', exact=True)).to_be_visible()
        assert_values(page, before)
        page.locator('#exitPreview').click()
        assert_practice(page)
        assert_values(page, before)
        expect(page.locator('#exitPreview')).to_be_hidden()

        stale_page = context.new_page()
        stale_page.goto(f'{origin}/#practice')
        assert_practice(stale_page)
        page.bring_to_front()

        open_restart(page)
        page.locator('#confirmRestart').click()
        assert_welcome(page)
        # A document opened before the restart can try to save its loaded draft on exit.
        stale_page.goto('about:blank')
        stale_page.close()
        for reload in (False, True):
            if reload:
                # A cold launch without a route is allowed to resume saved work.
                page.evaluate("history.replaceState(null, '', location.pathname)")
                page.reload()
            assert_welcome(page)
            assert_values(page, PREFERENCES)
            remaining = saved(page, state)
            assert remaining.pop('nwlab.cur') in (None, 'FQ1.1'), remaining
            place = remaining.pop('nwlab.place')
            assert remaining.pop('nwlab.firstQuery') in (None, 'skipped'), remaining   # the welcome helper taps Skip
            assert place is None or (place['k'] == 'home' and 'quick' not in place), place
            leftovers = {key: value for key, value in remaining.items() if value}
            assert not leftovers, leftovers
        screenshot(page, f'{device}-after-restart')
        # Settings (and Restore) appear once a start is chosen.
        page.locator('#nameAsk input').press('Enter')
        page.locator('#choosePath').click()
        page.locator('#setBtn').click()
        page.evaluate("document.querySelectorAll('.setgrp').forEach(d => d.open = true)")
        expect(page.locator('#setLook [data-theme=night]')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#setSoundsOn')).to_have_attribute('aria-checked', 'false')
        expect(page.get_by_role('group', name='Suggestions').get_by_role('button', name='Strict')).to_have_attribute(
            'aria-pressed', 'true')

        page.get_by_role('textbox', name='Backup text').fill(backup_text)
        page.get_by_role('button', name='Restore from pasted text').click()
        with page.expect_event('load'):
            page.get_by_role('button', name="Tap again to replace this browser's progress").click()
        page.goto(f'{origin}/#practice')
        assert_practice(page)
        assert_values(page, before)
        assert not errors, errors
    print(f'PASS {device} preview, restart across tabs, fresh launch, and backup restore')


class AppHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


if __name__ == '__main__':
    handler = partial(AppHandler, directory=str(APP_DIR))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            origin = f'http://127.0.0.1:{server.server_port}'
            with sync_playwright() as playwright:
                with playwright.chromium.launch() as browser:
                    exercise(browser, origin, 'desktop', 1366, 900)
                    exercise(browser, origin, 'phone', 390, 844)
                    exercise(browser, origin, 'unfolded', 720, 880)
        finally:
            server.shutdown()
