"""Sky's room: keepsakes in the Home band and at #room, the one-time line when one is earned, storage (standalone app build).
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/room.py
Screenshots go to $CALM_SHOTS (default /tmp/r6-room/shots)."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).parent))
os.environ.setdefault('CALM_SHOTS', '/tmp/r6-room/shots')
import home_calm
from home_calm import app_url, open_, shot, check, fails, LEARNER

home_calm.SIZES.update({'s360': (360, 640), 'p390': (390, 844), 'fold': (884, 1000), 'desk': (1440, 900)})
SIZES = ('s360', 'p390', 'fold', 'desk')
BASE = dict(LEARNER, homeStarted=True, firstQuery='done', toolsAsked=True, tools=[], feedbackAsked=True, dataChapter={'step': 5, 'done': True})
LID = 'fq-01-what-is-a-table'
DONE = {'steps': {k: 'done' for k in ('understand', 'see', 'try', 'practice', 'remember')}, 'tries': {}, 'completedAt': '2026-01-01', 'startedAt': '2026-01-01'}
ALL = ['first-lesson', 'first-query', 'filtering', 'transforming', 'summarising', 'joins', 'case-when', 'subqueries',
       'correlated-subqueries', 'ctes', 'window-functions', 'challenges', 'first-request', 'shop-five']
def room_of(ids, **kw): return dict({'got': {i: '2026-01-01' for i in ids}, 'told': {i: 1 for i in ids}}, **kw)
STATES = {'new': dict(BASE), 'mid': dict(BASE, learn={LID: DONE}, learnStops={}, learnTopics={t: {'testedOut': '2026-01-01'} for t in ('first-query', 'filtering', 'joins')}),
          'all': dict(BASE, room=room_of(ALL))}

async def stored(pg, k): return await pg.evaluate("k => JSON.parse(localStorage.getItem('nwlab.' + k))", k)
async def shown(pg, root='#homeBand'):
    return await pg.evaluate("r => [...document.querySelectorAll(r + ' .kpat .kp')].map(e => e.dataset.kp)", root)

# boxes of what is drawn (not the empty slots), in page px: keepsakes against each other, the band, the window glass, Sky, the tag and season art
OVERLAP = r"""root => { const out = [], host = document.querySelector(root);
  for (const room of host.matches('.hroom') ? [host] : host.querySelectorAll('.hroom')) {
    const stage = room.querySelector('.stage'), s = stage.getBoundingClientRect(), k = s.width / 1120, frame = room.getBoundingClientRect();
    const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    const box = (x, y, w, h) => ({left: s.left + x * k, top: s.top + y * k, right: s.left + (x + w) * k, bottom: s.top + (y + h) * k});
    const items = [...room.querySelectorAll('.kpat')].map(e => { const g = e.querySelector('svg > *'); let r = null;
      for (const c of e.querySelectorAll('svg *:not(.glow)')) { const b = c.getBoundingClientRect(); if (!b.width && !b.height) continue;
        r = r ? {left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom)} : {left: b.left, top: b.top, right: b.right, bottom: b.bottom}; }
      return {id: e.querySelector('svg').dataset.kp, r}; });
    const half = room.parentElement.classList.contains('rview') && room.parentElement.children.length > 1;
    const block = [['window glass', box(472, 32, 176, 92)]];
    const sky = stage.querySelector('.sky-c'); if (sky) block.push(['Sky', sky.getBoundingClientRect()]);
    const tag = room.querySelector('.roomtag'); if (tag) block.push(['name tag', tag.getBoundingClientRect()]);
    for (const a of stage.querySelectorAll('[data-slot] svg')) { if (a.closest('[data-slot=band-window]')) continue;
      for (const c of a.querySelectorAll('rect, circle, ellipse, path, polygon')) { if (c.closest('defs') || c.matches('.ssn-glow') || (c.getAttribute('fill') || '').includes('Glow')) continue; const b = c.getBoundingClientRect(); if (b.width > 1) block.push(['season ' + a.closest('[data-slot]').dataset.slot, b]); } }
    items.forEach((a, i) => {
      for (const [n, b] of block) if (hit(a.r, b)) out.push(a.id + ' x ' + n);
      for (const b of items.slice(i + 1)) if (hit(a.r, b.r)) out.push(a.id + ' x ' + b.id);
      // in the band every keepsake is wholly in view (a two-half room shows each one whole in one half)
      if (!half && (a.r.left < frame.left - 1 || a.r.right > frame.right + 1)) out.push(a.id + ' cut by the frame'); });
  }
  return [...new Set(out)]; }"""

async def matrix(b, url, size, theme, season):
    phone = home_calm.SIZES[size][0] <= 760
    for name, state in STATES.items():
        tag = f'{size} {theme} {season or "no season"} {name}'.replace(' off ', ' no season ')
        pg = await open_(b, url, size, dict(state, seasonMode=season), 'home', theme)
        await pg.wait_for_selector('#roomTag'); await pg.wait_for_timeout(300)
        got = await shown(pg)
        if name == 'new': check(not got, f'{tag}: an empty room for a new learner {got}')
        if name == 'mid': check(set(got) == {'first-lesson', 'first-query', 'filtering', 'joins'} or (phone and len(got) >= 3), f'{tag}: what they have finished stands in the band {got}')
        if name == 'all': check(len(got) == 5 if phone else 5 <= len(got) <= 8, f'{tag}: {len(got)} on show')
        bad = await pg.evaluate(OVERLAP, '#homeBand'); check(not bad, f'{tag}: band, nothing overlaps {bad}')
        check(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f'{tag}: no sideways scroll')
        await shot(pg, f'{size}-{theme}-{season}-{name}-home')
        await pg.click('#roomTag'); await pg.wait_for_selector('#roomDlg'); await pg.wait_for_timeout(600)
        check(sorted(await shown(pg, '#roomDlg .rview .hroom')) is not None and set(await shown(pg, '#roomDlg')) == set(got), f'{tag}: #room shows the same keepsakes')
        bad = await pg.evaluate(OVERLAP, '#roomDlg .rview'); check(not bad, f'{tag}: #room, nothing overlaps {bad}')
        cards = await pg.locator('#roomDlg .rk').count(); soon = await pg.locator('#roomDlg .rk.soon').count()
        if name == 'new': check(cards == soon == 13 and 'Comes with Subqueries' in await pg.text_content('#roomDlg'), f'{tag}: thirteen soft outlines, shop questions not promised ({cards}, {soon})')
        if name == 'all': check(cards == 14 and soon == 0 and 'From finishing Joins' in await pg.text_content('#roomDlg'), f'{tag}: fourteen keepsakes ({cards}, {soon})')
        check(await pg.evaluate("document.querySelector('#roomDlg').scrollWidth <= innerWidth + 1"), f'{tag}: #room fits the width')
        await shot(pg, f'{size}-{theme}-{season}-{name}-room')
        await pg.click('#roomBack'); await pg.wait_for_timeout(400)
        check(not await pg.locator('#roomDlg').count() and await pg.evaluate('location.hash') in ('#home', ''), f'{tag}: Back returns Home')
        check(not pg.errs, f'{tag}: no page errors {pg.errs[:2]}'); await pg.context.close()

async def keys_and_storage(b, url):
    pg = await open_(b, url, 'p390', dict(BASE, room=room_of(ALL)))
    await pg.focus('#roomTag'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#roomDlg')
    check(await pg.evaluate("document.activeElement.id") == 'roomTitle', 'keyboard: the page opens on its heading')
    await pg.keyboard.press('Tab')
    check(await pg.evaluate("document.activeElement.dataset.kbtn") == 'first-lesson', 'keyboard: Tab reaches the first keepsake button')
    check(await pg.get_attribute('[data-kbtn=first-lesson]', 'aria-label') == 'Put away: a little lantern', 'screen reader: the button names its keepsake')
    check('On show:' in await pg.get_attribute('#roomDlg .rview', 'aria-label'), 'screen reader: the picture says what is in it')
    await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    check('first-lesson' not in await shown(pg, '#roomDlg') and await pg.text_content('[data-kbtn=first-lesson]') == 'Show'
          and await pg.evaluate("document.activeElement.dataset.kbtn") == 'first-lesson', 'put away: gone from the picture, button says Show, focus stays')
    await pg.click('[data-kbtn=window-functions]'); await pg.wait_for_timeout(200)
    check('window-functions' in await shown(pg, '#roomDlg'), 'Show: a chosen keepsake comes out even when the room is full')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    check(not await pg.locator('#roomDlg').count(), 'keyboard: Escape goes back')
    await pg.reload(); await pg.wait_for_selector('#homeBand .kpat')
    got = await shown(pg)
    check('first-lesson' not in got and 'window-functions' in got, f'put away survives a reload {got}')
    check((await stored(pg, 'room'))['away'] == {'first-lesson': 1}, 'stored under nwlab.room')
    # backup, wipe, restore, start over: all through Settings
    async def settings():
        await pg.click('#setBtn'); await pg.evaluate("document.querySelectorAll('.setgrp, .bkpaste, .settings details').forEach(d => d.open = true)")
    await settings(); await pg.click('text=Create backup'); text = await pg.input_value('.bktext')
    check('nwlab.room' in json.loads(text)['data'], 'backup carries the room')
    await pg.evaluate("localStorage.removeItem('nwlab.room')")
    await pg.fill('.bktext', text); await pg.click('text=Restore from pasted text'); await pg.click('text=Tap again'); await pg.wait_for_timeout(2500)
    await pg.wait_for_selector('#homeBand .kpat', state='attached')
    check((await stored(pg, 'room'))['away'] == {'first-lesson': 1} and await shown(pg) == got, 'restore brings the room back as it was')
    await settings(); await pg.click('#restartApp'); await pg.click('#confirmRestart'); await pg.wait_for_timeout(2500)
    check(not ((await stored(pg, 'room')) or {}).get('got'), 'Start over empties the room')
    # direct link, Sky hidden
    await pg.context.close()
    pg = await open_(b, url, 'p390', STATES['all'], 'room')
    check(await pg.locator('#roomDlg').count() == 1, 'a direct #room link opens the room')
    await pg.click('#roomBack'); await pg.wait_for_timeout(400)
    check(not await pg.locator('#roomDlg').count() and await pg.locator('#homeBand').is_visible(), 'and Back leads Home'); await pg.context.close()
    pg = await open_(b, url, 'p390', dict(STATES['all'], skyShow=False), 'room')
    check(not await pg.locator('#roomDlg').count() and not await pg.locator('#roomTag').is_visible() and not await pg.locator('#homeBand .kpat').count(), 'Sky hidden: no keepsakes, tag or page')
    await pg.context.close()

async def quiet_and_once(b, url):
    pg = await open_(b, url, 'p390', STATES['mid'])
    r = await stored(pg, 'room')
    check(set(r['got']) == set(r['told']) == {'first-lesson', 'first-query', 'filtering', 'joins'}, f'old progress arrives at once and quietly {r}')
    check(await pg.evaluate("SkyRoom.earned('joins') && !SkyRoom.earned('ctes') && !SkyRoom.earned('shop-five')"), 'SkyRoom.earned answers')
    await pg.evaluate("localStorage.setItem('nwlab.daily', JSON.stringify(Object.fromEntries([1,2,3,4,5].map(i => ['2026-01-0' + i, {state:'solved'}]))))")
    check(await pg.evaluate("SkyRoom.earned('shop-five')"), 'five done days in nwlab.daily earn the basket')
    line = await pg.evaluate("(() => { const d = document.createElement('div'); SkyRoom.moment(d, ['shop-five']); const a = d.textContent; SkyRoom.moment(d, ['shop-five']); return [a, d.querySelectorAll('.roomgot').length]; })()")
    check(line == ['A market basket for Sky’s room.See the room', 1], f'announced once {line}')
    # nothing already earned is taken away
    await pg.evaluate("localStorage.removeItem('nwlab.learnTopics')"); await pg.reload(); await pg.wait_for_selector('#homeBand .kpat')
    check(await pg.evaluate("SkyRoom.earned('joins')"), 'nothing is ever lost'); await pg.context.close()

async def lesson_moment(b, url, size, theme, still=False):
    tag = f'{size} {theme}' + (' reduced motion' if still else '') + ' lesson finished'
    state = dict(BASE, learn={LID: {'steps': {k: 'done' for k in ('understand', 'see', 'try')}, 'tries': {}, 'at': 'remember'}}, progress={'FQ1.1': 'done', 'FQ1.2': 'done'})
    pg = await open_(b, url, size, state, 'home', theme)
    if still: await pg.emulate_media(reduced_motion='reduce')
    await pg.evaluate("h => location.hash = h", 'learn-' + LID)
    await pg.wait_for_selector('#learnv .reader'); await pg.wait_for_timeout(700)
    await pg.locator('#mnext .btn.primary:visible, #lnext:visible').first.click(); await pg.wait_for_selector('#lfin[open]'); await pg.wait_for_timeout(700)
    check(await pg.locator('#lfin .roomgot').count() == 1 and 'A little lantern for Sky’s room.' in await pg.text_content('#lfin .roomgot'), f'{tag}: one line on the lesson screen')
    check(await pg.locator('#lfinGo').is_visible(), f'{tag}: the way on is still there')
    if still: check(await pg.evaluate("getComputedStyle(document.querySelector('.roomgot')).animationName") == 'none', f'{tag}: no animation')
    await shot(pg, f'{size}-{theme}-moment' + ('-still' if still else ''))
    await pg.click('#lfin .roomgot a'); await pg.wait_for_selector('#roomDlg'); await pg.wait_for_timeout(600)
    check(not await pg.locator('#lfin').count(), f'{tag}: "See the room" opens the room')
    if still: check(await pg.evaluate("[...document.querySelectorAll('.kpat .sway')].every(e => getComputedStyle(e).animationName === 'none')"), f'{tag}: the room is still')
    await pg.click('#roomBack'); await pg.wait_for_timeout(900)
    check(await pg.evaluate('location.hash') == '#learn-' + LID and await pg.locator('#learnv .reader').is_visible(), f'{tag}: Back returns to the lesson')
    check(not pg.errs, f'{tag}: no page errors {pg.errs[:2]}'); await pg.context.close()

async def request_moment(b, url):
    rid, req = next(iter(json.loads((home_calm.ROOT / 'concepts/learn/requests.json').read_text()).items()))
    state = dict(BASE, requests={rid: {'sqlOK': True, 'attempts': 1, 'draft': 'SELECT 1', 'result': {'columns': ['a'], 'rows': [[1]]}}})
    pg = await open_(b, url, 'p390', state, 'request-' + rid)
    await pg.wait_for_selector('.apply-choices .choice')
    await pg.locator('.apply-choices .choice').nth(req['answer']).click(); await pg.wait_for_timeout(900)
    check(await pg.locator('.roomgot[data-got=first-request]').count() == 1, 'real request finished: one line under it')
    await pg.locator('.roomgot').scroll_into_view_if_needed(); await shot(pg, 'p390-day-request-moment')
    await pg.reload(); await pg.wait_for_selector('.apply-success'); await pg.wait_for_timeout(500)
    check(not await pg.locator('.roomgot').count(), 'and not again')
    check(not pg.errs, f'request: no page errors {pg.errs[:2]}'); await pg.context.close()

async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for size in SIZES:
            for theme in ('day', 'night'):
                for season in ('off', 'christmas'): await matrix(b, url, size, theme, season)
        # the other seasons, everything earned: nothing may collide
        for season in ('winter', 'newyear', 'valentine', 'spring', 'summer', 'autumn', 'halloween', 'thanksgiving'):
            for size in ('s360', 'desk'):
                pg = await open_(b, url, size, dict(STATES['all'], seasonMode=season)); await pg.wait_for_selector('#homeBand .kpat')
                bad = await pg.evaluate(OVERLAP, '#homeBand'); check(not bad, f'{size} {season}: nothing overlaps {bad}')
                await shot(pg, f'season-{size}-{season}'); await pg.context.close()
        await keys_and_storage(b, url)
        await quiet_and_once(b, url)
        for size, theme in (('s360', 'day'), ('s360', 'night'), ('desk', 'day')): await lesson_moment(b, url, size, theme)
        await lesson_moment(b, url, 'p390', 'day', still=True)
        await request_moment(b, url)
        await b.close()

if __name__ == '__main__':
    with app_url() as url: asyncio.run(main(url))
    print(f'\n{len(fails)} failed'); sys.exit(1 if fails else 0)
