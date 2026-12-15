#!/usr/bin/env python3
"""Starfall Arena: seeded generator for the SQL Lab 'games' world.
Usage: python3 concepts/worlds/games/generate.py   (writes site/datasets/games/data.json)
Deterministic: same seed, same file. Everything here is invented."""
import json, math, random, pathlib, datetime as dt

SEED = 20261215
rnd = random.Random(SEED)
root = pathlib.Path(__file__).resolve().parents[3]
D = dt.date
Y0, Y1 = D(2025, 10, 1), D(2026, 9, 30)          # the data year
SALE = (D(2025, 12, 15), D(2025, 12, 31))        # Winter Sale: 30% off
NERF = D(2026, 5, 14)                            # Vexra nerf patch
HALO = (D(2026, 3, 8), D(2026, 3, 10))           # Neon Halo refund spike window
sig = lambda x: 1 / (1 + math.exp(-x))
def day(n): return Y0 + dt.timedelta(days=n)
def span(a, b): return (b - a).days
def stamp(d, h=None):
    h = rnd.choices(range(24), [1,1,1,1,1,1,2,3,4,4,4,5,5,5,5,6,7,8,9,10,10,9,6,3])[0] if h is None else h
    return f"{d.isoformat()} {h:02d}:{rnd.randrange(60):02d}:{rnd.randrange(60):02d}"

# ---------------- Seasons ----------------
seasons = [(1, 'Ember Rise', D(2025,10,1), D(2025,12,31)), (2, 'Frostwake', D(2026,1,1), D(2026,3,31)),
           (3, 'Tidebound', D(2026,4,1), D(2026,6,30)), (4, 'Lanternfall', D(2026,7,1), D(2026,9,30))]
def season_of(d): return next(s[0] for s in seasons if s[2] <= d <= s[3])

# ---------------- Characters ----------------
cnames = ['Vexra','Bramble','Quillfin','Soren Vale','Tessaly','Mox','Ilka','Dunmarrow','Pyrelle','Hobart Finch','Nimbus','Kestrel Jo',
          'Oriel','Tamsin','Grizzlewick','Lumen','Wrenna','Cassiel','Podge','Yarrow','Fennimore','Zephra','Barnaby Bolt','Marigold','Ostrander']
roles = ['Striker']*6 + ['Guardian']*5 + ['Support']*5 + ['Trickster']*5 + ['Sniper']*4
rnd.shuffle(roles)
roles[0] = 'Striker'                                   # Vexra
released = [D(2025,2,14), D(2024,9,3), D(2026,1,20), D(2024,3,12), D(2024,11,5), D(2024,5,21), D(2025,4,9), D(2024,1,30),
            D(2025,8,2), D(2024,6,18), D(2025,1,11), D(2024,4,4), D(2025,6,25), D(2024,10,14), D(2025,3,3), D(2024,8,8),
            D(2025,5,17), D(2025,9,12), D(2024,2,2), D(2025,7,7), D(2026,6,2), D(2024,12,1), D(2025,11,18), D(2024,7,23), D(2026,9,22)]
chars = [(i + 1, cnames[i], roles[i], released[i]) for i in range(25)]
VEXRA, QUILL, LATE = 1, 3, 25                          # Quillfin released 2026-01-20; Ostrander released 2026-09-22 (never played)
cstr = {c[0]: rnd.gauss(0, 0.10) for c in chars}
cpop = {c[0]: math.exp(rnd.gauss(0, 0.55)) for c in chars}
cpop[VEXRA] = 3.2; cpop[LATE] = 0.0
def char_strength(cid, d):
    if cid == VEXRA: return 0.95 if d < NERF else -0.62
    return cstr[cid]

# ---------------- Players ----------------
countries = [('US',22),('BR',11),('DE',8),('JP',9),('KR',8),('GB',7),('FR',6),('CA',6),('MX',5),('PL',4),('SE',3),('AU',4),('IN',5),('ES',4),('TR',3),('PH',3)]
adj = ['Quiet','Brave','Sleepy','Lucky','Rusty','Mellow','Rapid','Cosmic','Fuzzy','Gentle','Hidden','Silver','Amber','Wobbly','Candid','Misty','Nimble','Jolly','Dusky','Plucky']
noun = ['Otter','Comet','Lantern','Pebble','Falcon','Biscuit','Harbor','Maple','Quartz','Thistle','Ember','Marmot','Pixel','Sparrow','Willow','Cobalt','Walnut','Heron','Orbit','Tumbler']
handles = set()
while len(handles) < 200:
    handles.add(rnd.choice(adj) + rnd.choice(noun) + (str(rnd.randrange(2, 99)) if rnd.random() < .7 else ''))
