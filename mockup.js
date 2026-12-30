/* Form Lab mockups: puts the logo on a surface in a photo. No interface here. */
(function () {
  'use strict';
  const C = window.Core;
  // Maps the unit square (0,0)-(1,1) onto four corners: top left, top right, bottom right, bottom left.
  function homography(q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
  }
  function invert(m) {
    const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, D = d * h - e * g, det = a * A + b * B + c * D || 1e-12;
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, D, b * g - a * h, a * e - b * d].map((v) => v / det);
  }
  // A usable surface has four corners in order, bulging outwards.
  function convex(q) {
    let s = 0;
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(z) < 1e-5 || (s && Math.sign(z) !== s)) return false; s = Math.sign(z); }
    return true;
  }
  const mean = (q, w, h) => { const d = (a, b) => Math.hypot((a[0] - b[0]) * w, (a[1] - b[1]) * h); return (d(q[0], q[1]) + d(q[3], q[2])) / Math.max(d(q[0], q[3]) + d(q[1], q[2]), 1e-6); };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  /* m: { img, q (corners, 0 to 1), ar (width / height of the real surface), arr, size, x, y, turn, fill, light, ink } */
  function render(cv, S, m, px) {
    const iw = m.img.naturalWidth || m.img.width, ih = m.img.naturalHeight || m.img.height, k = Math.min(1, px / Math.max(iw, ih)), w = Math.round(iw * k), h = Math.round(ih * k);
    cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(m.img, 0, 0, w, h);
    const q = m.q.map((p) => [p[0] * w, p[1] * h]); if (!convex(m.q)) return false;
    // the flat artwork, a little larger than it will appear
    const ar = m.ar, long = Math.min(1600, Math.max(64, 1.25 * Math.max(...[0, 1, 2, 3].map((i) => Math.hypot(q[i][0] - q[(i + 1) % 4][0], q[i][1] - q[(i + 1) % 4][1])))));
    const tw = Math.max(8, Math.round(ar >= 1 ? long : long * ar)), th = Math.max(8, Math.round(ar >= 1 ? long / ar : long)), t = document.createElement('canvas'); t.width = tw; t.height = th;
    const c = t.getContext('2d', { willReadFrequently: true }), L = C.lockup(S, m.arr), col = m.ink === 'logo' ? S.col : { icon: m.ink, name: m.ink }, b = L.ink;
    if (m.fill) { c.fillStyle = S.col.bg; c.fillRect(0, 0, tw, th); }
    const side = m.turn % 180 !== 0, s = m.size * Math.min((side ? th : tw) / b.w, (side ? tw : th) / b.h);
    c.translate(tw * m.x, th * m.y); c.rotate(m.turn * Math.PI / 180); c.scale(s, s); c.translate(-b.x - b.w / 2, -b.y - b.h / 2);
    const ink = (d, a, e, f, fill, rule) => { c.save(); c.transform(a, 0, 0, a, e, f); c.fillStyle = fill; c.fill(new Path2D(d), rule); c.restore(); };
    if (L.show.icon) ink(L.iconD, L.k, L.ix, L.iy, col.icon, 'evenodd');
    if (L.show.name) ink(L.nameD, L.ns, L.nm.x, L.base, col.name, 'nonzero');
    const T = c.getImageData(0, 0, tw, th).data;
    // put it on the surface and let the photo's own light fall on it
    const x0 = Math.max(0, Math.floor(Math.min(...q.map((p) => p[0])))), x1 = Math.min(w, Math.ceil(Math.max(...q.map((p) => p[0])))), y0 = Math.max(0, Math.floor(Math.min(...q.map((p) => p[1])))), y1 = Math.min(h, Math.ceil(Math.max(...q.map((p) => p[1]))));
    if (x1 <= x0 || y1 <= y0) return true;
    const P = x.getImageData(x0, y0, x1 - x0, y1 - y0), D = P.data, I = invert(homography(q)), W = x1 - x0, li = (i) => (D[i] * 0.299 + D[i + 1] * 0.587 + D[i + 2] * 0.114);
    let ref = 1; { const hist = new Uint32Array(256); let n = 0; for (let yy = 0; yy < y1 - y0; yy += 3) for (let xx = 0; xx < W; xx += 3) { const X = xx + x0 + .5, Y = yy + y0 + .5, z = I[6] * X + I[7] * Y + I[8], u = (I[0] * X + I[1] * Y + I[2]) / z, v = (I[3] * X + I[4] * Y + I[5]) / z; if (u >= 0 && u <= 1 && v >= 0 && v <= 1) { hist[li((yy * W + xx) * 4) | 0]++; n++; } } let a = 0; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= n * 0.9) { ref = Math.max(i, 24); break; } } }
    const lift = Math.min(1, ref / 235);
    for (let yy = 0; yy < y1 - y0; yy++) for (let xx = 0; xx < W; xx++) {
      const X = xx + x0 + .5, Y = yy + y0 + .5, z = I[6] * X + I[7] * Y + I[8], u = (I[0] * X + I[1] * Y + I[2]) / z * tw - .5, v = (I[3] * X + I[4] * Y + I[5]) / z * th - .5;
      if (!(u > -1 && v > -1 && u < tw && v < th)) continue;
      const ux = Math.floor(u), vy = Math.floor(v), fu = u - ux, fv = v - vy; let r = 0, g = 0, bl = 0, al = 0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = ux + i, d = vy + j; if (a < 0 || d < 0 || a >= tw || d >= th) continue; const o = (d * tw + a) * 4, f = (i ? fu : 1 - fu) * (j ? fv : 1 - fv) * T[o + 3] / 255; r += T[o] * f; g += T[o + 1] * f; bl += T[o + 2] * f; al += f; }
      if (al < 0.004) continue;
      const o = (yy * W + xx) * 4, sh = 1 + (Math.min(1.25, li(o) / ref) * lift - 1) * m.light;
      D[o] = D[o] * (1 - al) + r * sh; D[o + 1] = D[o + 1] * (1 - al) + g * sh; D[o + 2] = D[o + 2] * (1 - al) + bl * sh;
    }
    x.putImageData(P, x0, y0); return true;
  }
  const SCENES = [['cards', 'Business card', { size: .62, arr: 'side' }], ['box', 'Box', { size: .55, arr: 'side', fill: 1 }], ['wall', 'Wall', { size: .5, arr: 'side' }], ['laptop', 'Laptop', { size: .5, arr: 'stack', fill: 1 }], ['sign', 'Site sign', { size: .66, arr: 'side', fill: 1 }]];
  window.Mockup = { SCENES, homography, invert, convex, mean, rgb, render };
})();
