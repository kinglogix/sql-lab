"""First miss nudges, the second hints, the answer needs an explicit tap; help is remembered and comes back sooner."""
import datetime as dt
import re
from playwright.sync_api import expect, sync_playwright
from data_start import standalone_url
from phone_common import LESSON, open_phone, open_try, stored

with standalone_url() as url, sync_playwright() as pw:
    browser = pw.chromium.launch()
    context, page, errors = open_phone(browser)
    tomorrow = (dt.date.today() + dt.timedelta(days=1)).isoformat()
    card = page.locator('.tcard')

    def check():
        page.locator('#mnext button.primary:visible, #lnext:visible').first.tap()

    # fill in: neither of the first two tiers gives the word away
    FILL = 'fq-02-select-columns'
    page.goto(url)
    page.evaluate("([l, v]) => localStorage.setItem('nwlab.learn', JSON.stringify({[l]: v}))",
                  [FILL, {'steps': {}, 'tries': {}, 'at': 'try', 'startedAt': '2026-12-20',
                          'tryResume': {'blockId': 'f-from', 'drafts': {}}}])
    page.goto('about:blank')
    page.goto(url + '#learn-' + FILL)
    page.wait_for_selector('.tcard')
    blank = card.locator('input.blank')
    blank.fill('IN'); check()
    expect(card.locator('.fb.no')).to_be_visible()
    expect(card.get_by_role('button', name='Show the answer')).to_have_count(0)
    blank.fill('ON'); check()
    expect(card.locator('.fb.no')).to_be_visible()
    card.get_by_role('button', name='Show the answer').tap()
    expect(blank).to_have_value('FROM')
    expect(card.locator('.fb.no')).to_have_count(0)
    expect(card.locator('.fb.info')).to_contain_text('Answer filled in')
    check()
    expect(card.locator('.fb.ok .helpd')).to_have_text('with help')
    key = FILL + ':f-from'
    assert stored(page, 'help')[key]['with'] and stored(page, 'help')[key]['solvedAt']
    assert stored(page, 'review')[key]['nextDue'] == tomorrow
    assert key in stored(page, 'learnCards')
    expect(page.locator('.tpip.h')).to_have_count(1)
    print('PASS fill ladder, help recorded, warm-up tomorrow')

    # write: nudge, then hint and a closed "Show the answer"
    open_try(page, url, 'w-customers')

    def write(sql):
        card.locator('.CodeMirror').evaluate('(e, s) => e.CodeMirror.setValue(s)', sql)
        check()

    write('SELECT CustomerID FROM dbo.Customers;')
    expect(card.locator('.fb .nudge')).to_be_visible()
    expect(card.locator('.wsol')).to_have_count(0)
    write('SELECT City FROM dbo.Customers;')
    expect(card.locator('.fb .stronger')).to_be_visible()
    expect(card.locator('.wsol summary')).to_have_text('Show the answer')
    expect(card.locator('.wsol pre')).to_be_hidden()
    assert LESSON + ':w-customers' not in stored(page, 'help')
    card.locator('.wsol summary').tap()
    expect(card.locator('.wsol pre')).to_be_visible()
    expect(card.locator('.fb.no')).to_have_count(0)
    expect(card.locator('.fb.info')).to_contain_text('Answer shown')
    write('SELECT CompanyName, ContactName FROM dbo.Customers;')
    expect(card.locator('.fb.ok .helpd')).to_have_text('with help')
    expect(page.locator('.tpip.h')).to_have_count(1)
    assert stored(page, 'help')[LESSON + ':w-customers']['with']
    print('PASS write ladder')

    # Practice: the Solution tab asks once; a miss alone never shows it
    page.goto(url + '#practice')
    page.wait_for_selector('#main:not([hidden]) .CodeMirror')
    wrap = page.locator('#main .editor-wrap')

    def attempt(sql):
        wrap.locator('.CodeMirror').evaluate('(e, s) => e.CodeMirror.setValue(s)', sql)
        page.locator('#checkBtn').tap()

    attempt('SELECT CompanyName FROM dbo.Suppliers;')
    expect(page.locator('#status .helpnote')).to_have_count(0)
    page.locator('#solTab').tap()
    expect(page.locator('#lockmsg')).to_contain_text('Peek at the solution?')
    expect(page.locator('#lockmsg')).to_contain_text('solved with help')
    expect(page.locator('#pane pre.code')).to_have_count(0)
    page.locator('#peekNo').tap()
    attempt('SELECT City FROM dbo.Suppliers;')
    expect(page.locator('#status .helpnote')).to_contain_text('Hint:')
    page.locator('#solTab').tap()
    page.locator('#peekBtn').tap()
    expect(page.locator('#pane pre.code')).to_be_visible()
    expect(page.locator('#status.fail')).to_have_count(0)
    expect(page.locator('#status')).to_contain_text('Answer shown')
    page.get_by_role('button', name='Copy solution into editor').tap()
    page.locator('#solTab').tap()
    expect(page.locator('#lockmsg')).to_have_count(0)
    page.locator('#checkBtn').tap()
    expect(page.locator('#status')).to_contain_text('Solved with a little help')
    record = stored(page, 'help')['FQ1.1']
    assert record['with'] and record['helpAt'] and record['solvedAt'], record
    assert stored(page, 'review')['FQ1.1']['nextDue'] == tomorrow
    expect(page.locator('.exbtn .st.done.helped')).to_have_count(1)

    # solved alone: no mark, the usual two days, and the solution opens freely
    page.locator('#nextBtn').tap()
    wrap.locator('.CodeMirror').evaluate("""e => e.CodeMirror.setValue('SELECT * FROM dbo.Customers;')""")
    page.wait_for_timeout(200)
    qid = page.locator('#qid').inner_text()
    attempt('SELECT City FROM dbo.Suppliers;')   # the first questions show the result tabs after a first Check
    page.locator('#solTab').tap()
    expect(page.locator('#lockmsg')).to_be_visible()
    assert not stored(page, 'help').get(qid, {}).get('helpAt'), 'asking is not peeking'
    assert not errors, errors
    print('PASS Practice peek asks once and marks solved with help')
    browser.close()
