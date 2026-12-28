/* SVG gradients keep to three color steps. Four crashed the Android 14 test phone (its WebView is Chrome 113) as soon as the opening
   shelf was drawn, on 2026-12-28: every other effect was switched off in turn, and only the four-step one mattered. Run: node test/gradient_stops.js */
const fs = require('fs'), path = require('path'), src = path.join(__dirname, '..', 'src'), bad = [];
(function walk(d) { for (const f of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, f.name);
  if (f.isDirectory()) walk(p); else if (/\.(js|html|svg)$/.test(f.name)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/<(linear|radial)Gradient[^>]*>[\s\S]*?<\/\1Gradient>/g)) { const n = m[0].split('<stop').length - 1; if (n > 3) bad.push(path.relative(src, p) + ': ' + n + ' steps in ' + m[0].slice(0, 60)); } } })(src);
for (const b of bad) console.log('FAIL ' + b); console.log(bad.length + ' failure(s)'); process.exit(bad.length ? 1 : 0);
