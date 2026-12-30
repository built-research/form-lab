/*
 * Form Lab v0.6 logic: icon spec, name outlines, logo layout, grids, variations, colour.
 * The shape engine itself is geometry.js. The interface is app.js.
 */
(function () {
  'use strict';
  const E = window.FormEngine;
  const U = { size: 6, pos: 5 };
  const LAYER = { t: 'rect', n: 6, w: 50, h: 50, r: 20, rot: 0, sk: 0, x: 0, y: 0, op: 'union', rep: 'none', repN: 4, repG: 120 };
  const FORM = { sym: 'none', symN: 3, round: 0, conOn: 0, conN: 3, conW: 10, conG: 4, cutOn: 0, cutM: 'parallel', cutN: 1, cutA: 45, cutW: 12, cutP: 0, cutG: 40, cutT: 0, fRot: 0 };
  const layer = (o) => Object.assign({}, LAYER, o);
  const form = (ls, f) => Object.assign({}, FORM, f, { layers: ls.map(layer) });
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Original forms only. Nothing here may resemble the Draft mark.
  const c60 = 84 * 6 / 5;
  const STARTS = [
    { name: 'Bars', v: form([{ w: 16, h: 60, r: 100, x: -26.4 }, { w: 16, h: 40, r: 100, y: 12 }, { t: 'circle', w: 16, h: 16, x: 26.4, y: 26.4 }]) },
    { name: 'Lean', v: form([{ w: 15, h: 60, r: 0, sk: -20, x: -21 }, { t: 'circle', w: 26, h: 26, x: 19, y: 20.4 }]) },
    { name: 'Quarter', v: form([{ t: 'circle', w: 76, h: 76 }, { w: 76, h: 76, r: 0, x: 45.6, y: 45.6, op: 'subtract' }], { cutOn: 1, cutA: 135, cutW: 10, cutP: -18 }) },
    { name: 'Petal', v: form([{ t: 'circle', w: 84, h: 84 }, { t: 'circle', w: 42, h: 42, y: -c60 / 2, op: 'exclude', rep: 'radial', repN: 8 }]) },
    { name: 'Soft', v: form([{ t: 'circle', w: 76, h: 76 }, { t: 'circle', w: 76, h: 76, y: -31, op: 'exclude', rep: 'radial', repN: 3 }]) },
    { name: 'Pinwheel', v: form([{ w: 20, h: 46, r: 100, sk: 24, y: -24 }, { t: 'circle', w: 14, h: 14, op: 'subtract' }], { sym: 'rot', symN: 6 }) },
    { name: 'Weave', v: form([{ w: 100, h: 17, r: 100, rot: 45 }, { w: 104, h: 31, r: 100, rot: -45, op: 'subtract' }, { w: 100, h: 17, r: 100, rot: -45 }]) },
    { name: 'Shutter', v: form([{ t: 'poly', w: 84, h: 84, r: 25, rot: 30 }, { t: 'circle', w: 16, h: 16, op: 'subtract' }], { cutOn: 1, cutM: 'radial', cutN: 3, cutA: 90, cutW: 2, cutT: 14 }) },
    { name: 'Modules', v: form([{ w: 22, h: 22, r: 30, rep: 'grid', repN: 3, repG: 118 }, { t: 'circle', w: 24, h: 24, op: 'subtract' }], { fRot: 45 }) },
    { name: 'Leaf', v: form([{ t: 'circle', w: 84, h: 84, x: -15 }, { t: 'circle', w: 84, h: 84, x: 15, op: 'intersect' }], { conOn: 1, conN: 3, conW: 8, conG: 4, fRot: 45 }) },
  ];

  function spec(s, extra) {
    return Object.assign({
      layers: s.layers.map((L) => ({ type: L.t, n: L.n, w: L.w * U.size, h: L.h * U.size, round: L.r / 100, x: L.x * U.pos, y: L.y * U.pos, rot: L.rot, skew: L.sk, op: L.op, repeat: { mode: L.rep, count: L.repN, gap: L.repG / 100 } })),
      symmetry: { mode: s.sym, n: s.symN }, round: s.round * 2,
      contour: { on: !!s.conOn, count: s.conN, weight: s.conW * 2, gap: s.conG * 2 },
      cut: { on: !!s.cutOn, mode: s.cutM, count: s.cutN, angle: s.cutA, width: s.cutW * 1.5, pos: s.cutP * 3, gap: s.cutG * 2, taper: s.cutM === 'radial' ? s.cutT : 0 },
      form: { rot: s.fRot },
    }, extra);
  }
  const cache = new Map();
  function compose(s, extra) {
    if (extra) return E.compose(spec(s, extra));
    const k = JSON.stringify(s);
    if (!cache.has(k)) { if (cache.size > 80) cache.clear(); cache.set(k, E.compose(spec(s))); }
    return cache.get(k);
  }

  /* Shapes standing side by side: widths and gaps can be read along the foot of the icon.
     Returns the shapes left to right, or null when they overlap or are repeated. */
  function chain(s) {
    if (s.sym !== 'none' || s.fRot || s.layers.length < 2) return null;
    const it = s.layers.map((L, i) => {
      const lean = Math.tan(L.sk * Math.PI / 180) * L.h * U.size / 2;     // foot shifts sideways by this much
      const w = L.w * U.size, foot = L.x * U.pos + lean;
      return { i, l: foot - w / 2, r: foot + w / 2, w, bad: L.rot || L.rep !== 'none' || (i && L.op !== 'union') };
    }).sort((a, b) => a.l - b.l);
    if (it.some((q) => q.bad)) return null;
    for (let i = 1; i < it.length; i++) if (it[i].l < it[i - 1].r - 0.5) return null;
    return it;
  }
  const shiftFrom = (s, ch, from, raw) => { for (let j = from; j < ch.length; j++) s.layers[ch[j].i].x += raw / U.pos; };
  function setChainWidth(s, j, raw) {
    const ch = chain(s), d = Math.max(raw, 2) - ch[j].w;
    s.layers[ch[j].i].w += d / U.size; s.layers[ch[j].i].x += d / 2 / U.pos; shiftFrom(s, ch, j + 1, d);
  }
  function setChainGap(s, j, raw) { const ch = chain(s); shiftFrom(s, ch, j, Math.max(raw, 0) - (ch[j].l - ch[j - 1].r)); }

  /* ---------------------------------------------------------------- name */
  const W6 = [300, 400, 500, 600, 700, 800], W7 = [...W6, 900];
  const FAM = { Geist: ['Geist', W7], Outfit: ['Outfit', W7], Archivo: ['Archivo', W7], 'Archivo Narrow': ['ArchivoNarrow', W7], 'Archivo Expanded': ['ArchivoExpanded', W7], 'Mona Sans': ['MonaSans', W7], 'Space Grotesk': ['SpaceGrotesk', W6.slice(0, 5)], Fraunces: ['Fraunces', W7], 'JetBrains Mono': ['JetBrainsMono', W6], 'Barlow Condensed': ['BarlowCondensed', W6], 'Instrument Serif': ['InstrumentSerif', [400]] };
  const fonts = {}, asked = {}, hooks = { font: () => {} };
  const families = () => Object.keys(FAM).filter((f) => f !== 'Archivo Narrow');   // that one only feeds the width slider
  let stamp = 0;
  const weights = (f) => (FAM[f] || FAM.Geist)[1];
  function nearWeight(f, w) { return weights(f).reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a)); }
  function putFont(k, buf) {
    const o = window.opentype.parse(buf), H = o.charToGlyph('H').getBoundingBox(), X = o.charToGlyph('x').getBoundingBox();
    stamp++; fonts[k] = { o, cap: H.y2 || o.unitsPerEm * 0.7, xh: X.y2 || o.unitsPerEm * 0.5, g: {} };
  }
  function loadFont(f, w) {
    if (!FAM[f]) f = 'Geist';
    w = nearWeight(f, w); const k = f + w;
    if (!asked[k]) asked[k] = fetch(`fonts/${FAM[f][0]}-${w}.ttf`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => { putFont(k, b); hooks.font(); }).catch(() => { delete asked[k]; });
    return asked[k];
  }
  const own = {};
  // Where a page can load a font from: a file of ours, or the bytes the visitor added.
  const fontSrc = (f, w) => own[f] || `fonts/${FAM[f][0]}-${w}.ttf`;
  function addFont(name, buf) { own[name] = URL.createObjectURL(new Blob([buf])); putFont(name + 400, buf); FAM[name] = ['', [400]]; asked[name + 400] = Promise.resolve(); }
  // The font asked for, or the closest one already here while it loads.
  function getFont(f, w) {
    if (!FAM[f]) f = 'Geist';
    w = nearWeight(f, w);
    if (fonts[f + w]) return fonts[f + w];
    loadFont(f, w);
    const near = weights(f).filter((q) => fonts[f + q]).sort((a, b) => Math.abs(a - w) - Math.abs(b - w))[0];
    return fonts[near ? f + near : 'Geist600'];
  }
  // Archivo comes in three widths; anything between them is mixed point by point.
  const WIDTHS = [[62, 'Archivo Narrow'], [100, 'Archivo'], [125, 'Archivo Expanded']], mixes = new Map();
  const hasWidth = (f) => f === 'Archivo';
  function wideFont(f, w, wd) {
    if (!hasWidth(f) || Math.abs(wd - 100) < 0.2) return getFont(f, w);
    w = nearWeight(f, w); const i = wd < 100 ? 0 : 1, [wa, fa] = WIDTHS[i], [wb, fb] = WIDTHS[i + 1], A = fonts[fa + w], B = fonts[fb + w];
    if (!A || !B) { loadFont(fa, w); loadFont(fb, w); return getFont(f, w); }
    const key = w + '/' + wd.toFixed(1); if (mixes.has(key)) return mixes.get(key);
    const t = (wd - wa) / (wb - wa), mix = (a, b) => a + (b - a) * t, made = {};
    const o = {
      unitsPerEm: A.o.unitsPerEm,
      charToGlyph(ch) {
        if (made[ch]) return made[ch]; const ga = A.o.charToGlyph(ch), gb = B.o.charToGlyph(ch);
        return (made[ch] = { ga, gb, advanceWidth: mix(ga.advanceWidth, gb.advanceWidth), getPath(x, y, size) {
          const p = ga.getPath(0, 0, size), q = gb.getPath(0, 0, size), same = p.commands.length === q.commands.length && p.commands.every((c, j) => c.type === q.commands[j].type), r = new window.opentype.Path();
          r.commands = p.commands.map((c, j) => { const d = same ? q.commands[j] : c, e = { type: c.type }; ['x', 'x1', 'x2'].forEach((n) => { if (n in c) e[n] = mix(c[n], d[n]) + x; }); ['y', 'y1', 'y2'].forEach((n) => { if (n in c) e[n] = mix(c[n], d[n]) + y; }); return e; });
          return r;
        } });
      },
      getKerningValue: (a, b) => mix(A.o.getKerningValue(a.ga, b.ga), B.o.getKerningValue(a.gb, b.gb)),
    };
    const F = { o, cap: mix(A.cap, B.cap), xh: mix(A.xh, B.xh), g: {} }; if (mixes.size > 90) mixes.clear(); mixes.set(key, F); return F;
  }
  // One glyph with its cap height set to 100, plus how far its ink sits from each side at 24 heights.
  const ROWS = 24;
  function glyph(F, ch) {
    if (F.g[ch]) return F.g[ch];
    const gl = F.o.charToGlyph(ch), size = 100 / F.cap * F.o.unitsPerEm;
    const p = gl.getPath(0, 0, size), b = p.getBoundingBox();
    const L = new Array(ROWS).fill(Infinity), R = new Array(ROWS).fill(-Infinity);
    let cx = 0, cy = 0, sx = 0, sy = 0;
    const put = (x, y) => { const r = Math.floor(-y / 100 * ROWS); if (r >= 0 && r < ROWS) { L[r] = Math.min(L[r], x); R[r] = Math.max(R[r], x); } };
    const seg = (x, y) => { const n = Math.max(2, Math.ceil(Math.abs(y - cy) / 2)); for (let i = 0; i <= n; i++) put(cx + (x - cx) * i / n, cy + (y - cy) * i / n); cx = x; cy = y; };
    p.commands.forEach((c) => {
      const x0 = cx, y0 = cy;
      if (c.type === 'M') { cx = sx = c.x; cy = sy = c.y; } else if (c.type === 'L') seg(c.x, c.y); else if (c.type === 'Z') seg(sx, sy);
      else for (let i = 1; i <= 12; i++) {
        const t = i / 12, m = 1 - t;
        if (c.type === 'Q') seg(m * m * x0 + 2 * m * t * c.x1 + t * t * c.x, m * m * y0 + 2 * m * t * c.y1 + t * t * c.y);
        else seg(m * m * m * x0 + 3 * m * m * t * c.x1 + 3 * m * t * t * c.x2 + t * t * t * c.x, m * m * m * y0 + 3 * m * m * t * c.y1 + 3 * m * t * t * c.y2 + t * t * t * c.y);
      }
    });
    const ink = p.commands.length > 0;
    return (F.g[ch] = { gl, size, ink, adv: gl.advanceWidth / F.cap * 100, x1: ink ? b.x1 : 0, x2: ink ? b.x2 : 0, y1: ink ? b.y1 : 0, y2: ink ? b.y2 : 0, L, R });
  }
  // Average open space between two letters when their boxes touch; deep notches are capped.
  function openness(a, b) {
    let sum = 0;
    for (let i = 0; i < ROWS; i++) {
      const r = isFinite(a.R[i]) ? a.x2 - a.R[i] : 99, l = isFinite(b.L[i]) ? b.L[i] - b.x1 : 99;
      sum += Math.min(r, 24) + Math.min(l, 24);
    }
    return sum / ROWS;
  }
  const cased = (n) => (n.cs === 'up' ? n.text.toUpperCase() : n.cs === 'low' ? n.text.toLowerCase() : n.text);
  // The least open space between two letters, looking a little up and down so diagonals don't collide.
  function closest(a, b) {
    let m = Infinity;
    for (let i = 0; i < ROWS; i++) for (let j = Math.max(0, i - 1); j <= Math.min(ROWS - 1, i + 1); j++) if (isFinite(a.R[i]) && isFinite(b.L[j])) m = Math.min(m, b.L[j] - a.R[i]);
    return isFinite(m) ? m : b.x1 - a.x2;
  }
  function lay(chars, F, n) {
    const out = []; let pen = 0, prev = null;
    chars.forEach(([i, ch]) => {
      const g = glyph(F, ch);
      if (prev) {
        const nud = (n.nudge[i] || 0) + n.track, both = prev.g.ink && g.ink;
        if (n.sp === 'even' && both) pen = prev.x + prev.g.x2 + Math.max(27 - openness(prev.g, g), -14) + nud - g.x1;
        else if (n.sp === 'tight' && both) pen = prev.x - closest(prev.g, g) + 5.5 + nud;
        else if (n.sp === 'tight') pen = prev.x + (prev.g.ink ? prev.g.x2 : 24) + nud - (g.ink ? g.x1 : 0);
        else pen = prev.x + prev.g.adv + F.o.getKerningValue(prev.g.gl, g.gl) / F.cap * 100 + nud;
      }
      prev = { ch, g, i, x: pen }; out.push(prev);
    });
    const ink = out.filter((q) => q.g.ink), x0 = ink.length ? Math.min(...ink.map((q) => q.x + q.g.x1)) : 0, x1 = ink.length ? Math.max(...ink.map((q) => q.x + q.g.x2)) : 0;
    out.forEach((q) => { q.x -= x0; });
    return { out, ink, w: x1 - x0, F };
  }
  /* The name, cap height 100, with the last line standing on y = 0.
     "Same width" widens the shorter lines with the font itself where it can; what is left over goes into size. */
  let lastKey = '', lastWord = null;
  function word(n) {
    const key = JSON.stringify(n) + stamp; if (key === lastKey) return lastWord;
    const wd = n.wd || 100, rows = [[]]; [...cased(n)].forEach((ch, i) => { if (ch === '\n') rows.push([]); else rows[rows.length - 1].push([i, ch]); });
    const base = wideFont(n.font, n.w, wd), lines = rows.map((r) => lay(r, base, n)).filter((l, i, a) => l.ink.length || a.length === 1), W0 = Math.max(...lines.map((l) => l.w));
    lines.forEach((l, i) => {
      l.k = 1; if (!n.fit || lines.length < 2 || !l.w || l.w > W0 - 0.01) return;
      const chars = l.out.map((q) => [q.i, q.ch]);
      if (hasWidth(n.font)) {
        let lo = wd, hi = 125; for (let j = 0; j < 9; j++) { const m = Math.round((lo + hi) * 5) / 10; if (lay(chars, wideFont(n.font, n.w, m), n).w <= W0) lo = m; else hi = m; }
        l = lines[i] = lay(chars, wideFont(n.font, n.w, lo), n);
      }
      l.k = W0 / l.w;
    });
    let y = 0; const lead = n.lead == null ? 12 : n.lead;
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i], low = l.ink.length ? Math.max(...l.ink.map((q) => q.g.y2)) * l.k : 0;
      l.h = (l.out.some((q) => /[A-Z0-9À-ÞbdfhklßtŁ&]/.test(q.ch)) ? 100 : l.F.xh / l.F.cap * 100) * l.k;
      if (i < lines.length - 1) y -= lines[i + 1].h + lead + (low > 6 ? low : 0);
      l.y = y; l.out.forEach((q) => { q.x *= l.k; q.k = l.k; q.y = y; q.ln = i; });
    }
    const out = lines.flatMap((l) => l.out), ink = lines.flatMap((l) => l.ink), ld = (q) => q.g.gl.getPath(q.x, q.y, q.g.size * q.k).toPathData(2), h = lines[0].h - lines[0].y;
    lastKey = key;
    return (lastWord = { letters: out, ink, lines, w: Math.max(...lines.map((l) => l.w * l.k)), h, y1: Math.min(-h, ...ink.map((q) => q.y + q.g.y1 * q.k)), y2: Math.max(0, ...ink.map((q) => q.y + q.g.y2 * q.k)), d: ink.map(ld).join(''), ld });
  }

  /* ---------------------------------------------------------------- logo: X = icon height = 100 */
  const stackSize = (L, W) => L.stack.size || Math.min(0.62, Math.max(0.12, 150 / Math.max(W.w, 1)));
  function lockup(S, arr) {
    arr = arr || S.logo.arr; if (arr === 'all') arr = 'side';
    const L = S.logo, g = compose(S.icon), W = word(S.name), c = arr === 'stack' ? L.stack : arr === 'free' ? L.free : L.side;
    const k = 100 / Math.max(g.bounds.h, 1), ic = { x: 0, y: 0, w: g.bounds.w * k, h: 100 };
    const ns = arr === 'stack' ? stackSize(L, W) : c.size, nm = { x: 0, y: 0, w: W.w * ns, h: W.h * ns };
    const gap = (c.gap || 0) * 100, empty = !W.ink.length;
    const show = { icon: arr !== 'name', name: arr !== 'icon' && !empty };
    const place = (i, n, axis) => {
      if (c.al !== 'v') return (i - n) * { a: 0, b: 0.5, c: 1 }[c.al];
      const p = centroid(g.d, g.bounds, 'evenodd'), q = empty ? { x: 0.5, y: 0.5 } : centroid(W.d, { x: 0, y: -W.h, w: W.w, h: W.h }, 'nonzero');
      return p[axis] * i - q[axis] * n;
    };
    if (arr === 'side') { nm.x = ic.w + gap; nm.y = place(100, nm.h, 'y'); } else if (arr === 'stack') { nm.y = 100 + gap; nm.x = place(ic.w, nm.w, 'x'); } else if (arr === 'free') { nm.x = c.x * 100; nm.y = c.y * 100; }
    const bs = [];
    if (show.icon) bs.push(ic);
    if (show.name) bs.push(nm);
    if (!bs.length) bs.push(ic);
    const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
    const box = { x: x0, y: y0, w: Math.max(...bs.map((b) => b.x + b.w)) - x0, h: Math.max(...bs.map((b) => b.y + b.h)) - y0 };
    const base = nm.y + nm.h, y1 = show.name ? Math.min(y0, base + W.y1 * ns) : y0, y2 = show.name ? Math.max(box.y + box.h, base + W.y2 * ns) : box.y + box.h;
    return {
      arr, show, ic, nm, box, k, ns, base, cfg: c, ink: { x: x0, y: y1, w: box.w, h: y2 - y1 },
      mx: L.clear * (L.sides === 'icon' ? ic.w : 100), my: L.clear * 100, ix: ic.x - g.bounds.x * k, iy: ic.y - g.bounds.y * k,
      iconD: g.d, iconT: `matrix(${k} 0 0 ${k} ${ic.x - g.bounds.x * k} ${ic.y - g.bounds.y * k})`,
      nameD: W.d, nameT: `matrix(${ns} 0 0 ${ns} ${nm.x} ${base})`,
    };
  }
  const paint = (L, c, op) => (L.show.icon ? `<path d="${L.iconD}" transform="${L.iconT}" fill="${c.icon}" fill-rule="evenodd"${op ? ` fill-opacity="${op}"` : ''}/>` : '') + (L.show.name ? `<path d="${L.nameD}" transform="${L.nameT}" fill="${c.name}"${op ? ` fill-opacity="${op}"` : ''}/>` : '');
  function svg(S, o) {           // o: arr, bg (paint the background and add the clear space), col, attrs
    o = o || {};
    const L = lockup(S, o.arr), c = o.col || S.col, b = L.ink, mx = o.bg ? L.mx : 0, my = o.bg ? L.my : 0;
    const vb = [b.x - mx, b.y - my, b.w + 2 * mx, b.h + 2 * my].map((v) => +v.toFixed(2));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}"${o.attrs || ''}>${o.bg ? `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="${c.bg}"/>` : ''}${paint(L, c)}</svg>`;
  }

  /* ---------------------------------------------------------------- grids
     Built in a unit box centred on 0. `n` = divisions, `e` = how many boxes to cover (tiling grids).
     Returns SVG markup and the points that dragging snaps to. */
  const ln = (a, b, c, d) => `M${a.toFixed(4)} ${b.toFixed(4)}L${c.toFixed(4)} ${d.toFixed(4)}`;
  const ci = (x, y, r) => `M${(x - r).toFixed(4)} ${y.toFixed(4)}a${r.toFixed(4)} ${r.toFixed(4)} 0 1 0 ${(2 * r).toFixed(4)} 0a${r.toFixed(4)} ${r.toFixed(4)} 0 1 0 ${(-2 * r).toFixed(4)} 0`;
  function lattice(n, e) { const m = Math.ceil(n * e / 2), p = []; for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) p.push([i / n, j / n]); return { m, p }; }
  function sq(n, e) { const { m, p } = lattice(n, e), h = m / n; let d = ''; for (let i = -m; i <= m; i++) d += ln(i / n, -h, i / n, h) + ln(-h, i / n, h, i / n); return { d, p, m, h }; }
  const hexCentres = (n, e) => { const m = Math.ceil(n * e / 2) + 1, p = []; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) p.push([(i + (j & 1 ? 0.5 : 0)) / n, j * 1.5 / n / Math.sqrt(3)]); return p; };
  const GRIDS = [
    { g: 'Square', items: [
      { id: 'sq', name: 'Square', tile: 1, f: (n, e) => sq(n, e) },
      { id: 'diag', name: 'Square with diagonals', tile: 1, f: (n, e) => { const s = sq(n, e); let d = s.d; for (let i = -2 * s.m; i <= 2 * s.m; i++) { const o = i / n; const a = Math.max(-s.h, -s.h + o), b = Math.min(s.h, s.h + o); d += ln(a, a - o, b, b - o) + ln(a, o - a, b, o - b); } return { d, p: s.p }; } },
      { id: 'sqc', name: 'Square with circles', tile: 1, f: (n, e) => { const s = sq(n, e); let d = s.d; for (let i = -s.m; i < s.m; i++) for (let j = -s.m; j < s.m; j++) d += ci((i + 0.5) / n, (j + 0.5) / n, 0.5 / n); return { d, p: s.p }; } },
      { id: 'dia', name: 'Diamond', tile: 1, f: (n, e) => { const { m, p } = lattice(n, e), h = m / n; let d = ''; for (let i = -2 * m; i <= 2 * m; i++) { const o = i / n, a = Math.max(-h, -h + o), b = Math.min(h, h + o); d += ln(a, a - o, b, b - o) + ln(a, o - a, b, o - b); } return { d, p }; } },
      { id: 'brick', name: 'Brick', tile: 1, f: (n, e) => { const { m } = lattice(n, e), h = m / n, p = []; let d = ''; for (let j = -m; j <= m; j++) { d += ln(-h, j / n, h, j / n); for (let i = -m; i < m; i++) { const x = (i + (j & 1 ? 0.5 : 0)) / n; p.push([x, j / n]); if (j < m) d += ln(x, j / n, x, (j + 1) / n); } } return { d, p }; } },
      { id: 'half', name: 'Square, two sizes', tile: 1, f: (n, e) => { const s = sq(n, e), t = sq(Math.max(1, Math.round(n / 4)), e); return { d: s.d + t.d + t.d, p: s.p }; } }] },
    { g: 'Triangle and hexagon', items: [
      { id: 'iso', name: 'Isometric', tile: 1, f: (n, e) => { const w = Math.sqrt(3) / 2 / n, m = Math.ceil(e / 2 / w), H = e / 2; let d = ''; const p = []; for (let i = -m; i <= m; i++) { d += ln(i * w, -H, i * w, H); for (let j = -n * e; j <= n * e; j++) p.push([i * w, (j + (i & 1 ? 0.5 : 0)) / n]); } const W = m * w, t = 1 / Math.sqrt(3); for (let j = -2 * n * e; j <= 2 * n * e; j++) d += ln(-W, j / n - W * t, W, j / n + W * t) + ln(-W, j / n + W * t, W, j / n - W * t); return { d, p }; } },
      { id: 'hex', name: 'Hexagon', tile: 1, f: (n, e) => { const R = 1 / n / Math.sqrt(3), w = 1 / n, m = Math.ceil(n * e / 2) + 1; let d = ''; const p = []; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const x = (i + (j & 1 ? 0.5 : 0)) * w, y = j * 1.5 * R; p.push([x, y]); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3, b = a + Math.PI / 3; if (k < 3) d += ln(x + R * Math.cos(a), y + R * Math.sin(a), x + R * Math.cos(b), y + R * Math.sin(b)); p.push([x + R * Math.cos(a), y + R * Math.sin(a)]); } } return { d, p }; } },
      { id: 'tri', name: 'Triangle', tile: 1, f: (n, e) => { const v = gridById('iso').f(n, e); return { d: v.d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_, c, x, y) => c + y + ' ' + x), p: v.p.map(([x, y]) => [y, x]) }; } },
      { id: 'hexc', name: 'Hexagon with circles', tile: 1, f: (n, e) => { const v = gridById('hex').f(n, e); return { d: v.d + hexCentres(n, e).map(([x, y]) => ci(x, y, 0.5 / n)).join(''), p: v.p }; } },
      { id: 'hexs', name: 'Hexagon with spokes', tile: 1, f: (n, e) => { const v = gridById('hex').f(n, e), R = 1 / n / Math.sqrt(3); return { d: v.d + hexCentres(n, e).map(([x, y]) => [0, 1, 2].map((k) => { const a = Math.PI / 6 + k * Math.PI / 3; return ln(x - R * Math.cos(a), y - R * Math.sin(a), x + R * Math.cos(a), y + R * Math.sin(a)); }).join('')).join(''), p: v.p }; } }] },
    { g: 'Circle', items: [
      { id: 'circ', name: 'Circles', tile: 1, f: (n, e) => { const { p } = lattice(n, e); return { d: p.map(([x, y]) => ci(x, y, 0.5 / n)).join(''), p }; } },
      { id: 'circh', name: 'Packed circles', tile: 1, f: (n, e) => { const p = hexCentres(n, e); return { d: p.map(([x, y]) => ci(x, y, 0.5 / n)).join(''), p }; } },
      { id: 'life', name: 'Flower pattern', tile: 1, f: (n, e) => { const p = hexCentres(n, e); return { d: p.map(([x, y]) => ci(x, y, 1 / n)).join(''), p }; } },
      { id: 'circd', name: 'Circles with diagonals', tile: 1, f: (n, e) => { const v = gridById('dia').f(n, e); return { d: v.d + v.p.map(([x, y]) => ci(x, y, 0.5 / n)).join(''), p: v.p }; } },
      { id: 'lap', name: 'Overlapping circles', tile: 1, f: (n, e) => { const { p } = lattice(n, e); return { d: p.map(([x, y]) => ci(x, y, 1 / n)).join(''), p }; } },
      { id: 'ring', name: 'Rings', f: (n) => { let d = ln(-0.5, 0, 0.5, 0) + ln(0, -0.5, 0, 0.5); const p = [[0, 0]]; for (let i = 1; i <= n; i++) { const r = i / n / 2; d += ci(0, 0, r); p.push([r, 0], [-r, 0], [0, r], [0, -r]); } return { d, p }; } },
      { id: 'flower', name: 'Circles in a ring', f: (n) => { let d = ci(0, 0, 0.5) + ci(0, 0, 0.25); const p = [[0, 0]]; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, x = Math.sin(a) / 4, y = -Math.cos(a) / 4; d += ci(x, y, 0.25); p.push([x, y], [2 * x, 2 * y]); } return { d, p }; } }] },
    { g: 'Radial', items: [
      { id: 'ray', name: 'Spokes', f: (n) => { let d = ci(0, 0, 0.5); const p = [[0, 0]]; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; d += ln(0, 0, Math.sin(a) / 2, -Math.cos(a) / 2); p.push([Math.sin(a) / 2, -Math.cos(a) / 2]); } return { d, p }; } },
      { id: 'web', name: 'Spokes and rings', f: (n) => { let d = ''; const p = [[0, 0]]; for (let r = 1; r <= 4; r++) d += ci(0, 0, r / 8); for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; d += ln(0, 0, Math.sin(a) / 2, -Math.cos(a) / 2); for (let r = 1; r <= 4; r++) p.push([Math.sin(a) * r / 8, -Math.cos(a) * r / 8]); } return { d, p }; } },
      { id: 'star', name: 'Spokes in a square', f: (n) => { let d = 'M-.5 -.5h1v1h-1Z'; const p = [[0, 0]]; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, x = Math.sin(a), y = -Math.cos(a), k = 0.5 / Math.max(Math.abs(x), Math.abs(y)); d += ln(0, 0, x * k, y * k); p.push([x * k, y * k]); } return { d, p }; } },
      { id: 'nest', name: 'Nested squares', f: (n) => { let d = ''; const p = [[0, 0]], m = Math.ceil(n / 2); for (let i = 1; i <= m; i++) { const h = i / m / 2; d += `M${-h} ${-h}h${2 * h}v${2 * h}h${-2 * h}Z`; p.push([-h, -h], [h, -h], [h, h], [-h, h], [h, 0], [-h, 0], [0, h], [0, -h]); } return { d: d + ln(-0.5, -0.5, 0.5, 0.5) + ln(-0.5, 0.5, 0.5, -0.5), p }; } },
      { id: 'poly', name: 'Polygon in a circle', f: (n) => { let d = ci(0, 0, 0.5); const p = [[0, 0]]; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, b = a + 2 * Math.PI / n, c = a + 4 * Math.PI / n; d += ln(Math.sin(a) / 2, -Math.cos(a) / 2, Math.sin(b) / 2, -Math.cos(b) / 2) + ln(Math.sin(a) / 2, -Math.cos(a) / 2, Math.sin(c) / 2, -Math.cos(c) / 2); p.push([Math.sin(a) / 2, -Math.cos(a) / 2]); } return { d, p }; } }] },
    { g: 'Proportion', items: [
      { id: 'third', name: 'Thirds', fixed: 1, f: () => { const q = [-0.5, -1 / 6, 1 / 6, 0.5]; let d = ''; const p = []; q.forEach((v) => { d += ln(v, -0.5, v, 0.5) + ln(-0.5, v, 0.5, v); q.forEach((w) => p.push([v, w])); }); return { d, p }; } },
      { id: 'phi', name: 'Golden sections', fixed: 1, f: () => { const q = [-0.5, -0.118034, 0.118034, 0.5]; let d = ''; const p = []; q.forEach((v) => { d += ln(v, -0.5, v, 0.5) + ln(-0.5, v, 0.5, v); q.forEach((w) => p.push([v, w])); }); return { d: d + ln(-0.5, -0.5, 0.5, 0.5) + ln(-0.5, 0.5, 0.5, -0.5), p }; } },
      { id: 'gold', name: 'Golden spiral', fixed: 1, f: () => { let x = -0.809017, y = -0.5, w = 1.618034, h = 1, d = `M${x} ${y}h${w}v${h}h${-w}Z`, a = ''; const p = []; for (let i = 0; i < 9; i++) { const k = i % 4; p.push([x, y], [x + w, y], [x, y + h], [x + w, y + h]); if (k === 0) { a += `M${x} ${y + h}A${h} ${h} 0 0 1 ${x + h} ${y}`; d += ln(x + h, y, x + h, y + h); x += h; w -= h; } else if (k === 1) { a += `M${x} ${y}A${w} ${w} 0 0 1 ${x + w} ${y + w}`; d += ln(x, y + w, x + w, y + w); y += w; h -= w; } else if (k === 2) { a += `M${x + w} ${y}A${h} ${h} 0 0 1 ${x + w - h} ${y + h}`; d += ln(x + w - h, y, x + w - h, y + h); w -= h; } else { a += `M${x + w} ${y + h}A${w} ${w} 0 0 1 ${x} ${y + h - w}`; d += ln(x, y + h - w, x + w, y + h - w); h -= w; } } return { d: d + a, p }; } },
      { id: 'goldc', name: 'Golden circles', fixed: 1, f: () => { let d = ln(-0.5, 0, 0.5, 0) + ln(0, -0.5, 0, 0.5), r = 0.5; const p = [[0, 0]]; for (let i = 0; i < 6; i++) { d += ci(0, 0, r); p.push([r, 0], [-r, 0], [0, r], [0, -r]); r /= 1.618034; } return { d, p }; } },
      { id: 'silver', name: 'Silver rectangle', fixed: 1, f: () => { let x = -0.7071, y = -0.5, w = 1.4142, h = 1, d = `M${x} ${y}h${w}v${h}h${-w}Z` + ln(x, y + h, x + w, y); const p = []; for (let i = 0; i < 6; i++) { p.push([x, y], [x + w, y], [x, y + h], [x + w, y + h]); if (w > h) { w /= 2; d += ln(x + w, y, x + w, y + h); x += w; } else { h /= 2; d += ln(x, y + h, x + w, y + h); y += h; } d += ln(x, y + h, x + w, y); } return { d, p }; } }] },
  ];
  const gridById = (id) => { for (const s of GRIDS) for (const i of s.items) if (i.id === id) return i; return GRIDS[0].items[0]; };

  /* ---------------------------------------------------------------- variations */
  function nearDraft(s) {   // two offset squares, or a framed square with a cut: never offered
    const R = s.layers.filter((l) => l.t === 'rect' && l.rep === 'none' && l.rot % 90 === 0 && !l.sk);
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const a = R[i], b = R[j], dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
      const square = (l) => l.w / l.h > 0.7 && l.w / l.h < 1.43;
      if (square(a) && square(b) && dx > 0.5 && dy > 0.5) return true;
      if (dx < 0.5 && dy < 0.5 && b.op === 'subtract' && s.cutOn) return true;
    }
    return false;
  }
  function mask(d) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.setTransform(0.064, 0, 0, 0.064, 32, 32); x.fill(new Path2D(d), 'evenodd');
    const p = x.getImageData(0, 0, 64, 64).data, o = []; for (let i = 3; i < p.length; i += 4) o.push(p[i] > 127 ? 1 : 0); return o;
  }
  function alike(a, b) { let n = 0, u = 0; for (let i = 0; i < a.length; i++) { n += a[i] & b[i]; u += a[i] | b[i]; } return u ? n / u : 1; }
  function mutate(s, i) {
    const v = clone(s), R = Math.random, pick = (a) => a[Math.floor(R() * a.length)], ch = chain(v);
    if (ch) {
      const gaps = ch.map((q, j) => (j ? q.l - ch[j - 1].r : 0)), base = Math.max(gaps[1], 12) * pick([0.5, 1, 1, 1.8]);
      const order = ch.map((q) => q.i), bottom = Math.max(...v.layers.map((l) => l.y * U.pos + l.h * U.size / 2));
      const kind = i % 5, lean = pick([-12, -20, -28, 12, 20, 28]), scale = pick([[0.6, 1, 1.5], [1.6, 1, 0.6], [0.7, 0.7, 0.7], [1.4, 1.4, 1.4]]);
      if (kind === 0 || kind === 3) v.layers.forEach((l) => { if (l.t !== 'circle') l.sk = lean; });
      if (kind === 1 || kind === 3) order.forEach((q, j) => { const l = v.layers[q], m = scale[j % 3]; if (l.t === 'circle') { const f = Math.min(m, 1.4); l.w *= f; l.h *= f; } else l.w *= m; });
      if (kind === 2) order.reverse();
      if (kind === 2 || kind === 4) { const r = pick([0, 30, 100]); v.layers.forEach((l) => { if (l.t !== 'circle') l.r = r; }); }
      if (kind === 4) { const hs = v.layers.map((l) => l.h); v.layers.forEach((l, j) => { if (l.t !== 'circle') l.h = hs[0] * pick([0.5, 0.75, 1, 1]); }); }
      let x = 0;
      order.forEach((q, j) => { const l = v.layers[q], w = l.w * U.size, ln2 = Math.tan(l.sk * Math.PI / 180) * l.h * U.size / 2; if (j) x += base; l.x = (x + w / 2 - ln2) / U.pos; l.y = (bottom - l.h * U.size / 2) / U.pos; x += w; });
    } else {
      const big = () => pick([0.7, 0.8, 1.2, 1.35]);
      v.layers.forEach((l, j) => { if (l.rep !== 'none' && R() < 0.8) l.repN = Math.max(2, l.repN + pick([-2, -1, 1, 2, 3])); if (j && R() < 0.6) { const f = big(); l.w *= f; l.h *= f; } });
      const l = pick(v.layers);
      const k = i % 5;
      if (k === 0) l.t = pick(['rect', 'circle', 'poly'].filter((t) => t !== l.t));
      if (k === 1) { if (v.sym === 'rot') v.symN = pick([3, 4, 5, 8]); else v.fRot += pick([45, 90, 30]); }
      if (k === 2) v.round = pick([4, 8, 14]);
      if (k === 3) v.layers.forEach((q) => { if (q.t === 'rect') q.r = q.r > 50 ? 0 : 100; if (q.t === 'poly') q.n = pick([3, 5, 8]); });
      if (k === 4) { v.cutOn = v.cutOn ? 0 : 1; v.cutM = 'parallel'; v.cutN = pick([1, 2, 3]); v.cutA = pick([0, 45, 90, 135]); v.cutW = 9; v.cutP = 0; }
    }
    return v;
  }
  function usable(v) {
    if (nearDraft(v) || twoSquares(v)) return false;
    const g = compose(v);
    return !(g.empty || Math.max(g.bounds.w, g.bounds.h) < 200 || Math.min(g.bounds.w, g.bounds.h) < 90 || (g.d.match(/M/gi) || []).length > 40);
  }
  function variations(s, want) {
    const out = [], seen = [mask(compose(s).d)];
    for (let i = 0; i < 80 && out.length < want; i++) {
      const v = mutate(s, i);
      if (!usable(v)) continue;
      const g = compose(v);
      const m = mask(g.d);
      if (seen.some((q) => alike(q, m) > 0.86)) continue;
      seen.push(m); out.push(v);
    }
    return out;
  }

  /* ---------------------------------------------------------------- measuring drawn shapes */
  function raster(d, b, rule, px) {
    const k = px / Math.max(b.w, b.h, 1e-6), w = Math.ceil(b.w * k) + 4, h = Math.ceil(b.h * k) + 4;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.setTransform(k, 0, 0, k, 2 - b.x * k, 2 - b.y * k); x.fill(new Path2D(d), rule);
    const p = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
    for (let i = 0; i < m.length; i++) m[i] = p[i * 4 + 3] > 127 ? 1 : 0;
    return { m, w, h, k };
  }
  const memo = (fn) => { const c = new Map(); return (key, ...a) => { if (!c.has(key)) { if (c.size > 60) c.clear(); c.set(key, fn(key, ...a)); } return c.get(key); }; };
  // Balance point, as a fraction of the box.
  const centroid = memo((d, b, rule) => {
    const r = raster(d, b, rule, 200); let n = 0, sx = 0, sy = 0;
    for (let y = 0, i = 0; y < r.h; y++) for (let x = 0; x < r.w; x++, i++) if (r.m[i]) { n++; sx += x + 0.5; sy += y + 0.5; }
    return n ? { x: (sx / n - 2) / r.k / b.w, y: (sy / n - 2) / r.k / b.h } : { x: 0.5, y: 0.5 };
  });
  // Squared distance to the nearest cell where src is 0 (Felzenszwalb and Huttenlocher).
  function distance(src, w, h) {
    const INF = 1e12, f = new Float64Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
    for (let i = 0; i < f.length; i++) f[i] = src[i] ? INF : 0;
    const run = (o, st, len) => {
      for (let i = 0; i < len; i++) g[i] = f[o + i * st];
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < len; q++) {
        let s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      for (let q = 0, j = 0; q < len; q++) { while (z[j + 1] < q) j++; f[o + q * st] = (q - v[j]) * (q - v[j]) + g[v[j]]; }
    };
    for (let x = 0; x < w; x++) run(x, w, h);
    for (let y = 0; y < h; y++) run(y * w, 1, w);
    return f;
  }
  // Thickness of the thinnest part: the widest round brush that can still paint the shape (97% of it).
  const thinnest = memo((d, b, rule) => {
    const r = raster(d, b, rule, 520), total = r.m.reduce((a, q) => a + q, 0); if (!total) return 0;
    const D = distance(r.m, r.w, r.h);
    const keeps = (rad) => {
      const far = new Uint8Array(r.m.length); for (let i = 0; i < far.length; i++) far[i] = D[i] >= rad * rad ? 0 : 1;
      const E2 = distance(far, r.w, r.h); let n = 0; for (let i = 0; i < E2.length; i++) if (r.m[i] && E2[i] <= rad * rad) n++;
      return n / total >= 0.97;
    };
    let lo = 0.5, hi = Math.min(r.w, r.h) / 2; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (keeps(m)) lo = m; else hi = m; }
    return 2 * lo / r.k;
  });
  // Every straight edge of an outline once, as a point and a direction.
  const edges = memo((d, min) => {
    const out = [], seen = new Set(); if (!d) return out;
    const item = new window.paper.CompoundPath({ pathData: d, insert: false });
    (item.children || []).forEach((p) => p.curves.forEach((c) => {
      const len = c.length; if (len < min || !c.isStraight()) return;
      const t = c.point2.subtract(c.point1).normalize(); let a = Math.round(Math.atan2(t.y, t.x) * 180 / Math.PI); a = (a + 180) % 180;
      const key = a + '/' + Math.round((c.point1.x * -t.y + c.point1.y * t.x) * (Math.atan2(t.y, t.x) < 0 ? -1 : 1) / 2);
      if (!seen.has(key)) { seen.add(key); out.push({ x: c.point1.x, y: c.point1.y, dx: t.x, dy: t.y, len }); }
    }));
    return out.sort((p, q) => q.len - p.len).slice(0, 36);
  });

  /* Smallest size the logo still holds: thinnest part at least 1 px / 0.2 mm, letters at least 5 px / 1.2 mm. */
  function minimum(S) {
    const L = lockup(S), g = compose(S.icon), W = word(S.name), hs = [];
    const bx = { x: 0, y: W.y1, w: W.w, h: W.y2 - W.y1 };
    let px = 8, mm = 2;
    if (L.show.icon) { const t = thinnest(g.d, g.bounds, 'evenodd') * L.k / L.ink.h; hs.push(t); }
    if (L.show.name) { hs.push(thinnest(W.d, bx, 'nonzero') * L.ns / L.ink.h); const l = Math.min(...W.lines.map((q) => q.h)) * L.ns / L.ink.h; px = Math.max(px, 5 / l); mm = Math.max(mm, 1.2 / l); }
    const t = Math.max(Math.min(...hs), 1e-4);
    return { px: Math.ceil(Math.max(px, 1 / t)), mm: Math.ceil(Math.max(mm, 0.2 / t) * 2) / 2 };
  }

  /* ---------------------------------------------------------------- colour */
  function hsl(h, s, l) { const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // Eight readable colour sets. Icon at least 3:1 on its background, name at least 4.5:1.
  function combos(kind, lock, now, n) {
    const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)], out = [], r = (a, b) => a + R() * (b - a);
    for (let i = 0; i < 1500 && out.length < n; i++) {
      const k = kind === 'any' ? pick(['white', 'pale', 'vivid', 'dark']) : kind, h = r(0, 360);
      const bg = lock.bg ? now.bg : { white: '#ffffff', pale: hsl(h, r(0.35, 0.8), r(0.9, 0.95)), vivid: hsl(h, r(0.65, 0.95), r(0.42, 0.68)), dark: hsl(h, r(0.3, 0.7), r(0.09, 0.18)) }[k];
      const light = lum(bg) < 0.3, ih = h + pick([0, 25, -25, 150, 180, 210]);
      const icon = lock.icon ? now.icon : pick([hsl((ih + 720) % 360, r(0.6, 0.95), light ? r(0.6, 0.85) : r(0.25, 0.55)), light ? '#ffffff' : '#111214']);
      const name = lock.name ? now.name : pick([light ? '#ffffff' : '#111214', light ? '#ffffff' : '#111214', icon]);
      if (contrast(bg, icon) < 3 || contrast(bg, name) < 4.5) continue;
      if (kind === 'any' && out.filter((o) => o.k === k).length > n / 4) continue;
      if (!lock.icon && icon === '#111214' && out.some((o) => o.icon === icon)) continue;
      if (out.some((o) => o.bg === bg && o.icon === icon && o.name === name)) continue;
      out.push({ k, bg, icon, name });
    }
    return out.map((o) => ({ bg: o.bg, icon: o.icon, name: o.name }));
  }

  /* ---------------------------------------------------------------- random icon + older links */
  const LEGACY = { aT: 'rect', aN: 6, aW: 70, aH: 70, aR: 20, aRot: 0, aSk: 0, aX: 0, aY: 0, bT: 'rect', bN: 6, bS: 60, bH: 100, bR: 20, bX: 0, bY: 0, bRot: 0, bSk: 0, rep: 'none', repN: 4, repG: 120, op: 'subtract', mir: 'none', cutOn: 0, cutM: 'parallel', cutN: 1, cutA: 45, cutW: 12, cutP: 0, cutG: 40, fRot: 0 };
  function fromLegacy(v) {        // v0.4 and earlier: two shapes, A and B
    v = Object.assign({}, LEGACY, v);
    const A = { t: v.aT, n: v.aN, w: v.aW, h: v.aH, r: v.aR, rot: v.aRot, sk: v.aSk, x: v.aX, y: v.aY };
    const B = { t: v.bT, n: v.bN, r: v.bR, rot: v.bRot, sk: v.bSk, w: v.aW * v.bS / 100, h: v.aH * (v.bS / 100) * (v.bH / 100), x: v.aX + (v.bX / 100) * v.aW * U.size / U.pos, y: v.aY + (v.bY / 100) * v.aH * U.size / U.pos, op: v.op, rep: v.rep, repN: v.repN, repG: v.repG };
    return form([A, B], { sym: ['x', 'y', 'xy'].includes(v.mir) ? v.mir : 'none', cutOn: v.cutOn, cutM: v.cutM, cutN: v.cutN, cutA: v.cutA, cutW: v.cutW, cutP: v.cutP, cutG: v.cutG, fRot: v.fRot });
  }
  function twoSquares(s) {
    if (s.layers.length !== 2 || s.sym !== 'none') return false; const [a, b] = s.layers;
    if (a.t !== 'rect' || b.t !== 'rect' || a.rep !== 'none' || b.rep !== 'none' || a.rot % 90 || b.rot % 90 || a.sk || b.sk) return false;
    return Math.abs(b.x - a.x) > 0.5 && Math.abs(b.y - a.y) > 0.5 && b.op !== 'intersect';
  }
  function randomIcon() {
    const rnd = Math.random, pick = (a) => a[Math.floor(rnd() * a.length)], R = (lo, hi, st) => Math.round((lo + rnd() * (hi - lo)) / (st || 1)) * (st || 1);
    for (let tries = 0; tries < 60; tries++) {
      if (rnd() < 0.3) { const v = mutate(mutate(pick(STARTS).v, R(0, 4)), R(0, 4)); if (usable(v)) return v; continue; }
      const v = { aT: pick(['rect', 'rect', 'circle', 'poly']), aN: pick([3, 5, 6, 8]), aW: R(60, 86, 2), aR: pick([0, 8, 20, 35, 60, 100]), aRot: pick([0, 0, 0, 15, 30, 45]), aSk: rnd() < 0.2 ? pick([-30, -20, 20, 30]) : 0, bT: pick(['rect', 'circle', 'circle', 'poly']), bN: pick([3, 4, 5, 6]), bR: pick([0, 20, 50, 100]), bRot: pick([0, 0, 30, 45, 90]), rep: pick(['none', 'none', 'radial', 'radial', 'row', 'grid']) };
      v.aH = rnd() < 0.75 ? v.aW : R(40, 90, 2);
      if (v.rep === 'radial') { v.repN = pick([3, 4, 5, 6, 8]); v.bS = R(25, 60, 5); v.bY = -R(30, 70, 5); } else if (v.rep === 'row') { v.repN = pick([2, 3, 4]); v.bS = R(15, 35, 5); v.repG = R(130, 200, 10); } else if (v.rep === 'grid') { v.repN = pick([2, 3]); v.bS = R(14, 26, 2); v.repG = R(140, 200, 10); } else { v.bS = R(40, 100, 5); const ax = pick(['x', 'y', 'd', 'c']), d = R(20, 60, 5) * (rnd() < 0.5 ? -1 : 1); v.bX = ax === 'x' || ax === 'd' ? d : 0; v.bY = ax === 'y' || ax === 'd' ? d : 0; }
      v.op = pick(['subtract', 'subtract', 'exclude', 'union', 'intersect']); v.mir = v.rep === 'none' && rnd() < 0.3 ? pick(['x', 'y', 'xy']) : 'none';
      v.cutOn = rnd() < 0.4 ? 1 : 0; v.cutM = rnd() < 0.6 ? 'parallel' : 'radial'; v.cutN = v.cutM === 'parallel' ? pick([1, 1, 2, 3, 5]) : pick([2, 3, 4, 6]); v.cutA = pick([0, 30, 45, 60, 90, 135]); v.cutW = R(5, 14); v.cutG = R(30, 60, 5);
      const s = fromLegacy(v);
      if (s.sym === 'none' && v.rep === 'none' && rnd() < 0.25) { s.sym = 'rot'; s.symN = pick([2, 3, 4, 5, 6]); }
      if (rnd() < 0.35) s.round = pick([4, 6, 8, 12]);
      if (usable(s)) return s;
    }
    return clone(pick(STARTS).v);
  }

  /* Anything that arrives from a link or from storage is rebuilt field by field. */
  const isHex = (c) => /^#[0-9a-f]{6}$/.test(c), oneOf = (v, a, d) => (a.includes(v) ? v : d);
  const N = (v, d, lo, hi) => { v = typeof v === 'boolean' ? +v : Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  function cleanIcon(v) {
    if (!v || !Array.isArray(v.layers) || !v.layers.length) return clone(STARTS[0].v);
    const o = { layers: [] };
    Object.keys(FORM).forEach((k) => { o[k] = typeof FORM[k] === 'number' ? N(v[k], FORM[k], -1000, 1000) : v[k]; });
    o.sym = oneOf(v.sym, ['none', 'x', 'y', 'xy', 'rot'], 'none'); o.cutM = oneOf(v.cutM, ['parallel', 'radial'], 'parallel');
    v.layers.slice(0, 6).forEach((l) => {
      const q = {}; Object.keys(LAYER).forEach((k) => { q[k] = typeof LAYER[k] === 'number' ? N(l && l[k], LAYER[k], -1000, 1000) : l && l[k]; });
      q.t = oneOf(q.t, ['rect', 'circle', 'poly'], 'rect'); q.op = oneOf(q.op, ['union', 'subtract', 'intersect', 'exclude'], 'union'); q.rep = oneOf(q.rep, ['none', 'radial', 'row', 'grid'], 'none');
      q.w = Math.max(q.w, 0.5); q.h = Math.max(q.h, 0.5); q.sk = N(q.sk, 0, -75, 75); o.layers.push(q);
    });
    return o;
  }
  const fresh = () => ({
    icon: clone(STARTS[0].v),
    name: { text: 'Tidewell', cs: 'typed', font: 'Geist', w: 600, track: 0, sp: 'font', nudge: {}, wd: 100, fit: 0, lead: 12 },
    logo: { arr: 'side', side: { size: 0.62, gap: 0.3, al: 'b' }, stack: { size: 0, gap: 0.22, al: 'b' }, free: { size: 0.3, x: 1.2, y: 0 }, clear: 0.5, sides: 'icon' },
    col: { bg: '#ffffff', icon: '#111214', name: '#111214' },
  });
  function clean(v) {
    const o = fresh(); if (!v || typeof v !== 'object') return o;
    o.icon = cleanIcon(v.icon); const n = v.name || {}, l = v.logo || {}, c = v.col || {};
    o.name = { text: String(n.text == null ? 'Tidewell' : n.text).replace(/\r/g, '').split('\n').slice(0, 3).join('\n').slice(0, 40), wd: N(n.wd, 100, 62, 125), fit: n.fit ? 1 : 0, lead: N(n.lead, 12, -20, 120), cs: oneOf(n.cs, ['typed', 'low', 'up'], 'typed'), font: families().includes(n.font) ? n.font : 'Geist', w: N(n.w, 600, 100, 900), track: N(n.track, 0, -30, 200), sp: oneOf(n.sp, ['font', 'even', 'tight'], 'font'), nudge: {} };
    Object.keys(n.nudge || {}).slice(0, 40).forEach((k) => { if (/^\d{1,2}$/.test(k)) o.name.nudge[k] = N(n.nudge[k], 0, -200, 500); });
    o.logo.arr = oneOf(l.arr, ['all', 'side', 'stack', 'free', 'icon', 'name'], 'side'); o.logo.clear = N(l.clear, 0.5, 0, 2); o.logo.sides = oneOf(l.sides, ['icon', 'even'], 'icon');
    ['side', 'stack'].forEach((k) => { const q = l[k] || {}; o.logo[k] = { size: N(q.size, o.logo[k].size, 0, 4), gap: N(q.gap, o.logo[k].gap, 0, 3), al: oneOf(q.al, ['a', 'b', 'v', 'c'], 'b') }; });
    const f = l.free || {}; o.logo.free = { size: N(f.size, 0.3, 0.05, 4), x: N(f.x, 1.2, -20, 20), y: N(f.y, 0, -20, 20) };
    ['bg', 'icon', 'name'].forEach((k) => { if (isHex(c[k])) o.col[k] = c[k]; });
    if (v.brand && window.Brand) o.brand = window.Brand.clean(v.brand, o);
    return o;
  }

  window.Core = { U, layer, clone, STARTS, compose, chain, setChainWidth, setChainGap, hooks, families, weights, hasWidth, nearWeight, loadFont, addFont, fontSrc, word, cased, lockup, stackSize, paint, svg, GRIDS, gridById, variations, usable, nearDraft, randomIcon, edges, minimum, combos, contrast, fresh, clean, cleanIcon, fromLegacy, LEGACY };
})();
