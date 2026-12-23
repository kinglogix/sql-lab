"""A practice question opened from a lesson, then another world picked in the header: the lesson is left cleanly and
header and question agree."""
from playwright.sync_api import expect, sync_playwright
from data_start import standalone_url
from phone_common import open_phone, open_try

with standalone_url() as url, sync_playwright() as pw:
    browser = pw.chromium.launch()
    context, page, errors = open_phone(browser)
    open_try(page, url, 'w-customers')
    page.locator('#lstepper li').nth(3).get_by_role('button').tap()
    page.locator('#learnv .prow').first.tap()
    expect(page.locator('#qid')).to_have_text('FQ1.1')
    expect(page.locator('#lcrumb')).to_be_visible()

    def pick(world):
        page.locator('#dsBtn').tap()
        page.locator(f'#dspop [data-ds="{world}"]').tap()

    pick('games')
    expect(page.locator('#qid')).to_contain_text('G')
    expect(page.locator('#dsName')).to_contain_text('Starfall')
    expect(page.locator('#lcrumb')).to_be_hidden()

    # with Starfall as the world, a lesson's practice says Northwind, and Starfall can be picked again
    page.goto(url + '#learn-fq-01-what-is-a-table')
    page.wait_for_selector('#learnv .reader')
    page.locator('#lstepper li').nth(3).get_by_role('button').tap()
    page.locator('#learnv .prow').first.tap()
    expect(page.locator('#qid')).to_have_text('FQ1.1')
    expect(page.locator('#dsName')).to_contain_text('Northwind')
    pick('games')
    expect(page.locator('#qid')).to_contain_text('G')
    expect(page.locator('#dsName')).to_contain_text('Starfall')
    expect(page.locator('#lcrumb')).to_be_hidden()
    assert not errors, errors
    print('PASS world switch from lesson practice')
    browser.close()
