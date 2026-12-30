/*
 * Form Lab presentation: a chrome-free stage for screen recordings.
 *
 *   Build loop   construction lines -> finished icon -> back, following the recipe
 *   Cycle        glide from one saved form to the next
 *
 * Uses only the FormLab API from app.js; no geometry here.
 */
(function () {
  'use strict';

  const FL = window.FormLab;
  const $ = (id) => document.getElementById(id);
  const svg = $('canvas');
  const body = document.body;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ------------------------------------------------------------------ build loop */

  let building = false;
  let token = 0;

  // One pass of the build, following the recipe: each layer appears and the fill grows
  // with it, then symmetry, rounding, contour lines and cuts, then the finished icon alone.
  function sequence(s) {
    const st = FL.stages(s);
    const steps = FL.recipe(s);
    const seq = [];
    let shown = 'grid sheet';
    seq.push({ show: shown, t: 700 });
    steps.forEach((step, i) => {
      const k = step.stage;
      if (typeof k === 'number') {
        shown += ' l' + k;
        const isLast = k === s.layers.length - 1;
        if (isLast && k > 0) shown += ' op';
        seq.push({ show: shown + ' fill', fill: st.layer[k], cap: i, t: k === 0 ? 1100 : 1300 });
      } else if (k === 'sym') {
        shown += ' sym';
        seq.push({ show: shown + ' fill', fill: st.sym, cap: i, t: 1300 });
      } else if (k === 'round') {
        seq.push({ show: shown + ' fill', fill: st.round, cap: i, t: 1200 });
      } else if (k === 'contour') {
        seq.push({ show: shown + ' fill', fill: st.contour, cap: i, t: 1300 });
      } else if (k === 'cut') {
        shown += ' cut';
        seq.push({ show: shown + ' fill', fill: st.full, cap: i, t: 1300 });
      } else {
        seq.push({ show: shown + ' fill', fill: st.full, cap: i, t: 1100 });
      }
    });
    seq.push({ show: shown + ' fill marks', fill: st.full, t: 900 });
    seq.push({ show: 'fill', fill: st.full, t: 2600 });                    // the finished icon
    seq.push({ show: shown + ' fill marks', fill: st.full, t: 1300 });    // back to the drawing
    seq.push({ show: 'grid sheet', fill: st.full, t: 900 });
    return seq;
  }

  function caption(i, s) {
    const steps = s ? FL.recipe(s) : [];
    const text = i == null ? '' : (steps[i] && steps[i].text) || '';
    $('caption').textContent = text;
    $('caption').classList.toggle('on', !!text);
    document.querySelectorAll('#recipe li').forEach((li) => li.classList.toggle('active', i != null && Number(li.dataset.step) === i));
  }

  async function startBuild() {
    stopCycle();
    FL.stopMotion();
    building = true;
    const my = ++token;
    body.classList.add('building');
    setPlay(true);
    while (building && my === token) {
      const s = FL.clone(FL.state);
      FL.draw(s, { guides: true });
      for (const step of sequence(s)) {
        if (!building || my !== token) return;
        svg.setAttribute('data-build', step.show);
        if (step.fill != null) FL.setFill(step.fill);
        caption(step.cap, s);
        await wait(step.t);
      }
    }
  }

  function stopBuild() {
    if (!building) return;
    building = false;
    token++;
    svg.removeAttribute('data-build');
    body.classList.remove('building');
    caption(null);
    setPlay(false);
    FL.render();
  }

  function setPlay(on) {
    $('play').setAttribute('aria-pressed', String(on));
    $('play').textContent = on ? '■ Stop' : '▶ Play';
  }

  /* ------------------------------------------------------------------ cycle through forms */

  let cycling = false;
  let cycleToken = 0;

  function formIndex() {
    const list = FL.allForms();
    const cur = FL.current();
    const i = list.findIndex((p) => p.id === (cur && cur.id));
    return i < 0 ? -1 : i;
  }

  function step(dir) {
    const list = FL.allForms();
    const i = formIndex();
    const next = list[(i + dir + list.length) % list.length];
    return FL.applyPreset(next, 900);
  }

  async function startCycle() {
    stopBuild();
    cycling = true;
    const my = ++cycleToken;
    hint('Cycling · A to stop');
    while (cycling && my === cycleToken) {
      await step(1);
      if (!cycling || my !== cycleToken) return;
      await wait(1700);
    }
  }

  function stopCycle() { cycling = false; cycleToken++; }

  /* ------------------------------------------------------------------ presentation mode */

  let wasFull = false;

  function enter() {
    body.classList.add('present');
    FL.paint();
    hint();
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().then(() => { wasFull = true; }).catch(() => {});
  }

  function exit() {
    body.classList.remove('present');
    stopBuild();
    stopCycle();
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    wasFull = false;
  }

  const present = () => body.classList.contains('present');

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && wasFull && present()) exit();
  });

  let hintTimer = 0;
  function hint(msg) {
    const h = $('hint');
    if (msg) h.dataset.msg = msg; else delete h.dataset.msg;
    h.textContent = msg || '← →  forms   Space  build   A  cycle   G  geometry   C  colour   T  caption   X  random   Esc  exit';
    h.classList.add('on');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => h.classList.remove('on'), msg ? 1400 : 3200);
  }

  function nextScheme() {
    const list = FL.SCHEMES;
    const i = list.findIndex((s) => s.fg === FL.state.fg.toLowerCase() && s.bg === FL.state.bg.toLowerCase());
    const s = list[(i + 1) % list.length];
    FL.state.fg = s.fg;
    FL.state.bg = s.bg;
    FL.sync();
    FL.paint();
    hint(s.name);
  }

  /* ------------------------------------------------------------------ wiring */

  // Any edit from the panel ends the build or cycle so the form follows the controls.
  FL.onEdit = () => { stopBuild(); stopCycle(); };

  $('play').addEventListener('click', () => (building ? stopBuild() : startBuild()));
  $('present').addEventListener('click', enter);
  svg.addEventListener('click', () => { if (present()) { stopBuild(); stopCycle(); step(1); } });
  document.addEventListener('mousemove', () => { if (present() && !$('hint').classList.contains('on')) hint(); });

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && (t.type === 'color' || t.type === 'text' || t.tagName === 'TEXTAREA')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;

    if (!present()) {
      if (k === 'p' && t.type !== 'range') { e.preventDefault(); enter(); }
      return;
    }
    switch (k) {
      case 'Escape': case 'p': exit(); break;
      case 'ArrowRight': stopBuild(); stopCycle(); step(1); break;
      case 'ArrowLeft': stopBuild(); stopCycle(); step(-1); break;
      case ' ': building ? stopBuild() : startBuild(); break;
      case 'a': cycling ? stopCycle() : startCycle(); break;
      case 'c': nextScheme(); break;
      case 't': body.classList.toggle('captions'); hint(body.classList.contains('captions') ? 'Caption on' : 'Caption off'); break;
      case 'x': stopBuild(); stopCycle(); FL.randomize(); break;
      default: return;
    }
    e.preventDefault();
  });
})();
