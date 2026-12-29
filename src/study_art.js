/* study_art.js: the study, drawn as SVG strings. No app or DOM dependencies.
   StudyArt.svg({time,weather,findings,pins,files,laptop,season,reduced,aspect}) -> the view over the desk to the window: 412 wide,
   or 724-1180 wide when aspect (container width / height) is 0.75 or more.
   StudyArt.band({...,width,height}) -> Home strip, 92 high and as wide as its container needs.
   StudyArt.spots = tall-room hit areas; StudyArt.spotsFor(opts, 'room'|'band') for every composition.
   The art has its own light (time of day), so its colours are kept here, near the app tokens. */
(function (g) {
  'use strict';
  var uid = 0;
  var PAL = {
    day:     { ink:'#4a2f2a', wa:'#e6d0aa', wb:'#f0e0c2', trim:'#dcc298', fl:'#c59a70', fl2:'#a97f58', wd:'#b07d54', wdl:'#c9996b', wdd:'#85583d', pa:'#f8eeda', cork:'#c39468', sky:'#a9c4c9', sky2:'#ecdcc0', far:'#a3b7aa', mid:'#829d91', near:'#667f78', win:'#f3e2b8', winO:.45, cloth:'#c98d74', cloth2:'#ab6f5c', rug:'#7f9a92', rug2:'#a9bcb0', metal:'#6f605c', scr:'#342c3e', sh:'#5a3424', shO:.2, glow:'#ffd9a0', glowO:.3, leaf:'#64835f', leaf2:'#82a077', pot:'#bd7356' },
    evening: { ink:'#3d2430', wa:'#a96f58', wb:'#c98f68', trim:'#96604c', fl:'#85523f', fl2:'#673e34', wd:'#8c5540', wdl:'#ad7050', wdd:'#643a30', pa:'#f2dcba', cork:'#a46c4c', sky:'#6e648c', sky2:'#f0a873', far:'#a77a80', mid:'#7d5b70', near:'#55405a', win:'#ffd58f', winO:.85, cloth:'#a7574a', cloth2:'#843f39', rug:'#526b6b', rug2:'#7d8d82', metal:'#57414a', scr:'#2a2034', sh:'#2c0f14', shO:.3, glow:'#ffbd6a', glowO:.55, leaf:'#4f6a4e', leaf2:'#6b8560', pot:'#9d5340' },
    night:   { ink:'#15102a', wa:'#242040', wb:'#322c52', trim:'#2a2546', fl:'#3b2c42', fl2:'#2a2033', wd:'#684650', wdl:'#83595a', wdd:'#48303f', pa:'#d8c8b4', cork:'#705048', sky:'#161c3c', sky2:'#4a4274', far:'#383864', mid:'#2a2b50', near:'#1c1d38', win:'#ffce85', winO:.95, cloth:'#724659', cloth2:'#553448', rug:'#385460', rug2:'#587078', metal:'#453f5a', scr:'#17142a', sh:'#07040f', shO:.42, glow:'#ffb45e', glowO:.62, leaf:'#3d5c55', leaf2:'#54746a', pot:'#80475a' }
  };
  var SPINE = ['#94483a','#48706c','#9a7a3c','#5d7254','#76507a','#a9633f','#4f5f82','#8a5a5e','#6d7a46','#a4524a','#416a78','#8c6a48'];

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function n(v) { return Math.round(v * 10) / 10; }
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  /* path with ink outline; rect; soft ellipse */
  function P(d, f, w, x) { return '<path d="' + d + '" fill="' + f + '"' + (w === 0 ? ' stroke="none"' : w ? ' stroke-width="' + w + '"' : '') + (x ? ' ' + x : '') + '/>'; }
  function box(x, y, w, h, r) { r = Math.max(0, Math.min(r || 0, w / 2, h / 2)); return r ? 'M' + n(x + r) + ' ' + n(y) + 'h' + n(w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'v' + n(h - 2 * r) + 'q0 ' + r + ' -' + r + ' ' + r + 'h-' + n(w - 2 * r) + 'q-' + r + ' 0 -' + r + ' -' + r + 'v-' + n(h - 2 * r) + 'q0 -' + r + ' ' + r + ' -' + r + 'Z' : 'M' + n(x) + ' ' + n(y) + 'h' + n(w) + 'v' + n(h) + 'h' + n(-w) + 'Z'; }
  function R(x, y, w, h, f, sw, r, extra) { return P(box(x, y, w, h, r), f, sw, extra); }
  function E(cx, cy, rx, ry, f, sw, extra) { return '<ellipse cx="' + n(cx) + '" cy="' + n(cy) + '" rx="' + n(rx) + '" ry="' + n(ry) + '" fill="' + f + '"' + (sw === 0 ? ' stroke="none"' : sw ? ' stroke-width="' + sw + '"' : '') + (extra ? ' ' + extra : '') + '/>'; }
  function L(d, col, w, o) { return '<path d="' + d + '" fill="none"' + (col ? ' stroke="' + col + '"' : '') + (w ? ' stroke-width="' + w + '"' : '') + (o ? ' opacity="' + o + '"' : '') + '/>'; }

  function Scene(o, W, H) {
    var time = PAL[o.time] ? o.time : 'day', c = PAL[time], id = 'sa' + (++uid), out = [], defs = [], ng = 0;
    var weather = o.weather || (o.season === 'christmas' ? 'snow' : 'clear');
    var S = {
      o: o, c: c, W: W, H: H, id: id, time: time, weather: weather, night: time === 'night', xmas: o.season === 'christmas',
      /* hand-drawn layer (wobbles) / plain layer (text, light, motion: never filtered) */
      ink: function (s) { out.push([1, s]); }, raw: function (s) { out.push([0, s]); },
      def: function (s) { defs.push(s); },
      grad: function (stops, dir, radial) {
        var gid = id + 'g' + (++ng), s = stops.map(function (t) { return '<stop offset="' + t[0] + '" stop-color="' + t[1] + '" stop-opacity="' + (t[2] == null ? 1 : t[2]) + '"/>'; }).join('');
        defs.push(radial ? '<radialGradient id="' + gid + '">' + s + '</radialGradient>' : '<linearGradient id="' + gid + '"' + (dir === 'x' ? ' x2="1" y2="0"' : ' x2="0" y2="1"') + '>' + s + '</linearGradient>');
        return 'url(#' + gid + ')';
      },
      shadow: function (cx, cy, rx, ry, k) { S.raw(E(cx, cy, rx, ry, S.soft, 0, 'opacity="' + (k || 1) + '"')); },
      out: function (label, cls) {
        var body = '', on = false;
        out.forEach(function (p) {
          if (p[0] && !on) body += '<g filter="url(#' + id + 'w)">';
          if (!p[0] && on) body += '</g>';
          on = !!p[0]; body += p[1];
        });
        if (on) body += '</g>';
        /* a <style> in one inline SVG reaches the whole page, so a still picture carries no animation classes at all */
        if (o.reduced) body = body.replace(/ class="sa-[a-z]+"/g, '');
        var css = o.reduced ? '' : '<style>@media (prefers-reduced-motion:no-preference){.sa-rain{animation:sa-fall 1.3s linear infinite}.sa-snow{animation:sa-fall 11s linear infinite}.sa-steam{animation:sa-steam 7s ease-in-out infinite}.sa-glow{animation:sa-glow 9s ease-in-out infinite}.sa-bulb{animation:sa-glow 6s ease-in-out infinite}}@keyframes sa-fall{to{transform:translateY(96px)}}@keyframes sa-steam{0%,100%{opacity:.2;transform:translateY(2px)}50%{opacity:.7;transform:translateY(-3px)}}@keyframes sa-glow{0%,100%{opacity:1}45%{opacity:.9}55%{opacity:.96}}</style>';
        return '<svg xmlns="http://www.w3.org/2000/svg" class="study-art ' + cls + '" viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="100%" preserveAspectRatio="' + (cls === 'study-tall' ? 'xMidYMin' : 'xMidYMid') + ' slice" role="img" aria-label="' + label + '" stroke="' + c.ink + '" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">' + css +
          '<defs><filter id="' + id + 'w" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.8"/><feGaussianBlur stdDeviation=".3"/></filter>' + defs.join('') + '</defs>' + body + '</svg>';
      }
    };
    S.soft = S.grad([[0, c.sh, c.shO * 1.6], [.6, c.sh, c.shO * .7], [1, c.sh, 0]], 0, true);
    S.halo = S.grad([[0, c.glow, c.glowO], [.4, c.glow, c.glowO * .42], [1, c.glow, 0]], 0, true);
    return S;
  }

  function ceiling(S) {
    var c = S.c, W = S.W, i, x, s = '', w = '', span = W / Math.max(2, Math.round(W / 200));
    for (x = 0; x < W - 1; x += span) w += 'M' + n(x) + ' 8Q' + n(x + span / 2) + ' 42 ' + n(x + span) + ' 8';
    S.ink(L(w, null, 1.3));
    var cols = S.xmas ? ['#d9705c', '#e8b75c', '#7fae86'] : ['#f3c675'];
    for (i = 0, x = 16; x < W; x += 28, i++) {
      var t = (x % span) / span, y = 8 + 68 * t * (1 - t) + 4;
      if (S.time !== 'day' || S.xmas) s += E(x, y + 3, 11, 11, S.halo, 0, 'opacity=".8"');
      s += E(x, y + 3, 2.6, 3.8, cols[i % cols.length], 1.1);
    }
    S.raw('<g class="sa-bulb">' + s + '</g>');
  }

  /* ---------- window and the city outside ---------- */
  function win(S, x, y, w, h, small) {
    var c = S.c, wx = S.weather, r = rnd(11), i, s, b = y + h, clip = S.id + 'c', f = small ? 3 : 9;
    var dull = wx !== 'clear';
    S.def('<clipPath id="' + clip + '"><path d="' + box(x, y, w, h) + '"/></clipPath>');
    S.shadow(x + w / 2 + 4, y + h / 2 + 8, w * .68, h * .68, .7);
    S.ink(R(x - f, y - f, w + 2 * f, h + 2 * f, c.wd, 1.6, 3));
    s = '<g clip-path="url(#' + clip + ')" stroke="none">' + R(x, y, w, h, S.grad([[0, c.sky], [1, c.sky2]]), 0);
    if (dull) s += R(x, y, w, h, S.night ? '#3a3c55' : '#8d929a', 0, 0, 'opacity="' + (wx === 'snow' ? .22 : .34) + '"');
    if (!dull) {
      var mx = x + w * .74, my = y + h * (S.time === 'evening' ? .46 : .18), mr = Math.min(w, h) * .065;
      s += E(mx, my, mr * 4, mr * 4, S.halo, 0) + (S.night ? P('M' + n(mx) + ' ' + n(my - mr) + 'a' + n(mr) + ' ' + n(mr) + ' 0 1 0 ' + n(mr * .94) + ' ' + n(mr * 1.34) + 'a' + n(mr * .86) + ' ' + n(mr * .86) + ' 0 0 1 ' + n(-mr * .94) + ' ' + n(-mr * 1.34) + 'Z', '#f1e6c6', 0) : E(mx, my, mr, mr, S.time === 'day' ? '#f8e8ba' : '#ffcf8a', 0));
      if (S.night) { for (i = 0; i < 16; i++) s += E(x + r() * w, y + r() * h * .4, .8, .8, '#e8e0f0', 0, 'opacity="' + n(.3 + r() * .5) + '"'); }
    }
    /* clouds */
    var cloud = function (cx, cy, k) { return P('M' + n(cx - 30 * k) + ' ' + n(cy) + 'q' + n(4 * k) + ' ' + n(-11 * k) + ' ' + n(17 * k) + ' ' + n(-7 * k) + 'q' + n(8 * k) + ' ' + n(-13 * k) + ' ' + n(23 * k) + ' ' + n(-3 * k) + 'q' + n(16 * k) + ' 0 ' + n(20 * k) + ' ' + n(10 * k) + 'Z', S.night ? '#56537e' : dull ? '#d5d2cc' : S.time === 'evening' ? '#eab093' : '#f4ead6', 0, 'opacity=".65"'); };
    s += cloud(x + w * .28, y + h * .24, w / 230) + (dull || S.time === 'evening' ? cloud(x + w * .72, y + h * .14, w / 180) + cloud(x + w * .55, y + h * .36, w / 290) : '');
    /* hills */
    s += P('M' + x + ' ' + n(y + h * .66) + 'q' + n(w * .2) + ' ' + n(-h * .2) + ' ' + n(w * .45) + ' ' + n(-h * .04) + 't' + n(w * .55) + ' ' + n(-h * .1) + 'V' + b + 'H' + x + 'Z', c.far, 0);
    if (wx === 'snow') s += L('M' + x + ' ' + n(y + h * .66) + 'q' + n(w * .2) + ' ' + n(-h * .2) + ' ' + n(w * .45) + ' ' + n(-h * .04) + 't' + n(w * .55) + ' ' + n(-h * .1), '#e9e7ee', 3, .7);
    /* two rows of buildings */
    var lit = '', roofs = '';
    [[c.mid, .3, .2, 1], [c.near, .14, .14, 2]].forEach(function (row) {
      var bx = x - 4, k;
      while (bx < x + w) {
        var bw = w * (.09 + r() * .08), bh = h * (row[1] + r() * row[2]), by = b - bh;
        s += R(bx, by, bw, bh, row[0], 0);
        roofs += 'M' + n(bx) + ' ' + n(by) + 'h' + n(bw);
        if (r() > .7 && !small) s += R(bx + bw * .25, by - 7, bw * .34, 7, row[0], 0) + L('M' + n(bx + bw * .7) + ' ' + n(by) + 'v-13', row[0], 1.2);
        for (k = 0; k < (small ? 3 : 9); k++) {
          var px = bx + 3 + (k % 3) * (bw - 8) / 2.4, py = by + 6 + Math.floor(k / 3) * 10;
          if (r() > (S.night ? .52 : .62) && py < b - 6) lit += 'M' + n(px) + ' ' + n(py) + 'h2.6v3.6h-2.6Z';
        }
        bx += bw + r() * 3;
      }
    });
    s += P(lit, c.win, 0, 'opacity="' + c.winO + '"');
    if (wx === 'snow') s += L(roofs, '#eeedf4', 2.6, .85);
    if (S.o.season === 'autumn') for (i = 0; i < 9; i++) s += E(x + r() * w, y + h * (.3 + r() * .6), 3.4, 1.8, i % 2 ? '#c5743f' : '#a94f37', 0);
    s += '</g>';
    S.raw(s);
    /* weather: falls in a 96 px loop behind the glazing bars */
    if (wx === 'rain' || wx === 'snow') {
      var fall = '', one = [], k = Math.round(w / (wx === 'rain' ? 9 : 14));
      for (i = 0; i < k; i++) one.push([x + r() * w, r() * 96]);
      for (var t = y - 96; t < b; t += 96) one.forEach(function (p) {
        fall += wx === 'rain' ? 'M' + n(p[0]) + ' ' + n(t + p[1]) + 'l-3 12' : 'M' + n(p[0]) + ' ' + n(t + p[1]) + 'h.1';
      });
      S.raw('<g clip-path="url(#' + clip + ')"><g class="sa-' + wx + '">' + L(fall, wx === 'rain' ? (S.night ? '#b6c2e8' : '#f4f1ea') : '#f1eff6', wx === 'rain' ? 1 : small ? 2 : 3.2, wx === 'rain' ? .5 : .85) + '</g></g>');
      if (wx === 'rain' && !small) {
        var drops = '', trails = '';
        for (i = 0; i < 34; i++) { var dx = x + 5 + r() * (w - 10), dy = y + 8 + r() * (h - 16), q = 1.2 + r() * 1.3; drops += 'M' + n(dx) + ' ' + n(dy - q * 1.6) + 'q' + n(q * 1.3) + ' ' + n(q * 1.8) + ' 0 ' + n(q * 2.6) + 'q' + n(-q * 1.3) + ' ' + n(-q * .8) + ' 0 ' + n(-q * 2.6); if (i % 5 === 0) trails += 'M' + n(dx) + ' ' + n(dy - 4) + 'q2 -9 0 -15t1 -13'; }
        S.raw('<g clip-path="url(#' + clip + ')">' + P(drops, '#e8ecf8', 0, 'opacity=".45"') + L(trails, '#e8ecf8', 1.1, .24) + '</g>');
      }
    }
    if (wx === 'snow') S.raw('<g clip-path="url(#' + clip + ')">' + P('M' + x + ' ' + b + 'v-8q' + n(w * .12) + ' -7 ' + n(w * .25) + ' 1t' + n(w * .25) + ' 0q' + n(w * .2) + ' -8 ' + n(w * .3) + ' 0t' + n(w * .2) + ' -1V' + b + 'Z', S.night ? '#cfd0e4' : '#f3efe6', 0) + '</g>');
    /* reflection, bars, sill */
    S.raw(P('M' + n(x + w * .08) + ' ' + b + 'L' + n(x + w * .36) + ' ' + y + 'h' + n(w * .09) + 'L' + n(x + w * .17) + ' ' + b + 'Z', '#fff2dc', 0, 'opacity=".07"'));
    S.ink(R(x, y, w, h, 'none', 1.5) + R(x + w / 2 - f / 3, y, f * .67, h, c.wd, 1.1) + R(x, y + h * .42, w, f * .55, c.wd, 1.1) +
      R(x - f - 5, b + f - 2, w + 2 * f + 10, f, c.wdl, 1.6, 2));
    S.raw(R(x - f, b + 2 * f - 2, w + 2 * f, small ? 4 : 10, S.grad([[0, c.sh, c.shO], [1, c.sh, 0]]), 0));
    if (S.xmas) {
      var gd = '', br = '';
      for (i = 0; i <= 16; i++) { var gx = x - f + i * (w + 2 * f) / 16, gy = y - f + Math.sin(i / 16 * Math.PI * 2) * Math.sin(i / 16 * Math.PI * 2) * (small ? 5 : 13); gd += P('M' + n(gx - 11) + ' ' + n(gy - 2) + 'q11 -8 22 0q-11 13 -22 0', c.leaf, 1); if (i % 2) br += E(gx, gy + 3, small ? 1.3 : 2.4, small ? 1.3 : 2.4, i % 4 === 1 ? '#c8594a' : '#e8b75c', 1); }
      S.ink(gd + br);
    }
  }

  /* ---------- the board: five places ---------- */
  function board(S, x, y, w, h, text) {
    var c = S.c, o = S.o, k = Math.max(0, Math.min(5, o.findings | 0)), pins = o.pins || [], r = rnd(5), i, s = '', dash = '', t = '', thread = '';
    var mini = !text, pad = mini ? 4 : 9, sh = (h - pad * 2) / 5, nw = mini ? w - 16 : w - 24, nh = sh - (mini ? 2 : 6);
    S.shadow(x + w / 2 + 5, y + h / 2 + 8, w * .76, h * .66, .7);
    S.ink(R(x, y, w, h, c.wd, 1.7, 4) + R(x + (mini ? 3 : 6), y + (mini ? 3 : 6), w - (mini ? 6 : 12), h - (mini ? 6 : 12), c.cork, 1.3, 2));
    if (!mini) { var sp = ''; for (i = 0; i < 70; i++) sp += 'M' + n(x + 9 + r() * (w - 18)) + ' ' + n(y + 9 + r() * (h - 18)) + 'h.1'; S.raw(L(sp, c.wdd, 1.8, .45)); }
    for (i = 0; i < 5; i++) {
      var side = i % 2 ? 1 : -1, nx = x + (w - nw) / 2 + side * (mini ? 2 : 4), ny = y + pad + i * sh + (mini ? 1 : 3), rot = side * (mini ? 2 : [1.6, 2.2, 1, 1.8, 1.3][i]), tf = 'rotate(' + rot + ' ' + n(nx + nw / 2) + ' ' + n(ny + nh / 2) + ')';
      if (i < k) {
        var px = nx + (mini ? 6 : 8), py = ny + nh * (mini ? .3 : .28);
        s += '<g transform="' + tf + '">' + R(nx + 2, ny + 2.5, nw, nh, c.sh, 0, 0, 'opacity="' + c.shO + '"') + R(nx, ny, nw, nh, c.pa, mini ? 1 : 1.3, 1) + '</g>';
        thread += (thread ? 'L' : 'M') + n(px) + ' ' + n(py);
        dash += '<circle cx="' + n(px) + '" cy="' + n(py) + '" r="' + (mini ? 1.6 : 3) + '" fill="#b9523d" stroke-width="1"/>';
        var label = pins[i] == null ? '' : String(pins[i]).slice(0, 14);
        if (text && label) t += '<text transform="' + tf + '" x="' + n(nx + nw / 2) + '" y="' + n(ny + nh / 2 + text * .55) + '" text-anchor="middle" stroke="none" fill="#3f2c26" font-family="\'Hanken Grotesk\',system-ui,sans-serif" font-size="' + text + '" font-weight="600">' + esc(label) + '</text>';
        else t += '<g transform="' + tf + '">' + L('M' + n(nx + 7) + ' ' + n(ny + nh * .42) + 'h' + n(nw * .7) + 'M' + n(nx + 7) + ' ' + n(ny + nh * .72) + 'h' + n(nw * .45), '#6a5244', 1.1, .6) + '</g>';
      } else s += '<g transform="' + tf + '">' + P(box(nx, ny, nw, nh, 2), 'none', mini ? 1 : 1.3, 'stroke="' + c.pa + '" stroke-dasharray="' + (mini ? '2 3' : '4 5') + '" opacity=".7"') + '</g>';
    }
    S.ink(s);
    S.raw(t);
    S.ink((k > 1 ? L(thread, '#b9523d', mini ? .8 : 1.3) : '') + dash);
  }


  function print(S, x, y, w, h) {
    var c = S.c, night = S.night;
    S.shadow(x + w / 2 + 3, y + h / 2 + 5, w * .7, h * .72, .7);
    S.ink(R(x, y, w, h, c.wdd, 1.6, 2) + R(x + 5, y + 5, w - 10, h - 10, c.pa, 1) +
      E(x + w * .62, y + h * .38, h * .13, h * .13, night ? '#b4694f' : '#c9714f', 0) +
      P('M' + (x + 9) + ' ' + (y + h - 9) + 'L' + n(x + w * .36) + ' ' + n(y + h * .42) + 'L' + n(x + w * .56) + ' ' + n(y + h * .7) + 'L' + n(x + w * .7) + ' ' + n(y + h * .55) + 'L' + (x + w - 9) + ' ' + (y + h - 9) + 'Z', night ? '#4d6a70' : '#6f8d86', 1));
  }
  function tree(S, x, base) {
    var c = S.c;
    S.shadow(x, base, 34, 7);
    S.ink(R(x - 9, base - 16, 18, 16, c.pot, 1.5, 2) + P('M' + x + ' ' + (base - 92) + 'l20 30h-9l17 25h-11l15 22h-64l15 -22h-11l17 -25h-9Z', c.leaf, 1.5));
    S.raw('<g class="sa-bulb">' + [[-6, -68], [8, -52], [-12, -40], [3, -33], [17, -25], [-20, -22], [0, -82]].map(function (p, i) { return E(x + p[0], base + p[1], 2.6, 2.6, i % 2 ? '#e8b75c' : '#d9705c', 1); }).join('') + '</g>');
  }

  /* ---------- compositions ---------- */
  /* taller containers than the design get more wall above and floor below, never a cut at the sides */
  function tallSize(o) { var H = Math.round(Math.max(790, Math.min(980, 412 / (o.aspect || .5215)))); var fit = 412 / (o.aspect || .5215); return { W: 412, H: H, dy: Math.round(fit >= 790 ? (H - 790) * .5 : Math.max(-44, fit - 790)) }; }
  function wideSize(o) {
    var a = o.aspect || 1.38, W = Math.round(Math.max(724, Math.min(1180, 640 * a))), H = Math.round(Math.max(640, Math.min(1180, W / a)));
    return { W: W, H: H, dy: Math.round((H - 640) * .64) };
  }
  /* ---------- the scene: seen from the chair, over the desk to the window ----------
     One light at a time: the window by day (from the left), the lamp in the evening and at night (from the right). Every object goes
     through S.obj, which gives it a shaded side away from that light, a lit edge toward it, and a cast shadow on what is behind it.
     Things stand ON something and overlap something; nothing is drawn by itself on the wall without a reason to hang there. */
  function lit(S, k) {
    var c = S.c, id = S.id, d = S.time === 'day' ? 1 : -1, name = id + 'f' + String(k).replace('.', '_');
    if (S['_' + k]) return name; S['_' + k] = 1;
    var fl = function (col, o, on, r) { return '<feFlood flood-color="' + col + '" flood-opacity="' + o + '"/><feComposite in2="' + on + '" operator="in" result="' + r + '"/>'; };
    S.def('<filter id="' + name + '" x="-25%" y="-25%" width="160%" height="160%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="7" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="' + n(1.5 * k) + '" result="g"/><feColorMatrix in="g" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="a"/>' +
      '<feOffset in="a" dx="' + n(-7 * k * d) + '" dy="' + n(-6 * k) + '"/><feGaussianBlur stdDeviation="' + n(2.6 * k) + '" result="o"/><feComposite in="a" in2="o" operator="out" result="s"/>' + fl(c.sh, S.time === 'day' ? .34 : .46, 's', 'shade') +
      '<feOffset in="a" dx="' + n(2.4 * k * d) + '" dy="' + n(2.2 * k) + '"/><feGaussianBlur stdDeviation="' + n(.9 * k) + '" result="p"/><feComposite in="a" in2="p" operator="out" result="q"/>' + fl(c.glow, S.time === 'day' ? .5 : .55, 'q', 'edge') +
      '<feOffset in="a" dx="' + n(9 * k * d) + '" dy="' + n(8 * k) + '"/><feGaussianBlur stdDeviation="' + n(3.2 * k) + '" result="b"/>' + fl(c.sh, S.time === 'day' ? .27 : .42, 'b', 'cast') +
      '<feMerge><feMergeNode in="cast"/><feMergeNode in="g"/><feMergeNode in="shade"/><feMergeNode in="edge"/></feMerge></filter>');
    return name;
  }
  function kit(S) {
    var line = S.time === 'night' ? '#0f0b20' : S.time === 'evening' ? '#40222a' : '#5b3a30';
    S.obj = function (s, k, soft) { S.raw('<g filter="url(#' + lit(S, k || 1) + ')" stroke="' + line + '" stroke-width="' + (soft ? .8 : 1.15) + '">' + s + '</g>'); };
    /* a dark, soft pool right where a thing touches what it stands on */
    S.touch = function (cx, y, rx, ry) { S.raw(E(cx, y, rx * 1.25, (ry || 3) * 1.7, S.soft, 0) + E(cx, y, rx, ry || 3, S.c.sh, 0, 'opacity="' + n(S.c.shO * 1.3) + '"')); };
    return S;
  }
  function wall(S, W, y) {
    var c = S.c, day = S.time === 'day';
    S.raw(R(0, 0, W, y, S.grad([[0, day ? '#cfae84' : c.wdd], [.35, c.wa], [1, day ? '#d9b98c' : c.wa]]), 0));
    /* light on the wall falls off from its source */
    S.raw(E(day ? W * .42 : W * .8, day ? y * .5 : y * .95, W * .62, y * .75, S.grad([[0, day ? '#fff0cf' : c.glow, day ? .75 : c.glowO], [.55, day ? '#fbe3b6' : c.glow, day ? .3 : c.glowO * .3], [1, c.glow, 0]], 0, true), 0));
  }
  /* a deep wooden top: back edge y0, front edge y1, then its front face */
  function top(S, W, y0, y1, face, H) {
    var c = S.c, i, g = '', r = rnd(17), day = S.time === 'day';
    S.raw(R(0, y0, W, y1 - y0, S.grad([[0, c.wd], [.35, c.wdl], [1, day ? '#d9ab7a' : c.wdl]]), 0));
    for (i = 0; i < 9; i++) { var gy = y0 + 4 + (y1 - y0 - 8) * Math.pow(i / 8, 1.3), gx = r() * W * .3; g += 'M' + n(gx) + ' ' + n(gy) + 'q' + n(W * .25) + ' ' + n(-1 - r() * 2) + ' ' + n(W * .5) + ' 0t' + n(W * .45) + ' ' + n(r() * 2); }
    S.raw(L(g, c.wdd, 1, .38));
    S.raw(R(0, y0 - 1, W, 9, S.grad([[0, c.sh, c.shO * 1.8], [1, c.sh, 0]]), 0));
    S.raw(R(0, y1, W, face, S.grad([[0, c.wd], [1, c.wdd]]), 0) + L('M0 ' + y1 + 'H' + W, day ? '#f3d3a4' : c.glow, 1.6, day ? .8 : .45));
    if (H) S.raw(R(0, y1 + face, W, H - y1 - face, S.grad([[0, c.wdd], [.25, c.wdd], [1, day ? '#6b4634' : '#1b1226']]), 0) + R(0, y1 + face, W, 16, S.grad([[0, c.sh, c.shO * 2], [1, c.sh, 0]]), 0));
  }
  /* daylight through the panes, lying across what it reaches */
  function sunPatch(S, x, y, w, h, slant) {
    if (S.time !== 'day') return; var o = S.weather === 'clear' ? .42 : .17, s = '', i;
    for (i = 0; i < 2; i++) { var a = x + i * (w * .53); s += 'M' + n(a) + ' ' + n(y) + 'h' + n(w * .47) + 'l' + n(slant) + ' ' + n(h) + 'h' + n(-w * .47) + 'Z'; }
    S.raw(P(s, '#fff0c4', 0, 'opacity="' + o + '"'));
  }
  function leafy(S, x, base, k, hang) {
    var c = S.c, i, s = '', back = '', r = rnd(31), stem = '', N = hang ? 15 : 13;
    for (i = 0; i < N; i++) {
      var a = hang ? (i / (N - 1) - .5) * 2.7 + 1.57 : (i / (N - 1) - .5) * 2.5 - 1.57, len = (30 + r() * 24) * k, bx = x, by = hang ? base : base - 25 * k;
      var ex = bx + Math.cos(a) * len * (hang ? .8 : 1), ey = by + Math.sin(a) * len * (hang ? 1.5 : 1.12), ln = (13 + r() * 6) * k, w = ln * .42, deg = n(a * 57.3 + (r() - .5) * 40);
      stem += 'M' + n(bx) + ' ' + n(by) + 'Q' + n((bx + ex) / 2) + ' ' + n((by + ey) / 2 - 6 * k) + ' ' + n(ex) + ' ' + n(ey);
      var one = function (px, py, d2, m, f) { return '<g transform="translate(' + n(px) + ' ' + n(py) + ') rotate(' + n(d2) + ') scale(' + m + ')">' + P('M0 0C' + n(ln * .25) + ' ' + n(-w * 1.3) + ' ' + n(ln * .8) + ' ' + n(-w) + ' ' + n(ln) + ' 0C' + n(ln * .8) + ' ' + n(w) + ' ' + n(ln * .25) + ' ' + n(w * 1.3) + ' 0 0Z', f) + P('M0 0C' + n(ln * .25) + ' ' + n(w * 1.3) + ' ' + n(ln * .8) + ' ' + n(w) + ' ' + n(ln) + ' 0Z', c.sh, 0, 'opacity=".22"') + L('M1 0H' + n(ln * .8), null, .6, .5) + '</g>'; };
      var part = one(ex, ey, deg, 1, i % 3 ? c.leaf : c.leaf2) + one((bx + ex) / 2, (by + ey) / 2 - 3 * k, deg + 46, .85, i % 2 ? c.leaf2 : c.leaf) + one(bx + (ex - bx) * .75, by + (ey - by) * .75, deg - 50, .8, c.leaf);
      if (i % 2) back += part; else s += part;
    }
    S.obj(L(stem, c.leaf, 1.6 * k) + back, .7 * k, true); S.obj(s, .8 * k, true);
  }
  function pot(S, x, base, k, col) {
    S.touch(x, base, 17 * k, 3.4 * k);
    S.obj(P('M' + n(x - 17 * k) + ' ' + n(base - 28 * k) + 'h' + n(34 * k) + 'l' + n(-5 * k) + ' ' + n(26 * k) + 'q' + n(-12 * k) + ' ' + n(4 * k) + ' ' + n(-24 * k) + ' 0Z', col || S.c.pot) + R(x - 19 * k, base - 33 * k, 38 * k, 8 * k, col || S.c.pot, null, 2 * k), k);
  }
  function pile(S, x, base, k, list) {
    var s = '', y = base, c = S.c;
    list.forEach(function (b, i) { var w = b[0] * k, h = b[1] * k, dx = b[2] * k; y -= h; s += R(x + dx, y, w, h, SPINE[b[3]], null, 1.6) + R(x + dx + w - 7 * k, y + 1.6 * k, 7 * k, h - 3.2 * k, c.pa, .7) + L('M' + n(x + dx + 5 * k) + ' ' + n(y + h / 2) + 'h' + n(w * .34), c.pa, 1.1 * k, .75); });
    S.touch(x + list[0][0] * k / 2 + list[0][2] * k, base, list[0][0] * k * .52, 3.4 * k);
    S.obj(s, k); return y;
  }
  /* headphones lying over a pile of books: the band goes across the top, one cup rests on each side of it */
  function phones(S, cx, y, k) {
    var c = S.c, day = S.time === 'day', col = day ? '#5f8a83' : c.rug2, cup = function (x, m) { return R(x - 5 * k, y - 7 * k, 10 * k, 19 * k, c.scr, null, 4 * k) + R(x + (m > 0 ? 2 : -8) * k, y - 9 * k, 7 * k, 22 * k, col, null, 3.4 * k); };
    S.obj(L('M' + n(cx - 17 * k) + ' ' + n(y - 4 * k) + 'C' + n(cx - 19 * k) + ' ' + n(y - 34 * k) + ' ' + n(cx + 19 * k) + ' ' + n(y - 34 * k) + ' ' + n(cx + 17 * k) + ' ' + n(y - 4 * k), null, 7 * k) + L('M' + n(cx - 17 * k) + ' ' + n(y - 4 * k) + 'C' + n(cx - 19 * k) + ' ' + n(y - 34 * k) + ' ' + n(cx + 19 * k) + ' ' + n(y - 34 * k) + ' ' + n(cx + 17 * k) + ' ' + n(y - 4 * k), col, 4.8 * k) + cup(cx - 17 * k, -1) + cup(cx + 17 * k, 1), .8 * k);
  }
  function cup(S, x, base, k) {
    var c = S.c; S.touch(x, base, 13 * k, 3 * k);
    S.obj(L('M' + n(x + 11 * k) + ' ' + n(base - 19 * k) + 'q' + n(12 * k) + ' ' + n(-1 * k) + ' ' + n(10 * k) + ' ' + n(8 * k) + 't' + n(-11 * k) + ' ' + n(7 * k), null, 5 * k) + L('M' + n(x + 11 * k) + ' ' + n(base - 19 * k) + 'q' + n(12 * k) + ' ' + n(-1 * k) + ' ' + n(10 * k) + ' ' + n(8 * k) + 't' + n(-11 * k) + ' ' + n(7 * k), c.cloth, 2.8 * k) +
      P('M' + n(x - 12.5 * k) + ' ' + n(base - 26 * k) + 'h' + n(25 * k) + 'v' + n(19 * k) + 'q0 ' + n(7 * k) + ' ' + n(-7 * k) + ' ' + n(7 * k) + 'h' + n(-11 * k) + 'q' + n(-7 * k) + ' 0 ' + n(-7 * k) + ' ' + n(-7 * k) + 'Z', c.cloth) + E(x, base - 26 * k, 12.5 * k, 3.4 * k, c.pa) + E(x, base - 25.5 * k, 10 * k, 2.3 * k, '#5a372b', .6), k);
    S.raw('<g class="sa-steam">' + L('M' + n(x - 4 * k) + ' ' + n(base - 32 * k) + 'q' + n(-6 * k) + ' ' + n(-8 * k) + ' 0 ' + n(-15 * k) + 't0 ' + n(-14 * k) + 'M' + n(x + 5 * k) + ' ' + n(base - 34 * k) + 'q' + n(-5 * k) + ' ' + n(-7 * k) + ' ' + n(1 * k) + ' ' + n(-13 * k) + 't0 ' + n(-11 * k), '#fff6e6', 2.2 * k, S.time === 'day' ? .55 : .4) + '</g>');
  }
  function pencils(S, x, base, k) {
    var s = '', c = S.c; [[-7, -30, '#c9994a'], [-3, -36, '#5f8a83'], [2, -33, '#b86145'], [7, -28, '#76507a']].forEach(function (p) { s += L('M' + n(x + p[0] * .4 * k) + ' ' + n(base - 10 * k) + 'L' + n(x + p[0] * 1.3 * k) + ' ' + n(base + p[1] * k), null, 4 * k) + L('M' + n(x + p[0] * .4 * k) + ' ' + n(base - 10 * k) + 'L' + n(x + p[0] * 1.3 * k) + ' ' + n(base + p[1] * k), p[2], 2.4 * k); });
    S.touch(x, base, 9 * k, 2.4 * k); S.obj(s, .6 * k); S.obj(P('M' + n(x - 9 * k) + ' ' + n(base - 19 * k) + 'h' + n(18 * k) + 'l' + n(-1.5 * k) + ' ' + n(18 * k) + 'q' + n(-7.5 * k) + ' ' + n(2.5 * k) + ' ' + n(-15 * k) + ' 0Z', c.rug) + L('M' + n(x - 8.500 * k) + ' ' + n(base - 13 * k) + 'h' + n(17 * k), c.rug2, 1.6 * k), .8 * k);
  }
  function openBook(S, x, base, k) {
    var c = S.c, w = 62 * k, i, t = '';
    S.touch(x + w / 2, base, w * .52, 4 * k);
    S.obj(P('M' + n(x) + ' ' + n(base - 3 * k) + 'l' + n(11 * k) + ' ' + n(-17 * k) + 'q' + n(11 * k) + ' ' + n(-5 * k) + ' ' + n(21 * k) + ' 0q' + n(11 * k) + ' ' + n(-5 * k) + ' ' + n(20 * k) + ' 0l' + n(11 * k) + ' ' + n(17 * k) + 'q' + n(-16 * k) + ' ' + n(-5 * k) + ' ' + n(-31 * k) + ' ' + n(1 * k) + 'q' + n(-16 * k) + ' ' + n(-6 * k) + ' ' + n(-32 * k) + ' ' + n(-1 * k) + 'Z', c.pa) + L('M' + n(x + 32 * k) + ' ' + n(base - 20 * k) + 'v' + n(18 * k), null, 1), k);
    for (i = 0; i < 4; i++) t += 'M' + n(x + (13 - i * 2) * k) + ' ' + n(base - (16 - i * 3.4) * k) + 'h' + n((14 - (i === 3 ? 6 : 0)) * k) + 'M' + n(x + (37 + i * .6) * k) + ' ' + n(base - (16 - i * 3.4) * k) + 'h' + n((13 + i) * k);
    S.raw(L(t, '#7b5c4c', 1.1 * k, .6));
    S.obj(L('M' + n(x + 38 * k) + ' ' + n(base - 1 * k) + 'l' + n(27 * k) + ' ' + n(-11 * k), null, 4 * k) + L('M' + n(x + 38 * k) + ' ' + n(base - 1 * k) + 'l' + n(27 * k) + ' ' + n(-11 * k), '#c9994a', 2.4 * k), .5 * k);
  }
  function computer(S, cx, base, k) {
    var c = S.c, sw = 132 * k, sh = 84 * k, x = cx - sw / 2, y = base - sh - 20 * k, rev = S.o.laptop === 'review', s = '';
    S.touch(cx, base + 1, sw * .6, 5 * k);
    S.raw(E(cx, y + sh * .6, sw * .8, sh * .85, S.grad([[0, '#9fc4dc', S.time === 'day' ? .12 : .3], [1, '#9fc4dc', 0]], 0, true), 0));
    S.obj(R(x, y, sw, sh, c.metal, null, 6 * k) + P('M' + n(x) + ' ' + n(base - 20 * k) + 'h' + n(sw) + 'l' + n(14 * k) + ' ' + n(18 * k) + 'q0 ' + n(3 * k) + ' ' + n(-4 * k) + ' ' + n(3 * k) + 'h' + n(-sw - 20 * k) + 'q' + n(-4 * k) + ' 0 ' + n(-4 * k) + ' ' + n(-3 * k) + 'Z', c.metal), k);
    s += R(x + 5 * k, y + 5 * k, sw - 10 * k, sh - 12 * k, S.grad([[0, '#40354f'], [1, c.scr]]), .8, 2 * k);
    var keys = ''; for (var i = 0; i < 3; i++) keys += 'M' + n(x + (5 - i * 3) * k) + ' ' + n(base - (15.500 - i * 4) * k) + 'h' + n(sw - (10 - i * 6) * k); s += L(keys, '#241c2c', 2.5 * k, .55) + R(cx - 15 * k, base - 4 * k, 30 * k, 3 * k, c.pa, 0, 1, 'opacity=".2"');
    var ln = function (j, parts) { var px = x + 14 * k; return parts.map(function (p) { var d = L('M' + n(px) + ' ' + n(y + (17 + j * 11) * k) + 'h' + n(p[0] * k), p[1], 3.2 * k); px += (p[0] + 7) * k; return d; }).join(''); }, K = '#8fd0c4', T = '#e8dcc8', N = '#e2a65a';
    if (rev) s += R(x + 8 * k, y + 44 * k, sw - 16 * k, 12 * k, '#d98a78', 0, 2, 'opacity=".3"') + ln(0, [[24, K], [48, T]]) + ln(1, [[20, K], [36, T]]) + ln(2, [[26, K], [30, T]]) + ln(3, [[26, K], [22, T], [17, N]]) + ln(4, [[32, K], [13, T]]);
    else s += ln(0, [[24, K], [40, T]]) + ln(1, [[18, K], [30, N]]) + ln(2, [[22, K], [18, T], [14, N]]);
    s += P('M' + n(x + sw * .62) + ' ' + n(y + 5 * k) + 'h' + n(sw * .2) + 'l' + n(-sw * .3) + ' ' + n(sh - 12 * k) + 'h' + n(-sw * .2) + 'Z', '#fff', 0, 'opacity=".05"');
    S.raw(s);
  }
  /* the lamp leans in over the desk from the right; its light lies on the wood */
  function deskLamp(S, x, base, k) {
    var c = S.c, hx = x - 44 * k, hy = base - 104 * k, on = S.time === 'day' ? .3 : 1, arm = 'M' + n(x) + ' ' + n(base - 8 * k) + 'L' + n(x + 15 * k) + ' ' + n(base - 62 * k) + 'L' + n(hx + 14 * k) + ' ' + n(hy + 2 * k);
    S.raw('<g class="sa-glow">' + P('M' + n(hx - 24 * k) + ' ' + n(hy + 16 * k) + 'L' + n(hx - 92 * k) + ' ' + n(base + 8 * k) + 'Q' + n(hx - 10 * k) + ' ' + n(base + 34 * k) + ' ' + n(hx + 58 * k) + ' ' + n(base + 6 * k) + 'L' + n(hx + 12 * k) + ' ' + n(hy + 26 * k) + 'Z', S.grad([[0, c.glow, .55 * on], [1, c.glow, .06 * on]]), 0) + E(hx - 16 * k, base + 4 * k, 92 * k, 19 * k, S.halo, 0, 'opacity="' + (on === 1 ? 1 : .5) + '"') + '</g>');
    S.touch(x, base, 20 * k, 4 * k);
    S.obj(P('M' + n(x - 20 * k) + ' ' + n(base) + 'q' + n(2 * k) + ' ' + n(-10 * k) + ' ' + n(20 * k) + ' ' + n(-10 * k) + 't' + n(20 * k) + ' ' + n(10 * k) + 'q' + n(-20 * k) + ' ' + n(4 * k) + ' ' + n(-40 * k) + ' 0Z', '#a4523c') + L(arm, null, 6.4 * k) + L(arm, '#b86145', 4 * k) + E(x + 15 * k, base - 62 * k, 4.6 * k, 4.6 * k, '#c9994a'), .8 * k);
    S.raw(E(hx - 9 * k, hy + 21 * k, 25 * k, 8 * k, S.time === 'day' ? '#f5deb0' : '#fff0c8', .8, 'transform="rotate(16 ' + n(hx - 9 * k) + ' ' + n(hy + 21 * k) + ')"'));
    S.obj(P('M' + n(hx - 34 * k) + ' ' + n(hy + 14 * k) + 'C' + n(hx - 32 * k) + ' ' + n(hy - 12 * k) + ' ' + n(hx - 10 * k) + ' ' + n(hy - 20 * k) + ' ' + n(hx + 6 * k) + ' ' + n(hy - 15 * k) + 'l' + n(8 * k) + ' ' + n(-5 * k) + 'l' + n(7 * k) + ' ' + n(12 * k) + 'l' + n(-6 * k) + ' ' + n(6 * k) + 'q' + n(7 * k) + ' ' + n(14 * k) + ' ' + n(1 * k) + ' ' + n(30 * k) + 'q' + n(-26 * k) + ' ' + n(-15 * k) + ' ' + n(-50 * k) + ' ' + n(-14 * k) + 'Z', '#bf664a'), k);
    if (on === 1) S.raw('<g class="sa-glow">' + E(hx - 10 * k, hy + 24 * k, 78 * k, 62 * k, S.halo, 0) + '</g>');
  }
  function filesOn(S, x, base, k, room) {
    var c = S.c, names = (S.o.files || []).slice(0, Math.floor(room / (11.500 * k))), i, s = '', r = rnd(23), fx = x;
    if (names.length) names.forEach(function (nm, j) { var h = (38 + Math.floor(r() * 12)) * k; s += '<g><tit' + 'le>' + esc(nm) + '</title>' + R(fx, base - h, 11 * k, h, SPINE[j % SPINE.length], null, 1.4) + R(fx + 2 * k, base - h + 6 * k, 7 * k, 11 * k, c.pa, .6) + L('M' + n(fx + 3 * k) + ' ' + n(base - 7 * k) + 'h' + n(5 * k), c.pa, 1.2 * k, .8) + '</g>'; fx += 11.400 * k; });
    else s = R(x, base - 40 * k, 11 * k, 40 * k, SPINE[1], null, 1.4) + R(x + 11.500 * k, base - 45 * k, 10 * k, 45 * k, SPINE[2], null, 1.4) + '<g transform="rotate(-13 ' + n(x + 24 * k) + ' ' + n(base) + ')">' + R(x + 25 * k, base - 41 * k, 11 * k, 41 * k, SPINE[0], null, 1.4) + '</g>';
    S.touch(x + 18 * k, base, 26 * k, 2.6 * k); S.obj(s, .8 * k);
  }
  /* where Sky sleeps: a cushion with a dip in it, on the ledge in the window */
  function cushion(S, cx, base, w, k) {
    var c = S.c, h = 21 * k, a = w / 2; S.touch(cx, base, w * .48, 4 * k);
    S.obj(P('M' + n(cx - a + 9 * k) + ' ' + n(base) + 'C' + n(cx - a - 7 * k) + ' ' + n(base) + ' ' + n(cx - a - 6 * k) + ' ' + n(base - h) + ' ' + n(cx - a + 10 * k) + ' ' + n(base - h) + 'C' + n(cx - a * .4) + ' ' + n(base - h + 5 * k) + ' ' + n(cx + a * .4) + ' ' + n(base - h + 5 * k) + ' ' + n(cx + a - 10 * k) + ' ' + n(base - h) + 'C' + n(cx + a + 6 * k) + ' ' + n(base - h) + ' ' + n(cx + a + 7 * k) + ' ' + n(base) + ' ' + n(cx + a - 9 * k) + ' ' + n(base) + 'Q' + n(cx) + ' ' + n(base + 3 * k) + ' ' + n(cx - a + 9 * k) + ' ' + n(base) + 'Z', c.rug), .9 * k);
    S.raw(L('M' + n(cx - a + 1 * k) + ' ' + n(base - 9 * k) + 'Q' + n(cx) + ' ' + n(base - 5 * k) + ' ' + n(cx + a - 1 * k) + ' ' + n(base - 9 * k), c.rug2, 1.4 * k, .9) + E(cx, base - h + 5 * k, a * .62, 3.6 * k, S.c.sh, 0, 'opacity="' + n(c.shO * 1.5) + '"'));
  }
  function drape(S, x, y, h, w, m) {
    var c = S.c, f = '', i; S.raw('<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + m + ' 1)">');
    S.obj(P('M0 0H' + n(w) + 'C' + n(w * 1.02) + ' ' + n(h * .3) + ' ' + n(w * .8) + ' ' + n(h * .52) + ' ' + n(w * .5) + ' ' + n(h * .62) + 'C' + n(w * .74) + ' ' + n(h * .78) + ' ' + n(w * .76) + ' ' + n(h * .9) + ' ' + n(w * .74) + ' ' + n(h) + 'H0Z', c.cloth) + R(-1, h * .59, w * .56, 7, c.cloth2, null, 3), 1);
    for (i = 1; i < 4; i++) f += 'M' + n(w * i * .25) + ' 4C' + n(w * i * .24) + ' ' + n(h * .3) + ' ' + n(w * i * .17) + ' ' + n(h * .48) + ' ' + n(w * i * .11) + ' ' + n(h * .58) + 'M' + n(w * i * .12) + ' ' + n(h * .66) + 'Q' + n(w * i * .18) + ' ' + n(h * .8) + ' ' + n(w * i * .19) + ' ' + n(h * .97);
    S.raw(L(f, c.sh, 5, .16) + L(f, c.cloth2, 1.6, .8) + '</g>');
  }
  /* close things, out of focus: they give the eye something to look past */
  function near(S, W) {
    var c = S.c, col = S.time === 'day' ? '#3f5a41' : S.time === 'evening' ? '#2c2a2b' : '#0f1426', s = '', i, id = S.id + 'nb';
    S.def('<filter id="' + id + '"><feGaussianBlur stdDeviation="1.5"/></filter>');
    [[-6, 26, 58, 34], [6, 6, 74, 12], [-4, 56, 40, 62], [34, -6, 66, 40]].forEach(function (l) { var L1 = l[2], a = l[3]; s += '<g transform="translate(' + l[0] + ' ' + l[1] + ') rotate(' + a + ')">' + P('M0 0C' + n(L1 * .3) + ' ' + n(-L1 * .3) + ' ' + n(L1 * .75) + ' ' + n(-L1 * .22) + ' ' + L1 + ' 0C' + n(L1 * .75) + ' ' + n(L1 * .22) + ' ' + n(L1 * .3) + ' ' + n(L1 * .3) + ' 0 0Z', col, 0) + '</g>'; });
    S.raw('<g filter="url(#' + id + ')" opacity=".9" transform="translate(' + W + ' 0) scale(-1 1)">' + s + '</g>');
  }
  function mood(S, W, H, lx, ly) {
    var c = S.c, day = S.time === 'day';
    S.raw(R(0, 0, W, H, S.grad([[0, c.sh, 0], [.55, c.sh, 0], [1, c.sh, day ? .16 : .55]], 0, true), 0));
    if (!day) S.raw(E(lx, ly, W * .5, H * .3, S.halo, 0, 'opacity=".5"'));
  }
  /* every place in one plan, for the drawing and for the hit areas */
  function planRoom(o) {
    var w = wide(o), W, H;
    if (w) { var z = wideSize(o); W = z.W; H = z.H; } else { W = 412; H = tallSize(o).H; }
    var m = W / 2, q = w ? { W: W, H: H, win: [m - 262, 74, 356, 212], board: [m + 158, 62, 176, 186], ledge: 300, files: [m + 172, 118], desk: 408, front: 498, sky: m - 96, cush: 176, pc: [m + 6, 470, 1.08], lamp: [m + 208, 462, 1.05], pile: [m - 262, 474, 1.05], mug: [m - 100, 470, 1.05], book: [m - 232, 494, 0], pens: [m + 262, 484, 1.1], plantL: [m - 336, 302, 1.2], wide: true, m: m }
      : { W: W, H: H, win: [30, 74, 222, 206], board: [276, 60, 126, 172], ledge: 294, files: [292, 104], desk: 388, front: 474, sky: 142, cush: 150, pc: [226, 446, .98], lamp: [370, 440, .95], pile: [18, 446, .92], mug: [130, 456, .92], book: [28, 470, 0], pens: [388, 466, .9], plantL: [30, 296, .92], m: m };
    q.dy = Math.max(0, Math.round((H - (w ? 640 : 790)) * .45)); return q;
  }
  function room(o) {
    var q = planRoom(o), W = q.W, H = q.H, S = kit(Scene(o, W, H)), c = S.c, w = q.win, day = S.time === 'day';
    /* taller screens get more wall above */
    S.raw(R(0, 0, W, q.dy + 40, day ? '#cfae84' : c.wdd, 0) + '<g transform="translate(0 ' + q.dy + ')">');
    wall(S, W, q.desk + 6);
    win(S, w[0], w[1], w[2], w[3]);
    drape(S, w[0] - 26, w[1] - 26, q.ledge - w[1] + 12, q.wide ? 74 : 50, 1);
    if (q.wide) drape(S, w[0] + w[2] + 26, w[1] - 26, q.ledge - w[1] + 12, 56, -1);
    S.obj(R(w[0] - 34, w[1] - 30, w[2] + (q.wide ? 68 : 58), 6, c.wdd, null, 3), .7);
    board(S, q.board[0], q.board[1], q.board[2], q.board[3], q.wide ? 14 : 12);
    if (q.wide) { print(S, q.m - 404, 74, 82, 62); if (W > 1000) print(S, q.m + 372, 110, 84, 64); }
    if (q.wide && q.dy > 70) {
      var hx = q.m - 150, hy = 6; S.obj(R(hx, hy, 300, 9, c.wdl, null, 2) + P('M' + (hx + 26) + ' ' + (hy + 9) + 'v18l16 -18ZM' + (hx + 274) + ' ' + (hy + 9) + 'v18l-16 -18Z', c.wdd), 1);
      pile(S, hx + 24, hy, 1, [[74, 11, 0, 1], [62, 12, 6, 5]]); filesOn(S, hx + 120, hy, .95, 60);
      leafy(S, hx + 246, hy - 26, .85, true); pot(S, hx + 246, hy, .95);
    }
    S.raw('</g>'); ceiling(S); S.raw('<g transform="translate(0 ' + q.dy + ')">');
    /* the ledge: a deep sill that runs along the wall, with the wall's shade under it */
    S.raw(R(0, q.ledge - 13, W, 13, S.grad([[0, c.wd], [1, c.wdl]]), 0));
    S.raw(R(0, q.ledge, W, 9, S.grad([[0, c.wd], [1, c.wdd]]), 0) + L('M0 ' + q.ledge + 'H' + W, day ? '#f0cf9e' : c.glow, 1.3, day ? .75 : .4) + R(0, q.ledge + 9, W, 40, S.grad([[0, c.sh, c.shO * 2], [1, c.sh, 0]]), 0));
    S.raw(R(0, q.ledge + 9, W, q.desk - q.ledge - 9, c.wdd, 0, 0, 'opacity="' + (day ? .28 : .4) + '"'));
    for (var i = 0, s = ''; i < W; i += 34) s += 'M' + i + ' ' + (q.ledge + 10) + 'V' + q.desk; S.raw(L(s, c.sh, 1.2, .2));
    sunPatch(S, w[0] + 20, q.ledge - 13, w[2] - 20, 13, 9);
    leafy(S, q.plantL[0], q.plantL[1], q.plantL[2]); pot(S, q.plantL[0], q.plantL[1] - 1, q.plantL[2]);
    cushion(S, q.sky, q.ledge - 1, q.cush, 1);
    filesOn(S, q.files[0], q.ledge - 2, .92, q.files[1]);
    if (S.xmas) tree(S, q.wide ? q.m + 330 : 262, q.ledge);
    /* the desk, close to us */
    top(S, W, q.desk, q.front, 13, H);
    sunPatch(S, w[0] + 34, q.desk + 6, w[2] * 1.02, q.front - q.desk - 10, 44);
    computer(S, q.pc[0], q.pc[1], q.pc[2]);
    deskLamp(S, q.lamp[0], q.lamp[1], q.lamp[2]);
    var py = pile(S, q.pile[0], q.pile[1], q.pile[2], [[82, 13, 0, 6], [72, 11, 6, 0], [76, 12, 1, 3], [62, 10, 8, 2]]);
    phones(S, q.pile[0] + 39 * q.pile[2], py + 6 * q.pile[2], q.pile[2]);
    cup(S, q.mug[0], q.mug[1], q.mug[2]);
    pencils(S, q.pens[0], q.pens[1], q.pens[2]);
    if (q.wide) { openBook(S, q.m - 186, 495, 1); leafy(S, q.m + 356, 478, 1.35); pot(S, q.m + 356, 478, 1.35, c.cloth2); pile(S, q.m - 420, 480, 1.1, [[78, 12, 0, 4], [66, 13, 8, 7]]); }
    S.raw(E(W * (q.wide ? .36 : .3), q.front + 150, W * .42, 130, S.soft, 0));
    /* drawers under the front edge */
    var dw = q.wide ? 190 : 150, dx = W - dw - (q.wide ? W / 2 - 330 : 22), dy = q.front + 26;
    S.obj(R(dx, dy, dw, 62, c.wd, null, 3) + R(dx, dy + 70, dw, 62, c.wd, null, 3) + L('M' + (dx + dw / 2 - 14) + ' ' + (dy + 31) + 'h28M' + (dx + dw / 2 - 14) + ' ' + (dy + 101) + 'h28', '#c9994a', 4), .8);
    S.raw('</g>');
    if (!q.wide) near(S, W);
    mood(S, W, H, q.lamp[0] - 40, q.lamp[1] - 60);
    return S.out('A study at ' + S.time + ': Sky’s cushion in the window, a case board, and a desk with a laptop, a lamp, books and a mug', q.wide ? 'study-wide' : 'study-tall');
  }
  /* Home strip: the same desk and window from closer by, laid out to the shape it is shown in (nothing is cropped) */
  function stripPlan(o) {
    var W = Math.round(Math.max(262, Math.min(660, (o.width || 380) / (o.height || 92) * 92))), f = W / 380, sp = Math.min(1.12, Math.max(.8, f));
    var sky = W * (W < 300 ? .37 : W < 440 ? .36 : .31);
    return { W: W, win: [W * .1, -14, W * .5, 56], board: [W * .76, -10, Math.max(46, W * .15), 52], ledge: 60, sky: sky, feet: 78, pc: [W * (W < 440 ? .62 : .585), 80, .5 * sp], lamp: [W * .83, 78, .52], pile: [W * .87, 83, .48], mug: [W * (W < 440 ? .485 : .455), 87, .5], plant: [W * .075, 72, .62] };
  }
  function strip(o) {
    var q = stripPlan(o), W = q.W, H = 92, S = kit(Scene(o, W, H)), c = S.c, w = q.win;
    wall(S, W, 66);
    win(S, w[0], w[1], w[2], w[3], true);
    if (W > 330) drape(S, w[0] - 9, -8, 72, 24, 1);
    board(S, q.board[0], q.board[1], q.board[2], q.board[3]);
    top(S, W, 58, 89, 3);
    sunPatch(S, w[0] + 12, 60, w[2] * .96, 27, 26);
    leafy(S, q.plant[0], q.plant[1], q.plant[2]); pot(S, q.plant[0], q.plant[1], q.plant[2]);
    computer(S, q.pc[0], q.pc[1], q.pc[2]);
    deskLamp(S, q.lamp[0], q.lamp[1], q.lamp[2]);
    var py = pile(S, q.pile[0], q.pile[1], q.pile[2], [[82, 13, 0, 6], [72, 11, 6, 0], [74, 12, 2, 3]].slice(0, 3));
    phones(S, q.pile[0] + 38 * q.pile[2], py + 6 * q.pile[2], q.pile[2]);
    if (W > 520) { filesOn(S, W * .695, 70, .5, 60); openBook(S, W * .13, 86, .62); }
    cushion(S, q.sky, q.feet + 8, 64, .62);
    cup(S, q.mug[0], q.mug[1], q.mug[2]);
    mood(S, W, H, q.lamp[0] - 22, 40);
    return S.out('The study at ' + S.time, 'study-band');
  }
  /* The painted study: the room is a picture (src/art, one style and one light for every hour) and what changes is drawn on top:
     Sky (src/sky.js), the case notes, the laptop's screen, the folders and the steam. Everything below is in the picture's own pixels.
     tall = phones; wide = an unfolded phone, a tablet, a computer; home = the strip on Home. */
  var SCENES = {
    tall: { file: 'room-tall', W: 1240, H: 2600, board: [868, 160, 330, 690], cols: 1, note: 36, screen: [410, 1184, 414, 258], mug: [138, 1392], sky: [500, 880, 494], cushion: 620, window: [55, 30, 770, 860], view: [139, 92, 623, 698], land: 560, big: 1,
      glass: 'M282 93L441 93L441 391L184 391Q246 250 282 93ZM175 412L441 412L441 789L140 789L140 482ZM470 93H762V391H470ZM470 412H760V789H470Z', sills: [[140, 441, 789], [470, 760, 789]], ledges: [[184, 441, 391], [470, 762, 391]],
      lit: [[564, 673], [522, 654], [403, 683], [738, 644], [218, 645], [298, 660], [654, 658], [309, 623], [204, 625], [361, 647]], files: [880, 822, .68], steam: 3 },
    wide: { file: 'room-wide', W: 2000, H: 1500, board: [1250, 88, 680, 384], cols: 3, note: 28, screen: [476, 812, 356, 218], mug: [205, 984], sky: [622, 622, 436], cushion: 546, window: [110, 30, 1090, 610], view: [147, 78, 1001, 489], land: 400, big: .8,
      glass: 'M231 79H497V288H170Q208 190 231 79ZM163 306H497V567H147V342ZM518 79H832V288H518ZM518 306H832V567H518ZM852 79H1148V288H852ZM852 306H1148V567H852Z', sills: [[147, 497, 567], [518, 832, 567], [852, 1148, 567]], ledges: [[170, 497, 288], [518, 832, 288], [852, 1148, 288]],
      lit: [[306, 439], [219, 465], [725, 482], [1087, 448], [993, 459], [454, 447], [547, 455], [686, 447], [465, 498], [809, 440], [597, 464]], files: [1270, 505, 1], steam: 2.6 },
    home: { file: 'home', W: 1600, H: 400, board: [1156, 22, 360, 170], cols: 3, note: 0, screen: [1082, 252, 210, 108], mug: [946, 330], sky: [570, 358, 262], cushion: 470, window: [110, 14, 940, 330], view: [148, 33, 874, 272], land: 196, big: .55,
      glass: 'M153 34H430V126H148V60ZM148 139H430V305H275L262 256L226 246L232 220L180 233L148 250ZM447 34H728V126H447ZM447 139H728V305H447ZM745 34H1021V126H745ZM745 139H1021V305H745Z', sills: [[275, 430, 305], [447, 728, 305], [745, 1021, 305]], ledges: [],
      lit: [[699, 246], [786, 245], [930, 243], [429, 226], [300, 241], [960, 235], [854, 233], [389, 247], [673, 239], [538, 240]], files: null, steam: 1.5 }
  };
  /* Life outside: everything here is clipped to the glass, so it passes behind the frame and the curtain.
     Weather falls in a loop as tall as the view; clouds and birds by day, blinking windows and a plane by night. */
  function outside(o, q, t, id) {
    var v = q.view, x0 = v[0], y0 = v[1], w = v[2], h = v[3], k = q.big, r = rnd(23), wx = o.weather || 'clear', day = t === 'day', night = t === 'night', s = '', i, j;
    var wet = wx === 'rain', snow = wx === 'snow', leaf = wx === 'petals' || wx === 'leaves', grey = wet || snow || wx === 'overcast';
    function loop(cls, body, dx) { return '<g class="' + cls + '"><g>' + body + '</g><g transform="translate(' + (dx || 0) + ' ' + -h + ')">' + body + '</g></g>'; }
    if (grey) s += '<rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h + '" fill="' + (night ? '#262b4c' : t === 'evening' ? '#7d6480' : snow ? '#c9d6e2' : '#8ea3b4') + '" opacity="' + (night ? .4 : snow ? .66 : .6) + '"/>';
    if (snow) s += '<rect x="' + x0 + '" y="' + n(q.land) + '" width="' + w + '" height="' + n(y0 + h - q.land) + '" fill="' + (night ? '#8f9cc8' : '#f1f5f8') + '" opacity="' + (night ? .3 : .58) + '"/>';
    /* clouds */
    var cc = night ? '#5a659a' : t === 'evening' ? '#ffd9cf' : grey ? '#dfe6ea' : '#ffffff', co = night ? .22 : grey ? .5 : .8;
    for (i = 0; i < 3; i++) { var cx = x0 + w * [.16, .56, .86][i], cy = y0 + (q.land - y0) * [.42, .2, .58][i], z = k * [1, 1.25, .8][i];
      if (!i) s += '<radialGradient id="' + id + 'cl"><stop offset=".45" stop-color="' + cc + '"/><stop offset=".8" stop-color="' + cc + '" stop-opacity=".55"/><stop offset="1" stop-color="' + cc + '" stop-opacity="0"/></radialGradient>';
      s += '<g class="' + (wet || snow ? '' : 'so-c so-c' + i) + '"><g transform="translate(' + n(cx) + ' ' + n(cy) + ') scale(' + n(z) + ')" fill="url(#' + id + 'cl)" opacity="' + co + '"><ellipse rx="92" ry="22"/><ellipse cx="-25" cy="-14" rx="41" ry="29"/><ellipse cx="18" cy="-21" rx="49" ry="36"/><ellipse cx="52" cy="-7" rx="35" ry="22"/></g></g>'; }
    if (!night && !wet) { var b = ''; for (i = 0; i < 5; i++) b += 'M' + [0, 34, 62, 40, 88][i] + ' ' + [20, 6, 22, 40, 38][i] + 'q6 -8 11 0q5 -8 11 0';
      s += '<g class="so-b"><g transform="translate(' + n(x0 + w * .62) + ' ' + n(y0 + (q.land - y0) * .5) + ') scale(' + k + ')"><path d="' + b + '" fill="none" stroke="' + (day ? '#46607a' : '#5a3f5e') + '" stroke-width="2.6" stroke-linecap="round" opacity=".75"/></g></g>'; }
    if (!day) q.lit.forEach(function (p, i) { s += '<g class="so-w" style="animation-delay:-' + n(i * 3.7) + 's"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + n(13 * k) + '" fill="url(#' + id + 'gl)"/><rect x="' + n(p[0] - 3.4 * k) + '" y="' + n(p[1] - 4 * k) + '" width="' + n(6.8 * k) + '" height="' + n(8 * k) + '" rx="1" fill="#ffd98f"/></g>'; });
    if (night && !grey) s += '<g class="so-p"><g transform="translate(' + n(x0 + w * .3) + ' ' + n(y0 + (q.land - y0) * .3) + ')"><circle r="' + n(3 * k) + '" fill="#fff2d8"/><circle class="so-k" cx="' + n(9 * k) + '" cy="1" r="' + n(2.8 * k) + '" fill="#ff7a66"/></g></g>';
    var fall = '';
    if (wet) for (j = 0; j < 2; j++) { var d = ''; for (i = 0; i < (j ? 34 : 46) * Math.max(1, w / 700); i++) { var a = x0 + r() * (w + 90), c = y0 + r() * h, l = (j ? 40 : 24) * k; d += 'M' + n(a) + ' ' + n(c) + 'l' + n(-l * .16) + ' ' + n(l); }
      fall += ('<path d="' + d + '" fill="none" stroke="' + (night ? '#b9c6f0' : '#f2f8fc') + '" stroke-width="' + n((j ? 3 : 1.8) * k) + '" stroke-linecap="round" opacity="' + (j ? .6 : .42) + '"/>'); }
    // each layer is two strokes of round dots, not a shape for every flake: hundreds of moving shapes were more than an Android phone's drawing could take
    if (snow) for (j = 0; j < 3; j++) { var f = ['', '']; for (i = 0; i < [60, 38, 18][j] * Math.max(1, w / 700); i++) f[i % 2] += 'M' + n(x0 + r() * w) + ' ' + n(y0 + r() * h) + 'h.1';
      fall += (f.map(function (d, m) { return d && '<path d="' + d + '" fill="none" stroke="' + (night ? '#dfe6ff' : '#ffffff') + '" stroke-opacity="' + [.7, .9, .95][j] + '" stroke-width="' + n([5.4, 8.8, 13.6][j] * k * (m ? 1.14 : .86)) + '" stroke-linecap="round"/>'; }).join('')); }
    if (fall) s += loop(wet ? 'so-r0' : 'so-s1', fall);
    if (leaf) { var lf = ''; for (i = 0; i < 18 * Math.max(1, w / 700); i++) lf += '<path transform="translate(' + n(x0 + r() * w) + ' ' + n(y0 + r() * h) + ') rotate(' + n(r() * 360) + ') scale(' + n(k * (1 + r() * .6)) + ')" d="M-8 0Q0 -8 9 0Q0 7 -8 0Z" fill="' + (wx === 'petals' ? ['#f6c3cb', '#fbdde0', '#eeaab6'] : ['#d98a3d', '#b9562f', '#e0ab4e'])[i % 3] + '"/>';
      s += '<g class="so-sway">' + loop('so-s0', '<g opacity="' + (night ? .55 : .92) + '">' + lf + '</g>') + '</g>'; }
    /* on the glass itself: drops when it rains, snow resting on the frame's edges */
    var on = '';
    if (wet) { for (i = 0; i < 26 * Math.max(1, w / 700); i++) { var dx = x0 + r() * w, dy = y0 + r() * h, dr = (2.4 + r() * 3.4) * k; on += '<ellipse cx="' + n(dx) + '" cy="' + n(dy) + '" rx="' + n(dr) + '" ry="' + n(dr * 1.25) + '" fill="#eaf4fa" opacity="' + (night ? .22 : .5) + '"/><circle cx="' + n(dx - dr * .3) + '" cy="' + n(dy - dr * .4) + '" r="' + n(dr * .3) + '" fill="#fff" opacity="' + (night ? .5 : .9) + '"/>'; } }
    if (snow) q.sills.concat(q.ledges).forEach(function (e, m) { var L = e[1] - e[0], top = (m < q.sills.length ? 24 : 10) * k; on += '<path d="M' + e[0] + ' ' + (e[2] + 2) + 'V' + n(e[2] - top * .8) + 'q' + n(L * .14) + ' ' + n(-top * .7) + ' ' + n(L * .3) + ' ' + n(-top * .1) + 't' + n(L * .34) + ' ' + n(top * .1) + 't' + n(L * .36) + ' ' + n(-top * .2) + 'V' + (e[2] + 2) + 'Z" fill="' + (night ? '#aab6de' : '#f8fbfd') + '" opacity=".95"/>'; });
    return '<clipPath id="' + id + 'gc"><path d="' + q.glass + '"/></clipPath><g class="sp-out" clip-path="url(#' + id + 'gc)">' + s + on + '</g>';
  }
  function outsideCSS(v) {
    return '.so-r0,.so-r1,.so-s0,.so-s1,.so-s2{animation:so-f' + v[3] + ' 1.5s linear infinite}.so-r1{animation-duration:1.05s}.so-s0{animation-duration:26s}.so-s1{animation-duration:19s}.so-s2{animation-duration:14s}@keyframes so-f' + v[3] + '{to{transform:translateY(' + v[3] + 'px)}}' +
      '.so-sway{animation:so-sw 9s ease-in-out infinite alternate}@keyframes so-sw{from{transform:translateX(-9px)}to{transform:translateX(9px)}}' +
      '.so-c{animation:so-cl 150s ease-in-out infinite alternate}.so-c1{animation-duration:110s;animation-direction:alternate-reverse}.so-c2{animation-duration:190s}@keyframes so-cl{from{transform:translateX(-70px)}to{transform:translateX(110px)}}' +
      '.so-b{animation:so-bd 38s linear infinite}@keyframes so-bd{0%{transform:translate(-900px,60px)}55%,100%{transform:translate(620px,-70px)}}' +
      '.so-p{animation:so-pl 46s linear infinite}@keyframes so-pl{0%{transform:translate(-500px,40px)}70%,100%{transform:translate(1050px,-50px)}}.so-k{animation:so-bl 1.6s steps(2,jump-none) infinite}@keyframes so-bl{to{opacity:.1}}' +
      '.so-w{animation:so-wi 37s infinite}@keyframes so-wi{0%,46%{opacity:1}49%,83%{opacity:0}86%,100%{opacity:1}}';
  }
  /* which picture, and which part of it, for the shape it is shown in */
  function frame(o, kind) {
    var a = kind === 'band' ? (o.width || 380) / (o.height || 92) : o.aspect || .5215, q, x = 0, y = 0, w, h;
    if (kind === 'band') { q = SCENES.home; if (a >= 4) { w = 1600; h = 1600 / a; y = 400 - h; } else { h = 400; w = 400 * a; x = Math.max(0, Math.min(1600 - w, 815 - w / 2)); } }
    else if (a < .75) { q = SCENES.tall; w = 1240; h = 1240 / a; }
    else { q = SCENES.wide; w = Math.max(1690, Math.min(2000, 1690 + (a - .8) * 560)); h = w / a; x = (2000 - w) * .92; }
    return { q: q, x: x, y: y, w: w, h: h };
  }
  function painted(o, kind) {
    var F = frame(o, kind), q = F.q, t = o.time === 'day' ? 'day' : o.time === 'evening' ? 'evening' : 'night', night = t === 'night', id = 'sp-' + q.file + '-', b = q.board, l = q.screen, u = l[2] / 124;
    var pins = o.pins || [], k = Math.max(0, Math.min(5, o.findings | 0)), notes = '', pinsUp = '', thread = '', i;
    var rows = q.cols === 1 ? 5 : 2, cw = b[2] / q.cols, ch = b[3] / rows, nw = cw * (q.cols === 1 ? .82 : .93), nh = ch * (q.cols === 1 ? .78 : .62), pr = q.note ? 9.5 : 7;
    for (i = 0; i < k; i++) {
      var col = i % q.cols, row = Math.floor(i / q.cols), side = i % 2 ? 1 : -1, x = b[0] + col * cw + (cw - nw) / 2 + (q.cols === 1 ? side * 9 : row * cw * .5), y = b[1] + row * ch + (ch - nh) / 2 + (q.cols === 1 ? 0 : side * ch * .06);
      var tf = 'rotate(' + side * [1.6, 2.2, 1, 1.8, 1.3][i] + ' ' + n(x + nw / 2) + ' ' + n(y + nh / 2) + ')', cx = x + pr * 2.2, cy = y + pr * 1.9, label = pins[i] == null ? '' : String(pins[i]).slice(0, 14);
      notes += '<g transform="' + tf + '"><rect x="' + n(x + 6) + '" y="' + n(y + 10) + '" width="' + n(nw) + '" height="' + n(nh) + '" rx="5" fill="#3a170a" opacity=".16"/><rect x="' + n(x + 3) + '" y="' + n(y + 5) + '" width="' + n(nw) + '" height="' + n(nh) + '" rx="4" fill="#3a170a" opacity=".26"/><rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(nw) + '" height="' + n(nh) + '" rx="3" fill="url(#' + id + 'pa)"/>' +
        (q.note ? '<text x="' + n(x + nw / 2 + 3) + '" y="' + n(y + nh / 2 + q.note * .62) + '" text-anchor="middle" fill="#3a2822" font-family="\'Hanken Grotesk\',system-ui,sans-serif" font-size="' + q.note + '" font-weight="600">' + esc(label) + '</text>'
          : '<path d="M' + n(x + nw * .3) + ' ' + n(y + nh * .42) + 'h' + n(nw * .5) + 'M' + n(x + nw * .22) + ' ' + n(y + nh * .7) + 'h' + n(nw * .42) + '" stroke="#6a5244" stroke-width="5" stroke-linecap="round" opacity=".6"/>') + '</g>';
      thread += (thread ? 'L' : 'M') + n(cx) + ' ' + n(cy);
      pinsUp += '<ellipse cx="' + n(cx + 4) + '" cy="' + n(cy + 6) + '" rx="' + n(pr * 1.05) + '" ry="' + n(pr * .9) + '" fill="#3a170a" opacity=".3"/><circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + pr + '" fill="url(#' + id + 'pin)"/>';
    }
    var K = '#8fd0c4', T = '#e8dcc8', N = '#e2a65a', rev = o.laptop === 'review', code = '', lines = rev ? [[24, K, 48, T], [20, K, 36, T], [26, K, 30, T], [26, K, 22, T, 17, N], [32, K, 13, T]] : [[24, K, 40, T], [18, K, 30, N], [22, K, 18, T, 14, N]];
    var lh = l[3] / 6.6;
    if (rev) code += '<rect x="' + n(l[0] + 7 * u) + '" y="' + n(l[1] + lh * 4 - 4.4 * u) + '" width="' + n(l[2] - 14 * u) + '" height="' + n(10.5 * u) + '" rx="' + n(2 * u) + '" fill="#d98a78" opacity=".3"/>';
    lines.forEach(function (r, j) { for (var c = 0, at = l[0] + 13 * u; c < r.length; c += 2) { code += '<rect x="' + n(at) + '" y="' + n(l[1] + lh * (j + 1) - .9 * u) + '" width="' + n(r[c] * u) + '" height="' + n(3.2 * u) + '" rx="' + n(1.6 * u) + '" fill="' + r[c + 1] + '"/>'; at += (r[c] + 7) * u; } });
    var st = q.steam, sm = '<g transform="translate(' + q.mug[0] + ' ' + q.mug[1] + ') scale(' + st + ')"><g class="sp-steam" fill="none" stroke="#fff3df" stroke-linecap="round" stroke-width="3.4" opacity="' + (t === 'day' ? .34 : .18) + '"><path d="M-4 -2q-7 -9 0 -18t0 -17M5 -4q-6 -8 1 -15t0 -14"/><path stroke-width="6.4" opacity=".55" d="M-4 -2q-7 -9 0 -18t0 -17M5 -4q-6 -8 1 -15t0 -14"/></g></g>';
    var nf = Math.min(3, (o.files || []).length), fl = q.files && nf ? '<image class="sp-files" href="art/files-' + nf + '.webp" x="' + q.files[0] + '" y="' + q.files[1] + '" width="' + n(447 * q.files[2]) + '" height="' + n(180 * q.files[2]) + '"' + (t === 'day' ? '' : ' style="filter:brightness(' + (night ? .55 : .82) + ') saturate(.9)"') + '/>' : '';
    var css = o.reduced ? '' : '<style>@media (prefers-reduced-motion:no-preference){.sp-steam{animation:sp-st 5s ease-in-out infinite}}@keyframes sp-st{50%{transform:translateY(-4px)}}@media (prefers-reduced-motion:no-preference){' + outsideCSS(q.view) + '}</style>';
    var pa = night ? ['#c0ab92', '#9c8874'] : t === 'evening' ? ['#f0d9b8', '#d4b48e'] : ['#fbefd8', '#ecd6b2'];
    var defs = '<defs><linearGradient id="' + id + 'pa" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + pa[0] + '"/><stop offset="1" stop-color="' + pa[1] + '"/></linearGradient><radialGradient id="' + id + 'pin" cx=".35" cy=".3" r=".8"><stop stop-color="#f09a80"/><stop offset=".5" stop-color="#bd4d36"/><stop offset="1" stop-color="#7c2c1f"/></radialGradient>' +
      '<radialGradient id="' + id + 'gl"><stop stop-color="#ffc46a" stop-opacity=".7"/><stop offset="1" stop-color="#ffc46a" stop-opacity="0"/></radialGradient></defs>';
    /* a tall window shows more desk front than was painted: the picture fades into the wood's own dark */
    var fc = night ? '#1a0f12' : t === 'evening' ? '#43190f' : '#4c2410', more = F.y + F.h > q.H + 1, floor = '';
    if (more) { defs = defs.replace('</defs>', '<linearGradient id="' + id + 'fl" x1="0" y1="0" x2="0" y2="1"><stop stop-color="' + fc + '" stop-opacity="0"/><stop offset="1" stop-color="' + fc + '"/></linearGradient></defs>');
      floor = '<rect x="' + n(F.x) + '" y="' + (q.H - 260) + '" width="' + n(F.w) + '" height="261" fill="url(#' + id + 'fl)"/><rect x="' + n(F.x) + '" y="' + q.H + '" width="' + n(F.w) + '" height="' + n(F.y + F.h - q.H + 4) + '" fill="' + fc + '"/>'; }
    return '<svg class="painted ' + (q === SCENES.tall ? 'study-tall' : kind === 'band' ? 'study-band' : 'study-wide') + '" xmlns="http://www.w3.org/2000/svg" viewBox="' + n(F.x) + ' ' + n(F.y) + ' ' + n(F.w) + ' ' + n(F.h) + '" preserveAspectRatio="xMidYMin slice" role="img" aria-label="A study by ' + t + ': Sky’s cushion in the window, a case board, and a desk with a laptop, a lamp, a plant and a mug">' + defs + css +
      '<image href="art/' + q.file + '-' + t + '.webp" width="' + q.W + '" height="' + q.H + '" preserveAspectRatio="none"/>' + outside(o, q, t, id) + (t === 'day' && /rain|snow|overcast/.test(o.weather || '') ? '<path fill-rule="evenodd" d="M' + n(F.x) + ' ' + n(F.y) + 'h' + n(F.w) + 'v' + n(F.h) + 'h' + n(-F.w) + 'Z' + q.glass + '" fill="#33405e" opacity=".17"/>' : '') + floor + notes + (k > 1 ? '<path d="' + thread + '" fill="none" stroke="#a8402c" stroke-width="' + (q.note ? 3.4 : 2.6) + '"/>' : '') + pinsUp + '<g opacity="' + (t === 'day' ? .85 : .95) + '">' + code + '</g>' + sm + fl + '</svg>';
  }
  /* the same places as hit areas, in the units of the viewBox above */
  function paintedSpots(o, kind) {
    var F = frame(o, kind), q = F.q, R4 = function (a, m) { m = m || 0; return rect(a[0] - F.x - m, a[1] - F.y - m, a[2] + 2 * m, a[3] + 2 * m); }, s = q.sky;
    var out = { sky: kind === 'band' ? Math.min(s[2], (s[1] - F.y) / 1.12) : s[2], window: R4(q.window), board: R4(q.board, 18), laptop: rect(q.screen[0] - F.x - 30, q.screen[1] - F.y - 10, q.screen[2] + 60, q.screen[3] * 1.45), rug: rect(s[0] - F.x - q.cushion / 2, s[1] - F.y - 228, q.cushion, 300) };
    if (q.files) out.shelf = R4([q.files[0], q.files[1], 447 * q.files[2] * .72, 180 * q.files[2]], 14);
    if (kind === 'band') out.narrow = (o.width || 0) < 700;
    return out;
  }
  function rect(x, y, w, h) { return { x: n(x), y: n(y), w: n(w), h: n(h) }; }
  function wide(o) { return o && o.aspect >= .75; }
  function spotsFor(o, kind) {
    o = o || {}; var q;
    if (kind === 'band') { q = stripPlan(o); return { narrow: (o.width || 0) < 700, window: rect(q.win[0], 0, q.win[2], 42), board: rect(q.board[0], 0, q.board[2], 42), laptop: rect(q.pc[0] - 34, q.pc[1] - 54, 68, 54), rug: rect(q.sky - 30, q.feet - 32, 60, 40) }; }
    q = planRoom(o); var b = q.board, p = q.pc, d = q.dy;
    /* rug = where Sky lies: her feet are at 76% of its height */
    return { window: rect(q.win[0], q.win[1] + d, q.win[2], q.win[3]), board: rect(b[0], b[1] + d, b[2], b[3]), shelf: rect(q.files[0] - 8, q.ledge - 52 + d, q.files[1] + 16, 60), laptop: rect(p[0] - 70 * p[2], p[1] - 106 * p[2] + d, 140 * p[2], 110 * p[2]), rug: rect(q.sky - q.cush / 2, q.ledge - 14 - 76 + d, q.cush, 100) };
  }
  g.StudyArt = { svg: function (o) { return painted(o || {}, 'room'); }, band: function (o) { return painted(o || {}, 'band'); }, spots: paintedSpots({}, 'room'), spotsFor: function (o, kind) { return paintedSpots(o || {}, kind || 'room'); } };
})(typeof window !== 'undefined' ? window : globalThis);
