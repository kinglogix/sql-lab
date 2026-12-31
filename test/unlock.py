"""Paid unlock (built, switched off). Off: nothing changes. On (test hook only): what locks, what stays open, the sheet, the store.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/unlock.py   (BASE overrides the URL; SHOTS=dir writes screenshots)"""
import asyncio, json, os, sys
sys.path.insert(0, 'test'); from ac import route
from playwright.async_api import async_playwright
URL = os.environ.get('BASE', 'http://localhost:8765/index.html')
SHOTS = os.environ.get('SHOTS')
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

# the fake store: lives only in the test, never ships
FAKE = """window.__SQLLAB_UNLOCK_TEST = {enabled:true, adapter:(() => {
  let cb = () => {}; const F = window.__store = {next:'purchased', restoreNext:'none', price: PRICE, say:v => cb(v)};
  return { getProduct: async () => F.price ? {price:F.price} : null, onEntitlement(f){ cb = f; },
    buy: async () => { if (F.next === 'throw') throw new Error('x'); return {status:F.next}; },
    restore: async () => ({status:F.restoreNext}) };
})()};"""
VIEWS = [('360', dict(viewport={'width':360,'height':740}, has_touch=True, is_mobile=True)),
         ('412', dict(viewport={'width':412,'height':915}, has_touch=True, is_mobile=True)),
         ('1366', dict(viewport={'width':1366,'height':820}))]

# the app lives inside one function; the test (and only the test) adds a window into it as the page is served
async def peek(r):
    res = await r.fetch(); html = await res.text(); assert 'async function boot(){' in html
    await r.fulfill(response=res, body=html.replace('async function boot(){', 'window.__t = s => eval(s);\nasync function boot(){', 1))

async def page(b, kw, on=True, seed=None, price='$4.99', hash='#home', theme='day'):
    ctx = await b.new_context(**kw); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.route('**/index.html*', peek)
    base = {'nwlab.userName': '"Sam"', 'nwlab.askedName': 'true', 'nwlab.theme': json.dumps(theme), 'nwlab.level': '"some"'}
    base.update({k: json.dumps(v) for k, v in (seed or {}).items()})
    await pg.add_init_script("if (!sessionStorage.__seeded) { sessionStorage.__seeded = 1; const s = %s; for (const k in s) localStorage.setItem(k, s[k]); }" % json.dumps(base))
    if on: await pg.add_init_script(FAKE.replace('PRICE', json.dumps(price)))
    await pg.goto(URL + hash); await pg.wait_for_function("document.querySelector('#boot') === null"); await pg.wait_for_timeout(700)
    return ctx, pg, errs

