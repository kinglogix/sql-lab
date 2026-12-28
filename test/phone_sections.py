"""Exercise bottom tabs and the first independent lesson query on a phone."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from data_start import standalone_url


def walkthrough(page, url, width):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script("localStorage.setItem('nwlab.worldAsked', 'true')")
    page.goto(url + '#learn-fq-01-what-is-a-table')
    tabs = page.locator('#bnav button:visible')
    expect(tabs).to_have_text(['Home', 'Path', 'Practice', 'Reference'])

    def tab(name):
        return page.locator('#bnav [data-b=' + name + ']')

    def reference(section):
        route = page.url
        expect(tab(section)).to_have_attribute('aria-current', 'page')
        tab('reference').tap()
        expect(tab('reference')).to_have_attribute('aria-current', 'page')
        expect(page.locator('#drawer.open')).to_be_visible()
        page.locator('.dtabs [data-d=tables]').tap()
        expect(page.locator('#dbody')).to_contain_text('Customers')
        # lessons keep the cross; elsewhere Reference is a tab, left by going back or tapping another tab
        if page.locator('#dclose').is_visible():
            page.locator('#dclose').tap()
        else:
            page.go_back()
        expect(tab(section)).to_have_attribute('aria-current', 'page')
        expect(page.locator('#drawer.open')).to_have_count(0)
        assert page.url == route

    page.locator('#lstepper li').nth(2).get_by_role('button').tap()
    page.get_by_role('button', name='Task 3', exact=True).tap()
    editor = page.locator('#learnv .CodeMirror')
    editor.evaluate("e => e.CodeMirror.setValue('SELECT CompanyName, ContactName FROM dbo.Customers;')")
    reference('path')
    expect(editor).to_be_visible()
    action = page.locator('#mnext button')
    expect(action).to_have_text('Check')
    action.tap()
    expect(action).to_contain_text('Skip this part')
    page.locator('.finding tbody tr', has_text='Around the Horn').tap()
    expect(action).to_contain_text('Next: Practice')
    editor.evaluate("e => e.CodeMirror.setValue('SELECT *')")
    expect(action).to_have_text('Check')
    action.tap()
    expect(action).to_have_text('Check again')
    editor.evaluate("e => e.CodeMirror.setValue('SELECT CompanyName, ContactName FROM dbo.Customers;')")
    action.tap()
    expect(action).to_contain_text('Skip this part')
    page.locator('.finding tbody tr', has_text='Around the Horn').tap()
    expect(action).to_contain_text('Next: Practice')
    action.tap()
    expect(page.locator('#pcount')).to_be_visible()
    if directory := os.getenv('KEYBOARD_SHOTS'):
        page.screenshot(path=Path(directory) / f'lesson-tabs-{width}.png', animations='disabled')
    for section in ['home', 'path', 'practice']:
        tab(section).tap()
        page.wait_for_function('id => location.hash === "#" + id', arg={'practice': 'drill'}.get(section, section))
        reference(section)
    tab('reference').tap()
    tab('home').tap()
    expect(page.locator('#drawer.open')).to_have_count(0)
    expect(tab('home')).to_have_attribute('aria-current', 'page')
    assert not errors, errors
    print('PASS', width, 'Check after edit, lesson Practice, four tabs and Reference return')


if __name__ == '__main__':
    with standalone_url() as address, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (360, 412):
            page = browser.new_page(viewport={'width': width, 'height': 820}, has_touch=True, is_mobile=True)
            walkthrough(page, address, width)
            page.close()
        browser.close()
