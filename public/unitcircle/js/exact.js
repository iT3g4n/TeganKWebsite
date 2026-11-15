(function () {
  'use strict';

  const S2 = Math.SQRT2;
  const S3 = Math.sqrt(3);
  const MINUS = '−';
  const ANGLES = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];
  const FNS = ['sin', 'cos', 'tan', 'csc', 'sec', 'cot'];
  const MAGS = [
    { v: 0, n: '0' },
    { v: 1 / 2, n: '1', d: '2' },
    { v: S2 / 2, n: '√2', d: '2' },
    { v: S3 / 2, n: '√3', d: '2' },
    { v: 1, n: '1' },
    { v: S3 / 3, n: '√3', d: '3' },
    { v: S3, n: '√3' },
    { v: S2, n: '√2' },
    { v: 2, n: '2' },
    { v: (2 * S3) / 3, n: '2√3', d: '3' },
  ];
  MAGS.forEach((m, i) => { m.i = i; });

  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  function shuffle(a) {
    const out = a.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  const norm = (d) => ((d % 360) + 360) % 360;
  function refAngle(d) {
    const n = norm(d);
    if (n <= 90) return n;
    if (n <= 180) return 180 - n;
    if (n <= 270) return n - 180;
    return 360 - n;
  }
  const quadrant = (d) => (norm(d) % 90 === 0 ? 0 : Math.floor(norm(d) / 90) + 1);
  function family(d) {
    const r = refAngle(d);
    if (r % 90 === 0) return 'axes';
    return r === 30 ? 'sixth' : r === 45 ? 'fourth' : 'third';
  }
  function sameAngle(a, b) {
    const diff = Math.abs(norm(a) - norm(b));
    return Math.min(diff, 360 - diff) < 1e-6;
  }

  function exact(x) {
    if (!isFinite(x) || Math.abs(x) > 1e6) return { undef: true, key: 'U', v: NaN };
    const a = Math.abs(x);
    const m = MAGS.find((mag) => Math.abs(mag.v - a) < 1e-7);
    if (!m) throw new Error('No exact form for ' + x);
    const sign = m.i === 0 ? 0 : Math.sign(x);
    return { undef: false, sign, m, v: sign * m.v, key: (sign < 0 ? '-' : '') + m.i };
  }
  const neg = (e) => (e.undef || e.sign === 0 ? e : exact(-e.v));

  function raw(fn, d) {
    const t = (d * Math.PI) / 180;
    const z = (v) => (Math.abs(v) < 1e-12 ? 0 : v);
    const s = z(Math.sin(t));
    const c = z(Math.cos(t));
    switch (fn) {
      case 'sin': return s;
      case 'cos': return c;
      case 'tan': return s / c;
      case 'csc': return 1 / s;
      case 'sec': return 1 / c;
      case 'cot': return c / s;
    }
    throw new Error('Unknown function ' + fn);
  }
  const trig = (fn, d) => exact(raw(fn, d));
  const makePoint = (x, y) => ({ x, y, key: x.key + ',' + y.key });
  const point = (d) => makePoint(trig('cos', d), trig('sin', d));
  const solve = (fn, e) => ANGLES.filter((d) => trig(fn, d).key === e.key);

  const frac = (n, d) => (d
    ? `<span class="frac"><span>${n}</span><span>${d}</span></span>`
    : `<span class="num">${n}</span>`);
  const valueHTML = (e) => (e.undef
    ? '<span class="undef">undefined</span>'
    : e.sign < 0 ? `<span class="v">${MINUS}${frac(e.m.n, e.m.d)}</span>` : frac(e.m.n, e.m.d));
  const valueText = (e) => (e.undef
    ? 'undefined'
    : (e.sign < 0 ? MINUS : '') + e.m.n + (e.m.d ? '/' + e.m.d : ''));
  const pointHTML = (p) => `<span class="pt">(${valueHTML(p.x)},<span class="pt-gap"></span>${valueHTML(p.y)})</span>`;
  const pointText = (p) => `(${valueText(p.x)}, ${valueText(p.y)})`;

  function gcd(a, b) {
    while (b) [a, b] = [b, a % b];
    return a;
  }
  function radParts(d) {
    const a = Math.abs(d);
    if (a === 0) return { n: '0', d: '' };
    const g = gcd(a, 180);
    const num = a / g;
    const den = 180 / g;
    return { n: (num === 1 ? '' : num) + 'π', d: den === 1 ? '' : String(den) };
  }
  function angleHTML(d, unit) {
    const s = d < 0 ? MINUS : '';
    if (unit === 'deg') return `${s}<span class="num">${Math.abs(d)}°</span>`;
    const p = radParts(d);
    return s ? `<span class="v">${s}${frac(p.n, p.d)}</span>` : frac(p.n, p.d);
  }
  function angleText(d, unit) {
    const s = d < 0 ? MINUS : '';
    if (unit === 'deg') return `${s}${Math.abs(d)}°`;
    const p = radParts(d);
    return s + p.n + (p.d ? '/' + p.d : '');
  }
  const fname = (fn) => `<span class="fname">${fn}</span>`;
  function fnHTML(fn, d, unit) {
    const a = angleHTML(d, unit);
    return d < 0
      ? `${fname(fn)}<span class="paren">(</span>${a}<span class="paren">)</span>`
      : `${fname(fn)}<span class="fn-gap"></span>${a}`;
  }

  function pickDistinct(correct, smart, pool, n) {
    const out = [correct];
    const keys = new Set([correct.key]);
    const add = (c) => {
      if (out.length < n && c && !keys.has(c.key)) {
        keys.add(c.key);
        out.push(c);
      }
    };
    shuffle(smart).forEach((c) => { if (out.length < n - 1) add(c); });
    shuffle(pool).forEach(add);
    return shuffle(out);
  }

  const SWAP = { sin: 'cos', cos: 'sin', tan: 'cot', cot: 'tan', sec: 'csc', csc: 'sec' };
  function valuePool(fn) {
    const seen = new Map();
    ANGLES.forEach((d) => { const e = trig(fn, d); seen.set(e.key, e); });
    return [...seen.values()];
  }
  function valueChoices(fn, d, n = 4) {
    const correct = trig(fn, d);
    const swap = trig(SWAP[fn], d);
    return pickDistinct(correct, [neg(correct), swap, neg(swap)], valuePool(fn), n);
  }
  function pointChoices(d, n = 4) {
    const p = point(d);
    const smart = [
      makePoint(p.y, p.x),
      makePoint(neg(p.x), p.y),
      makePoint(p.x, neg(p.y)),
      makePoint(neg(p.x), neg(p.y)),
      makePoint(neg(p.y), neg(p.x)),
    ];
    return pickDistinct(p, smart, ANGLES.map(point), n);
  }
  function relatedAngles(d) {
    const n = norm(d);
    const q = quadrant(n);
    const r = refAngle(n);
    const out = [180 - n, 180 + n, 360 - n, n + 90, n - 90].map(norm);
    if (q) {
      const other = r === 30 ? 60 : r === 60 ? 30 : rand([30, 60]);
      out.push([other, 180 - other, 180 + other, 360 - other][q - 1]);
    }
    return out;
  }
  const angleItem = (d) => ({ d: norm(d), key: String(norm(d)) });
  function angleChoices(d, n = 4) {
    return pickDistinct(angleItem(d), relatedAngles(d).map(angleItem), ANGLES.map(angleItem), n)
      .map((a) => a.d);
  }
  function multiAngleChoices(sols, n = 6) {
    const keys = new Set(sols.map(String));
    const smart = shuffle(sols.flatMap(relatedAngles)).filter((d) => !keys.has(String(d)));
    const out = sols.slice();
    const add = (d) => {
      if (out.length < n && !keys.has(String(d))) {
        keys.add(String(d));
        out.push(d);
      }
    };
    smart.forEach((d) => { if (out.length < n - 1) add(d); });
    shuffle(ANGLES).forEach(add);
    return shuffle(out);
  }

  const UNDEF_RE = /^(undef(ined)?|und|dne|none|∞|inf(inity)?|n\/a)$/;
  function normalize(s) {
    return s.toLowerCase()
      .replace(/[−–—]/g, '-')
      .replace(/square ?root|sqrt|rt/g, '√')
      .replace(/pi/g, 'π')
      .replace(/[×·]/g, '*')
      .replace(/÷/g, '/')
      .replace(/degrees?|deg|º/g, '°')
      .replace(/;/g, ',')
      .replace(/\s+/g, '');
  }
  function splitTop(s) {
    const parts = [];
    let depth = 0;
    let cur = '';
    for (const ch of s) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        parts.push(cur);
        cur = '';
      } else cur += ch;
    }
    parts.push(cur);
    return parts;
  }
  function stripOuter(s) {
    if (s[0] !== '(' || s[s.length - 1] !== ')') return s;
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') {
        depth--;
        if (depth === 0 && i < s.length - 1) return s;
      }
    }
    return s.slice(1, -1);
  }
  function tokenize(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/[0-9.]/.test(c)) {
        let j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        const t = s.slice(i, j);
        if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) throw new Error(`“${t}” isn’t a number`);
        out.push({ t: 'num', v: parseFloat(t), s: t });
        i = j;
      } else if ('√π+-*/()°'.includes(c)) {
        out.push({ t: c });
        i++;
      } else {
        throw new Error(`Can’t read “${c}”`);
      }
    }
    return out;
  }
  function parseTokens(tokens) {
    let p = 0;
    const peek = () => tokens[p] && tokens[p].t;
    const startsPrimary = (t) => t === 'num' || t === 'π' || t === '√' || t === '(';
    function expr() {
      let a = term();
      while (peek() === '+' || peek() === '-') {
        const op = tokens[p++].t;
        a = { k: op === '+' ? 'add' : 'sub', a, b: term() };
      }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        const t = peek();
        if (t === '*' || t === '/') {
          p++;
          a = { k: t === '*' ? 'mul' : 'div', a, b: unary() };
        } else if (startsPrimary(t)) {
          a = { k: 'mul', a, b: postfix(), implicit: true };
        } else return a;
      }
    }
    function unary() {
      if (peek() === '-') { p++; return { k: 'neg', a: unary() }; }
      if (peek() === '+') { p++; return unary(); }
      return postfix();
    }
    function postfix() {
      let a = primary();
      while (peek() === '°') { p++; a = { k: 'deg', a }; }
      return a;
    }
    function primary() {
      const t = peek();
      if (t === 'num') { const tok = tokens[p++]; return { k: 'num', v: tok.v, s: tok.s }; }
      if (t === 'π') { p++; return { k: 'pi' }; }
      if (t === '√') { p++; return { k: 'sqrt', a: primary() }; }
      if (t === '(') {
        p++;
        const a = expr();
        if (peek() !== ')') throw new Error('Missing “)”');
        p++;
        return { k: 'paren', a };
      }
      throw new Error(t ? `Unexpected “${t}”` : 'Unfinished expression');
    }
    const ast = expr();
    if (p < tokens.length) throw new Error(`Unexpected “${tokens[p].t === 'num' ? tokens[p].s : tokens[p].t}”`);
    return ast;
  }
  function evaluate(n, f) {
    switch (n.k) {
      case 'num': if (!Number.isInteger(n.v)) f.decimal = true; return n.v;
      case 'pi': f.hasPi = true; return Math.PI;
      case 'sqrt': {
        const v = evaluate(n.a, f);
        if (v < 0) throw new Error('Can’t take √ of a negative');
        return Math.sqrt(v);
      }
      case 'neg': return -evaluate(n.a, f);
      case 'paren': return evaluate(n.a, f);
      case 'mul': return evaluate(n.a, f) * evaluate(n.b, f);
      case 'div': {
        const a = evaluate(n.a, f);
        const b = evaluate(n.b, f);
        if (b === 0) throw new Error('Dividing by 0. Type “undefined” instead');
        return a / b;
      }
      case 'add': return evaluate(n.a, f) + evaluate(n.b, f);
      case 'sub': return evaluate(n.a, f) - evaluate(n.b, f);
      case 'deg': f.hasDeg = true; return (evaluate(n.a, f) * Math.PI) / 180;
    }
    throw new Error('Bad expression');
  }
  const unparen = (n) => (n.k === 'paren' ? n.a : n);
  function astHTML(n) {
    switch (n.k) {
      case 'num': return n.s;
      case 'pi': return 'π';
      case 'sqrt': return '√' + astHTML(n.a.k === 'paren' && n.a.a.k === 'num' ? n.a.a : n.a);
      case 'neg': return MINUS + astHTML(n.a);
      case 'paren': return '(' + astHTML(n.a) + ')';
      case 'mul': return astHTML(n.a) + (n.implicit ? '' : '·') + astHTML(n.b);
      case 'div': {
        const top = unparen(n.a);
        if (top.k === 'neg') return MINUS + frac(astHTML(unparen(top.a)), astHTML(unparen(n.b)));
        return frac(astHTML(top), astHTML(unparen(n.b)));
      }
      case 'add': return astHTML(n.a) + ' + ' + astHTML(n.b);
      case 'sub': return astHTML(n.a) + ` ${MINUS} ` + astHTML(n.b);
      case 'deg': return astHTML(n.a) + '°';
    }
    return '';
  }
  function parseAnswer(src) {
    const s = normalize(src || '');
    if (!s) return { error: 'Type an answer first', empty: true };
    const pieces = splitTop(stripOuter(s));
    const parts = [];
    for (const piece of pieces) {
      if (!piece) return { error: 'There’s an empty spot between commas' };
      if (UNDEF_RE.test(piece)) {
        parts.push({ undef: true, html: '<span class="undef">undefined</span>' });
        continue;
      }
      try {
        const ast = parseTokens(tokenize(piece));
        const f = { hasPi: false, hasDeg: false, decimal: false };
        const value = evaluate(ast, f);
        parts.push({ undef: false, value, html: astHTML(ast), ...f });
      } catch (err) {
        return { error: err.message };
      }
    }
    return { parts };
  }
  function previewHTML(src) {
    const r = parseAnswer(src);
    if (r.error) return null;
    const inner = r.parts.map((p) => p.html).join(',<span class="pt-gap"></span>');
    return r.parts.length === 2 && /^\s*\(/.test(src) ? `(${inner})` : inner;
  }
  const matchValue = (part, e) => (e.undef ? !!part.undef : !part.undef && Math.abs(part.value - e.v) < 1e-9);
  function partToDeg(part, unit) {
    if (part.undef) return null;
    if (part.hasPi || part.hasDeg || unit !== 'deg') return (part.value * 180) / Math.PI;
    return part.value;
  }

  window.UCExact = {
    ANGLES, FNS, MINUS, rand, shuffle,
    norm, refAngle, quadrant, family, sameAngle,
    exact, neg, trig, point, solve,
    frac, valueHTML, valueText, pointHTML, pointText, angleHTML, angleText, fname, fnHTML,
    valueChoices, pointChoices, angleChoices, multiAngleChoices,
    parseAnswer, previewHTML, matchValue, partToDeg,
  };
})();
