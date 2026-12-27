"""How the pictures are paced, in the real lesson page. Every everyday picture (the shelf-* ones and all registered with
SQLVisuals.add) rests on Start and moves only when Step is tapped; Step stays in exactly the same place from step to step, in view,
clear of the lesson's bottom bar, with the caption; Replay goes back to Start. Stepped-back shelf rows stay readable (4.5:1).
The older real-data pictures still play by themselves and leave each caption up for at least 1.2 s + 65 ms a character.
Run:  python3 src/build.py && python3 src/build_app.py && python3 test/pictures_pace.py   (serves dist/app on a free port)"""
import asyncio, json, sys
from pathlib import Path
from playwright.async_api import async_playwright
from home_calm import app_url, open_, check, fails, LEARNER, SIZES

ROOT = Path(__file__).resolve().parents[1]
SIZES.update({'416': (416, 600), '640': (360, 640)})
LESSONS = {}   # picture id -> lesson, for every visual block of every lesson
for f in sorted((ROOT / 'concepts/learn/content').glob('*-*.json')):
    d = json.loads(f.read_text())
    for st in d.get('steps', []):
        if st['kind'] == 'understand':
            for bl in st['blocks']:
                if bl['type'] == 'visual': LESSONS.setdefault(bl['id'], d['id'])

PLACE = """f => { const b = f.querySelector('button.sqv-step').getBoundingClientRect(), c = f.querySelector('.sqv-ph').getBoundingClientRect(),
    s = document.querySelector('#learnv').getBoundingClientRect(), next = [...document.querySelectorAll('.mnext, #lfoot')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect());
  const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  return { at: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)],
    inView: c.top >= s.top - 1 && b.bottom <= Math.min(s.bottom, innerHeight) + 1,
    clear: next.every(n => b.bottom <= n.top + 1 || b.top >= n.bottom - 1) && !!hit && !!hit.closest('button.sqv-step') }; }"""
# worst text contrast in the stepped-back rows of a shelf picture (opacity counted)
FAINT = """f => { const rgb = c => { const m = c.match(/[\\d.]+/g).map(Number); return c.startsWith('color(') ? m.slice(0, 3).map(x => x * 255) : m.slice(0, 3); };
  const L = c => { const [r, g, b] = rgb(c).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
  let worst = 99;
  f.querySelectorAll('.sqs-row.sqs-back').forEach(row => row.querySelectorAll('.sqs-c, .sqs-c span:not(.sqs-it)').forEach(e => {
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || e.closest('.sqv-off') || e.matches('.sqs-tag, .sqs-tag *')) return;
    let op = 1; for (let x = e; x !== f; x = x.parentElement) op *= +getComputedStyle(x).opacity;
    const a = L(getComputedStyle(e).color), b = L(getComputedStyle(row).backgroundColor), cr = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    worst = Math.min(worst, op < .99 ? 1 : cr); }));
  return worst; }"""

# how much taller the picture's tables are, all together, than the room between the header and the footer
SHELVES = """f => { const s = [...f.querySelectorAll('.sqs-shelf')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect());
  if (!s.length) return 0;
  const room = Math.min(document.querySelector('#learnv').getBoundingClientRect().bottom, innerHeight) - document.querySelector('#learnv').getBoundingClientRect().top;
  return Math.round(Math.max(...s.map(r => r.bottom)) - Math.min(...s.map(r => r.top)) - (room - f.querySelector('.sqv-bar').offsetHeight)); }"""

async def lesson(pg, url, lid, pid):
    await pg.goto(url + '#learn-' + lid)
    fig = pg.locator(f'#learnv .sqv[data-sqv="{pid}"]').first; await fig.wait_for(timeout=20000)
    await pg.wait_for_timeout(500)
    return fig
# the learner has scrolled to the picture: its top is at the top of the lesson (or as near as the page goes)
SCROLL = "f => { const s = document.querySelector('#learnv'); s.scrollTop += f.getBoundingClientRect().top - s.getBoundingClientRect().top; }"

