/* Form Lab v0.6 interface: canvas, panels, versions, links, download, present. Logic is in core.js. */
(function () {
  'use strict';
  const C = window.Core, $ = (i) => document.getElementById(i), U = C.U;
  const cv = $('cv'), stage = $('stage'), panel = $('panel'), editor = $('edit');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f1 = (v) => (+v).toFixed(1), num = (v, d) => String(+(+v).toFixed(d == null ? 3 : d)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ------------------------------------------------------------ state */
  const embed = window.self !== window.top;
  let doc = { v: [C.fresh()], a: 0 };
  let sel = 0, tab = 'icon';
  const ui = { dims: true, clear: true, blue: false, grid: { on: true, id: 'sq', n: 8, rot: 0, fill: true }, snap: true, x: 'h', board: false, dlbg: true };
  const S = () => doc.v[doc.a];
  const cur = () => S().icon.layers[sel];
  let hist = [], hp = 0;
  function commit(quiet) {          // quiet: keep the panel as it is, so a click that ends the typing still lands
    const j = JSON.stringify(doc);
    if (j === hist[hp]) return;
    hist.splice(++hp); hist.push(j);
    if (hist.length > 200) { hist.shift(); hp--; }
    if (quiet === true) { draw(); buildVersions(); $('undo').disabled = false; $('redo').disabled = true; remember(); } else all();
  }
  function go(d) { if (hp + d < 0 || hp + d >= hist.length) return; hp += d; doc = JSON.parse(hist[hp]); sel = Math.min(sel, S().icon.layers.length - 1); closeEdit(); all(); }

  /* ------------------------------------------------------------ canvas */
  let view = { k: 1, x: 0, y: 0, w: 0, h: 0, r: [0, 0, 0, 0] }, drag = null, dims = [], zones = [];
  const dark = (h) => { const n = parseInt(h.slice(1), 16); return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 < 128; };
  const X = (x) => view.x + x * view.k, Y = (y) => view.y + y * view.k;
  const T = (extra) => `translate(${view.x} ${view.y}) scale(${view.k})${extra || ''}`;
  const L = (a, b, c, d, op, dash) => `<line x1="${f1(a)}" y1="${f1(b)}" x2="${f1(c)}" y2="${f1(d)}" stroke="currentColor" stroke-opacity="${op}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;

  function tag(x, y, main, sub, set, val) {        // measurement label; click to type when `set` is given
    const w = Math.max(String(main).length * 7.2, String(sub || '').length * 6) + 12, h = sub ? 32 : 20;
    const i = dims.push({ x, y, set, val }) - 1;
    return `<g class="dim${set ? '' : ' ro'}" data-dim="${i}"${set ? ' tabindex="0" role="button" aria-label="Edit ' + main + '"' : ''}><rect x="${f1(x - w / 2)}" y="${f1(y - h / 2)}" width="${f1(w)}" height="${h}"/><text x="${f1(x)}" y="${f1(y + (sub ? -7 : 0))}" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="600" fill="currentColor">${main}</text>${sub ? `<text x="${f1(x)}" y="${f1(y + 8)}" text-anchor="middle" dominant-baseline="central" font-size="11" fill="currentColor" fill-opacity=".6">${sub}</text>` : ''}</g>`;
  }
  function hdim(x1, x2, y, from, lab, set, val, off) {
    let s = L(x1, from, x1, y + 5, 0.3) + L(x2, from, x2, y + 5, 0.3) + L(x1, y, x2, y, 0.7) + L(x1, y - 4, x1, y + 4, 0.9) + L(x2, y - 4, x2, y + 4, 0.9);
    if (off > 40) s += L((x1 + x2) / 2, y, (x1 + x2) / 2, y + off - 16, 0.3);
    return s + tag((x1 + x2) / 2, y + (off == null ? 22 : off), lab[0], lab[1], set, val);
  }
  function vdim(y1, y2, x, from, lab, set, val, side) {
    let s = L(from, y1, x, y1, 0.3) + L(from, y2, x, y2, 0.3) + L(x, y1, x, y2, 0.7) + L(x - 4, y1, x + 4, y1, 0.9) + L(x - 4, y2, x + 4, y2, 0.9);
    return s + tag(x + side * 32, (y1 + y2) / 2, lab[0], lab[1], set, val);
  }
  const hatch = () => `<defs><clipPath id="vp"><rect x="${view.r[0]}" y="${view.r[1]}" width="${view.r[2]}" height="${view.r[3]}"/></clipPath></defs>` + '<defs><pattern id="ht" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" stroke-width="1"/></pattern><pattern id="hs" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#1a5cff" stroke-width="1.5"/></pattern></defs>';
  function zone(kind, i, x, y, w, h, cls) {         // draggable space
    const on = drag && drag.kind === kind && drag.i === i, W = Math.max(w, 0), H = Math.max(h, 0);
    const hx = cls === 'hz' ? Math.max(10 - W, 0) / 2 : 0, hy = cls === 'vz' ? Math.max(10 - H, 0) / 2 : 0;
    return `<g class="zone ${cls}${on ? ' on' : ''}" data-zone="${kind}" data-i="${i}"><rect class="hatch" x="${f1(x)}" y="${f1(y)}" width="${f1(W)}" height="${f1(H)}" fill="url(#${on ? 'hs' : 'ht'})"/><rect x="${f1(x - hx)}" y="${f1(y - hy)}" width="${f1(W + 2 * hx)}" height="${f1(H + 2 * hy)}" fill="transparent"/></g>`;
  }

  const region = (x, y, w, h) => { view.r = [x, y, w, h]; };
  function fit(b, m) {             // m: margins top, right, bottom, left
    const [rx, ry, rw, rh] = view.r; if (rw < 560) m = m.map((v, i) => (i % 2 ? Math.min(v, 72) : v));
    const k = Math.max(Math.min((rw - m[1] - m[3]) / b.w, (rh - m[0] - m[2]) / b.h), 0.01);
    view.k = k; view.x = rx + m[3] + (rw - m[1] - m[3] - b.w * k) / 2 - b.x * k; view.y = ry + m[0] + (rh - m[0] - m[2] - b.h * k) / 2 - b.y * k;
  }

  let G = null, gridPts = [], unitX = 1;
  function drawIcon() {
    const s = S().icon;
    G = C.compose(s, drag && drag.frame ? { frame: drag.frame, draft: true } : null);
    const k = G.frame.k, b = G.bounds, raw = 1 / k;
    if (!drag) fit({ x: -430, y: -430, w: 860, h: 860 }, view.w < 560 ? [30, 20, 60, 20] : [46, 60, 76, 60]);
    unitX = (ui.x === 'h' ? b.h : ui.x === 'w' ? b.w : G.layers[0].size.h * k) * raw;
    let o = '';
    // grid
    gridPts = [];
    if (ui.grid.on) {
      const gd = C.gridById(ui.grid.id), box = drag && drag.box ? drag.box : { w: b.w, h: b.h, x: b.x, y: b.y };
      const B = gd.tile ? box.h : Math.max(box.w, box.h), e = gd.tile && ui.grid.fill ? Math.min(5, Math.ceil(Math.max(view.w, view.h) / (B * view.k)) + 1) : 1;
      const N = gd.fixed ? 1 : ui.grid.n;
      const ge = gd.tile && !ui.grid.fill ? Math.max(1, box.w / box.h) : e;
      const r = gd.f(N, ge);
      const cx = gd.tile ? box.x + (Math.ceil(N / 2) / N) * B : box.x + box.w / 2, cy = gd.tile ? box.y + (Math.ceil(N / 2) / N) * B : box.y + box.h / 2;
      const a = ui.grid.rot * Math.PI / 180;
      gridPts = r.p.map(([x, y]) => [cx + B * (x * Math.cos(a) - y * Math.sin(a)), cy + B * (x * Math.sin(a) + y * Math.cos(a))]);
      o += `<g transform="${T(` translate(${cx} ${cy}) rotate(${ui.grid.rot}) scale(${B})`)}"><path d="${r.d}" fill="none" stroke="currentColor" stroke-opacity=".17" vector-effect="non-scaling-stroke"/></g>`;
    }
    o += `<path d="${G.d}" transform="${T()}" fill="${S().col.icon}" fill-rule="evenodd"${ui.blue ? ' fill-opacity=".25"' : ''}/>`;
    if (ui.blue) {
      o += rays(G.d, 1, 0, 0, 30);
      G.layers.forEach((l, i) => { if (s.layers[i].t === 'circle') [l.d].concat(l.copies.map((c) => c.d)).forEach((d) => { o += `<path d="${d}" transform="${T()}" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`; }); const x = X(l.centre.x), y = Y(l.centre.y); o += L(x - 7, y, x + 7, y, 0.8) + L(x, y - 7, x, y + 7, 0.8); });
    }
    o += drawRef();
    G.layers.forEach((l, i) => { o += `<path class="hit" data-hit="${i}" d="${l.hit}" transform="${T()}" fill="transparent"/>`; });
    // selected shape
    const p = G.layers[sel];
    if (p) {
      const q = p.box.map((c) => [X(c.x), Y(c.y)]);
      o += `<path d="${p.d}" transform="${T()}" fill="none" stroke="#1a5cff" stroke-width="1.5" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
      p.copies.forEach((c) => { o += `<path d="${c.d}" transform="${T()}" fill="none" stroke="#1a5cff" stroke-opacity=".4" vector-effect="non-scaling-stroke" pointer-events="none"/>`; });
      q.forEach((c, i) => { o += `<rect data-handle="${i}" x="${f1(c[0] - 5)}" y="${f1(c[1] - 5)}" width="10" height="10" fill="#fff" stroke="#1a5cff" stroke-width="1.5" style="cursor:${i % 2 ? 'nesw' : 'nwse'}-resize"/>`; });
    }
    if (ui.dims && !G.empty) o += iconDims(s, b, raw);
    return o;
  }
  const lab = (r) => [num(r / unitX) + 'X', num(r, 1)];
  function iconDims(s, b, raw) {
    let o = '';
    const foot = Y(b.y + b.h), top = Y(b.y), ch = C.chain(s), l = cur(), p = G.layers[sel];
    const wx = (r) => X((r - G.frame.cx) / raw);
    if (ch) {
      let prev = -1e9, row = 0;
      const put = (a, z, r, set) => {                 // narrow neighbours step down so labels never collide
        const x1 = wx(a), x2 = wx(z), mid = (x1 + x2) / 2; row = mid - prev < 54 && row === 0 ? 1 : 0;
        o += hdim(x1, x2, foot + 18, foot + 4, lab(r), set, r, row ? 58 : 22); if (!row) prev = mid; else prev = mid - 27;
      };
      ch.forEach((q, j) => {
        if (j) put(ch[j - 1].r, q.l, q.l - ch[j - 1].r, (v) => C.setChainGap(S().icon, j, v));
        put(q.l, q.r, q.w, (v) => C.setChainWidth(S().icon, j, v));
      });
    } else if (p && !l.rot && !s.fRot) {
      const x1 = X(p.centre.x - p.size.w / raw / 2), x2 = X(p.centre.x + p.size.w / raw / 2);
      o += hdim(x1, x2, foot + 18, foot + 4, lab(p.size.w), (v) => { cur().w = Math.max(v, 6) / U.size; }, p.size.w);
    }
    if (p && !l.rot && !s.fRot) {
      const y1 = Y(p.centre.y - p.size.h / raw / 2), y2 = Y(p.centre.y + p.size.h / raw / 2), left = X(b.x);
      if (!(ui.x === 'h' && Math.abs(p.size.h - b.h * raw) < 0.5)) o += vdim(y1, y2, left - 16, left - 4, lab(p.size.h), (v) => { const c = cur(), h = Math.max(v, 6) / U.size; if (C.chain(S().icon)) c.y -= (h - c.h) * U.size / 2 / U.pos; c.h = h; if (c.t === 'circle' && Math.abs(c.w - p.size.h / U.size) < 0.01) c.w = h; }, p.size.h, -1);
    }
    o += hdim(X(b.x), X(b.x + b.w), top - 16, top - 4, lab(b.w * raw), null, 0, -18);
    o += vdim(top, foot, X(b.x + b.w) + 16, X(b.x + b.w) + 4, ui.x === 'h' ? ['X', num(b.h * raw, 1)] : lab(b.h * raw), null, 0, 1);
    s.layers.forEach((q, i) => {
      if (!q.sk || q.rot || s.fRot || q.rep !== 'none' || s.sym !== 'none') return;
      const c = G.layers[i].box[q.sk < 0 ? 1 : 0], x = X(c.x), y = Y(c.y), a = -q.sk * Math.PI / 180, r = 46;
      o += L(x, y, x, y + r + 8, 0.4, '3 3') + `<path d="M${f1(x)} ${f1(y + r)}A${r} ${r} 0 0 ${a > 0 ? 1 : 0} ${f1(x - r * Math.sin(a))} ${f1(y + r * Math.cos(a))}" fill="none" stroke="currentColor" stroke-opacity=".7"/>`;
      o += tag(x + Math.sign(a) * 24, y + r - 4, num(Math.abs(q.sk), 1) + '°', '', (v) => { S().icon.layers[i].sk = -Math.sign(a) * clamp(v, -60, 60); }, 'deg:' + num(Math.abs(q.sk), 1));
    });
    return o;
  }

  let W = null;
  function drawName() {
    const n = S().name; W = C.word(n);
    if (!W.ink.length) return '';
    if (!drag) fit({ x: 0, y: W.y1, w: W.w, h: W.y2 - W.y1 }, [W.lines.length > 1 ? 96 : 70, 60, 110, 84]);
    if (!drag) { const m = view.h * 0.42 / 100; if (view.k > m) { view.k = m; view.x = (view.w - W.w * m) / 2; view.y = view.h / 2 + W.h * m / 2; } }
    let o = '';
    if (ui.dims) W.lines.flatMap((l) => [l.y, l.y - l.h]).forEach((y) => { o += L(0, Y(y), view.w, Y(y), 0.22); });
    o += `<path d="${W.d}" transform="${T()}" fill="${S().col.name}"${ui.blue ? ' fill-opacity=".25"' : ''}/>`;
    if (ui.blue) o += rays(W.d, 1, 0, 0, 34);
    if (ui.dims) {
      const end = W.lines.length - 1; let last = -1e9, low = 0;
      W.ink.forEach((q, j) => {
        if (!j || W.ink[j - 1].ln !== q.ln) { last = -1e9; low = 0; return; }
        const a = W.ink[j - 1], l = W.lines[q.ln], x1 = a.x + a.g.x2 * a.k, x2 = q.x + q.g.x1 * q.k, gx = (x2 - x1) / q.k, up = q.ln !== end;
        o += zone('nudge', q.i, X(Math.min(x1, x2)), Y(l.y - l.h), Math.max(Math.abs(x2 - x1) * view.k, 5), l.h * view.k, 'hz');
        if (up && q.ln) return;          // a middle line: drag the gaps, no room for numbers
        const m = X((x1 + x2) / 2), s1 = up ? -1 : 1, y0 = up ? Y(l.y - l.h) : Y(0); low = m - last < 48 && !low ? 1 : 0; if (!low) last = m;
        o += L(m, y0 + 4 * s1, m, y0 + (low ? 44 : 14) * s1, 0.3) + tag(m, y0 + (low ? 56 : 26) * s1, num(gx / 100, 2), '', (v) => { S().name.nudge[q.i] = (S().name.nudge[q.i] || 0) + v * 100 - gx; }, gx / 100);
      });
      W.lines.forEach((l) => { o += vdim(Y(l.y - l.h), Y(l.y), X(0) - 14, X(0) - 3, [num(l.h / 100, 2)], null, 0, -1); });
    }
    return o;
  }

  /* Logo tab. One drawing fills the canvas; "All" puts the four standard layouts side by side. */
  let K = null;
  function drawLogo() {
    if (S().logo.arr !== 'all') return drawLockup(S().logo.arr, [50, 84, 116, 96], false);
    const w = view.w / 2, h = (view.h - 58) / 2; let o = '';
    [['side', 0, 0, 'Side by side'], ['stack', 1, 0, 'Stacked'], ['icon', 0, 1, 'Icon'], ['name', 1, 1, 'Name']].forEach(([a, i, j, t]) => {
      region(i * w, j * h, w, h); o += drawLockup(a, [44, 72, 48, 72], true);
      o += `<text x="${f1(i * w + 16)}" y="${f1(j * h + 24)}" font-size="13" fill="currentColor" fill-opacity=".7">${t}</text><rect class="tile" data-tile="${a}" x="${f1(i * w + 4)}" y="${f1(j * h + 4)}" width="${f1(w - 8)}" height="${f1(h - 8)}" rx="8"/>`;
    });
    region(0, 0, view.w, view.h);
    return L(w, 0, w, 2 * h, 0.15) + L(0, h, view.w, h, 0.15) + L(0, 2 * h, view.w, 2 * h, 0.15) + o;
  }
  function drawLockup(arr, m, ro) {
    const s = S(), g = s.logo; K = C.lockup(s, arr);
    const { ic, nm, mx, my, box: b } = K, out = { x: b.x - mx, y: b.y - my, w: b.w + 2 * mx, h: b.h + 2 * my }, clear = ui.clear && my > 0;
    if (!drag || ro) fit(clear ? out : K.ink, m);
    let o = '';
    if (clear) {
      const x0 = X(out.x), y0 = Y(out.y), x1 = X(b.x), y1 = Y(b.y), x2 = X(b.x + b.w), y2 = Y(b.y + b.h), x3 = X(out.x + out.w), y3 = Y(out.y + out.h), ring = `M${x0} ${y0}H${x3}V${y3}H${x0}ZM${x1} ${y1}H${x2}V${y2}H${x1}Z`;
      o += `<path d="${ring}" fill="url(#ht)" fill-rule="evenodd" fill-opacity=".4"/><path d="${ring}" fill="none" stroke="currentColor" stroke-opacity=".3"/>`;
      if (g.sides === 'icon') [[out.x, out.y], [b.x + b.w, out.y], [out.x, b.y + b.h], [b.x + b.w, b.y + b.h]].forEach(([x, y]) => { o += `<g transform="${T(` translate(${x} ${y}) scale(${g.clear})`)}"><path d="${K.iconD}" transform="${K.iconT}" fill="currentColor" fill-opacity=".22" fill-rule="evenodd"/></g>`; });
    }
    if (ui.blue) {
      if (K.show.icon) o += rays(K.iconD, K.k, K.ix, K.iy, 30);
      if (K.show.name) o += [nm.y, nm.y + nm.h].map((y) => L(0, Y(y), view.w, Y(y), 0.35, '5 4')).join('');
    }
    o += `<g transform="${T()}">${C.paint(K, s.col, ui.blue ? 0.25 : 0)}</g>`;
    const both = K.show.icon && K.show.name, c = K.cfg;
    if (both && !ro) {
      if (arr === 'side') o += zone('gap', 0, X(ic.w), Y(b.y), c.gap * 100 * view.k, b.h * view.k, 'hz');
      if (arr === 'stack') o += zone('gap', 0, X(b.x), Y(100), b.w * view.k, c.gap * 100 * view.k, 'vz');
      if (arr === 'free') o += `<rect class="hit free" data-zone="free" data-i="0" x="${f1(X(nm.x))}" y="${f1(Y(nm.y))}" width="${f1(nm.w * view.k)}" height="${f1(nm.h * view.k)}"/>`;
    }
    if (ui.dims) {
      const r = (v) => [num(v / 100, 2) + 'X'], foot = Y(clear ? out.y + out.h : b.y + b.h), right = X(clear ? out.x + out.w : b.x + b.w), left = X(clear ? out.x : b.x), e = (fn) => (ro ? null : fn);
      const setSize = (v) => { cfg().size = clamp(v / C.word(S().name).h, 0.05, 4); };
      if (clear) {
        o += hdim(X(out.x), X(b.x), foot + 14, foot + 3, r(mx), e((v) => { S().logo.clear = clamp(v / (S().logo.sides === 'icon' ? ic.w : 100), 0, 2); }), mx);
        o += vdim(Y(out.y), Y(b.y), left - 14, left - 3, r(my), e((v) => { S().logo.clear = clamp(v / 100, 0, 2); }), my, -1);
      }
      if (both && arr === 'side' && c.gap > 0) o += hdim(X(ic.w), X(nm.x), foot + 14, foot + 3, r(c.gap * 100), e((v) => { cfg().gap = clamp(v / 100, 0, 3); }), c.gap * 100);
      if (both && arr === 'stack' && c.gap > 0) o += vdim(Y(100), Y(nm.y), right + 14, right + 3, r(c.gap * 100), e((v) => { cfg().gap = clamp(v / 100, 0, 3); }), c.gap * 100, 1);
      if (both && arr === 'free') {
        if (nm.x > ic.w + 0.5) o += hdim(X(ic.w), X(nm.x), foot + 14, foot + 3, r(nm.x - ic.w), (v) => { cfg().x = (ic.w + v) / 100; }, nm.x - ic.w);
        if (nm.y > 100.5) o += vdim(Y(100), Y(nm.y), right + 14, right + 3, r(nm.y - 100), (v) => { cfg().y = 1 + v / 100; }, nm.y - 100, 1);
      }
      if (K.show.icon) o += vdim(Y(0), Y(100), left - 14, left - 3, ['X'], null, 0, -1);
      if (both) o += vdim(Y(nm.y), Y(nm.y + nm.h), right + 14, right + 3, r(nm.h), e(setSize), nm.h, 1);
    }
    return o;
  }
  const cfg = () => S().logo[S().logo.arr === 'all' ? 'side' : S().logo.arr];
  // Straight edges of an outline, extended across the canvas.
  function rays(d, k, ox, oy, min) {
    return `<g clip-path="url(#vp)">${C.edges(d, min).map((l) => { const x = X(l.x * k + ox), y = Y(l.y * k + oy), z = 3000; return L(x - l.dx * z, y - l.dy * z, x + l.dx * z, y + l.dy * z, 0.35, '5 4'); }).join('')}</g>`;
  }

  let raf = 0;
  function draw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; drawNow(); }); }
  function drawNow() {
    const r = stage.getBoundingClientRect(); view.w = r.width; view.h = r.height; region(0, 0, r.width, r.height); dims = [];
    const bg = S().col.bg, ink = dark(bg) ? '#ffffff' : '#111214';
    cv.style.background = bg; cv.style.color = ink; cv.style.setProperty('--halo', bg);
    if (tab === 'mock') { cv.innerHTML = ''; mk.paint(); syncPanel(); return; }
    if (tab === 'brand') { cv.innerHTML = ''; bk.paint(); syncPanel(); return; }
    cv.innerHTML = hatch() + ({ icon: drawIcon, name: drawName, logo: drawLogo }[tab])();
    syncPanel();
  }

  /* ------------------------------------------------------------ typing a measurement */
  let ed = null;
  function openEdit(i) {
    const d = dims[i]; if (!d || !d.set) return;
    const deg = String(d.val).startsWith('deg:'), nm = tab === 'name' && !deg;
    const unit = deg || nm ? 1 : tab === 'logo' ? 100 : unitX;
    ed = { set: d.set, unit, was: JSON.stringify(doc) };
    editor.value = deg ? d.val.slice(4) : num(d.val / unit, nm ? 2 : 3);
    ed.start = editor.value; ed.step = deg ? 1 : 0.01;
    editor.style.left = clamp(d.x, 44, view.w - 44) + 'px'; editor.style.top = clamp(d.y, 20, view.h - 20) + 'px';
    editor.hidden = false; editor.focus(); editor.select();
  }
  function closeEdit() { ed = null; editor.hidden = true; }
  function applyEdit() {
    if (!ed) return;
    const e = ed, v = parseFloat(editor.value.replace(',', '.'));
    closeEdit();
    if (isFinite(v) && editor.value !== e.start) { e.set(v * e.unit); commit(); }
    draw();
  }
  editor.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') applyEdit();
    if (e.key === 'Escape') closeEdit();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const v = parseFloat(editor.value); if (isFinite(v)) editor.value = num(v + (e.key === 'ArrowUp' ? 1 : -1) * ed.step * (e.shiftKey ? 10 : 1)); }
  });
  editor.addEventListener('blur', applyEdit);

  /* ------------------------------------------------------------ dragging */
  function snapDelta(dx, dy) {     // dx, dy in sheet units; tests centre and box corners against the grid
    if (!ui.snap || !ui.grid.on || !gridPts.length) return [dx, dy, null];
    const tol = 9 / view.k, src = drag.anchors;
    if (C.gridById(ui.grid.id).tile && ui.grid.id !== 'iso' && ui.grid.id !== 'hex' && !ui.grid.rot) {   // square families snap each way on their own
      let bx = tol, by = tol, ox = 0, oy = 0;
      const xs = drag.xs || (drag.xs = [...new Set(gridPts.map((p) => +p[0].toFixed(2)))]), ys = drag.ys || (drag.ys = [...new Set(gridPts.map((p) => +p[1].toFixed(2)))]);
      src.forEach(([x, y]) => { xs.forEach((g) => { const d = g - x - dx; if (Math.abs(d) < Math.abs(bx)) { bx = d; ox = d; } }); ys.forEach((g) => { const d = g - y - dy; if (Math.abs(d) < Math.abs(by)) { by = d; oy = d; } }); });
      return [dx + ox, dy + oy];
    }
    let best = tol, r = [dx, dy];
    src.forEach(([x, y]) => gridPts.forEach((g) => { const a = g[0] - x - dx, b = g[1] - y - dy, d = Math.hypot(a, b); if (d < best) { best = d; r = [dx + a, dy + b]; } }));
    return r;
  }
  cv.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const t = e.target.closest('[data-dim],[data-handle],[data-zone],[data-hit],[data-tile]');
    if (!editor.hidden) applyEdit();
    if (!t) return;
    if (t.dataset.dim != null) { if (dims[t.dataset.dim].set) { e.preventDefault(); openEdit(+t.dataset.dim); } return; }
    if (t.dataset.tile) { S().logo.arr = t.dataset.tile; commit(); return; }
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const base = { sx: e.clientX, sy: e.clientY };
    if (t.dataset.zone) {
      const i = +t.dataset.i;
      drag = Object.assign(base, { kind: t.dataset.zone, i, was: t.dataset.zone === 'gap' ? cfg().gap : t.dataset.zone === 'free' ? { ...cfg() } : S().name.nudge[i] || 0, K });
    } else {
      if (t.dataset.hit != null && +t.dataset.hit !== sel) { sel = +t.dataset.hit; buildPanel(); }
      const l = cur(), p = G.layers[sel], b = G.bounds;
      drag = Object.assign(base, { kind: t.dataset.handle != null ? 'size' : 'move', h: +t.dataset.handle, frame: { cx: G.frame.cx, cy: G.frame.cy, k: G.frame.k }, box: { x: b.x, y: b.y, w: b.w, h: b.h }, was: Object.assign({}, l), u: p.u, v: p.v });
      drag.anchors = drag.kind === 'size' ? [[p.box[drag.h].x, p.box[drag.h].y]] : [[p.centre.x, p.centre.y]].concat(p.box.map((c) => [c.x, c.y]));
    }
    draw();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    let dx = (e.clientX - drag.sx) / view.k, dy = (e.clientY - drag.sy) / view.k;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 3) return;
    drag.moved = true;
    if (drag.kind === 'nudge') S().name.nudge[drag.i] = drag.was + dx;
    else if (drag.kind === 'gap') cfg().gap = clamp(drag.was + (S().logo.arr === 'side' ? dx : dy) / 100, 0, 3);
    else if (drag.kind === 'free') {          // line up with the icon's edges and middle
      const { ic, nm } = drag.K, near = (v, at) => at.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)), tol = 7 / view.k;
      let x = drag.was.x * 100 + dx, y = drag.was.y * 100 + dy; const nx = near(x, [0, (ic.w - nm.w) / 2, ic.w - nm.w, ic.w, -nm.w]), ny = near(y, [0, (100 - nm.h) / 2, 100 - nm.h, 100, -nm.h]);
      if (Math.abs(nx - x) < tol) x = nx; if (Math.abs(ny - y) < tol) y = ny;
      cfg().x = clamp(x / 100, -20, 20); cfg().y = clamp(y / 100, -20, 20);
    }
    else {
      const l = cur(), w = drag.was, k = drag.frame.k, rot = -(S().icon.fRot * Math.PI) / 180;
      if (drag.kind === 'move' && e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      [dx, dy] = snapDelta(dx, dy);
      const rx = (dx * Math.cos(rot) - dy * Math.sin(rot)) / k, ry = (dx * Math.sin(rot) + dy * Math.cos(rot)) / k;
      if (drag.kind === 'move') { l.x = w.x + rx / U.pos; l.y = w.y + ry / U.pos; }
      else {
        const sx = drag.h === 1 || drag.h === 2 ? 1 : -1, sy = drag.h >= 2 ? 1 : -1, det = drag.u.x * drag.v.y - drag.u.y * drag.v.x || 1;
        let a = (dx * drag.v.y - dy * drag.v.x) / det * sx / k, c = (drag.u.x * dy - drag.u.y * dx) / det * sy / k;
        const W1 = w.w * U.size, H1 = w.h * U.size;
        if (e.shiftKey || w.t === 'circle' && Math.abs(W1 - H1) < 0.5 && !e.altKey) { const f = Math.max((W1 + a) / W1, (H1 + c) / H1); a = W1 * (f - 1); c = H1 * (f - 1); }
        a = Math.max(a, 8 - W1); c = Math.max(c, 8 - H1);
        l.w = (W1 + a) / U.size; l.h = (H1 + c) / U.size;
        const ur = rotv(drag.u, rot), vr = rotv(drag.v, rot), vs = 1 / Math.max(Math.cos(w.sk * Math.PI / 180), 0.3);
        l.x = w.x + (ur.x * a * sx / 2 + vr.x * vs * c * sy / 2) / U.pos; l.y = w.y + (ur.y * a * sx / 2 + vr.y * vs * c * sy / 2) / U.pos;
      }
    }
    draw();
  });
  const rotv = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
  const endDrag = () => { if (!drag) return; const m = drag.moved; drag = null; if (m) commit(); draw(); };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('dblclick', (e) => { const z = e.target.closest('[data-zone=nudge]'); if (z) { delete S().name.nudge[z.dataset.i]; commit(); } });
  cv.addEventListener('keydown', (e) => { const d = e.target.closest('[data-dim]'); if (d && e.key === 'Enter') { e.preventDefault(); openEdit(+d.dataset.dim); } });

  /* ------------------------------------------------------------ panel */
  let binds = [];
  const html = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
  function sec(title, extra) { const s = html(`<section class="sec">${title ? `<h2><span>${title}</span></h2>` : ''}</section>`); if (extra) s.querySelector('h2').append(extra); panel.append(s); return s; }
  function slider(o) {        // o: label, min, max, step, get, set, unit, d
    const f = html(`<div class="f"><label>${o.label}</label><input type="range" min="${o.min}" max="${o.max}" step="${o.step || 1}" aria-label="${o.label}"><input type="text" aria-label="${o.label} value"></div>`), [r, t] = f.querySelectorAll('input');
    r.addEventListener('input', () => { o.set(+r.value); draw(); }); r.addEventListener('change', commit);
    t.addEventListener('focus', () => t.select());
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter') t.blur(); });
    t.addEventListener('change', () => { const v = parseFloat(t.value); if (isFinite(v)) { o.set(o.free ? Math.max(v, o.min) : clamp(v, o.min, o.max)); commit(); } draw(); });
    const b = () => { const v = o.get(); r.value = v; if (document.activeElement !== t) t.value = num(v, o.d == null ? 0 : o.d) + (o.unit || ''); };
    (o.binds || binds).push(b); b(); return f;
  }
  function seg(opts, get, set, cls, label) {
    const s = html(`<div class="seg ${cls || ''}" role="group" aria-label="${label || ''}">${opts.map((o) => `<button data-v="${o[0]}" title="${o[2] || ''}"${o[2] ? ` aria-label="${o[2]}"` : ''}>${o[1]}</button>`).join('')}</div>`);
    s.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { set(b.dataset.v); commit(); all(); } });
    const b = () => s.querySelectorAll('button').forEach((q) => q.setAttribute('aria-pressed', String(q.dataset.v === String(get())))); binds.push(b); b(); return s;
  }
  function row(label, node) { const f = html(`<div class="f two"><span>${label}</span></div>`); f.append(node); return f; }
  function sw(label, get, set, aria) { const s = html(`<label class="sw"><input type="checkbox"${aria ? ` aria-label="${aria}"` : ''}${get() ? ' checked' : ''}><i></i>${label}</label>`); s.firstChild.addEventListener('change', (e) => { set(e.target.checked); draw(); }); return s; }
  const IC = { rect: '<rect x="2.5" y="2.5" width="11" height="11" rx="2"/>', circle: '<circle cx="8" cy="8" r="5.8"/>', poly: '<path d="M8 2.2 13.1 5.1V10.9L8 13.8 2.9 10.9V5.1Z"/>' };
  const NM = { rect: 'Square', circle: 'Circle', poly: 'Polygon' }, XI = '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m1 1 8 8M9 1 1 9"/></svg>';
  const ic = (t) => `<svg class="ic" viewBox="0 0 16 16">${IC[t]}</svg>`;
  const mini = (v) => { const g = C.compose(v), m = Math.max(g.bounds.w, g.bounds.h); return `<svg viewBox="${g.bounds.x + (g.bounds.w - m) / 2} ${g.bounds.y + (g.bounds.h - m) / 2} ${m} ${m}" aria-hidden="true"><path d="${g.d}" fill="#111214" fill-rule="evenodd"/></svg>`; };

  function panelIcon() {
    const rb = html('<button class="btn mini">Random</button>'); rb.onclick = () => { S().icon = C.randomIcon(); sel = 0; commit(); };
    let s = sec('Start from', rb); const st = html('<div class="starts"></div>'); s.append(st);
    C.STARTS.forEach((p) => { const b = html(`<button title="${p.name}" aria-label="${p.name}">${mini(p.v)}</button>`); b.onclick = () => { S().icon = C.clone(p.v); sel = 0; commit(); }; st.append(b); });
    if (saved.length) { s = sec('Your saved icons'); const q = html('<div class="starts"></div>'); s.append(q); saved.forEach((p) => { const b = html(`<button title="${esc(p.name)}" aria-label="${esc(p.name)}">${mini(p.v)}</button>`); b.onclick = () => { S().icon = C.clone(p.v); sel = 0; commit(); }; q.append(b); }); }
    s = sec('Shapes');
    S().icon.layers.forEach((l, i) => {
      const r = html(`<div class="shape${i === sel ? ' on' : ''}">${ic(l.t)}<button class="name">${NM[l.t]} ${i + 1}</button>${i ? `<select aria-label="How shape ${i + 1} combines">${[['union', 'Add'], ['subtract', 'Cut out'], ['intersect', 'Keep overlap'], ['exclude', 'Remove overlap']].map((o) => `<option value="${o[0]}"${l.op === o[0] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>` : '<span></span>'}${S().icon.layers.length > 1 ? `<button class="x" aria-label="Delete shape ${i + 1}">${XI}</button>` : '<span></span>'}</div>`);
      r.addEventListener('click', (e) => { if (e.target.closest('select')) return; if (e.target.closest('.x')) return del(i); sel = i; buildPanel(); draw(); });
      const q = r.querySelector('select'); if (q) q.onchange = () => { l.op = q.value; commit(); };
      s.append(r);
    });
    if (S().icon.layers.length < 6) {
      const a = html(`<div class="adds">${Object.keys(NM).map((t) => `<button class="btn" data-t="${t}" aria-label="Add ${NM[t].toLowerCase()}">${ic(t)}Add</button>`).join('')}</div>`);
      a.onclick = (e) => { const b = e.target.closest('button'); if (b) add(b.dataset.t); }; s.append(a);
    }
    s = sec(`${NM[cur().t]} ${sel + 1}`);
    s.append(seg(Object.keys(NM).map((t) => [t, ic(t), NM[t]]), () => cur().t, (v) => { cur().t = v; }, '', 'Shape type'));
    const c = (k, label, min, max, o) => slider(Object.assign({ label, min, max, get: () => cur()[k], set: (v) => { cur()[k] = v; } }, o));
    if (cur().t === 'poly') s.append(c('n', 'Sides', 3, 12));
    s.append(c('w', 'Width', 2, 110), c('h', 'Height', 2, 110));
    if (cur().t !== 'circle') s.append(c('r', 'Corners', 0, 100, { unit: '%' }));
    s.append(slider({ label: 'Lean', min: -45, max: 45, unit: '°', get: () => -cur().sk || 0, set: (v) => { cur().sk = -v; } }), c('rot', 'Rotate', -180, 180, { unit: '°' }));
    s.append(row('Repeat', seg([['none', 'Off'], ['radial', 'Ring'], ['row', 'Row'], ['grid', 'Grid']], () => cur().rep, (v) => { cur().rep = v; if (v !== 'none') cur().repN = clamp(cur().repN, 2, 5); }, '', 'Repeat')));
    if (cur().rep !== 'none') s.append(c('repN', 'Copies', 2, cur().rep === 'grid' ? 5 : cur().rep === 'row' ? 8 : 12));
    if (cur().rep === 'row' || cur().rep === 'grid') s.append(c('repG', 'Spacing', 40, 250, { unit: '%' }));
    s = sec('Whole icon');
    const g = (k, label, min, max, o) => slider(Object.assign({ label, min, max, get: () => S().icon[k], set: (v) => { S().icon[k] = v; } }, o));
    s.append(row('Mirror', seg([['none', 'Off'], ['x', 'Sides'], ['y', 'Top'], ['xy', 'Both'], ['rot', 'Turn']], () => S().icon.sym, (v) => { S().icon.sym = v; }, '', 'Mirror')));
    if (S().icon.sym === 'rot') s.append(g('symN', 'Turns', 2, 12));
    s.append(g('round', 'Soften', 0, 40), g('fRot', 'Rotate', -180, 180, { unit: '°' }));
    const part = (title, k) => sec(title, sw('', () => S().icon[k], (v) => { S().icon[k] = v ? 1 : 0; commit(); }, `${title} on`));
    s = part('Cuts', 'cutOn');
    if (S().icon.cutOn) {
      s.append(row('Style', seg([['parallel', 'Parallel'], ['radial', 'From centre']], () => S().icon.cutM, (v) => { S().icon.cutM = v; }, '', 'Cut style')), g('cutN', 'Number', 1, 16), g('cutA', 'Angle', 0, 360, { unit: '°' }), g('cutW', 'Width', 0, 40), g('cutP', 'Position', -100, 100));
      if (S().icon.cutM === 'radial') s.append(g('cutT', 'Taper', 0, 60, { unit: '°' })); else s.append(g('cutG', 'Spacing', 0, 100));
    }
    s = part('Contour lines', 'conOn');
    if (S().icon.conOn) s.append(g('conN', 'Number', 1, 12), g('conW', 'Line', 1, 40), g('conG', 'Gap', 1, 40));
    panelRef();
  }
  function add(t) {
    const n = S().icon.layers, big = n.length ? Math.max(18, n[0].h * 0.4) : 40;
    n.push(C.layer({ t, w: big, h: big, r: 0, x: 0, y: 0 })); sel = n.length - 1;
    const ch = C.chain({ ...S().icon, layers: n.slice(0, -1) });
    if (ch) { const l = n[sel], last = ch[ch.length - 1], foot = Math.max(...n.slice(0, -1).map((q) => q.y * U.pos + q.h * U.size / 2)); l.x = (last.r + (ch[1].l - ch[0].r) + big * U.size / 2) / U.pos; l.y = (foot - big * U.size / 2) / U.pos; }
    commit();
  }
  function del(i) { const n = S().icon.layers; if (n.length < 2) return; n.splice(i, 1); n[0].op = 'union'; sel = clamp(sel > i ? sel - 1 : sel, 0, n.length - 1); commit(); }

  function panelName() {
    let s = sec('Name'); const n = S().name;
    const inp = html('<textarea class="nameinput" maxlength="40" spellcheck="false" aria-label="Name"></textarea>'); inp.value = n.text; const grow = () => { inp.rows = Math.min(3, inp.value.split('\n').length); }; grow();
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && inp.value.split('\n').length > 2) e.preventDefault(); });
    inp.addEventListener('input', () => {
      const a = S().name.text, had = a.includes('\n'), b = inp.value.split('\n').slice(0, 3).join('\n'); if (b !== inp.value) inp.value = b; let i = 0; while (i < a.length && a[i] === b[i]) i++;
      Object.keys(S().name.nudge).forEach((k) => { if (+k >= i) delete S().name.nudge[k]; });
      S().name.text = b; grow(); if (had !== b.includes('\n')) linesPanel(); draw(); fontRows(); buildVersions();
    });
    inp.addEventListener('change', () => commit(true)); s.append(inp, html('<p class="hint">Press Enter for a second line.</p>'));
    const sg = seg([['typed', 'As typed'], ['low', 'lower'], ['up', 'UPPER']], () => S().name.cs, (v) => { S().name.cs = v; }, '', 'Letter case'); sg.style.marginTop = '8px'; s.append(sg);
    const lp = html('<div id="lines"></div>'); s.append(lp); linesPanel();
    s = sec('Font', (() => { const b = html('<button class="btn mini">Add your font</button>'); b.onclick = () => $('fontfile').click(); return b; })());
    s.append(html('<div class="fonts" id="fonts"></div>')); fontRows();
    s = sec('Letters');
    const ws = C.weights(n.font);
    if (ws.length > 1) s.append(slider({ label: 'Weight', min: ws[0], max: ws[ws.length - 1], step: 100, get: () => C.nearWeight(S().name.font, S().name.w), set: (v) => { S().name.w = C.nearWeight(S().name.font, v); } }));
    if (C.hasWidth(n.font)) s.append(slider({ label: 'Width', min: 62, max: 125, unit: '%', get: () => S().name.wd || 100, set: (v) => { S().name.wd = v; } }));
    s.append(slider({ label: 'Spacing', min: -10, max: 60, get: () => S().name.track, set: (v) => { S().name.track = v; }, unit: '%' }));
    s.append(row('Pairs', seg([['font', 'Font', 'Spacing built into the font'], ['even', 'Even', 'Even out the space between letters'], ['tight', 'Tight', 'The same small gap between every pair']], () => S().name.sp, (v) => { S().name.sp = v; S().name.nudge = {}; }, '', 'Letter pairs')));
  }
  function linesPanel() {
    const p = $('lines'); if (!p) return; p.replaceChildren(); if (!S().name.text.includes('\n')) return;
    const f = html('<div class="f wide"><span>Lines the same width</span></div>'), w = sw('', () => S().name.fit, (v) => { S().name.fit = v ? 1 : 0; }, 'Lines the same width'); w.style.justifySelf = 'end'; f.append(w);
    p.append(f, slider({ label: 'Line gap', min: -20, max: 80, unit: '%', get: () => (S().name.lead == null ? 12 : S().name.lead), set: (v) => { S().name.lead = v; } }));
  }
  function fontRows() {
    const box = $('fonts'); if (!box) return; const n = S().name;
    box.replaceChildren(...C.families().map((f) => {
      const w = C.word({ ...n, text: n.text.replace(/\s+/g, ' ').trim() || 'Name', fit: 0, font: f, w: C.nearWeight(f, n.w), nudge: {}, track: 0, sp: 'font' });
      const b = html(`<button class="font" aria-pressed="${f === n.font}"><svg viewBox="0 -104 ${Math.max(w.w, 900)} 134" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><path d="${w.d}" fill="#111214"/></svg><span>${esc(f)}</span></button>`);
      b.onclick = () => { S().name.font = f; S().name.w = C.nearWeight(f, S().name.w); S().name.nudge = {}; commit(); }; return b;
    }));
  }
  $('fontfile').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    const old = $('fonterr'); if (old) old.remove();
    try {
      let nm = file.name.replace(/\.\w+$/, '').slice(0, 40); while (C.families().includes(nm)) nm += ' 2';
      C.addFont(nm, await file.arrayBuffer()); if (tab === 'brand') { bk.data().hf = nm; bk.data().hw = 400; commit(); return; } S().name.font = nm; S().name.w = 400; S().name.nudge = {}; commit();
    } catch (x) { $('fonts').before(html('<p class="err" id="fonterr">This font file could not be read. Use a TTF, OTF or WOFF file.</p>')); }
  });

  const R = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>`;
  const A = { side: `<svg viewBox="0 0 36 30">${R(3, 9, 12, 12)}${R(18, 12, 15, 6)}</svg>`, stack: `<svg viewBox="0 0 36 30">${R(12, 4, 12, 12)}${R(9, 20, 18, 5)}</svg>`, icon: `<svg viewBox="0 0 36 30">${R(11, 8, 14, 14)}</svg>`, name: `<svg viewBox="0 0 36 30">${R(5, 11, 26, 8)}</svg>`, all: `<svg viewBox="0 0 36 30">${R(6, 4, 11, 10)}${R(19, 4, 11, 10)}${R(6, 16, 11, 10)}${R(19, 16, 11, 10)}</svg>`, free: `<svg viewBox="0 0 36 30">${R(5, 11, 13, 13)}${R(19, 5, 12, 5)}</svg>` };
  function panelLogo() {
    const g = S().logo, a = g.arr; let s = sec('Layout');
    s.append(seg([['all', A.all, 'All layouts'], ['side', A.side, 'Side by side'], ['stack', A.stack, 'Stacked'], ['free', A.free, 'Place freely'], ['icon', A.icon, 'Icon only'], ['name', A.name, 'Name only']], () => S().logo.arr, (v) => { S().logo.arr = v; }, 'tall', 'Layout'));
    s = sec('Spacing');
    const x = (label, min, max, get, set) => slider({ label, min, max, step: 0.01, d: 2, unit: 'X', free: 1, get, set });
    if (a === 'side' || a === 'stack' || a === 'free') s.append(x('Name size', 0.08, 1.6, () => (S().logo.arr === 'stack' ? C.stackSize(S().logo, C.word(S().name)) : cfg().size), (v) => { cfg().size = v; }));
    if (a === 'side') { const b = html('<button class="btn">Match icon height</button>'); b.onclick = () => { cfg().size = 100 / C.word(S().name).h; cfg().al = 'b'; commit(); }; s.append(b); }
    if (a === 'side' || a === 'stack') {
      s.append(x('Gap', 0, 1.5, () => cfg().gap, (v) => { cfg().gap = v; }));
      const sg = seg(a === 'side' ? [['a', 'Top'], ['b', 'Middle'], ['v', 'Visual', 'Line up by visual weight'], ['c', 'Bottom']] : [['a', 'Left'], ['b', 'Centre'], ['v', 'Visual', 'Line up by visual weight'], ['c', 'Right']], () => cfg().al, (v) => { cfg().al = v; }, '', 'Line up'); s.append(sg); sg.style.margin = '4px 0';
    }
    if (a === 'free') s.append(slider({ label: 'Across', min: -3, max: 5, step: 0.01, d: 2, unit: 'X', get: () => cfg().x, set: (v) => { cfg().x = v; } }), slider({ label: 'Down', min: -2, max: 3, step: 0.01, d: 2, unit: 'X', get: () => cfg().y, set: (v) => { cfg().y = v; } }));
    s.append(slider({ label: 'Clear space', min: 0, max: 1.5, step: 0.05, d: 2, unit: 'X', get: () => S().logo.clear, set: (v) => { S().logo.clear = v; } }));
    s.append(row('Based on', seg([['icon', 'Icon shape'], ['even', 'Even']], () => S().logo.sides, (v) => { S().logo.sides = v; }, '', 'Clear space based on')));
    panelColour();
    s = sec('Smallest size'); const mn = html('<div class="minis"></div>'), sm = html('<div class="small"></div>'); s.append(mn, sm);
    let t = 0, was = '';
    binds.push(() => {
      const l = C.lockup(S()), r = l.ink.w / l.ink.h, key = JSON.stringify([S().icon, S().name, S().logo, S().col]); if (key === was) return; was = key;
      sm.style.background = S().col.bg; clearTimeout(t);
      t = setTimeout(() => { const m = C.minimum(S()); mn.innerHTML = `<span>Screen</span><b>${m.px} px high</b><span>Print</span><b>${num(m.mm, 1)} mm high</b>`; sm.innerHTML = [1, 1.6, 2.6].map((q) => Math.min(m.px * q, 230 / r, 90)).map((h) => C.svg(S(), { attrs: ` height="${f1(h)}" width="${f1(h * r)}" style="flex:none"` })).join(''); }, 180);
      sm.classList.toggle('col', r > 2.2);
    });
  }
  function buildPanel() { const y = panel.scrollTop; binds = []; panel.replaceChildren(); ({ icon: panelIcon, name: panelName, logo: panelLogo, brand: () => bk.panel(), mock: () => mk.panel() }[tab])(); panel.scrollTop = y; }
  function syncPanel() { binds.forEach((b) => b()); }

  /* ------------------------------------------------------------ canvas tools */
  function buildTools() {
    const t = $('tools'); t.hidden = tab === 'mock' || tab === 'brand' || ui.board; $('mock').hidden = tab !== 'mock'; $('brand').hidden = tab !== 'brand'; if (tab === 'brand') return; if (tab === 'mock') { mk.build(); return; } t.replaceChildren(sw('Measurements', () => ui.dims, (v) => { ui.dims = v; }));
    t.append(sw('Blueprint', () => ui.blue, (v) => { ui.blue = v; }));
    if (tab === 'icon') {
      t.append(sw('Grid', () => ui.grid.on, (v) => { ui.grid.on = v; }));
      const p = html(`<button class="pick" aria-haspopup="dialog">${gicon(ui.grid.id)}<span>${C.gridById(ui.grid.id).name}</span></button>`); p.onclick = (e) => { e.stopPropagation(); gridMenu(p); }; t.append(p);
      t.append(sw('Snap', () => ui.snap, (v) => { ui.snap = v; }));
      const x = html(`<select aria-label="What X stands for">${[['h', 'X = icon height'], ['w', 'X = icon width'], ['s', 'X = shape 1 height']].map((o) => `<option value="${o[0]}"${ui.x === o[0] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>`); x.onchange = () => { ui.x = x.value; draw(); }; t.append(x);
    }
    if (tab === 'logo') t.append(sw('Clear space', () => ui.clear, (v) => { ui.clear = v; }));
    if (tab === 'name' && Object.values(S().name.nudge).some((v) => v)) { const b = html('<button class="pick">Reset letter gaps</button>'); b.onclick = () => { S().name.nudge = {}; commit(); }; t.append(b); }
  }
  function gicon(id) { const g = C.gridById(id), r = g.f(g.fixed ? 1 : ['ray', 'web', 'flower', 'star', 'poly'].includes(id) ? 8 : ['ring', 'nest'].includes(id) ? 6 : id === 'half' ? 8 : 3, 1), z = id === 'gold' ? 1.66 : id === 'silver' ? 1.46 : 1.06; return `<svg class="g" viewBox="${-z / 2} ${-z / 2} ${z} ${z}" width="100%" height="100%" aria-hidden="true"><path d="${r.d}" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/></svg>`; }
  const gm = $('gridmenu');
  function gridMenu(anchor) {
    if (!gm.hidden) { gm.hidden = true; return; }
    const fill = () => {
      const bs = []; gm.replaceChildren();
      C.GRIDS.forEach((s) => { gm.append(html(`<h3>${s.g}</h3>`)); const r = html('<div class="gs"></div>'); s.items.forEach((i) => { const b = html(`<button title="${i.name}" aria-label="${i.name}" aria-pressed="${ui.grid.id === i.id}">${gicon(i.id)}</button>`); b.onclick = () => { ui.grid.id = i.id; ui.grid.on = true; if (['ray', 'web', 'flower', 'star', 'poly'].includes(i.id) && ui.grid.n < 5) ui.grid.n = 8; buildTools(); fill(); draw(); }; r.append(b); }); gm.append(r); });
      const st = html('<div class="set"></div>'); gm.append(st);
      const g = C.gridById(ui.grid.id);
      if (!g.fixed) st.append(slider({ label: 'Divisions', min: 2, max: 16, binds: bs, get: () => ui.grid.n, set: (v) => { ui.grid.n = v; bs.forEach((b) => b()); } }));
      st.append(slider({ label: 'Rotate', min: -90, max: 90, unit: '°', binds: bs, get: () => ui.grid.rot, set: (v) => { ui.grid.rot = v; bs.forEach((b) => b()); } }));
      if (g.tile) st.append(row('Cover', seg([['1', 'Canvas'], ['0', 'Icon']], () => (ui.grid.fill ? '1' : '0'), (v) => { ui.grid.fill = v === '1'; fill(); draw(); })));
    };
    fill(); gm.hidden = false;
    const r = anchor.getBoundingClientRect(); gm.style.left = clamp(r.left - 12, 8, Math.max(8, innerWidth - 304)) + 'px'; gm.style.bottom = innerHeight - r.top + 14 + 'px'; gm.style.top = 'auto';
  }

  /* ------------------------------------------------------------ versions and variations */
  function buildVersions() {
    $('vlist').replaceChildren(...doc.v.map((v, i) => {
      const d = html(`<div class="ver" aria-current="${i === doc.a}"><button class="t" aria-label="Version ${i + 1}" style="background:${v.col.bg}">${C.svg(v, { attrs: ' style="padding:16px"' })}</button>${doc.v.length > 1 ? `<button class="x" aria-label="Delete version ${i + 1}">${XI}</button>` : ''}</div>`);
      d.querySelector('.t').onclick = () => { doc.a = i; sel = 0; ui.board = false; commit(); };
      const x = d.querySelector('.x'); if (x) x.onclick = () => { doc.v.splice(i, 1); if (doc.a > i || doc.a >= doc.v.length) doc.a = Math.max(0, doc.a - 1); sel = 0; commit(); };
      return d;
    }));
  }
  function board() {
    const b = $('board'); b.hidden = !ui.board; $('tools').hidden = ui.board || tab === 'mock' || tab === 'brand'; if (!ui.board) return;
    b.replaceChildren(html('<div class="bhead"><h2>Variations</h2><button class="btn" data-a="more">Show others</button><button class="btn" data-a="back">Back to canvas</button></div>'));
    b.querySelector('[data-a=back]').onclick = () => { ui.board = false; board(); draw(); };
    b.querySelector('[data-a=more]').onclick = board;
    const g = html('<div class="cards"></div>'); b.append(g);
    const card = (icon, label, fn) => { const s = C.clone(S()); s.icon = icon; const c = html(`<button class="card" style="background:${s.col.bg}" aria-label="${label || 'Use this variation'}">${C.svg(s, { arr: tab === 'icon' || ['name', 'all'].includes(s.logo.arr) ? (s.logo.arr === 'all' ? 'side' : 'icon') : s.logo.arr, attrs: ` style="padding:${tab === 'icon' ? 24 : 16}%"` })}${label ? `<span>${label}</span>` : ''}</button>`); c.onclick = fn; g.append(c); };
    card(S().icon, 'Yours', () => { ui.board = false; board(); draw(); });
    C.variations(S().icon, 5).forEach((v) => card(v, '', () => { const s = C.clone(S()); s.icon = v; doc.v.splice(doc.a + 1, 0, s); doc.a++; sel = 0; ui.board = false; commit(); }));
  }
  $('vary').onclick = () => { ui.board = true; closeEdit(); board(); };

  /* ------------------------------------------------------------ download */
  const dl = $('dl'), dm = $('dl-menu');
  const slug = () => (S().name.text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'logo');
  function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  function png(src, name) {
    const l = src.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), k = 2048 / Math.max(l[2], l[3]), w = Math.round(l[2] * k), h = Math.round(l[3] * k), im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); c.toBlob((b) => save(b, name)); };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src.replace('<svg ', `<svg width="${w}" height="${h}" `));
  }
  function drawing() {             // the canvas as shown, with measurements, without the editing handles
    const c = cv.cloneNode(true), bg = S().col.bg; c.querySelectorAll('[data-handle],.hit,.tile,image,[stroke="#1a5cff"]:not(pattern line)').forEach((n) => n.remove());
    c.querySelectorAll('.dim rect').forEach((n) => { n.setAttribute('fill', bg); n.setAttribute('rx', 4); }); c.querySelectorAll('text').forEach((n) => n.setAttribute('font-family', 'Geist, Helvetica, Arial, sans-serif'));
    c.querySelectorAll('[class]').forEach((n) => n.removeAttribute('class'));
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('viewBox', `0 0 ${view.w} ${view.h}`); c.setAttribute('width', view.w); c.setAttribute('height', view.h); c.removeAttribute('id'); c.setAttribute('style', `color:${dark(bg) ? '#ffffff' : '#111214'}`);
    return new XMLSerializer().serializeToString(c).replace(/(<svg[^>]*>)/, `$1<rect width="100%" height="100%" fill="${bg}"/>`);
  }
  const closeMenus = () => { dm.hidden = true; dl.setAttribute('aria-expanded', 'false'); gm.hidden = true; };
  dl.onclick = (e) => {
    e.stopPropagation(); const open = dm.hidden; closeMenus(); if (!open) return;
    const la = S().logo.arr, main = ['icon', 'name', 'all'].includes(la) ? 'side' : la;
    if (tab === 'brand') { dm.replaceChildren(...bk.files().map(([t, x, fn]) => { const b = html(`<button class="mi" role="menuitem"><span>${esc(t)}</span><span>${x}</span></button>`); b.onclick = () => { closeMenus(); fn(); }; return b; })); dm.hidden = false; dl.setAttribute('aria-expanded', 'true'); return; }
    if (tab === 'mock') {
      const one = mk.now(), nm = (m) => `${slug()}-${m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      dm.replaceChildren(...(one ? [one] : mk.all()).map((m) => { const b = html(`<button class="mi" role="menuitem"><span>${esc(m.name)}</span><span>PNG</span></button>`); b.onclick = async () => { closeMenus(); save(await mk.png(m), nm(m)); }; return b; }));
      dm.hidden = false; dl.setAttribute('aria-expanded', 'true'); return;
    }
    dm.replaceChildren(...[['Logo', main, 'SVG'], ['Logo', main, 'PNG'], ['Stacked logo', 'stack', 'SVG'], ['Icon', 'icon', 'SVG'], ['Icon', 'icon', 'PNG'], ['Name', 'name', 'SVG'], ['Drawing on canvas', '', 'SVG']].filter((q) => !(q[1] === 'stack' && q[0] !== 'Logo' && main === 'stack')).map(([t, arr, x]) => {
      const b = html(`<button class="mi" role="menuitem"><span>${t}</span><span>${x}</span></button>`);
      b.onclick = () => { closeMenus(); if (!arr) return save(new Blob([drawing()], { type: 'image/svg+xml' }), slug() + '-drawing.svg'); const src = C.svg(S(), ui.dlbg ? { arr, bg: 1 } : { arr }), n = `${slug()}-${t.toLowerCase().replace(' ', '-')}.${x.toLowerCase()}`; if (x === 'SVG') save(new Blob([src], { type: 'image/svg+xml' }), n); else png(src, n); }; return b;
    }));
    const bs = sw('Background', () => ui.dlbg, (v) => { ui.dlbg = v; }); bs.classList.add('dlbg'); bs.addEventListener('click', (q) => q.stopPropagation()); dm.prepend(bs);
    dm.hidden = false; dl.setAttribute('aria-expanded', 'true');
  };
  gm.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', closeMenus);

  /* ------------------------------------------------------------ colour shuffle */
  const shuf = { kind: 'any', lock: {}, sets: [], i: -1 };
  function shuffle() { shuf.sets.splice(shuf.i + 1); shuf.sets.push(C.combos(shuf.kind, shuf.lock, S().col, 8)); if (shuf.sets.length > 30) shuf.sets.shift(); shuf.i = shuf.sets.length - 1; }
  const LK = (on) => `<svg class="ic" viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="1.5"${on ? ' fill="currentColor"' : ''}/><path d="${on ? 'M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2' : 'M5.2 7V4.6a2.8 2.8 0 0 1 5.4-1'}"/></svg>`;
  function panelColour() {
    const s = sec('Colour');
    [['bg', 'Background'], ['icon', 'Icon'], ['name', 'Name']].forEach(([k, label]) => {
      const f = html(`<div class="f col"><span>${label}</span><input type="color" aria-label="${label} colour"><input type="text" maxlength="7" aria-label="${label} hex"><button class="lock" aria-pressed="${!!shuf.lock[k]}" aria-label="Keep ${label.toLowerCase()} colour when shuffling" title="Keep this colour when shuffling">${LK(shuf.lock[k])}</button></div>`), [p, t] = f.querySelectorAll('input'), lk = f.querySelector('.lock');
      p.oninput = () => { S().col[k] = p.value; draw(); }; p.onchange = commit;
      t.onchange = () => { let v = t.value.trim().replace('#', '').toLowerCase(); if (/^[0-9a-f]{3}$/.test(v)) v = v.replace(/./g, '$&$&'); if (/^[0-9a-f]{6}$/.test(v)) { S().col[k] = '#' + v; commit(); } draw(); };
      lk.onclick = () => { shuf.lock[k] = !shuf.lock[k]; lk.setAttribute('aria-pressed', String(!!shuf.lock[k])); lk.innerHTML = LK(shuf.lock[k]); };
      const b = () => { p.value = S().col[k]; if (document.activeElement !== t) t.value = S().col[k].slice(1).toUpperCase(); }; binds.push(b); b(); s.append(f);
    });
    const bar = html(`<div class="shuf"><select aria-label="Background type">${[['any', 'Any'], ['white', 'White'], ['pale', 'Pale'], ['vivid', 'Vivid'], ['dark', 'Dark']].map((o) => `<option value="${o[0]}"${shuf.kind === o[0] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select><button class="btn" data-a="go">Shuffle</button><button class="ib" data-a="-1" aria-label="Previous colours"><svg viewBox="0 0 16 16"><path d="m10 3-5 5 5 5"/></svg></button><button class="ib" data-a="1" aria-label="Next colours"><svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5"/></svg></button></div>`), grid = html('<div class="cols"></div>');
    const fill = () => {
      const set = shuf.sets[shuf.i] || [];
      grid.replaceChildren(...set.map((c, i) => { const b = html(`<button style="background:${c.bg}" aria-label="Colour set ${i + 1}">${C.svg(S(), { col: c })}</button>`); b.onclick = () => { S().col = { ...c }; commit(); }; return b; }));
      if (!set.length) grid.append(html('<p class="err">No readable match with these colours locked. Unlock one and shuffle again.</p>'));
      bar.querySelector('[data-a="-1"]').disabled = shuf.i <= 0; bar.querySelector('[data-a="1"]').disabled = shuf.i >= shuf.sets.length - 1;
    };
    bar.querySelector('select').onchange = (e) => { shuf.kind = e.target.value; shuffle(); fill(); };
    bar.onclick = (e) => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'go') shuffle(); else shuf.i += +a.dataset.a; fill(); };
    if (shuf.i < 0) shuffle();
    s.append(bar, grid); fill();
    s.append(html('<button class="btn wide">Black on white</button>')); s.lastChild.onclick = () => { S().col = { bg: '#ffffff', icon: '#111214', name: '#111214' }; commit(); };
  }

  /* ------------------------------------------------------------ mockups */
  const mk = (() => {
    const M = window.Mockup, list = [], root = $('mock'); let at = -1, grab = null, raf2 = 0, sig = '', msg = '', shown = -2;
    const add = (o) => Object.assign({ name: '', img: null, q: [[.3, .3], [.7, .3], [.7, .7], [.3, .7]], ar: 1.5, auto: true, arr: 'side', size: .6, x: .5, y: .5, turn: 0, fill: 0, light: 1, ink: 'logo' }, o);
    M.SCENES.forEach(([id, name, o]) => {
      const m = add({ name, id, auto: false, ...o }); list.push(m);
      Promise.all([fetch(`scenes/${id}.json`).then((r) => r.json()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `scenes/${id}.jpg`; })]).then(([j, i]) => { m.q = j[0].q; m.ar = j[0].ar; m.home = C.clone(m.q); m.img = i; sig = ''; if (tab === 'mock') { build(); paint(); } }).catch(() => { list.splice(list.indexOf(m), 1); if (tab === 'mock') build(); });
    });
    const cur2 = () => list[at];
    function build() {
      const key = at + '/' + list.map((m) => m.name + !!m.img).join() + msg; if (key === shown) return; shown = key; sig = '';
      if (at < 0) {
        root.className = 'gal'; root.replaceChildren(...list.map((m, i) => { const b = html(`<button class="shot"><canvas></canvas><span>${esc(m.name)}</span></button>`); b.onclick = () => open(i); return b; }));
        const a = html(`<button class="shot addp"><span class="big">Add your photo</span><span>${msg ? esc(msg) : 'Or drop one here'}</span></button>`); a.onclick = () => $('photofile').click(); root.append(a);
      } else {
        root.className = 'one'; root.replaceChildren(html(`<div class="mbar"><button class="btn" data-a="all">All mockups</button><b>${esc(cur2().name)}</b></div>`), html('<div class="mwrap"><canvas></canvas><svg></svg></div>'));
        root.querySelector('[data-a=all]').onclick = () => open(-1);
      }
    }
    function open(i) { at = i; msg = ''; build(); buildPanel(); draw(); }
    function paint() {
      const now = JSON.stringify([S(), list.map((m) => ({ ...m, img: !!m.img })), at, view.w, view.h, !!grab]); if (now === sig) return; sig = now;
      if (at < 0) {      // one picture per frame, so the page never stalls
        const cs = [...root.querySelectorAll('.shot canvas')]; let i = 0; cancelAnimationFrame(raf2);
        const step = () => { if (at >= 0 || i >= cs.length) return; if (list[i] && list[i].img) M.render(cs[i], S(), list[i], 640); i++; raf2 = requestAnimationFrame(step); }; step(); return;
      }
      const m = cur2(), c = root.querySelector('canvas'); if (!m.img) return;
      M.render(c, S(), m, grab ? 760 : 1400);
      const k = Math.min((view.w - 48) / c.width, (view.h - 104) / c.height), w = c.width * k, h = c.height * k, wrap = c.parentNode; wrap.style.width = w + 'px'; wrap.style.height = h + 'px';
      const ok = M.convex(m.q), p = m.q.map(([x, y]) => [x * w, y * h]), sv = wrap.querySelector('svg'); sv.setAttribute('viewBox', `0 0 ${w} ${h}`);
      sv.innerHTML = `<path d="M${p.map((q) => q.map(f1).join(' ')).join('L')}Z" class="quad${ok ? '' : ' bad'}"/>` + p.map((q, i) => `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="18" fill="transparent" data-c="${i}"/><circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="7" class="cor"/>`).join('');
    }
    root.addEventListener('pointerdown', (e) => {
      if (at < 0) return; const c = e.target.closest('[data-c]'), q = e.target.closest('.quad'); if (!c && !q) return;
      e.preventDefault(); const r = root.querySelector('.mwrap').getBoundingClientRect(); grab = { i: c ? +c.dataset.c : -1, sx: e.clientX, sy: e.clientY, r, q: C.clone(cur2().q), x: cur2().x, y: cur2().y }; root.setPointerCapture(e.pointerId);
    });
    root.addEventListener('pointermove', (e) => {
      if (!grab) return; const m = cur2(), dx = (e.clientX - grab.sx) / grab.r.width, dy = (e.clientY - grab.sy) / grab.r.height;
      if (grab.i >= 0) { m.q[grab.i] = [clamp(grab.q[grab.i][0] + dx, -.2, 1.2), clamp(grab.q[grab.i][1] + dy, -.2, 1.2)]; if (m.auto) m.ar = clamp(M.mean(m.q, m.img.naturalWidth, m.img.naturalHeight), .2, 5); }
      else if (M.convex(m.q)) {          // drag the logo across its surface
        const I = M.invert(M.homography(m.q)), at2 = (cx, cy) => { const X = (cx - grab.r.left) / grab.r.width, Y = (cy - grab.r.top) / grab.r.height, z = I[6] * X + I[7] * Y + I[8]; return [(I[0] * X + I[1] * Y + I[2]) / z, (I[3] * X + I[4] * Y + I[5]) / z]; }, a = at2(grab.sx, grab.sy), b = at2(e.clientX, e.clientY);
        m.x = clamp(grab.x + b[0] - a[0], 0, 1); m.y = clamp(grab.y + b[1] - a[1], 0, 1); if (Math.abs(m.x - .5) < .012) m.x = .5; if (Math.abs(m.y - .5) < .012) m.y = .5;
      }
      draw();
    });
    const drop = () => { if (grab) { grab = null; sig = ''; draw(); } }; root.addEventListener('pointerup', drop); root.addEventListener('pointercancel', drop);
    function take(f) {
      if (!f) return; const im = new Image(), url = URL.createObjectURL(f);
      im.onload = () => { const name = f.name.replace(/\.\w+$/, '').slice(0, 40); list.push(add({ name, own: true, img: im, ar: clamp(im.naturalWidth / im.naturalHeight, .2, 5) })); open(list.length - 1); };
      im.onerror = () => { URL.revokeObjectURL(url); at = -1; msg = 'That file could not be opened. Use a JPG, PNG or WebP photo.'; build(); buildPanel(); draw(); }; im.src = url;
    }
    $('photofile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; take(f); });
    stage.addEventListener('dragover', (e) => { if (tab === 'mock') e.preventDefault(); }); stage.addEventListener('drop', (e) => { if (tab === 'mock') { e.preventDefault(); take(e.dataTransfer.files[0]); } });
    function panel2() {
      const m = cur2(); if (!m) { panelColour(); return; }
      const f = (k, label, min, max, o) => slider(Object.assign({ label, min, max, step: .01, unit: '%', d: 0, get: () => cur2()[k] * 100, set: (v) => { cur2()[k] = v / 100; } }, { step: 1 }, o));
      let s = sec('Layout'); s.append(seg([['side', A.side, 'Side by side'], ['stack', A.stack, 'Stacked'], ['free', A.free, 'Placed freely'], ['icon', A.icon, 'Icon only'], ['name', A.name, 'Name only']], () => m.arr, (v) => { m.arr = v; draw(); }, 'tall', 'Layout'));
      s = sec('Placement'); s.append(f('size', 'Size', 5, 100), f('x', 'Across', 0, 100), f('y', 'Down', 0, 100), row('Turn', seg([[0, '0°'], [90, '90°'], [180, '180°'], [270, '270°']], () => m.turn, (v) => { m.turn = +v; draw(); }, '', 'Turn')));
      s = sec('Surface'); s.append(slider({ label: 'Shape', min: .2, max: 5, step: .01, d: 2, get: () => cur2().ar, set: (v) => { cur2().ar = v; cur2().auto = false; } }));
      s.append(f('light', 'Photo light', 0, 100)); const fl = sw('', () => m.fill, (v) => { m.fill = v ? 1 : 0; }, 'Fill with background colour'); fl.style.justifySelf = 'end'; const fr = html('<div class="f wide"><span>Fill with background colour</span></div>'); fr.append(fl); s.append(fr);
      s = sec('Logo colour'); s.append(seg([['logo', 'As designed'], ['#111214', 'Black'], ['#ffffff', 'White']], () => m.ink, (v) => { m.ink = v; draw(); }, '', 'Logo colour'));
      const b = html('<div class="adds"></div>'); if (m.home) { const h = html('<button class="btn">Reset corners</button>'); h.onclick = () => { m.q = C.clone(m.home); draw(); }; b.append(h); } if (m.own) { const h = html('<button class="btn">Remove photo</button>'); h.onclick = () => { URL.revokeObjectURL(m.img.src); list.splice(at, 1); open(-1); }; b.append(h); } if (b.children.length) panel.append(b);
    }
    const png = (m) => new Promise((ok) => { const c = document.createElement('canvas'); M.render(c, S(), m, 3000); c.toBlob(ok, 'image/png'); });
    return { build, paint, panel: panel2, list, open, png, now: () => (at < 0 ? null : cur2()), all: () => list.filter((m) => m.img) };
  })();

  /* ------------------------------------------------------------ brand pages */
  const bk = (() => {
    const B = window.Brand, root = $('brand'); let at = -1, key = '', showGrid = false, pal8 = [], ownLogo = null, n = 0, raf3 = 0, shots = null;
    const pics = new Map();           // photos and drawings stay on this computer: page id -> { img, svg, imgs }
    document.head.append(html(`<style>${B.CSS}</style>`));
    const D = () => { const s = S(); if (!s.brand) s.brand = B.fresh(s); return s.brand; };
    const list = () => D().sets[D().set], cur3 = () => list()[at];
    const idOf = (p) => { if (!p.id) p.id = 'p' + (Date.now() % 1e8).toString(36) + (n++); return p.id; };
    const full = (p) => ({ ...p, ...(p.k === 'use' && shots ? { imgs: shots } : {}), ...(pics.get(p.id) || {}) });

    const loaded = {}, want = (f) => [...new Set([400, 500, 600, 700, 800, 900].map((w) => C.nearWeight(f, w)))];
    const srcs = (f) => want(f).map((w) => [w, new URL(C.fontSrc(f, w), location.href).href]);
    function fontReady(f) {
      if (!loaded[f]) { loaded[f] = 1; Promise.all(srcs(f).map(([w, u]) => new FontFace(B.face(f), `url("${u}")`, { weight: String(w) }).load().then((x) => document.fonts.add(x)))).then(() => { loaded[f] = 2; key = ''; draw(); }, () => { delete loaded[f]; }); }
      return loaded[f] === 2;
    }
    const faces = (f) => srcs(f).map(([w, u]) => `@font-face{font-family:"${B.face(f)}";font-weight:${w};src:url("${u}")}`).join('');
    function logo(arr, pos) {
      const own = ownLogo && ownLogo[arr === 'icon' ? 'icon' : 'logo'];
      if (own) return `<svg viewBox="${own.vb.join(' ')}" preserveAspectRatio="${pos}"><g fill="currentColor">${own.body}</g></svg>`;
      const s = S(), a = arr === 'icon' ? 'icon' : ['icon', 'name', 'all'].includes(s.logo.arr) ? 'side' : s.logo.arr;
      return C.svg(s, { arr: a, col: { bg: '#ffffff', icon: 'currentColor', name: 'currentColor' }, attrs: ` preserveAspectRatio="${pos}"` });
    }
    const ratio = () => { const m = logo('logo', '').match(/viewBox="([^"]+)"/)[1].split(' ').map(Number); return m[2] / m[3]; };
    function show(p, i, g) { return B.page(full(p), D(), { logo, no: p.k === 'cover' ? 0 : i + 1, grid: g, ratio: ratio(), min: ownLogo ? null : C.minimum(S()) }); }
    function frame(p, i, w, g) { const [, W, H] = B.SIZES[D().size], k = w / W, f = html(`<span class="fr" style="width:${w}px;height:${H * k}px">${show(p, i, g)}</span>`); f.firstElementChild.style.transform = `scale(${k})`; return f; }

    const NAMES = { cover: 'Cover', say: 'Statement', photo: 'Photo', plan: 'Drawing', logo: 'Logo', space: 'Space and size', dont: 'Do not', colour: 'Colour', tones: 'Lighter tones', type: 'Font', scale: 'Text sizes', grid: 'Grid', table: 'Table', use: 'In use' };
    function mock3() {                // three mockups for the In use page
      const ms = mk.all().filter((m) => m.id).slice(0, 5); if (ms.length < 5) return; const pick = [4, 0, 2].map((i) => ms[i]), c = document.createElement('canvas');
      const s = C.clone(S()); s.col = { bg: '#ffffff', icon: D().pal.ink, name: D().pal.ink }; delete s.brand;
      shots = pick.map((m) => { window.Mockup.render(c, s, m, 1200); return c.toDataURL('image/jpeg', 0.85); });
    }
    let mockKey = '';
    function paint() {
      if (![D().font, D().hf || D().font].map(fontReady).every(Boolean)) { if (!key) root.className = ''; return; }
      if (!ownLogo && list().some((p) => p.k === 'use')) { const s = S(), k = JSON.stringify([s.icon, s.name, s.logo, D().pal.ink, mk.all().length]); if (k !== mockKey) { mockKey = k; mock3(); key = ''; } } else if (ownLogo && shots) { shots = null; mockKey = ''; key = ''; }
      const now = JSON.stringify([S(), at, showGrid, view.w, view.h, stage.clientWidth, stage.clientHeight]); if (now === key) return; key = now;
      if (at >= list().length) at = -1;
      if (at < 0) {
        root.className = 'gal'; const y = root.scrollTop; root.replaceChildren(...list().map((p, i) => { const b = html(`<button class="leaf"><span class="fr"></span><span>${i + 1}. ${NAMES[p.k]}</span></button>`); b.onclick = () => open(i); return b; }));
        const w = root.firstElementChild ? root.firstElementChild.clientWidth : 250; [...root.children].forEach((b, i) => b.replaceChild(frame(list()[i], i, w, showGrid), b.firstElementChild)); root.scrollTop = y; return;
      }
      const [, W, H] = B.SIZES[D().size], w = Math.min(stage.clientWidth - 48, (stage.clientHeight - 104) * W / H), p = cur3();
      root.className = 'one'; root.replaceChildren(html(`<div class="mbar"><button class="btn" data-a="all">All pages</button><b>${at + 1}. ${NAMES[p.k]}</b><button class="ib" data-a="-1" aria-label="Previous page"${at ? '' : ' disabled'}><svg viewBox="0 0 16 16"><path d="m10 3-5 5 5 5"/></svg></button><button class="ib" data-a="1" aria-label="Next page"${at < list().length - 1 ? '' : ' disabled'}><svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5"/></svg></button></div>`), html('<div class="bwrap"></div>'));
      root.lastChild.append(frame(p, at, w, showGrid)); root.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => open(b.dataset.a === 'all' ? -1 : at + +b.dataset.a); });
    }
    function open(i) { at = i; key = ''; panel.scrollTop = 0; buildPanel(); draw(); }
    const field = (label, k, rows) => { const f = html(`<label class="fld"><span>${label}</span><textarea rows="${rows}"></textarea></label>`), t = f.querySelector('textarea'); t.value = cur3()[k] || ''; t.oninput = () => { cur3()[k] = t.value; draw(); }; t.onchange = () => commit(true); return f; };
    const pick = (label, opts, get, set) => { const s = html(`<select class="sel" aria-label="${label}">${opts.map(([v, t]) => `<option value="${esc(v)}"${v === get() ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`); s.onchange = () => { set(s.value); commit(); }; return s; };

    function panelOne() {
      const p = cur3(), vs = B.VAR[p.k];
      let s = sec('Page', (() => { const b = html('<button class="btn mini">Delete page</button>'); b.disabled = list().length < 2; b.onclick = () => { list().splice(at, 1); at = -1; commit(); }; return b; })());
      if (vs) { const l = html('<div class="lay"></div>'); vs.forEach((t, v) => { const b = html(`<button aria-pressed="${v === p.v}"></button>`); if (fontReady(D().font)) b.append(frame({ ...p, v }, at, 130, false)); b.append(t); b.onclick = () => { cur3().v = v; commit(); }; l.append(b); }); s.append(l); }
      if (['cover', 'say', 'photo', 'plan', 'type'].includes(p.k)) { const r = row('Background', seg([['', 'Auto'], ['paper', 'White'], ['soft', 'Light'], ['main', 'Main'], ['ink', 'Black']], () => p.tone || '', (v) => { if (v) cur3().tone = v; else delete cur3().tone; draw(); }, '', 'Background')); r.style.gridTemplateColumns = '1fr'; r.style.marginTop = '12px'; s.append(r); }
      s = sec('Text'); s.append(field('Title', 'title', 2)); s.append(field('Line below', 'sub', 2)); if (p.k === 'cover') s.append(field('Date', 'date', 1)); if (p.k === 'table') s.append(field('Rows (name | value | value, * for bold)', 'rows', 10)); if (['say', 'photo', 'table'].includes(p.k)) s.append(field('Notes (heading, text, then an empty line)', 'notes', 6)); if (p.k === 'plan') s.append(field('Facts (one per line, name: value)', 'facts', 4)); s.append(field('Note at the foot', 'foot', 1));
      if ((p.k === 'cover' && (p.v === 1 || p.v === 2)) || p.k === 'photo') {
        s = sec('Photo', (() => { const b = html(`<button class="btn mini">${(pics.get(p.id) || {}).img ? 'Change' : 'Add photo'}</button>`); b.onclick = () => $('pagefile').click(); return b; })());
        if ((pics.get(p.id) || {}).img) [['px', 'Across'], ['py', 'Down']].forEach(([k, t]) => s.append(slider({ label: t, min: 0, max: 100, unit: '%', get: () => (cur3() && cur3()[k] != null ? cur3()[k] : 50), set: (v) => { cur3()[k] = v; } }))); s.append(html('<p class="hint">Photos stay on this computer. They are not saved in the link.</p>'));
      }
    }
    function panelAll() {
      const d = D(); let s = sec('Pages'); s.append(seg(Object.entries(B.SETS), () => D().set, (v) => { D().set = v; at = -1; setTimeout(commit); }, '', 'Pages'));
      const sz = pick('Page size', Object.entries(B.SIZES).map(([k, v]) => [k, v[0]]), () => d.size, (v) => { D().size = v; }); s.append(row('Page size', sz));
      const sh = html('<div class="adds"><button class="btn">Shuffle layouts</button><button class="btn">Add page</button></div>'); sh.children[0].onclick = () => { list().forEach((p) => { const c = B.VAR[p.k]; if (c) p.v = Math.floor(Math.random() * c.length); }); commit(); };
      const kind = pick('Kind of page', [['photo', 'Photo'], ['say', 'Statement'], ['table', 'Table'], ['cover', 'Cover']], () => addKind, (v) => { addKind = v; }); sh.children[0].classList.add('wide'); s.append(sh.children[0], row('New page', kind));
      sh.children[0].onclick = () => { const p = { k: addKind, v: 0, title: 'Title', sub: '', notes: '', ...(addKind === 'table' ? { rows: 'Item | Amount\nFirst | 10\n* Total | 10' } : {}) }; idOf(p); list().push(p); at = list().length - 1; commit(); }; s.append(sh);
      s = sec('Fonts', (() => { const b = html('<button class="btn mini">Add your font</button>'); b.onclick = () => $('fontfile').click(); return b; })()); const fams = C.families().map((f) => [f, f]);
      s.append(row('Titles', pick('Title font', [['', 'Same as text'], ...fams], () => d.hf, (v) => { D().hf = v; D().hw = C.nearWeight(v || D().font, D().hw); })), row('Text', pick('Text font', fams, () => d.font, (v) => { D().font = v; D().hw = C.nearWeight(D().hf || v, D().hw); })));
      s.append(row('Title case', seg([[0, 'As typed'], [1, 'CAPITALS']], () => D().caps, (v) => { D().caps = +v; setTimeout(commit); }, '', 'Title case')));
      const ws = C.weights(d.hf || d.font); if (ws.length > 1) s.append(slider({ label: 'Weight', min: ws[0], max: ws[ws.length - 1], step: 100, get: () => D().hw, set: (v) => { D().hw = C.nearWeight(D().hf || D().font, v); } }));
      s = sec('Colours'); [['main', 'Main'], ['ink', 'Black'], ['soft', 'Light']].forEach(([k, label]) => {
        const f = html(`<div class="f col"><span>${label}</span><input type="color" aria-label="${label} colour"><input type="text" maxlength="7" aria-label="${label} hex"></div>`), [p, t] = f.querySelectorAll('input'); p.oninput = () => { D().pal[k] = p.value; draw(); }; p.onchange = commit;
        t.onchange = () => { const v = t.value.trim().replace('#', '').toLowerCase(); if (/^[0-9a-f]{6}$/.test(v)) { D().pal[k] = '#' + v; commit(); } else draw(); }; const b = () => { p.value = D().pal[k]; if (document.activeElement !== t) t.value = D().pal[k].slice(1).toUpperCase(); }; binds.push(b); b(); s.append(f);
      });
      if (!pal8.length) pal8 = B.palettes(8); const g = html('<div class="pals"></div>'), fill = () => g.replaceChildren(...pal8.map((q, i) => { const b = html(`<button aria-label="Colour set ${i + 1}"><i style="background:${q.main}"></i><i style="background:${q.ink}"></i><i style="background:${q.soft}"></i></button>`); b.onclick = () => { D().pal = { ...q }; commit(); }; return b; })); fill();
      const sb = html('<button class="btn wide">Shuffle colours</button>'); sb.onclick = () => { pal8 = B.palettes(8); fill(); }; s.append(g, sb);
      s = sec('Grid', (() => sw('Show', () => showGrid, (v) => { showGrid = v; key = ''; draw(); }, 'Show the grid'))());
      [['c', 'Columns', 2, 24], ['r', 'Rows', 2, 24], ['m', 'Margin', 20, 160], ['g', 'Gap', 0, 60]].forEach(([k, label, min, max]) => s.append(slider({ label, min, max, step: 1, d: 0, get: () => D().grid[k], set: (v) => { D().grid[k] = Math.round(v); } })));
      s = sec('Logo', (() => { const b = html(`<button class="btn mini">${ownLogo ? 'Use the Form Lab logo' : 'Use an SVG file'}</button>`); b.onclick = () => { if (ownLogo) { ownLogo = null; keep(); key = ''; buildPanel(); draw(); } else $('logofile').click(); }; return b; })()); if (bad) s.append(html(`<p class="err">${bad}</p>`));
      s.append(html('<label class="fld"><span>Top line on every page</span><input maxlength="60"></label>')); const t = s.lastChild.querySelector('input'); t.value = d.doc; t.oninput = () => { D().doc = t.value; draw(); }; t.onchange = () => commit(true);
    }
    let bad = '', addKind = 'photo';
    $('logofile').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const l = B.readLogo(await f.text()); bad = l ? '' : 'No shapes found in that file. Use an SVG with the letters turned into shapes.'; if (l) { ownLogo = { logo: l, icon: l }; keep(); } key = ''; buildPanel(); draw(); });
    $('pagefile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f || at < 0) return; const id = idOf(cur3()), r = new FileReader(); r.onload = () => { put(id, { img: r.result }); buildPanel(); commit(); }; r.readAsDataURL(f); });
    const put = (id, o) => { pics.set(id, { ...(pics.get(id) || {}), ...o }); keep(); key = ''; draw(); };
    // Logo file and photos are kept in this browser, so a reload does not lose them.
    const db = (fn) => new Promise((ok, no) => { const r = indexedDB.open('formlab', 1); r.onupgradeneeded = () => r.result.createObjectStore('brand'); r.onerror = no; r.onsuccess = () => { const q = fn(r.result.transaction('brand', 'readwrite').objectStore('brand')); q.onsuccess = () => ok(q.result); q.onerror = no; }; });
    let kt = 0, back = false; function keep() { if (!back || embed) return; clearTimeout(kt); kt = setTimeout(() => db((s) => s.put({ logo: ownLogo, pics: [...pics] }, 'own')).catch(() => {}), 150); }
    db((s) => s.get('own')).then((o) => { back = true; if (!o) return; if (!ownLogo && o.logo) ownLogo = o.logo; (o.pics || []).forEach(([k, v]) => { if (!pics.has(k)) pics.set(k, v); }); key = ''; if (tab === 'brand') { buildPanel(); draw(); } }).catch(() => { back = true; });
    function doc2(only) { const l = list().map((p, i) => show(p, i, false)); return B.sheet(only == null ? l : [l[only]], D(), [...new Set([D().font, D().hf || D().font])].map(faces).join(''), location.href); }
    function pdf(only) {              // the browser's own print window saves the PDF
      const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:10px;height:10px;opacity:0;border:0'; f.srcdoc = doc2(only);
      f.onload = async () => { const w = f.contentWindow; await w.document.fonts.ready; const was = document.title; const doc = D().doc || 'Brand', set = B.SETS[D().set].toLowerCase(); document.title = doc.toLowerCase().includes(set) ? doc : `${doc}, ${set}`; w.onafterprint = () => { document.title = was; setTimeout(() => f.remove(), 500); }; w.focus(); w.print(); }; document.body.append(f);
    }
    const files = () => [[B.SETS[D().set], 'PDF', () => pdf()]].concat(at >= 0 ? [['This page', 'PDF', () => pdf(at)]] : []);
    return { paint, panel: () => (at < 0 || !cur3() ? panelAll() : panelOne()), open, files, put, idOf, doc: doc2, data: D, setLogo: (l) => { ownLogo = l; key = ''; draw(); }, ready: () => loaded[D().font] === 2 && loaded[D().hf || D().font] === 2 };
  })();

  /* ------------------------------------------------------------ links and storage */
  const b64 = {
    enc: (o) => { let s = ''; new TextEncoder().encode(JSON.stringify(o)).forEach((c) => { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec: (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))),
  };
  const tidy = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : x)));
  const STORE = 'formlab.v6', TABS = ['icon', 'name', 'logo', 'mock', 'brand'];
  let hashT = 0;
  const link = () => '#t=' + tab + '&s=' + b64.enc({ v: 6, d: tidy(S()) });
  function remember() {
    clearTimeout(hashT);
    hashT = setTimeout(() => {
      if (!embed) history.replaceState(null, '', link());
      try { localStorage.setItem(STORE, JSON.stringify({ v: doc.v.map(tidy), a: doc.a })); } catch (e) { /* storage off or full: the link still works */ }
    }, 200);
  }
  // Reads links from this version and from every earlier one.
  function readLink() {
    const q = new URLSearchParams(location.hash.slice(1)); let v = null;
    if (TABS.includes(q.get('t'))) tab = q.get('t');
    const hx = (c) => (/^[0-9a-f]{6}$/i.test(c || '') ? '#' + c.toLowerCase() : null);
    const old = (icon, fg, bg) => { const n = C.fresh(); n.icon = C.cleanIcon(icon); n.logo.arr = 'icon'; if (hx(fg)) n.col.icon = n.col.name = hx(fg); if (hx(bg)) n.col.bg = hx(bg); return n; };
    try {
      if (q.has('s')) { const o = b64.dec(q.get('s')); v = o.v === 6 ? C.clean(o.d) : o.f ? old(o.f, o.fg, o.bg) : null; }
      else if (q.has('aT')) { const l = {}; Object.keys(C.LEGACY).forEach((k) => { if (q.has(k)) l[k] = typeof C.LEGACY[k] === 'number' ? Number(q.get(k)) : q.get(k); }); v = old(C.fromLegacy(l), q.get('fg'), q.get('bg')); }
      else if (q.has('preset')) { const p = C.STARTS.find((x) => x.name.toLowerCase() === (q.get('preset') === 'minimal' ? 'quarter' : q.get('preset'))); if (p) v = old(p.v); }
    } catch (e) { /* a broken link opens the normal page */ }
    return v;
  }
  function restore() {
    try { const o = JSON.parse(localStorage.getItem(STORE) || 'null'); if (o && Array.isArray(o.v) && o.v.length) { doc.v = o.v.slice(0, 40).map(C.clean); doc.a = clamp(o.a | 0, 0, doc.v.length - 1); } } catch (e) { /* unreadable: start fresh */ }
  }
  function openLink() {
    const v = readLink(); if (!v) return;
    const j = JSON.stringify(tidy(v)), at = doc.v.findIndex((x) => JSON.stringify(tidy(x)) === j);
    if (at >= 0) doc.a = at; else if (doc.v.length === 1 && JSON.stringify(doc.v[0]) === JSON.stringify(C.fresh())) doc.v[0] = v; else { doc.v.push(v); doc.a = doc.v.length - 1; }
    sel = 0;
  }
  function oldSaved() {
    try {
      const a = JSON.parse(localStorage.getItem('formlab.saved.v2') || 'null');
      if (a) return a.filter((x) => x && x.v).map((x) => ({ name: String(x.name || 'Saved'), v: C.cleanIcon(x.v) }));
      return (JSON.parse(localStorage.getItem('formlab.saved.v1') || '[]') || []).filter((x) => x && x.v).map((x) => ({ name: String(x.name || 'Saved'), v: C.cleanIcon(C.fromLegacy(x.v)) }));
    } catch (e) { return []; }
  }
  $('share').onclick = async () => {
    const u = location.origin + location.pathname + link(), b = $('share'), say = (t) => { b.textContent = t; setTimeout(() => { b.textContent = 'Copy link'; }, 1600); };
    try { await navigator.clipboard.writeText(u); say('Link copied'); } catch (e) { history.replaceState(null, '', link()); say('Copy it from the address bar'); }
  };

  /* ------------------------------------------------------------ tracing image */
  const ref = { url: '', o: 40, s: 100, w: 1, h: 1 };
  $('reffile').addEventListener('change', (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const im = new Image(), url = URL.createObjectURL(f);
    im.onload = () => { if (ref.url) URL.revokeObjectURL(ref.url); Object.assign(ref, { url, w: im.naturalWidth, h: im.naturalHeight, s: 100, o: 40, bad: '' }); all(); };
    im.onerror = () => { URL.revokeObjectURL(url); ref.bad = 'This image could not be opened. Use a PNG, JPG, WebP or SVG file.'; all(); };
    im.src = url;
  });
  function panelRef() {
    const b = html(`<button class="btn mini">${ref.url ? 'Remove' : 'Add image'}</button>`); b.onclick = () => { if (ref.url) { URL.revokeObjectURL(ref.url); ref.url = ''; all(); } else $('reffile').click(); };
    const s = sec('Tracing image', b); if (ref.bad && !ref.url) s.append(html(`<p class="err">${ref.bad}</p>`));
    if (ref.url) s.append(slider({ label: 'Opacity', min: 5, max: 100, unit: '%', get: () => ref.o, set: (v) => { ref.o = v; } }), slider({ label: 'Size', min: 20, max: 250, unit: '%', get: () => ref.s, set: (v) => { ref.s = v; } }));
  }
  function drawRef() { if (!ref.url) return ''; const k = 800 / Math.max(ref.w, ref.h) * ref.s / 100, w = ref.w * k, h = ref.h * k; return `<image href="${ref.url}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" transform="${T()}" opacity="${ref.o / 100}" pointer-events="none"/>`; }

  /* ------------------------------------------------------------ present: the icon builds up, then the logo */
  const pr = { on: false, t: 0 }, ps = $('present-stage');
  function present(on) {
    pr.on = on; clearTimeout(pr.t); ps.hidden = !on; if (!on) { if (document.fullscreenElement) document.exitFullscreen(); $('present').focus(); draw(); return; }
    if (ps.requestFullscreen) ps.requestFullscreen().catch(() => {});
    ps.focus(); let vi = doc.a;
    const run = () => {
      const s = doc.v[vi % doc.v.length], ic = s.icon, full = C.compose(ic), fr = { frame: { cx: full.frame.cx, cy: full.frame.cy, k: full.frame.k } }, fg = dark(s.col.bg) ? '#ffffff' : '#111214', steps = [];
      const outline = (n) => full.layers.slice(0, n).map((l) => [l.d].concat(l.copies.map((c) => c.d)).map((d) => `<path d="${d}" fill="none" stroke="${fg}" stroke-opacity=".5" stroke-dasharray="7 5" vector-effect="non-scaling-stroke"/>`).join('')).join('');
      const fr1 = (d, n) => `<svg viewBox="-520 -520 1040 1040">${`<path d="${d}" fill="${s.col.icon}" fill-rule="evenodd"/>`}${outline(n)}</svg>`;
      ic.layers.forEach((_, i) => steps.push([fr1(C.compose(ic, { ...fr, stop: i }).d, i + 1), 850]));
      [['sym', ic.sym !== 'none'], ['round', ic.round > 0], ['contour', ic.conOn]].forEach(([k, on2]) => { if (on2) steps.push([fr1(C.compose(ic, { ...fr, stop: k }).d, ic.layers.length), 850]); });
      steps.push([fr1(full.d, 0), 1100], [C.svg(s, { attrs: ' class="whole"' }), 3000]);
      ps.style.background = s.col.bg; let i = 0;
      const next = () => { if (!pr.on) return; if (i >= steps.length) { vi++; return run(); } ps.firstElementChild.innerHTML = steps[i][0]; pr.t = setTimeout(next, steps[i++][1]); };
      next();
    };
    run();
  }
  $('present').onclick = () => { closeEdit(); present(true); };
  ps.onclick = () => present(false);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && pr.on) present(false); });

  /* ------------------------------------------------------------ shell */
  function setTab(t) { tab = t; ui.board = false; closeEdit(); panel.scrollTop = 0; all(); }
  document.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); };
  $('undo').onclick = () => go(-1); $('redo').onclick = () => go(1);
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox', k = e.key.toLowerCase();
    if (pr.on) { if (e.key === 'Escape') present(false); return; }
    if (e.key === 'Escape') { closeMenus(); if (ui.board) { ui.board = false; board(); draw(); } }
    if (typing) return;
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return go(e.shiftKey ? 1 : -1); }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); return go(1); }
    if (tab !== 'icon' || ui.board || e.target.type === 'range') return;
    if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); if (S().icon.layers.length < 6) { const l = C.clone(cur()); l.x += 8; l.y += 8; S().icon.layers.push(l); sel = S().icon.layers.length - 1; commit(); } return; }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); return del(sel); }
    const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (d) { e.preventDefault(); const m = e.shiftKey ? 5 : 0.5; cur().x += d[0] * m; cur().y += d[1] * m; commit(); }
  });
  function all() {
    document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $('undo').disabled = hp === 0; $('redo').disabled = hp === hist.length - 1;
    buildVersions(); buildPanel(); buildTools(); board(); draw(); remember();
  }
  const saved = oldSaved();
  C.loadFont('Geist', 600).then(() => {
    restore(); openLink(); hist = [JSON.stringify(doc)]; hp = 0;
    let ft = 0; C.hooks.font = () => { clearTimeout(ft); ft = setTimeout(() => { buildVersions(); fontRows(); board(); draw(); }, 30); };
    all(); new ResizeObserver(draw).observe(stage);
    window.addEventListener('hashchange', () => { openLink(); commit(); all(); });
  });
  window.FormLab = { mk, bk, S, doc: () => doc, setTab, ui, draw, link };
})();
