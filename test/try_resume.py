"""Reopen Try it from a cold start, including a retry after the whole step was attempted."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from data_start import standalone_url

LESSON = 'fq-01-what-is-a-table'


def walkthrough(browser, url, width, height, sequential):
    context = browser.new_context(viewport=dict(width=width, height=height),
                                  is_mobile=True, has_touch=True, reduced_motion='reduce')
    context.add_init_script("if (location.protocol === 'http:') localStorage.setItem('nwlab.worldAsked', 'true')")
    errors = []
    context.on('page', lambda p: p.on('pageerror', lambda err: errors.append(str(err))))
    page = context.new_page()

    def reopen():
        nonlocal page
        page.goto('about:blank')
        page.close()
        page = context.new_page()
        page.goto(url)
        expect(page.locator('.resumepill')).to_be_visible()
        expect(page.locator('.tpip.c')).to_have_attribute('aria-current', 'step')

    def action(label):
        button = page.locator('#mnext button:visible, #lnext:visible')
        expect(button).to_have_text(label)
        button.tap()

    def editor():
        return page.locator('#learnv .t-write .CodeMirror')

    page.goto(url + '#learn-' + LESSON)
    page.locator('#lstepper li').nth(2).get_by_role('button').tap()
    if sequential:
        page.get_by_role('spinbutton').fill('9')
        action('Check')
        action('Next task →')
        reopen()
        page.get_by_role('radio', name='ShipperID').tap()
        action('Check')
        action('Next task →')
        for answer in ('Categories', '*'):
            page.locator('#learnv input.blank').fill(answer)
            action('Check')
            action('Next task →')
    else:
        page.get_by_role('button', name='Task 5', exact=True).tap()

    sql = 'SELECT *\nFROM dbo.Cust'
    editor().evaluate('''(e, sql) => {
        e.CodeMirror.setValue(sql);
        e.CodeMirror.setCursor({line:1, ch:9});
    }''', sql)
    reopen()
    expect(page.locator('.tof')).to_have_text('5 of 5')
    assert editor().evaluate('e => e.CodeMirror.getValue()') == sql
    assert editor().evaluate('e => e.CodeMirror.getCursor().ch') == 9
    if folder := os.getenv('CONTINUITY_SHOTS'):
        page.screenshot(path=Path(folder) / f'resume-{width}.png')
    # Looking back at an earlier task must not discard a different task's SQL.
    page.locator('.tpip').nth(1).tap()
    reopen()
    expect(page.locator('.tof')).to_have_text('2 of 5')
    page.locator('.tpip').nth(4).tap()
    assert editor().evaluate('e => e.CodeMirror.getValue()') == sql
    action('Check')
    expect(page.locator('#mnext button:visible, #lnext:visible')).to_have_text('Check again')
    reopen()
    assert editor().evaluate('e => e.CodeMirror.getValue()') == sql
    editor().evaluate("e => e.CodeMirror.setValue('SELECT * FROM dbo.Customers;')")
    action('Check')
    expect(page.locator('#mnext button:visible, #lnext:visible')).to_contain_text('Next: Practice')
    assert not page.evaluate("""lid => JSON.parse(localStorage.getItem('nwlab.learn'))[lid]
        .tryResume?.drafts['w-customers']""", LESSON)
    editor().evaluate("e => e.CodeMirror.setValue('SELECT CustomerID')")
    reopen()
    assert editor().evaluate('e => e.CodeMirror.getValue()') == 'SELECT CustomerID'
    expect(page.locator('#mnext button:visible, #lnext:visible')).to_have_text('Check')
    assert not errors, errors
    context.close()
    print('PASS', width, 'sequential' if sequential else 'direct', 'Try it resume and retry')


if __name__ == '__main__':
    with standalone_url() as url, sync_playwright() as pw:
        browser = pw.chromium.launch()
        walkthrough(browser, url, 412, 915, True)
        walkthrough(browser, url, 884, 1104, False)
        browser.close()
