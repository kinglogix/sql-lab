"""With the keyboard up, the question (one line), its number and Check stay above the editor,
clear of the key rows, in lessons and Practice. At rest the fixed Run/Check bar leaves the key bar alone."""
from playwright.sync_api import expect, sync_playwright
from data_start import standalone_url
from phone_common import open_phone, open_try

# width, height, visible height with the keyboard, how the keyboard arrives
CASES = [(360, 740, 420, 'visual'), (412, 915, 560, 'visual'), (884, 1104, 700, 'visual'),
         (360, 740, 420, 'window'), (412, 915, 560, 'window')]


def box(locator):
    b = locator.bounding_box()
    assert b, locator
    return b


def check_typing(page, wrap, visible, label, label_text):
    bar = wrap.locator(':scope > .tybar')
    expect(bar).to_be_visible()
    expect(bar.locator('.tysum b')).to_have_text(label_text)
    check, keys = bar.locator('.tycheck'), page.locator('.keybar:visible')
    expect(check).to_be_visible()
    b, c, k = box(bar), box(check), box(keys)
    ed = box(wrap.locator('.CodeMirror'))
    assert b['y'] >= -1 and c['y'] + c['height'] <= visible, (label, b, c)
    assert b['y'] + b['height'] <= ed['y'] + 1, (label, 'bar over editor', b, ed)
    assert c['y'] + c['height'] <= k['y'], (label, 'Check over keys', c, k)
    assert k['y'] + k['height'] <= visible + 1, (label, 'keys below the keyboard', k, visible)
    assert box(bar.locator('.tysum'))['height'] >= 40 and box(bar)['height'] <= (82 if visible < 430 else 124), label   # the question line and the Return row: thin, or up to three lines where there is room
    # tap to read the whole question, without losing the keyboard
    bar.locator('.tysum').tap()
    expect(bar.locator('.tyfull')).to_be_visible()
    assert page.evaluate("!!document.activeElement.closest('.CodeMirror')"), label
    bar.locator('.tysum').tap()
    expect(bar.locator('.tyfull')).to_be_hidden()
    assert page.locator('#runset').is_hidden() or label.startswith('lesson'), label


with standalone_url() as url, sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width, height, visible, how in CASES:
        context, page, errors = open_phone(browser, width, height)

        def keyboard_up(editor):
            editor.locator('.CodeMirror-code').tap()
            page.wait_for_timeout(200)
            if how == 'visual':
                page.evaluate('h => window.__kb(h)', visible)
            else:
                page.set_viewport_size(dict(width=width, height=visible))
            page.wait_for_timeout(600)

        def keyboard_down():
            page.evaluate('document.activeElement.blur(); window.__kb(null)')
            page.set_viewport_size(dict(width=width, height=height))
            page.wait_for_timeout(500)

        page.goto(url + '#practice')
        page.wait_for_selector('#main:not([hidden]) .CodeMirror')
        wrap = page.locator('#main .editor-wrap')
        expect(wrap.locator(':scope > .tybar')).to_be_hidden()
        keyboard_up(wrap)
        check_typing(page, wrap, visible, f'practice {width} {how}', 'FQ1.1')
        page.keyboard.press('Control+End'); page.keyboard.insert_text('SELECT 1')
        wrap.locator('.tycheck').tap()
        expect(page.locator('#status')).to_contain_text('Not yet')
        keyboard_down()
        expect(wrap.locator(':scope > .tybar')).to_be_hidden()

        open_try(page, url, 'w-customers')
        wrap = page.locator('#learnv .editor-wrap')
        keyboard_up(wrap)
        check_typing(page, wrap, visible, f'lesson {width} {how}', 'Task 3 of 3')
        page.keyboard.insert_text('SELECT CompanyName, ContactName FROM dbo.Customers;')
        wrap.locator('.tycheck').tap()
        expect(page.locator('#learnv .fb.ok')).to_be_visible()
        assert not errors, errors
        context.close()
        print('PASS typing bar', width, how)

    # Key-bar Run with the keyboard up: the tap runs the query. Its follow-up click must not reach the bottom nav
    # (or any button) that moves under the finger as the keyboard closes.
    for width, height, visible in ((360, 740, 420), (412, 915, 560), (884, 1104, 700)):
        context, page, errors = open_phone(browser, width, height)
        for where in ('practice', 'lesson'):
            page.set_viewport_size(dict(width=width, height=height))
            if where == 'practice':
                page.goto(url + '#practice')
                page.wait_for_selector('#main:not([hidden]) .CodeMirror')
                wrap = page.locator('#main .editor-wrap')
            else:
                open_try(page, url, 'w-customers')
                wrap = page.locator('#learnv .editor-wrap')
            wrap.locator('.CodeMirror-code').tap()
            page.wait_for_timeout(200)
            page.set_viewport_size(dict(width=width, height=visible))
            page.wait_for_timeout(600)
            wrap.locator('.CodeMirror').evaluate("e => e.CodeMirror.setValue('')")
            page.keyboard.insert_text('SELECT CompanyName FROM dbo.Customers;')
            route = page.url
            page.locator('.keybar:visible .kk.run').tap()
            page.wait_for_timeout(700)
            assert page.url == route, (where, width, page.url)
            expect(page.locator('#drawer.open')).to_have_count(0)
            expect(page.locator('#pane table.grid' if where == 'practice' else '#learnv .wout table.grid')).to_be_visible()
        assert not errors, errors
        context.close()
        print('PASS key-bar Run stays put', width)

    # 412x915 at rest: the fixed Run / Check bar does not sit on the key bar
    context, page, errors = open_phone(browser, 412, 915)
    page.goto(url + '#practice')
    page.wait_for_selector('#main:not([hidden]) .CodeMirror')
    for qid in ('FQ1.1', 'FQ1.2', 'FQ1.3', 'FQ1.7'):
        page.wait_for_timeout(400)
        k, r = box(page.locator('#main .keybar:visible')), box(page.locator('#runset'))
        assert k['y'] + k['height'] <= r['y'] + 1, (qid, 'key bar under Run/Check', k, r)
        page.locator('#nextBtn').tap()
    assert not errors, errors
    print('PASS key bar clear of Run/Check at rest')
    browser.close()
