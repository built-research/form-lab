/*
 * Form Lab geometry engine (v0.5).
 *
 *   layers (primitive -> transform -> repeat -> operation, folded in order)
 *     -> symmetry -> round corners -> contour lines -> cuts -> frame
 *
 * Pure: compose(spec) takes a plain description and returns plain data
 * (SVG path strings and points). It never touches the DOM.
 * Booleans: Paper.js (vendor/paper-core.min.js, MIT).
 * Contour offsets: paperjs-offset (vendor/paperjs-offset.min.js, MIT).
 *
 * Coordinates: a 1000 x 1000 drawing sheet centred on 0,0, y pointing down.
 */
(function (root) {
  'use strict';

  const paper = root.paper;
  paper.setup(new paper.Size(1, 1));
  paper.settings.insertItems = false;

  const SHEET = 1000;
  const SAFE_RADIUS = 420;   // forms reaching further than this from the centre are scaled to fit
  const FAR = 4000;          // cut bands and axes run well past the sheet
  const PRECISION = 2;
  const NO_INSERT = { insert: false };
  const STAGES = ['layers', 'sym', 'round', 'contour', 'cut'];

  const pt = (x, y) => new paper.Point(x, y);
  const ORIGIN = pt(0, 0);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const r2 = (n) => Math.round(n * 100) / 100;
  const plain = (p) => ({ x: r2(p.x), y: r2(p.y) });

  /* ---------------------------------------------------------------- 1. Primitives
   * Built centred on 0,0 in a local frame. `round` is 0..1 of the most rounding
   * the shape can take. Each returns its path plus construction data.
   * New families register here; nothing else needs to change.
   */
  const Primitives = {
    rect(s) {
      const w = Math.max(s.w, 1);
      const h = Math.max(s.h, 1);
      const r = clamp(s.round || 0, 0, 0.999) * (Math.min(w, h) / 2);
      const box = new paper.Rectangle(-w / 2, -h / 2, w, h);
      const path = r > 0.05 ? new paper.Path.Rectangle(box, new paper.Size(r, r)) : new paper.Path.Rectangle(box);
      const cx = w / 2 - r;
      const cy = h / 2 - r;
      return {
        path, w, h, r,
        corners: r > 0.05 ? [pt(-cx, -cy), pt(cx, -cy), pt(cx, cy), pt(-cx, cy)].map((c) => ({ c, r })) : [],
        box: boxOf(w, h),
      };
    },

    circle(s) {
      const w = Math.max(s.w, 1);
      const h = Math.max(s.h, 1);
      return {
        path: new paper.Path.Ellipse(new paper.Rectangle(-w / 2, -h / 2, w, h)),
        w, h, r: Math.min(w, h) / 2,
        corners: [],
        box: boxOf(w, h),
      };
    },

    // Regular polygon inscribed in a w x h ellipse, first vertex at the top,
    // corners filleted with true circular arcs (before any stretch).
    poly(s) {
      const n = clamp(Math.round(s.n || 6), 3, 12);
      const w = Math.max(s.w, 1);
      const h = Math.max(s.h, 1);
      const verts = [];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        verts.push(pt(Math.cos(a), Math.sin(a)));
      }
      const half = Math.PI / 2 - Math.PI / n;
      const side = 2 * Math.sin(Math.PI / n);
      const rMax = (side / 2) * Math.tan(half);
      const ru = clamp(s.round || 0, 0, 0.999) * rMax;
      const path = new paper.Path();
      const corners = [];
      if (ru < 1e-4) {
        verts.forEach((v) => path.add(v));
      } else {
        const t = ru / Math.tan(half);
        verts.forEach((v, i) => {
          const u1 = verts[(i + n - 1) % n].subtract(v).normalize();
          const u2 = verts[(i + 1) % n].subtract(v).normalize();
          const bis = u1.add(u2).normalize();
          const c = v.add(bis.multiply(ru / Math.sin(half)));
          const t1 = v.add(u1.multiply(t));
          const t2 = v.add(u2.multiply(t));
          if (i === 0) path.moveTo(t1); else path.lineTo(t1);
          path.arcTo(c.subtract(bis.multiply(ru)), t2);
          corners.push({ c, r: ru });
        });
      }
      path.closed = true;
      const sx = w / 2;
      const sy = h / 2;
      path.scale(sx, sy, ORIGIN);
      const guide = new paper.Path.Ellipse(new paper.Rectangle(-w / 2, -h / 2, w, h));
      return {
        path, w, h, r: ru * Math.min(sx, sy), n,
        corners: corners.map((k) => ({ c: pt(k.c.x * sx, k.c.y * sy), r: k.r * Math.min(sx, sy) })),
        box: boxOf(w, h),
        guide,
      };
    },
  };

  function boxOf(w, h) {
    return [pt(-w / 2, -h / 2), pt(w / 2, -h / 2), pt(w / 2, h / 2), pt(-w / 2, h / 2)];
  }

  /* ---------------------------------------------------------------- 2. Transformations
   * Applied in the order scale -> skew -> rotate -> translate, about the shape's centre.
   */
  function placement(t) {
    return new paper.Matrix()
      .translate(pt(t.x || 0, t.y || 0))
      .rotate(t.rot || 0, ORIGIN)
      .skew(pt(t.skew || 0, 0), ORIGIN)
      .scale(t.scale == null ? 1 : t.scale, ORIGIN);
  }

  /* ---------------------------------------------------------------- 3. Repeat
   * Copies of a placed shape. Radial copies turn about the sheet centre;
   * row and grid copies are centred on the shape. First matrix = the original.
   */
  const Repeats = {
    none: () => [new paper.Matrix()],
    radial(r) {
      const n = clamp(Math.round(r.count), 2, 12);
      return Array.from({ length: n }, (_, i) => new paper.Matrix().rotate((360 * i) / n, ORIGIN));
    },
    row(r, size) {
      const n = clamp(Math.round(r.count), 2, 8);
      const gap = r.gap * size.w;
      return Array.from({ length: n }, (_, i) => new paper.Matrix().translate(pt((i - (n - 1) / 2) * gap, 0)));
    },
    grid(r, size) {
      const n = clamp(Math.round(r.count), 2, 5);
      const gx = r.gap * size.w;
      const gy = r.gap * size.h;
      const out = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        out.push(new paper.Matrix().translate(pt((i - (n - 1) / 2) * gx, (j - (n - 1) / 2) * gy)));
      }
      return out;
    },
  };

  /* ---------------------------------------------------------------- 4. Operations
   * Each layer is combined with everything below it.
   */
  const Operations = {
    union: (a, b) => a.unite(b, NO_INSERT),
    subtract: (a, b) => a.subtract(b, NO_INSERT),
    intersect: (a, b) => a.intersect(b, NO_INSERT),
    exclude: (a, b) => a.exclude(b, NO_INSERT),
  };

  function uniteAll(paths) {
    return paths.slice(1).reduce((acc, p) => acc.unite(p, NO_INSERT), paths[0]);
  }

  /* ---------------------------------------------------------------- 5. Symmetry
   * Copies of the whole form about the sheet centre, joined:
   * mirror left-right, top-bottom, both, or rotation n times.
   */
  function symmetryMatrices(s) {
    const out = [];
    if (!s || s.mode === 'none') return out;
    if (s.mode === 'x' || s.mode === 'xy') out.push(new paper.Matrix().scale(pt(-1, 1), ORIGIN));
    if (s.mode === 'y' || s.mode === 'xy') out.push(new paper.Matrix().scale(pt(1, -1), ORIGIN));
    if (s.mode === 'xy') out.push(new paper.Matrix().scale(pt(-1, -1), ORIGIN));
    if (s.mode === 'rot') {
      const n = clamp(Math.round(s.n || 2), 2, 12);
      for (let i = 1; i < n; i++) out.push(new paper.Matrix().rotate((360 * i) / n, ORIGIN));
    }
    return out;
  }

  /* ---------------------------------------------------------------- 6. Round corners
   * Fillet every sharp corner of the finished form, inside and outside:
   * trim both edges back from the corner and join them with a circular-arc
   * curve. Works on lines and curves alike; trims never pass the middle of an edge.
   */
  function filletPath(path, r) {
    const curves = path.curves;
    const n = curves.length;
    if (n < 2) return path.clone(NO_INSERT);
    const trimS = new Array(n).fill(0);
    const trimE = new Array(n).fill(0);
    const corner = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      const cin = curves[(i - 1 + n) % n];
      const cout = curves[i];
      if (cin.length < 0.5 || cout.length < 0.5) continue;
      const tin = cin.getTangentAtTime(1);
      const tout = cout.getTangentAtTime(0);
      if (!tin || !tout || !tin.length || !tout.length) continue;
      const turn = Math.abs(tin.getDirectedAngle(tout));
      if (turn < 6 || turn > 174) continue;
      const phi = (turn * Math.PI) / 180;
      const t = Math.min(r * Math.tan(phi / 2), cin.length * 0.49, cout.length * 0.49);
      if (t < 0.3) continue;
      corner[i] = { t, phi, tin: tin.normalize(), tout: tout.normalize() };
      trimE[(i - 1 + n) % n] = t;
      trimS[i] = t;
    }
    if (!corner.some(Boolean)) return path.clone(NO_INSERT);
    const parts = curves.map((c, i) => {
      const L = c.length;
      const a = trimS[i] ? c.getTimeAt(trimS[i]) : 0;
      const b = trimE[i] ? c.getTimeAt(L - trimE[i]) : 1;
      return c.getPart(a == null ? 0 : a, b == null ? 1 : b);
    });
    const out = new paper.Path();
    const blend = (from, to, k) => {
      const reff = k.t / Math.tan(k.phi / 2);
      const h = (4 / 3) * Math.tan(k.phi / 4) * reff;
      out.cubicCurveTo(from.add(k.tin.multiply(h)), to.subtract(k.tout.multiply(h)), to);
    };
    parts.forEach((p, i) => {
      if (i === 0) out.moveTo(p.point1);
      else if (corner[i]) blend(parts[i - 1].point2, p.point1, corner[i]);
      else out.lineTo(p.point1);
      if (p.isStraight()) out.lineTo(p.point2);
      else out.cubicCurveTo(p.point1.add(p.handle1), p.point2.add(p.handle2), p.point2);
    });
    if (corner[0]) blend(parts[n - 1].point2, parts[0].point1, corner[0]);
    out.closed = true;
    return out;
  }

  function roundCorners(item, r) {
    const kids = item.children ? item.children.slice() : [item];
    const res = new paper.CompoundPath();
    kids.forEach((k) => { if (k.curves && k.curves.length) res.addChild(filletPath(k, r)); });
    res.fillRule = 'evenodd';
    return res;
  }

  /* ---------------------------------------------------------------- 7. Contour lines
   * Concentric stripes that follow the outline: `count` gaps of width `gap`,
   * the first one `weight` in from the edge, each later one `weight` further in.
   * Offsets can be slow on some shapes, so results are cached and callers can
   * ask for a draft (no contour) while the form is moving.
   */
  const offsetLib = root.paperjsOffset;
  const contourCache = { key: '', d: '', ok: true };

  function inset(item, d) {
    try {
      const o = offsetLib.offset(item, -d, { join: 'round', insert: false });
      return o && !o.isEmpty() && Math.abs(o.area || 0) > 1 ? o : null;
    } catch (e) {
      return null;
    }
  }

  // Offsetting true curves can take seconds on some shapes; offsetting the same outline
  // flattened to 0.5-unit segments is ~500x faster and visually identical, so contour
  // lines are polylines while the rest of the form keeps its curves.
  function contourGaps(shape, c) {
    const gaps = [];
    const n = clamp(Math.round(c.count || 1), 1, 12);
    const flat = shape.clone(NO_INSERT);
    flat.flatten(0.5);
    for (let k = 1; k <= n; k++) {
      const a = inset(flat, k * c.weight + (k - 1) * c.gap);
      if (!a) break;
      const b = inset(flat, k * (c.weight + c.gap));
      gaps.push(b ? a.subtract(b, NO_INSERT) : a);
      if (!b) break;
    }
    return gaps.length ? uniteAll(gaps) : null;
  }

  /* ---------------------------------------------------------------- 8. Cuts
   * Straight bands removed from the form.
   *   parallel: `count` bands at one angle, `gap` apart, shifted `pos` along the normal
   *   radial:   `count` rays from the centre, evenly turned; `taper` (degrees) widens them outward
   * Angle is measured counter-clockwise from horizontal, as on a drawing.
   */
  const Cuts = {
    band(o, angleDeg, hw, ray, taperDeg) {
      const t = (angleDeg * Math.PI) / 180;
      const d = pt(Math.cos(t), -Math.sin(t));
      const n = pt(Math.sin(t), Math.cos(t));
      const a = ray ? o : o.subtract(d.multiply(FAR));
      const b = o.add(d.multiply(FAR));
      const spread = ray ? Math.tan(((taperDeg || 0) * Math.PI) / 360) * FAR : 0;
      const sa = n.multiply(hw);
      const sb = n.multiply(hw + spread);
      const path = new paper.Path({ segments: [a.subtract(sa), b.subtract(sb), b.add(sb), a.add(sa)], closed: true });
      return { path, o, d, n, hw, ray: !!ray, taper: ray ? taperDeg || 0 : 0 };
    },
    parallel(c, centre) {
      const n = clamp(Math.round(c.count || 1), 1, 16);
      const t = (c.angle * Math.PI) / 180;
      const nrm = pt(Math.sin(t), Math.cos(t));
      return Array.from({ length: n }, (_, i) => {
        const off = (c.pos || 0) + (i - (n - 1) / 2) * (c.gap || 0);
        return Cuts.band(centre.add(nrm.multiply(off)), c.angle, c.width / 2, false, 0);
      });
    },
    radial(c, centre) {
      const n = clamp(Math.round(c.count || 1), 1, 16);
      const t = (c.angle * Math.PI) / 180;
      const o = centre.add(pt(Math.sin(t), Math.cos(t)).multiply(c.pos || 0));
      return Array.from({ length: n }, (_, i) => Cuts.band(o, c.angle + (360 * i) / n, c.width / 2, true, c.taper));
    },
  };

  /* ---------------------------------------------------------------- helpers */
  function samples(path, k) {
    const len = path.length;
    const out = [];
    for (let i = 0; i < k; i++) {
      const p = path.getPointAt((len * i) / k);
      if (p) out.push(p);
    }
    return out;
  }

  function dataOf(item, matrix) {
    const c = item.clone(NO_INSERT);
    if (matrix) c.transform(matrix);
    return c.getPathData(null, PRECISION);
  }

  function construct(geo, p, M, k) {
    const c = M.transform(ORIGIN);
    const ux = M.transform(pt(1, 0)).subtract(c).normalize();
    const vy = M.transform(pt(0, 1)).subtract(c).normalize();
    return {
      d: dataOf(geo.path, M),
      guide: geo.guide ? dataOf(geo.guide, M) : '',
      centre: plain(c),
      u: plain(ux),
      v: plain(vy),
      box: geo.box.map((q) => plain(M.transform(q))),
      corners: geo.corners.map((q) => ({ c: plain(M.transform(q.c)), r: r2(q.r * k) })),
      size: { w: r2(geo.w), h: r2(geo.h), r: r2(geo.r) },
      rot: p.rot || 0,
      skew: p.skew || 0,
    };
  }

  function stopIndex(stop) {
    if (stop == null) return STAGES.length;
    if (typeof stop === 'number') return -1;     // stop inside the layer fold
    const i = STAGES.indexOf(stop);
    return i < 0 ? STAGES.length : i;
  }

  /* ---------------------------------------------------------------- compose
   * spec = {
   *   layers:   [{ type: 'rect'|'circle'|'poly', n, w, h, round, x, y, rot, skew,
   *                op: 'union'|'subtract'|'intersect'|'exclude',
   *                repeat: { mode: 'none'|'radial'|'row'|'grid', count, gap } }],
   *   symmetry: { mode: 'none'|'x'|'y'|'xy'|'rot', n },
   *   round:    corner radius for the finished form (0 = sharp),
   *   contour:  { on, count, weight, gap },
   *   cut:      { on, mode: 'parallel'|'radial', count, angle, width, pos, gap, taper },
   *   form:     { rot },
   *   frame:    optional { cx, cy, k } to hold the frame still instead of auto-centring,
   *   stop:     optional: a layer index (fold up to that layer only) or a stage name
   *             ('layers' | 'sym' | 'round' | 'contour'); the frame is always the full form's,
   *   draft:    true = skip contour lines unless cached (for smooth dragging)
   * }
   */
  function compose(spec) {
    const specs = (spec.layers || []).length ? spec.layers : [{ type: 'rect', w: 300, h: 300 }];

    // 1-3. each layer: primitive, placed, repeated
    const layers = specs.map((p) => {
      const geo = Primitives[p.type] ? Primitives[p.type](p) : Primitives.rect(p);
      const m = placement(p);
      const path = geo.path.clone(NO_INSERT).transform(m);
      const rep = p.repeat || { mode: 'none' };
      const copyMs = (Repeats[rep.mode] || Repeats.none)(rep, { w: geo.w, h: geo.h });
      const copies = copyMs.map((cm) => path.clone(NO_INSERT).transform(cm));
      return { p, geo, m, copyMs, copies, set: uniteAll(copies) };
    });

    // Frame: centre everything (symmetry copies included) on the sheet, shrink if it would run off.
    const sym = symmetryMatrices(spec.symmetry);
    const all = [].concat(...layers.map((l) => l.copies));
    let bounds = all.reduce((acc, p) => (acc ? acc.unite(p.bounds) : p.bounds.clone()), null);
    sym.forEach((mm) => {
      const b = bounds;
      [b.topLeft, b.topRight, b.bottomLeft, b.bottomRight].forEach((q) => {
        const t = mm.transform(q);
        bounds = bounds.include(t);
      });
    });
    const fixed = spec.frame;
    const centre = fixed ? pt(fixed.cx, fixed.cy) : bounds.center;
    let R = 1;
    const per = all.length > 9 ? 24 : 64;
    all.forEach((path) => samples(path, per).forEach((s) => {
      R = Math.max(R, s.getDistance(centre));
      sym.forEach((mm) => { R = Math.max(R, mm.transform(s).getDistance(centre)); });
    }));
    const k = fixed ? fixed.k : Math.min(1, SAFE_RADIUS / R);
    const rot = (spec.form && spec.form.rot) || 0;
    const F = new paper.Matrix().rotate(rot, ORIGIN).scale(k, ORIGIN).translate(centre.negate());

    // 4. fold the layers
    const stop = spec.stop;
    const lastLayer = typeof stop === 'number' ? clamp(stop, 0, layers.length - 1) : layers.length - 1;
    let shape = layers[0].set.clone(NO_INSERT);
    for (let i = 1; i <= lastLayer; i++) {
      const op = Operations[layers[i].p.op] || Operations.union;
      shape = op(shape, layers[i].set);
    }
    const folded = shape;
    const upTo = stopIndex(stop);

    // 5. symmetry
    if (sym.length && upTo >= 1) {
      shape = uniteAll([shape].concat(sym.map((mm) => shape.clone(NO_INSERT).transform(mm))));
    }

    // 6. round corners
    const r = Math.max(0, spec.round || 0);
    if (r > 0.5 && upTo >= 2 && !shape.isEmpty()) shape = roundCorners(shape, r);

    // 7. contour lines
    const con = spec.contour || {};
    let contourState = 'off';
    if (con.on && upTo >= 3 && !shape.isEmpty()) {
      if (!offsetLib) {
        contourState = 'unavailable';
      } else {
        const key = [shape.getPathData(null, 1), con.count, con.weight, con.gap].join('|');
        if (contourCache.key === key) {
          if (contourCache.d) shape = shape.subtract(new paper.CompoundPath(contourCache.d), NO_INSERT);
          contourState = contourCache.ok ? 'done' : 'failed';
        } else if (spec.draft) {
          contourState = 'pending';
        } else {
          const gaps = contourGaps(shape, con);
          contourCache.key = key;
          contourCache.d = gaps ? gaps.getPathData(null, 3) : '';
          contourCache.ok = !!gaps;
          if (gaps) shape = shape.subtract(gaps, NO_INSERT);
          contourState = gaps ? 'done' : 'failed';
        }
      }
    }

    // 8. cuts
    let bands = [];
    const cut = spec.cut || {};
    if (cut.on) {
      bands = (Cuts[cut.mode] || Cuts.parallel)(cut, centre);
      const live = bands.filter((b) => b.hw > 0.01 || b.taper > 0).map((b) => b.path);
      if (live.length && upTo >= 4) shape = shape.subtract(uniteAll(live), NO_INSERT);
    }

    // frame
    shape.transform(F);
    const d = shape.getPathData(null, PRECISION);
    const b = shape.bounds;
    // Signed area is unreliable (exclude can return oppositely wound pieces),
    // so emptiness is decided by the outline itself.
    const empty = !d || shape.isEmpty() || b.width < 0.5 || b.height < 0.5;

    // construction data, all in final sheet coordinates
    const layerData = layers.map((l) => {
      const c = construct(l.geo, l.p, F.clone().append(l.m), k);
      c.op = l.p.op || 'union';
      c.copies = l.copies.slice(1).map((cp) => ({ d: dataOf(cp, F), centre: plain(F.transform(cp.bounds.center)) }));
      c.copyCentres = l.copyMs.map((cm) => plain(F.transform(cm.transform(l.m.transform(ORIGIN)))));
      c.repeat = { mode: l.copyMs.length > 1 ? (l.p.repeat || {}).mode : 'none', count: l.copyMs.length };
      c.hit = dataOf(l.set, F);
      return c;
    });

    // material the operations removed (hatched in the drawing)
    let removed = '';
    if (layers.length > 1) {
      try {
        const whole = uniteAll(layers.map((l) => l.set));
        const gone = whole.subtract(folded, NO_INSERT);
        if (!gone.isEmpty()) removed = dataOf(gone, F);
      } catch (e) { removed = ''; }
    }
    const crossings = [];
    for (let i = 1; i < layers.length && crossings.length < 60; i++) {
      layers[i].set.getIntersections(layers[i - 1].set).slice(0, 30).forEach((x) => crossings.push(plain(F.transform(x.point))));
    }

    const axis = (p, q) => [plain(F.transform(p)), plain(F.transform(q))];
    const sm = spec.symmetry || {};
    const spokes = [];
    if (sm.mode === 'rot') {
      const n = clamp(Math.round(sm.n || 2), 2, 12);
      for (let i = 0; i < n; i++) {
        const a = (-90 + (360 * i) / n) * Math.PI / 180;
        spokes.push(axis(ORIGIN, pt(Math.cos(a) * FAR, Math.sin(a) * FAR)));
      }
    }

    return {
      d,
      empty,
      bounds: { x: r2(b.x), y: r2(b.y), w: r2(b.width), h: r2(b.height) },
      frame: { k, rot, cx: centre.x, cy: centre.y },
      layers: layerData,
      pivot: plain(F.transform(ORIGIN)),
      symmetry: {
        mode: sm.mode || 'none',
        n: sm.n || 0,
        axes: [].concat(
          sm.mode === 'x' || sm.mode === 'xy' ? [axis(pt(0, -FAR), pt(0, FAR))] : [],
          sm.mode === 'y' || sm.mode === 'xy' ? [axis(pt(-FAR, 0), pt(FAR, 0))] : []),
        spokes,
      },
      removed,
      crossings,
      contour: contourState,
      cuts: bands.map((c) => {
        const o = F.transform(c.o);
        const dir = F.transform(c.o.add(c.d)).subtract(o).normalize();
        const nrm = pt(-dir.y, dir.x);
        return { o: plain(o), d: plain(dir), n: plain(nrm), hw: r2(c.hw * k), ray: c.ray, taper: c.taper };
      }),
      centre: plain(F.transform(centre)),
    };
  }

  root.FormEngine = Object.freeze({ SHEET, STAGES, Primitives, Repeats, Operations, Cuts, placement, roundCorners, compose });
})(window);
