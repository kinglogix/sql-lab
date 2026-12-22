"""Shared set-up for the phone typing and help ladder checks (standalone app, touch emulation)."""
import json

LESSON = 'fq-01-what-is-a-table'
# visualViewport.height can be overridden, as when a phone keyboard comes up: window.__kb(420)
KEYBOARD = """(() => { if (location.protocol !== 'http:') return;
  localStorage.setItem('nwlab.worldAsked', 'true');
  let h = null; const vv = window.visualViewport;
  Object.defineProperty(vv, 'height', {get: () => h == null ? innerHeight : h, configurable: true});
  window.__kb = v => { h = v; vv.dispatchEvent(new Event('resize')); }; })()"""


def open_phone(browser, width=412, height=915):
    context = browser.new_context(viewport=dict(width=width, height=height),
                                  is_mobile=True, has_touch=True, reduced_motion='reduce')
    context.add_init_script(KEYBOARD)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    return context, page, errors


def open_try(page, url, block):
    page.goto(url)
    page.evaluate("([l, v]) => localStorage.setItem('nwlab.learn', JSON.stringify({[l]: v}))",
                  [LESSON, {'steps': {}, 'tries': {}, 'at': 'try', 'startedAt': '2026-12-20',
                            'tryResume': {'blockId': block, 'drafts': {}}}])
    page.goto('about:blank')
    page.goto(url + '#learn-' + LESSON)
    page.wait_for_selector('.tcard')


def stored(page, key):
    return json.loads(page.evaluate("k => localStorage.getItem('nwlab.' + k)", key) or '{}')
