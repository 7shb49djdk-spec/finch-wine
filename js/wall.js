/* Bar Finch staff wine app: the display wall, drawn.
   The drawing code (bottles, labels, cabinets, the whole-wall map) is the Cellar Book's cellar map, so the staff app
   shows the wall exactly as Simon has laid it out there. Data: D.wall (bays, bay1, zones, names, looks) from the build. */
(function () {
  'use strict';
  var D = window.FINCH, WALL = D.wall, BY = {};
  D.wines.forEach(function (w) { BY[w.id] = w; });
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fold(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  // the shape bottleLookAuto expects, built from the staff app's wine record
  function WINE(id) {
    var w = BY[id]; if (!w) return null;
    return { id: id, section: w.section, selection: w.name, vintage: w.vintage, ml: w.ml, style: w.cbStyle || '',
      menu: { producer: w.producer || '', cuvee: w.cuvee || '', appellation: w.appellation || '', region: w.region || '' } };
  }
  var CM = { bay: '2', sel: null, hits: null };
  function cmFiltering() { return !!CM.hits; }
  function cmMatch(id) { return !!(CM.hits && CM.hits[id]); }
  function shelfZones() { return WALL.zones || {}; }
  function b1Data() { return WALL.bay1; }
  function shelfName(id) { return (WALL.names && WALL.names[id]) || (BY[id] && BY[id].short) || 'Wine'; }
  function shelfPrice(id) { var w = BY[id]; return w && w.bottle ? '£' + w.bottle : ''; }
  function labelOf(w) { return w ? w.selection + (w.vintage ? ' ' + w.vintage : '') : ''; }
  function cmSlotClass(p) {
    var ids = p.wines.map(function (x) { return x.id; }), cls = 'cm-slot';
    if (CM.sel && ids.indexOf(CM.sel) >= 0) cls += ' is-sel';
    if (cmFiltering()) cls += ids.some(cmMatch) ? ' is-hit' : ' is-dim';
    return cls;
  }
  function cmSlotAria(p) {
    return 'Bay ' + p.bay + ', ' + p.where + ': ' + (p.wines.map(function (x) { return x.n + ' ' + shelfName(x.id); }).join(', ') || 'empty, ' + p.cap + ' spaces');
  }

  /* --- what is where: every place on the wall, and every wine's places --- */
  var SHELF_ROWS = [['T', 'Top shelf'], ['R1', 'Row 1'], ['R2', 'Row 2'], ['R3', 'Row 3'], ['R4', 'Row 4'], ['L', 'Lower shelf'], ['B', 'Bottom shelf']];
  function places() {
    if (places.cache) return places.cache;
    var out = { byId: {}, slots: [] };
    function add(slot) { out.slots.push(slot); slot.wines.forEach(function (x) { (out.byId[x.id] = out.byId[x.id] || []).push(slot); }); }
    (WALL.bay1.shelves || []).forEach(function (sh, i) {
      [0, 1].forEach(function (k) {
        var list = (sh.h || [[], []])[k] || [];
        add({ bay: '1', key: '1|' + i + '|' + k, shelf: 'S' + (i + 1), i: i, k: k, cap: Number((sh.cap || [6, 6])[k]) || 0, box: !!sh.box, note: sh.note || '',
          wines: list.filter(function (x) { return BY[x[0]]; }).map(function (x) { return { id: x[0], n: Number(x[1]) || 0 }; }),
          where: 'Shelf ' + (i + 1) + ', ' + (k ? 'right' : 'left') + ' half', level: i });
      });
    });
    ['2', '3', '4'].forEach(function (bay) {
      SHELF_ROWS.forEach(function (rd, level) {
        var sh = rd[0], row = sh.charAt(0) === 'R', lane = 1;
        ((WALL.bays[bay] || {})[sh] || []).forEach(function (slot, i) {
          var ids = slot[1] || [], total = row ? 8 : slot[0] * 4;
          if (row) {
            if (ids.length === 2) {
              ids.forEach(function (id, k) { add({ bay: bay, key: bay + '|' + sh + '|' + i + '|' + k, shelf: sh, row: true, half: k, a: k ? 5 : 1, b: k ? 8 : 4, cap: 4, level: level,
                wines: id && BY[id] ? [{ id: id, n: 4 }] : [], where: rd[1] + ', ' + (k ? 'right' : 'left') + ' half' }); });
            } else {
              var real = ids.filter(function (id) { return id && BY[id]; });
              add({ bay: bay, key: bay + '|' + sh + '|' + i, shelf: sh, row: true, a: 1, b: 8, cap: 8, level: level, wines: real.map(function (id) { return { id: id, n: 8 / real.length }; }), where: rd[1] });
            }
          } else {
            var a = lane, real2 = ids.filter(function (id) { return id && BY[id]; });
            add({ bay: bay, key: bay + '|' + sh + '|' + i, shelf: sh, a: a, b: a + slot[0] - 1, cap: total, level: level,
              wines: real2.map(function (id) { return { id: id, n: total / real2.length }; }),
              where: rd[1] + ', ' + (slot[0] > 1 ? 'lanes ' + a + '–' + (a + slot[0] - 1) : 'lane ' + a) });
            lane += slot[0];
          }
        });
      });
    });
    places.cache = out;
    return out;
  }

  /* --- bottles (from the Cellar Book) --- */
  /* --- bottles --- */
  var BOTTLE_SHAPES = [['bordeaux', 'Bordeaux'], ['burgundy', 'Burgundy'], ['flute', 'Flute'], ['champagne', 'Champagne'], ['port', 'Port'], ['amphora', 'Provence (Ott)']];
  var BOTTLE_CAPS = [['#7A2236', 'Claret'], ['#23395B', 'Navy'], ['#B4914A', 'Gold'], ['#2F5D46', 'Green'], ['#E9E2D2', 'Cream'], ['#2B2B2B', 'Black'], ['#9A4A2C', 'Copper'], ['#C9CDD2', 'Silver'], ['#5B3A6E', 'Purple']];
  // proportions of a standing bottle, as fractions of its height: w width, s0 where the shoulder starts, s1 where the neck starts,
  // nw neck width (of the width), c0 where the capsule starts, l0–l1 the label
  var BOTTLE_GEO = {
    bordeaux: { w: .30, s0: .62, s1: .71, nw: .33, c0: .86, l0: .13, l1: .47, hx: 1 },
    burgundy: { w: .33, s0: .48, s1: .75, nw: .31, c0: .87, l0: .11, l1: .42, hx: .98 },
    flute: { w: .245, s0: .48, s1: .80, nw: .38, c0: .89, l0: .11, l1: .42, hx: 1.07 },
    champagne: { w: .335, s0: .50, s1: .74, nw: .35, c0: .74, l0: .13, l1: .40, hx: .97 },
    port: { w: .31, s0: .60, s1: .68, nw: .36, c0: .87, l0: .13, l1: .45, hx: .96, bulb: true },
    amphora: { w: .37, s0: .64, s1: .80, nw: .27, c0: .88, l0: .16, l1: .50, hx: .97, taper: .72 }
  };
  function hashStr(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function bottleLookAuto(w) {
    var m = w.menu || {}, t = fold([w.style, w.selection, m.cuvee, m.appellation, m.region, m.producer].join(' '));
    var shape = 'burgundy';
    if (w.section === 'sparkling') shape = 'champagne';
    else if (/\bport\b|colheita|late bottled/.test(t)) shape = 'port';
    else if (/riesling|alsace|gruner|mosel|kamptal|austria/.test(t)) shape = 'flute';
    else if (/barolo|barbaresco|langhe|piedmont|piemonte|dolcetto|dogliani|moscato|passito/.test(t)) shape = 'burgundy';
    else if (/bordeaux|pessac|pomerol|emilion|margaux|sauternes|barsac|lynch|medoc|graves|rioja|toro|ribera|amarone|valpolicella|brunello|montalcino|tuscany|toscana|chianti|soave|etna|cervaro|umbria|saperavi|kakheti|khaketi|santandrea|fontamaggiore|montefoscoli|vin santo|zinfandel|cantenac/.test(t)) shape = 'bordeaux';
    var glass;
    if (w.section === 'red') glass = '#26321F';
    else if (w.section === 'rose') glass = '#F1C2B8';
    else if (w.section === 'sparkling') glass = /ros/.test(t) && /billecart/.test(t) ? '#EFC4B8' : '#2E3B28';
    else if (w.section === 'sweet') glass = /\bport\b|colheita|late bottled|maury/.test(t) && !/white port/.test(t) ? '#211C17' : '#D8AE55';
    else glass = shape === 'bordeaux' ? '#E6DFBF' : '#4F5A2E';
    var pal = w.section === 'sparkling' ? ['#B4914A', '#C9CDD2', '#E9E2D2', '#23395B', '#7A2236'] : BOTTLE_CAPS.map(function (c) { return c[0]; });
    return { shape: shape, glass: glass, cap: pal[hashStr(m.producer || w.selection) % pal.length] };
  }
  // the words that stand out on the label: what was read off the bottle (looks.text / sub / font), else the producer and the wine
  function labelWordsAuto(w) {
    var m = w.menu || {}, prod = String(m.producer || String(w.selection || '').split(',')[0] || '');
    var short = prod.replace(/^(domaine|château|chateau|champagne|maison|bodegas?|cantina|tenuta|castello|weingut|clos)\s+(de\s+la\s+|du\s+|des\s+|de\s+|d['’])?/i, '').trim() || prod;
    var sub = String(m.cuvee || m.appellation || w.style || '').split(',')[0].replace(/^['‘’"“”]|['‘’"“”]$/g, '').trim();
    return { text: short, sub: sub && fold(sub) !== fold(short) ? sub : '', font: 'caps' };
  }
  function bottleLook(id) {
    var w = WINE(id) || { menu: {} }, a = bottleLookAuto(w), o = (WALL.looks && WALL.looks[id]) || {};
    var lw = labelWordsAuto(w);
    var ml = Number(w.ml) || 750;
    // a look recorded from Simon's video of the wall (28 Nov) or set by hand wins over the guess, part by part
    return { shape: BOTTLE_GEO[o.shape] ? o.shape : a.shape, glass: o.glass || a.glass, cap: o.cap || a.cap, label: o.label || '', band: o.band || '', wrap: o.wrap || '',
      text: o.text !== undefined ? o.text : lw.text, sub: o.sub !== undefined ? o.sub : lw.sub, font: o.font || (o.text !== undefined ? 'caps' : lw.font), neck: o.neck || '',
      vin: w.vintage && w.vintage !== 'NV' ? String(w.vintage) : '', sparkling: w.section === 'sparkling',
      lab: o.lab && o.lab.items ? o.lab : null, capBand: o.capBand || '', capMark: o.capMark || '', medal: o.medal || '', medalRing: o.medalRing || '',
      shoulder: o.shoulder || '', shoulderText: o.shoulderText || '', shoulderInk: o.shoulderInk || '', emboss: !!o.emboss, box: o.box || null,
      auto: a, set: !!(o.shape || o.cap || o.glass || o.label || o.band || o.wrap || o.lab), seen: !!o.seen,
      size: ml >= 1400 ? 1.16 : ml <= 400 ? 0.78 : ml <= 550 ? 0.87 : 1 };
  }
  function lum(c) { var m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return 200; var n = parseInt(m[1], 16); return (n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11; }
  function lightGlass(c) { var m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return false; var n = parseInt(m[1], 16); return ((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) > 150; }
  // one bottle, bottom centre at (0,0), standing up the screen; H is the height of a 75cl bottle.
  // g.taper narrows the base, as on Domaine Ott's Provence bottle
  function bottlePath(g, H) {
    var a = g.w * H / 2, nb = a * g.nw, s0 = g.s0 * H, s1 = g.s1 * H, top = H * g.hx, t = g.taper || 1, b = a * t, r = Math.min(b * 0.35, H * 0.03);
    var c1 = s0 + (s1 - s0) * 0.55, c2 = s1 - (s1 - s0) * 0.15;
    function f(n) { return Math.round(n * 10) / 10; }
    var up = t < 1 ? 'C' + f(-b) + ',' + f(-s0 * .45) + ' ' + f(-a) + ',' + f(-s0 * .72) + ' ' + f(-a) + ',' + f(-s0) : 'L' + f(-a) + ',' + f(-s0);
    var dn = t < 1 ? 'C' + f(a) + ',' + f(-s0 * .72) + ' ' + f(b) + ',' + f(-s0 * .45) + ' ' + f(b) + ',' + f(-r) : 'L' + f(a) + ',' + f(-r);
    return 'M' + f(-b + r) + ',0Q' + f(-b) + ',0 ' + f(-b) + ',' + f(-r) + up +
      'C' + f(-a) + ',' + f(-c1) + ' ' + f(-nb) + ',' + f(-c2) + ' ' + f(-nb) + ',' + f(-s1) + 'L' + f(-nb) + ',' + f(-top) +
      'L' + f(nb) + ',' + f(-top) + 'L' + f(nb) + ',' + f(-s1) + 'C' + f(nb) + ',' + f(-c2) + ' ' + f(a) + ',' + f(-c1) + ' ' + f(a) + ',' + f(-s0) +
      dn + 'Q' + f(b) + ',0 ' + f(b - r) + ',0Z';
  }
  // half the body's width at a height above the base
  function bodyHalf(g, H, yy) {
    var a = g.w * H / 2, t = g.taper || 1;
    if (t >= 1 || yy >= g.s0 * H) return a;
    return a * (t + (1 - t) * Math.sqrt(Math.max(0, Math.min(1, yy / (g.s0 * H)))));
  }
  // the words on a label, drawn level so they read the right way whether the bottle stands or lies
  function labelTextSVG(cx, cy, bw, bh, look) {
    if (!look.text || bw < 10 || bh < 6) return '';
    var script = look.font === 'script', serif = look.font === 'serif', main = script || serif ? String(look.text) : String(look.text).toUpperCase();
    var k = script ? .54 : serif ? .6 : .74, col = look.ink || (lum(look.label || '#F5EFE2') > 130 ? '#2A241E' : '#F2EDE2');
    // a long name goes on two lines, split at the space or hyphen nearest the middle
    var lines = [main], one = Math.min(bh * (look.sub ? .34 : .44), (bw * .84) / Math.max(2.5, main.length * k));
    if (main.length > 8 && /[\s-]/.test(main)) {
      var best = -1, mid = main.length / 2;
      for (var i = 1; i < main.length - 1; i++) if (/[\s-]/.test(main[i]) && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
      if (best > 0) {
        var a1 = main.slice(0, main[best] === '-' ? best + 1 : best).trim(), a2 = main.slice(best + 1).trim();
        var two = Math.min(bh * (look.sub ? .24 : .3), (bw * .84) / Math.max(2.5, Math.max(a1.length, a2.length) * k));
        if (two > one * 1.15) { lines = [a1, a2]; one = two; }
      }
    }
    var fs = one;
    if (fs < 3.2) return '<rect x="' + (cx - bw * .3).toFixed(1) + '" y="' + (cy - bh * .06).toFixed(1) + '" width="' + (bw * .6).toFixed(1) + '" height="' + Math.max(.8, bh * .1).toFixed(1) + '" fill="' + col + '" opacity=".5"/>';
    var sub = look.sub || '', sfs = Math.min(fs * .62, (bw * .92) / Math.max(3, sub.length * .56)), hasSub = sub && sfs >= 2.6;
    var vfs = Math.min(fs * .55, bh * .14), hasVin = look.vin && vfs >= 2.6 && bh > fs * (lines.length + 1.6);
    var lh = fs * 1.05, total = lh * lines.length + (hasSub ? sfs * 1.3 : 0) + (hasVin ? vfs * 1.35 : 0);
    var y = cy - total / 2 + (hasVin ? vfs * 1.35 : 0) + fs * .8;
    var out = '<g class="cm-ltext" fill="' + col + '" text-anchor="middle">';
    if (hasVin) out += '<text class="cm-lvin" x="' + cx.toFixed(1) + '" y="' + (y - fs * .92).toFixed(1) + '" font-size="' + vfs.toFixed(1) + '">' + esc(look.vin) + '</text>';
    lines.forEach(function (ln, n) { out += '<text class="' + (script ? 'cm-script' : serif ? 'cm-serif' : 'cm-caps') + '" x="' + cx.toFixed(1) + '" y="' + (y + n * lh).toFixed(1) + '" font-size="' + fs.toFixed(1) + '">' + esc(ln) + '</text>'; });
    if (hasSub) out += '<text class="cm-lsub" x="' + cx.toFixed(1) + '" y="' + (y + (lines.length - 1) * lh + sfs * 1.35).toFixed(1) + '" font-size="' + sfs.toFixed(1) + '">' + esc(cmTextFit(sub, bw * .95, sfs)) + '</text>';
    return out + '</g>';
  }

  /* --- labels drawn as they are laid out on the bottle (looks.lab, read off Simon's video of the wall) ---
   * lab: { shape: rect | oct | deckle | vtop | arch | strip, y0, y1 (where the label sits, as fractions of the bottle's height),
   *        w (width against the usual), ink, frame, frame2, sides, flow: spread | center | top | bottom,
   *        items: top to bottom — { t: 'text' ($main, $sub, $vin stand for the label words and the vintage), f: caps | sans | serif | script,
   *        z (size, in tenths of the label's width), wt, ls (letter spacing), c (colour), al: l | r }, { e: emblem, z, c, c2 },
   *        { rule: 1, w, c }, { gap: z }, { lines: n, z } (small print), { band: colour, z, pat: key | leaves, items: [...] },
   *        { v: [texts], z } (words running up the label) }
   * Emblems are plain shapes standing for what is there (a crest, a château, a bird), not copies of anyone's artwork. */
  var LAB_K = { caps: .68, sans: .56, serif: .55, script: .47 };
  function labTok(s, look) { return String(s == null ? '' : s).replace(/\$main/g, look.text || '').replace(/\$sub/g, look.sub || '').replace(/\$vin/g, look.vin || '').replace(/\s+/g, ' ').trim(); }
  function labUnitW(txt, it) {
    var fo = it.f || 'serif', up = /[A-ZÀ-Þ]/.test(txt) && txt === txt.toUpperCase();
    var k = (LAB_K[fo] || .55) * (up && fo !== 'caps' ? 1.27 : 1) * ((it.wt || 0) >= 700 ? 1.07 : 1);
    return Math.max(1, txt.length) * (k + (it.ls || 0));
  }
  function labShape(shape, lw, lh) {
    function f(n) { return n.toFixed(1); }
    if (shape === 'oct') { var c = Math.min(lw, lh) * .08; return 'M' + f(c) + ',0H' + f(lw - c) + 'L' + f(lw) + ',' + f(c) + 'V' + f(lh - c) + 'L' + f(lw - c) + ',' + f(lh) + 'H' + f(c) + 'L0,' + f(lh - c) + 'V' + f(c) + 'Z'; }
    if (shape === 'vtop') return 'M0,0L' + f(lw / 2) + ',' + f(lh * .13) + 'L' + f(lw) + ',0V' + f(lh) + 'H0Z';
    if (shape === 'arch') return 'M0,' + f(lh * .09) + 'Q' + f(lw / 2) + ',' + f(-lh * .07) + ' ' + f(lw) + ',' + f(lh * .09) + 'V' + f(lh) + 'H0Z';
    if (shape === 'deckle') {
      var n = Math.max(6, Math.round(lw / 3.4)), st = lw / n, amp = Math.max(.35, lh * .012), e = lh * .015, d = 'M0,' + f(e);
      for (var i = 0; i < n; i++) d += 'Q' + f(st * (i + .5)) + ',' + f(e + (i % 2 ? amp * 1.6 : -amp)) + ' ' + f(st * (i + 1)) + ',' + f(e);
      d += 'V' + f(lh - e);
      for (var j = n; j > 0; j--) d += 'Q' + f(st * (j - .5)) + ',' + f(lh - e + (j % 2 ? amp : -amp * 1.6)) + ' ' + f(st * (j - 1)) + ',' + f(lh - e);
      return d + 'Z';
    }
    var r = Math.min(lw, lh) * .03;
    return 'M' + f(r) + ',0H' + f(lw - r) + 'Q' + f(lw) + ',0 ' + f(lw) + ',' + f(r) + 'V' + f(lh - r) + 'Q' + f(lw) + ',' + f(lh) + ' ' + f(lw - r) + ',' + f(lh) + 'H' + f(r) + 'Q0,' + f(lh) + ' 0,' + f(lh - r) + 'V' + f(r) + 'Q0,0 ' + f(r) + ',0Z';
  }
  function emblemSVG(k, x, y, h, c, c2) {
    function f(n) { return n.toFixed(1); }
    var r = h / 2, sw = Math.max(.35, h * .05), st = ' fill="none" stroke="' + c + '" stroke-width="' + f(sw) + '" stroke-linecap="round" stroke-linejoin="round"', fl = ' fill="' + c + '"', s = '', i;
    if (k === 'crest' || k === 'shield3') {
      var w = h * .6, t = y - r * .42, b = y + r;
      var sh = 'M' + f(x - w / 2) + ',' + f(t) + 'H' + f(x + w / 2) + 'V' + f(t + h * .3) + 'Q' + f(x + w / 2) + ',' + f(b - h * .1) + ' ' + f(x) + ',' + f(b) + 'Q' + f(x - w / 2) + ',' + f(b - h * .1) + ' ' + f(x - w / 2) + ',' + f(t + h * .3) + 'Z';
      s += '<path d="' + sh + '"' + (k === 'crest' ? fl : st) + '/>';
      if (k === 'shield3') [[-.13, .02], [.13, .02], [0, .25]].forEach(function (p) { s += '<circle cx="' + f(x + p[0] * h) + '" cy="' + f(y + p[1] * h) + '" r="' + f(h * .075) + '"' + fl + '/>'; });
      else s += '<path d="M' + f(x) + ',' + f(t + h * .08) + 'V' + f(b - h * .14) + 'M' + f(x - w * .3) + ',' + f(t + h * .28) + 'H' + f(x + w * .3) + '" stroke="' + (c2 || '#FFFFFF') + '" stroke-opacity=".45" stroke-width="' + f(sw * .9) + '" fill="none"/>';
      var cw = w * .72, cb = t - h * .04, ct = y - r;
      return s + '<path d="M' + f(x - cw / 2) + ',' + f(cb) + 'V' + f(ct + h * .07) + 'L' + f(x - cw / 4) + ',' + f(cb - h * .08) + 'L' + f(x) + ',' + f(ct) + 'L' + f(x + cw / 4) + ',' + f(cb - h * .08) + 'L' + f(x + cw / 2) + ',' + f(ct + h * .07) + 'V' + f(cb) + 'Z"' + fl + '/>';
    }
    if (k === 'crown') return '<path d="M' + f(x - h * .55) + ',' + f(y + r * .6) + 'V' + f(y - r * .5) + 'L' + f(x - h * .27) + ',' + f(y) + 'L' + f(x) + ',' + f(y - r) + 'L' + f(x + h * .27) + ',' + f(y) + 'L' + f(x + h * .55) + ',' + f(y - r * .5) + 'V' + f(y + r * .6) + 'Z"' + fl + '/><rect x="' + f(x - h * .58) + '" y="' + f(y + r * .66) + '" width="' + f(h * 1.16) + '" height="' + f(h * .16) + '"' + fl + '/>';
    if (k === 'tower') {
      var tw = h * .36, ty = y - r * .55;
      s += '<rect x="' + f(x - tw / 2) + '" y="' + f(ty) + '" width="' + f(tw) + '" height="' + f(y + r - ty) + '"' + fl + '/>';
      for (i = 0; i < 3; i++) s += '<rect x="' + f(x - tw * .62 + i * tw * .48) + '" y="' + f(y - r) + '" width="' + f(tw * .28) + '" height="' + f(h * .3) + '"' + fl + '/>';
      return s + '<rect x="' + f(x - tw * .62) + '" y="' + f(ty - h * .04) + '" width="' + f(tw * 1.24) + '" height="' + f(h * .08) + '"' + fl + '/><path d="M' + f(x - tw * .2) + ',' + f(y + r) + 'V' + f(y + r * .45) + 'Q' + f(x) + ',' + f(y + r * .2) + ' ' + f(x + tw * .2) + ',' + f(y + r * .45) + 'V' + f(y + r) + 'Z" fill="#FFFFFF" fill-opacity=".55"/>';
    }
    if (k === 'ladder') {
      s += '<path d="M' + f(x - h * .16) + ',' + f(y - r) + 'V' + f(y + r) + 'M' + f(x + h * .16) + ',' + f(y - r) + 'V' + f(y + r);
      for (i = 0; i < 5; i++) s += 'M' + f(x - h * .16) + ',' + f(y - r + h * (.12 + i * .19)) + 'H' + f(x + h * .16);
      return s + '"' + st + '/>';
    }
    if (k === 'chateau') {
      var bw2 = h * .78, by = y - r * .15;
      s += '<path d="M' + f(x - h * 1.25) + ',' + f(y + r) + 'H' + f(x + h * 1.25) + 'M' + f(x - bw2) + ',' + f(y + r) + 'V' + f(by) + 'H' + f(x + bw2) + 'V' + f(y + r) +
        'M' + f(x - bw2 * 1.05) + ',' + f(by) + 'L' + f(x) + ',' + f(by - h * .3) + 'L' + f(x + bw2 * 1.05) + ',' + f(by) +
        'M' + f(x - bw2 - h * .24) + ',' + f(y + r) + 'V' + f(y - r * .45) + 'H' + f(x - bw2) + 'M' + f(x - bw2 - h * .26) + ',' + f(y - r * .45) + 'L' + f(x - bw2 - h * .12) + ',' + f(y - r) + 'L' + f(x - bw2 + h * .02) + ',' + f(y - r * .45) +
        'M' + f(x + bw2 + h * .24) + ',' + f(y + r) + 'V' + f(y - r * .45) + 'H' + f(x + bw2) + 'M' + f(x + bw2 + h * .26) + ',' + f(y - r * .45) + 'L' + f(x + bw2 + h * .12) + ',' + f(y - r) + 'L' + f(x + bw2 - h * .02) + ',' + f(y - r * .45) + '"' + st + '/>';
      for (i = 0; i < 5; i++) s += '<rect x="' + f(x - bw2 * .8 + i * bw2 * .36) + '" y="' + f(by + h * .14) + '" width="' + f(h * .08) + '" height="' + f(h * .14) + '"' + fl + ' opacity=".7"/>';
      return s;
    }
    if (k === 'house') {
      return '<path d="M' + f(x - h * .9) + ',' + f(y + r * .9) + 'Q' + f(x) + ',' + f(y + r * .55) + ' ' + f(x + h * .95) + ',' + f(y + r * .85) +
        'M' + f(x - h * .45) + ',' + f(y + r * .72) + 'V' + f(y) + 'L' + f(x - h * .05) + ',' + f(y - r * .55) + 'L' + f(x + h * .4) + ',' + f(y) + 'V' + f(y + r * .66) +
        'M' + f(x - h * .55) + ',' + f(y + h * .04) + 'L' + f(x - h * .05) + ',' + f(y - r * .7) + 'L' + f(x + h * .5) + ',' + f(y + h * .04) + 'M' + f(x + h * .7) + ',' + f(y + r * .8) + 'V' + f(y - r * .2) + '"' + st + '/>' +
        '<circle cx="' + f(x + h * .7) + '" cy="' + f(y - r * .45) + '" r="' + f(h * .2) + '"' + st + '/>';
    }
    if (k === 'tree') {
      s += '<path d="M' + f(x) + ',' + f(y + r) + 'V' + f(y - r * .1) + 'M' + f(x) + ',' + f(y + r * .2) + 'L' + f(x - h * .18) + ',' + f(y - r * .1) + 'M' + f(x) + ',' + f(y + r * .05) + 'L' + f(x + h * .2) + ',' + f(y - r * .25) + '"' + st + '/>';
      [[0, -.55, .32], [-.3, -.35, .24], [.32, -.38, .26], [-.12, -.78, .22], [.18, -.74, .22]].forEach(function (p) { s += '<circle cx="' + f(x + p[0] * h) + '" cy="' + f(y + p[1] * r * 2 * .6) + '" r="' + f(p[2] * h) + '"' + fl + ' opacity=".42"/>'; });
      return s;
    }
    if (k === 'bird') {
      return '<path d="M' + f(x - h * .75) + ',' + f(y - h * .02) + 'Q' + f(x - h * .35) + ',' + f(y - h * .5) + ' ' + f(x - h * .02) + ',' + f(y - h * .06) + 'Q' + f(x + h * .3) + ',' + f(y - h * .56) + ' ' + f(x + h * .8) + ',' + f(y - h * .3) +
        'Q' + f(x + h * .36) + ',' + f(y + h * .02) + ' ' + f(x + h * .08) + ',' + f(y + h * .12) + 'L' + f(x - h * .02) + ',' + f(y + h * .42) + 'L' + f(x - h * .14) + ',' + f(y + h * .12) + 'Q' + f(x - h * .42) + ',' + f(y + h * .06) + ' ' + f(x - h * .75) + ',' + f(y - h * .02) + 'Z"' + fl + '/>';
    }
    if (k === 'figure') {
      return '<path d="M' + f(x - h * .1) + ',' + f(y - r) + 'C' + f(x + h * .5) + ',' + f(y - r * .9) + ' ' + f(x + h * .25) + ',' + f(y - r * .2) + ' ' + f(x + h * .55) + ',' + f(y + r * .05) +
        'C' + f(x + h * .75) + ',' + f(y + r * .3) + ' ' + f(x + h * .2) + ',' + f(y + r * .45) + ' ' + f(x + h * .05) + ',' + f(y + r) + 'C' + f(x - h * .15) + ',' + f(y + r * .5) + ' ' + f(x - h * .6) + ',' + f(y + r * .55) + ' ' + f(x - h * .45) + ',' + f(y + r * .05) +
        'C' + f(x - h * .3) + ',' + f(y - r * .35) + ' ' + f(x - h * .55) + ',' + f(y - r * .75) + ' ' + f(x - h * .1) + ',' + f(y - r) + 'Z"' + fl + ' opacity=".85"/>';
    }
    if (k === 'plant') {
      for (i = 0; i < 6; i++) { var dx = (i - 2.5) * h * .2; s += '<path d="M' + f(x) + ',' + f(y + r * .55) + 'C' + f(x + dx * .2) + ',' + f(y) + ' ' + f(x + dx * 1.2) + ',' + f(y - r * .3) + ' ' + f(x + dx * 1.5 + (i % 2 ? h * .1 : -h * .1)) + ',' + f(y - r * (.8 + (i % 3) * .07)) + '"' + st + '/>'; }
      return s + '<circle cx="' + f(x) + '" cy="' + f(y + r * .72) + '" r="' + f(h * .14) + '" fill="' + (c2 || c) + '"/>';
    }
    if (k === 'grapes') {
      [[0, -.3], [-.12, -.3], [.12, -.3], [-.06, -.1], [.06, -.1], [-.18, -.1], [.18, -.1], [0, .1], [-.12, .1], [.12, .1], [-.06, .3], [.06, .3], [0, .48]].forEach(function (p) { s += '<circle cx="' + f(x + p[0] * h) + '" cy="' + f(y + p[1] * h) + '" r="' + f(h * .075) + '"' + fl + '/>'; });
      return s + '<path d="M' + f(x) + ',' + f(y - r * .8) + 'Q' + f(x + h * .1) + ',' + f(y - r) + ' ' + f(x + h * .3) + ',' + f(y - r * .95) + 'Q' + f(x + h * .45) + ',' + f(y - r * .7) + ' ' + f(x + h * .25) + ',' + f(y - r * .6) + 'Z"' + fl + '/>';
    }
    if (k === 'scene') {
      var sw2 = h * .85;
      s += '<rect x="' + f(x - sw2) + '" y="' + f(y - r) + '" width="' + f(sw2 * 2) + '" height="' + f(h) + '"' + st + '/>';
      s += '<path d="M' + f(x - sw2) + ',' + f(y + r * .25) + 'Q' + f(x - sw2 * .4) + ',' + f(y - r * .3) + ' ' + f(x) + ',' + f(y + r * .15) + 'Q' + f(x + sw2 * .5) + ',' + f(y - r * .45) + ' ' + f(x + sw2) + ',' + f(y + r * .05) +
        'M' + f(x - sw2) + ',' + f(y + r * .6) + 'Q' + f(x) + ',' + f(y + r * .3) + ' ' + f(x + sw2) + ',' + f(y + r * .55) + 'M' + f(x + sw2 * .15) + ',' + f(y - r * .05) + 'V' + f(y - r * .4) + 'H' + f(x + sw2 * .4) + 'V' + f(y - r * .2) + '"' + st + '/>';
      for (i = 0; i < 4; i++) s += '<path d="M' + f(x - sw2 * .85) + ',' + f(y - r * (.8 - i * .14)) + 'H' + f(x - sw2 * (.2 - i * .05)) + '"' + st + ' opacity=".5"/>';
      return s;
    }
    if (k === 'medal') return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r * .9) + '"' + st + '/><circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r * .5) + '"' + fl + ' opacity=".7"/>';
    if (k === 'ornate') {
      for (i = 0; i < 12; i++) { var an = i * Math.PI / 6; s += '<ellipse cx="' + f(x + Math.cos(an) * r * .62) + '" cy="' + f(y + Math.sin(an) * r * .62) + '" rx="' + f(r * .28) + '" ry="' + f(r * .12) + '" transform="rotate(' + (i * 30) + ' ' + f(x + Math.cos(an) * r * .62) + ' ' + f(y + Math.sin(an) * r * .62) + ')"' + fl + '/>'; }
      return s + '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r * .34) + '"' + st + '/>';
    }
    if (k === 'swirl') return '<path d="M' + f(x - h * 1.3) + ',' + f(y) + 'Q' + f(x - h * .65) + ',' + f(y - r) + ' ' + f(x) + ',' + f(y) + 'Q' + f(x + h * .65) + ',' + f(y + r) + ' ' + f(x + h * 1.3) + ',' + f(y) + '"' + st + '/>';
    if (k === 'dots3') { for (i = -1; i <= 1; i++) s += '<circle cx="' + f(x + i * h * 1.2) + '" cy="' + f(y) + '" r="' + f(r * .8) + '"' + st + '/>'; return s; }
    if (k === 'sig') return '<path d="M' + f(x - h * 1.1) + ',' + f(y + r * .3) + 'C' + f(x - h * .8) + ',' + f(y - r) + ' ' + f(x - h * .5) + ',' + f(y + r) + ' ' + f(x - h * .2) + ',' + f(y - r * .2) + 'S' + f(x + h * .3) + ',' + f(y - r * .6) + ' ' + f(x + h * .5) + ',' + f(y + r * .2) + 'S' + f(x + h * .9) + ',' + f(y - r * .4) + ' ' + f(x + h * 1.1) + ',' + f(y) + '"' + st + '/>';
    if (k === 'cross') return '<path d="M' + f(x - r * .22) + ',' + f(y - r) + 'H' + f(x + r * .22) + 'L' + f(x + r * .12) + ',' + f(y - r * .12) + 'L' + f(x + r) + ',' + f(y - r * .22) + 'V' + f(y + r * .22) + 'L' + f(x + r * .12) + ',' + f(y + r * .12) + 'L' + f(x + r * .22) + ',' + f(y + r) + 'H' + f(x - r * .22) + 'L' + f(x - r * .12) + ',' + f(y + r * .12) + 'L' + f(x - r) + ',' + f(y + r * .22) + 'V' + f(y - r * .22) + 'L' + f(x - r * .12) + ',' + f(y - r * .12) + 'Z"' + fl + '/>';
    return '';
  }
  function bandPattern(pat, x0, y0, w, h, c) {
    function f(n) { return n.toFixed(1); }
    var s = '', i;
    if (pat === 'key') {
      var u = h * .5, yb = y0 + h * .78, yt = y0 + h * .22, d = '';
      for (var x = x0 + u * .3; x < x0 + w - u * 1.2; x += u * 1.5) d += 'M' + f(x) + ',' + f(yb) + 'V' + f(yt) + 'H' + f(x + u) + 'V' + f(yb - u * .4) + 'H' + f(x + u * .45) + 'V' + f(yt + u * .45);
      return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + f(Math.max(.3, h * .08)) + '" opacity=".9"/>';
    }
    if (pat === 'leaves') {
      var n = Math.max(5, Math.round(w / (h * .55)));
      for (i = 0; i < n; i++) {
        var lx = x0 + w * (i + .5) / n, ly = y0 + h * (.35 + (i % 3) * .15), col = ['#5E8F3E', '#9CC26A', '#3F6E31', '#C6DC9A'][i % 4];
        s += '<ellipse cx="' + f(lx) + '" cy="' + f(ly) + '" rx="' + f(h * .3) + '" ry="' + f(h * .17) + '" transform="rotate(' + ((i * 47) % 180 - 90) + ' ' + f(lx) + ' ' + f(ly) + ')" fill="' + col + '" opacity=".8"/>';
      }
      return s;
    }
    return '';
  }
  // mode: 'full' (every word and mark), 'small' (the main word made big, the fine print as grey lines), 'bands' (colour bands only, for a bottle lying down)
  function labelArt(look, lw, lh, mode) {
    function f(n) { return n.toFixed(1); }
    var L = look.lab || {}, u = lw / 10, bg = look.label || '#F5EFE2', full = mode === 'full';
    var ink = L.ink || (lum(bg) > 130 ? '#2A241E' : '#F2EDE2');
    var items = (L.items || []).filter(function (it) { return it.t === undefined || labTok(it.t, look); });
    var maxW = lw * .86, out = '', bands = [];
    function zOf(it) {
      if (it.t !== undefined) {
        var z = it.z || 1;
        if (!full && /\$main/.test(it.t)) { var zf = (maxW / labUnitW(labTok(it.t, look), it)) / u; z = Math.max(z, Math.min(zf, z * 2.4)); }
        return z * 1.3;
      }
      if (it.rule) return .5;
      return it.z || 1;
    }
    var hs = items.map(function (it) { return zOf(it) * u; }), sum = hs.reduce(function (t, v) { return t + v; }, 0);
    var top0 = lh * (L.shape === 'strip' ? .05 : .07) + (L.shape === 'vtop' ? lh * .13 : L.shape === 'arch' ? lh * .04 : 0), bot0 = lh * (L.shape === 'strip' ? .05 : .07);
    var avail = Math.max(1, lh - top0 - bot0), sc = sum > avail ? avail / sum : 1, free = Math.max(0, avail - sum * sc), flow = L.flow || 'spread';
    var gapE = flow === 'spread' ? free / (items.length + 1) : 0, y = top0 + (flow === 'spread' ? gapE : flow === 'center' ? free / 2 : flow === 'bottom' ? free : 0);
    if (mode !== 'bands') {
      var fw = Math.max(.35, lw * .008);
      if (L.frame) out += '<rect x="' + f(lw * .045) + '" y="' + f(lh * .03) + '" width="' + f(lw * .91) + '" height="' + f(lh * .94) + '" fill="none" stroke="' + L.frame + '" stroke-width="' + f(fw) + '"/>';
      if (L.frame2) out += '<rect x="' + f(lw * .07) + '" y="' + f(lh * .045) + '" width="' + f(lw * .86) + '" height="' + f(lh * .91) + '" fill="none" stroke="' + L.frame2 + '" stroke-width="' + f(fw * .7) + '"/>';
    }
    if (L.sides) out += '<rect x="0" y="0" width="' + f(lw * .05) + '" height="' + f(lh) + '" fill="' + L.sides + '"/><rect x="' + f(lw * .95) + '" y="0" width="' + f(lw * .05) + '" height="' + f(lh) + '" fill="' + L.sides + '"/>';
    function xAt(al, half) { return al === 'l' ? lw * .08 + (half || 0) : al === 'r' ? lw * .92 - (half || 0) : lw / 2; }
    function anchor(al) { return al === 'l' ? 'start' : al === 'r' ? 'end' : 'middle'; }
    function bar(x, cy, wdt, th, col, al) {
      var x0 = al === 'l' ? x : al === 'r' ? x - wdt : x - wdt / 2;
      return '<rect x="' + f(x0) + '" y="' + f(cy - th / 2) + '" width="' + f(wdt) + '" height="' + f(th) + '" fill="' + col + '" opacity=".42"/>';
    }
    function textAt(it, cy, hIt, colDef, wMax) {
      var txt = labTok(it.t, look), fo = it.f || 'serif';
      if (!txt) return '';
      if (fo === 'caps') txt = txt.toUpperCase();
      var fs = Math.min(hIt / 1.3, wMax / labUnitW(txt, it)), col = it.c || colDef, x = xAt(it.al);
      if (fs < .7) return '';
      if (fs < 2.4) return bar(x, cy, Math.min(wMax, labUnitW(txt, it) * fs), Math.max(.5, fs * .45), col, it.al);
      return '<text class="cm-lf cm-lf-' + fo + '" x="' + f(x) + '" y="' + f(cy + fs * .35) + '" font-size="' + f(fs) + '"' + (it.wt ? ' font-weight="' + it.wt + '"' : '') +
        (it.ls ? ' letter-spacing="' + f(it.ls * fs) + '"' : '') + ' text-anchor="' + anchor(it.al) + '" fill="' + col + '">' + esc(txt) + '</text>';
    }
    function stack(list, y0, hTot, col, wMax) {
      var hh = list.map(function (it) { return (it.t !== undefined ? (it.z || 1) * 1.3 : it.rule ? .5 : (it.z || 1)) * u; }), tot = hh.reduce(function (t, v) { return t + v; }, 0);
      var k = tot > hTot * .88 ? hTot * .88 / tot : 1, yy = y0 + (hTot - tot * k) / 2, s = '';
      list.forEach(function (it, i) { var hi = hh[i] * k; s += draw(it, yy, hi, col, wMax); yy += hi; });
      return s;
    }
    function draw(it, yy, hIt, col, wMax) {
      var cy = yy + hIt / 2, i;
      if (it.band) {
        bands.push([yy, hIt]);
        var s = '<rect x="0" y="' + f(yy) + '" width="' + f(lw) + '" height="' + f(hIt) + '" fill="' + it.band + '"/>';
        if (it.pat) s += bandPattern(it.pat, 0, yy, lw, hIt, it.c || (lum(it.band) > 130 ? '#2A241E' : '#F2EDE2'));
        if (mode !== 'bands' && it.items) s += stack(it.items, yy, hIt, it.c || (lum(it.band) > 130 ? '#2A241E' : '#F2EDE2'), wMax);
        return s;
      }
      if (mode === 'bands') return '';
      if (it.t !== undefined) return textAt(it, cy, hIt, col, wMax);
      if (it.e) return hIt >= 2.5 ? emblemSVG(it.e, xAt(it.al, hIt * .45), cy, hIt, it.c || col, it.c2) : '';
      if (it.rule) { var rw = (it.w || .7) * lw, rx = it.al === 'l' ? lw * .08 : it.al === 'r' ? lw * .92 - rw : (lw - rw) / 2; return '<rect x="' + f(rx) + '" y="' + f(cy - Math.max(.25, lw * .005)) + '" width="' + f(rw) + '" height="' + f(Math.max(.5, lw * .01)) + '" fill="' + (it.c || col) + '" opacity=".8"/>'; }
      if (it.lines) {
        var n = it.lines, out2 = '', th = Math.max(.45, hIt / n * .3), ws = [.82, .64, .74, .52, .68, .58];
        for (i = 0; i < n; i++) out2 += bar(xAt(it.al), yy + hIt * (i + .5) / n, wMax * ws[i % ws.length] * (it.w || 1), th, it.c || col, it.al);
        return out2;
      }
      if (it.v) {
        var cols = it.v.map(function (t) { var txt = labTok(t.t, look); return { t: t, txt: txt, fs: Math.min((t.z || 1) * u * sc, hIt * .94 / labUnitW(txt, t)) }; }).filter(function (c) { return c.txt; });
        var totW = cols.reduce(function (a, c) { return a + c.fs * 1.25; }, 0), x0 = (lw - totW) / 2, s2 = '';
        cols.forEach(function (c) {
          var cx = x0 + c.fs * .62, colr = c.t.c || col; x0 += c.fs * 1.25;
          if (c.fs < 2.4) { s2 += '<rect x="' + f(cx - Math.max(.5, c.fs * .45) / 2) + '" y="' + f(cy - labUnitW(c.txt, c.t) * c.fs / 2) + '" width="' + f(Math.max(.5, c.fs * .45)) + '" height="' + f(labUnitW(c.txt, c.t) * c.fs) + '" fill="' + colr + '" opacity=".42"/>'; return; }
          var tx = c.t.f === 'caps' ? c.txt.toUpperCase() : c.txt;
          s2 += '<text class="cm-lf cm-lf-' + (c.t.f || 'serif') + '" x="' + f(cx) + '" y="' + f(cy + c.fs * .35) + '" font-size="' + f(c.fs) + '"' + (c.t.ls ? ' letter-spacing="' + f(c.t.ls * c.fs) + '"' : '') + ' text-anchor="middle" fill="' + colr + '" transform="rotate(-90 ' + f(cx) + ' ' + f(cy) + ')">' + esc(tx) + '</text>';
        });
        return s2;
      }
      return '';
    }
    items.forEach(function (it, i) { var hIt = hs[i] * sc; out += draw(it, y, hIt, ink, maxW); y += hIt + gapE; });
    return { svg: out, bands: bands };
  }
  // the largest stretch of a label free of bands, for words drawn over it (label-local, from its top)
  function labFree(bands, lh) {
    var cuts = bands.map(function (b) { return [Math.max(0, b[0]), Math.min(lh, b[0] + b[1])]; }).sort(function (p, q) { return p[0] - q[0]; }), best = [0, 0], at = 0;
    cuts.forEach(function (c) { if (c[0] - at > best[1] - best[0]) best = [at, c[0]]; at = Math.max(at, c[1]); });
    if (lh - at > best[1] - best[0]) best = [at, lh];
    return best;
  }

  // opts: lying (on its side, neck to the right, origin at the base), ghost (an empty space), back (the row behind), wid (the wine, so a tap opens it)
  function bottleSVG(x, y, H, look, opts) {
    opts = opts || {};
    var g = BOTTLE_GEO[look.shape] || BOTTLE_GEO.burgundy, h = H * (look.size || 1);
    var tr = 'translate(' + Math.round(x * 10) / 10 + ',' + Math.round(y * 10) / 10 + ')' + (opts.lying ? ' rotate(90)' : '');
    var d = bottlePath(g, h), a = g.w * h / 2, b = a * (g.taper || 1), nb = a * g.nw, top = h * g.hx;
    if (opts.ghost) return '<path class="cm-ghost" transform="' + tr + '" d="' + d + '"/>';
    function f(n) { return n.toFixed(1); }
    var light = lightGlass(look.glass), champ = look.shape === 'champagne', lab = look.lab || null, detail = h >= 170;
    var s = '<g transform="' + tr + '"' + (opts.back ? ' class="cm-back"' : '') + '>';
    s += '<path class="cm-glass" d="' + d + '" fill="' + look.glass + '"/>';
    // the wine showing through clear glass, and the shading that gives the bottle its roundness
    if (light) s += '<path d="M' + f(-b * .82) + ',' + f(-h * .02) + 'L' + f(-a * .82) + ',' + f(-g.s0 * h * .98) + 'H' + f(a * .82) + 'L' + f(b * .82) + ',' + f(-h * .02) + 'Z" fill="' + look.glass + '" opacity=".55" style="mix-blend-mode:multiply"/>';
    s += '<path d="M' + f(b * .45) + ',' + f(-h * .02) + 'L' + f(a * .45) + ',' + f(-g.s0 * h) + 'L' + f(a) + ',' + f(-g.s0 * h) + 'L' + f(b) + ',' + f(-h * .02) + 'Z" fill="#000" opacity="' + (light ? '.07' : '.22') + '"/>';
    s += '<rect x="' + f(-b * .9) + '" y="' + f(-h * .035) + '" width="' + f(b * 1.8) + '" height="' + f(h * .03) + '" rx="' + f(h * .012) + '" fill="#000" opacity=".25"/>';
    if (g.bulb) s += '<ellipse cx="0" cy="' + f(-h * .79) + '" rx="' + f(nb * 1.28) + '" ry="' + f(h * .035) + '" fill="' + look.glass + '"/>';
    // a crest or a name in the glass itself (Châteauneuf-du-Pape bottles, Niepoort's)
    if (look.emboss && h >= 60) s += '<g opacity=".16">' + emblemSVG('crest', 0, -(g.s0 + (g.s1 - g.s0) * .3) * h, (g.s1 - g.s0) * h * .45, '#FFFFFF') + '</g>';
    // capsule or foil: Champagne foil runs down the neck to the shoulder, with the cage at the top; none shows the cork
    var c0 = g.c0 * h, cw = nb * (champ ? 1.18 : 1.08);
    if (look.cap === 'none') {
      s += '<rect x="' + f(-nb * .78) + '" y="' + f(-top + h * .004) + '" width="' + f(nb * 1.56) + '" height="' + f(h * .028) + '" fill="#C9A77A"/>' +
        '<rect x="' + f(-nb * 1.02) + '" y="' + f(-top) + '" width="' + f(nb * 2.04) + '" height="' + f(h * .012) + '" rx="' + f(h * .005) + '" fill="' + look.glass + '" stroke="var(--cm-rim)" stroke-width=".5"/>';
    } else {
      s += '<path d="M' + f(-cw) + ',' + f(-c0) + 'L' + f(-cw * .96) + ',' + f(-top + cw * .3) + 'Q' + f(-cw * .9) + ',' + f(-top) + ' 0,' + f(-top) + 'Q' + f(cw * .9) + ',' + f(-top) + ' ' + f(cw * .96) + ',' + f(-top + cw * .3) + 'L' + f(cw) + ',' + f(-c0) + 'Z" fill="' + look.cap + '"/>';
      s += '<rect x="' + f(-cw) + '" y="' + f(-c0 - h * .012) + '" width="' + f(cw * 2) + '" height="' + f(h * .012) + '" fill="#000" opacity=".22"/>';
      if (look.capBand) s += '<rect x="' + f(-cw) + '" y="' + f(-(c0 + (top - c0) * .62)) + '" width="' + f(cw * 2) + '" height="' + f((top - c0) * .36) + '" fill="' + look.capBand + '"/>';
      if (look.capMark && h >= 60) s += emblemSVG('cross', 0, -(c0 + (top - c0) * .44), (top - c0) * .26, look.capMark);
      s += '<rect x="' + f(-cw * .7) + '" y="' + f(-top + h * .006) + '" width="' + f(cw * .3) + '" height="' + f((top - c0) * .8) + '" fill="#FFFFFF" opacity=".16"/>';
    }
    if (champ) s += '<rect x="' + f(-cw * 1.04) + '" y="' + f(-top + h * .03) + '" width="' + f(cw * 2.08) + '" height="' + f(h * .022) + '" fill="#000" opacity=".28"/>' +
      '<rect x="' + f(-cw * .35) + '" y="' + f(-top + h * .006) + '" width="' + f(cw * .7) + '" height="' + f(h * .02) + '" fill="#fff" opacity=".35"/>';
    // a neck label or collar (Champagne usually has one), a round medallion, a label on the shoulder
    var neck = look.neck || (champ && !look.medal ? (look.label || '#F5EFE2') : '');
    if (neck) { var ny = champ ? (g.s1 * h + (c0 - g.s1 * h) * .2) : (g.s1 * h + h * .03), nh = h * (champ ? .05 : .035); s += '<rect x="' + f(-nb * 1.06) + '" y="' + f(-ny - nh) + '" width="' + f(nb * 2.12) + '" height="' + f(nh) + '" rx="1" fill="' + neck + '" stroke="rgba(0,0,0,.15)" stroke-width=".4"/>'; }
    if (look.medal) { var my = champ ? c0 - h * .01 : g.s1 * h + h * .02, mr = nb * 1.3; s += '<circle cx="0" cy="' + f(-my) + '" r="' + f(mr) + '" fill="' + look.medal + '" stroke="' + (look.medalRing || 'rgba(0,0,0,.25)') + '" stroke-width="' + f(Math.max(.5, mr * .14)) + '"/><circle cx="0" cy="' + f(-my) + '" r="' + f(mr * .45) + '" fill="' + (look.medalRing || 'rgba(0,0,0,.2)') + '" opacity=".55"/>'; }
    if (look.shoulder && h >= 50) {
      var sy0 = g.s0 * h + (g.s1 - g.s0) * h * .2, sy1 = sy0 + h * .06, w0 = a - (a - nb) * .25, w1 = a - (a - nb) * .5;
      s += '<path d="M' + f(-w0) + ',' + f(-sy0) + 'Q0,' + f(-sy0 + h * .02) + ' ' + f(w0) + ',' + f(-sy0) + 'L' + f(w1) + ',' + f(-sy1) + 'Q0,' + f(-sy1 + h * .02) + ' ' + f(-w1) + ',' + f(-sy1) + 'Z" fill="' + look.shoulder + '"/>';
      if (look.shoulderText && h >= 150) { var stx = labTok(look.shoulderText, look), sfz = Math.min(h * .022, w1 * 1.7 / labUnitW(stx, { f: 'serif' })); s += '<text class="cm-lf cm-lf-serif" x="0" y="' + f(-(sy0 + sy1) / 2 + h * .012 + sfz * .3) + '" font-size="' + f(sfz) + '" text-anchor="middle" fill="' + (look.shoulderInk || '#F2EDE2') + '">' + esc(stx) + '</text>'; }
    }
    // the light running down the glass, under the label so the words stay clean
    s += '<rect class="cm-shine" x="' + f(-a * .66) + '" y="' + f(-g.s0 * h * .97) + '" width="' + f(a * .14) + '" height="' + f(g.s0 * h * .9) + '" rx="' + f(a * .07) + '"' + (light ? ' opacity=".5"' : '') + '/>';
    // the label: its shape and colour, then what is printed on it
    var ly0 = (lab && lab.y0 !== undefined ? lab.y0 : g.l0) * h, ly1 = (lab && lab.y1 !== undefined ? lab.y1 : g.l1) * h, lh = ly1 - ly0;
    var lw = 1.72 * bodyHalf(g, h, (ly0 + ly1) / 2) * ((lab && lab.w) || 1), labCol = look.label || '', art = null;
    s += '<path class="cm-label" transform="translate(' + f(-lw / 2) + ',' + f(-ly1) + ')" d="' + labShape(lab && lab.shape, lw, lh) + '"' + (labCol ? ' style="fill:' + labCol + '"' : '') + '/>';
    if (lab) {
      art = labelArt(look, lw, lh, !opts.lying && detail ? 'full' : 'bands');
      s += '<g transform="translate(' + f(-lw / 2) + ',' + f(-ly1) + ')">' + art.svg + '</g>';
    } else {
      if (look.band) s += '<rect x="' + f(-lw / 2) + '" y="' + f(-ly1 + lh * .76) + '" width="' + f(lw) + '" height="' + f(lh * .16) + '" fill="' + look.band + '"/>';
      s += '<rect x="' + f(-lw / 2 + lw * .05) + '" y="' + f(-ly1 + lh * .05) + '" width="' + f(lw * .9) + '" height="' + f(lh * .9) + '" fill="none" stroke="' + (lum(labCol || '#F5EFE2') > 130 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.22)') + '" stroke-width=".5"/>';
    }
    s += '<path d="M' + f(-nb * .6) + ',' + f(-g.s1 * h) + 'Q' + f(-a * .7) + ',' + f(-(g.s0 + (g.s1 - g.s0) * .35) * h) + ' ' + f(-a * .7) + ',' + f(-g.s0 * h * .99) + '" stroke="#fff" stroke-opacity=".22" stroke-width="' + f(a * .1) + '" fill="none"/>';
    var lk = lab ? Object.assign({}, look, { ink: lab.ink || '' }) : look, words = !look.wrap || lightGlass(look.wrap);
    // a narrow label on a bottle lying down: the words run along it
    var fr = labFree(art ? art.bands : look.band ? [[lh * .76, lh * .16]] : [], lh), tl = fr[1] - fr[0];
    var along = opts.lying && words && tl < lw * .6;
    if (along) s += labelTextSVG(0, -ly1 + (fr[0] + fr[1]) / 2, lw, tl, lk);
    if (look.wrap) {
      s += '<path d="' + d + '" fill="' + look.wrap + '" opacity="' + (lightGlass(look.wrap) ? '.94' : '.82') + '" stroke="rgba(0,0,0,.18)" stroke-width=".6"/>' +
        '<path d="M' + f(-a * .75) + ',' + f(-h * .18) + 'Q0,' + f(-h * .3) + ' ' + f(a * .7) + ',' + f(-h * .46) + '" stroke="rgba(0,0,0,.08)" stroke-width="' + f(a * .12) + '" fill="none"/>';
    }
    s += '</g>';
    // the words, outside the rotation so they read across the screen (a label drawn in full already has them)
    if (words && !along && !(lab && !opts.lying && detail)) {
      var cyS = -(ly1 - fr[0] + ly1 - fr[1]) / 2;
      if (opts.lying) s += labelTextSVG(x - cyS, y, tl, lw, lk);
      else s += labelTextSVG(x, y + cyS, lw, tl, lk);
    }
    return opts.wid ? '<g class="cm-bt" data-wid="' + esc(opts.wid) + '">' + s + '</g>' : s;
  }
  // a wine in its box, lying (bay 1's small shelves)
  function boxSVG(x, y, wdt, ht, look, ghost, wid) {
    if (ghost) return '<rect class="cm-ghost" x="' + x.toFixed(1) + '" y="' + (y - ht).toFixed(1) + '" width="' + wdt.toFixed(1) + '" height="' + ht.toFixed(1) + '" rx="2"/>';
    var bx = look.box || null, s = '<g' + (wid ? ' class="cm-bt" data-wid="' + esc(wid) + '"' : '') + '><rect x="' + x.toFixed(1) + '" y="' + (y - ht).toFixed(1) + '" width="' + wdt.toFixed(1) + '" height="' + ht.toFixed(1) + '" rx="2" fill="' + (bx ? bx.c : look.cap) + '"/>';
    if (bx && bx.text && ht >= 10) {
      var it = { f: bx.f || 'script' }, fs = Math.min(ht * .5, wdt * .7 / labUnitW(bx.text, it));
      s += '<text class="cm-lf cm-lf-' + it.f + '" x="' + (x + wdt * .42).toFixed(1) + '" y="' + (y - ht * .38).toFixed(1) + '" font-size="' + fs.toFixed(1) + '" text-anchor="middle" fill="' + (bx.ink || '#C9A54A') + '">' + esc(bx.text) + '</text>';
    } else s += '<rect x="' + (x + wdt * .06).toFixed(1) + '" y="' + (y - ht * .78).toFixed(1) + '" width="' + (wdt * .3).toFixed(1) + '" height="' + (ht * .5).toFixed(1) + '" rx="1" class="cm-label"/>';
    return s + '<rect x="' + x.toFixed(1) + '" y="' + (y - ht).toFixed(1) + '" width="' + wdt.toFixed(1) + '" height="' + (ht * .16).toFixed(1) + '" fill="#000" opacity=".18"/></g>';
  }
  function bottleIcon(id, H) {
    H = H || 46;
    var look = bottleLook(id), g = BOTTLE_GEO[look.shape], w = Math.ceil(g.w * H * 1.25) + 4, top = Math.ceil(H * g.hx * 1.17) + 2;
    if (H < 80) look = Object.assign({}, look, { text: '', lab: look.lab ? Object.assign({}, look.lab, { items: (look.lab.items || []).filter(function (it) { return it.band; }) }) : null });
    return '<svg class="cm-icon" viewBox="0 0 ' + w + ' ' + top + '" width="' + w + '" height="' + top + '" aria-hidden="true">' + bottleSVG(w / 2, top - 1, H, look) + '</svg>';
  }

  /* --- the bays (from the Cellar Book) --- */
  function cmTextFit(t, px, font) { var max = Math.floor(px / (font * 0.6)); return t.length <= max ? t : max > 3 ? t.slice(0, max - 1).trim() + '…' : ''; }
  function cmPlate(x, y, wdt, ph, p, sel) {
    if (wdt < 26) return '';
    var w0 = p.wines[0], fs = ph * 0.58, txt;
    if (!w0) txt = 'Empty · ' + p.cap;
    else {
      var nm = p.wines.map(function (x) { return shelfName(x.id); }).join(' + '), pr = p.wines.length === 1 ? shelfPrice(w0.id) : '';
      var full = nm + (pr ? '  ' + pr : ''), room = Math.floor((wdt - 12) / (fs * 0.6));
      txt = full.length <= room ? full : cmTextFit(nm, wdt - 10, fs);
    }
    return '<rect class="cm-plate' + (w0 ? '' : ' empty') + '" x="' + (x + 2).toFixed(1) + '" y="' + (y - ph).toFixed(1) + '" width="' + (wdt - 4).toFixed(1) + '" height="' + (ph - 2).toFixed(1) + '" rx="2"/>' +
      (txt ? '<text class="cm-ptext' + (w0 ? '' : ' empty') + '" x="' + (x + 6).toFixed(1) + '" y="' + (y - ph * .32).toFixed(1) + '" font-size="' + fs.toFixed(1) + '">' + esc(txt) + '</text>' : '');
  }
  function cmBigBay(bay, Wd, P, stock) {
    var pad = Math.max(8, Math.min(16, Wd * .018)), IW = Wd - pad * 2, stile = Math.max(4, Math.min(9, Wd * .011));
    var LW = (IW - stile) / 8, d = LW / 2 * .8, H = d / .30, ph = Math.max(13, Math.min(21, Wd * .026)), bt = Math.max(4, Math.min(7, Wd * .008));
    var zoneH = ph + 6;
    var standH = H * 1.18 + ph + 4, rowH = d * 1.62 + ph + 4;
    var hs = { T: standH * 1.06, R1: rowH, R2: rowH, R3: rowH, R4: rowH, L: standH, B: standH };
    var y = zoneH + pad, ys = {}, order = ['T', 'R1', 'R2', 'R3', 'R4', 'L', 'B'];
    order.forEach(function (sh) { ys[sh] = y; y += hs[sh] + (sh === 'T' ? bt * 2.4 : bt); });
    var Ht = y + pad - bt;
    function laneX(n) { return pad + (n - 1) * LW + (n >= 5 ? stile : 0); }
    var s = '<svg class="cm-svg" viewBox="0 0 ' + Wd.toFixed(0) + ' ' + Ht.toFixed(0) + '" width="' + Wd.toFixed(0) + '" height="' + Ht.toFixed(0) + '" role="group" aria-label="Bay ' + bay + '">';
    // region bands over the doors
    (shelfZones()[bay] || []).forEach(function (z) {
      var x0 = laneX(z[0]), x1 = laneX(z[1]) + LW;
      s += '<text class="cm-zone" x="' + ((x0 + x1) / 2).toFixed(1) + '" y="' + (zoneH - 6).toFixed(1) + '" text-anchor="middle" font-size="' + (ph * .62).toFixed(1) + '">' + esc(cmTextFit(z[2].toUpperCase(), x1 - x0, ph * .62 * 1.15)) + '</text>';
    });
    s += '<rect class="cm-frame" x="1.5" y="' + (zoneH + 1.5).toFixed(1) + '" width="' + (Wd - 3).toFixed(1) + '" height="' + (Ht - zoneH - 3).toFixed(1) + '" rx="7"/>';
    order.forEach(function (sh) {
      s += '<rect class="cm-back-wall" x="' + pad.toFixed(1) + '" y="' + ys[sh].toFixed(1) + '" width="' + IW.toFixed(1) + '" height="' + hs[sh].toFixed(1) + '" fill="url(#cm-light)"/>';
      var by = ys[sh] + hs[sh];
      s += '<rect class="cm-board' + (sh === 'T' ? ' rail' : '') + '" x="' + pad.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + IW.toFixed(1) + '" height="' + (sh === 'T' ? bt * 2.4 : bt).toFixed(1) + '"/>';
    });
    // the door stile and the handles
    s += '<rect class="cm-stile" x="' + (laneX(5) - stile).toFixed(1) + '" y="' + (zoneH + pad).toFixed(1) + '" width="' + stile.toFixed(1) + '" height="' + (Ht - zoneH - pad * 2).toFixed(1) + '"/>';
    var hy = ys.R2, hh = ys.R4 - ys.R2;
    s += '<rect class="cm-handle" x="' + (laneX(5) - stile - 5).toFixed(1) + '" y="' + hy.toFixed(1) + '" width="3" height="' + hh.toFixed(1) + '" rx="1.5"/>' +
      '<rect class="cm-handle" x="' + (laneX(5) + 2).toFixed(1) + '" y="' + hy.toFixed(1) + '" width="3" height="' + hh.toFixed(1) + '" rx="1.5"/>';
    // light on the glass, behind the bottles so it never washes out a name
    [[pad, laneX(5) - stile], [laneX(5), Wd - pad]].forEach(function (dr) {
      var w0 = dr[1] - dr[0];
      s += '<path class="cm-reflect" d="M' + (dr[0] + w0 * .55).toFixed(1) + ',' + (zoneH + pad).toFixed(1) + 'L' + (dr[0] + w0 * .78).toFixed(1) + ',' + (zoneH + pad).toFixed(1) + 'L' + (dr[0] + w0 * .3).toFixed(1) + ',' + (Ht - pad).toFixed(1) + 'L' + (dr[0] + w0 * .07).toFixed(1) + ',' + (Ht - pad).toFixed(1) + 'Z"/>';
    });
    P.slots.filter(function (p) { return p.bay === bay; }).forEach(function (p) {
      var x0 = laneX(p.a), x1 = laneX(p.b) + LW, wdt = x1 - x0, top = ys[p.shelf], bot = top + hs[p.shelf], base = bot - ph - 3;
      var fill = p.wines.map(function (x) { return x.n; }), looks = p.wines.map(function (x) { return bottleLook(x.id); });
      var g = '<g class="' + cmSlotClass(p) + '" data-cm="slot" data-key="' + esc(p.key) + '" tabindex="0" role="button" aria-label="' + esc(cmSlotAria(p)) + '">';
      g += '<rect class="cm-hl" x="' + (x0 + 1).toFixed(1) + '" y="' + (top + 2).toFixed(1) + '" width="' + (wdt - 2).toFixed(1) + '" height="' + (hs[p.shelf] - 3).toFixed(1) + '" rx="4"/>';
      var n = p.cap, seq = [];
      p.wines.forEach(function (x, wi) { for (var j = 0; j < x.n; j++) seq.push({ look: looks[wi], full: j < fill[wi], id: x.id }); });
      while (seq.length < n) seq.push({ look: null, full: false });
      var bottles = '';
      // the front row only: each bottle drawn stands for the two in its place (one behind the other)
      var front = Math.ceil(n / 2), cell = wdt / front;
      if (p.row) {
        var Lb = Math.min(H * .95, cell * .9), Hs = Lb / BOTTLE_GEO.burgundy.hx, cy = base - d * .58;
        for (var b1 = 0; b1 < front; b1++) {
          var it1 = seq[b1 * 2], bx1 = x0 + cell * b1 + (cell - Lb) / 2;
          bottles += it1.look && it1.full ? bottleSVG(bx1, cy, Hs, it1.look, { lying: true, wid: it1.id }) : bottleSVG(bx1, cy, Hs, it1.look || { shape: 'burgundy', size: 1 }, { lying: true, ghost: true });
        }
      } else {
        for (var k1 = 0; k1 < front; k1++) {
          var itf = seq[k1 * 2], bxf = x0 + cell * (k1 + .5);
          bottles += itf.look && itf.full ? bottleSVG(bxf, base, H, itf.look, { wid: itf.id }) : bottleSVG(bxf, base, H, itf.look || { shape: 'burgundy', size: 1 }, { ghost: true });
        }
      }
      g += bottles + cmPlate(x0, bot - 1, wdt, ph, p);
      s += g + '</g>';
    });
    return s + cmDefs() + '</svg>';
  }
  var B1_FIT = [1.34, 1.08, .62, .66, .64, 1.14, 1.08];
  function cmBay1(Wd, P, stock) {
    var dRef = ((Math.min(Wd, 900) - 32) / 8) / 2 * .8, d = Math.max(12, Math.min(dRef, 33)), H = d / .30;
    var ph = Math.max(13, Math.min(19, Wd * .026)), bt = Math.max(4, Math.min(7, Wd * .008)), stile = Math.max(4, Math.min(8, Wd * .011));
    var halfW = Math.max(d * 3 * 1.55, ph * 8.5), pad = Math.max(8, Math.min(14, Wd * .018));
    var BW = Math.min(Wd, halfW * 2 + stile + pad * 2), x0 = (Wd - BW) / 2, IW = BW - pad * 2;
    halfW = (IW - stile) / 2;
    var B = b1Data(), zoneH = ph + 6, y = zoneH + pad, ys = [], hs = [];
    B.shelves.forEach(function (sh, i) { var h = H * (B1_FIT[i] || 1.1) + ph + 4; ys.push(y); hs.push(h); y += h + (i === 0 ? bt * 2.4 : bt); });
    var Ht = y + pad - bt;
    var s = '<svg class="cm-svg" viewBox="0 0 ' + Wd.toFixed(0) + ' ' + Ht.toFixed(0) + '" width="' + Wd.toFixed(0) + '" height="' + Ht.toFixed(0) + '" role="group" aria-label="Bay 1">';
    s += '<text class="cm-zone" x="' + (Wd / 2).toFixed(1) + '" y="' + (zoneH - 6).toFixed(1) + '" text-anchor="middle" font-size="' + (ph * .62).toFixed(1) + '">SPARKLING &amp; SWEET</text>';
    s += '<rect class="cm-frame" x="' + (x0 + 1.5).toFixed(1) + '" y="' + (zoneH + 1.5).toFixed(1) + '" width="' + (BW - 3).toFixed(1) + '" height="' + (Ht - zoneH - 3).toFixed(1) + '" rx="7"/>';
    B.shelves.forEach(function (sh, i) {
      s += '<rect class="cm-back-wall" x="' + (x0 + pad).toFixed(1) + '" y="' + ys[i].toFixed(1) + '" width="' + IW.toFixed(1) + '" height="' + hs[i].toFixed(1) + '" fill="url(#cm-light)"/>';
      s += '<rect class="cm-board' + (i === 0 ? ' rail' : '') + '" x="' + (x0 + pad).toFixed(1) + '" y="' + (ys[i] + hs[i]).toFixed(1) + '" width="' + IW.toFixed(1) + '" height="' + (i === 0 ? bt * 2.4 : bt).toFixed(1) + '"/>';
    });
    var sx = x0 + pad + halfW;
    s += '<rect class="cm-stile" x="' + sx.toFixed(1) + '" y="' + (zoneH + pad).toFixed(1) + '" width="' + stile.toFixed(1) + '" height="' + (Ht - zoneH - pad * 2).toFixed(1) + '"/>';
    s += '<rect class="cm-handle" x="' + (sx - 5).toFixed(1) + '" y="' + ys[3].toFixed(1) + '" width="3" height="' + (ys[5] - ys[3]).toFixed(1) + '" rx="1.5"/><rect class="cm-handle" x="' + (sx + stile + 2).toFixed(1) + '" y="' + ys[3].toFixed(1) + '" width="3" height="' + (ys[5] - ys[3]).toFixed(1) + '" rx="1.5"/>';
    [[x0 + pad, sx], [sx + stile, x0 + BW - pad]].forEach(function (dr) {
      var w0 = dr[1] - dr[0];
      s += '<path class="cm-reflect" d="M' + (dr[0] + w0 * .55).toFixed(1) + ',' + (zoneH + pad).toFixed(1) + 'L' + (dr[0] + w0 * .8).toFixed(1) + ',' + (zoneH + pad).toFixed(1) + 'L' + (dr[0] + w0 * .3).toFixed(1) + ',' + (Ht - pad).toFixed(1) + 'L' + (dr[0] + w0 * .05).toFixed(1) + ',' + (Ht - pad).toFixed(1) + 'Z"/>';
    });
    P.slots.filter(function (p) { return p.bay === '1'; }).forEach(function (p) {
      var hx = p.k ? sx + stile : x0 + pad, top = ys[p.i], bot = top + hs[p.i], base = bot - ph - 3;
      var fill = p.wines.map(function (x) { return x.n; }), looks = p.wines.map(function (x) { return bottleLook(x.id); });
      var g = '<g class="' + cmSlotClass(p) + '" data-cm="slot" data-key="' + esc(p.key) + '" tabindex="0" role="button" aria-label="' + esc(cmSlotAria(p)) + '">';
      g += '<rect class="cm-hl" x="' + (hx + 1).toFixed(1) + '" y="' + (top + 2).toFixed(1) + '" width="' + (halfW - 2).toFixed(1) + '" height="' + (hs[p.i] - 3).toFixed(1) + '" rx="4"/>';
      if (p.box) {
        // boxed bottles lie in their boxes: one box per wine, with how many
        var bh = Math.min(d * 1.05, (hs[p.i] - ph) * .5), bw = Math.min(halfW * .8, H * .95), bx = hx + (halfW - bw) / 2;
        if (!p.wines.length) g += boxSVG(bx, base, bw, bh, null, true);
        p.wines.forEach(function (x, wi) {
          var yy = base - wi * (bh + 2);
          if (yy - bh < top + 4) return;
          g += boxSVG(bx, yy, bw, bh, looks[wi], false, x.id) + '<text class="cm-count" x="' + (bx + bw - 4).toFixed(1) + '" y="' + (yy - bh * .3).toFixed(1) + '" text-anchor="end" font-size="' + (bh * .5).toFixed(1) + '">×' + fill[wi] + '</text>';
        });
      } else {
        var n = Math.max(p.cap, p.wines.reduce(function (t, x) { return t + x.n; }, 0)), seq = [];
        p.wines.forEach(function (x, wi) { for (var j = 0; j < x.n; j++) seq.push({ look: looks[wi], full: j < fill[wi], id: x.id }); });
        while (seq.length < n) seq.push({ look: null, full: false });
        var front = Math.ceil(n / 2), cell = halfW / front, bk = '';
        for (var k1 = 0; k1 < front; k1++) {
          var itf = seq[k1 * 2], bxf = hx + cell * (k1 + .5);
          bk += itf.look && itf.full ? bottleSVG(bxf, base, H, itf.look, { wid: itf.id }) : bottleSVG(bxf, base, H, itf.look || { shape: 'champagne', size: 1 }, { ghost: true });
        }
        g += bk;
      }
      g += cmPlate(hx, bot - 1, halfW, ph, p);
      s += g + '</g>';
    });
    return s + cmDefs() + '</svg>';
  }
  function cmDefs() {
    return '<defs><linearGradient id="cm-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="cm-l0"/><stop offset="1" class="cm-l1"/></linearGradient></defs>';
  }
  // the whole wall, small: a map to move between bays, with search hits marked
  function cmNav(Wd, P) {
    var gap = 10, unit = (Wd - gap * 3) / 3.5, H = Math.max(86, Math.min(132, Wd * .11)), y0 = 4, fh = H - 22;
    var xs = { '1': 0, '2': unit * .5 + gap, '3': unit * 1.5 + gap * 2, '4': unit * 2.5 + gap * 3 }, ws = { '1': unit * .5, '2': unit, '3': unit, '4': unit };
    var s = '<svg class="cm-nav" viewBox="0 0 ' + Wd.toFixed(0) + ' ' + H.toFixed(0) + '" width="' + Wd.toFixed(0) + '" height="' + H.toFixed(0) + '" role="group" aria-label="The wall: tap a bay">';
    var fr = { T: [0, .22], R1: [.25, .34], R2: [.35, .44], R3: [.45, .54], R4: [.55, .64], L: [.67, .82], B: [.84, .99] };
    ['1', '2', '3', '4'].forEach(function (bay) {
      var x = xs[bay], w = ws[bay], cur = CM.bay === bay;
      s += '<g class="cm-navbay' + (cur ? ' cur' : '') + '" data-cm="bay" data-bay="' + bay + '" tabindex="0" role="button" aria-label="Bay ' + bay + (cur ? ', showing' : '') + '" aria-pressed="' + cur + '">';
      s += '<rect class="cm-navframe" x="' + (x + 1).toFixed(1) + '" y="' + y0 + '" width="' + (w - 2).toFixed(1) + '" height="' + fh.toFixed(1) + '" rx="4"/>';
      var iw = w - 8, ix = x + 4, ih = fh - 8, iy = y0 + 4;
      P.slots.filter(function (p) { return p.bay === bay; }).forEach(function (p) {
        var rx, ry, rw, rh;
        if (bay === '1') { var band = ih / 7; rx = ix + (p.k ? iw / 2 + 1 : 0); rw = iw / 2 - 1; ry = iy + band * p.i + 1; rh = band - 2; }
        else { var lw = iw / 8; rx = ix + (p.a - 1) * lw + .5; rw = (p.b - p.a + 1) * lw - 1; ry = iy + fr[p.shelf][0] * ih; rh = (fr[p.shelf][1] - fr[p.shelf][0]) * ih; }
        var w0 = p.wines[0] && WINE(p.wines[0].id), cls = 'cm-navslot' + (w0 ? ' sec-' + w0.section : ' empty');
        if (cmFiltering()) cls += p.wines.some(function (x) { return cmMatch(x.id); }) ? ' hit' : ' dim';
        if (CM.sel && p.wines.some(function (x) { return x.id === CM.sel; })) cls += ' sel';
        s += '<rect class="' + cls + '" x="' + rx.toFixed(1) + '" y="' + ry.toFixed(1) + '" width="' + Math.max(1, rw).toFixed(1) + '" height="' + Math.max(1, rh).toFixed(1) + '" rx="1"/>';
      });
      var hits = cmFiltering() ? P.slots.filter(function (p) { return p.bay === bay && p.wines.some(function (x) { return cmMatch(x.id); }); }).length : 0;
      s += '<text class="cm-navlab" x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 5).toFixed(1) + '" text-anchor="middle">Bay ' + bay + (hits ? ' · ' + hits : '') + '</text></g>';
    });
    return s + '</svg>';
  }

  /* --- one bay drawn small, with one place picked out: for a wine's page --- */
  function miniBay(bay, key, Wd) {
    var P = places(), H = bay === '1' ? 120 : 112, s = '<svg class="cm-mini" viewBox="0 0 ' + Wd + ' ' + H + '" width="' + Wd + '" height="' + H + '" aria-hidden="true">';
    var fr = { T: [0, .2], R1: [.23, .32], R2: [.34, .43], R3: [.45, .54], R4: [.56, .65], L: [.68, .82], B: [.85, 1] };
    var w = bay === '1' ? Math.min(Wd, 90) : Wd, x0 = (Wd - w) / 2;
    s += '<rect class="cm-navframe" x="' + (x0 + 1) + '" y="1" width="' + (w - 2) + '" height="' + (H - 2) + '" rx="5"/>';
    var ix = x0 + 5, iw = w - 10, iy = 5, ih = H - 10;
    P.slots.filter(function (p) { return p.bay === bay; }).forEach(function (p) {
      var rx, ry, rw, rh;
      if (bay === '1') { var band = ih / 7; rx = ix + (p.k ? iw / 2 + 1 : 0); rw = iw / 2 - 1; ry = iy + band * p.i + 1; rh = band - 2; }
      else { var lw = iw / 8; rx = ix + (p.a - 1) * lw + .5; rw = (p.b - p.a + 1) * lw - 1; ry = iy + fr[p.shelf][0] * ih; rh = (fr[p.shelf][1] - fr[p.shelf][0]) * ih - 1; }
      var w0 = p.wines[0] && BY[p.wines[0].id], on = p.key === key;
      s += '<rect class="cm-navslot' + (w0 ? ' sec-' + w0.section : ' empty') + (key ? (on ? ' sel' : ' dim') : '') + '" x="' + rx.toFixed(1) + '" y="' + ry.toFixed(1) + '" width="' + Math.max(1, rw).toFixed(1) + '" height="' + Math.max(1, rh).toFixed(1) + '" rx="1"/>';
    });
    return s + '</svg>';
  }
  function bigBottle(id, H) {
    var look = bottleLook(id), g = BOTTLE_GEO[look.shape] || BOTTLE_GEO.burgundy;
    var W = Math.ceil(g.w * H * 1.35) + 12, T = Math.ceil(H * g.hx * 1.06) + 6;
    return '<svg class="cm-bigsvg" viewBox="0 0 ' + W + ' ' + T + '" width="' + W + '" height="' + T + '" role="img" aria-label="Drawing of the bottle">' + bottleSVG(W / 2, T - 3, H, Object.assign({}, look, { size: 1 })) + '</svg>';
  }
  window.FinchWall = {
    state: CM, places: places, look: bottleLook, icon: bottleIcon, big: bigBottle, mini: miniBay, name: shelfName,
    bay: function (bay, Wd) { var P = places(); return bay === '1' ? cmBay1(Wd, P, {}) : cmBigBay(bay, Wd, P, {}); },
    nav: function (Wd) { return cmNav(Wd, places()); }
  };
})();
