/*
 * Form Lab interface (v0.5). Reads controls, turns them into an engine spec,
 * renders the result, the construction drawing, the recipe and small-size previews.
 * No geometry lives here.
 */
(function () {
  'use strict';

  const Engine = window.FormEngine;
  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------------ units (slider -> sheet) */

  const SIZE_U = 6;       // width / height
  const POS_U = 5;        // position
  const ROUND_U = 2;      // corner rounding of the finished form
  const CON_U = 2;        // contour weight / gap
  const CUT_W_U = 1.5;    // cut width
  const CUT_P_U = 3;      // cut position
  const CUT_G_U = 2;      // cut spacing
  const MAX_LAYERS = 6;

  /* ------------------------------------------------------------------ model */

  const LAYER = { t: 'rect', n: 6, w: 50, h: 50, r: 20, rot: 0, sk: 0, x: 0, y: 0, op: 'union', rep: 'none', repN: 4, repG: 120 };
  const FORM = {
    sym: 'none', symN: 3, round: 0,
    conOn: 0, conN: 3, conW: 10, conG: 4,
    cutOn: 0, cutM: 'parallel', cutN: 1, cutA: 45, cutW: 12, cutP: 0, cutG: 40, cutT: 0,
    fRot: 0, centre: 1,
  };
  const FORM_KEYS = Object.keys(FORM);
  const LAYER_KEYS = Object.keys(LAYER);

  const layer = (o) => Object.assign({}, LAYER, o);
  const form = (layers, f) => Object.assign({}, FORM, f || {}, { layers: layers.map(layer) });

  // v0.4 and earlier described two shapes A and B; convert those (old links, saved forms, presets).
  const LEGACY = {
    aT: 'rect', aN: 6, aW: 70, aH: 70, aR: 20, aRot: 0, aSk: 0, aX: 0, aY: 0,
    bT: 'rect', bN: 6, bS: 60, bH: 100, bR: 20, bX: 0, bY: 0, bRot: 0, bSk: 0,
    rep: 'none', repN: 4, repG: 120, op: 'subtract', mir: 'none',
    cutOn: 0, cutM: 'parallel', cutN: 1, cutA: 45, cutW: 12, cutP: 0, cutG: 40, fRot: 0, centre: 1,
  };
  function fromLegacy(v) {
    v = Object.assign({}, LEGACY, v);
    const W = v.aW * SIZE_U;
    const H = v.aH * SIZE_U;
    const A = { t: v.aT, n: v.aN, w: v.aW, h: v.aH, r: v.aR, rot: v.aRot, sk: v.aSk, x: v.aX, y: v.aY };
    const B = {
      t: v.bT, n: v.bN, r: v.bR, rot: v.bRot, sk: v.bSk,
      w: v.aW * v.bS / 100, h: v.aH * (v.bS / 100) * (v.bH / 100),
      x: v.aX + (v.bX / 100) * W / POS_U, y: v.aY + (v.bY / 100) * H / POS_U,
      op: v.op, rep: v.rep, repN: v.repN, repG: v.repG,
    };
    return form([A, B], {
      sym: { none: 'none', x: 'x', y: 'y', xy: 'xy' }[v.mir] || 'none',
      cutOn: v.cutOn, cutM: v.cutM, cutN: v.cutN, cutA: v.cutA, cutW: v.cutW, cutP: v.cutP, cutG: v.cutG,
      fRot: v.fRot, centre: v.centre,
    });
  }

  // Original forms, one per technique. Every value is an ordinary control setting.
  const PRESETS = [
    { id: 'blank', name: 'Blank', v: form([{ t: 'rect', w: 60, h: 60, r: 12 }]) },
    { id: 'petal', name: 'Petal', v: fromLegacy({ aT: 'circle', aW: 84, aH: 84, bT: 'circle', bS: 50, bY: -50, rep: 'radial', repN: 8, op: 'exclude' }) },
    { id: 'soft', name: 'Soft', v: fromLegacy({ aT: 'circle', aW: 76, aH: 76, bT: 'circle', bS: 100, bY: -34, rep: 'radial', repN: 3, op: 'exclude' }) },
    { id: 'angular', name: 'Angular', v: fromLegacy({ aT: 'rect', aW: 22, aH: 74, aR: 6, aSk: -30, bT: 'rect', bS: 100, bR: 6, bX: 150, bY: 0, bSk: 30, op: 'union', mir: 'x', cutOn: 1, cutM: 'parallel', cutN: 1, cutA: 0, cutW: 8 }) },
    { id: 'open', name: 'Open', v: fromLegacy({ aT: 'rect', aW: 80, aH: 80, aR: 100, bT: 'circle', bS: 46, op: 'subtract', cutOn: 1, cutM: 'parallel', cutN: 5, cutA: 0, cutW: 9, cutG: 40 }) },
    { id: 'minimal', name: 'Minimal', v: fromLegacy({ aT: 'circle', aW: 76, aH: 76, bT: 'rect', bS: 100, bR: 0, bX: 50, bY: 50, op: 'subtract', cutOn: 1, cutM: 'parallel', cutN: 1, cutA: 135, cutW: 10, cutP: -18 }) },
    { id: 'heavy', name: 'Heavy', v: fromLegacy({ aT: 'poly', aN: 6, aW: 84, aH: 84, aR: 30, aRot: 30, bT: 'poly', bN: 6, bS: 40, bR: 30, bRot: 30, op: 'subtract', cutOn: 1, cutM: 'radial', cutN: 3, cutA: 90, cutW: 12 }) },
    { id: 'grid', name: 'Grid', v: fromLegacy({ aT: 'rect', aW: 80, aH: 80, aR: 22, bT: 'rect', bS: 20, bR: 40, rep: 'grid', repN: 3, repG: 170, op: 'subtract', fRot: 45 }) },
    // v0.5 techniques: layers, whole-form symmetry, rounding, contour lines, tapered cuts
    { id: 'pinwheel', name: 'Pinwheel', v: form([{ t: 'rect', w: 20, h: 46, r: 100, sk: 24, y: -24 }, { t: 'circle', w: 14, h: 14, op: 'subtract' }], { sym: 'rot', symN: 6 }) },
    { id: 'weave', name: 'Weave', v: form([{ t: 'rect', w: 100, h: 17, r: 100, rot: 45 }, { t: 'rect', w: 104, h: 31, r: 100, rot: -45, op: 'subtract' }, { t: 'rect', w: 100, h: 17, r: 100, rot: -45, op: 'union' }]) },
    { id: 'leaf', name: 'Leaf', v: form([{ t: 'circle', w: 84, h: 84, x: -15 }, { t: 'circle', w: 84, h: 84, x: 15, op: 'intersect' }], { conOn: 1, conN: 3, conW: 8, conG: 4, fRot: 45 }) },
    { id: 'arch', name: 'Arch', v: form([{ t: 'rect', w: 76, h: 84, r: 100, y: 0 }, { t: 'rect', w: 80, h: 40, r: 0, y: 34, op: 'subtract' }], { conOn: 1, conN: 3, conW: 7, conG: 4 }) },
    { id: 'shutter', name: 'Shutter', v: form([{ t: 'poly', n: 6, w: 84, h: 84, r: 25, rot: 30 }, { t: 'circle', w: 16, h: 16, op: 'subtract' }], { cutOn: 1, cutM: 'radial', cutN: 3, cutA: 90, cutW: 2, cutT: 14 }) },
    { id: 'modules', name: 'Modules', v: form([{ t: 'rect', w: 20, h: 20, r: 0, rep: 'grid', repN: 3, repG: 100 }, { t: 'rect', w: 20, h: 20, r: 0, rep: 'grid', repN: 2, repG: 200, op: 'subtract' }], { round: 10 }) },
  ];
  const DEFAULT_PRESET = PRESETS[1];

  const SHAPES = [
    { id: 'rect', label: 'Square', icon: '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/>' },
    { id: 'circle', label: 'Circle', icon: '<circle cx="8" cy="8" r="5.8"/>' },
    { id: 'poly', label: 'Polygon', icon: '<path d="M8 2.2 13.1 5.1V10.9L8 13.8 2.9 10.9V5.1Z"/>' },
  ];
  // icons: square (2,2)-(10,10) and circle at (10,10) r4
  const OPS = [
    { id: 'union', label: 'Union', d: 'M2 2H10V6A4 4 0 1 1 6 10H2Z' },
    { id: 'subtract', label: 'Subtract', d: 'M2 2H10V6A4 4 0 0 0 6 10H2Z' },
    { id: 'intersect', label: 'Intersect', d: 'M10 6A4 4 0 0 0 6 10H10Z' },
    { id: 'exclude', label: 'Exclude', d: 'M2 2H10V6A4 4 0 0 0 6 10H2ZM10 6A4 4 0 1 1 6 10H10Z' },
  ];
  const REPEATS = [{ id: 'none', label: 'None' }, { id: 'radial', label: 'Radial' }, { id: 'row', label: 'Row' }, { id: 'grid', label: 'Grid' }];
  const SYMS = [{ id: 'none', label: 'Off' }, { id: 'x', label: '↔' }, { id: 'y', label: '↕' }, { id: 'xy', label: 'Both' }, { id: 'rot', label: 'Rotate' }];
  const CUTMODES = [{ id: 'parallel', label: 'Parallel' }, { id: 'radial', label: 'Radial' }];
  const ENUMS = { 'L.t': SHAPES, 'L.op': OPS, 'L.rep': REPEATS, sym: SYMS, cutM: CUTMODES };
  const LAYER_ENUMS = ['t', 'op', 'rep'];

  const SCHEMES = [
    { id: 'paper', name: 'Paper', fg: '#111214', bg: '#ecebe5' },
    { id: 'carbon', name: 'Carbon', fg: '#ecebe5', bg: '#161719' },
    { id: 'blueprint', name: 'Blueprint', fg: '#ffffff', bg: '#1d3fa6' },
    { id: 'industrial', name: 'Industrial', fg: '#111214', bg: '#ef6a22' },
    { id: 'inverse', name: 'Inverse', fg: '#ffffff', bg: '#000000' },
  ];

  const state = Object.assign(clone(DEFAULT_PRESET.v), {
    sel: 0,
    fg: SCHEMES[0].fg, bg: SCHEMES[0].bg, guides: 1,
    xBg: 1, xGuides: 0, xSize: '1024',
    ref: 0, refO: 40, refS: 100, refX: 0, refY: 0,
  });
  let basePreset = DEFAULT_PRESET;
  let last = null;
  const api = {};   // filled at the end; present.js hooks onEdit

  function clone(v) {
    const o = {};
    FORM_KEYS.forEach((k) => { o[k] = v[k]; });
    o.layers = v.layers.map((l) => Object.assign({}, l));
    return o;
  }
  const geo = () => clone(state);
  const cur = () => state.layers[Math.min(state.sel, state.layers.length - 1)];
  const sameGeo = (a, b) => JSON.stringify(clone(a)) === JSON.stringify(clone(b));

  const FIXED_FRAME = { cx: 0, cy: 0, k: 1 };
  let frozenFrame = null;   // held still while dragging

  function toSpec(s, extra) {
    return Object.assign({
      layers: s.layers.map((L) => ({
        type: L.t, n: L.n, w: L.w * SIZE_U, h: L.h * SIZE_U, round: L.r / 100,
        x: L.x * POS_U, y: L.y * POS_U, rot: L.rot, skew: L.sk, op: L.op,
        repeat: { mode: L.rep, count: L.repN, gap: L.repG / 100 },
      })),
      symmetry: { mode: s.sym, n: s.symN },
      round: s.round * ROUND_U,
      contour: { on: !!s.conOn, count: s.conN, weight: s.conW * CON_U, gap: s.conG * CON_U },
      cut: { on: !!s.cutOn, mode: s.cutM, count: s.cutN, angle: s.cutA, width: s.cutW * CUT_W_U, pos: s.cutP * CUT_P_U, gap: s.cutG * CUT_G_U, taper: s.cutM === 'radial' ? s.cutT : 0 },
      form: { rot: s.fRot },
      frame: frozenFrame || (s.centre >= 0.5 ? null : FIXED_FRAME),
    }, extra || {});
  }

  /* ------------------------------------------------------------------ recipe */

  const POLY_NAMES = { 3: 'triangle', 4: 'diamond', 5: 'pentagon', 6: 'hexagon', 7: 'heptagon', 8: 'octagon' };
  const rd = Math.round;
  function shapeName(L) {
    const eq = Math.abs(L.w - L.h) < 0.5;
    if (L.t === 'circle') return eq ? 'circle' : 'ellipse';
    if (L.t === 'poly') return POLY_NAMES[rd(L.n)] || `${rd(L.n)}-gon`;
    return eq ? 'square' : 'rectangle';
  }
  function moves(L) {
    const m = [];
    if (rd(L.rot)) m.push(`turned ${rd(L.rot)}°`);
    if (rd(L.sk)) m.push(`skewed ${rd(L.sk)}°`);
    return m.length ? ' ' + m.join(', ') : '';
  }
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const VERB = { union: 'Add', subtract: 'Subtract', intersect: 'Keep the overlap with', exclude: 'Exclude' };

  // Each step names the stage it illustrates, so the build animation can follow it.
  function recipe(s) {
    const steps = [];
    s.layers.forEach((L, i) => {
      const nm = shapeName(L);
      let t = (i === 0 ? cap(nm) : `${VERB[L.op]} ${/^[aeiou]/.test(nm) ? 'an' : 'a'} ${nm}`) + moves(L);
      if (L.rep === 'radial') t += ` × ${rd(L.repN)} around the centre`;
      if (L.rep === 'row') t += ` × ${Math.min(rd(L.repN), 8)} in a row`;
      if (L.rep === 'grid') { const n = Math.min(rd(L.repN), 5); t += ` in a ${n}×${n} grid`; }
      steps.push({ text: t, stage: i });
    });
    if (s.sym !== 'none') {
      steps.push({ stage: 'sym', text: s.sym === 'rot' ? `Repeat ${rd(s.symN)}× around the centre` : { x: 'Mirror left to right', y: 'Mirror top to bottom', xy: 'Mirror both ways' }[s.sym] });
    }
    if (s.round >= 1) steps.push({ stage: 'round', text: `Round every corner ${rd(s.round * ROUND_U)}` });
    if (s.conOn) steps.push({ stage: 'contour', text: `${rd(s.conN)} contour line${rd(s.conN) > 1 ? 's' : ''}` });
    if (s.cutOn && (s.cutW > 0 || (s.cutM === 'radial' && s.cutT > 0))) {
      steps.push({ stage: 'cut', text: s.cutM === 'radial'
        ? `${rd(s.cutN)} radial cut${rd(s.cutN) > 1 ? 's' : ''}${s.cutT ? ', tapered' : ''}`
        : (rd(s.cutN) > 1 ? `${rd(s.cutN)} parallel cuts at ${rd(s.cutA)}°` : `Cut at ${rd(s.cutA)}°`) });
    }
    if (rd(s.fRot)) steps.push({ stage: 'turn', text: `Turn ${rd(s.fRot)}°` });
    return steps;
  }

  /* ------------------------------------------------------------------ controls */

  const isL = (k) => k.startsWith('L.');
  function get(k) { return isL(k) ? cur()[k.slice(2)] : state[k]; }
  function put(k, v) { if (isL(k)) cur()[k.slice(2)] = v; else state[k] = v; }

  const notCircle = (s, L) => L.t !== 'circle';
  const GROUPS = [
    // Tracing reference: shown on the canvas only, never exported, saved or put in the link.
    { title: 'Reference', id: 'group-ref', refBox: true, items: [
      { key: 'refO', label: 'Opacity', min: 5, max: 100, unit: '%', def: 40, show: (s) => !!s.ref },
      { key: 'refS', label: 'Size', min: 20, max: 200, unit: '%', def: 100, show: (s) => !!s.ref },
      { key: 'refX', label: 'Horizontal', min: -50, max: 50, def: 0, show: (s) => !!s.ref },
      { key: 'refY', label: 'Vertical', min: -50, max: 50, def: 0, show: (s) => !!s.ref },
    ] },
    { title: 'Layers', id: 'group-layers', layerList: true },
    { title: 'Layer', id: 'group-layer', items: [
      { kind: 'seg', key: 'L.t', options: SHAPES, aria: 'Layer shape' },
      { key: 'L.n', label: 'Sides', min: 3, max: 8, show: (s, L) => L.t === 'poly' },
      { key: 'L.w', label: 'Width', min: 5, max: 150 },
      { key: 'L.h', label: 'Height', min: 5, max: 150 },
      { key: 'L.r', label: 'Corner radius', min: 0, max: 100, unit: '%', show: notCircle },
      { key: 'L.rot', label: 'Rotation', min: -180, max: 180, unit: '°' },
      { key: 'L.sk', label: 'Skew', min: -45, max: 45, unit: '°' },
      { key: 'L.x', label: 'Horizontal position', min: -90, max: 90 },
      { key: 'L.y', label: 'Vertical position', min: -90, max: 90 },
      { kind: 'seg', key: 'L.op', options: OPS, aria: 'Combine with the layers below', icons: 'op', label: 'Combine with layers below', show: (s) => s.sel > 0 },
      { kind: 'seg', key: 'L.rep', options: REPEATS, aria: 'Repeat this layer', label: 'Repeat' },
      { key: 'L.repN', label: 'Copies', min: 2, max: 12, show: (s, L) => L.rep !== 'none' },
      { key: 'L.repG', label: 'Spacing', min: 40, max: 250, unit: '%', show: (s, L) => L.rep === 'row' || L.rep === 'grid' },
    ] },
    { title: 'Symmetry', items: [
      { kind: 'seg', key: 'sym', options: SYMS, aria: 'Symmetry' },
      { key: 'symN', label: 'Copies', min: 2, max: 8, show: (s) => s.sym === 'rot' },
    ] },
    { title: 'Corners', items: [
      { key: 'round', label: 'Round every corner', min: 0, max: 60 },
    ] },
    { title: 'Contour', toggle: 'conOn', id: 'group-contour', items: [
      { key: 'conN', label: 'Lines', min: 1, max: 10 },
      { key: 'conW', label: 'Weight', min: 2, max: 40 },
      { key: 'conG', label: 'Gap', min: 1, max: 20 },
    ] },
    { title: 'Cut', toggle: 'cutOn', id: 'group-cut', items: [
      { kind: 'seg', key: 'cutM', options: CUTMODES, aria: 'Cut type' },
      { key: 'cutN', label: 'Count', min: 1, max: 12 },
      { key: 'cutA', label: 'Angle', min: 0, max: 180, unit: '°' },
      { key: 'cutW', label: 'Width', min: 0, max: 80 },
      { key: 'cutT', label: 'Taper', min: 0, max: 60, unit: '°', show: (s) => s.cutM === 'radial' },
      { key: 'cutP', label: 'Position', min: -100, max: 100 },
      { key: 'cutG', label: 'Spacing', min: 10, max: 120, show: (s) => s.cutM === 'parallel' && s.cutN > 1 },
    ] },
    { title: 'Form', items: [
      { key: 'fRot', label: 'Rotation', min: 0, max: 360, unit: '°' },
    ], colours: true },
    { title: 'Export', exportOpts: true },
  ];

  const RANGES = {};
  GROUPS.forEach((g) => (g.items || []).forEach((it) => { if (it.kind !== 'seg') RANGES[it.key] = it; }));

  /* ------------------------------------------------------------------ panel */

  const inputs = {};
  const rows = [];

  function el(tag, attrs, html) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'class') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (html != null) n.innerHTML = html;
    return n;
  }

  function sliderRow(it) {
    const row = el('div', { class: 'ctl' });
    const id = 'c-' + it.key.replace('.', '-');
    const label = el('label', { for: id, title: 'Double-click to reset' }, it.label);
    const out = el('output', { for: id });
    const input = el('input', { type: 'range', id, min: it.min, max: it.max, step: it.step || 1 });
    let gesture = false;
    input.addEventListener('input', () => {
      if (!gesture) { pushUndo(); gesture = true; }
      put(it.key, Number(input.value));
      sync();
      changed();
    });
    input.addEventListener('change', () => { gesture = false; });
    label.addEventListener('dblclick', () => {
      pushUndo();
      const base = isL(it.key) ? (basePreset.v.layers[state.sel] || LAYER)[it.key.slice(2)] : basePreset.v[it.key];
      put(it.key, base != null ? base : it.def != null ? it.def : (isL(it.key) ? LAYER[it.key.slice(2)] : FORM[it.key]));
      sync();
      changed();
    });
    row.append(label, out, input);
    inputs[it.key] = { input, out, unit: it.unit || '', it };
    if (it.show) rows.push({ row, show: it.show });
    return row;
  }

  function segRow(it) {
    const wrap = el('div', { class: 'seg-wrap' });
    if (it.label) wrap.append(el('div', { class: 'seg-label' }, it.label));
    const seg = el('div', { class: 'seg' + (it.icons ? ' seg-icons' : ''), role: 'radiogroup', 'aria-label': it.aria });
    seg.style.gridTemplateColumns = `repeat(${it.options.length}, 1fr)`;
    const name = 'r-' + it.key.replace('.', '-');
    it.options.forEach((o) => {
      const id = `${name}-${o.id}`;
      const r = el('input', { type: 'radio', name, id, value: o.id });
      r.addEventListener('change', () => { pushUndo(); put(it.key, o.id); sync(); changed(); });
      let icon = '';
      if (it.icons === 'op') {
        icon = `<svg viewBox="0 0 16 16" aria-hidden="true"><path class="o-fill" fill-rule="evenodd" d="${o.d}"/>` +
          '<rect class="o-line" x="2" y="2" width="8" height="8"/><circle class="o-line" cx="10" cy="10" r="4"/></svg>';
      } else if (o.icon) {
        icon = `<svg viewBox="0 0 16 16" aria-hidden="true" class="s-icon">${o.icon}</svg>`;
      }
      seg.append(r, el('label', { for: id }, icon + `<span>${o.label}</span>`));
      inputs[id] = { input: r, radio: it.key, value: o.id };
    });
    wrap.append(seg);
    if (it.show) rows.push({ row: wrap, show: it.show });
    return wrap;
  }

  function switchEl(key, text) {
    const lab = el('label', { class: 'switch' });
    const input = el('input', { type: 'checkbox', id: 'c-' + key });
    if (!text) input.setAttribute('aria-label', 'Enable');
    input.addEventListener('change', () => { pushUndo(); state[key] = input.checked ? 1 : 0; sync(); changed(); });
    lab.append(input, el('span', { class: 'track', 'aria-hidden': 'true' }), el('span', { class: 'switch-label' }, text));
    inputs[key] = { input, check: true };
    return lab;
  }

  function buildPanel() {
    const panel = $('panel');

    const pre = el('section', { class: 'group' });
    pre.append(el('div', { class: 'group-head' }, '<h2>Start from</h2>'));
    pre.append(el('div', { class: 'chips', role: 'group', 'aria-label': 'Presets', id: 'chips' }));
    panel.append(pre);
    renderChips();

    GROUPS.forEach((g) => {
      const sec = el('section', { class: 'group', 'aria-label': g.title });
      if (g.id) sec.id = g.id;
      const head = el('div', { class: 'group-head' }, `<h2${g.id === 'group-layer' ? ' id="layer-title"' : ''}>${g.title}</h2>`);
      if (g.toggle) head.append(switchEl(g.toggle, ''));
      if (g.layerList) {
        const addBtn = el('button', { type: 'button', class: 'mini', id: 'layer-add', title: 'Add a layer' }, '+ Add');
        addBtn.addEventListener('click', addLayer);
        head.append(addBtn);
      }
      sec.append(head);
      if (g.refBox) sec.append(refControls());
      if (g.layerList) sec.append(el('ol', { class: 'layers', id: 'layer-list', 'aria-label': 'Layers, bottom first' }));

      (g.items || []).forEach((it) => sec.append(it.kind === 'seg' ? segRow(it) : sliderRow(it)));

      if (g.colours) {
        const row = el('div', { class: 'row' });
        const sw = el('div', { class: 'swatches', role: 'group', 'aria-label': 'Colour schemes' });
        SCHEMES.forEach((s) => {
          const b = el('button', { type: 'button', class: 'swatch', 'data-scheme': s.id, 'aria-label': s.name, title: s.name, style: `background:${s.bg}` },
            `<span style="background:${s.fg}"></span>`);
          b.addEventListener('click', () => { state.fg = s.fg; state.bg = s.bg; sync(); changed(); });
          sw.append(b);
        });
        const pk = el('div', { class: 'pickers' });
        [['fg', 'FG', 'Foreground colour'], ['bg', 'BG', 'Background colour']].forEach(([k, t, aria]) => {
          const lab = el('label', { class: 'picker', title: aria });
          const c = el('input', { type: 'color', 'aria-label': aria });
          c.addEventListener('input', () => { state[k] = c.value; sync(); changed(); });
          lab.append(c, document.createTextNode(t));
          pk.append(lab);
          inputs[k] = { input: c, colour: true };
        });
        row.append(sw, pk);
        sec.append(row);
        const g2 = el('div', { class: 'row' });
        g2.append(switchEl('guides', 'Geometry'), el('span', { class: 'note', style: 'margin:0' }, '<kbd>G</kbd>'));
        sec.append(g2);
        const g3 = el('div', { class: 'row', title: 'Off: shapes stay exactly where you put them (used for tracing)' });
        g3.append(switchEl('centre', 'Centre on sheet'));
        sec.append(g3);
      }

      if (g.exportOpts) {
        const box = el('div', { class: 'checks' });
        box.append(switchEl('xBg', 'Background'), switchEl('xGuides', 'Construction lines'));
        sec.append(box);
        const sz = el('div', { class: 'row' });
        sz.append(el('span', { class: 'switch-label' }, 'PNG size'), segRow({ key: 'xSize', options: [{ id: '512', label: '512' }, { id: '1024', label: '1024' }, { id: '2048', label: '2048' }], aria: 'PNG size' }));
        sec.append(sz);
        const row = el('div', { class: 'row' });
        const c = el('button', { type: 'button', class: 'btn' }, 'Copy SVG');
        const d = el('button', { type: 'button', class: 'btn' }, 'SVG');
        const p = el('button', { type: 'button', class: 'btn btn-primary' }, 'PNG');
        c.addEventListener('click', copySVG);
        d.addEventListener('click', downloadSVG);
        p.addEventListener('click', downloadPNG);
        row.append(c, el('span', { class: 'spacer' }), d, p);
        sec.append(row);
      }

      panel.append(sec);
    });
  }

  /* ------------------------------------------------------------------ layers list */

  const ICON = Object.fromEntries(SHAPES.map((s) => [s.id, s.icon]));

  function renderLayers() {
    const list = $('layer-list');
    list.innerHTML = '';
    state.layers.forEach((L, i) => {
      const li = el('li', { class: 'layer-row' + (i === state.sel ? ' on' : '') });
      const reps = L.rep === 'none' ? '' : ' · ×' + (L.rep === 'grid' ? Math.min(rd(L.repN), 5) ** 2 : rd(L.repN));
      const pick = el('button', { type: 'button', class: 'layer-pick', 'aria-pressed': String(i === state.sel), title: 'Select layer' },
        `<span class="layer-n">${i + 1}</span><svg viewBox="0 0 16 16" class="s-icon" aria-hidden="true">${ICON[L.t]}</svg>` +
        `<span class="layer-name">${cap(shapeName(L))}</span>` +
        `<span class="layer-op">${i === 0 ? 'base' : OPS.find((o) => o.id === L.op).label.toLowerCase()}${reps}</span>`);
      pick.addEventListener('click', () => { state.sel = i; hasSelection = true; sync(); render(); });
      const tools = el('span', { class: 'layer-tools' });
      const mk = (txt, title, fn, dis) => {
        const b = el('button', { type: 'button', class: 'mini icon', title, 'aria-label': `${title} (layer ${i + 1})` }, txt);
        if (dis) b.disabled = true;
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
        tools.append(b);
      };
      mk('↓', 'Move down', () => moveLayer(i, -1), i === 0);
      mk('↑', 'Move up', () => moveLayer(i, 1), i === state.layers.length - 1);
      mk('⧉', 'Duplicate', () => duplicateLayer(i), state.layers.length >= MAX_LAYERS);
      mk('×', 'Delete', () => deleteLayer(i), state.layers.length <= 1);
      li.append(pick, tools);
      list.append(li);
    });
    $('layer-add').disabled = state.layers.length >= MAX_LAYERS;
  }

  function addLayer() {
    if (state.layers.length >= MAX_LAYERS) return;
    pushUndo();
    const base = cur();
    const s = Math.max(10, rd(Math.min(base.w, base.h) * 0.5));
    state.layers.push(layer({ t: 'circle', w: s, h: s, x: clampKey('L.x', base.x + base.w * 0.5), y: base.y, op: 'subtract' }));
    state.sel = state.layers.length - 1;
    hasSelection = true;
    sync();
    changed();
  }
  function duplicateLayer(i) {
    if (state.layers.length >= MAX_LAYERS) return;
    pushUndo();
    const L = Object.assign({}, state.layers[i], { x: clampKey('L.x', state.layers[i].x + 8), y: clampKey('L.y', state.layers[i].y + 8) });
    state.layers.splice(i + 1, 0, L);
    state.sel = i + 1;
    sync();
    changed();
  }
  function deleteLayer(i) {
    if (state.layers.length <= 1) return;
    pushUndo();
    state.layers.splice(i, 1);
    state.sel = Math.min(state.sel, state.layers.length - 1);
    sync();
    changed();
  }
  function moveLayer(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= state.layers.length) return;
    pushUndo();
    const t = state.layers[i];
    state.layers[i] = state.layers[j];
    state.layers[j] = t;
    if (state.sel === i) state.sel = j; else if (state.sel === j) state.sel = i;
    sync();
    changed();
  }

  /* ------------------------------------------------------------------ sync */

  function fmt(key, v) {
    const u = inputs[key].unit;
    const r = rd(v);
    return (r > 0 && /^(L\.x|L\.y|L\.sk|cutP|refX|refY)$/.test(key) ? '+' : '') + r + u;
  }

  function sync() {
    state.sel = Math.max(0, Math.min(state.sel, state.layers.length - 1));
    const L = cur();
    for (const k in inputs) {
      const r = inputs[k];
      if (r.check) r.input.checked = !!state[k];
      else if (r.colour) r.input.value = state[k];
      else if (r.radio) r.input.checked = String(get(r.radio)) === r.value;
      else {
        const v = get(k);
        r.input.value = v;
        r.out.textContent = fmt(k, v);
        const p = ((v - r.it.min) / (r.it.max - r.it.min)) * 100;
        r.input.style.setProperty('--p', Math.max(0, Math.min(100, p)) + '%');
      }
    }
    rows.forEach((x) => { x.row.hidden = !x.show(state, L); });
    $('layer-title').textContent = `Layer ${state.sel + 1}`;
    $('group-cut').classList.toggle('is-off', !state.cutOn);
    $('group-contour').classList.toggle('is-off', !state.conOn);
    renderLayers();
    document.querySelectorAll('[data-preset]').forEach((b) => {
      const p = allForms().find((x) => x.id === b.dataset.preset);
      b.setAttribute('aria-pressed', String(!!p && sameGeo(p.v, state)));
    });
    document.querySelectorAll('[data-scheme]').forEach((b) => {
      const s = SCHEMES.find((x) => x.id === b.dataset.scheme);
      b.setAttribute('aria-pressed', String(s.fg === state.fg.toLowerCase() && s.bg === state.bg.toLowerCase()));
    });
  }

  function applyPreset(p, dur) {
    basePreset = p;
    const v = clone(p.v);
    if (state.ref) v.centre = 0;      // tracing: keep shapes where they are on the picture
    state.sel = Math.min(state.sel, v.layers.length - 1);
    return transitionTo(v, dur);
  }

  /* ------------------------------------------------------------------ saved forms (this browser only) */

  const SAVE_KEY = 'formlab.saved.v2';

  function normalise(v) {
    const o = Object.assign({}, FORM, v);
    o.layers = (v.layers || []).slice(0, MAX_LAYERS).map(layer);
    if (!o.layers.length) o.layers = [layer({})];
    return o;
  }

  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!saved) {
      // carry over forms saved by v0.3-v0.4
      saved = (JSON.parse(localStorage.getItem('formlab.saved.v1') || '[]') || []).filter((x) => x && x.v).map((x) => ({ id: x.id, name: x.name, v: fromLegacy(x.v) }));
    }
  } catch (e) { saved = []; }
  saved = (saved || []).filter((x) => x && x.v && Array.isArray(x.v.layers)).map((x) => ({ id: x.id, name: x.name, v: normalise(x.v), saved: true }));

  function allForms() { return PRESETS.concat(saved); }

  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved.map((x) => ({ id: x.id, name: x.name, v: clone(x.v) })))); } catch (e) { /* storage off: keep in memory */ }
  }

  function saveCurrent() {
    const n = saved.reduce((m, x) => Math.max(m, Number((x.name.match(/\d+$/) || [0])[0])), 0) + 1;
    const f = { id: 'saved-' + Date.now().toString(36), name: 'Saved ' + n, v: geo(), saved: true };
    saved.push(f);
    persist();
    basePreset = f;
    renderChips();
    sync();
    status(f.name);
  }

  function removeSaved(id) {
    saved = saved.filter((x) => x.id !== id);
    persist();
    renderChips();
    sync();
  }

  function renderChips() {
    const chips = $('chips');
    chips.innerHTML = '';
    allForms().forEach((p) => {
      const b = el('button', { type: 'button', class: 'chip' + (p.saved ? ' chip-saved' : '') + (p.id === 'blank' ? ' chip-blank' : ''), 'data-preset': p.id, 'aria-pressed': 'false' });
      b.textContent = p.name;
      b.addEventListener('click', () => { pushUndo(); userAct(); applyPreset(p); });
      chips.append(b);
      if (p.saved) {
        const x = el('button', { type: 'button', class: 'chip-x', 'aria-label': `Remove ${p.name}`, title: 'Remove' }, '×');
        x.addEventListener('click', () => removeSaved(p.id));
        chips.append(x);
      }
    });
    const addBtn = el('button', { type: 'button', class: 'chip chip-add', title: 'Save this form to the list' }, '+ Save');
    addBtn.addEventListener('click', saveCurrent);
    chips.append(addBtn);
  }

  /* ------------------------------------------------------------------ tracing reference (this tab only) */

  let ref = null;        // { url, w, h, name } of the tracing image, in memory only
  let refShown = null;

  function refControls() {
    const wrap = el('div');
    const row = el('div', { class: 'row ref-row' });
    const input = el('input', { type: 'file', accept: 'image/*', id: 'ref-file', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true' });
    const addBtn = el('button', { type: 'button', class: 'btn', id: 'ref-add', title: 'Shown only here: never exported, saved or uploaded' }, 'Add image');
    const name = el('span', { class: 'ref-name', id: 'ref-name' }, 'or drop one on the canvas');
    const rm = el('button', { type: 'button', class: 'btn', id: 'ref-remove', hidden: '' }, 'Remove');
    addBtn.addEventListener('click', () => input.click());
    input.addEventListener('change', () => { if (input.files[0]) loadRef(input.files[0]); input.value = ''; });
    rm.addEventListener('click', clearRef);
    row.append(addBtn, name, rm, input);
    const hint = el('div', { class: 'ref-hint', id: 'ref-hint', hidden: '' });
    const blank = el('button', { type: 'button', class: 'mini' }, 'Start from blank');
    const no = el('button', { type: 'button', class: 'mini icon', 'aria-label': 'Dismiss' }, '×');
    blank.addEventListener('click', () => { pushUndo(); userAct(); applyPreset(PRESETS[0]); hint.hidden = true; });
    no.addEventListener('click', () => { hint.hidden = true; });
    hint.append(el('span', {}, 'Tracing? Start with a single shape.'), blank, no);
    wrap.append(row, hint);
    return wrap;
  }

  function loadRef(file) {
    if (!file || !/^image\//.test(file.type)) { status('Not an image'); return; }
    if (file.size > 25e6) { status('Image too large'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        ref = { url: reader.result, w: img.naturalWidth || 1000, h: img.naturalHeight || 1000, name: file.name };
        state.ref = 1;
        if (state.centre) { pushUndo(); state.centre = 0; }
        $('ref-hint').hidden = state.layers.length === 1;
        sync();
        changed();
        status('Reference added');
      };
      img.onerror = () => status('Could not read image');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function clearRef() {
    ref = null;
    state.ref = 0;
    $('ref-hint').hidden = true;
    sync();
    changed();
  }

  // Fit the long side to 80% of the sheet, then apply size and offset.
  function updateRef() {
    const im = $('ref');
    $('ref-name').textContent = ref ? ref.name : 'or drop one on the canvas';
    $('ref-remove').hidden = !ref;
    $('ref-add').textContent = ref ? 'Replace' : 'Add image';
    if (!ref || !state.ref) {
      im.style.display = 'none';
      if (refShown) { im.removeAttribute('href'); refShown = null; }
      return;
    }
    if (refShown !== ref) { im.setAttribute('href', ref.url); refShown = ref; }
    const k = (800 * state.refS / 100) / Math.max(ref.w, ref.h);
    const w = ref.w * k;
    const h = ref.h * k;
    im.setAttribute('x', f1(-w / 2 + state.refX * 5));
    im.setAttribute('y', f1(-h / 2 + state.refY * 5));
    im.setAttribute('width', f1(w));
    im.setAttribute('height', f1(h));
    im.style.opacity = String(state.refO / 100);
    im.style.display = '';
  }

  function escapeText(t) {
    return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ------------------------------------------------------------------ drawing helpers */

  const f1 = (n) => Math.round(n * 10) / 10;
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const len = (a) => Math.hypot(a.x, a.y);
  const unit = (a) => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l }; };
  const mid = (a, b) => mul(add(a, b), 0.5);
  const STROKE = 'stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" fill="none"';
  const MONO = 'font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"';
  const DASHDOT = '22 6 3 6';

  function line(p, q, op, dash) {
    return `<line x1="${f1(p.x)}" y1="${f1(p.y)}" x2="${f1(q.x)}" y2="${f1(q.y)}" ${STROKE} stroke-opacity="${op}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  }
  function pathEl(d, op, dash) {
    return `<path d="${d}" ${STROKE} stroke-opacity="${op}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  }
  function circle(c, r, op, dash) {
    return `<circle cx="${f1(c.x)}" cy="${f1(c.y)}" r="${f1(r)}" ${STROKE} stroke-opacity="${op}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  }
  function dot(c, r, op) {
    return `<circle cx="${f1(c.x)}" cy="${f1(c.y)}" r="${r}" fill="currentColor" fill-opacity="${op}"/>`;
  }
  function cross(c, s, op) {
    return line({ x: c.x - s, y: c.y }, { x: c.x + s, y: c.y }, op) + line({ x: c.x, y: c.y - s }, { x: c.x, y: c.y + s }, op);
  }
  function text(p, str, o) {
    o = o || {};
    let rot = o.rot || 0;
    if (rot > 90) rot -= 180;
    if (rot <= -90) rot += 180;
    const t = rot ? ` transform="rotate(${f1(rot)} ${f1(p.x)} ${f1(p.y)})"` : '';
    return `<text x="${f1(p.x)}" y="${f1(p.y)}" ${MONO} font-size="${o.size || 13}" letter-spacing=".4" fill="currentColor" fill-opacity="${o.op || 0.8}" stroke="none" text-anchor="${o.anchor || 'middle'}" dominant-baseline="central"${t}>${str}</text>`;
  }
  function angleOf(v) { return (Math.atan2(v.y, v.x) * 180) / Math.PI; }

  // Architectural dimension: extension lines, dimension line, 45-degree ticks, label.
  function dim(p, q, off, label, op) {
    op = op || 0.55;
    const n = unit(off);
    const a = add(p, off);
    const b = add(q, off);
    const along = unit(sub(b, a));
    const tick = mul(unit(add(along, n)), 7);
    let s = '';
    s += line(add(p, mul(n, 6)), add(a, mul(n, 7)), op * 0.8);
    s += line(add(q, mul(n, 6)), add(b, mul(n, 7)), op * 0.8);
    s += line(a, b, op);
    s += line(sub(a, tick), add(a, tick), op + 0.2);
    s += line(sub(b, tick), add(b, tick), op + 0.2);
    s += text(add(mid(a, b), mul(n, 13)), label, { rot: angleOf(along), size: 12 });
    return s;
  }

  /* ------------------------------------------------------------------ grid + guides */

  function gridMarkup() {
    let s = '';
    for (let v = -450; v <= 450; v += 25) {
      const op = v % 100 === 0 ? 0.13 : 0.06;
      s += line({ x: v, y: -450 }, { x: v, y: 450 }, op);
      s += line({ x: -450, y: v }, { x: 450, y: v }, op);
    }
    s += `<rect x="-450" y="-450" width="900" height="900" ${STROKE} stroke-opacity=".3"/>`;
    for (let v = -400; v <= 400; v += 100) {
      s += line({ x: v, y: -462 }, { x: v, y: -450 }, 0.35) + line({ x: v, y: 450 }, { x: v, y: 462 }, 0.35);
      s += line({ x: -462, y: v }, { x: -450, y: v }, 0.35) + line({ x: 450, y: v }, { x: 462, y: v }, 0.35);
    }
    return s;
  }

  // Construction drawing in named groups, so the build animation can reveal it in order.
  function guidesMarkup(g, s) {
    const G = { sheet: [], op: [], sym: [], cut: [], marks: [] };
    const L = g.layers.map(() => []);

    G.sheet.push(line({ x: -480, y: 0 }, { x: 480, y: 0 }, 0.35, DASHDOT));
    G.sheet.push(line({ x: 0, y: -480 }, { x: 0, y: 480 }, 0.35, DASHDOT));

    g.layers.forEach((p, i) => {
      const o = L[i];
      const selected = i === s.sel;
      const ext = 30;
      const hw = len(sub(p.box[1], p.box[0])) / 2;
      const hh = len(sub(p.box[3], p.box[0])) / 2;
      p.copies.forEach((c) => { o.push(pathEl(c.d, 0.35, '5 5')); o.push(cross(c.centre, 4, 0.45)); });
      if (p.repeat.mode === 'radial') {
        const rr = len(sub(p.copyCentres[0], g.pivot));
        if (rr > 2) o.push(circle(g.pivot, rr, 0.35, '2 4'));
        p.copyCentres.forEach((c) => o.push(line(g.pivot, c, 0.25)));
      }
      o.push(pathEl(p.d, selected ? 0.85 : 0.6, '7 5'));
      if (p.guide) o.push(pathEl(p.guide, 0.28, '2 4'));
      o.push(line(sub(p.centre, mul(p.u, hw + ext)), add(p.centre, mul(p.u, hw + ext)), 0.25, DASHDOT));
      o.push(line(sub(p.centre, mul(p.v, hh + ext)), add(p.centre, mul(p.v, hh + ext)), 0.25, DASHDOT));
      o.push(cross(p.centre, 6, 0.8));
      o.push(text(add(p.centre, add(mul(p.u, 13), mul(p.v, -12))), String(i + 1), { anchor: 'start', size: 12, op: 0.9 }));
      p.corners.forEach((c) => { o.push(circle(c.c, c.r, 0.28)); o.push(dot(c.c, 1.8, 0.55)); });
      if (!selected) return;
      o.push(dim(p.box[0], p.box[1], mul(p.v, -34), `${rd(p.size.w)}`));
      o.push(dim(p.box[0], p.box[3], mul(p.u, -34), `${rd(p.size.h)}`));
      const notes = [];
      if (Math.abs(p.rot) > 0.5) notes.push(`${rd(p.rot)}°`);
      if (Math.abs(p.skew) > 0.5) notes.push(`skew ${rd(p.skew)}°`);
      if (notes.length) o.push(text(add(p.centre, mul(p.u, hw + ext + 16)), notes.join(' · '), { rot: angleOf(p.u), size: 11, op: 0.65, anchor: 'start' }));
      if (p.corners.length) {
        const c = p.corners[Math.min(1, p.corners.length - 1)];
        const dir = unit(sub(c.c, p.centre));
        const onArc = add(c.c, mul(dir, c.r));
        const tail = add(onArc, mul(dir, 26));
        o.push(line(c.c, tail, 0.6));
        o.push(dot(onArc, 2.4, 0.9));
        o.push(text(add(tail, mul(dir, 4)), `R${rd(p.size.r)}`, { anchor: dir.x >= 0 ? 'start' : 'end', size: 12 }));
      }
    });

    if (g.removed) {
      G.op.push(`<path d="${g.removed}" fill="url(#HATCH)" stroke="none" fill-opacity=".55"/>`);
      G.op.push(pathEl(g.removed, 0.7));
    }
    g.crossings.forEach((c) => { G.op.push(circle(c, 5, 0.85)); });

    g.symmetry.axes.forEach(([p, q]) => G.sym.push(line(p, q, 0.55, '3 4 14 4')));
    g.symmetry.spokes.forEach(([p, q]) => G.sym.push(line(p, q, 0.45, '3 4 14 4')));
    if (g.symmetry.mode === 'rot') G.sym.push(text(add(g.pivot, { x: 14, y: -16 }), `↻ ${rd(g.symmetry.n)}`, { anchor: 'start', size: 12, op: 0.85 }));

    g.cuts.forEach((c, i) => {
      const far = 1500;
      const start = c.ray ? c.o : sub(c.o, mul(c.d, far));
      const end = add(c.o, mul(c.d, far));
      const spread = c.ray ? Math.tan((c.taper * Math.PI) / 360) * far : 0;
      G.cut.push(line(start, end, 0.3, DASHDOT));
      if (c.hw > 0.3 || spread > 0) {
        G.cut.push(line(add(start, mul(c.n, c.hw)), add(end, mul(c.n, c.hw + spread)), 0.6, '8 6'));
        G.cut.push(line(sub(start, mul(c.n, c.hw)), sub(end, mul(c.n, c.hw + spread)), 0.6, '8 6'));
      }
      if (i > 0) return;
      let dir = c.d;
      let ang = (Math.atan2(-dir.y, dir.x) * 180) / Math.PI;
      if (ang < 0) ang += 360;
      if (!c.ray && ang >= 180) { ang -= 180; dir = mul(dir, -1); }
      const t = -(c.o.x * dir.x + c.o.y * dir.y);
      const foot = c.ray ? c.o : add(c.o, mul(dir, t));
      const R = 64;
      const a = (ang * Math.PI) / 180;
      const endA = { x: foot.x + R * Math.cos(a), y: foot.y - R * Math.sin(a) };
      G.cut.push(line(foot, { x: foot.x + R + 26, y: foot.y }, 0.45));
      if (ang > 0.5) G.cut.push(`<path d="M${f1(foot.x + R)} ${f1(foot.y)}A${R} ${R} 0 ${ang > 180 ? 1 : 0} 0 ${f1(endA.x)} ${f1(endA.y)}" ${STROKE} stroke-opacity=".6"/>`);
      G.cut.push(text({ x: foot.x + (R + 22) * Math.cos(a / 2), y: foot.y - (R + 22) * Math.sin(a / 2) }, `${rd(s.cutA)}°`, { size: 12, op: 0.9 }));
      G.cut.push(dot(foot, 2.4, 0.9));
      if (c.hw > 0.3) {
        const m = add(foot, mul(dir, c.ray ? 170 : -150));
        G.cut.push(dim(sub(m, mul(c.n, c.hw)), add(m, mul(c.n, c.hw)), mul(dir, c.ray ? 28 : -28), `${rd(c.hw * 2 / g.frame.k)}`));
      }
    });

    if (!g.empty) {
      const b = g.bounds;
      const m = 14;
      const ln = 16;
      [[b.x, b.y, -1, -1], [b.x + b.w, b.y, 1, -1], [b.x + b.w, b.y + b.h, 1, 1], [b.x, b.y + b.h, -1, 1]].forEach(([x, y, sx, sy]) => {
        G.marks.push(line({ x: x + sx * m, y }, { x: x + sx * (m + ln), y }, 0.5));
        G.marks.push(line({ x, y: y + sy * m }, { x, y: y + sy * (m + ln) }, 0.5));
      });
    } else {
      G.marks.push(text({ x: 0, y: 0 }, 'EMPTY FORM', { size: 14, op: 0.6 }));
    }

    const named = allForms().find((p) => sameGeo(p.v, s));
    const tags = [];
    if (s.sym !== 'none') tags.push(s.sym === 'rot' ? `ROTATE ${rd(s.symN)}` : 'MIRROR');
    if (s.round >= 1) tags.push('ROUND');
    if (s.conOn) tags.push(g.contour === 'pending' ? 'CONTOUR …' : g.contour === 'failed' ? 'CONTOUR —' : 'CONTOUR');
    if (s.cutOn) tags.push('CUT');
    if (g.frame.k < 1) tags.push(`${rd(g.frame.k * 100)}%`);
    G.sheet.push(text({ x: -450, y: 476 }, `FORM / ${named ? escapeText(named.name.toUpperCase()) : 'UNTITLED'}`, { anchor: 'start', size: 12, op: 0.75 }));
    G.sheet.push(text({ x: 450, y: 476 }, `${s.layers.length} LAYER${s.layers.length > 1 ? 'S' : ''}${tags.length ? ' · ' + tags.join(' · ') : ''}`, { anchor: 'end', size: 12, op: 0.75 }));
    G.sheet.push(text({ x: 450, y: -476 }, `${rd(s.fRot)}°`, { anchor: 'end', size: 12, op: 0.6 }));

    return L.map((parts, i) => `<g class="layer layer-l${i}">${parts.join('')}</g>`).join('') +
      Object.keys(G).map((k) => `<g class="layer layer-${k}">${G[k].join('')}</g>`).join('');
  }

  /* ------------------------------------------------------------------ render */

  // A direct action by the user ends any build animation or cycle (present.js sets onEdit).
  function userAct() { if (api.onEdit) api.onEdit(); }

  let raf = 0;
  let idleTimer = 0;
  function changed() {
    stopMotion();
    userAct();
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(true); });
  }

  let gridDrawn = false;
  let shownD = '';
  let viewNow = geo();

  function setFill(d) {
    shownD = d || '';
    $('form').setAttribute('d', shownD);
    $('clip-form-path').setAttribute('d', shownD || 'M0 0');
  }

  // Colours only: never touches geometry.
  function paint() {
    $('canvas').style.backgroundColor = state.bg;
    document.body.style.setProperty('--present-bg', state.bg);
    document.body.style.setProperty('--present-fg', state.fg);
    $('sheet').setAttribute('fill', state.bg);
    $('form').setAttribute('fill', state.fg);
    $('form-ghost').setAttribute('fill', state.fg);
    $('hatch-fg').querySelector('line').setAttribute('stroke', state.fg);
    $('hatch-bg').querySelector('line').setAttribute('stroke', state.bg);
    $('grid').style.color = state.fg;
    $('guides').style.color = state.fg;
    $('guides-knock').style.color = state.bg;
  }

  // Draw any view (the live state, a tween frame, a build step) without touching controls or the URL.
  function draw(view, opts) {
    opts = opts || {};
    const showGuides = opts.guides || state.guides;
    const v = Object.assign({}, view, { sel: state.sel });
    const g = Engine.compose(toSpec(v, { draft: !!opts.draft }));
    viewNow = clone(v);
    paint();
    setFill(g.d);
    if (!gridDrawn) { $('grid').innerHTML = gridMarkup(); gridDrawn = true; }
    $('grid').style.display = showGuides ? '' : 'none';
    if (showGuides) {
      const m = guidesMarkup(g, v);
      $('guides').innerHTML = m.replace(/#HATCH/g, '#hatch-fg');
      $('guides-knock').innerHTML = m.replace(/#HATCH/g, '#hatch-bg');
    } else {
      $('guides').innerHTML = '';
      $('guides-knock').innerHTML = '';
    }
    $('handles').innerHTML = handlesMarkup(g);
    previews(g);
    return g;
  }

  // draft = a quick frame while things move; the full form (contour lines) follows when idle.
  function render(draft) {
    last = draw(state, { draft });
    updateRef();
    const steps = recipe(state);
    $('recipe').innerHTML = steps.map((t, i) => `<li data-step="${i}"><span class="n">${i + 1}</span>${t.text}</li>`).join('');
    $('canvas-title').textContent = 'Form: ' + steps.map((t) => t.text).join(', ');
    writeHash();
    clearTimeout(idleTimer);
    if (last.contour === 'pending') idleTimer = setTimeout(() => { if (!drag && !motion) render(false); }, 220);
  }

  // The same form stopped after each layer and each stage, in the full form's frame.
  function stages(s) {
    const v = Object.assign({}, s, { sel: state.sel });
    const full = Engine.compose(toSpec(v));
    const at = (stop) => Engine.compose(toSpec(v, { stop })).d;
    return {
      layer: s.layers.map((_, i) => at(i)),
      sym: at('sym'),
      round: at('round'),
      contour: at('contour'),
      full: full.d,
    };
  }

  /* ------------------------------------------------------------------ small-size preview */

  const PREVIEW_SIZES = [16, 32, 64];
  function previews(g) {
    const box = $('sizes');
    if (!box) return;
    if (!box.childElementCount) {
      PREVIEW_SIZES.forEach((n) => {
        const f = el('figure', { class: 'size' });
        const c = el('canvas', { width: n, height: n, 'data-n': n, 'aria-label': `${n} pixel preview` });
        c.style.width = c.style.height = n + 'px';
        f.append(c, el('figcaption', {}, String(n)));
        box.append(f);
      });
    }
    const b = g.bounds;
    const side = Math.max(b.w, b.h) * 1.18 || 1;
    let path = null;
    try { path = new Path2D(g.d || ''); } catch (e) { path = null; }
    box.querySelectorAll('canvas').forEach((c) => {
      const n = Number(c.dataset.n);
      const x = c.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = state.bg;
      x.fillRect(0, 0, n, n);
      if (!path || g.empty) return;
      const k = n / side;
      x.setTransform(k, 0, 0, k, n / 2 - (b.x + b.w / 2) * k, n / 2 - (b.y + b.h / 2) * k);
      x.fillStyle = state.fg;
      x.fill(path, 'evenodd');
    });
  }

  /* ------------------------------------------------------------------ motion: smooth moves between forms */

  const NUM_FORM = FORM_KEYS.filter((k) => !['sym', 'cutM', 'cutOn', 'conOn', 'centre'].includes(k));
  const NUM_LAYER = LAYER_KEYS.filter((k) => !LAYER_ENUMS.includes(k));
  const CUT_KEYS = ['cutM', 'cutN', 'cutA', 'cutP', 'cutG', 'cutT'];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let motion = null;

  function stopMotion() {
    if (!motion) return;
    cancelAnimationFrame(motion.raf);
    const m = motion;
    motion = null;
    m.done();
  }

  function clearFade() {
    $('form-ghost').setAttribute('d', '');
    $('form-ghost').style.opacity = '';
    $('form').style.opacity = '';
    $('guides').style.opacity = '';
    $('guides-knock').style.opacity = '';
  }

  // Numbers glide; a change of shape, operation, repeat, symmetry, contour or layer count
  // glides what it can and then cross-fades. A cut switched on or off grows from zero width.
  function transitionTo(target, dur) {
    stopMotion();
    const a = clone(viewNow);
    Object.assign(state, clone(target));
    sync();
    const b = clone(state);
    if (dur === 0 || reduced.matches) { render(false); return Promise.resolve(); }

    if (a.cutOn !== b.cutOn) {
      if (!a.cutOn) { CUT_KEYS.forEach((k) => { a[k] = b[k]; }); a.cutOn = 1; a.cutW = 0; a.cutT = 0; }
      else { CUT_KEYS.forEach((k) => { b[k] = a[k]; }); b.cutOn = 1; b.cutW = 0; b.cutT = 0; }
    }
    const sameLayers = a.layers.length === b.layers.length;
    const fade = !sameLayers || a.sym !== b.sym || a.cutM !== b.cutM || a.conOn !== b.conOn ||
      a.layers.some((L, i) => LAYER_ENUMS.some((k) => L[k] !== b.layers[i][k]));
    const SPLIT = !fade ? 1 : sameLayers ? 0.6 : 0;
    const D = dur || (fade ? 1000 : 760);

    return new Promise((resolve) => {
      const t0 = performance.now();
      let swapped = false;
      const lerpView = (e) => {
        const v = clone(fade ? a : b);
        NUM_FORM.forEach((k) => { v[k] = a[k] + (b[k] - a[k]) * e; });
        v.layers.forEach((L, i) => NUM_LAYER.forEach((k) => { L[k] = a.layers[i][k] + (b.layers[i][k] - a.layers[i][k]) * e; }));
        return v;
      };
      const step = (now) => {
        const t = Math.min(1, (now - t0) / D);
        if (SPLIT > 0 && t < SPLIT) {
          draw(lerpView(ease(t / SPLIT)), { draft: true });
        } else if (fade) {
          if (!swapped) {
            swapped = true;
            $('form-ghost').setAttribute('d', shownD);
            draw(b, { draft: true });
          }
          const e = ease(SPLIT >= 1 ? 1 : (t - SPLIT) / (1 - SPLIT));
          $('form-ghost').style.opacity = String(1 - e);
          $('form').style.opacity = String(e);
          $('guides').style.opacity = String(e);
          $('guides-knock').style.opacity = String(e);
        } else {
          draw(lerpView(ease(t)), { draft: true });
        }
        if (t < 1) { motion.raf = requestAnimationFrame(step); return; }
        motion = null;
        clearFade();
        render(false);
        resolve();
      };
      motion = { raf: requestAnimationFrame(step), done: () => { clearFade(); render(false); resolve(); } };
    });
  }

  /* ------------------------------------------------------------------ randomize */

  // Random within limits that tend to read as icons: stepped angles, centred or axis-aligned
  // offsets, sensible repeats, occasional symmetry, rounding, contour or a third layer;
  // rejects empty, tiny or shattered results and anything close to the Draft Standard mark.
  function nearDraftMark(s) {
    if (s.layers.length !== 2 || s.sym !== 'none') return false;
    const [a, b] = s.layers;
    if (a.t !== 'rect' || b.t !== 'rect' || a.rep !== 'none' || b.rep !== 'none') return false;
    if (a.rot % 90 || b.rot % 90 || a.sk || b.sk) return false;
    const offset = Math.abs(b.x - a.x) > 0.5 && Math.abs(b.y - a.y) > 0.5;
    if (offset && b.op !== 'intersect') return true;                                        // two offset squares
    if (Math.abs(b.x - a.x) < 0.5 && Math.abs(b.y - a.y) < 0.5 && b.op === 'subtract' && s.cutOn) return true; // cut frame
    return false;
  }

  function randomForm() {
    const rnd = Math.random;
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const R = (lo, hi, step) => { step = step || 1; return Math.round((lo + rnd() * (hi - lo)) / step) * step; };
    for (let tries = 0; tries < 60; tries++) {
      const v = Object.assign({}, LEGACY);
      v.aT = pick(['rect', 'rect', 'circle', 'poly']);
      v.aN = pick([3, 5, 6, 8]);
      v.aW = R(60, 86, 2);
      v.aH = rnd() < 0.75 ? v.aW : R(40, 90, 2);
      v.aR = pick([0, 8, 20, 35, 60, 100]);
      v.aRot = pick([0, 0, 0, 15, 30, 45]);
      v.aSk = rnd() < 0.2 ? pick([-30, -20, 20, 30]) : 0;
      v.bT = pick(['rect', 'circle', 'circle', 'poly']);
      v.bN = pick([3, 4, 5, 6]);
      v.bR = pick([0, 20, 50, 100]);
      v.bRot = pick([0, 0, 30, 45, 90]);
      v.rep = pick(['none', 'none', 'radial', 'radial', 'row', 'grid']);
      if (v.rep === 'radial') {
        v.repN = pick([3, 4, 5, 6, 8]); v.bS = R(25, 60, 5); v.bX = 0; v.bY = -R(30, 70, 5);
      } else if (v.rep === 'row') {
        v.repN = pick([2, 3, 4]); v.bS = R(15, 35, 5); v.repG = R(130, 200, 10); v.bX = 0; v.bY = pick([0, 0, -30, 30]);
      } else if (v.rep === 'grid') {
        v.repN = pick([2, 3]); v.bS = R(14, 26, 2); v.repG = R(140, 200, 10); v.bX = 0; v.bY = 0;
      } else {
        v.bS = R(40, 100, 5);
        const axis = pick(['centre', 'centre', 'x', 'y', 'diag']);
        const d = R(20, 60, 5) * (rnd() < 0.5 ? -1 : 1);
        v.bX = axis === 'x' || axis === 'diag' ? d : 0;
        v.bY = axis === 'y' || axis === 'diag' ? d : 0;
      }
      v.op = pick(['subtract', 'subtract', 'exclude', 'union', 'intersect']);
      v.mir = v.rep === 'none' && rnd() < 0.3 ? pick(['x', 'y', 'xy']) : 'none';
      v.cutOn = rnd() < 0.4 ? 1 : 0;
      v.cutM = rnd() < 0.6 ? 'parallel' : 'radial';
      v.cutN = v.cutM === 'parallel' ? pick([1, 1, 2, 3, 5]) : pick([2, 3, 4, 6]);
      v.cutA = pick([0, 30, 45, 60, 90, 135]);
      v.cutW = R(5, 14);
      v.cutG = R(30, 60, 5);
      const s = fromLegacy(v);
      s.centre = state.centre;
      if (s.sym === 'none' && v.rep === 'none' && rnd() < 0.25) { s.sym = 'rot'; s.symN = pick([2, 3, 4, 5, 6]); }
      if (rnd() < 0.35) s.round = pick([4, 6, 8, 12]);
      if (s.cutOn && s.cutM === 'radial' && rnd() < 0.4) s.cutT = pick([10, 20, 30]);
      if (rnd() < 0.2) { const w = R(12, 24, 2); s.layers.push(layer({ t: pick(['circle', 'rect']), w, h: w, r: 40, op: 'subtract' })); }
      if (!s.cutOn && s.sym !== 'rot' && rnd() < 0.15) { s.conOn = 1; s.conN = pick([2, 3]); s.conW = pick([8, 10, 12]); s.conG = pick([3, 4]); }
      if (nearDraftMark(s)) continue;
      const g = Engine.compose(toSpec(Object.assign({}, s, { sel: 0 }), { draft: true }));
      if (g.empty || Math.max(g.bounds.w, g.bounds.h) < 250) continue;
      if ((g.d.match(/M/gi) || []).length > 40) continue;
      return s;
    }
    return null;
  }

  function randomize() {
    const s = randomForm();
    if (!s) { status('Try again'); return Promise.resolve(); }
    basePreset = { id: 'random', name: 'Random', v: s };
    state.sel = Math.min(state.sel, s.layers.length - 1);
    return transitionTo(s);
  }

  /* ------------------------------------------------------------------ direct manipulation: drag layers on the canvas */

  const SHEET_UNITS = 1000;
  let drag = null;
  let hasSelection = false;

  const pxUnits = () => SHEET_UNITS / (($('canvas').getBoundingClientRect().width) || SHEET_UNITS);

  // Invisible hit areas per layer (later layers on top), plus the selected layer's box and handles.
  function handlesMarkup(g) {
    const out = g.layers.map((p, i) => `<path class="hit" data-hit="${i}" d="${p.hit}"/>`);
    const p = g.layers[state.sel];
    if (!p || !hasSelection) return out.join('');
    const u = pxUnits();
    const box = p.box;
    out.push(`<path class="sel-box" d="M${box.map((q) => `${f1(q.x)} ${f1(q.y)}`).join('L')}Z"/>`);
    const top = mid(box[0], box[1]);
    const knob = sub(top, mul(p.v, 30 * u));
    out.push(`<line class="sel-stem" x1="${f1(top.x)}" y1="${f1(top.y)}" x2="${f1(knob.x)}" y2="${f1(knob.y)}"/>`);
    out.push(`<circle class="h h-rot" data-h="rot" cx="${f1(knob.x)}" cy="${f1(knob.y)}" r="${f1(5.5 * u)}"/>`);
    const hs = 9 * u;
    box.forEach((q) => out.push(`<rect class="h h-size" data-h="size" x="${f1(q.x - hs / 2)}" y="${f1(q.y - hs / 2)}" width="${f1(hs)}" height="${f1(hs)}"/>`));
    out.push(`<text class="sel-tag" x="${f1(p.centre.x)}" y="${f1(p.centre.y)}" dominant-baseline="central" text-anchor="middle" font-size="${f1(11 * u)}">${state.sel + 1}</text>`);
    return out.join('');
  }

  function sheetPoint(e) {
    const svg = $('canvas');
    const q = svg.createSVGPoint();
    q.x = e.clientX;
    q.y = e.clientY;
    const r = q.matrixTransform(svg.getScreenCTM().inverse());
    return { x: r.x, y: r.y };
  }

  // Sheet point -> composition coordinates (undo the frame: rotate, scale, centre).
  function toRaw(p, fr) {
    const a = (-fr.rot * Math.PI) / 180;
    const x = p.x * Math.cos(a) - p.y * Math.sin(a);
    const y = p.x * Math.sin(a) + p.y * Math.cos(a);
    return { x: x / fr.k + fr.cx, y: y / fr.k + fr.cy };
  }

  // Composition offset from a shape's centre -> its own unrotated, unskewed axes.
  function toLocal(d, rot, skew) {
    const a = (-rot * Math.PI) / 180;
    const x = d.x * Math.cos(a) - d.y * Math.sin(a);
    const y = d.x * Math.sin(a) + d.y * Math.cos(a);
    return { x: x - Math.tan((skew * Math.PI) / 180) * y, y };
  }

  function clampKey(k, v) {
    const r = RANGES[k];
    v = Math.round(v);
    return r ? Math.min(r.max, Math.max(r.min, v)) : v;
  }

  function onDown(e) {
    if (e.button !== 0 || document.body.classList.contains('present')) return;
    const t = e.target.closest('[data-hit],[data-h]');
    if (!t) { if (hasSelection) { hasSelection = false; render(); } return; }
    e.preventDefault();
    stopMotion();
    userAct();
    pushUndo();
    const fr = last.frame;
    const which = t.dataset.h ? state.sel : Number(t.dataset.hit);
    drag = {
      mode: t.dataset.h || 'move', which, wasSel: hasSelection ? state.sel : -1,
      start: Object.assign({}, state.layers[which]), fr,
      p0: toRaw(sheetPoint(e), fr), x0: e.clientX, y0: e.clientY, moved: false,
    };
    frozenFrame = { cx: fr.cx, cy: fr.cy, k: fr.k };
    state.sel = which;
    hasSelection = true;
    try { $('canvas').setPointerCapture(e.pointerId); } catch (err) { /* capture unavailable: moves still arrive over the canvas */ }
    document.body.classList.add('dragging');
    sync();
    render(true);
  }

  function onMove(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 3) return;
    drag.moved = true;
    const s0 = drag.start;
    const p = toRaw(sheetPoint(e), drag.fr);
    const c = { x: s0.x * POS_U, y: s0.y * POS_U };
    const L = state.layers[drag.which];
    const next = {};
    if (drag.mode === 'move') {
      let dx = p.x - drag.p0.x;
      let dy = p.y - drag.p0.y;
      if (e.shiftKey) {                       // snap the shape's centre to the 25-unit grid
        dx = Math.round((c.x + dx) / 25) * 25 - c.x;
        dy = Math.round((c.y + dy) / 25) * 25 - c.y;
      }
      next.x = s0.x + dx / POS_U;
      next.y = s0.y + dy / POS_U;
    } else if (drag.mode === 'size') {        // resize about the centre; Shift keeps proportions
      const l = toLocal({ x: p.x - c.x, y: p.y - c.y }, s0.rot, s0.sk);
      let w = 2 * Math.abs(l.x) / SIZE_U;
      let h = 2 * Math.abs(l.y) / SIZE_U;
      if (e.shiftKey) { const k = Math.max(w / s0.w, h / s0.h); w = s0.w * k; h = s0.h * k; }
      next.w = w;
      next.h = h;
    } else {
      let ang = (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI + 90;
      if (e.shiftKey) ang = Math.round(ang / 15) * 15;
      next.rot = ((ang + 540) % 360) - 180;
    }
    Object.keys(next).forEach((k) => { L[k] = clampKey('L.' + k, next[k]); });
    sync();
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(true); });
  }

  function onUp(e) {
    if (!drag) return;
    const d = drag;
    drag = null;
    frozenFrame = null;
    document.body.classList.remove('dragging');
    try { $('canvas').releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
    if (!d.moved) {
      dropUndoIfSame();
      // Clicking the selected layer again picks the next one underneath, if any.
      if (d.mode === 'move' && d.wasSel === d.which) {
        const under = document.elementsFromPoint(e.clientX, e.clientY)
          .filter((x) => x.dataset && x.dataset.hit != null).map((x) => Number(x.dataset.hit));
        const below = under.filter((i) => i < d.which);
        if (below.length) state.sel = Math.max(...below);
        else if (under.length) state.sel = Math.max(...under);
        sync();
      }
    }
    render(false);
  }

  function nudge(dx, dy) {
    pushUndo();
    const L = cur();
    L.x = clampKey('L.x', L.x + dx);
    L.y = clampKey('L.y', L.y + dy);
    sync();
    changed();
  }

  /* ------------------------------------------------------------------ undo / redo (geometry only) */

  const undoStack = [];
  const redoStack = [];

  function pushUndo() {
    const s = geo();
    const top = undoStack[undoStack.length - 1];
    if (top && sameGeo(top, s)) return;
    undoStack.push(s);
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
  }
  function dropUndoIfSame() {
    const top = undoStack[undoStack.length - 1];
    if (top && sameGeo(top, state)) undoStack.pop();
  }
  function restore(from, to) {
    if (!from.length) return status('Nothing to undo');
    to.push(geo());
    Object.assign(state, from.pop());
    stopMotion();
    userAct();
    sync();
    render(false);
  }
  const undo = () => restore(undoStack, redoStack);
  const redo = () => restore(redoStack, undoStack);

  /* ------------------------------------------------------------------ export */

  function exportMarkup() {
    const g = last;
    const fg = state.fg;
    const bg = state.bg;
    const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" width="1000" height="1000">'];
    if (state.xBg) parts.push(`<rect x="-500" y="-500" width="1000" height="1000" fill="${bg}"/>`);
    const guides = state.xGuides ? guidesMarkup(g, state) : '';
    if (guides) {
      parts.push('<defs>' +
        `<pattern id="hatch-fg" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="${fg}" stroke-width="1.2"/></pattern>` +
        `<pattern id="hatch-bg" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="${bg}" stroke-width="1.2"/></pattern>` +
        `<clipPath id="form-clip"><path d="${g.d}" clip-rule="evenodd"/></clipPath></defs>`);
      parts.push(`<g id="grid">${gridMarkup().replace(/currentColor/g, fg)}</g>`);
    }
    parts.push(`<path id="form" d="${g.d}" fill="${fg}" fill-rule="evenodd"/>`);
    if (guides) {
      parts.push(`<g id="construction">${guides.replace(/currentColor/g, fg).replace(/#HATCH/g, '#hatch-fg')}</g>`);
      parts.push(`<g id="construction-knockout" clip-path="url(#form-clip)">${guides.replace(/currentColor/g, bg).replace(/#HATCH/g, '#hatch-bg')}</g>`);
    }
    parts.push('</svg>');
    return parts.join('\n');
  }

  let statusTimer = 0;
  function status(msg) {
    $('status').textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { $('status').textContent = ''; }, 1800);
  }

  // Exports always use the full form (contour lines included), never a draft frame.
  function finalForm() {
    if (last && last.contour === 'pending') render(false);
    return last;
  }

  async function copySVG() {
    const g = finalForm();
    if (!g || g.empty) return status('Nothing to copy');
    const svg = exportMarkup();
    try {
      await navigator.clipboard.writeText(svg);
    } catch (e) {
      const t = el('textarea', { style: 'position:fixed;opacity:0' });
      t.value = svg;
      document.body.append(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    status('SVG copied');
  }

  function saveBlob(blob, name) {
    const a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function fileStem() {
    const named = allForms().find((p) => sameGeo(p.v, state));
    const base = named ? named.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : Date.now().toString(36);
    return `form-lab-${base}`;
  }

  function downloadSVG() {
    const g = finalForm();
    if (!g || g.empty) return status('Nothing to export');
    saveBlob(new Blob([exportMarkup()], { type: 'image/svg+xml' }), `${fileStem()}.svg`);
    status('SVG saved');
  }

  // PNG = the exported SVG rasterised, so it matches the vector file exactly.
  function downloadPNG() {
    const g = finalForm();
    if (!g || g.empty) return status('Nothing to export');
    const size = Number(state.xSize) || 1024;
    const url = URL.createObjectURL(new Blob([exportMarkup()], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      c.getContext('2d').drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(url);
      c.toBlob((blob) => {
        if (!blob) return status('PNG failed');
        saveBlob(blob, `${fileStem()}-${size}.png`);
        status(`PNG ${size} saved`);
      }, 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); status('PNG failed'); };
    img.src = url;
  }

  /* ------------------------------------------------------------------ URL state (shareable links) */

  const b64 = {
    enc: (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))),
  };
  const round2 = (n) => Math.round(n * 100) / 100;

  let hashTimer = 0;
  function writeHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => {
      const g = geo();
      g.layers = g.layers.map((L) => { const o = {}; LAYER_KEYS.forEach((k) => { o[k] = typeof L[k] === 'number' ? round2(L[k]) : L[k]; }); return o; });
      const payload = { v: 5, f: g, fg: state.fg.replace('#', ''), bg: state.bg.replace('#', ''), gd: state.guides };
      history.replaceState(null, '', '#s=' + b64.enc(payload));
    }, 150);
  }

  function validated(v) {
    const o = normalise(v);
    o.layers.forEach((L) => {
      LAYER_ENUMS.forEach((k) => { const opts = ENUMS['L.' + k]; if (!opts.some((x) => x.id === L[k])) L[k] = LAYER[k]; });
      NUM_LAYER.forEach((k) => { const n = Number(L[k]); L[k] = Number.isFinite(n) ? n : LAYER[k]; });
    });
    if (!SYMS.some((x) => x.id === o.sym)) o.sym = 'none';
    if (!CUTMODES.some((x) => x.id === o.cutM)) o.cutM = 'parallel';
    NUM_FORM.concat(['cutOn', 'conOn', 'centre']).forEach((k) => { const n = Number(o[k]); o[k] = Number.isFinite(n) ? n : FORM[k]; });
    return o;
  }

  function readHash() {
    const h = location.hash.slice(1);
    if (!h) return;
    const q = new URLSearchParams(h);
    const p = PRESETS.find((x) => x.id === q.get('preset'));
    if (p) { basePreset = p; Object.assign(state, clone(p.v)); }
    try {
      if (q.has('s')) {
        const o = b64.dec(q.get('s'));
        if (o && o.f) Object.assign(state, validated(o.f));
        if (o && /^[0-9a-f]{6}$/i.test(o.fg || '')) state.fg = '#' + o.fg.toLowerCase();
        if (o && /^[0-9a-f]{6}$/i.test(o.bg || '')) state.bg = '#' + o.bg.toLowerCase();
        if (o && o.gd != null) state.guides = o.gd ? 1 : 0;
      } else if (q.has('aT')) {
        // a v0.2-v0.4 link
        const v = {};
        Object.keys(LEGACY).forEach((k) => {
          if (!q.has(k)) return;
          const s = q.get(k);
          v[k] = typeof LEGACY[k] === 'number' ? Number(s) : s;
        });
        Object.assign(state, validated(fromLegacy(v)));
        ['fg', 'bg'].forEach((k) => { if (/^[0-9a-f]{6}$/i.test(q.get(k) || '')) state[k] = '#' + q.get(k).toLowerCase(); });
        if (q.has('guides')) state.guides = Number(q.get('guides')) ? 1 : 0;
      }
    } catch (e) { /* a broken link leaves the current form alone */ }
    state.sel = Math.min(state.sel, state.layers.length - 1);
  }

  /* ------------------------------------------------------------------ boot */

  buildPanel();
  readHash();
  sync();
  render(false);

  // Desktop layout never scrolls the page itself (the panel scrolls). If anything does, put it back.
  window.addEventListener('scroll', () => {
    if ((window.scrollX || window.scrollY) && getComputedStyle(document.body).overflow === 'hidden') window.scrollTo(0, 0);
  });

  window.addEventListener('hashchange', () => { readHash(); sync(); changed(); });
  $('reset').addEventListener('click', () => { pushUndo(); userAct(); applyPreset(basePreset); });
  $('copy').addEventListener('click', copySVG);
  $('download').addEventListener('click', downloadSVG);
  $('randomize').addEventListener('click', () => { pushUndo(); userAct(); randomize(); });

  // Drag layers on the canvas.
  $('canvas').addEventListener('pointerdown', onDown);
  $('canvas').addEventListener('pointermove', onMove);
  $('canvas').addEventListener('pointerup', onUp);
  $('canvas').addEventListener('pointercancel', onUp);

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.type === 'color' || t.type === 'text' || t.tagName === 'TEXTAREA')) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && key === 'y') { e.preventDefault(); redo(); return; }
    if (mod || e.altKey || document.body.classList.contains('present')) return;
    if (key === 'g') { state.guides = state.guides ? 0 : 1; sync(); changed(); return; }
    if (!hasSelection) return;
    if (e.key === 'Escape') { hasSelection = false; render(); return; }
    if (t && t.tagName === 'INPUT') return;          // arrows belong to the focused control
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteLayer(state.sel); return; }
    const st = e.shiftKey ? 5 : 1;
    const mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    if (mv) { e.preventDefault(); nudge(mv[0], mv[1]); }
  });

  // Drop an image anywhere on the canvas area to trace over it.
  const stageEl = document.querySelector('.stage');
  stageEl.addEventListener('dragover', (e) => {
    if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return;
    e.preventDefault();
    stageEl.classList.add('dropping');
  });
  stageEl.addEventListener('dragleave', (e) => { if (!stageEl.contains(e.relatedTarget)) stageEl.classList.remove('dropping'); });
  stageEl.addEventListener('drop', (e) => {
    e.preventDefault();
    stageEl.classList.remove('dropping');
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f) loadRef(f);
  });

  Object.assign(api, {
    state, PRESETS, SCHEMES, FORM, LAYER, undo, redo,
    toSpec, recipe, stages, allForms, fromLegacy, clone, layer, form,
    draw, render, paint, setFill, sync,
    applyPreset, transitionTo, stopMotion, randomize,
    exportMarkup, downloadPNG, status,
    current: () => basePreset,
  });
  window.FormLab = api;
})();
