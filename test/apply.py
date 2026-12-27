"""Complete optional Northwind challenges. Set APPLY_SHOTS for walkthrough images."""
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from data_start import ROOT, VIEWPORTS, standalone_url


def scenarios():
    cases = json.loads((ROOT / 'concepts/learn/apply.json').read_text())
    index = json.loads((ROOT / 'dist/app/learn/index.json').read_text())
    owned = set()
    for topic in index['topics']:
        ids = [m['id'] for m in topic['lessonMeta'] if m['id'] in cases]
        assert len(ids) == 1, (topic['id'], ids)
        owned.update(ids)
    assert set(cases) == owned, set(cases) - owned
    for lid, case in cases.items():
        assert len(set(case['choices'])) == 3 and 0 <= case['answer'] < 3, lid
    return cases


def topic_links(page, url, cases):
    """A finished lesson puts its topic's report at the end of the topic, whichever lesson owns it."""
    index = json.loads((ROOT / 'dist/app/learn/index.json').read_text())
    firsts = [t['lessonMeta'][0]['id'] for t in index['topics']]
    page.goto(url)
    page.evaluate("""ids => localStorage.setItem('nwlab.learn', JSON.stringify(Object.fromEntries(
        ids.map(id => [id, {steps: {understand: 'done', see: 'done', try: 'done', remember: 'done'}, completedAt: '2026-12-20'}]))))""", firsts)
    page.goto(url + '#path')
    page.reload()
    stops = page.locator('#pathv .stop')
    expect(stops.first).to_be_visible()
    shown = []
    for stop in stops.evaluate_all('els => els.map(e => e.dataset.stop)'):
        page.locator(f'#pathv .stop[data-stop="{stop}"]').click()
        expect(page.locator(f'#pathv .stop[data-stop="{stop}"]')).to_have_attribute('aria-pressed', 'true')
        shown += page.locator('#pathv .treport:visible').evaluate_all('els => els.map(e => e.dataset.report)')
    assert set(shown) == set(cases), set(cases) ^ set(shown)
    print('PASS topic links', len(set(shown)))


def saved(page, lid):
    return page.evaluate("""id => (JSON.parse(localStorage.getItem('nwlab.learn')
        || '{}')[id] || {}).apply || {}""", lid)


def capture(page, lid, width, stage):
    assert page.locator('#learnv').evaluate('v => v.scrollWidth <= v.clientWidth + 1'), (lid, stage)
    if directory := os.environ.get('APPLY_SHOTS'):
        path = Path(directory) / f'{lid}-{width}-{stage}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        page.evaluate('document.fonts.ready')
        page.screenshot(path=path, animations='disabled')


def challenge(page, url, lid, case, width):
    page.goto(url + '#learn-' + lid)
    practice = page.locator('#lstepper li').nth(3).get_by_role('button')
    practice.click()
    start = page.locator('#learnv .apply-open')
    expect(start).to_be_visible()
    required = page.locator('#pcount').inner_text()
    start.click()
    card = page.locator('#learnv .apply-card')
    editor = card.locator('.CodeMirror').first
    expect(editor).to_be_visible()
    assert not editor.evaluate('e => e.CodeMirror.getValue().trim()'), lid
    choices = page.locator('#learnv .apply-choices button')
    expect(choices.first).to_be_hidden()
    check = page.locator('#lnext:visible, #mnext button:visible')
    back = page.get_by_role('button', name=re.compile('Back to practice', re.I)).first
    capture(page, lid, width, 'start')

    if lid.startswith('fq-') and width == 412:
        card.locator('.ltables .chip').first.click()
        expect(page.locator('#drawer .tbl[open]').filter(has_text='Employees')).to_contain_text('City')
        page.locator('#dclose').click()
        editor.evaluate('(e) => e.CodeMirror.setValue("SELECT City")')
        page.reload()
        expect(editor).to_be_visible()
        assert editor.evaluate('e => e.CodeMirror.getValue()') == 'SELECT City'

    wrong = 'SELECT 1 AS sample;'
    editor.evaluate('(e, sql) => e.CodeMirror.setValue(sql)', wrong)
    expect(check).to_have_text('Check')
    check.click()
    expect(check).to_have_text('Check again')
    attempt = saved(page, lid)
    assert attempt['attempts'] == 1 and not attempt.get('sqlOK') and not attempt.get('done'), attempt
    expect(choices.first).to_be_hidden()
    back.click()
    expect(page.locator('#pcount')).to_have_text(required)
    start.click()
    expect(editor).to_be_visible()
    assert editor.evaluate('e => e.CodeMirror.getValue()') == wrong, lid

    editor.evaluate('(e, sql) => e.CodeMirror.setValue(sql)', case['solution'])
    check.click()
    expect(choices).to_have_count(3)
    query = saved(page, lid)
    assert query['attempts'] == 2 and query['sqlOK'] and not query.get('done'), query
    if lid.startswith('fq-'):
        page.reload()
        expect(choices).to_have_count(3)
    capture(page, lid, width, 'interpret')
    success = page.locator('#learnv .apply-success')
    choices.nth((case['answer'] + 1) % 3).click()
    expect(success).to_be_hidden()
    expect(card).to_contain_text(case['retry'])
    assert not saved(page, lid).get('done'), lid
    choices.nth(case['answer']).click()
    expect(success).to_be_visible()
    assert saved(page, lid)['done'], lid
    capture(page, lid, width, 'complete')
    back.click()
    expect(page.locator('#pcount')).to_have_text(required)
    print('PASS', width, lid)


if __name__ == '__main__':
    cases = scenarios()
    with standalone_url() as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for _, width, height in VIEWPORTS:
            page = browser.new_page(viewport={'width': width, 'height': height},
                                    has_touch=width < 1000, is_mobile=width < 1000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            if width == 1440:
                topic_links(page, url, cases)
                page.evaluate('localStorage.clear()')
            for lid, case in cases.items():
                if width == 1440 or lid.startswith(('fq-', 'wf-')):
                    challenge(page, url, lid, case, width)
            assert not errors, errors
            page.close()
        browser.close()
