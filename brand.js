/* Form Lab brand pages: one font, one palette and one grid, laid out as real pages. No interface here.
   A page is plain HTML with every part placed on the grid, so it prints as sharp text and shapes. */
(function () {
  'use strict';
  const C = window.Core;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // The short side is always 1100, so type sizes mean the same on every page size.
  const SIZES = {
    tabloid: ['17 x 11 in', 1700, 1100, 17, 11], wide: ['Slide 16:9', 1956, 1100, 13.333, 7.5], a4: ['A4', 1556, 1100, 11.693, 8.268],
    letterp: ['Letter, tall', 1100, 1424, 8.5, 11], a4p: ['A4, tall', 1100, 1556, 8.268, 11.693], square: ['Square', 1100, 1100, 10, 10],
  };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const on = (bg, pal) => { const w = C.contrast(bg, '#ffffff'), k = C.contrast(bg, pal.ink); return w >= 4.5 || w >= k ? '#ffffff' : pal.ink; };
  const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
  const face = (f) => 'FL ' + f;

  /* ------------------------------------------------------------ measuring */
  const mc = document.createElement('canvas').getContext('2d');
  function fit(text, f, w, maxW, maxH, lh, most) {      // largest size that keeps every line inside the box
    const lines = text.split('\n'); mc.font = `${w} 100px "${face(f)}"`;
    const wide = Math.max(1, ...lines.map((l) => mc.measureText(l).width * 0.97));
    return Math.min(most || 999, maxW / wide * 100, maxH / (lines.length * lh));
  }

  /* ------------------------------------------------------------ one page */
  function page(p, b, o) {
    o = o || {};
    const [, W, H] = SIZES[b.size] || SIZES.tabloid, g = b.grid, tall = W <= H, pal = b.pal, white = '#ffffff';
    const cw = (W - 2 * g.m - (g.c - 1) * g.g) / g.c, rh = (H - 2 * g.m - (g.r - 1) * g.g) / g.r;
    // Boxes are asked for in twelfths across and eighths down, then moved to the nearest line of the real grid.
    const cl = (t) => Math.round(t / 12 * g.c), rl = (t) => Math.round(t / 8 * g.r);
    const G = (x0, y0, x1, y1) => { const a = cl(x0), c = Math.max(cl(x1), a + 1), d = rl(y0), e = Math.max(rl(y1), d + 1); return { x: g.m + a * (cw + g.g), y: g.m + d * (rh + g.g), w: (c - a) * (cw + g.g) - g.g, h: (e - d) * (rh + g.g) - g.g }; };
    const hw = b.hw, bw = 400, out = [], tones = { paper: white, soft: pal.soft, main: pal.main, ink: pal.ink };
    let bg = white, fg = pal.ink, mut = '';
    const tone = (t) => { bg = tones[t] || white; fg = on(bg, pal); mut = mix(fg, bg, 0.32); if (C.contrast(mut, bg) < 4.5) mut = fg; };
    const box = (r, css, inner) => { out.push(`<div style="left:${r.x.toFixed(1)}px;top:${r.y.toFixed(1)}px;width:${r.w.toFixed(1)}px;height:${r.h.toFixed(1)}px;${css || ''}">${inner || ''}</div>`); };
    const txt = (r, t, size, w, col, lh, css) => box(r, `font-size:${size.toFixed(1)}px;font-weight:${w};color:${col};line-height:${lh};${size > 40 ? 'letter-spacing:-.025em;' : ''}white-space:pre-line;${css || ''}`, esc(t));
    const hf = b.hf || b.font, caps = !!b.caps, up = (t) => (caps ? String(t).toUpperCase() : String(t)), LH = caps ? 0.83 : 0.95, FF = `font-family:'${face(hf)}','${face(b.font)}',sans-serif;`, TR = caps ? 'letter-spacing:-.012em;' : '';
    // Titles: the first letter stands exactly on the column line and, in capitals, its top on the row line.
    const title = (r, t, z, col, lh, css) => {
      mc.font = `${hw} ${z}px "${face(hf)}"`; const a = mc.measureText(t[0] || 'H'), m = mc.measureText('H'), base = z * lh / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2, dy = caps ? base - m.actualBoundingBoxAscent : 0, n = t.split('\n').length;
      txt({ ...r, x: r.x + a.actualBoundingBoxLeft, y: r.y - dy }, t, z, hw, col || fg, lh, 'white-space:pre;' + FF + TR + (css || '')); return caps ? z * lh * (n - 1) + m.actualBoundingBoxAscent : z * lh * n;
    };
    const big = (r, t, most, col, css) => { t = up(t); return title(r, t, fit(t, hf, hw, r.w, r.h, LH, most), col, LH, css); };
    const photo = (r, src, css) => box(r, `overflow:hidden;background:${mix(pal.soft, pal.ink, 0.06)};${css || ''}`, src ? `<img src="${src}" alt="" style="object-position:${p.px == null ? 50 : p.px}% ${p.py == null ? 50 : p.py}%">` : `<span class="none" style="color:${mix(pal.ink, pal.soft, 0.3)}">Add a photo</span>`);
    const logo = (r, col, arr, pos) => box(r, `color:${col}`, o.logo(arr || 'logo', pos || 'xMinYMid'));
    const notes = (r, t, col, m, across) => {
      const q = (t || '').split(/\n\s*\n/).filter((x) => x.trim()).map((x) => { const i = x.indexOf('\n'); return i < 0 ? [x, ''] : [x.slice(0, i), x.slice(i + 1)]; });
      box(r, `display:grid;gap:26px ${g.g * 2}px;align-content:start;${across ? `grid-template-columns:repeat(${Math.max(q.length, 1)},1fr);` : ''}`, q.map(([h, x]) => `<p style="color:${m}"><b style="color:${col}">${esc(h)}</b>${esc(x)}</p>`).join(''));
    };
    const head = (logoCol) => {        // the same top line on every inside page
      const y = g.m - 6; logo({ x: g.m, y, w: 300, h: 44 }, logoCol || fg);
      const r = G(tall ? 7 : 9, 0, 12, 1); txt({ x: r.x, y: y + 2, w: r.w - 60, h: 40 }, b.doc || '', 15, 500, fg, 1.35); txt({ x: W - g.m - 60, y: y + 2, w: 60, h: 20 }, o.no ? String(o.no).padStart(2, '0') : '', 15, 500, fg, 1.35, 'text-align:right');
      if (p.foot) txt({ x: g.m, y: H - g.m - 14, w: W - 2 * g.m, h: 18 }, p.foot, 13, 400, mut, 1.2);
    };
    const v = p.v || 0, T = p.title || '', bot = p.foot ? 34 : 0;
    const P = {
      cover() {
        const src = p.img;
        if (v === 1) {                 // photo on one side, name on the other
          tone(p.tone || 'main'); const a = G(0, 0, tall ? 12 : 5, 8), split = tall ? H * 0.56 : a.x + a.w + g.g;
          photo(tall ? { x: 0, y: 0, w: W, h: split } : { x: split, y: 0, w: W - split, h: H }, src);
          const y = tall ? split + g.m : g.m, h = big({ x: a.x, y, w: a.w - 20, h: H * 0.42 }, T, 190);
          txt({ x: a.x, y: y + h + 28, w: a.w - 40, h: 90 }, p.sub, 24, 400, fg, 1.35); logo({ x: g.m, y: H - g.m - 64, w: a.w * 0.62, h: 64 }, fg);
          if (tall) txt({ x: W / 2, y: H - g.m - 36, w: W / 2 - g.m, h: 36 }, p.date, 15, 500, fg, 1.35, 'text-align:right');
        } else if (v === 2) {          // photo above, colour below
          tone(p.tone || 'main'); const y = H * 0.63; photo({ x: 0, y: 0, w: W, h: y }, src); const a = G(0, 0, tall ? 12 : 8, 8);
          const h = big({ x: a.x, y: y + g.m * 0.8, w: a.w, h: H * (tall ? 0.16 : 0.27) }, T, 170); const r = G(tall ? 0 : 9, 0, 12, 8);
          if (tall) txt({ x: a.x, y: y + g.m * 0.8 + h + 22, w: a.w, h: 60 }, p.sub, 22, 400, fg, 1.35); else txt({ x: r.x, y: y + g.m * 0.8 + 4, w: r.w, h: 100 }, p.sub, 21, 400, fg, 1.4);
          logo({ x: r.x, y: H - g.m - 58, w: Math.min(r.w, 330), h: 58 }, fg);
        } else if (v === 3) {          // the icon, growing across the page
          tone(p.tone || 'ink'); const r = G(tall ? 0 : 6, tall ? 4 : 0, 12, 8), nx = 6, cell = r.w / nx, ny = Math.max(1, Math.floor(r.h / cell));
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const s = cell * (0.1 + 0.78 * i / (nx - 1)); box({ x: r.x + (i + 0.5) * cell - s / 2, y: r.y + (r.h / ny) * (j + 0.5) - s / 2, w: s, h: s }, `color:${fg}`, o.logo('icon', 'xMidYMid')); }
          const a = G(0, 0, tall ? 12 : 6, 8), h = big({ x: a.x, y: g.m, w: a.w - 30, h: H * 0.4 }, T, 200); txt({ x: a.x, y: g.m + h + 28, w: a.w - 60, h: 90 }, p.sub, 24, 400, fg, 1.35);
          txt({ x: g.m, y: H - g.m - 20, w: 500, h: 20 }, p.date, 15, 500, fg, 1.35);
        } else {                       // type only
          tone(p.tone || 'main'); const h = big({ x: g.m, y: g.m - 8, w: W - 2 * g.m, h: H * 0.52 }, T, 330);
          txt({ x: g.m, y: g.m + h + 30, w: W * 0.6, h: 100 }, p.sub, 28, 400, fg, 1.35); logo({ x: g.m, y: H - g.m - 74, w: 420, h: 74 }, fg);
          const r = G(9, 0, 12, 8); txt({ x: r.x, y: H - g.m - 40, w: r.w, h: 40 }, p.date, 15, 500, fg, 1.35, 'display:flex;align-items:flex-end;justify-content:flex-end;');
        }
      },
      say() {
        tone(p.tone || (v === 1 ? 'main' : 'paper')); head(); const lh = caps ? 0.85 : 1.02, words = up(T).replace(/\n/g, ' ').split(' '), r = G(0, 1.2, 12, 6);
        let best = [T, 0]; if (T.includes('\n')) best = [up(T), fit(up(T), hf, hw, r.w, r.h, lh, caps ? 230 : 190)]; else for (let n = 1; n <= 6; n++) { const per = Math.ceil(T.length / n), ls = []; words.forEach((w) => { const l = ls.length - 1; if (l >= 0 && (ls[l] + ' ' + w).length <= per + 4) ls[l] += ' ' + w; else ls.push(w); }); const s = ls.join('\n'), z = fit(s, hf, hw, r.w, r.h, lh, caps ? 230 : 190); if (z > best[1]) best = [s, z]; }
        title(r, best[0], best[1], fg, lh); notes(G(0, tall ? 6 : 6.6, 12, 8), p.notes, fg, mut, true);
      },
      photo() {
        tone(p.tone || 'paper');
        if (v === 1) {                 // half the page, to the edge
          const a = tall ? { x: 0, y: 0, w: W, h: H * 0.55 } : { x: 0, y: 0, w: G(7, 0, 8, 1).x - g.g, h: H }; photo(a, p.img); const x = tall ? g.m : a.w + g.m * 0.8, y = tall ? a.h + g.m : g.m * 2.4, w = W - x - g.m;
          const h = big({ x, y, w, h: 170 }, T, 72); txt({ x, y: y + h + 18, w, h: 80 }, p.sub, 21, 400, fg, 1.4); notes({ x, y: y + h + 130, w: w * 0.86, h: 500 }, p.notes, fg, mut);
          if (!tall) { txt({ x, y: g.m - 4, w: w - 70, h: 20 }, b.doc || '', 15, 500, fg, 1.35); txt({ x: W - g.m - 60, y: g.m - 4, w: 60, h: 20 }, o.no ? String(o.no).padStart(2, '0') : '', 15, 500, fg, 1.35, 'text-align:right'); logo({ x, y: H - g.m - 44 - bot, w: 240, h: 44 }, fg); if (p.foot) txt({ x, y: H - g.m - 14, w, h: 18 }, p.foot, 13, 400, mut, 1.2); }
        } else if (v === 2) {          // wide photo, text in columns below
          head(); const a = G(0, 0.9, 12, 5.9); photo({ x: 0, y: a.y, w: W, h: a.h }, p.img); const y = a.y + a.h + 34, l = G(0, 0, tall ? 12 : 4, 1), r = G(tall ? 0 : 5, 0, 12, 1);
          const h = big({ x: l.x, y, w: l.w, h: 130 }, T, 60); if (!tall) txt({ x: l.x, y: y + h + 14, w: l.w, h: 70 }, p.sub, 18, 400, mut, 1.4); notes({ x: r.x, y: y + (tall ? h + 24 : 6), w: r.w, h: 200 }, p.notes, fg, mut, true);
        } else if (v === 3) {          // the photo is the page
          photo({ x: 0, y: 0, w: W, h: H }, p.img); const w = tall ? W : G(0, 0, 4.4, 8).w + g.m * 2; tone(p.tone || 'main'); box({ x: 0, y: H * 0.7, w, h: H * 0.3 }, `background:${bg}`);
          const h = big({ x: g.m, y: H * 0.7 + g.m * 0.8, w: w - 2 * g.m, h: H * 0.13 }, T, 72); txt({ x: g.m, y: H * 0.7 + g.m * 0.8 + h + 16, w: w - 2 * g.m, h: 80 }, p.sub, 19, 400, fg, 1.4); tone('paper');
        } else {                       // inside the margins, text on the left
          head(); const a = tall ? G(0, 1, 12, 5) : G(3.6, 0.9, 12, 8); a.h -= bot; photo(a, p.img); const l = tall ? G(0, 5, 12, 8) : G(0, 0.9, 3.4, 8), h = big({ x: l.x, y: l.y - 4, w: l.w, h: 190 }, T, 60);
          txt({ x: l.x, y: l.y + h + 14, w: l.w, h: 100 }, p.sub, 19, 400, fg, 1.42); notes({ x: l.x, y: l.y + h + (tall ? 80 : 160), w: l.w * (tall ? 1 : 0.92), h: 500 }, p.notes, fg, mut, tall);
        }
      },
      plan() {                         // a drawing with its facts
        tone(p.tone || 'paper'); head(); const side = v === 1 && !tall, l = side ? G(0, 0.9, 2.8, 8) : G(0, 0.9, tall ? 12 : 6, 2), h = big({ x: l.x, y: l.y - 4, w: l.w, h: side ? 200 : 74 }, T, 60);
        txt({ x: l.x, y: l.y + h + 12, w: l.w, h: 80 }, p.sub, 19, 400, fg, 1.42);
        const f = (p.facts || '').split('\n').filter(Boolean).map((x) => x.split(/\s*:\s*/)), cells = f.map(([a, c]) => `<p style="color:${mut}">${esc(a)}<b style="color:${fg};margin-top:3px">${esc(c || '')}</b></p>`).join('');
        const q = side ? { x: l.x, y: l.y + h + 130, w: l.w, h: 600 } : tall ? { x: g.m, y: H - g.m - 60 - bot, w: W - 2 * g.m, h: 60 } : { ...G(6, 0, 12, 1), y: l.y + 6, h: 70 };
        box(q, `display:grid;gap:18px ${g.g}px;align-content:start;${side ? '' : `grid-template-columns:repeat(${Math.max(1, f.length)},auto);justify-content:space-between;border-top:2px solid ${pal.main};padding-top:12px;`}`, cells);
        const a = side ? G(3, 0.9, 12, 8) : { x: g.m, y: l.y + 150, w: W - 2 * g.m, h: H - g.m - bot - l.y - 150 - (tall ? 90 : 0) }; if (side) a.h -= bot;
        box(a, `--ink:${pal.ink};--main:${pal.main};--soft:${pal.soft};--floor:${mix(pal.soft, white, 0.25)};--wet:${mix(pal.ink, white, 0.88)};--deck:${mix(pal.main, white, 0.55)};--fur:${mix(pal.main, white, 0.3)};--line:${mix(pal.ink, white, 0.42)};--green:${mix(pal.main, '#5d7a4a', 0.75)}`, p.svg || `<span class="none" style="color:${mut};background:${pal.soft}">Add a drawing</span>`);
      },
      logo() {
        tone('paper'); const a = tall ? H * 0.42 : H * 0.6; tone(p.tone || 'paper'); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); const r = G(tall ? 0 : 6, tall ? 1.6 : 0.9, 12, 2.2); txt(r, p.sub, 19, 400, fg, 1.42);
        const y0 = Math.max(G(0, tall ? 2.4 : 2, 12, 8).y, 0), ts = pal.main === pal.ink ? ['paper', 'soft', 'ink'] : ['paper', 'soft', 'main', 'ink'], n = tall ? (ts.length === 3 ? 1 : 2) : ts.length, hh = H - y0, big1 = v === 1;
        ts.forEach((t, i) => { const w = big1 ? (i ? W * 0.34 : W * 0.66) : W / n, x = big1 ? (i ? W * 0.66 : 0) : (i % n) * w, h = big1 ? (i ? hh / (ts.length - 1) : hh) : hh / (ts.length / n), y = y0 + (big1 ? (i ? (i - 1) * h : 0) : Math.floor(i / n) * h), c = tones[t]; box({ x, y, w: w + 0.6, h: h + 0.6 }, `background:${c};${t === 'paper' ? `border-top:1px solid ${mix(pal.ink, white, 0.85)}` : ''}`); box({ x: x + w * 0.17, y: y + h * 0.25, w: w * 0.66, h: h * 0.5 }, `color:${on(c, pal) === white ? white : pal.logo || pal.ink}`, o.logo(p.icon ? 'icon' : 'logo', 'xMidYMid')); });
      },
      space() {
        tone(p.tone || 'paper'); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); txt(G(tall ? 0 : 6, tall ? 1.6 : 0.9, 12, 2.2), p.sub, 19, 400, fg, 1.42);
        const a = G(0, 2.4, tall ? 12 : 7.4, 8), q = o.ratio || 3, lw = Math.min(a.w * 0.66, a.h * 0.5 * q), lh = lw / q, m = lh / 2, x = a.x + (a.w - lw) / 2, y = a.y + (a.h - lh) / 2, c = mix(pal.main, white, 0.78);
        box({ x: x - m, y: y - m, w: lw + 2 * m, h: lh + 2 * m }, `background:${c}`); box({ x, y, w: lw, h: lh }, `color:${on(c, pal)}`, o.logo('logo', 'xMidYMid'));
        // a line from the logo to the edge of its space on each side
        [[x + lw / 2, y - m, 0, 1], [x + lw / 2, y + lh, 0, 1], [x - m, y + lh / 2, 1, 0], [x + lw, y + lh / 2, 1, 0]].forEach(([i, j, a1, d1]) => { const ln = `background:${on(c, pal)}`, e = 6; box({ x: i + e * a1, y: j + e * d1, w: a1 ? m - 2 * e : 1.5, h: d1 ? m - 2 * e : 1.5 }, ln); txt(a1 ? { x: i, y: j - 32, w: m, h: 24 } : { x: i + 10, y: j + m / 2 - 12, w: 40, h: 24 }, '½', 20, 600, on(c, pal), 1.2, a1 ? 'text-align:center' : ''); });
        if (!tall) { const r = G(8, 2.4, 12, 8); let yy = r.y; [150, 90, 56, 34].forEach((s) => { const w = s * q; box({ x: r.x, y: yy, w: Math.min(w, r.w), h: s }, `color:${pal.ink}`, o.logo('logo', 'xMinYMin')); yy += s + 46; }); if (o.min || p.notes) txt({ x: r.x, y: yy, w: r.w, h: 90 }, p.notes || `Smallest size: ${o.min.mm} mm high in print, ${o.min.px} px on screen.`, 17, 400, mut, 1.4); }
      },
      colour() {
        tone('paper'); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); txt(G(tall ? 0 : 6, tall ? 1.6 : 0.9, 12, 2.2), p.sub, 19, 400, fg, 1.42);
        const y0 = G(0, 2.4, 12, 8).y, list = pal.main === pal.ink ? [['White', white, 6], ['Black', pal.ink, 3], ['Light', pal.soft, 3]] : [['White', white, 5], ['Black', pal.ink, 3], [p.words || 'Main', pal.main, 2], ['Light', pal.soft, 2]]; let at = 0;
        list.forEach(([n, c, s]) => { const f = on(c, pal), r = tall ? { x: g.m, y: y0 + (H - y0 - g.m) * at / 12, w: W - 2 * g.m, h: (H - y0 - g.m) * s / 12 } : { x: G(at, 0, at + s, 1).x - (at ? 0 : 0), y: y0, w: G(at, 0, at + s, 1).w + (at + s < 12 ? g.g : 0), h: H - y0 - g.m }; at += s;
          box(r, `background:${c};${c === white ? `box-shadow:inset 0 0 0 1px ${mix(pal.ink, white, 0.8)};` : ''}`); txt({ x: r.x + 18, y: r.y + 16, w: r.w - 24, h: 90 }, `${n}\n${c.toUpperCase()}\nRGB ${rgb(c).join(' ')}`, 17, 500, f, 1.45); });
      },
      tones() {
        tone('paper'); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); txt(G(tall ? 0 : 6, tall ? 1.6 : 0.9, 12, 2.2), p.sub, 19, 400, fg, 1.42);
        (pal.main === pal.ink ? [pal.ink] : [pal.main, pal.ink]).forEach((c, k, all) => { const r = G(k * 6, 2.4, all.length === 1 ? 12 : k * 6 + 6, 8), h = r.h / 10; for (let i = 0; i < 10; i++) { const t = mix(c, white, i / 10); box({ x: r.x, y: r.y + i * h, w: r.w, h: h + 0.6 }, `background:${t}`); txt({ x: r.x + 16, y: r.y + i * h + h / 2 - 11, w: r.w - 32, h: 22 }, `${100 - i * 10}%`, 16, 500, on(t, pal), 1.35); txt({ x: r.x + 16, y: r.y + i * h + h / 2 - 11, w: r.w - 32, h: 22 }, t.toUpperCase(), 16, 500, on(t, pal), 1.35, 'text-align:right'); } });
      },
      type() {
        tone(p.tone || (v === 1 ? 'main' : 'paper')); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); const tf = p.text ? b.font : hf, tw = p.text ? 400 : hw, TF = `font-family:'${face(tf)}',sans-serif;`, AB = p.sample || (!p.text && caps ? 'AB' : 'Aa'); txt({ ...G(0, 2, tall ? 12 : 3.4, 4), y: l.y + 84 }, `${tf}\n${p.sub || ''}`, 19, 400, fg, 1.42);
        const r = G(tall ? 0 : 4, tall ? 2.6 : 0.9, 12, 8), z = fit(AB, tf, tw, r.w, r.h, 0.8, 1400); mc.font = `${tw} ${z}px "${face(tf)}"`; const e = mc.measureText(AB), wide = e.actualBoundingBoxRight; txt({ x: r.x + r.w - wide, y: r.y + r.h - z * 0.5 - (e.fontBoundingBoxAscent - e.fontBoundingBoxDescent) / 2, w: wide + 2, h: z }, AB, z, tw, fg, 1, 'letter-spacing:0;white-space:pre;' + TF);
        if (!tall) txt({ x: l.x, y: H - g.m - 128, w: G(0, 0, 4, 1).w, h: 128 }, p.text || !caps ? 'ABCDEFGHIJKLM\nNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789' : 'ABCDEFGHIJKLM\nNOPQRSTUVWXYZ\n0123456789\n$&?!.,', p.text ? 19 : 23, p.text ? 400 : hw, fg, p.text ? 1.6 : 1.35, TF);
      },
      scale() {
        tone('paper'); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); txt(G(tall ? 0 : 6, tall ? 1.6 : 0.9, 12, 2.2), p.sub, 19, 400, fg, 1.42);
        const pt = (z) => Math.round(z * SIZES[b.size][3] * 72 / W), rows = [['Cover', 150, hw, .95], ['Page title', 60, hw, 1], ['Lead', 28, 400, 1.35], ['Heading', 19, 700, 1.4], ['Text', 17, 400, 1.45], ['Note', 13, 400, 1.4]], s = p.sample || 'Standard sizes'; let y = G(0, 2.3, 12, 8).y;
        rows.forEach(([n, z, w, lh]) => { const h = Math.max(z * (caps ? 0.74 : 1.1), 46) + (z > 40 ? 40 : 26), a = G(0, 0, 3, 1), c = G(3, 0, 12, 1); box({ x: g.m, y, w: W - 2 * g.m, h: 1 }, `background:${mix(pal.ink, white, 0.8)}`); txt({ x: a.x, y: y + 16, w: a.w, h: 50 }, `${n}\n${pt(z)} pt`, 15, 500, mut, 1.4); if (w === hw && z > 40) title({ x: c.x, y: y + (caps ? 18 : 12), w: c.w, h: h - 14 }, up(s), z, fg, 1.1); else txt({ x: c.x, y: y + 12, w: c.w, h: h - 14 }, p.words || s, z, w, fg, 1.1, 'white-space:nowrap;overflow:hidden;'); y += h; });
      },
      grid() {
        tone('paper'); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); txt(G(tall ? 0 : 6, tall ? 1.6 : 0.9, 12, 2.2), p.sub, 19, 400, fg, 1.42);
        const a = G(0, 2.4, 12, 8), k = Math.min(a.w / W, a.h / H), w = W * k, h = H * k, x = a.x, c = mix(pal.main, white, 0.75); box({ x, y: a.y, w, h }, `background:${white};box-shadow:0 0 0 1px ${mix(pal.ink, white, 0.75)}`);
        for (let j = 0; j < g.r; j++) for (let i = 0; i < g.c; i++) box({ x: x + (g.m + i * (cw + g.g)) * k, y: a.y + (g.m + j * (rh + g.g)) * k, w: cw * k, h: rh * k }, `background:${c}`);
        if (!tall) { const r = { x: x + w + 50, y: a.y, w: W - g.m - x - w - 50, h: a.h }; if (r.w > 150) notes(r, `Columns\n${g.c}\n\nRows\n${g.r}\n\nMargin\n${(g.m * SIZES[b.size][3] / W).toFixed(2)} in\n\nGap\n${(g.g * SIZES[b.size][3] / W).toFixed(2)} in`, fg, mut); }
      },
      dont() {                         // six common mistakes, drawn
        tone('paper'); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); txt(G(tall ? 0 : 6, tall ? 1.6 : 0.9, 12, 2.2), p.sub, 19, 400, fg, 1.42);
        const nx = tall ? 2 : 3, ny = 6 / nx, a = G(0, 2.2, 12, 8), w = (a.w - (nx - 1) * g.g) / nx, h = (a.h - (ny - 1) * g.g) / ny, bad = C.contrast(pal.main, white) > 2 ? pal.main : '#d9002b';
        const list = [['Do not colour it.', `color:${bad}`], ['Do not stretch it.', `color:${pal.ink};transform:scale(1.25,.7)`], ['Do not tilt it.', `color:${pal.ink};transform:rotate(-9deg)`], ['Do not fade it.', `color:${mix(pal.ink, white, 0.78)}`], ['Do not add a shadow.', `color:${pal.ink};filter:drop-shadow(9px 9px 0 ${mix(pal.ink, white, 0.65)})`], ['Do not put it on a busy photo.', `color:${pal.ink}`]];
        list.forEach(([t, css], i) => { const x = a.x + (i % nx) * (w + g.g), y = a.y + Math.floor(i / nx) * (h + g.g), hh = h - 40, img = i === 5 && p.img; box({ x, y, w, h: hh }, `background:${pal.soft};overflow:hidden`, img ? `<img src="${p.img}" alt="">` : i === 5 ? `<div style="height:100%;background:repeating-linear-gradient(115deg,${mix(pal.ink, white, 0.2)} 0 14px,${mix(pal.ink, white, 0.7)} 14px 34px)"></div>` : ''); box({ x: x + w * 0.22, y: y + hh * 0.3, w: w * 0.56, h: hh * 0.4 }, css, o.logo('logo', 'xMidYMid')); txt({ x, y: y + hh + 10, w, h: 26 }, t, 17, 500, fg, 1.35); });
      },
      table() {                        // rows of "name | value | value"; a star in front makes the row bold
        tone('paper'); head(); const l = G(0, 0.9, tall ? 12 : 6, 2); const th = big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); txt({ x: l.x, y: l.y + th + 12, w: l.w, h: 60 }, p.sub, 19, 400, fg, 1.42);
        const rows = (p.rows || '').split('\n').filter((x) => x.trim()).map((x) => ({ b: x.trim()[0] === '*', c: x.trim().replace(/^\*\s*/, '').split('|').map((y) => y.trim()) })), n = Math.max(1, ...rows.map((x) => x.c.length)), y0 = l.y + 140, nh = p.notes ? 150 : 0, h = Math.min(54, (H - g.m - bot - nh - y0) / Math.max(1, rows.length)), first = n > 1 ? 0.34 : 1, tw = W - 2 * g.m, cx = (i) => g.m + (i ? tw * (first + (1 - first) * (i - 1) / (n - 1)) : 0), hi = Math.round(p.hi || 0);
        if (hi > 0 && hi < n) box({ x: cx(hi) - 18, y: y0 - 8, w: tw * (1 - first) / (n - 1) - 10, h: h * rows.length + 8 }, `background:${pal.soft}`);
        rows.forEach((x, i) => { const y = y0 + i * h; if (i) box({ x: g.m, y, w: tw, h: i === 1 ? 2 : 1 }, `background:${i === 1 ? pal.main : mix(pal.ink, white, 0.82)}`); x.c.forEach((t, k) => { const [a, s] = t.split(/\s*\/\/\s*/), w = (k ? tw * (1 - first) / Math.max(1, n - 1) : tw * first) - 30; box({ x: cx(k), y, w, h }, `display:flex;align-items:center;gap:12px;white-space:nowrap;font-size:${i ? 18 : 19}px;font-weight:${!i || x.b ? 700 : 400};color:${k && a[0] === '-' ? '#b3261e' : fg}`, `<span>${esc(a)}</span>${s ? `<span style="font-size:15px;font-weight:400;color:${mut}">${esc(s)}</span>` : ''}`); }); });
        if (p.notes) notes({ x: g.m, y: H - g.m - bot - 106, w: tw, h: 100 }, p.notes, fg, mut, true);
      },
      use() {
        tone('paper'); head(); const l = G(0, 0.9, tall ? 12 : 4, 2); big({ x: l.x, y: l.y - 4, w: l.w, h: 80 }, T, 60); txt(G(tall ? 0 : 6, tall ? 1.6 : 0.9, 12, 2.2), p.sub, 19, 400, fg, 1.42);
        const im = p.imgs || []; (tall ? [[0, 2.4, 12, 5], [0, 5, 6, 8], [6, 5, 12, 8]] : [[0, 2.2, 7, 8], [7, 2.2, 12, 5.1], [7, 5.1, 12, 8]]).forEach((q, i) => { const r = G(...q); if (v === 1 && im[i]) { const m = 0.07 * r.h; box(r, `background:${pal.soft};padding:${m}px`, `<img src="${im[i]}" alt="" style="object-fit:contain;filter:drop-shadow(0 2px 7px rgba(0,0,0,.18))">`); } else photo(r, im[i]); });
      },
    };
    (P[p.k] || P.say)();
    const base = tone0(p, tones, white);
    const lines = o.grid ? Array.from({ length: g.r }, (_, j) => Array.from({ length: g.c }, (_, i) => `<rect x="${(g.m + i * (cw + g.g)).toFixed(1)}" y="${(g.m + j * (rh + g.g)).toFixed(1)}" width="${cw.toFixed(1)}" height="${rh.toFixed(1)}"/>`).join('')).join('') : '';
    return `<div class="pg" style="width:${W}px;height:${H}px;background:${base};font-family:'${face(b.font)}',sans-serif">${out.join('')}${lines ? `<svg class="gl" viewBox="0 0 ${W} ${H}">${lines}</svg>` : ''}</div>`;
  }
  const FIRST = { cover: ['main', 'main', 'main', 'ink'], say: ['paper', 'main'], type: ['paper', 'main'] };
  const tone0 = (p, tones, white) => tones[p.k === 'photo' && p.v === 3 ? 'paper' : p.tone || (FIRST[p.k] || [])[p.v || 0] || 'paper'] || white;

  /* ------------------------------------------------------------ the sets */
  const VAR = { cover: ['Type', 'Photo beside', 'Photo above', 'Growing icon'], say: ['Plain', 'Colour'], photo: ['Text beside', 'Half page', 'Wide', 'Full page'], plan: ['Wide', 'Facts beside'], logo: ['Four', 'One large'], type: ['Plain', 'Colour'], use: ['Fill', 'Whole pages'] };
  const SETS = { guide: 'Brand guide', slides: 'Slides', poster: 'Poster' };
  const pages = (set, name) => ({
    guide: [
      { k: 'cover', v: 0, title: 'Brand\nGuide', sub: name, date: 'Version 1' },
      { k: 'say', v: 0, title: `One logo, one font and one set of colours, on everything ${name} makes.`, notes: 'Who it is for\nAnyone who makes a page, a sign or a screen.\n\nHow to use it\nStart with the logo, then the colours, then the grid.' },
      { k: 'logo', v: 0, title: 'Logo', sub: 'Black on light backgrounds. White on dark ones and on the main colour.' },
      { k: 'space', title: 'Space and size', sub: 'Keep half the height of the logo clear on every side.' },
      { k: 'dont', title: 'Do not', sub: 'The logo is one drawing. Use the file as it is.' },
      { k: 'colour', title: 'Colour', sub: 'White does most of the work. The main colour is for covers and for one thing on a page.' },
      { k: 'tones', title: 'Lighter tones', sub: 'For drawings, tables and charts.' },
      { k: 'type', v: 0, title: 'Font', sub: 'One font for everything.' },
      { k: 'scale', title: 'Text sizes', sub: 'Six sizes. Do not add a seventh.', sample: name },
      { k: 'grid', title: 'Grid', sub: 'Text and pictures start on a column and end on a column.' },
      { k: 'photo', v: 0, title: 'Photos', sub: 'Natural light, straight lines, one subject.', notes: '' },
      { k: 'use', title: 'In use', sub: 'The logo on real things.' },
    ],
    slides: [
      { k: 'cover', v: 2, title: name, sub: 'What this is about', date: '' }, { k: 'say', v: 0, title: 'Say one thing on each slide.', notes: '' },
      { k: 'photo', v: 0, title: 'Photo', sub: 'What we are looking at.', notes: '' }, { k: 'photo', v: 1, title: 'Half and half', sub: 'A photo and a few words.', notes: '' }, { k: 'cover', v: 3, title: 'Thank you', sub: '', date: '' },
    ],
    poster: [{ k: 'cover', v: 2, title: name, sub: 'Date and place', date: '' }],
  })[set];

  /* Palettes: a strong main colour, near-black, a light tone that belongs to it, and white. */
  function hsl(h, s, l) { const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
  function palettes(n, keep) {
    const out = [], r = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < 400 && out.length < n; i++) {
      const h = r(0, 360), main = keep || hsl(h, r(0.35, 0.9), r(0.24, 0.6)), ink = Math.random() < 0.6 ? '#111214' : hsl(h, 0.3, 0.09), soft = hsl((h + (keep ? r(0, 360) : r(-20, 40)) + 360) % 360, r(0.1, 0.4), r(0.9, 0.95));
      if (Math.max(C.contrast(main, '#ffffff'), C.contrast(main, ink)) < 4.5 || C.contrast(soft, ink) < 10) continue;
      if (!keep && out.some((o) => { const a = rgb(o.main), b = rgb(main); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 60; })) continue;
      out.push({ main, ink, soft });
    }
    return out;
  }

  /* ------------------------------------------------------------ data */
  const nameOf = (S) => S.name.text.replace(/\s+/g, ' ').trim() || 'Your name';
  function fresh(S) {
    const dark = C.contrast(S.col.icon, '#ffffff') >= 3, n = nameOf(S), sets = {}; Object.keys(SETS).forEach((k) => { sets[k] = pages(k, n); });
    return { font: S.name.font, hf: '', caps: 0, hw: C.nearWeight(S.name.font, 700), size: 'tabloid', set: 'guide', doc: 'Brand guide', pal: { main: dark ? S.col.icon : '#111214', ink: '#111214', soft: '#eeeeec' }, grid: { c: 12, r: 8, m: 60, g: 20 }, sets };
  }
  const num = (v, d, a, b) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d), str = (v, n) => String(v == null ? '' : v).slice(0, n);
  function clean(v, S) {
    const o = fresh(S); if (!v || typeof v !== 'object') return o; const q = v.pal || {}, g = v.grid || {};
    if (C.families().includes(v.font)) o.font = v.font; if (C.families().includes(v.hf)) o.hf = v.hf; o.caps = v.caps ? 1 : 0; o.hw = C.nearWeight(o.hf || o.font, num(v.hw, 700, 100, 900)); if (SIZES[v.size]) o.size = v.size; if (SETS[v.set]) o.set = v.set; if (v.doc != null) o.doc = str(v.doc, 60);
    ['main', 'ink', 'soft'].forEach((k) => { if (isHex(q[k])) o.pal[k] = q[k].toLowerCase(); });
    o.grid = { c: Math.round(num(g.c, 12, 2, 24)), r: Math.round(num(g.r, 8, 2, 24)), m: num(g.m, 60, 10, 200), g: num(g.g, 20, 0, 60) };
    Object.keys(SETS).forEach((k) => {
      const list = v.sets && v.sets[k]; if (!Array.isArray(list) || !list.length) return;
      o.sets[k] = list.slice(0, 40).filter((p) => p && KINDS.includes(p.k)).map((p) => { const r = { k: p.k, v: Math.round(num(p.v, 0, 0, Math.max(0, (VAR[p.k] || [1]).length - 1))) }; [['title', 200], ['sub', 300], ['date', 60], ['notes', 800], ['facts', 500], ['foot', 200], ['sample', 60], ['words', 80], ['rows', 3000], ['id', 20]].forEach(([f, n]) => { if (p[f] != null) r[f] = str(p[f], n); }); if (['paper', 'soft', 'main', 'ink'].includes(p.tone)) r.tone = p.tone; ['px', 'py'].forEach((f) => { if (p[f] != null) r[f] = num(p[f], 50, 0, 100); }); ['icon', 'text'].forEach((f) => { if (p[f]) r[f] = 1; }); if (p.hi) r.hi = Math.round(num(p.hi, 0, 0, 9)); return r; });
      if (!o.sets[k].length) o.sets[k] = pages(k, nameOf(S));
    });
    return o;
  }
  const KINDS = ['cover', 'say', 'photo', 'plan', 'logo', 'space', 'dont', 'colour', 'tones', 'type', 'scale', 'grid', 'table', 'use'];

  // Keeps only plain shapes from an SVG file, painted in one colour.
  function readLogo(text) {
    const d = new DOMParser().parseFromString(text, 'image/svg+xml'), s = d.documentElement; if (s.nodeName.toLowerCase() !== 'svg' || d.querySelector('parsererror')) return null;
    const OK = { g: [], path: ['d'], rect: ['x', 'y', 'width', 'height', 'rx', 'ry'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], polygon: ['points'], polyline: ['points'] };
    const walk = (n) => [...n.children].map((e) => { const t = e.nodeName.toLowerCase(); if (!OK[t]) return ''; const at = [...OK[t], 'transform', 'fill-rule'].filter((a) => e.hasAttribute(a)).map((a) => ` ${a}="${esc(e.getAttribute(a))}"`).join(''); const none = e.getAttribute('fill') === 'none' ? ' fill="none"' : ''; return `<${t}${at}${none}>${walk(e)}</${t}>`; }).join('');
    const body = walk(s), vb = (s.getAttribute('viewBox') || `0 0 ${parseFloat(s.getAttribute('width')) || 100} ${parseFloat(s.getAttribute('height')) || 100}`).split(/[\s,]+/).map(Number);
    return /<(path|rect|circle|ellipse|poly)/.test(body) && vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0 ? { body, vb } : null;
  }
  const CSS = `.pg{position:relative;overflow:hidden;text-align:left;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-kerning:normal}.pg>div{position:absolute;box-sizing:border-box}.pg svg{width:100%;height:100%;display:block;overflow:visible}.pg img{width:100%;height:100%;object-fit:cover;display:block}.pg p{margin:0;font-size:17px;line-height:1.45;white-space:pre-line}.pg p b{display:block;font-weight:700;font-size:19px}.pg .none{display:grid;place-items:center;width:100%;height:100%;font-size:19px}.pg>.gl{position:absolute;inset:0;fill:none;stroke:#1a5cff;stroke-opacity:.45;pointer-events:none}`;
  // A document that prints one page per sheet.
  function sheet(list, b, faces, base) {
    const [, W, , wi, hi] = SIZES[b.size], k = wi * 96 / W;
    return `<!doctype html><html lang="en"><meta charset="utf-8"><base href="${esc(base)}"><title>${esc(b.doc || 'Brand')}</title><style>${faces}@page{size:${wi}in ${hi}in;margin:0}html,body{margin:0}section{width:${wi}in;height:${hi}in;overflow:hidden;break-after:page}section:last-child{break-after:auto}section>.pg{transform:scale(${k});transform-origin:0 0}${CSS}</style>${list.map((h) => `<section>${h}</section>`).join('')}</html>`;
  }
  window.Brand = { SIZES, SETS, VAR, KINDS, CSS, page, pages, palettes, fresh, clean, readLogo, sheet, mix, on, face, fit };
})();