handles = sorted(handles); rnd.shuffle(handles)
players = []
for i in range(200):
    pid = 1001 + i
    joined = D(2024, 1, 1) + dt.timedelta(days=int(rnd.random() ** 0.9 * span(D(2024,1,1), D(2025,9,30)))) if rnd.random() < .62 \
        else day(rnd.randrange(0, 350))
    cty = None if rnd.random() < .03 else rnd.choices([c for c, _ in countries], [w for _, w in countries])[0]
    players.append({'id': pid, 'handle': handles[i], 'country': cty, 'joined': joined, 'skill': rnd.gauss(0, .42), 'act': math.exp(rnd.gauss(0, 1.0))})
SMURF = players[137]; WHALE = players[59]
SMURF.update(joined=D(2026,6,27), country='US', skill=2.3, act=0)
WHALE.update(joined=D(2024,5,2), skill=0.1, act=1.4)
idle = rnd.sample([p for p in players if p not in (SMURF, WHALE)], 14)          # never played a match
for p in idle: p['act'] = 0
# the rest of the late joiners must join before the end of the data year
for p in players:
    if p['joined'] > D(2026,9,15): p['joined'] = D(2026,9,15)
ranked_players = [p for p in players if p['act'] > 0 or p is SMURF]
srt = sorted(ranked_players, key=lambda p: p['skill'])
tiers = {}
for k, p in enumerate(srt):
    q = k / len(srt)
    tiers[p['id']] = 'Bronze' if q < .30 else 'Silver' if q < .58 else 'Gold' if q < .78 else 'Platinum' if q < .92 else 'Diamond'
tiers[SMURF['id']] = 'Bronze'                                                  # the smurf account is still placed low
for p in idle: tiers[p['id']] = None if rnd.random() < .75 else 'Bronze'

# ---------------- Matches + MatchPlayers ----------------
modes = lambda d: rnd.choices(['Ranked','Casual','Brawl'], [50,35,15] if d >= D(2026,1,1) else [60,40,0])[0]
maps = ['Glasswater Docks','Copperfield Yard','Hollow Observatory','Mistral Steps','Cinder Market','Lowtide Arcade']
mdates = sorted(day(min(int(rnd.betavariate(1.15, 1.0) * 365), 364)) for _ in range(700))
active = [p for p in players if p['act'] > 0]
role_k = {'Striker': 8, 'Sniper': 9, 'Trickster': 6, 'Guardian': 4, 'Support': 3}
role_a = {'Striker': 4, 'Sniper': 3, 'Trickster': 6, 'Guardian': 8, 'Support': 12}
role_of = {c[0]: c[2] for c in chars}
fav = {p['id']: {c[0]: math.exp(rnd.gauss(0, 1.0)) * cpop[c[0]] for c in chars} for p in players}
matches, mps = [], []
for k, d in enumerate(mdates):
    mid = 5001 + k
    mode = modes(d)
    pool = [p for p in active if p['joined'] <= d]
    weights = [p['act'] for p in pool]
    ros = []
    if mode == 'Ranked' and d >= D(2026,7,5) and rnd.random() < .42: ros.append(SMURF)
    while len(ros) < 6:
        p = rnd.choices(pool, weights)[0]
        if p not in ros: ros.append(p)
    rnd.shuffle(ros)
    team = ['Red'] * 3 + ['Blue'] * 3
    rows = []
    for p, t in zip(ros, team):
        avail = [c for c in chars if c[3] <= d]
        cid = rnd.choices(avail, [fav[p['id']][c[0]] for c in avail])[0][0]
        rows.append([p, t, cid])
    s = {'Red': 0, 'Blue': 0}
    for p, t, cid in rows: s[t] += p['skill'] + char_strength(cid, d) * 1.0
    pred = sig(1.35 * (s['Red'] - s['Blue']))
    red_wins = rnd.random() < pred
    dur = int(max(180, min(1260, rnd.gauss(640 if mode == 'Ranked' else 520 if mode == 'Casual' else 400, 120))))
    matches.append([mid, stamp(d), season_of(d), mode, rnd.choices(maps, [5,4,4,3,3,2])[0], dur])
    for p, t, cid in rows:
        won = int((t == 'Red') == red_wins)
        r = role_of[cid]; f = math.exp(.55 * min(p['skill'], 1.2)) * (1.15 if won else .82)
        kills = max(0, round(rnd.gauss(role_k[r] * f, 2.0 + role_k[r] * .15)))
        deaths = max(0, round(rnd.gauss(6.5 / math.sqrt(f), 2.2)))
        assists = max(0, round(rnd.gauss(role_a[r] * (1.1 if won else .9), 2.5)))
        if p is SMURF: kills += 6; deaths = max(0, deaths - 3)
        mps.append([mid, p['id'], cid, t, kills, deaths, assists, won])

