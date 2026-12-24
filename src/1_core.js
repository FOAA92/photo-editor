/* 1. CORE: the open picture, undo, and how every mark is drawn.
   D.base is a canvas that is never painted on: every change to the picture makes a new one, so undo is always exact. */
const $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => [...(r || document).querySelectorAll(q)];
const copy = (o) => JSON.parse(JSON.stringify(o)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const store = { get(k, d) { try { const v = localStorage.getItem('photo-editor.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('photo-editor.' + k, JSON.stringify(v)); } catch (e) { /* kept for this visit only */ } } };
const COLORS = [['Purple', '#8f00ff'], ['Red', '#ff2e55'], ['Orange', '#ff6b00'], ['Yellow', '#ffc224'], ['Green', '#00c936'], ['Blue', '#4d8dff'], ['White', '#ffffff'], ['Black', '#111111']];
const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; };
const ink = (h) => (lum(h) > 0.62 ? '#111111' : '#ffffff'), halo = (h) => (lum(h) < 0.12 ? 'rgba(255,255,255,.88)' : 'rgba(10,4,18,.62)');

let D = null, sel = -1, tool = 'arrow', hist = [], fut = [], assets = {};
const unit = () => clamp(Math.max(D.base.width, D.base.height) / 1600, 0.45, 5);
const NOADJ = { b: 0, c: 0, s: 0, t: 0 }, NOFRAME = { on: false, pad: 60, r: 18, sh: 45, bg: 'violet' };
const snap = () => ({ base: D.base, items: copy(D.items), adj: { ...D.adj }, fr: { ...D.fr } });
function push(before) { hist.push(before); fut = []; trim(); changed(); }
function trim() { while (hist.length > 200) hist.shift(); while (new Set(hist.map((h) => h.base)).size > 14) hist.shift(); }
function restore(s) { D.base = s.base; D.items = copy(s.items); D.adj = { ...s.adj }; D.fr = { ...s.fr }; sel = -1; }
/* do one change that can be undone */
function edit(fn) { const b = snap(); if (fn() === false) return; push(b); draw(); }

/* ---- lines ---- */
function route(p, k) {
  p = p.map((q) => [...q]); if (p.length < 2 || k === 'straight') return p;
  if (k === 'corner') {
    const o = [p[0]];
    for (let i = 1; i < p.length; i++) { const a = o[o.length - 1], b = p[i]; if (Math.abs(a[0] - b[0]) > 2 && Math.abs(a[1] - b[1]) > 2) o.push(Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [b[0], a[1]] : [a[0], b[1]]); o.push(b); }
    const r = [o[0]];
    for (let i = 1; i < o.length - 1; i++) { const a = o[i - 1], b = o[i], c = o[i + 1], R = Math.min(26 * unit(), dist(a, b) / 2, dist(b, c) / 2); if (R < 1) { r.push(b); continue; } const u = [b[0] + (a[0] - b[0]) / dist(a, b) * R, b[1] + (a[1] - b[1]) / dist(a, b) * R], v = [b[0] + (c[0] - b[0]) / dist(b, c) * R, b[1] + (c[1] - b[1]) / dist(b, c) * R]; for (let t = 0; t <= 1.001; t += 0.2) { const m = 1 - t; r.push([m * m * u[0] + 2 * m * t * b[0] + t * t * v[0], m * m * u[1] + 2 * m * t * b[1] + t * t * v[1]]); } }
    r.push(o[o.length - 1]); return r;
  }
  if (p.length === 2) return p;
  /* centripetal Catmull-Rom: goes through every point and never loops on itself */
  const o = [], n = p.length;
  for (let i = 0; i < n - 1; i++) {
    const p1 = p[i], p2 = p[i + 1], p0 = p[i - 1] || [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]], p3 = p[i + 2] || [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]], T = (a, b) => Math.max(Math.sqrt(dist(a, b)), 0.01), t1 = T(p0, p1), t2 = t1 + T(p1, p2), t3 = t2 + T(p2, p3);
    for (let j = 0; j < 24; j++) { const t = t1 + (t2 - t1) * j / 24, L = (a, b, x, y) => [a[0] * (y - t) / (y - x) + b[0] * (t - x) / (y - x), a[1] * (y - t) / (y - x) + b[1] * (t - x) / (y - x)], A = L(p0, p1, 0, t1), B = L(p1, p2, t1, t2), C = L(p2, p3, t2, t3); o.push(L(L(A, B, 0, t2), L(B, C, t1, t3), t1, t2)); }
  }
  o.push(p[n - 1]); return o;
}
function mids(it) { const o = [], l = it.kind === 'curve' && it.pts.length > 2 ? route(it.pts, 'curve') : null; for (let i = 1; i < it.pts.length; i++) o.push(l ? l[(i - 1) * 24 + 12] : [(it.pts[i][0] + it.pts[i - 1][0]) / 2, (it.pts[i][1] + it.pts[i - 1][1]) / 2]); return o; }
function cut(l, d) { l = l.map((q) => [...q]); const tip = l[l.length - 1]; while (l.length > 1) { const a = l[l.length - 2], b = l[l.length - 1], s = dist(a, b); if (s > d) { const k = d / s; l[l.length - 1] = [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k]; break; } d -= s; if (l.length === 2) break; l.pop(); } return [l, tip]; }
const trace = (x, l) => { x.beginPath(); l.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); };
function lineMark(x, l, it) {
  let tot = 0; for (let i = 1; i < l.length; i++) tot += dist(l[i], l[i - 1]); if (l.length < 2 || tot < 1) return;
  const h = Math.min(it.w * 3 + 8 * unit(), tot * (it.a && it.b ? 0.45 : 0.8)), heads = [];
  if (it.b) { const [m, t] = cut(l, h * 0.8); heads.push([t, m[m.length - 1]]); l = m; }
  if (it.a) { const [m, t] = cut([...l].reverse(), h * 0.8); heads.push([t, m[m.length - 1]]); l = m.reverse(); }
  const go = (e, c) => {
    x.strokeStyle = x.fillStyle = c; x.lineCap = x.lineJoin = 'round'; x.lineWidth = it.w + e; x.setLineDash(it.dash ? [it.w * 0.01 + 0.1, it.w * 2.1] : []); trace(x, l); x.stroke(); x.setLineDash([]);
    heads.forEach(([t, b]) => { const n = Math.atan2(t[1] - b[1], t[0] - b[0]), B = [t[0] - Math.cos(n) * h, t[1] - Math.sin(n) * h], W = h * 0.62; x.beginPath(); x.moveTo(t[0], t[1]); x.lineTo(B[0] - Math.sin(n) * W, B[1] + Math.cos(n) * W); x.lineTo(B[0] + Math.cos(n) * h * 0.2, B[1] + Math.sin(n) * h * 0.2); x.lineTo(B[0] + Math.sin(n) * W, B[1] - Math.cos(n) * W); x.closePath(); x.fill(); x.lineWidth = e || 1; x.stroke(); });
  };
  go(Math.max(2.5 * unit(), it.w * 0.35), halo(it.c)); go(0, it.c);
}
/* freehand: smooth the hand without moving where it went */
function smooth(p) { if (p.length < 4) return p; let q = p; for (let n = 0; n < 2; n++) q = q.map((c, i) => (i && i < q.length - 1 ? [(q[i - 1][0] + 2 * c[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * c[1] + q[i + 1][1]) / 4] : c)); return q; }

/* ---- text ---- */
const FONT = (s) => `600 ${s}px Outfit, "Segoe UI", system-ui, sans-serif`, probe = mk(1, 1).getContext('2d');
function textBox(t, size) { probe.font = FONT(size); const L = (t || ' ').split('\n'); return { L, w: Math.max(size * 0.6, ...L.map((l) => probe.measureText(l).width)), h: L.length * size * 1.22 }; }
function textLines(x, it, X, Y, c) { x.font = FONT(it.size); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = c; textBox(it.text, it.size).L.forEach((l, i) => x.fillText(l, X, Y + it.size * (0.93 + i * 1.22))); }
const pad = (it) => it.size * 0.55;
/* where a mark sits: [x, y, w, h] */
function box(it) {
  if (it.pts) { const l = it.t === 'arrow' ? route(it.pts, it.kind) : it.pts, X = l.map((p) => p[0]), Y = l.map((p) => p[1]), a = Math.min(...X), b = Math.min(...Y); return [a, b, Math.max(...X) - a, Math.max(...Y) - b]; }
  if (it.t === 'text') { const b = textBox(it.text, it.size), p = it.style === 'box' ? pad(it) * 0.7 : 0; return [it.x - p, it.y - p, b.w + 2 * p, b.h + 2 * p]; }
  if (it.t === 'callout') { const b = textBox(it.text, it.size), p = pad(it); return [it.x, it.y, b.w + 2 * p, b.h + 2 * p]; }
  if (it.t === 'step' || it.t === 'stamp') return [it.x - it.size / 2, it.y - it.size / 2, it.size, it.size];
  if (it.t === 'mag') return [it.x - it.r, it.y - it.r, 2 * it.r, 2 * it.r];
  return [it.x, it.y, it.w, it.h];
}
const STAMPS = { check: 'Check', cross: 'Cross', star: 'Star', heart: 'Heart', question: 'Question', alert: 'Alert', pointer: 'Pointer' };
function stampPath(k) { const p = new Path2D(); const P = (a) => { a.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); };
  if (k === 'check') P([[-0.42, 0.02], [-0.27, -0.13], [-0.1, 0.05], [0.28, -0.35], [0.43, -0.2], [-0.1, 0.36]]);
  if (k === 'cross') P([[-0.38, -0.22], [-0.22, -0.38], [0, -0.16], [0.22, -0.38], [0.38, -0.22], [0.16, 0], [0.38, 0.22], [0.22, 0.38], [0, 0.16], [-0.22, 0.38], [-0.38, 0.22], [-0.16, 0]]);
  if (k === 'star') P([...Array(10)].map((_, i) => { const r = i % 2 ? 0.2 : 0.47, a = -Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(a), r * Math.sin(a) + 0.03]; }));
  if (k === 'heart') { p.moveTo(0, 0.42); p.bezierCurveTo(-0.75, -0.08, -0.4, -0.55, 0, -0.2); p.bezierCurveTo(0.4, -0.55, 0.75, -0.08, 0, 0.42); }
  if (k === 'pointer') P([[-0.28, -0.44], [-0.28, 0.3], [-0.1, 0.14], [0.03, 0.44], [0.17, 0.38], [0.04, 0.09], [0.28, 0.08]]);
  return p; }
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const letter = (n) => { let s = ''; while (n > 0) { n--; s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26); } return s; };
const stepText = (it) => { const n = (D.stepFrom || 1) + D.items.filter((i) => i.t === 'step').indexOf(it); return it.abc ? letter(Math.max(1, n)) : String(n); };