async def main():
    with app_url() as url:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            pg = await open_(b, url, '412', LEARNER, 'home'); hand = set()
            for pid in LESSONS:
                if await pg.evaluate("async id => { const h = document.createElement('div'); document.body.appendChild(h); const v = SQLVisuals.render(h, id, {}, {}); const r = v.el.classList.contains('sqv-hand'); v.destroy(); h.remove(); return r; }", pid): hand.add(pid)
            check(len(hand) >= 20 and all(p in hand for p in LESSONS if p.startswith('shelf-')), f'{len(hand)} everyday pictures in lessons are tapped through')
            await pg.context.close()
            async def sweep(size, theme):
                pg = await open_(b, url, size, LEARNER, 'home', theme)
                for pid in sorted(hand):
                    tag = f'{pid} {SIZES[size][0]}x{SIZES[size][1]}'
                    fig = await lesson(pg, url, LESSONS[pid], pid)
                    await fig.evaluate(SCROLL); await pg.wait_for_timeout(2600)
                    on = fig.locator('.sqv-dots i.on'); n = await fig.locator('.sqv-dots i').count()
                    step = fig.locator('button.sqv-step')
                    check(await on.count() == 0 and 'sqv-next' in await step.get_attribute('class'), f'{tag}: rests on Start, Step asks to be tapped')
                    tall = await fig.evaluate(SHELVES)
                    check(tall <= 0, f'{tag}: the tables fit together above the footer ({tall}px too tall)') if pid.startswith('shelf-') or pid == 'no-tag' else None
                    places = [await fig.evaluate(PLACE)]; faint = [await fig.evaluate(FAINT)]
                    for i in range(1, n + 1):
                        x, y, w, h = places[0]['at']          # the thumb stays where it was: tap the same spot
                        await pg.mouse.click(x + w / 2, y + h / 2); await pg.wait_for_timeout(1500)
                        places.append(await fig.evaluate(PLACE)); faint.append(await fig.evaluate(FAINT))
                        check(await on.count() == i, f'{tag}: step {i} reached')
                    check(len({tuple(x['at']) for x in places}) == 1, f'{tag}: Step never moves {sorted({tuple(x["at"]) for x in places})}')
                    check(all(x['inView'] and x['clear'] for x in places), f'{tag}: caption and Step in view, nothing over them {[(x["inView"], x["clear"]) for x in places]}')
                    check(min(faint) >= 4.5, f'{tag}: stepped-back rows readable ({min(faint):.2f})')
                    parts = await fig.locator('.sqv-sb').count()   # a picture in two parts: Step goes on to the next part
                    check(('sqv-next' in await step.get_attribute('class')) == (parts > 1), f'{tag}: Step is plain after the last step, or goes on to the next part')
                    await fig.locator('button.sqv-replay').click(); await pg.wait_for_timeout(2500)
                    check(await on.count() == 0, f'{tag}: Replay rests on Start')
                check(not pg.errs, f'{size}: no page errors {pg.errs[:2]}')
                await pg.context.close()
            sizes = [('360', 'day'), ('412', 'night'), ('640', 'night'), ('416', 'day'), ('716', 'day'), ('1366', 'night')]
            for i in range(0, len(sizes), 3): await asyncio.gather(*(sweep(*x) for x in sizes[i:i + 3]))
            # an older picture plays by itself, slowly enough to read
            pg = await open_(b, url, '412', LEARNER, 'home')
            old = next(p for p in LESSONS if p not in hand)
            fig = await lesson(pg, url, LESSONS[old], old)
            await fig.evaluate("""f => { const ph = f.querySelector('.sqv-ph'); window.__seen = [[performance.now(), ph.textContent]];
                new MutationObserver(() => { if (window.__seen.at(-1)[1] !== ph.textContent) window.__seen.push([performance.now(), ph.textContent]); }).observe(ph, {childList: true, characterData: true, subtree: true}); }""")
            await fig.locator('button.sqv-replay').click(); await pg.wait_for_timeout(20000)
            seen = await pg.evaluate("window.__seen")
            short = [(round(b_[0] - a[0]), len(a[1])) for a, b_ in zip(seen[1:], seen[2:]) if b_[0] - a[0] < 1150 + 65 * len(a[1])]
            check(len(seen) >= 3 and not short, f'{old}: plays by itself, every caption up long enough {short}')
            await b.close()
    print(f'\n{len(fails)} failure(s)')
    sys.exit(1 if fails else 0)

asyncio.run(main())