# ---------------- Items ----------------
styles = ['Ember Cloak','Moonlit Armor','Neon Raid','Gilded Plume','Frostbite','Harvest Garb','Starlit Regalia','Clockwork','Paper Lantern','Deepwater','Thornwood','Sunstitch']
universal = [('Neon Halo','Epic',1200),('Confetti Trail','Common',150),('Pixel Pup Emote','Common',200),('Sunbeam Banner','Rare',450),
             ('Cozy Lantern','Rare',600),('Rainy Day Emote','Common',180),('Gem Rush Trail','Epic',1100),('Moss Wreath Banner','Rare',500)]
price = {'Common': (100, 300), 'Rare': (400, 800), 'Epic': (900, 1500), 'Legendary': (2000, 3200)}
rar = ['Common'] * 20 + ['Rare'] * 17 + ['Epic'] * 11 + ['Legendary'] * 4
rnd.shuffle(rar)
holders = [c[0] for c in chars if c[0] not in (22, 12, 18, 25, 7)]               # five characters have no items yet
items = [(301 + i, n, r, g, None) for i, (n, r, g) in enumerate(universal)]
owners = holders + rnd.choices(holders, k=52 - len(holders))
used = set()
for k, cid in enumerate(owners):
    nm = cnames[cid - 1]
    while True:
        st = rnd.choice(styles)
        if (cid, st) not in used: used.add((cid, st)); break
    r = rar[k]; lo, hi = price[r]
    items.append((309 + k, f"{nm}: {st}", r, int(round(rnd.uniform(lo, hi) / 50) * 50), cid))
items.sort(key=lambda t: t[0])
idate = {c[0]: c[3] for c in chars}
HALO_ID = 301

# ---------------- Purchases ----------------
buyers = [p for p in players if p not in idle[:0]]
nobuy = set(p['id'] for p in rnd.sample([p for p in players if p is not WHALE], 34))
for p in players:
    p['buy'] = 0 if p['id'] in nobuy else math.exp(rnd.gauss(0, 1.15))
WHALE['buy'] = 40
iw = {it[0]: (1.0 / math.sqrt(it[3])) * math.exp(rnd.gauss(0, .5)) * (2.5 if it[4] is None else 1) for it in items}
for it in items:
    if it[4] == VEXRA: iw[it[0]] *= 2.0
purchases, have = [], set()
def add_purchase(p, it, d, glitch=False):
    if (p['id'], it[0]) in have: return False
    have.add((p['id'], it[0]))
    g = it[3]
    if SALE[0] <= d <= SALE[1]: g = int(round(g * .7))
    refund = None
    base = .045
    if it[0] == HALO_ID and HALO[0] <= d <= HALO[1]: base = .62
    if rnd.random() < base:
        refund = stamp(d + dt.timedelta(days=rnd.randrange(0, 3 if base > .5 else 11)))
    purchases.append([None, p['id'], it[0], stamp(d), g, refund])
    return True
