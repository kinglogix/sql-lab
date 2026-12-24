"""Touch keyboard and unfinished Android composition in the standalone app.
Set KEYBOARD_SHOTS to capture the simulated visible area above the keyboard.
"""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from data_start import standalone_url


def exercise(page, cdp, editor, label, width, height):
    expect(editor).to_be_visible()
    editor.evaluate("node => node.CodeMirror.setValue('')")
    editor.locator('.CodeMirror-lines').tap()
    expect(page.locator('.CodeMirror-focused')).to_have_count(1)
    expect(page.locator('.editor-wrap.kbsnap')).to_have_count(0)
    # Resize only after focus, as on Android when the IME opens.
    visible = round(height * .58)
    page.set_viewport_size({'width': width, 'height': visible})
    panel = page.locator('.editor-wrap.kbsnap')
    expect(panel).to_have_count(1)
    expect(panel.locator('.CodeMirror-focused')).to_have_count(1)
    bar = panel.locator('.keybar:visible')
    expect(bar).to_have_count(1)
    page.keyboard.type('SELECT ')
    # Android often keeps the last word uncommitted until the next space.
    for prefix in ('C', 'Cu'):
        cdp.send('Input.imeSetComposition', dict(text=prefix, selectionStart=len(prefix),
                                                selectionEnd=len(prefix)))
        page.wait_for_function("""prefix => {
          const chips = document.querySelectorAll('.editor-wrap.kbsnap .keybar .chip');
          return chips.length && chips[0].dataset.text.startsWith(prefix);
        }""", arg=prefix, timeout=5000)
        expect(bar.locator('.chip').first).to_be_in_viewport(ratio=.9)
    chip = bar.locator('[data-text="CustomerID"]').first
    expect(chip).to_be_visible()
    rect = panel.bounding_box()
    keys = bar.bounding_box()
    code = editor.bounding_box()
    assert abs(rect['y']) <= 2 and abs(rect['height'] - visible) <= 3, (label, rect)
    assert abs(keys['y'] + keys['height'] - visible) <= 3, (label, keys)
    assert code['height'] > 60 and code['y'] + code['height'] <= keys['y'] + 2, (label, code)
    assert editor.evaluate("el => el.CodeMirror.cursorCoords(null, 'window').bottom") <= keys['y']
    if directory := os.getenv('KEYBOARD_SHOTS'):
        page.screenshot(path=Path(directory) / f'{label}-{width}.png', animations='disabled')
    chip.tap()
    page.wait_for_function("""() => document.querySelector('.CodeMirror-focused')
        ?.CodeMirror.getValue().trim() === 'SELECT CustomerID'""", timeout=5000)
    expect(panel).to_have_count(1)
    page.set_viewport_size({'width': width, 'height': height})
    expect(panel).to_have_count(0)
    if width <= 760:
        expect(page.locator("#bnav")).to_be_visible()
    editor.evaluate('el => el.CodeMirror.getInputField().blur()')
    expect(page.locator('body.kbsnap, body.typing')).to_have_count(0)
    assert editor.evaluate("el => el.CodeMirror.getValue().trim()") == 'SELECT CustomerID'
    if label != 'practice':
        assert editor.bounding_box()['height'] < code['height'], (label, editor.bounding_box(), code)
    print('PASS', width, label)


def walkthrough(browser, url, width, height):
    page = browser.new_page(viewport={'width': width, 'height': height},
                            has_touch=True, is_mobile=True, device_scale_factor=2)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    cdp = page.context.new_cdp_session(page)
    page.goto(url + '#learn-fq-01-what-is-a-table')
    steps = page.locator('#lstepper li')
    steps.nth(2).get_by_role('button').click()
    page.get_by_role('button', name='Task 3', exact=True).click()
    exercise(page, cdp, page.locator('#learnv .t-write .CodeMirror'), 'write', width, height)
    steps.nth(1).get_by_role('button').click()
    exercise(page, cdp, page.locator('#learnv .lex .CodeMirror').first, 'see', width, height)
    page.goto(url + '#learn-fq-04-aliases-distinct')
    page.wait_for_function("() => window.__lessonEd.lrn().cur?.lid === 'fq-04-aliases-distinct'")
    steps.nth(3).get_by_role('button').click()
    page.locator('#learnv .apply-open').click()
    exercise(page, cdp, page.locator('.apply-card .CodeMirror'), 'apply', width, height)
    page.goto(url + '#practice')
    exercise(page, cdp, page.locator('#main .CodeMirror').first, 'practice', width, height)
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    with standalone_url() as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for width, height in [(412, 915), (884, 1104)]:
            walkthrough(browser, url, width, height)
        browser.close()