function drawItem(x, it, under) {
  x.save(); const u = unit();
  if (it.t === 'arrow') lineMark(x, route(it.pts, it.kind), it);
  else if (it.t === 'pen') { const l = smooth(it.pts); if (l.length < 3 && dist(l[0], l[l.length - 1]) < 1) { x.fillStyle = it.c; x.beginPath(); x.arc(l[0][0], l[0][1], it.w / 2, 0, 7); x.fill(); } else lineMark(x, l, { ...it, a: false }); }
  else if (it.t === 'hl') { x.globalCompositeOperation = 'multiply'; x.globalAlpha = 0.72; x.strokeStyle = it.c; x.lineWidth = it.w; x.lineCap = 'butt'; x.lineJoin = 'round'; trace(x, it.pts.length > 1 ? smooth(it.pts) : [it.pts[0], [it.pts[0][0] + 1, it.pts[0][1]]]); x.stroke(); }
  else if (it.t === 'rect' || it.t === 'ell') {
    const p = new Path2D(); if (it.t === 'ell') p.ellipse(it.x + it.w / 2, it.y + it.h / 2, it.w / 2, it.h / 2, 0, 0, 7); else p.roundRect(it.x, it.y, it.w, it.h, Math.min(10 * u, it.w / 4, it.h / 4));
    if (it.fill !== 'none') { x.globalAlpha = it.fill === 'soft' ? 0.25 : 1; x.fillStyle = it.c; x.fill(p); x.globalAlpha = 1; }
    x.lineJoin = 'round'; x.strokeStyle = halo(it.c); x.lineWidth = it.lw + Math.max(2 * u, it.lw * 0.35); x.stroke(p); x.strokeStyle = it.c; x.lineWidth = it.lw; x.stroke(p);
  } else if (it.t === 'text') {
    if (it.style === 'box') { const b = box(it); x.fillStyle = it.c; x.beginPath(); x.roundRect(b[0], b[1], b[2], b[3], it.size * 0.25); x.fill(); textLines(x, it, it.x, it.y, ink(it.c)); }
    else { if (it.style === 'outline') { x.font = FONT(it.size); x.lineJoin = 'round'; x.lineWidth = it.size * 0.2; x.strokeStyle = lum(it.c) > 0.5 ? 'rgba(10,4,18,.9)' : 'rgba(255,255,255,.95)'; textBox(it.text, it.size).L.forEach((l, i) => x.strokeText(l, it.x, it.y + it.size * (0.93 + i * 1.22))); } textLines(x, it, it.x, it.y, it.c); }
  } else if (it.t === 'callout') {
    const b = box(it), c = [b[0] + b[2] / 2, b[1] + b[3] / 2], shape = new Path2D(); shape.roundRect(b[0], b[1], b[2], b[3], it.size * 0.4);
    const tails = it.tails.map((t) => { const n = Math.atan2(t[1] - c[1], t[0] - c[0]), w = Math.min(b[2], b[3]) * 0.24, p = new Path2D(); p.moveTo(c[0] - Math.sin(n) * w, c[1] + Math.cos(n) * w); p.lineTo(t[0], t[1]); p.lineTo(c[0] + Math.sin(n) * w, c[1] - Math.cos(n) * w); p.closePath(); return p; });
    x.lineJoin = 'round'; x.strokeStyle = halo(it.c); x.lineWidth = 5 * u; [...tails, shape].forEach((p) => x.stroke(p)); x.fillStyle = it.c; [...tails, shape].forEach((p) => x.fill(p)); textLines(x, it, it.x + pad(it), it.y + pad(it), ink(it.c));
  } else if (it.t === 'step') {
    x.beginPath(); x.arc(it.x, it.y, it.size / 2, 0, 7); x.fillStyle = it.c; x.fill(); x.lineWidth = it.size * 0.07; x.strokeStyle = ink(it.c); x.stroke(); x.beginPath(); x.arc(it.x, it.y, it.size * 0.555, 0, 7); x.lineWidth = it.size * 0.05; x.strokeStyle = halo(it.c); x.stroke();
    const s = stepText(it), f = it.size * (s.length > 2 ? 0.4 : s.length > 1 ? 0.5 : 0.6); x.font = FONT(f); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = ink(it.c); x.fillText(s, it.x, it.y + f * 0.36);
  } else if (it.t === 'stamp') {
    x.translate(it.x, it.y); x.scale(it.size, it.size); x.lineJoin = 'round';
    if (it.k === 'question' || it.k === 'alert') { x.font = '700 1px Outfit, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const s = it.k === 'alert' ? '!' : '?'; x.lineWidth = 0.14; x.strokeStyle = halo(it.c); x.strokeText(s, 0, 0.36); x.fillStyle = it.c; x.fillText(s, 0, 0.36); }
    else { const p = stampPath(it.k); x.lineWidth = 0.1; x.strokeStyle = halo(it.c); x.stroke(p); x.fillStyle = it.c; x.fill(p); }
  } else if (it.t === 'mag') {
    const s = it.src, sr = it.r / it.zoom, n = Math.atan2(it.y - s[1], it.x - s[0]), d = dist([it.x, it.y], s);
    if (d > it.r + sr) { x.strokeStyle = halo(it.c); x.lineWidth = 7 * u; const l = [[s[0] + Math.cos(n) * sr, s[1] + Math.sin(n) * sr], [it.x - Math.cos(n) * it.r, it.y - Math.sin(n) * it.r]]; trace(x, l); x.stroke(); x.strokeStyle = it.c; x.lineWidth = 4 * u; trace(x, l); x.stroke(); }
    const ring = (X, Y, R, w) => { x.beginPath(); x.arc(X, Y, R, 0, 7); x.strokeStyle = halo(it.c); x.lineWidth = w + 3 * u; x.stroke(); x.strokeStyle = it.c; x.lineWidth = w; x.stroke(); };
    ring(s[0], s[1], sr, 3 * u); x.save(); x.beginPath(); x.arc(it.x, it.y, it.r, 0, 7); x.clip(); x.fillStyle = '#15101d'; x.fill(); x.imageSmoothingQuality = 'high'; x.drawImage(under, s[0] - sr, s[1] - sr, 2 * sr, 2 * sr, it.x - it.r, it.y - it.r, 2 * it.r, 2 * it.r); x.restore(); ring(it.x, it.y, it.r, 6 * u);
  } else if (it.t === 'image' && assets[it.src]) { x.globalAlpha = it.op / 100; x.imageSmoothingQuality = 'high'; x.drawImage(assets[it.src], it.x, it.y, it.w, it.h); }
  x.restore();
}
/* hiding: the solid box is truly solid. Scrambled squares are random colours around the average, so nothing can be read back from them. */
function drawHide(x, it, src) {
  if (it.mode === 'box') { x.fillStyle = it.c; x.fillRect(it.x, it.y, it.w, it.h); return; }
  const a = mk(1, 1), g = a.getContext('2d'); g.drawImage(src, clamp(it.x, 0, src.width - 1), clamp(it.y, 0, src.height - 1), Math.max(1, it.w), Math.max(1, it.h), 0, 0, 1, 1); const [r, G, b] = g.getImageData(0, 0, 1, 1).data, R = rng(it.seed), s = Math.max(6, 16 * unit());
  x.save(); x.beginPath(); x.rect(it.x, it.y, it.w, it.h); x.clip(); for (let j = 0; j < it.h; j += s) for (let i = 0; i < it.w; i += s) { const k = (R() - 0.5) * 110; x.fillStyle = `rgb(${clamp(r + k, 0, 255) | 0},${clamp(G + k, 0, 255) | 0},${clamp(b + k, 0, 255) | 0})`; x.fillRect(it.x + i, it.y + j, s + 1, s + 1); } x.restore();
}
/* light and colour, kept in a cache until something changes */
let toned = { base: null, key: '', c: null }, hidden = { key: '', c: null };
function tone() {
  const a = D.adj, key = [a.b, a.c, a.s, a.t].join(); if (key === '0,0,0,0') return D.base; if (toned.base === D.base && toned.key === key) return toned.c;
  const c = mk(D.base.width, D.base.height), x = c.getContext('2d'); if ('filter' in x && !window.NOFILTER) { x.filter = `brightness(${1 + a.b / 100}) contrast(${1 + a.c / 100}) saturate(${1 + a.s / 100})`; x.drawImage(D.base, 0, 0); x.filter = 'none'; }
  else { /* iPhone and iPad: the same sums, done by hand */ x.drawImage(D.base, 0, 0); const m = x.getImageData(0, 0, c.width, c.height), d = m.data, B = 1 + a.b / 100, C = 1 + a.c / 100, s = 1 + a.s / 100, L = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) L[i] = (Math.min(255, i * B) - 127.5) * C + 127.5; for (let i = 0; i < d.length; i += 4) { const r = L[d[i]], G = L[d[i + 1]], b = L[d[i + 2]], y = 0.213 * r + 0.715 * G + 0.072 * b; d[i] = y + (r - y) * s; d[i + 1] = y + (G - y) * s; d[i + 2] = y + (b - y) * s; } x.putImageData(m, 0, 0); }
  if (a.t) { x.globalCompositeOperation = 'soft-light'; x.globalAlpha = Math.abs(a.t) / 100; x.fillStyle = a.t > 0 ? '#ff9a2e' : '#2e8dff'; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(D.base, 0, 0); }
  toned = { base: D.base, key, c }; return c;
}
/* the picture with everything private already covered: the magnifier only ever sees this one */
function covered() {
  const p = tone(), h = D.items.filter((i) => i.t === 'hide'); if (!h.length) return p; const key = JSON.stringify(h); if (hidden.from === p && hidden.key === key) return hidden.c;
  const c = mk(p.width, p.height), x = c.getContext('2d'); x.drawImage(p, 0, 0); h.forEach((i) => drawHide(x, i, p)); hidden = { from: p, key, c }; return c;
}
const BGS = { violet: ['Violet', ['#2a0052', '#8f00ff', '#c76bff']], void: ['Black', ['#020103', '#0d0914']], ocean: ['Ocean', ['#03203a', '#0a6ea8', '#48d1cc']], ember: ['Ember', ['#3a0a12', '#c2392b', '#ffb347']], mint: ['Mint', ['#0a3d33', '#1fae88', '#c9f7e1']], paper: ['White', ['#ffffff', '#f1f1f4']], clear: ['None', null] };
/* the whole result, at any size. Used on screen and for saving, so what you see is what you save. */
function compose(x, live) {
  const W = D.base.width, H = D.base.height, f = D.fr, p = f.on ? f.pad * unit() : 0, u = covered();
  if (f.on) {
    const g = BGS[f.bg] ? BGS[f.bg][1] : [f.bg, f.bg]; if (g) { const n = x.createLinearGradient(-p, -p, W + p, H + p); g.forEach((c, i) => n.addColorStop(i / (g.length - 1), c)); x.fillStyle = n; x.fillRect(-p, -p, W + 2 * p, H + 2 * p); }
    const r = f.r * unit(); if (f.sh && g) { x.save(); x.shadowColor = `rgba(0,0,0,${f.sh / 100})`; x.shadowBlur = (p * 0.6 + 10) * (live || 1); x.shadowOffsetY = p * 0.18 * (live || 1); const c = mk(W, H), y = c.getContext('2d'); y.beginPath(); y.roundRect(0, 0, W, H, r); y.clip(); y.drawImage(u, 0, 0); x.drawImage(c, 0, 0); x.restore(); }
    x.save(); x.beginPath(); x.roundRect(0, 0, W, H, r); x.clip(); x.drawImage(u, 0, 0); x.restore();
  } else x.drawImage(u, 0, 0);
  const sp = D.items.filter((i) => i.t === 'spot');
  if (sp.length) { const d = mk(W, H), y = d.getContext('2d'); y.fillStyle = `rgba(3,1,8,${sp[sp.length - 1].dark / 100})`; y.fillRect(0, 0, W, H); y.globalCompositeOperation = 'destination-out'; y.fillStyle = '#000'; sp.forEach((s) => { y.beginPath(); s.round ? y.ellipse(s.x + s.w / 2, s.y + s.h / 2, s.w / 2, s.h / 2, 0, 0, 7) : y.roundRect(s.x, s.y, s.w, s.h, 12 * unit()); y.fill(); }); x.drawImage(d, 0, 0); }
  D.items.forEach((i) => { if (i.t !== 'hide' && i.t !== 'spot') drawItem(x, i, u); });
}
function render() { const p = D.fr.on ? Math.round(D.fr.pad * unit()) : 0, c = mk(D.base.width + 2 * p, D.base.height + 2 * p), x = c.getContext('2d'); x.translate(p, p); compose(x, 1); return c; }

