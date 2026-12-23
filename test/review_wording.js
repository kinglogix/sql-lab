// Every warm-up write carries wording that stands alone days later. Run: node test/review_wording.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), E = require(ROOT + '/site/engine.js');
const CONTEXT = /\b(just|see it|previous|previously|rebuild|last lesson|you (just )?(wrote|completed|made|sorted)|query you|your (next|last)|earlier|again|change to make|one change|same as before|from the (lesson|prediction))\b/i;
let bad = 0, n = 0;
for (const f of fs.readdirSync(ROOT + '/concepts/learn/content').filter(f => /^[a-z]+-\d\d.*\.json$/.test(f))) {
  const les = JSON.parse(fs.readFileSync(path.join(ROOT, 'concepts/learn/content', f), 'utf8'));
  for (const s of les.steps) for (const b of s.blocks) {
    if (b.type !== 'write' || !b.warmup) continue;
    n++;
    const fail = m => { bad++; console.log('FAIL', les.id, b.id, m); };
    if (!b.review) { fail('no review wording'); continue; }
    const hit = b.review.match(CONTEXT); if (hit) fail(`leans on context: "${hit[0]}"`);
    if (!/dbo\./.test(b.review)) fail('names no table');
    if (!b.order && E.asksOrder(b.review) !== E.asksOrder(b.prompt)) fail('sort request differs from the graded prompt');
  }
}
console.log(`${n} warm-up writes, ${bad ? bad + ' problem(s)' : 'all stand alone'}`);
process.exit(bad || !n ? 1 : 0);
