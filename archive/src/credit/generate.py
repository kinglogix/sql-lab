"""Generate the fictional Credit Portfolio dataset for Northwind SQL Lab.

Deterministic (fixed seed). Writes site/datasets/credit/data.json in the same
format as site/nw.json: {Table: {columns, types, rows}}.

Usage (from /home/claude/sqlapp):  python3 src/credit/generate.py

Story built into the data (all names are made up):
- Obligor (borrower) ratings drive every facility of that borrower.
- Ratings are mostly stable; occasional one-notch moves, a few multi-notch drops.
- Scripted "fallen angels" (BBB -> BB or worse), "rising stars" (BB -> BBB) and
  three defaults (slide to CCC, then D with DaysPastDue >= 90 and a Defaults row).
- Watch-list flags tend to switch on 1-3 months before a downgrade.
- Term loans amortize, revolvers fluctuate, letters of credit are fairly flat;
  balances never exceed the commitment.
Teaching wrinkles: two borrowers with no facilities, one facility with no
snapshots yet (originates January 2026), two borrowers with a NULL Region.
"""
import json, random, pathlib, datetime as dt, calendar

SEED = 20251231
rng = random.Random(SEED)
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'site/datasets/credit/data.json'

# ---------------------------------------------------------------- helpers
def eom(y, m):
    return dt.date(y, m, calendar.monthrange(y, m)[1])

