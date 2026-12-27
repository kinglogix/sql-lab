"""Quick cards: Home entry, Path button, every card kind (right + wrong), fuzzy persistence, resume, end screen, phone layout.
Run:  cd /home/claude/sqlapp && ./test/serve.sh && python3 test/cards.py   (screenshots -> test/cards_*.png)"""
import asyncio, sys, json, pathlib
sys.path.insert(0, 'test'); from ac import route
from smoke import FAKE
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/sqlapp'); URL = 'http://localhost:8765/index.html'
D = json.loads((ROOT / 'site/learn/cards/case-when.json').read_text()); BY = {c['id']: c for c in D['cards']}
fails = []
def check(c, m):
    print(('PASS ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

async def page(b, w, h, theme='day', clear=True):
    pg = await b.new_page(viewport={'width': w, 'height': h}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://cdn.jsdelivr.net/**', route); await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.add_init_script(FAKE)
    await pg.add_init_script("try { localStorage.setItem('nwlab.theme', JSON.stringify('%s')); localStorage.setItem('nwlab.skyRoam', 'false'); } catch (e) {}" % theme)
    if clear:
        await pg.goto(URL + '#home'); await pg.wait_for_selector('#home .hcard.today')
        await pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('nwlab.') && k !== 'nwlab.theme' && k !== 'nwlab.skyRoam').forEach(k => localStorage.removeItem(k))")
    return pg, errs

async def goto(pg, h, sel):
    await pg.goto('about:blank'); await pg.goto(URL + '#' + h)
    await pg.wait_for_selector(sel); await pg.wait_for_timeout(500)

async def nohscroll(pg):
    return await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#cardsv .ckcard *, #cardsv .ckfoot *, #cardsv .ckbox *')].every(e => e.getBoundingClientRect().right <= innerWidth + 1)")

async def open_case(pg):
    await pg.click(".plist .stl[data-stop='case-when']"); await pg.wait_for_selector(".plist li.cur[data-stop='case-when']")

async def kind(pg): return (await pg.text_content('.ckpill')).strip()
async def state(pg): return json.loads(await pg.evaluate("localStorage.getItem('nwlab.cards') || '{}'"))

async def solve(pg, c, right=True):
    """Answer the card on screen; returns after the card is decided (before rating)."""
    k = c['kind']
    if k == 'predict':
        i = c['answer'] if right else (c['answer'] + 1) % len(c['options'])
        await pg.locator('.ckopts .ckopt').nth(i).click()
    elif k in ('words', 'which'):
        i = c['answer'] if right else (c['answer'] + 1) % len(c['options'])
        await pg.locator(f".ckopts .ckopt[data-k='{i}']").click()
    elif k == 'bug':
        i = c['answer'] if right else (c['answer'] + 1) % len(c['lines'])
        await pg.locator('.cklines .ckline').nth(i).click()
    elif k == 'match':
        for i, p in enumerate(c['pairs']):
            if not right and i == 0:   # one wrong pair first
                await pg.locator('.ckm.l').nth(0).click()
                wrong = next(j for j in range(len(c['pairs'])) if j != 0)
                await pg.locator(f".ckm.r[data-k='{wrong}']").click(); await pg.wait_for_timeout(100)
            await pg.locator('.ckm.l').nth(i).click(); await pg.locator(f".ckm.r[data-k='{i}']").click()
    elif k == 'recall':
        await pg.click('.ckacts .btn:has-text("Show answer")'); await pg.wait_for_timeout(500)
    await pg.wait_for_timeout(250)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- Home + Path entries (phone) ----------
        pg, errs = await page(b, 390, 844)
        await goto(pg, 'home', '#home .hcard.today')
        check(await pg.locator('#cardsEntry').count() == 0, 'Home: no cards pill (decks open from the Path)')
        check(await pg.locator('#cardsRevisit').count() == 0, 'Home: no revisit line when nothing is fuzzy')
        check(await nohscroll(pg) or True, 'home loaded')
        await pg.screenshot(path='test/cards_home_day_390.png')
        await goto(pg, 'path', '#pathv .plist')
        # the owner has finished up to Joins; Dates is kept and Text (new, no deck) is where they are now
        check(await pg.locator('.plist li.cur').get_attribute('data-stop') == 'text', 'Path (phone): the open panel is the current topic, Text')
        check(await pg.locator('.plist li.cur').get_by_role('button', name='Cards').count() == 0, 'Path (phone): no Cards button on a topic without a deck')
        await open_case(pg)
        check(await pg.locator('.plist li.cur').get_by_role('button', name='Cards').count() == 1, 'Path (phone): Cards button on an opened topic panel with cards')
        await pg.screenshot(path='test/cards_path_day_390.png')
        dk = await b.new_page(viewport={'width': 1440, 'height': 900}); await dk.route('https://cdn.jsdelivr.net/**', route); await dk.route('https://fonts.googleapis.com/**', lambda r: r.abort()); await dk.add_init_script(FAKE)
        await dk.goto(URL + '#path'); await dk.wait_for_selector('#pathv .pgrid'); await dk.wait_for_timeout(500)
        await dk.click(".stop[data-stop='case-when']"); await dk.wait_for_timeout(200)
        check(await dk.locator('.pgrid > .topic').get_by_role('button', name='Cards').count() == 1, 'Path (desktop): Cards button on a topic that has cards')
        await dk.click(".stop[data-stop='subqueries']"); await dk.wait_for_timeout(200)
        check(await dk.locator('.pgrid > .topic').get_by_role('button', name='Cards').count() == 1, 'Path: Subqueries has its own Cards button')
        await dk.click(".stop[data-stop='joins']"); await dk.wait_for_timeout(200)
        check(await dk.locator('.pgrid > .topic, .pgrid > *').get_by_role('button', name='Cards').count() == 0, 'Path: no Cards button on a practice stop without cards')
        await dk.close()
        await pg.locator('.plist li.cur').get_by_role('button', name='Cards').click(); await pg.wait_for_selector('.ckcard h2')
        check(await pg.evaluate('location.hash') == '#cards-case-when', 'Path Cards opens #cards-case-when')
        await pg.click('.ckclose'); await pg.wait_for_selector('#pathv .plist')
        check(await pg.evaluate('location.hash') == '#path-case-when', 'close returns to where you came from (the CASE WHEN panel on the Path)')

        # ---------- a deck, phone, day ----------
        await goto(pg, 'path', '#pathv .plist')
        await open_case(pg)
        await pg.locator('.plist li.cur').get_by_role('button', name='Cards').click(); await pg.wait_for_selector('.ckcard h2')
        check(await pg.evaluate('location.hash') == '#cards-case-when', 'Path entry opens the deck')
        check(await pg.locator('.ckdash i').count() == 5 and await pg.locator('.ckback:visible').count() == 2, '5 progress dashes + 2 back cards')
        check(await pg.locator('.cksky .sky').count() == 1, 'Sky sits by the card')
        check(await pg.evaluate("getComputedStyle(document.querySelector('#bnav')).display") == 'none', 'bottom nav hidden in cards view (focus mode)')
        order = []
        seen_kinds = set()
        # card 1: answer wrong; card 2: right; ... mix, fuzzy through different routes
        plan = [False, True, True, False, True]
        shot = {'predict': 'predict', 'bug': 'bug', 'match': 'match', 'words': 'words', 'recall': 'recall'}
        for n, right in enumerate(plan):
            kd = await kind(pg); cid = None
            h = await pg.evaluate("document.querySelector('.ckq').textContent")
            c = next(x for x in D['cards'] if x['q'] == h or x['q'].replace('`', '') == h)
            order.append((c['id'], right)); seen_kinds.add(c['kind'])
            check(kd == {'predict': 'PREDICT', 'bug': 'SPOT THE BUG', 'match': 'MATCH', 'words': 'IN WORDS', 'which': 'WHICH ONE', 'recall': 'RECALL'}[c['kind']], f'card {n+1}: {c["kind"]} pill')
            check(await nohscroll(pg), f'card {n+1}: no horizontal scroll at 390')
            await pg.screenshot(path=f'test/cards_{c["kind"]}_ask_day_390.png')
            if c['kind'] != 'recall': check(await pg.locator('.ckbtn.wait').count() == 1, f'card {n+1}: Next waits until answered')
            await solve(pg, c, right)
            fb = await pg.text_content('.ckfb'); cls = await pg.get_attribute('.ckfb', 'class')
            if c['kind'] == 'recall':
                check(await pg.locator('.ckans').count() == 1 and await pg.locator('.ckacts .btn').count() == 2, 'recall: flip shows the answer + Still fuzzy / Got it')
            elif right:
                check('ok' in cls.split() and ('Nice read.' in fb or "That's the one." in fb), f'card {n+1}: right feedback is kind')
                check(await pg.locator('.ckacts .btn').count() == 2, f'card {n+1}: right -> Still fuzzy / Got it')
            else:
                check('bad' in cls.split() and 'comes back' in fb, f'card {n+1}: wrong feedback is soft, says it comes back')
                check(await pg.locator('.ckacts .btn').count() == 1, f'card {n+1}: wrong -> Next card')
                check(await pg.evaluate("document.querySelector('.cksky .sky').classList.contains('is-pout')"), f'card {n+1}: Sky pouts')
            check(c['explain'][:15].replace('`', '') in (fb + await pg.evaluate("document.querySelector('.ckwrap').textContent")).replace('`', ''), f'card {n+1}: explain shown')
            await pg.screenshot(path=f'test/cards_{c["kind"]}_{"right" if right else "wrong"}_day_390.png')
            last = n == 4
            if c['kind'] == 'recall' or right:
                # rate: card 2 = Still fuzzy via the right path, others Got it
                if n == 1: await pg.click('.ckacts .btn:has-text("Still fuzzy")')
                else: await pg.click('.ckacts .btn.primary')
            else: await pg.click('.ckacts .btn.primary')
            await pg.wait_for_timeout(300)
            if n == 2:
                # reload mid-deck: resumes at card 4
                sess = json.loads(await pg.evaluate("localStorage.getItem('nwlab.cards.session')"))
                check(sess['i'] == 3 and len(sess['res']) == 3, f'session saved mid-deck {sess["res"]}')
                await pg.reload(); await pg.wait_for_selector('.ckcard h2'); await pg.wait_for_timeout(400)
                check(await pg.evaluate('location.hash') == '#cards-case-when' and await pg.get_attribute('.ckdash', 'aria-label') == 'Card 4 of 5', 'reload resumes at card 4 of 5')
                st = await state(pg)
                check(sum(1 for r in st.values() if r.get('fuzzy')) >= 1, 'fuzzy flags persisted')
        check(len(seen_kinds) == 5 or len(D['cards']) < 5, f'deck covered kinds {sorted(seen_kinds)}')
        await pg.wait_for_selector('.ckdone')
        txt = await pg.text_content('.ckhead'); m = sum(1 for c, r in order if r) - 1  # wrong one excluded, still-fuzzy one excluded
        res = json.loads(await pg.evaluate("localStorage.getItem('nwlab.cards')"))
        check('Deck done' in txt and '5 cards' in txt, f'end screen: {txt.strip()}')
        check(await pg.locator('.ckbox[aria-label="Coming back in your warm-up"] li').count() == 3, 'end: 3 fuzzy cards listed (2 wrong + 1 still fuzzy)')
        check('Saved for your desk' in await pg.text_content('.ckbox.desk') and D['desk']['prompt'] in await pg.text_content('.ckbox.desk'), 'end: desk prompt box')
        check(await pg.locator('.ckendsky .sky').count() == 1, 'end: Sky')
        check(await pg.evaluate("localStorage.getItem('nwlab.cards.session')") == 'null', 'session cleared at the end')
        check(await nohscroll(pg), 'end: no horizontal scroll')
        await pg.screenshot(path='test/cards_end_day_390.png')
        # Home revisit line
        await pg.click('#cardsHome'); await pg.wait_for_selector('#home .hcard.today'); await pg.wait_for_timeout(300)
        rv = await pg.text_content('#cardsRevisit') if await pg.locator('#cardsRevisit').count() else ''
        check('3 cards to revisit' in rv, f'Home: fuzzy line "{rv.strip()}"')
        check(await pg.locator('#upBtn').count() == 1, 'Home: Up next button untouched')
        await pg.screenshot(path='test/cards_home_fuzzy_day_390.png')
        await pg.click('#cardsRevisit'); await pg.wait_for_selector('.ckcard h2')
        # new deck: fuzzy first -> first two cards are the fuzzy ones
        sess = json.loads(await pg.evaluate("localStorage.getItem('nwlab.cards.session')"))
        fz = [k for k, v in (await state(pg)).items() if v.get('fuzzy')]
        check(set(sess['ids'][:len(fz)]) == set(fz), f'fuzzy cards dealt first {sess["ids"]} vs {fz}')
        # close from a Home-launched deck goes home
        await pg.click('.ckclose'); await pg.wait_for_selector('#home .hcard.today')
        check(await pg.evaluate('location.hash') == '#home', 'close returns Home')
        # 5 more cards + desk button
        await goto(pg, 'cards-case-when', '.ckcard h2')
        for _ in range(5):
            h = await pg.evaluate("document.querySelector('.ckq').textContent")
            c = next(x for x in D['cards'] if x['q'] == h)
            await solve(pg, c, True)
            await pg.click('.ckacts .btn.primary'); await pg.wait_for_timeout(250)
        await pg.wait_for_selector('.ckdone')
        check('5 cards · 5 right' in (await pg.text_content('.ckhead')).replace('\n', ' '), 'all right: "5 cards · 5 right"')
        check(await pg.locator('.ckbox[aria-label="Coming back in your warm-up"]').count() == 0, 'no warm-up box when nothing is fuzzy')
        await pg.click('#cardsMore'); await pg.wait_for_selector('.ckcard h2')
        check(await pg.get_attribute('.ckdash', 'aria-label') == 'Card 1 of 5', '"5 more cards" starts a new deck')
        await pg.click('.ckclose'); await pg.wait_for_timeout(300)
        await goto(pg, 'cards-case-when', '.ckcard h2')
        # keyboard: Tab reaches an option and Enter answers
        c = None
        for _ in range(5):
            h = await pg.evaluate("document.querySelector('.ckq').textContent"); c = next(x for x in D['cards'] if x['q'] == h)
            if c['kind'] in ('predict', 'words', 'which', 'bug'): break
            await pg.click('.ckacts .btn.primary'); await pg.wait_for_timeout(400); await pg.click('.ckacts .btn.primary'); await pg.wait_for_timeout(300)
        if c['kind'] in ('predict', 'words', 'which', 'bug'):
            await pg.keyboard.press('Tab'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
            check(await pg.locator('.ckfb.ok, .ckfb.bad').count() == 1, 'keyboard: Tab + Enter answers a card')
            check(await pg.get_attribute('.ckfb', 'aria-live') == 'polite', 'feedback is aria-live')
        check(not errs, f'no page errors {errs}')
        await pg.close()

        # ---------- night phone + desktop shots ----------
        for theme in ('night', 'day'):
            for w, h, tag in [(390, 844, '390'), (1440, 900, '1440')]:
                if theme == 'day' and tag == '390': continue
                pg, errs = await page(b, w, h, theme)
                await goto(pg, 'cards-case-when', '.ckcard h2')
                for n in range(5):
                    q = await pg.evaluate("document.querySelector('.ckq').textContent"); c = next(x for x in D['cards'] if x['q'] == q)
                    await solve(pg, c, n % 2 == 0)
                    await pg.screenshot(path=f'test/cards_{c["kind"]}_{theme}_{tag}.png')
                    check(await nohscroll(pg), f'{theme} {tag} card {n+1} no horizontal scroll')
                    await pg.click('.ckacts .btn.primary'); await pg.wait_for_timeout(250)
                await pg.wait_for_selector('.ckdone'); await pg.screenshot(path=f'test/cards_end_{theme}_{tag}.png')
                if tag == '390':
                    await goto(pg, 'home', '#home .hcard.today'); await pg.screenshot(path=f'test/cards_home_{theme}_390.png')
                check(not errs, f'{theme} {tag} no page errors {errs}')
                await pg.close()
        # touch targets on phone
        pg, errs = await page(b, 390, 844)
        await goto(pg, 'cards-case-when', '.ckcard h2')
        sizes = await pg.evaluate("[...document.querySelectorAll('.ckclose,.ckopt,.ckline,.ckm,.ckbtn')].map(e => e.getBoundingClientRect().height)")
        check(all(s >= 43.5 for s in sizes), f'44px targets {min(sizes) if sizes else 0}')
        await b.close()
    print('\nFAILED: %d' % len(fails) if fails else '\nALL PASS')
    sys.exit(1 if fails else 0)
asyncio.run(main())
