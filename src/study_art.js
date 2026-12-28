/* study_art.js: the study, drawn as SVG strings. No app or DOM dependencies.
   StudyArt.svg({time,weather,findings,pins,files,laptop,season,reduced,aspect}) -> tall room (412x790), or the wide room
   (640 high, 820-1180 wide) when aspect (container width / height) is 0.75 or more.
   StudyArt.band({...,width}) -> Home strip: 380x92, or 1100x170 when width >= 700.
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

  /* ---------- room shell ---------- */
  function shell(S, floorY) {
    var c = S.c, W = S.W, H = S.H, i, s = '';
    S.raw(R(0, 0, W, floorY, S.grad([[0, c.wa], [.7, c.wb], [1, c.wa]]), 0));
    for (i = 26; i < W; i += 46) s += 'M' + i + ' 0V' + (floorY - 14);
    S.raw(L(s, c.trim, 9, .16));
    S.raw(R(0, floorY, W, H - floorY, S.grad([[0, c.fl2], [.25, c.fl], [1, c.fl2]]), 0));
    s = '';
    var gap = 13;
    for (i = floorY + 14; i < H; i += (gap += 6)) s += 'M0 ' + i + 'H' + W;
    for (i = -6; i <= 6; i++) s += 'M' + n(W / 2 + i * 62) + ' ' + floorY + 'L' + n(W / 2 + i * 62 * (1 + (H - floorY) / 190)) + ' ' + H;
    S.raw(L(s, c.ink, 1, .2));
    S.ink(R(-4, floorY - 9, W + 8, 9, c.trim, 1.4));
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
  function curtain(S, x, y, h, w, mirror) {
    var c = S.c;
    if (mirror) S.raw('<g transform="translate(' + n(2 * x) + ' 0) scale(-1 1)">');
    S.ink(P('M' + x + ' ' + y + 'h' + w + 'q' + n(-w * .1) + ' ' + n(h * .42) + ' ' + n(-w * .5) + ' ' + n(h * .62) + 'q' + n(w * .2) + ' ' + n(h * .16) + ' ' + n(w * .3) + ' ' + n(h * .38) + 'H' + x + 'Z', c.cloth) +
      L('M' + n(x + w * .3) + ' ' + (y + 8) + 'q-2 ' + n(h * .35) + ' ' + n(-w * .16) + ' ' + n(h * .54) + 'M' + n(x + w * .64) + ' ' + (y + 8) + 'q-4 ' + n(h * .3) + ' ' + n(-w * .3) + ' ' + n(h * .52), c.cloth2, 2.4) +
      R(x - 2, y + h * .58, w * .56, 7, c.cloth2, 1.3, 3));
    if (mirror) S.raw('</g>');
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

  /* ---------- shelf with case files and a record player ---------- */
  function shelf(S, x, y, w, player) {
    var c = S.c, files = (S.o.files || []).slice(0, 12), i, s = '', t = '', fx = x + 12, r = rnd(23);
    S.raw(R(x + 4, y + 7, w - 4, 18, S.grad([[0, c.sh, c.shO], [1, c.sh, 0]]), 0));
    s += P('M' + (x + 18) + ' ' + (y + 7) + 'v20q4 -14 20 -20M' + (x + w - 18) + ' ' + (y + 7) + 'v20q-4 -14 -20 -20', 'none', 2.2) + R(x, y, w, 8, c.wdl, 1.6, 1.5);
    if (files.length) {
      files.forEach(function (name, j) {
        var hh = 40 + Math.floor(r() * 13), bw = 11, lean = j === files.length - 1 && j < 11 && j > 0;
        var g1 = '<g' + (lean ? ' transform="rotate(-11 ' + fx + ' ' + y + ')"' : '') + '><tit' + 'le>' + esc(name) + '</title>';
        s += g1 + R(fx + (lean ? 4 : 0), y - hh, bw, hh, SPINE[j % SPINE.length], 1.3, 1.5) + R(fx + (lean ? 4 : 0) + 2, y - hh + 7, bw - 4, 13, c.pa, .8) + L('M' + (fx + (lean ? 4 : 0) + 3) + ' ' + (y - 9) + 'h5', c.pa, 1.4, .8) + '</g>';
        fx += bw + (lean ? 0 : .8);
      });
    } else {
      /* no files yet: a book end, two books lying flat and the place for the first file */
      s += R(x + 12, y - 7, 46, 7, SPINE[1], 1.3, 1) + R(x + 15, y - 13, 38, 6, c.pa, 1.3, 1) + P(box(x + 68, y - 46, 12, 46, 1.5), 'none', 1.3, 'stroke-dasharray="4 5" opacity=".65"') + P('M' + (x + 62) + ' ' + y + 'v-30h3v27h9v3Z', c.metal, 1.3);
    }
    if (player) {
      var px = x + w - 82;
      s += R(px, y - 22, 74, 22, c.wd, 1.6, 2) + R(px + 3, y - 26, 68, 4, c.wdd, 1.2) + E(px + 30, y - 26, 25, 4.6, '#2b2433', 1.3) + E(px + 30, y - 26.4, 8, 1.7, '#c5734f', .8) +
        L('M' + (px + 62) + ' ' + (y - 27) + 'v-6l-20 6', c.pa, 1.6) + E(px + 62, y - 33, 2.6, 2.6, c.metal, 1) +
        E(px + 14, y - 11, 4, 4, c.metal, 1.2) + E(px + 27, y - 11, 4, 4, c.metal, 1.2) + L('M' + (px + 40) + ' ' + (y - 15) + 'h25M' + (px + 40) + ' ' + (y - 11) + 'h25M' + (px + 40) + ' ' + (y - 7) + 'h25', c.ink, 1.1, .6) +
        /* a sleeve leaning on the wall, when the files leave room */
        (fx > px - 40 ? '' : R(px - 36, y - 38, 32, 38, c.cloth2, 1.4, 1) + E(px - 20, y - 20, 9, 9, c.pa, 1, 'opacity=".85"') + E(px - 20, y - 20, 2, 2, c.cloth2, .8));
    }
    S.ink(s);
  }

  /* ---------- desk and what is on it ---------- */
  function desk(S, x0, x1, top, foot) {
    var c = S.c, fy = top + 22, i;
    S.raw(R(x0 + 6, fy + 8, x1 - x0 - 12, foot - fy - 8, S.grad([[0, c.sh, c.shO * 1.5], [1, c.sh, c.shO * .15]]), 0));
    S.shadow((x0 + x1) / 2, foot - 1, (x1 - x0) * .62, 13);
    var dw = Math.min(108, (x1 - x0) * .3), dx = x1 - dw - 18;
    S.ink(
      /* back legs, rail, front legs, drawers */
      R(x0 + 26, fy, 7, foot - fy - 16, c.wdd, 1.3) + R(x1 - 33, fy, 7, foot - fy - 16, c.wdd, 1.3) +
      P('M' + (x0 + 10) + ' ' + fy + 'h11l-3 ' + (foot - fy) + 'h-6Z', c.wd) + P('M' + (x1 - 21) + ' ' + fy + 'h11l-2 ' + (foot - fy) + 'h-6Z', c.wd) +
      R(dx, fy + 8, dw, 44, c.wd, 1.6, 2) + L('M' + dx + ' ' + (fy + 30) + 'h' + dw, null, 1.4) + L('M' + (dx + dw / 2 - 9) + ' ' + (fy + 19) + 'h18M' + (dx + dw / 2 - 9) + ' ' + (fy + 41) + 'h18', c.pa, 2.4, .75) +
      P('M' + (x0 + 12) + ' ' + top + 'H' + (x1 - 12) + 'L' + x1 + ' ' + (top + 22) + 'H' + x0 + 'Z', c.wdl, 1.7) + R(x0, top + 22, x1 - x0, 9, c.wd, 1.7, 1.5));
    var g = '';
    for (i = 0; i < 3; i++) g += 'M' + (x0 + 30 + i * 26) + ' ' + (top + 5 + i * 6) + 'q' + 40 + ' -3 ' + 90 + ' 0';
    S.raw(L(g, c.wdd, 1.1, .5));
  }
  function laptop(S, cx, base) {
    var c = S.c, sw = 116, sh = 74, x = cx - sw / 2, y = base - sh - 12, review = S.o.laptop === 'review', s = '';
    S.shadow(cx, base + 1, 90, 10);
    if (review || S.night) S.raw(E(cx, y + sh / 2, 92, 66, S.grad([[0, '#a9c8de', S.night ? .2 : .1], [1, '#a9c8de', 0]], 0, true), 0));
    S.ink(R(x, y, sw, sh, c.metal, 1.7, 5) + R(x + 5, y + 5, sw - 10, sh - 11, c.scr, 1.2, 1.5) +
      P('M' + x + ' ' + (base - 12) + 'h' + sw + 'l10 12h-' + (sw + 20) + 'Z', c.metal, 1.7) + R(x - 10, base, sw + 20, 4, c.wdd, 1.2, 2));
    s += L('M' + (x + 8) + ' ' + (base - 8) + 'h' + (sw - 16) + 'M' + (x + 4) + ' ' + (base - 5) + 'h' + (sw - 8), c.pa, 1.6, .28) + R(cx - 13, base - 3.5, 26, 2.6, c.pa, 0, 1, 'opacity=".25"');
    var ln = function (i, parts) { var px = x + 13; return parts.map(function (p) { var d = L('M' + px + ' ' + (y + 15 + i * 10) + 'h' + p[0], p[1], 3); px += p[0] + 6; return d; }).join(''); };
    var K = '#8fd0c4', T = '#e8dcc8', N = '#e2a65a';
    if (review) s += R(x + 7, y + 39.5, sw - 14, 11, '#d98a78', 0, 2, 'opacity=".28"') + ln(0, [[22, K], [44, T]]) + ln(1, [[18, K], [34, T]]) + ln(2, [[24, K], [28, T]]) + ln(3, [[24, K], [20, T], [16, N]]) + ln(4, [[30, K], [12, T]]) + L('M' + (x + 9) + ' ' + (y + 45) + 'h.1', '#f0a48f', 4);
    else s += ln(0, [[22, K], [30, T]]) + R(x + 13, y + 22, 5, 10, T, 0, 0, 'opacity=".8"');
    S.raw(s);
  }
  function lamp(S, x, base, deskX) {
    var c = S.c, hx = x - 34, hy = base - 76, shade = S.time === 'day' ? '#bd6647' : '#b35c42';
    var on = S.time === 'day' ? .45 : 1;
    S.shadow(x + 4, base + 1, 34, 7);
    S.raw('<g class="sa-glow" stroke="none">' +
      P('M' + (hx - 18) + ' ' + (hy + 10) + 'L' + (hx - 66) + ' ' + base + 'Q' + (hx - 8) + ' ' + (base + 16) + ' ' + (hx + 46) + ' ' + base + 'L' + (hx + 8) + ' ' + (hy + 18) + 'Z', S.grad([[0, c.glow, .5 * on], [1, c.glow, .05 * on]]), 0) +
      E(hx - 10, base - 1, 68, 12, S.halo, 0) + '</g>');
    S.ink(P('M' + (x - 20) + ' ' + base + 'q2 -9 20 -9t20 9Z', c.metal, 1.6) +
      L('M' + x + ' ' + (base - 8) + 'L' + (x + 16) + ' ' + (base - 50) + 'L' + (hx + 8) + ' ' + (hy - 2), null, 5) + L('M' + x + ' ' + (base - 8) + 'L' + (x + 16) + ' ' + (base - 50) + 'L' + (hx + 8) + ' ' + (hy - 2), c.metal, 2.4) +
      E(x + 16, base - 50, 3.6, 3.6, c.metal, 1.4) +
      P('M' + (hx - 25) + ' ' + (hy + 9) + 'Q' + (hx - 20) + ' ' + (hy - 16) + ' ' + (hx + 6) + ' ' + (hy - 12) + 'l8 6q6 12 -1 25Z', shade, 1.7));
    S.raw(E(hx - 6, hy + 14.5, 20, 5.4, '#ffe2ad', 1.1, 'transform="rotate(14 ' + (hx - 6) + ' ' + (hy + 14) + ')"'));
    S.raw('<g class="sa-glow">' + E(hx - 6, hy + 18, 62, 52, S.halo, 0) + '</g>');
  }
  function mug(S, x, base) {
    var c = S.c;
    S.shadow(x + 14, base, 22, 5);
    S.ink(L('M' + (x + 22) + ' ' + (base - 18) + 'q11 0 9 8t-10 6', null, 2.4) + P('M' + x + ' ' + (base - 24) + 'h23v18q0 6 -6 6h-11q-6 0 -6 -6Z', c.pa, 1.6) + R(x, base - 14, 23, 5, c.cloth, 1) + E(x + 11.5, base - 24, 11.5, 2.6, '#6b4232', 1.2));
    S.raw('<g class="sa-steam">' + L('M' + (x + 7) + ' ' + (base - 30) + 'q-5 -7 0 -13t0 -13M' + (x + 16) + ' ' + (base - 32) + 'q-4 -6 1 -11t0 -10', S.time === 'day' ? '#8a6a5a' : '#f4e4cc', 1.6) + '</g>');
  }
  function notebook(S, x, base) {
    var c = S.c;
    S.shadow(x + 30, base, 44, 6);
    S.ink(P('M' + (x + 8) + ' ' + (base - 13) + 'h50l4 12h-60Z', c.pa, 1.4) + L('M' + (x + 34) + ' ' + (base - 13) + 'l1 12', null, 1.1) + P('M' + (x + 2) + ' ' + (base - 1) + 'h60v3h-60Z', SPINE[0], 1.2) +
      L('M' + (x + 12) + ' ' + (base - 9) + 'h18M' + (x + 11) + ' ' + (base - 5) + 'h15M' + (x + 39) + ' ' + (base - 9) + 'h14', null, .9, .45) + L('M' + (x + 40) + ' ' + (base - 3) + 'l26 -9', null, 3.6) + L('M' + (x + 41) + ' ' + (base - 3.4) + 'l24 -8.3', '#c99a4a', 1.8));
  }
  /* a desk chair pulled out at an angle, headphones over its back */
  function chair(S, x, seat, foot) {
    var c = S.c, top = seat - 78;
    var legs = function (d, col, w) { S.ink(L(d, null, w + 2.8) + L(d, col, w)); };
    S.shadow(x + 36, foot - 3, 52, 10);
    legs('M' + (x + 14) + ' ' + (seat + 8) + 'L' + (x + 12) + ' ' + (foot - 13) + 'M' + (x + 62) + ' ' + (seat + 8) + 'L' + (x + 60) + ' ' + (foot - 13), c.wdd, 3);
    legs('M' + (x + 10) + ' ' + (top + 12) + 'L' + (x + 8) + ' ' + seat + 'M' + (x + 46) + ' ' + (top + 12) + 'L' + (x + 48) + ' ' + seat, c.wd, 3.4);
    S.ink(P('M' + x + ' ' + (top + 10) + 'q0 -10 10 -11q18 -4 36 0q10 1 10 11l-2 30q-26 -6 -52 0Z', c.cloth, 1.7) + L('M' + (x + 6) + ' ' + (top + 32) + 'q22 -5 44 0', c.cloth2, 2) +
      P('M' + (x + 2) + ' ' + seat + 'q27 -8 54 0l14 10q-30 9 -62 0Z', c.cloth, 1.7) + P('M' + (x + 8) + ' ' + (seat + 10) + 'q30 9 62 0v6q-31 9 -62 0Z', c.wd, 1.6));
    legs('M' + (x + 14) + ' ' + (seat + 18) + 'L' + (x + 8) + ' ' + foot + 'M' + (x + 64) + ' ' + (seat + 18) + 'L' + (x + 70) + ' ' + foot, c.wd, 3.6);
    var band = 'M' + (x + 8) + ' ' + (top + 20) + 'C' + (x + 2) + ' ' + (top - 20) + ' ' + (x + 54) + ' ' + (top - 20) + ' ' + (x + 48) + ' ' + (top + 20);
    S.ink(L(band, null, 6) + L(band, c.metal, 2.8) + R(x + 1, top + 15, 14, 21, c.metal, 1.6, 6) + R(x + 41, top + 15, 14, 21, c.metal, 1.6, 6) + L('M' + (x + 8) + ' ' + (top + 20) + 'v11M' + (x + 48) + ' ' + (top + 20) + 'v11', c.pa, 1.2, .5));
  }
  function plant(S, x, base, k, pot) {
    var c = S.c, i, a = [[-34, 30, -17], [-20, 56, -12], [-2, 68, 1], [17, 54, 13], [31, 32, 16], [-9, 40, -9], [9, 38, 9]], s = '';
    S.shadow(x, base, 26 * k, 5 * k);
    for (i = 0; i < a.length; i++) {
      var lx = x + a[i][0] * k, ly = base - 24 * k - a[i][1] * k, mx = x + a[i][2] * k * .2, my = base - 24 * k;
      s += P('M' + n(mx) + ' ' + n(my) + 'Q' + n(x + a[i][0] * k * .1 - 9 * k) + ' ' + n(ly + 14 * k) + ' ' + n(lx) + ' ' + n(ly) + 'Q' + n(lx + 8 * k) + ' ' + n(my - a[i][1] * k * .4) + ' ' + n(mx) + ' ' + n(my) + 'Z', i % 2 ? c.leaf2 : c.leaf, 1.3) + L('M' + n(mx) + ' ' + n(my) + 'Q' + n(mx + a[i][0] * k * .2) + ' ' + n(ly + 16 * k) + ' ' + n(lx) + ' ' + n(ly), null, .7, .5);
    }
    S.ink(s + P('M' + n(x - 16 * k) + ' ' + n(base - 26 * k) + 'h' + n(32 * k) + 'l' + n(-5 * k) + ' ' + n(26 * k) + 'h' + n(-22 * k) + 'Z', pot || c.pot, 1.6) + R(x - 18 * k, base - 29 * k, 36 * k, 6 * k, pot || c.pot, 1.6, 1));
  }
  function sillThings(S, x1, x2, y) {
    var c = S.c;
    plant(S, x1, y, .72);
    S.ink(R(x2, y - 8, 44, 8, SPINE[0], 1.3, 1) + R(x2 + 4, y - 15, 37, 7, SPINE[1], 1.3, 1) + R(x2 + 7, y - 21, 33, 6, c.pa, 1.3, 1));
  }
  function print(S, x, y, w, h) {
    var c = S.c, night = S.night;
    S.shadow(x + w / 2 + 3, y + h / 2 + 5, w * .7, h * .72, .7);
    S.ink(R(x, y, w, h, c.wdd, 1.6, 2) + R(x + 5, y + 5, w - 10, h - 10, c.pa, 1) +
      E(x + w * .62, y + h * .38, h * .13, h * .13, night ? '#b4694f' : '#c9714f', 0) +
      P('M' + (x + 9) + ' ' + (y + h - 9) + 'L' + n(x + w * .36) + ' ' + n(y + h * .42) + 'L' + n(x + w * .56) + ' ' + n(y + h * .7) + 'L' + n(x + w * .7) + ' ' + n(y + h * .55) + 'L' + (x + w - 9) + ' ' + (y + h - 9) + 'Z', night ? '#4d6a70' : '#6f8d86', 1));
  }
  function rug(S, cx, cy, rx, ry) {
    var c = S.c, s = '', i;
    S.shadow(cx, cy + 4, rx * 1.1, ry * 1.3, .7);
    for (i = -1; i <= 1; i += 2) for (var k = -3; k <= 3; k++) s += 'M' + n(cx + i * (rx - Math.abs(k) * 1.6)) + ' ' + n(cy + k * ry * .17) + 'h' + i * 9;
    S.ink(L(s, c.rug2, 1.4) + E(cx, cy, rx, ry, c.rug, 1.6) + E(cx, cy, rx - 10, ry - 5, 'none', 2.4, 'stroke="' + c.rug2 + '"') + E(cx, cy, rx - 22, ry - 10, 'none', 1.2, 'stroke="' + c.pa + '" stroke-dasharray="6 6" opacity=".45"'));
  }
  /* a crate of records and a stack of books, standing on the floor */
  function crate(S, x, base) {
    var c = S.c, i, s = '';
    S.shadow(x + 36, base, 54, 10);
    for (i = 0; i < 7; i++) s += R(x + 7 + i * 8.6, base - 56 + (i * 7) % 11, 8, 44, SPINE[(i * 5) % SPINE.length], 1.3, 1);
    S.ink(s + R(x, base - 34, 72, 34, c.wd, 1.7, 2) + L('M' + x + ' ' + (base - 17) + 'h72', null, 1.3) + R(x + 25, base - 30, 22, 7, c.wdd, 1.2, 3));
  }
  function books(S, x, base) {
    var c = S.c;
    S.shadow(x + 34, base, 50, 9);
    S.ink(R(x, base - 11, 68, 11, SPINE[6], 1.5, 2) + R(x + 6, base - 20, 58, 9, SPINE[2], 1.5, 2) + R(x + 3, base - 31, 60, 11, SPINE[4], 1.5, 2) + L('M' + (x + 8) + ' ' + (base - 5.5) + 'h52M' + (x + 14) + ' ' + (base - 15.5) + 'h42', c.pa, 2.2, .75));
  }
  function tree(S, x, base) {
    var c = S.c;
    S.shadow(x, base, 34, 7);
    S.ink(R(x - 9, base - 16, 18, 16, c.pot, 1.5, 2) + P('M' + x + ' ' + (base - 92) + 'l20 30h-9l17 25h-11l15 22h-64l15 -22h-11l17 -25h-9Z', c.leaf, 1.5));
    S.raw('<g class="sa-bulb">' + [[-6, -68], [8, -52], [-12, -40], [3, -33], [17, -25], [-20, -22], [0, -82]].map(function (p, i) { return E(x + p[0], base + p[1], 2.6, 2.6, i % 2 ? '#e8b75c' : '#d9705c', 1); }).join('') + '</g>');
  }
  /* evening and night: the corners fall away from the lamp; day: sun across the wall */
  function light(S, lx, ly, sunX, sunY) {
    var c = S.c;
    if (S.time === 'day') { if (S.weather === 'clear') S.raw(P('M' + sunX + ' ' + sunY + 'l76 0l116 250l-96 0Z', '#ffe4ac', 0, 'opacity=".13"')); return; }
    var v = S.grad([[0, c.sh, 0], [.55, c.sh, 0], [1, c.sh, S.night ? .42 : .26]], 0, true);
    S.raw(R(0, 0, S.W, S.H, v, 0));
    S.raw('<g class="sa-glow">' + E(lx, ly, 250, 220, S.halo, 0, 'opacity=".55"') + '</g>');
  }

  /* ---------- compositions ---------- */
  /* taller containers than the design get more wall above and floor below, never a cut at the sides */
  function tallSize(o) { var H = Math.round(Math.max(790, Math.min(980, 412 / (o.aspect || .5215)))); var fit = 412 / (o.aspect || .5215); return { W: 412, H: H, dy: Math.round(fit >= 790 ? (H - 790) * .5 : Math.max(-44, fit - 790)) }; }
  function wideSize(o) {
    var a = o.aspect || 1.38, W = Math.round(Math.max(884, Math.min(1180, 640 * a))), H = Math.round(Math.max(640, Math.min(1180, W / a)));
    return { W: W, H: H, dy: Math.round((H - 640) * .64) };
  }
  function highShelf(S, x, y, w) {
    var c = S.c, i, s = '', bx = x + 14;
    S.raw(R(x + 4, y + 7, w - 4, 16, S.grad([[0, c.sh, c.shO], [1, c.sh, 0]]), 0));
    for (i = 0; i < 7; i++) { var h = 30 + (i * 13) % 17, bw = 9 + (i * 5) % 6; s += R(bx, y - h, bw, h, SPINE[(i * 7 + 3) % SPINE.length], 1.3, 1) + L('M' + (bx + 2) + ' ' + (y - h + 8) + 'h' + (bw - 4), c.pa, 1.2, .7); bx += bw + 1; }
    S.ink(s + R(x, y, w, 8, c.wdl, 1.6, 1.5) + P('M' + (x + 18) + ' ' + (y + 8) + 'v18q4 -13 18 -18M' + (x + w - 18) + ' ' + (y + 8) + 'v18q-4 -13 -18 -18', 'none', 2.2));
    plant(S, x + w - 40, y, .6);
    var vine = 'M' + (x + w - 34) + ' ' + (y - 8) + 'q34 8 26 40t6 46', leaves = '';
    [[x + w - 18, y], [x + w - 8, y + 17], [x + w - 13, y + 34], [x + w - 5, y + 50], [x + w - 3, y + 68]].forEach(function (p, i) { leaves += E(p[0] + (i % 2 ? 6 : -5), p[1], 6.5, 3.8, i % 2 ? c.leaf2 : c.leaf, 1.1, 'transform="rotate(' + (i % 2 ? 30 : -30) + ' ' + (p[0] + (i % 2 ? 6 : -5)) + ' ' + p[1] + ')"'); });
    S.ink(L(vine, c.leaf, 1.6) + leaves);
  }
  function down(S, dy) { S.raw('<g transform="translate(0 ' + dy + ')">'); }
  function tallRoom(o) {
    var z = tallSize(o), S = Scene(o, 412, z.H);
    shell(S, 530 + z.dy);
    ceiling(S);
    down(S, z.dy);
    win(S, 34, 98, 208, 190);
    curtain(S, 13, 84, 216, 46);
    sillThings(S, 78, 176, 295);
    board(S, 266, 89, 134, 232, 11.5);
    print(S, 290, 334, 84, 50);
    shelf(S, 18, 381, 230, true);
    desk(S, 72, 404, 462, 566);
    chair(S, 14, 500, 578);
    notebook(S, 90, 479);
    laptop(S, 214, 476);
    mug(S, 289, 480);
    lamp(S, 364, 476);
    rug(S, 184, 594, 128, 25);
    if (S.xmas) tree(S, 372, 602);
    crate(S, 18, 706);
    books(S, 252, 694);
    plant(S, 362, 726, 1.35);
    S.raw('</g>');
    light(S, 320, 440 + z.dy, 52, 120 + z.dy);
    return S.out('A study at ' + S.time + ': a window, a case board, shelves, a desk with a laptop and a lamp', 'study-tall');
  }
  function wideRoom(o) {
    var z = wideSize(o), W = z.W, S = Scene(o, W, z.H), d = (W - 884) / 2, X = function (v) { return n(v + d); };
    shell(S, 500 + z.dy);
    ceiling(S);
    down(S, z.dy);
    win(S, X(296), 88, 300, 218);
    curtain(S, X(272), 72, 254, 58);
    curtain(S, X(620), 72, 254, 58, true);
    sillThings(S, X(350), X(514), 313);
    print(S, X(92), 108, 122, 88);
    shelf(S, X(24), 298, 234, true);
    board(S, X(650), 84, 184, 262, 14);
    desk(S, X(268), X(700), 432, 540);
    chair(S, X(196), 470, 550);
    notebook(S, X(298), 449);
    laptop(S, X(450), 446);
    mug(S, X(542), 450);
    lamp(S, X(648), 446);
    plant(S, X(82), 545, 1.8);
    crate(S, X(738), 540);
    if (W >= 1040) { plant(S, W - 66, 556, 1.5, S.c.cloth2); books(S, 40, 590); }
    rug(S, X(420), 578, 165, 31);
    if (S.xmas) tree(S, X(838), 586); else books(S, X(790), 596);
    /* nearly square screens: a high shelf and two small prints use the extra wall */
    if (z.dy > 90) { highShelf(S, X(330), -44, 232); print(S, X(112), -6, 66, 80); print(S, X(194), 16, 56, 58); }
    S.raw('</g>');
    light(S, X(600), 400 + z.dy, X(322), 110 + z.dy);
    return S.out('A study at ' + S.time + ': a window, a case board, shelves, a desk with a laptop and a lamp', 'study-wide');
  }
  /* Home strip: the same window, lamp, desk and board */
  function strip(o) {
    var big = (o.width || 0) >= 700, small = stripPlan(o), W = big ? 1100 : small.W, H = big ? 170 : 92, S = Scene(o, W, H), c = S.c, floor = big ? H - 24 : small.floor;
    shell(S, floor);
    if (big) {
      var d = 0;
      win(S, 262, 26, 190, 98, true);
      curtain(S, 244, 16, 122, 34);
      plant(S, 420, 127, .55);
      shelf(S, 20, 92, 210, true);
      plant(S, 508, floor + 12, 1.05);
      desk(S, 556, 840, 104, 158);
      laptopSmall(S, 648, 118, 1);
      lampSmall(S, 790, 118, 1);
      mugSmall(S, 724, 118);
      board(S, 884, 18, 100, 124);
      print(S, 1012, 46, 62, 46);
      rug(S, 390, 156, 90, 10);
      light(S, 740, 90, 280, 30);
    } else {
      var q = small;
      win(S, q.win.x, q.win.y, q.win.w, q.win.h, true);
      if (q.shelf) shelfSmall(S, q.shelf, 34);
      board(S, q.board.x, q.board.y, q.board.w, q.board.h);
      desk2(S, q.x0, q.x1, q.top, q.foot);
      laptopSmall(S, q.x0 + (q.x1 - q.x0) * .33, q.top + 6, .54);
      if (!q.shelf) deskBooks(S, q.x0 + (q.x1 - q.x0) * .6, q.top + 5);
      lampSmall(S, q.x1 - 15, q.top + 6, .5);
      // the rug lies in front of all of it, so whoever sits there is nearer than the desk
      S.shadow(q.sky, q.feet + 1, 36, 7, .8);
      S.ink(E(q.sky, q.feet - 1, 33, 6.5, c.rug, 1.2) + E(q.sky, q.feet - 1, 27, 4.4, 'none', 1.4, 'stroke="' + c.rug2 + '"'));
      S.shadow(q.sky, q.feet, 15, 2.6, 1);
      light(S, q.x1 - 30, q.top - 14, 30, 14);
    }
    return S.out('The study at ' + S.time, 'study-band');
  }
  /* the narrow strip, laid out to the shape it is shown in (nothing is cropped): the wall ends at `floor`, the desk stands
     against it, and Sky's rug lies well in front, with open floor around it */
  function stripPlan(o) {
    var W = Math.round(Math.max(262, Math.min(560, (o.width || 380) / (o.height || 92) * 92))), ww = Math.min(112, W * .27), bw = Math.max(38, Math.min(62, W * .155)), wide = W >= 440;
    var bx = W - 15 - bw, x1 = bx - (W < 300 ? 5 : 11), x0 = Math.max(x1 - 132, 16 + ww + (wide ? 90 : W * .125));
    return { W: W, floor: 58, win: { x: 17, y: 10, w: ww, h: 32 }, board: { x: bx, y: 7, w: bw, h: 39 }, x0: x0, x1: x1, top: 34, foot: 70, shelf: wide ? 16 + ww + 24 : 0, sky: 17 + ww + (x0 - 17 - ww) * (wide ? .5 : .62), feet: 83 };
  }
  function deskBooks(S, x, base) {
    var k = Math.max(3, Math.min(5, (S.o.files || []).length)), i, s = '';
    for (i = 0; i < k; i++) s += R(x + i * 3.4, base - 13 + (i * 5) % 4, 3, 13 - (i * 5) % 4, SPINE[i], .9, .6);
    S.ink(s);
  }
  function shelfSmall(S, x, y) {
    var k = Math.max(3, Math.min(6, (S.o.files || []).length)), i, s = '';
    for (i = 0; i < k; i++) s += R(x + 3 + i * 5, y - 17 + (i * 5) % 4, 4.4, 17 - (i * 5) % 4, SPINE[i], 1, .8);
    S.ink(s + R(x, y, 40, 3.5, S.c.wdl, 1.1, 1));
  }
  function desk2(S, x0, x1, top, foot) {
    var c = S.c, leg = function (x, y) { return R(x, top + 8, 5, y - top - 8, c.wd, 1.1, .8); };
    S.shadow((x0 + x1) / 2, foot, (x1 - x0) * .56, 4.5, .9);
    S.ink(leg(x0 + 13, foot - 5) + leg(x1 - 18, foot - 5) + leg(x0 + 4, foot) + leg(x1 - 9, foot) + P('M' + n(x0 + 7) + ' ' + top + 'H' + n(x1 - 7) + 'L' + n(x1) + ' ' + (top + 7) + 'H' + n(x0) + 'Z', c.wdl, 1.2) + R(x0, top + 7, x1 - x0, 5, c.wd, 1.2));
  }
  function laptopSmall(S, cx, base, k) {
    var c = S.c, w = 76 * k, h = 48 * k, x = cx - w / 2, y = base - h - 6 * k;
    S.ink(R(x, y, w, h, c.metal, 1.3, 3 * k) + R(x + 3, y + 3, w - 6, h - 7, c.scr, 1) + P('M' + x + ' ' + (base - 6 * k) + 'h' + w + 'l' + 6 * k + ' ' + 6 * k + 'h' + -(w + 12 * k) + 'Z', c.metal, 1.3));
    S.raw(L('M' + n(x + 8) + ' ' + n(y + h * .3) + 'h' + n(w * .18), '#8fd0c4', 2 * k + .4) + L('M' + n(x + 8 + w * .24) + ' ' + n(y + h * .3) + 'h' + n(w * .36), '#e8dcc8', 2 * k + .4) + L('M' + n(x + 8) + ' ' + n(y + h * .55) + 'h' + n(w * .22), '#8fd0c4', 2 * k + .4) + L('M' + n(x + 8 + w * .28) + ' ' + n(y + h * .55) + 'h' + n(w * .2), '#e2a65a', 2 * k + .4));
  }
  function lampSmall(S, x, base, k) {
    var c = S.c, hx = x - 22 * k, hy = base - 50 * k;
    S.raw('<g class="sa-glow">' + E(hx - 4 * k, hy + 18 * k, 56 * k, 46 * k, S.halo, 0) + E(hx - 6 * k, base, 46 * k, 8 * k, S.halo, 0) + '</g>');
    S.ink(P('M' + n(x - 13 * k) + ' ' + base + 'q' + n(2 * k) + ' ' + n(-6 * k) + ' ' + n(13 * k) + ' ' + n(-6 * k) + 't' + n(13 * k) + ' ' + n(6 * k) + 'Z', c.metal, 1.2) + L('M' + x + ' ' + n(base - 5 * k) + 'L' + n(x + 10 * k) + ' ' + n(base - 32 * k) + 'L' + n(hx + 5 * k) + ' ' + n(hy), null, 2.6) +
      P('M' + n(hx - 16 * k) + ' ' + n(hy + 6 * k) + 'Q' + n(hx - 12 * k) + ' ' + n(hy - 10 * k) + ' ' + n(hx + 5 * k) + ' ' + n(hy - 7 * k) + 'l' + n(5 * k) + ' ' + n(4 * k) + 'q' + n(4 * k) + ' ' + n(8 * k) + ' 0 ' + n(16 * k) + 'Z', '#b86145', 1.3));
  }
  function mugSmall(S, x, base) {
    S.ink(L('M' + (x + 13) + ' ' + (base - 11) + 'q7 0 5 5t-6 3', null, 1.6) + P('M' + x + ' ' + (base - 14) + 'h14v11q0 3 -4 3h-6q-4 0 -4 -3Z', S.c.pa, 1.3));
  }

  function rect(x, y, w, h) { return { x: n(x), y: n(y), w: n(w), h: n(h) }; }
  var TALL = { window: rect(34, 98, 208, 190), board: rect(266, 89, 134, 232), shelf: rect(18, 322, 230, 66), laptop: rect(146, 390, 136, 90), rug: rect(56, 540, 256, 80) };
  function wide(o) { return o && o.aspect >= .75; }
  function spotsFor(o, kind) {
    o = o || {};
    if (kind === 'band') return (o.width || 0) >= 700 ?
      { window: rect(262, 26, 190, 98), board: rect(884, 18, 100, 124), shelf: rect(20, 36, 210, 60), laptop: rect(604, 66, 88, 56), rug: rect(300, 100, 180, 66) } :
(function (q) { return { narrow: true, window: rect(q.win.x, q.win.y, q.win.w, q.win.h), board: rect(q.board.x, q.board.y, q.board.w, q.board.h), laptop: rect(q.x0 + 14, 8, 48, 36), rug: rect(q.sky - 30, q.feet - 32, 60, 40) }; })(stripPlan(o));
    var down = function (all, dy) { var out = {}; for (var k in all) out[k] = rect(all[k].x, all[k].y + dy, all[k].w, all[k].h); return out; };
    if (!wide(o)) return down(TALL, tallSize(o).dy);
    var z = wideSize(o), d = (z.W - 884) / 2;
    return down( { window: rect(296 + d, 88, 300, 218), board: rect(650 + d, 84, 184, 262), shelf: rect(24 + d, 238, 234, 68), laptop: rect(382 + d, 360, 136, 90), rug: rect(255 + d, 520, 330, 90) }, z.dy);
  }
  g.StudyArt = { svg: function (o) { o = o || {}; return wide(o) ? wideRoom(o) : tallRoom(o); }, band: function (o) { return strip(o || {}); }, spots: TALL, spotsFor: spotsFor };
})(typeof window !== 'undefined' ? window : globalThis);