bw = [p['buy'] for p in players]
tries = 0
while len(purchases) < 1380 and tries < 100000:
    tries += 1
    p = rnd.choices(players, bw)[0]
    it = rnd.choices(items, [iw[i[0]] for i in items])[0]
    lo = max(p['joined'], Y0, idate.get(it[4], Y0) if it[4] else Y0)
    if lo > Y1: continue
    d = lo + dt.timedelta(days=int(rnd.random() ** 1.2 * span(lo, Y1)))
    if SALE[0] <= d <= SALE[1] or rnd.random() < .8:
        add_purchase(p, it, d)
# Winter Sale bump
sale_buyers = [p for p in players if p['buy'] > 0 and p['joined'] <= SALE[1]]
for _ in range(90):
    p = rnd.choice(sale_buyers); it = rnd.choices(items, [iw[i[0]] for i in items])[0]
    if it[4] and idate[it[4]] > SALE[1]: continue
    add_purchase(p, it, SALE[0] + dt.timedelta(days=rnd.randrange(0, 17)))
# Neon Halo spike (three days in March)
halo = items[0]
eligible = [p for p in players if p['buy'] > 0 and p['joined'] <= HALO[0]]
for p in rnd.sample(eligible, 46):
    add_purchase(p, halo, HALO[0] + dt.timedelta(days=rnd.randrange(0, 3)))
purchases.sort(key=lambda r: r[3])
for k, r in enumerate(purchases): r[0] = 9001 + k
purchases = [r for r in purchases]

# ---------------- Friendships ----------------
fr, seen = [], set()
pw = [0.4 + p['act'] for p in players]
while len(fr) < 500:
    a = rnd.choices(players, pw)[0]
    pool = [q for q in players if q is not a and (a['country'] and q['country'] == a['country'])] if rnd.random() < .55 else players
    b = rnd.choices(pool, [0.4 + q['act'] for q in pool])[0] if pool else rnd.choice(players)
    if a is b: continue
    lo, hi = sorted((a['id'], b['id']))
    if (lo, hi) in seen: continue
    seen.add((lo, hi))
    start = max(a['joined'], b['joined'])
    since = start + dt.timedelta(days=rnd.randrange(0, max(1, span(start, D(2026,9,30)) + 1)))
    fr.append([lo, hi, since.isoformat()])
fr.sort(key=lambda r: (r[0], r[1]))

# ---------------- Write ----------------
T = lambda cols, types, rows: {'columns': cols, 'types': types, 'rows': rows}
data = {
 'Players': T(['PlayerID','Handle','Country','JoinedOn','Tier'], ['INTEGER','TEXT','TEXT','TEXT','TEXT'],
              [[p['id'], p['handle'], p['country'], p['joined'].isoformat(), tiers.get(p['id'])] for p in players]),
 'Characters': T(['CharacterID','Name','Role','ReleasedOn'], ['INTEGER','TEXT','TEXT','TEXT'], [[a, b, c, d.isoformat()] for a, b, c, d in chars]),
 'Seasons': T(['SeasonID','Name','StartsOn','EndsOn'], ['INTEGER','TEXT','TEXT','TEXT'], [[a, b, c.isoformat(), d.isoformat()] for a, b, c, d in seasons]),
 'Matches': T(['MatchID','PlayedAt','SeasonID','Mode','Map','DurationSec'], ['INTEGER','TEXT','INTEGER','TEXT','TEXT','INTEGER'], matches),
 'MatchPlayers': T(['MatchID','PlayerID','CharacterID','Team','Kills','Deaths','Assists','Won'], ['INTEGER','INTEGER','INTEGER','TEXT','INTEGER','INTEGER','INTEGER','INTEGER'], mps),
 'Items': T(['ItemID','Name','Rarity','PriceGems','CharacterID'], ['INTEGER','TEXT','TEXT','INTEGER','INTEGER'], [list(i) for i in items]),
 'Purchases': T(['PurchaseID','PlayerID','ItemID','PurchasedAt','Gems','RefundedAt'], ['INTEGER','INTEGER','INTEGER','TEXT','INTEGER','TEXT'], purchases),
 'Friendships': T(['PlayerID','FriendID','Since'], ['INTEGER','INTEGER','TEXT'], fr),
}
out = root / 'site/datasets/games/data.json'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False))
print({k: len(v['rows']) for k, v in data.items()}, out.stat().st_size, 'bytes')