MONTHS = [eom(2024 + i // 12, i % 12 + 1) for i in range(24)]   # 2024-01-31 .. 2025-12-31
iso = lambda d: d.isoformat()

def rand_date(a, b):
    return a + dt.timedelta(days=rng.randint(0, (b - a).days))

def add_years(d, n):
    try:
        return d.replace(year=d.year + n)
    except ValueError:
        return d.replace(year=d.year + n, day=28)

def months_between(a, b):
    return (b.year - a.year) * 12 + (b.month - a.month)

# ---------------------------------------------------------------- rating scale
SCALE = [  # code, rank, IG, regulatory class
    ('AAA', 1, 1, 'Pass'), ('AA', 2, 1, 'Pass'), ('A', 3, 1, 'Pass'), ('BBB', 4, 1, 'Pass'),
    ('BB', 5, 0, 'Pass'), ('B', 6, 0, 'Special Mention'), ('CCC', 7, 0, 'Substandard'),
    ('D', 8, 0, 'Doubtful'),
]
CODE = {r: c for c, r, _, _ in SCALE}

# ---------------------------------------------------------------- borrowers
PREFIX = ['Copperline', 'Saguaro Ridge', 'Bluestem', 'Ironwood', 'Northgate', 'Redrock Valley', 'Silvercrest',
          'Harborview', 'Tallgrass', 'Quarry Point', 'Lakeshore', 'Pinecrest', 'Granite Peak', 'Cobalt Bay',
          'Brightwater', 'Stonebridge', 'Juniper Hill', 'Falcon Crest', 'Amberfield', 'Cedar Hollow',
          'Driftwood', 'Elmstead', 'Foxglove', 'Goldleaf', 'Hollow Creek', 'Indigo Mesa', 'Kestrel',
          'Larkspur', 'Maplewood', 'Nightjar', 'Oakhaven', 'Prairie Wind', 'Quillfeather', 'Riverbend',
          'Sandpiper', 'Thornbury', 'Umberfield', 'Vervain', 'Willowmere', 'Yarrow', 'Zephyr Point',
          'Arrowleaf', 'Birchwood', 'Clearwater Flats', 'Dunmore', 'Emberly', 'Fernhill', 'Glenrock',
          'Heathcote', 'Ivory Coast Road', 'Jasperton', 'Kingsfold', 'Lindenhall', 'Moonridge',
          'Nettlebrook', 'Orchard Lane', 'Pebble Creek', 'Ravenhurst', 'Sablewood', 'Tamarack',
          'Upland Gate', 'Vistaridge', 'Wrenfield', 'Ashgrove', 'Bramblecot', 'Coralline']
SUFFIX = {
    'Manufacturing': ['Precision Parts', 'Fabrication', 'Industrial Works', 'Components'],
    'Healthcare': ['Health Partners', 'Medical Group', 'Care Services', 'Clinics'],
    'Technology': ['Software', 'Data Systems', 'Networks', 'Analytics'],
    'Retail': ['Outfitters', 'Markets', 'Home Goods', 'Stores'],
    'Energy': ['Energy', 'Power', 'Midstream', 'Solar'],
    'Transportation': ['Logistics', 'Freight', 'Transit', 'Carriers'],
    'Agriculture': ['Farms', 'Growers', 'Agri Supply', 'Orchards'],
    'Hospitality': ['Hospitality', 'Resorts', 'Inns', 'Restaurant Group'],
    'Construction': ['Builders', 'Contracting', 'Construction', 'Site Works'],
    'Real Estate': ['Properties', 'Realty Partners', 'Office REIT', 'Industrial Parks', 'Apartments', 'Retail Centers'],
}
CORP_IND = ['Manufacturing', 'Healthcare', 'Technology', 'Retail', 'Energy', 'Transportation',
            'Agriculture', 'Hospitality', 'Construction']
FORM = ['LLC', 'Inc.', 'Co.', 'Holdings', 'Group LP']
REGIONS = {'West': ['AZ', 'CA', 'NV', 'WA', 'CO'], 'Central': ['TX', 'IL', 'OH', 'MN', 'MO'],
           'East': ['NY', 'NJ', 'FL', 'GA', 'MA']}
RMS = ['Dana Whitfield', 'Marcus Ortega', 'Priya Raman', 'Tom Kessler', 'Alicia Brandt',
       'Jordan Pike', 'Mei Takahashi', 'Sam Okafor']

N_BORROWERS = 124
borrowers = []
used = set()
prefixes = PREFIX[:]
rng.shuffle(prefixes)
for i in range(N_BORROWERS):
    bid = 101 + i
    seg = rng.choices(['Large Corporate', 'Middle Market', 'Commercial Real Estate'], [0.25, 0.5, 0.25])[0]
    ind = 'Real Estate' if seg == 'Commercial Real Estate' else rng.choice(CORP_IND)
    while True:
        name = f"{rng.choice(PREFIX)} {rng.choice(SUFFIX[ind])} {rng.choice(FORM)}"
        if name not in used:
            used.add(name); break
    region = rng.choices(list(REGIONS), [0.38, 0.3, 0.32])[0]
    state = rng.choice(REGIONS[region])
    onboard = rand_date(dt.date(2012, 1, 1), dt.date(2023, 12, 31))
    borrowers.append(dict(BorrowerID=bid, BorrowerName=name, Industry=ind, Segment=seg, Region=region,
                          State=state, OnboardDate=onboard, RelationshipManager=rng.choice(RMS)))

# wrinkle: two brand-new borrowers with no facilities yet
for k, (seg, ind, st, reg, d) in enumerate([
        ('Middle Market', 'Technology', 'AZ', 'West', dt.date(2025, 11, 3)),
        ('Commercial Real Estate', 'Real Estate', 'FL', 'East', dt.date(2025, 12, 8))]):
    bid = 101 + N_BORROWERS + k
    name = ['Saguaro Ridge Data Systems LLC', 'Coralline Apartments Holdings'][k]
    borrowers.append(dict(BorrowerID=bid, BorrowerName=name, Industry=ind, Segment=seg, Region=reg, State=st,
                          OnboardDate=d, RelationshipManager=rng.choice(RMS)))
# wrinkle: two borrowers whose Region was never captured
for b in rng.sample(borrowers[:N_BORROWERS], 2):
    b['Region'] = None

# ---------------------------------------------------------------- initial ratings
def initial_rank(seg):
    if seg == 'Large Corporate':
        return rng.choices([2, 3, 4, 5], [0.08, 0.35, 0.42, 0.15])[0]
    if seg == 'Middle Market':
        return rng.choices([3, 4, 5, 6], [0.1, 0.35, 0.4, 0.15])[0]
    return rng.choices([3, 4, 5, 6], [0.08, 0.4, 0.4, 0.12])[0]

active = borrowers[:N_BORROWERS]
for b in active:
    b['r0'] = initial_rank(b['Segment'])

# ---------------------------------------------------------------- facilities
COMMIT = {'Large Corporate': (25e6, 150e6), 'Middle Market': (2e6, 25e6), 'Commercial Real Estate': (5e6, 60e6)}
facilities = []
fid = 1001
for b in active:
    seg = b['Segment']
    n = rng.choices([1, 2, 3], [0.45, 0.4, 0.15])[0]
    for _ in range(n):
        if seg == 'Commercial Real Estate':
            ftype = rng.choices(['Term Loan', 'Revolver', 'Letter of Credit'], [0.8, 0.12, 0.08])[0]
        else:
            ftype = rng.choices(['Term Loan', 'Revolver', 'Letter of Credit'], [0.42, 0.43, 0.15])[0]
        lo, hi = COMMIT[seg]
        amt = round(rng.uniform(lo, hi) / 250000) * 250000
        if ftype == 'Letter of Credit':
            amt = round(amt * 0.25 / 250000) * 250000 or 250000
        term = rng.choice([3, 4, 5, 5, 7]) if ftype != 'Letter of Credit' else rng.choice([1, 2, 3])
        while True:
            start = max(b['OnboardDate'], dt.date(2018, 1, 1))
            if rng.random() < 0.18 or start > dt.date(2023, 11, 1):
                orig = rand_date(dt.date(2024, 1, 5), dt.date(2025, 11, 28))   # new business in the window
            else:
                orig = rand_date(start, dt.date(2023, 12, 20))
            mat = add_years(orig, term)
            if mat > dt.date(2024, 3, 15):
                break
        rate = round(4.25 + 0.55 * b['r0'] + rng.uniform(-0.4, 0.9) + (0.5 if ftype == 'Revolver' else 0), 2)
        secured = 1 if seg == 'Commercial Real Estate' else int(rng.random() < 0.55)
        facilities.append(dict(FacilityID=fid, BorrowerID=b['BorrowerID'], FacilityType=ftype,
                               CommitmentAmount=float(amt), OriginationDate=orig, MaturityDate=mat,
                               InterestRate=rate, IsSecured=secured))
        fid += 1

# ---------------------------------------------------------------- rating paths (borrower level)
T = len(MONTHS)
paths, watch = {}, {}
bbb = [b for b in active if b['r0'] == 4]
bb = [b for b in active if b['r0'] == 5]
long_lived = {b['BorrowerID'] for b in active}
for f in facilities:   # defaulters need facilities on the book for the whole window
    if f['OriginationDate'] > dt.date(2023, 12, 31) or f['MaturityDate'] < dt.date(2026, 6, 30):
        long_lived.discard(f['BorrowerID'])
weak = [b for b in active if b['r0'] in (5, 6) and b['BorrowerID'] in long_lived]
fallen = rng.sample(bbb, 6)
rising = rng.sample([b for b in bb if b not in fallen], 3)
defaulters = rng.sample([b for b in weak if b not in rising], 3)
scripted = {b['BorrowerID'] for b in fallen + rising + defaulters}

events = {}   # bid -> {month_index: new_rank}
for b in fallen:
    m = rng.randint(4, 21)
    events[b['BorrowerID']] = {m: rng.choice([5, 5, 5, 6])}
    if rng.random() < 0.4 and m + 4 < T:                      # some keep sliding
        events[b['BorrowerID']][m + rng.randint(3, 5) if m + 5 < T else m + 4] = None   # one more notch
for b in rising:
    events[b['BorrowerID']] = {rng.randint(5, 20): 4}
def_month = {}
for b, m in zip(defaulters, [9, 15, 19]):
    def_month[b['BorrowerID']] = m
    ev = {m - 5: 6 if b['r0'] == 5 else None, m - 2: 7, m: 8}
    events[b['BorrowerID']] = {k: v for k, v in ev.items()}

for b in active:
    bid = b['BorrowerID']
    r = b['r0']
    path = []
    ev = events.get(bid, {})
    for t in range(T):
        if t in ev:
            r = ev[t] if ev[t] is not None else min(r + 1, 7)
        elif bid not in def_month and t > 0:
            u = rng.random()
            if bid in scripted:
                pass                                      # scripted borrowers only move on their events
            elif u < 0.008 and r < 7:
                r += 1
            elif u < 0.0105 and r < 6:
                r += 2                                    # rare two-notch drop
            elif u < 0.026 and r > 2:
                r -= 1
        if bid in def_month and t > def_month[bid]:
            r = 8
        path.append(r)
    # keep random walkers out of D and below CCC; non-scripted borrowers never default
    paths[bid] = [min(x, 7) if bid not in def_month else x for x in path]

# watch list: on 1-3 months before a downgrade (70%), stays on after, sticky for weak credits
for b in active:
    bid = b['BorrowerID']
    p = paths[bid]
    w = [0] * T
    for t in range(1, T):
        if p[t] > p[t - 1]:
            if rng.random() < 0.75:
                lead = rng.randint(1, 3)
                for k in range(max(0, t - lead), t):
                    w[k] = 1
            for k in range(t, min(T, t + rng.randint(2, 6))):
                w[k] = 1
    for t in range(T):
        if p[t] >= 7:
            w[t] = 1
        elif p[t] == 6 and rng.random() < 0.08:
            w[t] = 1
    # a few false alarms (watch, then no downgrade)
    if rng.random() < 0.06:
        s = rng.randint(0, T - 4)
        for k in range(s, s + rng.randint(2, 4)):
            w[k] = 1
    watch[bid] = w

# wrinkle: a facility booked but not yet funded -> no snapshots
host = next(b for b in active if b['Segment'] == 'Middle Market' and paths[b['BorrowerID']][-1] <= 4)
facilities.append(dict(FacilityID=fid, BorrowerID=host['BorrowerID'], FacilityType='Term Loan',
                       CommitmentAmount=12500000.0, OriginationDate=dt.date(2026, 1, 15),
                       MaturityDate=dt.date(2031, 1, 15), InterestRate=6.85, IsSecured=1))

# ---------------------------------------------------------------- snapshots + defaults
snaps, defaults = [], []
resolved_after = {}   # borrower -> month index after which defaulted facilities leave the book
first_def = min(def_month, key=def_month.get)
resolved_after[first_def] = def_month[first_def] + 3

for f in facilities:
    bid = f['BorrowerID']
    p, w = paths[bid], watch[bid]
    amt = f['CommitmentAmount']
    orig, mat = f['OriginationDate'], f['MaturityDate']
    term_m = max(1, months_between(orig, mat))
    if f['FacilityType'] == 'Term Loan':
        drawn0 = rng.uniform(0.88, 1.0); balloon = rng.uniform(0.3, 0.6)
    elif f['FacilityType'] == 'Revolver':
        util = rng.uniform(0.2, 0.7)
    else:
        lc = rng.uniform(0.6, 1.0)
    dpd_prev = 0
    ead = None
    for t, d in enumerate(MONTHS):
        if not (orig <= d < mat):
            continue
        if bid in resolved_after and t > resolved_after[bid]:
            continue
        r = p[t]
        if f['FacilityType'] == 'Term Loan':
            el = months_between(orig, d)
            bal = amt * drawn0 * (1 - (1 - balloon) * el / term_m)
        elif f['FacilityType'] == 'Revolver':
            util += rng.gauss(0, 0.05) + (0.04 if r >= 6 else 0)
            util = min(0.98, max(0.04, util))
            bal = amt * util
        else:
            bal = amt * min(1.0, lc * rng.uniform(0.97, 1.03))
        if r == 8:
            if ead is None:
                ead = round(bal, 2)
            bal = ead
        bal = round(min(bal, amt), 2)
        # days past due
        if r == 8:
            dpd = 90 if dpd_prev < 90 else dpd_prev + 30
        elif r == 7:
            dpd = rng.choice([0, 30, 30, 60])
        elif r == 6:
            dpd = 30 if rng.random() < 0.06 else 0
        else:
            dpd = 30 if rng.random() < 0.004 else 0
        dpd_prev = dpd
        snaps.append([iso(d), f['FacilityID'], bal, CODE[r], dpd, w[t]])
        if r == 8 and len([1 for s in defaults if s[0] == f['FacilityID']]) == 0:
            ddate = d.replace(day=rng.randint(6, 24))
            rec = round(ead * rng.uniform(0.3, 0.75), 2)
            defaults.append([f['FacilityID'], iso(ddate), ead, rec])

snaps.sort(key=lambda s: (s[0], s[1]))
defaults.sort()

# ---------------------------------------------------------------- write
data = {
    'Borrowers': {
        'columns': ['BorrowerID', 'BorrowerName', 'Industry', 'Segment', 'Region', 'State', 'OnboardDate',
                    'RelationshipManager'],
        'types': ['INTEGER', 'TEXT', 'TEXT', 'TEXT', 'TEXT', 'TEXT', 'TEXT', 'TEXT'],
        'rows': [[b['BorrowerID'], b['BorrowerName'], b['Industry'], b['Segment'], b['Region'], b['State'],
                  iso(b['OnboardDate']), b['RelationshipManager']] for b in borrowers]},
    'Facilities': {
        'columns': ['FacilityID', 'BorrowerID', 'FacilityType', 'CommitmentAmount', 'OriginationDate',
                    'MaturityDate', 'InterestRate', 'IsSecured'],
        'types': ['INTEGER', 'INTEGER', 'TEXT', 'REAL', 'TEXT', 'TEXT', 'REAL', 'INTEGER'],
        'rows': [[f['FacilityID'], f['BorrowerID'], f['FacilityType'], f['CommitmentAmount'],
                  iso(f['OriginationDate']), iso(f['MaturityDate']), f['InterestRate'], f['IsSecured']]
                 for f in facilities]},
    'RatingScale': {
        'columns': ['RatingCode', 'RatingRank', 'IsInvestmentGrade', 'RegulatoryClass'],
        'types': ['TEXT', 'INTEGER', 'INTEGER', 'TEXT'],
        'rows': [list(r) for r in SCALE]},
    'MonthlySnapshots': {
        'columns': ['SnapshotDate', 'FacilityID', 'OutstandingBalance', 'RatingCode', 'DaysPastDue', 'OnWatchList'],
        'types': ['TEXT', 'INTEGER', 'REAL', 'TEXT', 'INTEGER', 'INTEGER'],
        'rows': snaps},
    'Defaults': {
        'columns': ['FacilityID', 'DefaultDate', 'ExposureAtDefault', 'RecoveryAmount'],
        'types': ['INTEGER', 'TEXT', 'REAL', 'REAL'],
        'rows': defaults},
}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(data, separators=(',', ':')))
print('wrote', OUT, OUT.stat().st_size, 'bytes')
for k, v in data.items():
    print(f'  {k:17s} {len(v["rows"]):6d} rows')
print('  fallen-angel borrowers:', [b['BorrowerID'] for b in fallen])
print('  rising-star borrowers:', [b['BorrowerID'] for b in rising])
print('  defaulted borrowers:', {k: iso(MONTHS[v]) for k, v in def_month.items()})
