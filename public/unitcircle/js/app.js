(function () {
  'use strict';

  const X = window.UCExact;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const H = 1.45;
  const MODES = ['values', 'angles', 'tap', 'fill', 'study'];
  const QUIZ = ['values', 'angles', 'tap'];
  const SUBTITLES = {
    values: 'Angle → value',
    angles: 'Value → angle',
    tap: 'Find it on the circle',
    fill: 'Fill the whole circle',
    study: 'Reference',
  };
  const STORE = 'unit-circle-practice';
  const DEFAULTS = {
    units: 'rad',
    input: 'choices',
    fns: ['sin', 'cos', 'tan', 'point'],
    families: ['sixth', 'fourth', 'third', 'axes'],
    coterminal: false,
    hints: true,
    autoNext: true,
    fillFields: ['rad', 'point'],
    fillShuffle: false,
    studyLabels: ['rad', 'point'],
    theme: 'system',
  };
  const ALLOWED = {
    units: ['rad', 'deg', 'both'],
    input: ['choices', 'typed'],
    theme: ['system', 'light', 'dark'],
    fns: ['sin', 'cos', 'tan', 'csc', 'sec', 'cot', 'point'],
    families: ['sixth', 'fourth', 'third', 'axes'],
    fillFields: ['rad', 'deg', 'point'],
    studyLabels: ['rad', 'deg', 'point', 'signs'],
  };
  const ROMAN = ['', 'I', 'II', 'III', 'IV'];
  const AXIS = { 0: 'positive x‑axis', 90: 'positive y‑axis', 180: 'negative x‑axis', 270: 'negative y‑axis' };
  const POS_Q = { sin: [1, 2], csc: [1, 2], cos: [1, 4], sec: [1, 4], tan: [1, 3], cot: [1, 3] };
  const FORMULA = { sin: '<i>y</i>', cos: '<i>x</i>', tan: '<i>y</i>/<i>x</i>', csc: '1/<i>y</i>', sec: '1/<i>x</i>', cot: '<i>x</i>/<i>y</i>' };
  const ZERO_VAR = { tan: 'x', sec: 'x', csc: 'y', cot: 'y' };
  const SIGN_TIP = {
    1: 'Everything is positive in Quadrant I.',
    2: 'In Quadrant II only sin and csc are positive.',
    3: 'In Quadrant III only tan and cot are positive.',
    4: 'In Quadrant IV only cos and sec are positive.',
  };
  const PRAISE = ['Correct', 'Right', 'Exactly', 'Nice work'];
  const KEYS = [
    ['7', '8', '9', '/', 'del'],
    ['4', '5', '6', '√', '('],
    ['1', '2', '3', 'π', ')'],
    ['−', '0', ',', '°', 'undefined'],
  ];

  const finePointer = matchMedia('(pointer: fine)');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const stacked = matchMedia('(max-width: 860px)');

  const saved = load();
  const settings = sanitize({ ...DEFAULTS, ...(saved.settings || {}) });
  const best = { streak: {}, fill: {}, ...(saved.best || {}) };
  let mode = MODES.includes(saved.mode) ? saved.mode : 'values';
  const stats = {};
  MODES.forEach((m) => { stats[m] = { correct: 0, total: 0, streak: 0, n: 0 }; });
  const qs = {};
  const lastKey = {};
  let advanceTimer = 0;
  let usingKeys = false;
  let studyDeg = 30;
  const knob = { deg: null, drag: null };
  const fill = { status: 'idle', tasks: [], idx: 0, mistakes: 0, t0: 0, elapsed: 0, timer: 0, q: null, newBest: false };

  const el = {
    circle: $('#circle'),
    base: $('#circle-base'),
    overlay: $('#overlay'),
    labels: $('#labels'),
    knob: $('#knob'),
    panel: $('#panel'),
    tabbar: $('#tabbar'),
    pill: $('#tab-pill'),
    sub: $('#mode-sub'),
    inputToggle: $('#input-toggle'),
    settings: $('#settings'),
    settingsBtn: $('#settings-btn'),
  };

  function load() {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ settings, best, mode })); } catch (e) { /* storage unavailable */ }
  }
  function sanitize(s) {
    Object.keys(ALLOWED).forEach((k) => {
      const ok = ALLOWED[k];
      if (Array.isArray(DEFAULTS[k])) {
        const arr = Array.isArray(s[k]) ? ok.filter((v) => s[k].includes(v)) : [];
        s[k] = arr.length || k === 'studyLabels' ? arr : DEFAULTS[k].slice();
      } else if (!ok.includes(s[k])) s[k] = DEFAULTS[k];
    });
    ['coterminal', 'hints', 'autoNext', 'fillShuffle'].forEach((k) => { s[k] = !!s[k]; });
    return s;
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const f4 = (v) => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(4);
  const pct = (v) => (((v + H) / (2 * H)) * 100).toFixed(3) + '%';
  const xy = (deg, r = 1) => {
    const t = (deg * Math.PI) / 180;
    return [r * Math.cos(t), -r * Math.sin(t)];
  };
  const angDiff = (a, b) => {
    const d = Math.abs(X.norm(a) - X.norm(b));
    return Math.min(d, 360 - d);
  };
  const nearest = (deg) => X.ANGLES.reduce((b, a) => (angDiff(a, deg) < angDiff(b, deg) ? a : b), 0);
  function joinList(items) {
    if (items.length < 2) return items.join('');
    return items.slice(0, -1).join(', ') + (items.length > 2 ? ',' : '') + ' and ' + items[items.length - 1];
  }
  function fmtTime(ms) {
    const t = Math.max(0, ms) / 1000;
    const m = Math.floor(t / 60);
    const s = (t - m * 60).toFixed(1).padStart(4, '0');
    return `${m}:${s}`;
  }

  function buildBase() {
    let s = `<svg viewBox="${-H} ${-H} ${2 * H} ${2 * H}" aria-hidden="true">`;
    X.ANGLES.forEach((d) => {
      const [x, y] = xy(d);
      s += `<line class="c-spoke" x1="0" y1="0" x2="${f4(x)}" y2="${f4(y)}"/>`;
    });
    s += '<line class="c-axis" x1="-1.38" y1="0" x2="1.38" y2="0"/><line class="c-axis" x1="0" y1="-1.38" x2="0" y2="1.38"/>';
    s += '<circle class="c-ring" r="1"/>';
    X.ANGLES.forEach((d) => {
      const [x, y] = xy(d);
      s += `<circle class="c-tick" cx="${f4(x)}" cy="${f4(y)}" r="0.021"/>`;
    });
    el.base.innerHTML = s + '</svg>';
  }

  const LAYER = { wedge: 1, line: 2, proj: 3, arc: 4, ray: 5, ring: 6, pt: 7 };
  const ASTC = [['All +', 45], ['sin +', 135], ['tan +', 225], ['cos +', 315]]
    .map(([html, deg]) => ({ t: 'lbl', deg, r: 0.4, html, cls: 'astc' }));
  function shape(it) {
    const c = it.cls || '';
    if (it.t === 'line') return `<line class="o-line" x1="${f4(it.x1)}" y1="${f4(it.y1)}" x2="${f4(it.x2)}" y2="${f4(it.y2)}"/>`;
    if (it.t === 'arc') return arcPath(it.deg, c);
    if (it.t === 'wedge') return wedgePath(it.deg);
    const [x, y] = xy(it.deg);
    switch (it.t) {
      case 'ray': return `<line class="o-ray ${c}" x1="0" y1="0" x2="${f4(x)}" y2="${f4(y)}"/>`;
      case 'pt': return `<circle class="o-pt ${c}" cx="${f4(x)}" cy="${f4(y)}" r="${c.includes('quiet') ? 0.024 : 0.036}"/>`;
      case 'ring': return `<circle class="o-ring ${c}" cx="${f4(x)}" cy="${f4(y)}" r="0.078"/>`;
      case 'proj':
        return `<path class="o-proj" d="M${f4(x)} ${f4(y)}H0"/>`
          + `<line class="o-cos" x1="0" y1="0" x2="${f4(x)}" y2="0"/>`
          + `<line class="o-sin" x1="${f4(x)}" y1="0" x2="${f4(x)}" y2="${f4(y)}"/>`;
    }
    return '';
  }
  function arcPath(deg, c) {
    if (Math.abs(deg) < 1) return '';
    const steps = Math.max(12, Math.ceil(Math.abs(deg) / 3));
    const spiral = Math.abs(deg) > 360;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const a = (deg * i) / steps;
      const [x, y] = xy(a, 0.15 + (spiral ? (0.08 * Math.abs(a)) / 360 : 0));
      d += (i ? 'L' : 'M') + f4(x) + ' ' + f4(y);
    }
    return `<path class="o-arc ${c}" d="${d}" marker-end="url(#arrowhead)"/>`;
  }
  function wedgePath(deg) {
    const n = X.norm(deg);
    if (n % 90 === 0) return '';
    const axis = n < 90 ? 0 : n < 270 ? 180 : 360;
    const r = 0.27;
    const [x1, y1] = xy(axis, r);
    const [x2, y2] = xy(n, r);
    return `<path class="o-wedge" d="M0 0L${f4(x1)} ${f4(y1)}A${r} ${r} 0 0 ${n > axis ? 0 : 1} ${f4(x2)} ${f4(y2)}Z"/>`;
  }
  function locus(fn, e) {
    const inv = e.undef ? 0 : 1 / e.v;
    const seg = (x1, y1, x2, y2) => ({ t: 'line', x1, y1: -y1, x2, y2: -y2 });
    const thru = (dx, dy) => {
      const m = 1.3 / Math.hypot(dx, dy);
      return seg(-dx * m, -dy * m, dx * m, dy * m);
    };
    switch (fn) {
      case 'sin': return seg(-1.25, e.v, 1.25, e.v);
      case 'csc': return seg(-1.25, inv, 1.25, inv);
      case 'cos': return seg(e.v, -1.25, e.v, 1.25);
      case 'sec': return seg(inv, -1.25, inv, 1.25);
      case 'tan': return e.undef ? thru(0, 1) : thru(1, e.v);
      default: return e.undef ? thru(1, 0) : thru(e.v, 1);
    }
  }
  function draw(items) {
    const shapes = items.filter((it) => it.t !== 'lbl').sort((a, b) => LAYER[a.t] - LAYER[b.t]);
    el.overlay.innerHTML = '<defs><marker id="arrowhead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">'
      + '<path class="o-arrowhead" d="M0 .8 9.5 5 0 9.2z"/></marker></defs>' + shapes.map(shape).join('');
    el.labels.innerHTML = items.filter((it) => it.t === 'lbl').map((it) => {
      const [x, y] = xy(it.deg, it.r);
      return `<span class="lbl ${it.cls || ''}" style="left:${pct(x)};top:${pct(y)}">${it.html}</span>`;
    }).join('');
  }
  function labelItems(d, fields, cls = '') {
    const both = fields.includes('rad') && fields.includes('deg');
    const out = [];
    if (fields.includes('rad')) out.push({ t: 'lbl', deg: d, r: 0.79, html: X.angleHTML(d, 'rad'), cls });
    if (fields.includes('deg')) out.push({ t: 'lbl', deg: d, r: both ? 0.58 : 0.79, html: X.angleHTML(d, 'deg'), cls: cls + (both ? ' small' : '') });
    if (fields.includes('point')) out.push({ t: 'lbl', deg: d, r: 1.27, html: X.pointHTML(X.point(d)), cls });
    return out;
  }
  function drawScene() {
    if (mode === 'study') return draw(studyScene());
    if (mode === 'fill') return draw(fillScene());
    const q = qs[mode];
    if (mode === 'tap') el.knob.classList.toggle('is-resting', !!(q && q.done));
    draw(q ? q.scene(q) : []);
  }

  const A =(d, unit) => X.angleHTML(d, unit);
  function whereIs(d, unit) {
    const n = X.norm(d);
    const out = [];
    if (d !== n) out.push(`${A(d, unit)} is coterminal with ${A(n, unit)} (${d < n ? 'add' : 'subtract'} a full turn).`);
    const q = X.quadrant(n);
    if (!q) out.push(`${A(n, unit)} sits on the ${AXIS[n]}.`);
    else out.push(`${A(n, unit)} is in Quadrant ${ROMAN[q]}, with reference angle ${A(X.refAngle(n), unit)}.`);
    return out.join(' ');
  }
  function explainValue(fn, d, unit) {
    const e = X.trig(fn, d);
    const n = X.norm(d);
    let s = `${whereIs(d, unit)} Its point is ${X.pointHTML(X.point(n))}, so ${X.fname(fn)}&thinsp;θ = ${FORMULA[fn]}`;
    s += e.undef ? `, which is undefined because ${ZERO_VAR[fn]} = 0.` : ` = ${X.valueHTML(e)}.`;
    if (X.quadrant(n)) s += ' ' + SIGN_TIP[X.quadrant(n)];
    return s;
  }
  function explainPoint(d, unit) {
    const n = X.norm(d);
    let s = `${whereIs(d, unit)} Its point is (cos&thinsp;θ, sin&thinsp;θ) = ${X.pointHTML(X.point(n))}.`;
    if (X.quadrant(n)) s += ' ' + SIGN_TIP[X.quadrant(n)];
    return s;
  }
  function explainPointToAngle(d, unit) {
    const p = X.point(d);
    const q = X.quadrant(d);
    if (!q) return `${X.pointHTML(p)} sits on the ${AXIS[d]}, which is ${A(d, unit)}.`;
    const sign = (e) => (e.sign > 0 ? 'positive' : 'negative');
    return `<i>x</i> is ${sign(p.x)} and <i>y</i> is ${sign(p.y)}, so the point is in Quadrant ${ROMAN[q]}. `
      + `Those values belong to reference angle ${A(X.refAngle(d), unit)}, so θ = ${A(d, unit)}.`;
  }
  function explainSolve(fn, e, sols, unit) {
    const list = joinList(sols.map((a) => A(a, unit)));
    let s = `${X.fname(fn)}&thinsp;θ = ${FORMULA[fn]}, so look for points where ${FORMULA[fn]} `
      + `${e.undef ? 'is undefined' : '= ' + X.valueHTML(e)}: that’s ${list}.`;
    if (e.undef) s += ` That happens wherever ${ZERO_VAR[fn]} = 0.`;
    else if (e.sign !== 0 && sols.every((a) => X.quadrant(a))) {
      const pos = POS_Q[fn];
      const quads = e.sign > 0 ? pos : [1, 2, 3, 4].filter((q) => !pos.includes(q));
      s += ` ${fn} is ${e.sign > 0 ? 'positive' : 'negative'} in Quadrants ${ROMAN[quads[0]]} and ${ROMAN[quads[1]]}, `
        + `and the reference angle is ${A(X.refAngle(sols[0]), unit)}.`;
    }
    return s;
  }

  const pickUnit = () => (settings.units === 'both' ? X.rand(['rad', 'deg']) : settings.units);
  const rangeText = (unit) => (unit === 'deg' ? '[0°, 360°)' : '[0, 2π)');
  function pickAngle(allowCoterminal) {
    const pool = X.ANGLES.filter((d) => settings.families.includes(X.family(d)));
    let d = X.rand(pool.length ? pool : X.ANGLES);
    if (allowCoterminal && settings.coterminal && Math.random() < 0.45) d += X.rand([-360, 360]);
    return d;
  }
  function base(extra) {
    return { done: false, ok: null, picked: null, typedText: '', typedMsg: '', ...extra };
  }
  function angleScene(d, revealHTML) {
    return (q) => {
      const items = [];
      if (settings.hints || q.done) items.push({ t: 'arc', deg: d }, { t: 'ray', deg: d }, { t: 'pt', deg: d });
      if (q.done) {
        items.push({ t: 'wedge', deg: d }, { t: 'proj', deg: d });
        items.push({ t: 'lbl', deg: d, r: 1.27, html: revealHTML, cls: 'strong' });
      }
      return items;
    };
  }
  function pointQuestion(d, unit, extra = {}) {
    const p = X.point(d);
    return base({
      key: 'p' + d + unit,
      kind: 'point',
      deg: d,
      unit,
      prompt: X.angleHTML(d, unit),
      label: 'Point for ' + X.angleText(d, unit),
      sub: 'Find the point (<i>x</i>, <i>y</i>) on the circle',
      choices: X.pointChoices(d).map((c) => ({ html: X.pointHTML(c), text: X.pointText(c), ok: c.key === p.key })),
      answerHTML: X.pointHTML(p),
      typed: { placeholder: 'e.g. (−√3/2, 1/2)', check: (s) => checkPoint(s, p) },
      explain: () => explainPoint(d, unit),
      scene: angleScene(d, X.pointHTML(X.point(d))),
      ...extra,
    });
  }
  function valueQuestion() {
    const fn = X.rand(settings.fns);
    const d = pickAngle(true);
    const unit = pickUnit();
    if (fn === 'point') return pointQuestion(d, unit);
    const e = X.trig(fn, d);
    return base({
      key: fn + d + unit,
      kind: 'value',
      fn,
      deg: d,
      unit,
      prompt: X.fnHTML(fn, d, unit),
      label: `${fn} of ${X.angleText(d, unit)}`,
      sub: 'Find the exact value',
      choices: X.valueChoices(fn, d).map((c) => ({ html: X.valueHTML(c), text: X.valueText(c), ok: c.key === e.key })),
      answerHTML: X.valueHTML(e),
      typed: { placeholder: 'e.g. −√3/2 or undefined', check: (s) => checkValue(s, e) },
      explain: () => explainValue(fn, d, unit),
      scene: angleScene(d, X.pointHTML(X.point(d))),
    });
  }
  function angleOfPointQuestion(d, unit, extra = {}) {
    const p = X.point(d);
    return base({
      key: 'pa' + d + unit,
      kind: 'angle1',
      deg: d,
      unit,
      prompt: X.pointHTML(p),
      label: 'Angle for the point ' + X.pointText(p),
      sub: `Which angle in ${rangeText(unit)} lands on this point?`,
      choices: X.angleChoices(d).map((a) => ({ html: X.angleHTML(a, unit), text: X.angleText(a, unit), ok: a === d })),
      answerHTML: X.angleHTML(d, unit),
      typed: { placeholder: unit === 'deg' ? 'e.g. 150°' : 'e.g. 5π/6', check: (s) => checkAngles(s, [d], unit, true) },
      explain: () => explainPointToAngle(d, unit),
      scene: (q) => (q.done ? angleScene(d, X.angleHTML(d, unit))(q) : []),
      ...extra,
    });
  }
  function angleQuestion() {
    const unit = pickUnit();
    const fns = settings.fns.filter((f) => f !== 'point');
    const d = X.norm(pickAngle(false));
    if (settings.fns.includes('point') && (!fns.length || Math.random() < 0.35)) return angleOfPointQuestion(d, unit);
    const fn = X.rand(fns);
    const e = X.trig(fn, d);
    const sols = X.solve(fn, e);
    const lhs = `${X.fname(fn)}<span class="fn-gap"></span><i class="var">θ</i>`;
    return base({
      key: fn + e.key + unit,
      kind: 'angles',
      multi: true,
      picked: new Set(),
      fn,
      e,
      sols,
      unit,
      prompt: e.undef ? `${lhs}<span class="prompt-words">is undefined</span>` : `${lhs}<span class="eq">=</span>${X.valueHTML(e)}`,
      label: `${fn} theta ${e.undef ? 'is undefined' : 'equals ' + X.valueText(e)}`,
      sub: `Find every θ in ${rangeText(unit)}`,
      choices: X.multiAngleChoices(sols).map((a) => ({ html: X.angleHTML(a, unit), text: X.angleText(a, unit), ok: sols.includes(a), d: a })),
      answerHTML: joinList(sols.map((a) => X.angleHTML(a, unit))),
      typed: { placeholder: unit === 'deg' ? 'e.g. 30°, 150°' : 'e.g. π/6, 5π/6', check: (s) => checkAngles(s, sols, unit, false) },
      explain: () => explainSolve(fn, e, sols, unit),
      scene: (q) => {
        if (!q.done) return [];
        const items = [locus(fn, e)];
        sols.forEach((a) => items.push({ t: 'ray', deg: a, cls: 'soft' }, { t: 'pt', deg: a, cls: 'ok' },
          { t: 'lbl', deg: a, r: 1.27, html: X.angleHTML(a, unit), cls: 'strong' }));
        q.choices.forEach((c, i) => {
          if (!c.ok && q.picked.has(i)) items.push({ t: 'pt', deg: c.d, cls: 'bad' }, { t: 'lbl', deg: c.d, r: 1.27, html: c.html, cls: 'bad' });
        });
        return items;
      },
    });
  }
  function tapQuestion() {
    const unit = pickUnit();
    const byPoint = settings.fns.includes('point') && Math.random() < 0.3;
    const d = pickAngle(!byPoint);
    const n = X.norm(d);
    const p = X.point(n);
    return base({
      key: 't' + d + unit + byPoint,
      kind: 'tap',
      deg: d,
      target: n,
      unit,
      byPoint,
      prompt: byPoint ? X.pointHTML(p) : X.angleHTML(d, unit),
      label: byPoint ? 'Tap the point ' + X.pointText(p) : 'Tap the angle ' + X.angleText(d, unit),
      sub: byPoint ? 'Tap this point on the circle' : 'Tap where this angle lands on the circle',
      answerHTML: byPoint ? X.angleHTML(n, unit) : X.pointHTML(p),
      answerLabel: byPoint ? 'It’s at' : 'It’s the point',
      explain: (q) => {
        const lead = q.picked != null && q.picked !== n ? `You tapped ${A(q.picked, unit)}. ` : '';
        return lead + (byPoint ? explainPointToAngle(n, unit) : `${whereIs(d, unit)} Its point is ${X.pointHTML(p)}.`);
      },
      scene: (q) => {
        if (!q.done) return [];
        const items = [{ t: 'arc', deg: d }, { t: 'ray', deg: n }, { t: 'pt', deg: n, cls: 'ok' },
          { t: 'lbl', deg: n, r: 1.3, html: X.angleHTML(n, unit), cls: 'strong ok' }];
        if (q.picked != null && q.picked !== n) {
          items.push({ t: 'pt', deg: q.picked, cls: 'bad' }, { t: 'lbl', deg: q.picked, r: 1.3, html: X.angleHTML(q.picked, unit), cls: 'bad' });
        }
        return items;
      },
    });
  }
  const BUILDERS = { values: valueQuestion, angles: angleQuestion, tap: tapQuestion };
  function makeQuestion(m) {
    let q;
    let tries = 0;
    do { q = BUILDERS[m](); } while (q.key === lastKey[m] && ++tries < 12);
    lastKey[m] = q.key;
    return q;
  }

  function checkValue(s, e) {
    const r = X.parseAnswer(s);
    if (r.error) return { status: 'invalid', msg: r.error };
    if (r.parts.length !== 1) return { status: 'invalid', msg: 'Enter just one value.' };
    const p = r.parts[0];
    if (X.matchValue(p, e)) return { status: 'right' };
    if (!p.undef && !e.undef && p.decimal && Math.abs(p.value - e.v) < 0.01) return { status: 'wrong', msg: 'Close, but use the exact value.' };
    return { status: 'wrong' };
  }
  function checkPoint(s, pt) {
    const r = X.parseAnswer(s);
    if (r.error) return { status: 'invalid', msg: r.error };
    if (r.parts.length !== 2) return { status: 'invalid', msg: 'Enter two values, like (x, y).' };
    const [a, b] = r.parts;
    if (X.matchValue(a, pt.x) && X.matchValue(b, pt.y)) return { status: 'right' };
    if (X.matchValue(a, pt.y) && X.matchValue(b, pt.x)) return { status: 'wrong', msg: 'You swapped x and y.' };
    return { status: 'wrong' };
  }
  function checkAngles(s, sols, unit, single) {
    const r = X.parseAnswer(s);
    if (r.error) return { status: 'invalid', msg: r.error };
    if (r.parts.some((p) => p.undef)) return { status: 'invalid', msg: 'Enter angles here, not “undefined”.' };
    if (single && r.parts.length !== 1) return { status: 'invalid', msg: 'Enter one angle.' };
    if (unit === 'rad' && r.parts.some((p) => !p.hasPi && !p.hasDeg && Math.abs(p.value) > 1e-12)) {
      return { status: 'invalid', msg: 'Use π for radians, like 5π/6, or add ° for degrees.' };
    }
    const got = [];
    r.parts.map((p) => X.partToDeg(p, unit)).forEach((d) => { if (!got.some((g) => X.sameAngle(g, d))) got.push(d); });
    const hasAll = sols.every((a) => got.some((g) => X.sameAngle(g, a)));
    const allGood = got.every((g) => sols.some((a) => X.sameAngle(g, a)));
    if (hasAll && allGood) return { status: 'right' };
    if (!single && hasAll) return { status: 'wrong', msg: 'Those are all in there, plus some extras.' };
    if (!single && allGood) return { status: 'wrong', msg: 'Right so far, but you’re missing one.' };
    return { status: 'wrong' };
  }

  const fillFieldList = () => ['rad', 'deg', 'point'].filter((f) => settings.fillFields.includes(f));
  const fillKey = () => fillFieldList().join('+');
  function fillQuestion(task) {
    const d = task.deg;
    const extra = { fill: true, task, promptClass: 'prompt-text', scene: () => fillScene() };
    if (task.field === 'point') {
      return pointQuestion(d, 'rad', {
        ...extra,
        prompt: 'Coordinates of this point',
        label: 'Coordinates of the highlighted point',
        sub: 'Give (<i>x</i>, <i>y</i>) for the highlighted point',
      });
    }
    const unit = task.field;
    return angleOfPointQuestion(d, unit, {
      ...extra,
      prompt: unit === 'rad' ? 'Angle in radians' : 'Angle in degrees',
      label: `Angle of the highlighted point, in ${unit === 'rad' ? 'radians' : 'degrees'}`,
      sub: `For the highlighted point, in ${rangeText(unit)}`,
      explain: () => whereIs(d, unit),
    });
  }
  function fillScene() {
    const items = [];
    const cur = fill.status === 'running' ? fill.tasks[fill.idx] : null;
    X.ANGLES.forEach((d) => {
      const done = fill.tasks.filter((t) => t.deg === d && t.result != null);
      if (!done.length) return;
      const missed = done.some((t) => !t.result);
      items.push({ t: 'pt', deg: d, cls: missed ? 'bad' : 'ok' });
      done.forEach((t) => items.push(...labelItems(d, [t.field], t.result ? '' : 'bad').map((l) => {
        if (t.field === 'deg' && fillFieldList().includes('rad')) Object.assign(l, { r: 0.58, cls: l.cls + ' small' });
        return l;
      })));
    });
    if (cur) items.push({ t: 'ray', deg: cur.deg, cls: 'soft' }, { t: 'ring', deg: cur.deg }, { t: 'pt', deg: cur.deg, cls: 'cur' });
    return items;
  }
  function fillStart() {
    clearTimeout(advanceTimer);
    const order = settings.fillShuffle ? X.shuffle(X.ANGLES) : X.ANGLES.slice();
    fill.tasks = order.flatMap((deg) => fillFieldList().map((field) => ({ deg, field, result: null })));
    Object.assign(fill, { status: 'running', idx: 0, mistakes: 0, t0: performance.now(), elapsed: 0, newBest: false });
    clearInterval(fill.timer);
    fill.timer = setInterval(tickTimer, 100);
    fill.q = fillQuestion(fill.tasks[0]);
    render(true);
    focusFirst();
  }
  function tickTimer() {
    const t = $('#fill-time');
    if (t && fill.status === 'running') t.textContent = fmtTime(performance.now() - fill.t0);
  }
  function fillAnswered(q) {
    q.task.result = q.ok;
    if (!q.ok) fill.mistakes++;
    if (!fill.tasks.some((t) => t.result == null)) {
      if (q.ok) return fillComplete();
      render();
      focusNext();
      return;
    }
    render();
    if (q.ok) advanceTimer = setTimeout(fillNext, 450);
    else focusNext();
  }
  function fillNext() {
    clearTimeout(advanceTimer);
    if (fill.status !== 'running') return;
    const i = fill.tasks.findIndex((t) => t.result == null);
    if (i < 0) return fillComplete();
    fill.idx = i;
    fill.q = fillQuestion(fill.tasks[i]);
    render(true);
    focusFirst();
    revealPrompt();
  }
  function fillJump(deg) {
    if (fill.status !== 'running' || fill.q.done) return;
    const i = fill.tasks.findIndex((t) => t.deg === deg && t.result == null);
    if (i < 0 || i === fill.idx) return;
    fill.idx = i;
    fill.q = fillQuestion(fill.tasks[i]);
    render(true);
  }
  function fillComplete() {
    clearTimeout(advanceTimer);
    clearInterval(fill.timer);
    fill.elapsed = performance.now() - fill.t0;
    fill.status = 'done';
    const prev = best.fill[fillKey()];
    fill.newBest = fill.mistakes === 0 && (!prev || fill.elapsed < prev);
    if (fill.newBest) {
      best.fill[fillKey()] = Math.round(fill.elapsed);
      save();
    }
    render(true);
    const b = $('[data-action="fill-start"]', el.panel);
    if (b) b.focus({ preventScroll: true });
  }
  function fillQuit() {
    clearTimeout(advanceTimer);
    clearInterval(fill.timer);
    fill.status = 'idle';
    fill.tasks = [];
    fill.q = null;
    render(true);
  }

  function studyScene() {
    const d = studyDeg;
    const items = [];
    if (settings.studyLabels.includes('signs')) items.push(...ASTC);
    items.push({ t: 'wedge', deg: d }, { t: 'proj', deg: d }, { t: 'arc', deg: d }, { t: 'ray', deg: d });
    X.ANGLES.forEach((a) => {
      items.push({ t: 'pt', deg: a, cls: a === d ? '' : 'quiet' });
      items.push(...labelItems(a, settings.studyLabels, a === d ? 'strong' : ''));
    });
    return items;
  }

  function current() {
    if (mode === 'fill') return fill.status === 'running' ? fill.q : null;
    return qs[mode] || null;
  }
  function statPill(s) {
    return `<span class="stat-pill" aria-label="Streak ${s.streak}, ${s.correct} of ${s.total} right, best streak ${best.streak[mode] || 0}">`
      + `<span class="stat">${icon('i-flame', 'i--sm')}${s.streak}</span><span class="stat-sep"></span>`
      + `<span class="stat">${s.correct}/${s.total}</span><span class="stat-sep"></span>`
      + `<span class="stat stat-dim">Best ${best.streak[mode] || 0}</span></span>`;
  }
  function tilesHTML(q) {
    const note = q.multi && !q.done ? '<p class="tiles-note">Select all that apply</p>' : '';
    const tiles = q.choices.map((c, i) => {
      const picked = q.multi ? q.picked.has(i) : q.picked === i;
      let st = '';
      let mark = '';
      let word = '';
      if (q.done) {
        if (c.ok && (picked || !q.multi || q.revealed)) { st = 'is-correct'; mark = icon('i-check', 'tile-mark'); word = ', correct answer'; }
        else if (c.ok) { st = 'is-missed'; word = ', correct answer you missed'; }
        else if (picked) { st = 'is-wrong'; mark = icon('i-x', 'tile-mark'); word = ', your answer'; }
        else st = 'is-dim';
      } else if (picked) st = 'is-picked';
      const pressed = q.multi && !q.done ? ` aria-pressed="${picked}"` : '';
      const dis = q.done ? ' aria-disabled="true"' : '';
      return `<button type="button" class="tile ${st}" data-choice="${i}"${pressed}${dis} aria-label="${esc(c.text + word)}" style="--i:${i}">`
        + `<span class="tile-key" aria-hidden="true">${i + 1}</span><span class="tile-math">${c.html}</span>${mark}</button>`;
    }).join('');
    return `${note}<div class="tiles${q.choices.length > 4 ? ' tiles-6' : ''}" role="group" aria-label="Answer choices">${tiles}</div>`;
  }
  function keyLabel(k) {
    if (k === 'del') return icon('i-delete');
    if (k === 'undefined') return '<span class="key-word">undef</span>';
    return esc(k);
  }
  function keyAria(k) {
    return { del: 'Delete', '√': 'Square root', 'π': 'Pi', '/': 'Divide', '−': 'Minus', ',': 'Comma', '°': 'Degrees', undefined: 'Undefined', '(': 'Open parenthesis', ')': 'Close parenthesis' }[k] || k;
  }
  function typedHTML(q) {
    const prev = q.typedText ? X.previewHTML(q.typedText) : null;
    const state = q.done ? (q.ok ? ' is-correct' : ' is-wrong') : '';
    const keypad = q.done ? '' : `<div class="keypad" role="group" aria-label="Math keypad">${KEYS.flat().map((k) =>
      `<button type="button" class="key${k === 'del' ? ' key-del' : ''}" data-key="${esc(k)}" aria-label="${esc(keyAria(k))}">${keyLabel(k)}</button>`).join('')}</div>`;
    return `<div class="typed">
        <div class="typed-field${state}">
          <input id="typed-input" class="typed-input" type="text" inputmode="${finePointer.matches ? 'text' : 'none'}" autocomplete="off"
            autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Your answer"
            aria-describedby="typed-msg" placeholder="${esc(q.typed.placeholder)}" value="${esc(q.typedText)}"${q.done ? ' readonly' : ''}>
          <span class="typed-preview" id="typed-preview" aria-hidden="true">${prev ? '<span class="eq">=</span><span class="math">' + prev + '</span>' : ''}</span>
        </div>
        <p class="typed-msg" id="typed-msg" role="status">${q.done ? '' : esc(q.typedMsg)}</p>
        ${keypad}
      </div>`;
  }
  function answerArea(q) {
    if (q.kind === 'tap') return q.done ? '' : `<p class="tap-hint">Tap the circle, or drag the glass lens.${finePointer.matches ? ' Arrow keys and Enter work too.' : ''}</p>`;
    return settings.input === 'typed' ? typedHTML(q) : tilesHTML(q);
  }
  function feedbackHTML(q) {
    if (!q.done) return '';
    const verdict = q.ok
      ? `${icon('i-check')}<span>${q.praise}</span>`
      : `${icon('i-x')}<span>${q.revealed ? 'Here’s the answer' : 'Not quite'}</span>`;
    const ans = q.ok ? '' : `<p class="feedback-answer">${q.answerLabel || 'Answer'}: <span class="math">${q.answerHTML}</span></p>`;
    const note = q.typedMsg ? `<p class="feedback-note">${esc(q.typedMsg)}</p>` : '';
    return `<div class="feedback ${q.ok ? 'ok' : 'bad'}" role="status"><p class="verdict">${verdict}</p>${ans}${note}<p class="explain">${q.explainHTML}</p></div>`;
  }
  function actionsHTML(q) {
    if (q.done) {
      const last = q.fill && !fill.tasks.some((t) => t.result == null);
      return `<button type="button" class="btn btn-primary" data-action="next">${last ? 'See results' : 'Next'}${icon('i-arrow')}</button>`;
    }
    const needsCheck = q.kind !== 'tap' && (settings.input === 'typed' || q.multi);
    const disabled = q.multi && settings.input !== 'typed' && !q.picked.size ? ' disabled' : '';
    return (needsCheck ? `<button type="button" class="btn btn-primary" data-action="check"${disabled}>Check</button>` : '')
      + '<button type="button" class="btn btn-plain" data-action="reveal">Show answer</button>';
  }
  function questionHTML(q) {
    return `<div class="prompt-block">
        <div class="prompt ${q.promptClass || ''}" role="heading" aria-level="2" aria-label="${esc(q.label)}">${q.prompt}</div>
        <p class="prompt-sub">${q.sub}</p>
      </div>
      <div class="answer-area">${answerArea(q)}</div>
      ${feedbackHTML(q)}
      <div class="actions">${actionsHTML(q)}</div>`;
  }
  function renderQuiz() {
    const q = qs[mode];
    el.panel.innerHTML = `<div class="panel-head"><span class="eyebrow">Question ${stats[mode].n}</span>${statPill(stats[mode])}</div>` + questionHTML(q);
  }
  function infoRow(label, value) {
    return `<div class="info-row"><span class="info-label">${label}</span><span class="info-value">${value}</span></div>`;
  }
  function renderFill() {
    const names = { rad: 'radians', deg: 'degrees', point: 'coordinates' };
    const fields = fillFieldList();
    const total = 16 * fields.length;
    const bestMs = best.fill[fillKey()];
    if (fill.status === 'running') {
      const done = fill.tasks.filter((t) => t.result != null).length;
      el.panel.innerHTML = `<div class="panel-head"><span class="eyebrow">${Math.min(done + 1, fill.tasks.length)} of ${fill.tasks.length}</span>`
        + `<span class="stat-pill"><span class="stat">${icon('i-timer', 'i--sm')}<span id="fill-time" class="tnum">${fmtTime(performance.now() - fill.t0)}</span></span>`
        + `<span class="stat-sep"></span><span class="stat">${fill.mistakes} missed</span></span></div>`
        + `<div class="progress" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${fill.tasks.length}" aria-valuenow="${done}"><span style="width:${(done / fill.tasks.length) * 100}%"></span></div>`
        + questionHTML(fill.q)
        + '<button type="button" class="btn btn-plain btn-quit" data-action="fill-quit">Quit this run</button>';
      return;
    }
    if (fill.status === 'done') {
      const right = fill.tasks.length - fill.mistakes;
      el.panel.innerHTML = `<div class="panel-head"><span class="eyebrow">Circle complete</span>${fill.newBest ? '<span class="badge-best">New best</span>' : ''}</div>
        <div class="prompt-block"><div class="prompt tnum">${fmtTime(fill.elapsed)}</div>
        <p class="prompt-sub">${right} of ${fill.tasks.length} right${fill.mistakes ? '' : ' · perfect run'}</p></div>
        <div class="list-group info-list">${infoRow('Asked for', joinList(fields.map((f) => names[f])))}${infoRow('Missed', fill.mistakes)}
        ${infoRow('Best perfect run', bestMs ? fmtTime(bestMs) : 'None yet')}</div>
        <div class="actions"><button type="button" class="btn btn-primary" data-action="fill-start">${icon('i-redo')}Go again</button>
        <button type="button" class="btn btn-secondary" data-action="goto-study">Study the circle</button></div>`;
      return;
    }
    el.panel.innerHTML = `<div class="panel-head"><span class="eyebrow">Fill the circle</span></div>
      <div class="prompt-block"><div class="prompt prompt-text">Fill in every point</div>
      <p class="prompt-sub">Name all 16 points: ${total} answers in a row. The clock starts when you press Start.</p></div>
      <div class="list-group info-list">${infoRow('Asks for', joinList(fields.map((f) => names[f])))}
      ${infoRow('Order', settings.fillShuffle ? 'Shuffled' : 'Counterclockwise from 0')}
      ${infoRow('Best perfect run', bestMs ? fmtTime(bestMs) : 'None yet')}</div>
      <div class="actions"><button type="button" class="btn btn-primary" data-action="fill-start">Start</button>
      <button type="button" class="btn btn-plain" data-action="open-settings">Change what it asks</button></div>`;
  }
  function renderStudy() {
    const d = studyDeg;
    const q = X.quadrant(d);
    const p = X.point(d);
    const where = q ? `Quadrant ${ROMAN[q]} · reference angle ${X.angleHTML(X.refAngle(d), 'rad')}` : `On the ${AXIS[d]}`;
    const row = (name, val, dot = '') => `<div class="info-row"><span class="info-label">${dot}<span>${name}</span></span><span class="info-value math">${val}</span></div>`;
    const rows = row('Point (<i>x</i>, <i>y</i>)', X.pointHTML(p), '<span class="dot dot-pt"></span>')
      + X.FNS.map((fn) => row(`${X.fname(fn)}&thinsp;θ`, X.valueHTML(X.trig(fn, d)),
        fn === 'cos' ? '<span class="dot dot-cos"></span>' : fn === 'sin' ? '<span class="dot dot-sin"></span>' : '<span class="dot"></span>')).join('');
    const chips = [['rad', 'Radians'], ['deg', 'Degrees'], ['point', 'Coordinates'], ['signs', 'Signs']].map(([v, t]) =>
      `<button type="button" data-study="${v}" aria-pressed="${settings.studyLabels.includes(v)}">${t}</button>`).join('');
    el.panel.innerHTML = `<div class="panel-head"><span class="eyebrow">Study</span><span class="stat-pill"><span class="stat">${X.ANGLES.indexOf(d) + 1} of 16</span></span></div>
      <div class="prompt-block"><div class="prompt" role="heading" aria-level="2" aria-label="${esc(X.angleText(d, 'rad') + ', ' + d + ' degrees')}">${X.angleHTML(d, 'rad')}<span class="prompt-alt">${d}°</span></div>
      <p class="prompt-sub">${where}</p></div>
      <div class="list-group info-list">${rows}</div>
      <div class="field"><span class="field-label" id="lbl-study">Show on the circle</span><div class="chips" role="group" aria-labelledby="lbl-study">${chips}</div></div>
      <p class="hint">Tap any point on the circle, or use the arrow keys.</p>`;
  }
  function render(fresh) {
    if (mode === 'study') renderStudy();
    else if (mode === 'fill') renderFill();
    else renderQuiz();
    if (fresh && !reduceMotion.matches) {
      el.panel.classList.remove('is-fresh');
      void el.panel.offsetWidth;
      el.panel.classList.add('is-fresh');
    }
    drawScene();
  }
  const canMoveFocus = () => finePointer.matches || usingKeys;
  function focusNext() {
    const b = $('[data-action="next"]', el.panel);
    if (b && canMoveFocus()) b.focus({ preventScroll: true });
    const a = $('.actions', el.panel);
    if (a && stacked.matches) a.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }
  function focusFirst() {
    if (!canMoveFocus()) return;
    const t = $('#typed-input', el.panel) || $('.tile', el.panel);
    if (t) t.focus({ preventScroll: true });
    else if (mode === 'tap') el.knob.focus({ preventScroll: true });
  }
  function revealPrompt() {
    const p = $('.prompt-block', el.panel);
    if (p && stacked.matches) {
      const r = p.getBoundingClientRect();
      if (r.top < 60 || r.bottom > innerHeight - 100) p.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
  }

  function finish(q, ok, extra = {}) {
    if (!q || q.done) return;
    clearTimeout(advanceTimer);
    Object.assign(q, { done: true, ok, praise: X.rand(PRAISE) }, extra);
    q.explainHTML = q.explain(q);
    if (q.fill) return fillAnswered(q);
    const s = stats[mode];
    s.total++;
    if (ok) {
      s.correct++;
      s.streak++;
    } else s.streak = 0;
    if (s.streak > (best.streak[mode] || 0)) {
      best.streak[mode] = s.streak;
      save();
    }
    render();
    focusNext();
    if (ok && settings.autoNext) advanceTimer = setTimeout(nextQuestion, q.kind === 'tap' ? 1500 : 1200);
  }
  function nextQuestion() {
    clearTimeout(advanceTimer);
    if (mode === 'fill') {
      if (fill.status === 'running' && !fill.tasks.some((t) => t.result == null)) return fillComplete();
      return fillNext();
    }
    if (!QUIZ.includes(mode)) return;
    qs[mode] = makeQuestion(mode);
    stats[mode].n++;
    if (mode === 'tap') resetKnob();
    render(true);
    focusFirst();
    revealPrompt();
  }
  function pickChoice(i) {
    const q = current();
    if (!q || q.done || !q.choices || settings.input !== 'choices' || i >= q.choices.length) return;
    if (!q.multi) return finish(q, q.choices[i].ok, { picked: i });
    if (q.picked.has(i)) q.picked.delete(i);
    else q.picked.add(i);
    const tile = $(`[data-choice="${i}"]`, el.panel);
    tile.classList.toggle('is-picked', q.picked.has(i));
    tile.setAttribute('aria-pressed', String(q.picked.has(i)));
    const c = $('[data-action="check"]', el.panel);
    if (c) c.disabled = !q.picked.size;
  }
  function check() {
    const q = current();
    if (!q || q.done) return;
    if (q.kind === 'tap') {
      if (knob.deg != null) commitTap(knob.deg);
      return;
    }
    if (settings.input === 'typed') return submitTyped(q);
    if (q.multi && q.picked.size) finish(q, q.choices.every((c, i) => c.ok === q.picked.has(i)));
  }
  function submitTyped(q) {
    const r = q.typed.check(q.typedText);
    if (r.status === 'invalid') {
      q.typedMsg = r.msg;
      const m = $('#typed-msg', el.panel);
      if (m) m.textContent = r.msg;
      const f = $('.typed-field', el.panel);
      if (f) {
        f.classList.remove('is-nudge');
        void f.offsetWidth;
        f.classList.add('is-nudge');
      }
      return;
    }
    q.typedMsg = r.msg || '';
    finish(q, r.status === 'right');
  }
  function reveal() {
    const q = current();
    if (q && !q.done) finish(q, false, { revealed: true });
  }
  function onTyped(input) {
    const q = current();
    if (!q || q.done) return;
    q.typedText = input.value;
    q.typedMsg = '';
    const m = $('#typed-msg', el.panel);
    if (m) m.textContent = '';
    const prev = q.typedText ? X.previewHTML(q.typedText) : null;
    $('#typed-preview', el.panel).innerHTML = prev ? `<span class="eq">=</span><span class="math">${prev}</span>` : '';
  }
  function pressKey(k) {
    const input = $('#typed-input', el.panel);
    if (!input || input.readOnly) return;
    const focused = document.activeElement === input;
    let s = focused ? input.selectionStart : input.value.length;
    let e = focused ? input.selectionEnd : input.value.length;
    if (k === 'del') {
      if (s === e && s > 0) s--;
      input.value = input.value.slice(0, s) + input.value.slice(e);
      e = s;
    } else {
      const text = k === ',' ? ', ' : k;
      input.value = input.value.slice(0, s) + text + input.value.slice(e);
      s = e = s + text.length;
    }
    if (focused || finePointer.matches) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(s, s);
    }
    onTyped(input);
  }

  function placeKnob(deg, instant = false) {
    const [x, y] = deg == null ? [0, 0] : xy(deg);
    el.knob.classList.toggle('no-anim', instant);
    el.knob.style.left = pct(x);
    el.knob.style.top = pct(y);
    const i = deg == null ? -1 : X.ANGLES.indexOf(deg);
    el.knob.setAttribute('aria-valuenow', String(Math.max(0, i)));
    el.knob.setAttribute('aria-valuetext', i < 0 ? 'At the center' : `Spot ${i + 1} of 16, counterclockwise from the positive x-axis`);
  }
  function resetKnob() {
    knob.deg = null;
    placeKnob(null, true);
  }
  function localPoint(e) {
    const r = el.circle.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 * H - H;
    const y = H - ((e.clientY - r.top) / r.height) * 2 * H;
    return { deg: X.norm((Math.atan2(y, x) * 180) / Math.PI), dist: Math.hypot(x, y) };
  }
  function commitTap(deg) {
    const q = qs.tap;
    if (!q || q.done) return;
    knob.deg = deg;
    placeKnob(deg);
    finish(q, deg === q.target, { picked: deg });
  }
  el.circle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const p = localPoint(e);
    if (mode === 'tap') {
      const q = qs.tap;
      if (!q || q.done || p.dist < 0.12) return;
      e.preventDefault();
      knob.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      try { el.circle.setPointerCapture(e.pointerId); } catch (err) { /* pointer already released */ }
      placeKnob(p.deg);
      return;
    }
    if (p.dist < 0.3 || p.dist > H) return;
    if (mode === 'study') {
      studyDeg = nearest(p.deg);
      render();
    } else if (mode === 'fill') fillJump(nearest(p.deg));
  });
  el.circle.addEventListener('pointermove', (e) => {
    const d = knob.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    el.knob.classList.add('is-dragging');
    placeKnob(localPoint(e).deg, true);
  });
  function endDrag(e) {
    const d = knob.drag;
    if (!d || e.pointerId !== d.id) return;
    knob.drag = null;
    el.knob.classList.remove('is-dragging');
    if (e.type === 'pointercancel') return resetKnob();
    commitTap(nearest(localPoint(e).deg));
  }
  el.circle.addEventListener('pointerup', endDrag);
  el.circle.addEventListener('pointercancel', endDrag);
  el.knob.addEventListener('keydown', (e) => {
    const q = qs.tap;
    if (mode !== 'tap' || !q || q.done) return;
    const i = knob.deg == null ? -1 : X.ANGLES.indexOf(knob.deg);
    let j = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') j = (i + 1) % 16;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') j = (i - 1 + 16) % 16;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (knob.deg != null) commitTap(knob.deg);
      return;
    } else return;
    e.preventDefault();
    knob.deg = X.ANGLES[j];
    placeKnob(knob.deg);
  });

  function movePill(animate) {
    const tab = $(`.tab[data-mode="${mode}"]`);
    if (!tab || !tab.offsetWidth) return;
    const x = tab.offsetLeft;
    const w = tab.offsetWidth;
    const prev = el.pill._pos;
    el.pill.style.width = w + 'px';
    el.pill.style.transform = `translateX(${x}px)`;
    if (animate && prev && prev.x !== x && !reduceMotion.matches && el.pill.animate) {
      const left = Math.min(prev.x, x);
      const right = Math.max(prev.x + prev.w, x + w);
      el.pill.animate([
        { transform: `translateX(${prev.x}px)`, width: prev.w + 'px' },
        { transform: `translateX(${left}px) scaleY(0.9)`, width: right - left + 'px', offset: 0.45 },
        { transform: `translateX(${x}px)`, width: w + 'px' },
      ], { duration: 460, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
    }
    el.pill._pos = { x, w };
  }
  function syncInputToggle() {
    const off = mode === 'tap' || mode === 'study';
    document.body.dataset.input = settings.input;
    el.inputToggle.classList.toggle('is-disabled', off);
    $$('button', el.inputToggle).forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.val === settings.input));
      b.disabled = off;
    });
  }
  function setMode(m, initial = false) {
    clearTimeout(advanceTimer);
    mode = m;
    save();
    $$('.tab').forEach((t) => {
      const on = t.dataset.mode === m;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    movePill(!initial);
    el.sub.textContent = SUBTITLES[m];
    document.body.dataset.mode = m;
    el.knob.hidden = m !== 'tap';
    el.circle.classList.toggle('is-tap', m === 'tap');
    el.circle.classList.toggle('is-pickable', m === 'study' || m === 'fill');
    syncInputToggle();
    if (QUIZ.includes(m) && !qs[m]) {
      qs[m] = makeQuestion(m);
      stats[m].n++;
    }
    if (m === 'tap') {
      const q = qs.tap;
      if (q.done && q.picked != null) {
        knob.deg = q.picked;
        placeKnob(q.picked, true);
      } else resetKnob();
      requestAnimationFrame(() => window.LiquidGlassRefraction && window.LiquidGlassRefraction.refresh());
    }
    render(!initial);
  }
  el.tabbar.addEventListener('click', (e) => {
    const t = e.target.closest('.tab');
    if (t && t.dataset.mode !== mode) setMode(t.dataset.mode);
  });
  el.tabbar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const tabs = $$('.tab');
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[j].focus();
    setMode(tabs[j].dataset.mode);
  });

  el.panel.addEventListener('click', (e) => {
    const t = e.target.closest('[data-choice],[data-action],[data-key],[data-study]');
    if (!t) return;
    if (t.dataset.choice != null) return pickChoice(Number(t.dataset.choice));
    if (t.dataset.key != null) return pressKey(t.dataset.key);
    if (t.dataset.study) return toggleList('studyLabels', t.dataset.study, true);
    switch (t.dataset.action) {
      case 'next': return nextQuestion();
      case 'check': return check();
      case 'reveal': return reveal();
      case 'fill-start': return fillStart();
      case 'fill-quit': return fillQuit();
      case 'goto-study': return setMode('study');
      case 'open-settings': return el.settings.showPopover && el.settings.showPopover();
    }
  });
  el.panel.addEventListener('input', (e) => { if (e.target.id === 'typed-input') onTyped(e.target); });
  el.panel.addEventListener('mousedown', (e) => { if (e.target.closest('[data-key]')) e.preventDefault(); });

  function cycleStudy(step) {
    const i = X.ANGLES.indexOf(studyDeg);
    studyDeg = X.ANGLES[(i + step + 16) % 16];
    render();
  }
  function popoverOpen() {
    try { return el.settings.matches(':popover-open'); } catch (e) { return false; }
  }
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || popoverOpen()) return;
    const t = e.target;
    const inText = t.matches && t.matches('input[type="text"]');
    const onControl = t.closest && t.closest('button, a, [role="slider"], [role="tab"], input[type="checkbox"]');
    const q = current();
    if (e.key === 'Enter' && !onControl) {
      if (q) {
        e.preventDefault();
        if (q.done) nextQuestion();
        else check();
      } else if (mode === 'fill') {
        e.preventDefault();
        fillStart();
      }
      return;
    }
    if (inText) return;
    if (/^[1-6]$/.test(e.key) && q && !q.done && q.choices && settings.input === 'choices') {
      e.preventDefault();
      pickChoice(Number(e.key) - 1);
      return;
    }
    if (mode === 'study' && e.key.startsWith('Arrow') && !(onControl && t.closest('[role="tab"]'))) {
      e.preventDefault();
      cycleStudy(e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1);
    }
  });

  function syncSettingsUI() {
    $$('[data-seg]', el.settings).forEach((g) => $$('button', g).forEach((b) =>
      b.setAttribute('aria-checked', String(b.dataset.val === settings[g.dataset.seg]))));
    $$('[data-chips]', el.settings).forEach((g) => $$('button', g).forEach((b) =>
      b.setAttribute('aria-pressed', String(settings[g.dataset.chips].includes(b.dataset.val)))));
    $$('[data-switch]', el.settings).forEach((i) => { i.checked = !!settings[i.dataset.switch]; });
    syncInputToggle();
  }
  function applyTheme() {
    if (settings.theme === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', settings.theme);
  }
  function applySetting(key) {
    save();
    syncSettingsUI();
    if (key === 'theme') return applyTheme();
    if (['units', 'fns', 'families', 'coterminal'].includes(key)) {
      QUIZ.forEach((m) => { if (m !== mode) delete qs[m]; });
      if (QUIZ.includes(mode)) {
        qs[mode] = makeQuestion(mode);
        stats[mode].n++;
        if (mode === 'tap') resetKnob();
        render(true);
      }
      return;
    }
    if (key === 'input' || key === 'studyLabels' || ((key === 'fillFields' || key === 'fillShuffle') && mode === 'fill')) return render();
    if (key === 'hints') drawScene();
  }
  function toggleList(key, val, allowEmpty) {
    const arr = settings[key];
    if (arr.includes(val)) {
      if (arr.length === 1 && !allowEmpty) {
        const b = $(`[data-chips="${key}"] [data-val="${val}"]`, el.settings);
        if (b) {
          b.classList.remove('is-nudge');
          void b.offsetWidth;
          b.classList.add('is-nudge');
        }
        return;
      }
      settings[key] = arr.filter((v) => v !== val);
    } else settings[key] = ALLOWED[key].filter((v) => v === val || arr.includes(v));
    applySetting(key);
  }
  el.settings.addEventListener('click', (e) => {
    const seg = e.target.closest('[data-seg] button');
    const chip = e.target.closest('[data-chips] button');
    if (seg) {
      settings[seg.parentElement.dataset.seg] = seg.dataset.val;
      applySetting(seg.parentElement.dataset.seg);
    } else if (chip) toggleList(chip.parentElement.dataset.chips, chip.dataset.val, false);
  });
  el.settings.addEventListener('change', (e) => {
    const k = e.target.dataset.switch;
    if (k) {
      settings[k] = e.target.checked;
      applySetting(k);
    }
  });
  el.inputToggle.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || settings.input === b.dataset.val) return;
    settings.input = b.dataset.val;
    applySetting('input');
    if (finePointer.matches) focusFirst();
  });
  function positionSettings() {
    const r = el.settingsBtn.getBoundingClientRect();
    const s = el.settings.style;
    s.top = Math.round($('.toolbar').getBoundingClientRect().bottom + 8) + 'px';
    if (innerWidth < 560) {
      s.left = '8px';
      s.right = '8px';
      s.width = 'auto';
    } else {
      s.left = 'auto';
      s.right = Math.max(8, Math.round(innerWidth - r.right - 4)) + 'px';
      s.width = '372px';
    }
  }
  el.settings.addEventListener('beforetoggle', (e) => { if (e.newState === 'open') positionSettings(); });
  el.settings.addEventListener('toggle', (e) => { if (e.newState === 'open') positionSettings(); });
  $('#reset-scores').addEventListener('click', () => {
    if (!confirm('Reset your best streaks and best fill times?')) return;
    best.streak = {};
    best.fill = {};
    MODES.forEach((m) => Object.assign(stats[m], { correct: 0, total: 0, streak: 0 }));
    save();
    render();
  });

  addEventListener('keydown', (e) => { if (/^(Tab|Enter|Arrow|[1-6]$| $)/.test(e.key)) usingKeys = true; }, true);
  addEventListener('pointerdown', () => { usingKeys = false; }, true);
  let resizeRaf = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      movePill(false);
      if (popoverOpen()) positionSettings();
    });
  });
  buildBase();
  applyTheme();
  syncSettingsUI();
  setMode(mode, true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => movePill(false));
  window.UnitCircleApp = { settings, stats, get mode() { return mode; }, current, setMode };
})();