/* ---- moving and turning marks with the picture ---- */
function mapItem(it, f, k) { /* f moves a point, k scales sizes */
  const M = (x, y) => f([x, y]); if (it.pts) it.pts = it.pts.map(f); if (it.tails) it.tails = it.tails.map(f); if (Array.isArray(it.src)) it.src = f(it.src);
  if (it.t === 'text' || it.t === 'callout') { const b = box(it), c = f([b[0] + b[2] / 2, b[1] + b[3] / 2]); it.x = c[0] - b[2] * k / 2 + (it.x - b[0]) * k; it.y = c[1] - b[3] * k / 2 + (it.y - b[1]) * k; it.size *= k; }
  else if (it.t === 'step' || it.t === 'stamp' || it.t === 'mag') { [it.x, it.y] = M(it.x, it.y); if (it.size) it.size *= k; if (it.r) it.r *= k; }
  else if ('h' in it) { const a = M(it.x, it.y), b = M(it.x + it.w, it.y + it.h); it.x = Math.min(a[0], b[0]); it.y = Math.min(a[1], b[1]); it.w = Math.abs(a[0] - b[0]); it.h = Math.abs(a[1] - b[1]); }
  if (it.pts) it.w *= k; if (it.lw) it.lw *= k; return it;
}
const mapAll = (f, k = 1) => D.items.forEach((i) => mapItem(i, f, k));
function redo2(w, h, paint, f, k) { edit(() => { const c = mk(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; paint(x); mapAll(f, k); D.base = c; }); fit(); }
function crop(r) { const x0 = clamp(Math.round(r.x), 0, D.base.width - 1), y0 = clamp(Math.round(r.y), 0, D.base.height - 1), w = clamp(Math.round(r.w), 1, D.base.width - x0), h = clamp(Math.round(r.h), 1, D.base.height - y0), b = D.base; redo2(w, h, (x) => x.drawImage(b, -x0, -y0), ([a, c]) => [a - x0, c - y0], 1); }
function turn() { const b = D.base, W = b.width, H = b.height; redo2(H, W, (x) => { x.translate(H, 0); x.rotate(Math.PI / 2); x.drawImage(b, 0, 0); }, ([a, c]) => [H - c, a], 1); }
function flip(v) { const b = D.base, W = b.width, H = b.height; redo2(W, H, (x) => { v ? (x.translate(0, H), x.scale(1, -1)) : (x.translate(W, 0), x.scale(-1, 1)); x.drawImage(b, 0, 0); }, ([a, c]) => (v ? [a, H - c] : [W - a, c]), 1); }
function resize(w) { const b = D.base, k = w / b.width, h = Math.max(1, Math.round(b.height * k)); redo2(w, h, (x) => { let s = b; while (s.width > w * 2) { const c = mk(s.width / 2, s.height / 2), y = c.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(s, 0, 0, c.width, c.height); s = c; } x.drawImage(s, 0, 0, w, h); }, ([a, c]) => [a * k, c * k], k); }
/* take a strip out of the middle and close the gap */
function strip(ax, a, z) { const b = D.base, W = b.width, H = b.height, L = ax ? H : W; a = clamp(Math.round(a), 0, L); z = clamp(Math.round(z), 0, L); const g = z - a; if (g < 2 || g > L - 4) return; const m = (v) => (v <= a ? v : v >= z ? v - g : a); redo2(ax ? W : W - g, ax ? H - g : H, (x) => { if (ax) { if (a) x.drawImage(b, 0, 0, W, a, 0, 0, W, a); if (H - z) x.drawImage(b, 0, z, W, H - z, 0, a, W, H - z); } else { if (a) x.drawImage(b, 0, 0, a, H, 0, 0, a, H); if (W - z) x.drawImage(b, z, 0, W - z, H, a, 0, W - z, H); } }, ([p, q]) => (ax ? [p, m(q)] : [m(p), q]), 1); }
/* put another picture beside this one */
function beside(c, where) { const b = D.base, W = b.width, H = b.height, side = where === 'left' || where === 'right', k = side ? H / c.height : W / c.width, w = Math.round(c.width * k), h = Math.round(c.height * k), dx = where === 'left' ? w : 0, dy = where === 'above' ? h : 0; redo2(side ? W + w : W, side ? H : H + h, (x) => { x.drawImage(b, dx, dy); x.drawImage(c, where === 'right' ? W : 0, where === 'below' ? H : 0, w, h); }, ([p, q]) => [p + dx, q + dy], 1); }
