// Verify the Credit Portfolio question bank against the practice engine.
// Usage (from anywhere):  node /home/claude/sqlapp/src/credit/verify.js [--dump]
//   --dump  also prints every exercise's first rows (used to write the "check" sentences).
// Exits 1 on any failure.
const ROOT = '/home/claude/sqlapp';
const initSqlJs = require(ROOT + '/dl/sql-asm.js');
const E = require(ROOT + '/site/engine.js');
const data = require(ROOT + '/site/datasets/credit/data.json');
const Q = require(ROOT + '/site/datasets/credit/questions.json');
const DUMP = process.argv.includes('--dump');

// deterministic shuffle (mulberry32)
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffled(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Sample alternative (should pass) and wrong (should fail) answers.
const SAMPLES = {
  'R1.2': {
    alt: `SELECT ROUND(AVG(CommitmentAmount),2), SUM(CommitmentAmount), COUNT(FacilityID), FacilityType FROM Facilities GROUP BY FacilityType`,
    wrong: `SELECT FacilityType, COUNT(*), SUM(CommitmentAmount), AVG(InterestRate) FROM Facilities GROUP BY FacilityType` },
  'R1.4': {
    alt: `SELECT RatingCode, COUNT(FacilityID), SUM(OutstandingBalance) FROM MonthlySnapshots WHERE YEAR(SnapshotDate)=2025 AND MONTH(SnapshotDate)=12 GROUP BY RatingCode`,
    wrong: `SELECT RatingCode, COUNT(*), SUM(OutstandingBalance) FROM MonthlySnapshots GROUP BY RatingCode` },
  'R2.4': {
    alt: `SELECT BorrowerID, BorrowerName, OnboardDate FROM dbo.Borrowers WHERE BorrowerID NOT IN (SELECT BorrowerID FROM dbo.Facilities)`,
    wrong: `SELECT BorrowerID, BorrowerName, OnboardDate FROM Borrowers WHERE BorrowerID NOT IN (SELECT BorrowerID FROM Facilities WHERE FacilityType = 'Term Loan')` },
  'R2.7': {
    alt: `SELECT b.Segment, SUM(f.CommitmentAmount), SUM((SELECT COUNT(*) FROM MonthlySnapshots s WHERE s.FacilityID = f.FacilityID)) FROM Borrowers b JOIN Facilities f ON f.BorrowerID = b.BorrowerID GROUP BY b.Segment`,
    wrong: `SELECT b.Segment, SUM(f.CommitmentAmount), COUNT(*) FROM Borrowers b JOIN Facilities f ON f.BorrowerID = b.BorrowerID JOIN MonthlySnapshots s ON s.FacilityID = f.FacilityID GROUP BY b.Segment` },
  'R3.1': {
    alt: `SELECT CASE WHEN r.RatingRank >= 6 THEN 'Criticized' ELSE 'Pass' END flag, COUNT(*), SUM(s.OutstandingBalance) FROM MonthlySnapshots s JOIN RatingScale r ON r.RatingCode = s.RatingCode WHERE s.SnapshotDate = '2025-12-31' GROUP BY CASE WHEN r.RatingRank >= 6 THEN 'Criticized' ELSE 'Pass' END`,
    wrong: `SELECT CASE WHEN RatingCode IN ('CCC','D') THEN 'Criticized' ELSE 'Pass' END f, COUNT(*), SUM(OutstandingBalance) FROM MonthlySnapshots WHERE SnapshotDate = '2025-12-31' GROUP BY CASE WHEN RatingCode IN ('CCC','D') THEN 'Criticized' ELSE 'Pass' END` },
  'R3.4': {
    alt: `WITH x AS (SELECT b.Segment, s.OutstandingBalance bal, CASE WHEN r.RegulatoryClass <> 'Pass' THEN s.OutstandingBalance ELSE 0 END crit FROM MonthlySnapshots s JOIN Facilities f ON f.FacilityID=s.FacilityID JOIN Borrowers b ON b.BorrowerID=f.BorrowerID JOIN RatingScale r ON r.RatingCode=s.RatingCode WHERE s.SnapshotDate='2025-12-31') SELECT Segment, SUM(bal), SUM(crit), 100.0*SUM(crit)/SUM(bal) FROM x GROUP BY Segment`,
    wrong: `SELECT b.Segment, SUM(s.OutstandingBalance), SUM(CASE WHEN s.RatingCode IN ('B','CCC','D') THEN s.OutstandingBalance ELSE 0 END), 100 * COUNT(CASE WHEN s.RatingCode IN ('B','CCC','D') THEN 1 END) / COUNT(*) FROM MonthlySnapshots s JOIN Facilities f ON f.FacilityID=s.FacilityID JOIN Borrowers b ON b.BorrowerID=f.BorrowerID WHERE s.SnapshotDate='2025-12-31' GROUP BY b.Segment` },
  'R4.6': {
    alt: `WITH r AS (SELECT FacilityID, SnapshotDate, OutstandingBalance, RatingCode, ROW_NUMBER() OVER (PARTITION BY FacilityID ORDER BY SnapshotDate DESC) rn FROM MonthlySnapshots) SELECT FacilityID, SnapshotDate, OutstandingBalance, RatingCode FROM r WHERE rn = 1 AND YEAR(SnapshotDate) = 2025 AND MONTH(SnapshotDate) < 12`,
    wrong: `SELECT s.FacilityID, MAX(s.SnapshotDate), MAX(s.OutstandingBalance), MAX(s.RatingCode) FROM MonthlySnapshots s GROUP BY s.FacilityID HAVING MAX(s.SnapshotDate) BETWEEN '2025-01-01' AND '2025-11-30'` },
  'R5.4': {
    alt: `SELECT c.FacilityID, b.BorrowerName, c.SnapshotDate, p.RatingCode, c.RatingCode FROM MonthlySnapshots c JOIN MonthlySnapshots p ON p.FacilityID = c.FacilityID AND p.SnapshotDate = DATEADD(day, -DAY(c.SnapshotDate), c.SnapshotDate) JOIN RatingScale rc ON rc.RatingCode = c.RatingCode JOIN RatingScale rp ON rp.RatingCode = p.RatingCode JOIN Facilities f ON f.FacilityID = c.FacilityID JOIN Borrowers b ON b.BorrowerID = f.BorrowerID WHERE rp.IsInvestmentGrade = 1 AND rc.IsInvestmentGrade = 0`,
    wrong: `WITH h AS (SELECT s.FacilityID, s.SnapshotDate, s.RatingCode, LAG(s.RatingCode) OVER (PARTITION BY s.FacilityID ORDER BY s.SnapshotDate) pr FROM MonthlySnapshots s) SELECT h.FacilityID, b.BorrowerName, h.SnapshotDate, h.pr, h.RatingCode FROM h JOIN Facilities f ON f.FacilityID=h.FacilityID JOIN Borrowers b ON b.BorrowerID=f.BorrowerID WHERE h.pr = 'BBB' AND h.RatingCode = 'BB'` },
  'R5.5': {
    alt: `WITH t AS (SELECT b.Segment, b.BorrowerName, SUM(s.OutstandingBalance) tot, DENSE_RANK() OVER (PARTITION BY b.Segment ORDER BY SUM(s.OutstandingBalance) DESC) rk FROM Borrowers b JOIN Facilities f ON f.BorrowerID=b.BorrowerID JOIN MonthlySnapshots s ON s.FacilityID=f.FacilityID WHERE s.SnapshotDate='2025-12-31' GROUP BY b.Segment, b.BorrowerID, b.BorrowerName) SELECT Segment, BorrowerName, tot, rk FROM t WHERE rk <= 3`,
    wrong: `SELECT TOP 9 b.Segment, b.BorrowerName, SUM(s.OutstandingBalance) tot, RANK() OVER (ORDER BY SUM(s.OutstandingBalance) DESC) rk FROM Borrowers b JOIN Facilities f ON f.BorrowerID=b.BorrowerID JOIN MonthlySnapshots s ON s.FacilityID=f.FacilityID WHERE s.SnapshotDate='2025-12-31' GROUP BY b.Segment, b.BorrowerID, b.BorrowerName ORDER BY tot DESC` },
  'R6.2': {
    alt: `SELECT c.SnapshotDate, c.t, p.t, c.t - p.t, 100.0 * (c.t - p.t) / p.t FROM (SELECT SnapshotDate, SUM(OutstandingBalance) t FROM MonthlySnapshots GROUP BY SnapshotDate) c LEFT JOIN (SELECT SnapshotDate, SUM(OutstandingBalance) t FROM MonthlySnapshots GROUP BY SnapshotDate) p ON p.SnapshotDate = DATEADD(day, -DAY(c.SnapshotDate), c.SnapshotDate)`,
    wrong: `SELECT c.SnapshotDate, c.t, p.t, c.t - p.t, 100.0 * (c.t - p.t) / p.t FROM (SELECT SnapshotDate, SUM(OutstandingBalance) t FROM MonthlySnapshots GROUP BY SnapshotDate) c LEFT JOIN (SELECT SnapshotDate, SUM(OutstandingBalance) t FROM MonthlySnapshots GROUP BY SnapshotDate) p ON p.SnapshotDate = DATEADD(month, -1, c.SnapshotDate)` },
  'R6.8': {
    alt: `SELECT c.SnapshotDate, SUM(c.OutstandingBalance), (SELECT SUM(p.OutstandingBalance) FROM MonthlySnapshots p WHERE p.SnapshotDate = EOMONTH(DATEADD(year, -1, c.SnapshotDate))) py, SUM(c.OutstandingBalance) - (SELECT SUM(p.OutstandingBalance) FROM MonthlySnapshots p WHERE p.SnapshotDate = EOMONTH(DATEADD(year, -1, c.SnapshotDate))) FROM MonthlySnapshots c WHERE c.SnapshotDate >= '2025-01-01' GROUP BY c.SnapshotDate`,
    wrong: `WITH m AS (SELECT SnapshotDate, SUM(OutstandingBalance) t FROM MonthlySnapshots GROUP BY SnapshotDate) SELECT c.SnapshotDate, c.t, p.t, c.t - p.t FROM m c JOIN m p ON p.SnapshotDate = DATEADD(year, -1, c.SnapshotDate) WHERE YEAR(c.SnapshotDate) = 2025` },
  'R7.3': {
    alt: `WITH f AS (SELECT s.OnWatchList w, s.RatingCode rc, r.RatingRank rk, LEAD(r.RatingRank, 3) OVER (PARTITION BY s.FacilityID ORDER BY s.SnapshotDate) fr FROM MonthlySnapshots s JOIN RatingScale r ON r.RatingCode = s.RatingCode) SELECT w, COUNT(fr), SUM(fr > rk), 100.0 * SUM(fr > rk) / COUNT(fr) FROM f WHERE rc <> 'D' AND fr IS NOT NULL GROUP BY w`,
    wrong: `WITH f AS (SELECT s.OnWatchList w, s.RatingCode rc, r.RatingRank rk, LEAD(r.RatingRank, 3) OVER (PARTITION BY s.FacilityID ORDER BY s.SnapshotDate) fr FROM MonthlySnapshots s JOIN RatingScale r ON r.RatingCode = s.RatingCode) SELECT w, COUNT(*), SUM(CASE WHEN fr > rk THEN 1 ELSE 0 END), 100.0 * SUM(CASE WHEN fr > rk THEN 1 ELSE 0 END) / COUNT(*) FROM f WHERE rc <> 'D' GROUP BY w` },
};

initSqlJs().then(SQL => {
  const db = E.load(SQL, data);
  // second copy with every table's rows shuffled: catches results that depend on physical row order
  const r = rng(7);
  const shuf = {};
  for (const [t, spec] of Object.entries(data)) shuf[t] = { ...spec, rows: shuffled(spec.rows, r) };
  const db2 = E.load(SQL, shuf);

  let fails = 0;
  const fail = (id, msg) => { fails++; console.log('FAIL', id, msg); };
  const lessons = new Set(Q.lessons.map(l => l.id));
  const tagCount = {}, diffCount = {};

  console.log('id     rows cols  check');
  for (const e of Q.exercises) {
    for (const k of ['lesson', 'id', 'prompt', 'hint', 'check', 'note', 'queries', 'short', 'concepts', 'difficulty'])
      if (!(k in e)) fail(e.id, 'missing field ' + k);
    if (!lessons.has(e.lesson)) fail(e.id, 'unknown lesson ' + e.lesson);
    if (!e.hint || !e.check || !e.short) fail(e.id, 'empty hint/check/short');
    if (e.short.split(/\s+/).length > 5) fail(e.id, 'short title too long');
    (e.concepts || []).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1);
    diffCount[e.difficulty] = (diffCount[e.difficulty] || 0) + 1;
    let first = null;
    e.queries.forEach((q, qi) => {
      let a, b;
      try { a = E.run(db, q.tsql); b = E.run(db2, q.tsql); }
      catch (err) { fail(e.id + '#' + qi, err.message); return; }
      if (!a.columns.length) fail(e.id, 'zero columns');
      if (!a.rows.length) fail(e.id, 'zero rows');
      if (a.rows.length > 200) fail(e.id, 'too many rows ' + a.rows.length);
      if (a.notes.length) fail(e.id, 'engine notes: ' + a.notes.join(' '));
      if (!E.compare(a, a).pass) fail(e.id, 'self-compare fails');
      const sh = { columns: a.columns, rows: shuffled(a.rows, r) };
      if (!E.compare(sh, a).pass) fail(e.id, 'shuffled-result compare fails');
      const c = E.compare(b, a);
      if (!c.pass) fail(e.id + '#' + qi, 'non-deterministic on shuffled tables: ' + c.why);
      if (qi === 0) first = a;
      else if (first && !E.compare(a, first).pass) fail(e.id + '#' + qi, 'alternative query disagrees: ' + E.compare(a, first).why);
    });
    if (!first) continue;
    console.log(e.id.padEnd(6), String(first.rows.length).padStart(4), String(first.columns.length).padStart(4), ' ', e.check);
    if (DUMP) { console.log('       cols:', first.columns.join(', ')); first.rows.slice(0, 30).forEach(row => console.log('      ', JSON.stringify(row))); }
    // check sentences that start with "N rows" must match the row count
    const m = /^(\d+) rows?\b/.exec(e.check);
    if (m && Number(m[1]) !== first.rows.length) fail(e.id, `check says ${m[1]} rows, got ${first.rows.length}`);
    const s = SAMPLES[e.id];
    if (s) {
      try {
        const ra = E.compare(E.run(db, s.alt), first), rw = E.compare(E.run(db, s.wrong), first);
        if (!ra.pass) fail(e.id, 'sample alternative rejected: ' + ra.why);
        if (rw.pass) fail(e.id, 'sample wrong answer accepted');
        console.log('       sample: alt accepted=' + ra.pass + ', wrong rejected=' + !rw.pass + ' (' + rw.why + ')');
      } catch (err) { fail(e.id, 'sample error: ' + err.message); }
    }
  }

  // ---------------- data story
  const one = sql => E.run(db, sql).rows;
  const story = `
WITH h AS (
  SELECT s.FacilityID, s.SnapshotDate, r.RatingRank rk, r.IsInvestmentGrade ig,
         LAG(r.RatingRank) OVER (PARTITION BY s.FacilityID ORDER BY s.SnapshotDate) prk,
         LAG(r.IsInvestmentGrade) OVER (PARTITION BY s.FacilityID ORDER BY s.SnapshotDate) pig
  FROM MonthlySnapshots s JOIN RatingScale r ON r.RatingCode = s.RatingCode)
SELECT SUM(rk > prk), SUM(rk < prk), SUM(rk - prk >= 2), SUM(pig = 1 AND ig = 0),
       COUNT(DISTINCT CASE WHEN pig = 1 AND ig = 0 THEN FacilityID END) FROM h`;
  const [dn, up, multi, fa, faFac] = one(story)[0];
  console.log('\nDATA STORY');
  console.log('  tables:', Object.entries(data).map(([t, s]) => `${t}=${s.rows.length}`).join(', '));
  console.log(`  monthly rating moves: ${dn} downgrades (${multi} multi-notch), ${up} upgrades`);
  console.log(`  fallen-angel events: ${fa} (${faFac} facilities, ${one("WITH h AS (SELECT s.FacilityID, LAG(r.IsInvestmentGrade) OVER (PARTITION BY s.FacilityID ORDER BY s.SnapshotDate) pig, r.IsInvestmentGrade ig FROM MonthlySnapshots s JOIN RatingScale r ON r.RatingCode=s.RatingCode) SELECT COUNT(DISTINCT f.BorrowerID) FROM h JOIN Facilities f ON f.FacilityID=h.FacilityID WHERE pig=1 AND ig=0")[0][0]} borrowers)`);
  console.log('  defaults:', one('SELECT COUNT(*), COUNT(DISTINCT f.BorrowerID), ROUND(SUM(ExposureAtDefault),2), ROUND(SUM(RecoveryAmount),2) FROM Defaults d JOIN Facilities f ON f.FacilityID=d.FacilityID')[0].join(' | '), '(rows, borrowers, EAD, recoveries)');
  console.log('  wrinkles: borrowers w/o facilities =', one('SELECT COUNT(*) FROM Borrowers b WHERE NOT EXISTS (SELECT 1 FROM Facilities f WHERE f.BorrowerID=b.BorrowerID)')[0][0],
    ', facilities w/o snapshots =', one('SELECT COUNT(*) FROM Facilities f WHERE NOT EXISTS (SELECT 1 FROM MonthlySnapshots s WHERE s.FacilityID=f.FacilityID)')[0][0],
    ', NULL Region =', one('SELECT COUNT(*) FROM Borrowers WHERE Region IS NULL')[0][0],
    ', balance > commitment =', one('SELECT COUNT(*) FROM MonthlySnapshots s JOIN Facilities f ON f.FacilityID=s.FacilityID WHERE s.OutstandingBalance > f.CommitmentAmount')[0][0]);
  console.log('  criticized exposure by month (SnapshotDate, facilities, outstanding M, criticized M, pct, on watch):');
  for (const row of one(`SELECT s.SnapshotDate, COUNT(*), ROUND(SUM(s.OutstandingBalance)/1e6,1), ROUND(SUM(CASE WHEN r.RatingRank>=6 THEN s.OutstandingBalance ELSE 0 END)/1e6,1), ROUND(100.0*SUM(CASE WHEN r.RatingRank>=6 THEN s.OutstandingBalance ELSE 0 END)/SUM(s.OutstandingBalance),1), SUM(s.OnWatchList) FROM MonthlySnapshots s JOIN RatingScale r ON r.RatingCode=s.RatingCode GROUP BY s.SnapshotDate ORDER BY 1`))
    console.log('    ' + row.join('  '));

  console.log('\nTAGS:', Object.entries(tagCount).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t}=${n}`).join(' '));
  console.log('DIFFICULTY:', Object.entries(diffCount).sort().map(([d, n]) => `${d}:${n}`).join(' '));
  const nq = Q.exercises.reduce((n, e) => n + e.queries.length, 0);
  console.log(`\n${Q.lessons.length} lessons, ${Q.exercises.length} exercises, ${nq} queries, ${Object.keys(SAMPLES).length} alt/wrong samples. Failures: ${fails}`);
  process.exit(fails ? 1 : 0);
});
