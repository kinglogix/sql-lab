"""Each topic's optional report is one quiet link on its Path card, after the lessons."""
import json
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from data_start import standalone_url
from phone_common import LESSON, open_phone

reports = json.loads((Path(__file__).resolve().parents[1] / 'concepts/learn/apply.json').read_text())

with standalone_url() as url, sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width, height in ((412, 915), (1440, 900)):
        context, page, errors = open_phone(browser, width, height)
        page.goto(url + '#path')
        page.wait_for_selector('.topic:visible')
        expect(page.locator('.topic:visible').first.locator('.treport')).to_have_count(0)   # quiet on day one: it comes after the first finished lesson
        page.evaluate("l => localStorage.setItem('nwlab.learn', JSON.stringify({[l]: {steps: {understand:'done', see:'done', try:'done', remember:'done'}, completedAt: '2026-12-20'}}))", LESSON)
        page.reload()
        page.wait_for_selector('.topic:visible')
        lid = next(iter(reports))
        card = page.locator('.topic:visible').first
        links = card.locator('.treport')
        if not links.count():
            raise AssertionError('no report link on the first topic card')
        expect(links).to_have_count(1)
        report = links.get_attribute('data-report')
        assert links.bounding_box()['y'] > card.locator('.llist').bounding_box()['y']
        links.click()
        expect(page.locator('.apply-card')).to_contain_text(reports[report]['title'])
        assert page.url.endswith('#learn-' + report)
        page.go_back()
        expect(page.locator('.topic:visible').first).to_be_visible()
        assert not errors, errors
        context.close()
        print('PASS report link', width)
    browser.close()