async def ev(pg, js): return await pg.evaluate('s => window.__t(s)', js)
async def go(pg, h): await ev(pg, "location.hash = '%s'" % h); await pg.wait_for_timeout(700)
async def sheet_up(pg): return await ev(pg, "!document.querySelector('#modal').hidden && !!document.querySelector('.unsheet')")
async def close(pg): await ev(pg, "document.querySelector('#modal').hidden = true")
async def fits(pg): return await ev(pg, "document.documentElement.scrollWidth <= innerWidth")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, kw in VIEWS:
            print('==', name)
            # ---- switched off: exactly the app as it was
            ctx, pg, errs = await page(b, kw, on=False)
            check(await ev(pg, 'UN.enabled === false && UN.active() === false'), 'ships switched off')
            await go(pg, '#path-window-functions')
            t = await pg.text_content('#pathv')
            check('Jump to any stop; nothing is locked.' in t, 'off: Path subtitle unchanged')
            check(await pg.locator('.ulock').count() == 0 and 'Unlock' not in t, 'off: no locks on the Path')
            await go(pg, '#learn-wf-01-what-is-a-window'); check(await ev(pg, "view === 'learn' && LRN.cur.lid") == 'wf-01-what-is-a-window', 'off: intermediate lesson opens')
            await ev(pg, "openEx('W1.1'); go('practice')"); check(await ev(pg, "curId") == 'W1.1', 'off: intermediate question opens')
            check(await pg.locator('.ulock').count() == 0, 'off: no locks in the lesson list')
            await ev(pg, 'openSettings()'); s = await pg.text_content('#modal')
            check(await pg.locator('#setUnlock').count() == 0 and 'Unlock' not in s and 'purchase' not in s.lower(), 'off: no Settings row')
            await ev(pg, 'UN.sheet()'); check(not await sheet_up(pg), 'off: the sheet cannot open')
            check(await ev(pg, "localStorage.getItem('nwlab.unlock')") is None, 'off: nothing stored')
            check(not errs, 'off: no page errors %s' % errs); await ctx.close()
            # a ?query is not a switch
            ctx, pg, errs = await page(b, kw, on=False, hash='?enabled=1&unlock=1&__SQLLAB_UNLOCK_TEST=1#home')
            check(await ev(pg, 'UN.enabled') is False, 'a URL cannot switch it on'); await ctx.close()

            # ---- switched on, not bought
            ctx, pg, errs = await page(b, kw)
            await ev(pg, "Promise.all(DS.map(d => fetchDataset(d.id, false)))")
            c = await ev(pg, 'UN.counts()'); print('     counts', json.dumps(c))
            idx = json.load(open('site/learn/index.json'))
            per = {t['id']: len(t['lessonMeta']) for t in idx['topics']}
            split = [sum(per[s['topic']] for s in idx['path']['stops'] if s['kind'] == 'learn' and (s['section'] == 'foundations') == free) for free in (False, True)]
            mixed = sum(e['lesson'] == 'CH' for e in json.load(open('site/questions.json'))['exercises'])
            check([c['lessons'], c['freeLessons']] == split and c['challenges'] == mixed == 10, 'lessons free/full %s and %s challenges' % (split, c['challenges']))
            check(c['practice'] == sum(w['paid'] for w in c['worlds']) and all(w['paid'] > 0 and w['free'] > 0 for w in c['worlds']), 'every world has both')
            check(await ev(pg, "nwQ().exercises.filter(e => UN.paidQ(e.id, 'northwind')).every(e => !/^(FQ|TR2|JN|J)\\d/.test(e.id) || e.id === 'J10')"), 'all Foundations card practice is free')
            check(await ev(pg, "LRN.index.topics.filter(t => !UN.paidLesson(t.lessonMeta[0].id)).every(t => t.lessonMeta.every(m => m.practice.every(id => !UN.paidQ(id, 'northwind'))))"), 'no free lesson needs a locked question')
            await go(pg, '#path-window-functions')
            t = await pg.text_content('#pathv')
            check('Jump to any open stop.' in t and 'nothing is locked' not in t, 'on: subtitle stays true')
            check(await pg.locator('.ulock:visible').count() >= 5 and 'PARTITION BY' in t, 'locks shown, titles readable')
            check(await fits(pg), 'no sideways scroll on the Path')
            check(not await sheet_up(pg), 'nothing pops up on its own')
            if SHOTS and name != '1366': await pg.screenshot(path=f'{SHOTS}/path_{name}_day.png')
            row = pg.locator('[data-lesson="wf-01-what-is-a-window"]:visible').first
            await row.click(); await pg.wait_for_timeout(400)
            check(await sheet_up(pg), 'tapping a locked lesson opens the sheet')
            s = await pg.text_content('.unsheet')
            check(all(x in s for x in ['%d more lessons' % split[0], '10 Challenges', 'more practice questions', 'No subscription, no ads', 'Restore purchase', 'Not now', 'Unlock SQL Lab · $4.99']), 'sheet says what is included')
            bx = await ev(pg, "(() => { const r = document.querySelector('.unsheet').getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, innerWidth, innerHeight]; })()")
            check(bx[0] >= 0 and bx[1] <= bx[4] and bx[2] >= 0 and bx[3] <= bx[5] + 1, 'sheet fits the screen %s' % bx)
            if SHOTS and name != '1366': await pg.screenshot(path=f'{SHOTS}/sheet_{name}_day.png')
            await pg.click('#unNo'); check(not await sheet_up(pg), 'Not now closes it')
            # deep links: the same sheet, never an error or the lesson
            for h in ['#learn-wf-01-what-is-a-window', '#testout-ctes', '#recap-case-01-freight-bands']:
                await go(pg, '#home'); await go(pg, h)
                check(await sheet_up(pg) and await ev(pg, "view !== 'learn'"), 'deep link %s shows the sheet' % h); await close(pg)
            ctx2, pg2, errs2 = await page(b, kw, hash='#learn-cte-01-one-named-result')
            check(await sheet_up(pg2) and await ev(pg2, "view") == 'path' and not errs2, 'cold deep link: Path plus sheet'); await ctx2.close()
            await go(pg, '#learn-jn-01-keys-and-why'); check(await ev(pg, "view === 'learn'") and not await sheet_up(pg), 'Foundations lesson opens')
            await ev(pg, "openEx('D1')"); check(await sheet_up(pg) and await ev(pg, 'curId') != 'D1', 'locked question shows the sheet'); await close(pg)
            await ev(pg, "openEx('J3')"); check(await ev(pg, 'curId') == 'J3', 'Foundations question opens')
            await ev(pg, "go('practice')"); await pg.wait_for_timeout(300)
            for _ in range(6):
                await ev(pg, "openEx(nextQuestion())")
                if not await ev(pg, 'UN.canQ(curId)'): check(False, 'Next landed on a locked question'); break
            check(not await sheet_up(pg), 'Next steps over locked questions without a pop-up')
            # Cards stay free
            await go(pg, '#cards-ctes'); check(await ev(pg, "view === 'cards'") and not await sheet_up(pg), 'cards are free')
            await go(pg, '#home'); await ev(pg, 'openSettings()')
            check(await pg.locator('#setUnlock').count() == 1, 'on: Settings row')
            check(not errs, 'no page errors %s' % errs); await ctx.close()

            # ---- finished Foundations: Home and the Path point somewhere openable
            done = {m: {'completedAt': '2026-12-01', 'steps': {}, 'at': 'remember'} for m in
                    [f[:-5] for f in os.listdir('concepts/learn/content') if f.split('-')[0] in ('fq', 'flt', 'trn', 'sum', 'jn') and '_' not in f and not f.startswith('trn-03')]}   # trn-03 now sits in Dates
            ids = [e['id'] for e in json.load(open('site/questions.json'))['exercises']]
            ctx, pg, errs = await page(b, kw, seed={'nwlab.learn': done})
            await ev(pg, "nwQ().exercises.forEach(e => { if (!UN.paidQ(e.id,'northwind')) progress[e.id] = 'done'; }); dset('progress', progress); renderHome()")
            await pg.wait_for_timeout(300)
            check((await pg.text_content('#upTitle')) == 'Foundations are done', 'Home does not offer a locked step')
            check(not await sheet_up(pg), 'and nothing pops up')
            await ctx.close()

            # ---- never take progress away; placement marks are not progress
            ctx, pg, errs = await page(b, kw, seed={
                'nwlab.progress': {'W1.1': 'done', 'D1': 'tried'}, 'nwlab.drafts': {'CT1.1': '-- CT1.1: tables you need: Orders\n\nSELECT 1', 'CT1.2': '-- CT1.2: tables you need: Orders\n\n'},
                'nwlab.learn': {'wf-01-what-is-a-window': {'completedAt': '2026-12-01', 'steps': {}}, 'case-01-freight-bands': {'at': 'see', 'steps': {'understand': 'done'}},
                                'subq-01-where-subqueries': {'steps': {'understand': 'skipped', 'see': 'skipped'}, 'placedSteps': ['understand', 'see']}}})
            r = await ev(pg, "[['W1.1','D1','CT1.1','CT1.2'].map(i => UN.canQ(i)), ['wf-01-what-is-a-window','case-01-freight-bands','subq-01-where-subqueries','wf-02-partition-by'].map(UN.canLesson)]")
            check(r[0] == [True, True, True, False], 'started questions stay open, an untouched draft does not %s' % r[0])
            check(r[1] == [True, True, False, False], 'started and completed lessons stay open %s' % r[1])
            check(await ev(pg, "lessonFile('wf-01-what-is-a-window').then(l => l.steps.find(s => s.kind === 'practice').blocks.find(b => b.type === 'practice-ref').exerciseIds.every(i => UN.canQ(i)))"), "an open lesson's practice is open")
            await go(pg, '#learn-case-01-freight-bands'); check(await ev(pg, "view === 'learn'") and not await sheet_up(pg), 'a started lesson opens')
            await ctx.close()

            # ---- warm-ups and 5-minute sessions hold only openable things
            due = {i: {'solvedAt': '2020-01-01', 'reviews': 1, 'nextDue': '2020-01-03'} for i in ['1.1', '1.2', 'W1.1']}
            ctx, pg, errs = await page(b, kw, seed={'nwlab.progress': {i: 'done' for i in due}, 'nwlab.review': due, 'nwlab.cur': 'W1.1'})
            sets = await ev(pg, "(() => { const a = warmupSet(), c = a.map(id => cousinOf(id, new Set(a))).filter(Boolean), q = quickPlan().map(x => x.id); return [a, c, q]; })()")
            check(all(await asyncio.gather(*[ev(pg, "UN.canQ('%s')" % i) for i in sum(sets, [])])), 'warm-up, cousins and session are all openable %s' % sets)
            await ctx.close()

            # ---- the store
            ctx, pg, errs = await page(b, kw)
            await ev(pg, 'UN.sheet()')
            for st, words in [('cancelled', 'nothing was bought'), ('pending', 'waiting for approval'), ('failed', 'did not go through'), ('throw', 'did not go through'), ('offline', 'offline'), ('unavailable', 'not available')]:
                await ev(pg, "__store.next = '%s'" % st); await pg.click('#unBuy'); await pg.wait_for_timeout(100)
                check(words in await pg.text_content('#unMsg') and await ev(pg, 'UN.active()'), '%s: one plain message, still locked' % st)
            await ctx.set_offline(True); await ev(pg, "__store.next = 'purchased'"); await pg.click('#unBuy'); await pg.wait_for_timeout(100)
            check('offline' in await pg.text_content('#unMsg') and await ev(pg, 'UN.active()'), 'no network: offline message')
            await ctx.set_offline(False)
            await pg.click('#unRestore'); await pg.wait_for_timeout(100); check('No earlier purchase' in await pg.text_content('#unMsg'), 'restore with nothing to restore')
            await ev(pg, "__store.next = 'purchased'"); await pg.click('#unBuy'); await pg.wait_for_timeout(300)
            check(await ev(pg, "!UN.active() && UN.canQ('D1') && JSON.parse(localStorage.getItem('nwlab.unlock')).owned"), 'bought: everything opens and is cached')
            check('Thank you' in await pg.text_content('#unMsg') and await pg.is_hidden('#unBuy'), 'sheet says thank you')
            await close(pg); await go(pg, '#path-ctes')
            check(await pg.locator('#pathv .ulock, #rail .ulock').count() == 0 and 'nothing is locked' in await pg.text_content('#pathv'), 'bought: no locks, original subtitle')
            await ev(pg, "openSettings(); document.querySelector('#setBackup').querySelector('button').click()")
            bk = await ev(pg, "document.querySelector('.bktext').value")
            check('nwlab.userName' in bk and 'nwlab.unlock' not in bk, 'backup leaves the purchase out')
            await ev(pg, "__store.say(false)"); check(await ev(pg, 'UN.active()'), 'the store can take it back')
            # a backup carrying an entitlement is ignored, and restoring keeps this device's own
            forged = json.dumps({'app': 'sql-lab', 'version': 1, 'data': {'nwlab.unlock': '{"owned":true}', 'nwlab.userName': '"Pat"'}})
            await ev(pg, "openSettings(); document.querySelector('#setBackup').closest('.sheet').querySelector('.bktext').value = %s" % json.dumps(forged))
            await ev(pg, "document.querySelectorAll('#modal details').forEach(d => d.open = true)")
            restore = pg.get_by_role('button', name='Restore from pasted text'); await restore.click()
            await pg.get_by_role('button', name="Tap again to replace this browser's progress").click(); await pg.wait_for_timeout(1800)
            await pg.wait_for_function("document.querySelector('#boot') === null")
            check(await ev(pg, "JSON.parse(localStorage.getItem('nwlab.userName')) === 'Pat' && UN.active()"), 'a pasted backup cannot unlock')
            check(not errs, 'no page errors %s' % errs); await ctx.close()

            ctx, pg, errs = await page(b, kw, price=None)
            await ev(pg, 'UN.sheet()'); check((await pg.text_content('#unBuy')) == 'Unlock SQL Lab', 'no price from the store: none is named')
            await close(pg); await ev(pg, "openSettings(); __store.restoreNext = 'purchased'"); await ev(pg, "document.querySelector('#setUnlock #unRestore').click()"); await pg.wait_for_timeout(300)
            check(await ev(pg, '!UN.active()') and 'Unlocked' in await pg.text_content('#setUnlock'), 'restore from Settings')
            await ctx.close()

            if SHOTS and name != '1366':
                ctx, pg, errs = await page(b, kw, theme='night', hash='#path-window-functions')
                await pg.screenshot(path=f'{SHOTS}/path_{name}_night.png'); await ev(pg, 'UN.sheet()'); await pg.wait_for_timeout(400)
                await pg.screenshot(path=f'{SHOTS}/sheet_{name}_night.png'); await ctx.close()
        await b.close()
    print('FAILED %d' % len(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
asyncio.run(main())
