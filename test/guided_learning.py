"""Verify Try it support in the shipped lessons. Set GUIDED_SHOTS for screenshots."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from data_start import ROOT, standalone_url


def check_lessons():
    root = ROOT / 'dist/app/learn'
    topics = json.loads((root / 'index.json').read_text())['topics']
    lessons = {}
    for topic in topics:
        for name in topic['lessons']:
            lesson = json.loads((root / name).read_text())
            tasks = next(s['blocks'] for s in lesson['steps'] if s['kind'] == 'try')
            for key in ('coach', 'example'):
                assert any(t.get(key, '').strip() for t in tasks), (name, key)
                assert not any(key in t for t in lesson['quickCheck']['blocks']), (name, key)
            assert tasks[-1]['type'] == 'write' and not tasks[-1].get('coach'), name
            lessons[lesson['id']] = lesson
    assert len(lessons) >= 40, len(lessons)
    print(f'PASS guidance in {len(lessons)} lessons')
    return lessons


def walkthrough(page, url, lesson, width):
    lid = lesson['id']
    page.goto(url + '#learn-' + lid)
    expect(page.locator('#learnv')).to_contain_text(lesson['title'])
    page.locator('#lstepper li').nth(2).get_by_role('button').click()
    tasks = next(s['blocks'] for s in lesson['steps'] if s['kind'] == 'try')
    guided = [i for i, t in enumerate(tasks) if t.get('example')]
    index = next((i for i in guided if tasks[i]['type'] == 'fill'), guided[0])
    page.get_by_role('button', name=f'Task {index + 1}', exact=True).click()
    card = page.locator('#learnv .tcard')
    if tasks[index].get('coach'):
        expect(card.locator('.task-coach')).to_be_visible()
    if tasks[index].get('seeIt'):   # one example to open, never two: the lesson's own
        expect(card.locator('.task-example')).to_have_count(0); link, box = card.locator('.seelink'), card.locator('#seebox')
        expect(link).to_be_visible(); expect(box).to_be_hidden(); link.click(); expect(box).to_be_visible(); expect(card.locator('.fb')).to_be_hidden()
        assert page.locator('#learnv').evaluate('el => el.scrollWidth <= el.clientWidth + 1'), lid
        print('PASS', width, lid, 'example link'); return
    details = card.locator('.task-example')
    summary = details.locator('summary')
    body = details.locator('.lmd')
    expect(summary).to_be_visible()
    expect(body).to_be_hidden()
    blank = card.locator('input.blank').first
    if tasks[index]['type'] == 'fill':
        blank.fill('C')
    summary.click()
    expect(body).to_be_visible()
    expect(card.locator('.fb')).to_be_hidden()
    assert page.locator('#learnv').evaluate('el => el.scrollWidth <= el.clientWidth + 1'), lid
    if directory := os.getenv('GUIDED_SHOTS'):
        path = Path(directory) / f'{lid}-{width}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        page.evaluate('document.fonts.ready')
        details.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
        page.screenshot(path=path, animations='disabled')
    summary.click()
    expect(body).to_be_hidden()
    if tasks[index]['type'] == 'fill':
        expect(blank).to_have_value('C')
    page.goto(url + '#testout-' + lid)
    expect(page.locator('#learnv .tcard .kick')).to_have_text('Test out')
    expect(page.locator('#learnv .task-coach, #learnv .task-example')).to_have_count(0)
    print('PASS', width, lid)


if __name__ == '__main__':
    lessons = check_lessons()
    with standalone_url() as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for width in (412, 884, 1440):
            page = browser.new_page(viewport={'width': width, 'height': 915},
                                    has_touch=width < 1000, is_mobile=width < 1000)
            for lid in ('fq-02-select-columns', 'flt-02-and-or-in',
                        'subq-01-where-subqueries', 'wf-02-partition-by'):
                walkthrough(page, url, lessons[lid], width)
            page.close()
        browser.close()
