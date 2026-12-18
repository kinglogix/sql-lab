// Uses the app's real compare() from site/engine.js.  stdin: [{id, got, exp}]  stdout: [{id, pass, why}]
const path = require('path');
const E = require(path.resolve(__dirname, '..', '..', 'site/engine.js'));
let s = ''; process.stdin.on('data', d => s += d).on('end', () => {
  const out = JSON.parse(s).map(p => { try { const r = E.compare(p.got, p.exp); return { id: p.id, pass: r.pass, why: r.why }; }
    catch (e) { return { id: p.id, pass: false, why: 'compare threw: ' + e.message }; } });
  process.stdout.write(JSON.stringify(out));
});
