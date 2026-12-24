/* 2. STAGE: what you see, zoom, handles, and every mouse, pen or finger action. */
const cv = $('#cv'), g = cv.getContext('2d'), stage = $('#stage');
let V = { s: 1, x: 0, y: 0, fit: true }, act = null, draft = null, mouse = null, cropR = null, stripR = null, mask = [], brush = 60, typing = null, raf = 0, lastTap = { t: 0, p: [0, 0] }, space = false, fingers = new Map(), pinch = null;
const S = (p) => [p[0] * V.s + V.x, p[1] * V.s + V.y], I = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - V.x) / V.s, (e.clientY - r.top - V.y) / V.s]; };
const cur = () => D && D.items[sel], fpad = () => (D.fr.on ? D.fr.pad * unit() : 0);
function fit() { V.fit = true; if (!D) return; const r = stage.getBoundingClientRect(), p = fpad(), w = D.base.width + 2 * p, h = D.base.height + 2 * p, m = r.width < 600 ? 10 : 22; V.s = Math.min((r.width - 2 * m) / w, (r.height - 2 * m) / h, 2); V.x = (r.width - D.base.width * V.s) / 2; V.y = (r.height - D.base.height * V.s) / 2; draw(); }
function zoom(k, cx, cy) { const r = stage.getBoundingClientRect(); cx = cx ?? r.width / 2; cy = cy ?? r.height / 2; const s = clamp(V.s * k, 0.05, 16); V.x = cx - (cx - V.x) * s / V.s; V.y = cy - (cy - V.y) * s / V.s; V.s = s; V.fit = false; draw(); }
function draw() { if (!raf) raf = requestAnimationFrame(paintNow); }
const checker = (() => { const c = mk(20, 20), x = c.getContext('2d'); x.fillStyle = '#2b2733'; x.fillRect(0, 0, 20, 20); x.fillStyle = '#3a3546'; x.fillRect(0, 0, 10, 10); x.fillRect(10, 10, 10, 10); return c; })();
function paintNow() {
  raf = 0; const r = stage.getBoundingClientRect(), d = devicePixelRatio || 1, w = Math.round(r.width * d), h = Math.round(r.height * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); if (!D) { ui(); return; }
  const p = fpad(), a = S([-p, -p]), W = (D.base.width + 2 * p) * V.s, H = (D.base.height + 2 * p) * V.s;
  g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = g.createPattern(checker, 'repeat'); g.fillRect(a[0], a[1], W, H); g.save(); g.beginPath(); g.rect(a[0], a[1], W, H); g.clip(); g.setTransform(d * V.s, 0, 0, d * V.s, d * V.x, d * V.y); g.imageSmoothingEnabled = V.s < 3; g.imageSmoothingQuality = 'high'; compose(g, V.s * d);
  if (draft) drawItem(g, { ...draft, pts: mouse ? [...draft.pts, mouse] : draft.pts }, covered());
  if (tool === 'erase' && mask.length) { const c = mk(D.base.width, D.base.height); paintMask(c.getContext('2d'), '#ff2e55'); g.globalAlpha = 0.5; g.drawImage(c, 0, 0); g.globalAlpha = 1; }
  g.restore(); g.setTransform(d, 0, 0, d, 0, 0);
  if (tool === 'erase' && mouse) { const q = S(mouse); g.beginPath(); g.arc(q[0], q[1], brush * unit() * V.s / 2, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
  if (tool === 'crop' && cropR) { const [x, y] = S([cropR.x, cropR.y]), cw = cropR.w * V.s, ch = cropR.h * V.s; g.fillStyle = 'rgba(2,1,3,.66)'; g.beginPath(); g.rect(a[0], a[1], W, H); g.rect(x, y, cw, ch); g.fill('evenodd'); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(x, y, cw, ch); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 3; i++) { g.moveTo(x + cw * i / 3, y); g.lineTo(x + cw * i / 3, y + ch); g.moveTo(x, y + ch * i / 3); g.lineTo(x + cw, y + ch * i / 3); } g.stroke(); }
  if (stripR) { const q = S([0, 0]), z = S([D.base.width, D.base.height]); g.fillStyle = 'rgba(255,46,85,.4)'; g.strokeStyle = '#fff'; g.setLineDash([6, 5]); g.lineWidth = 1.5; const m = S([Math.min(stripR.a[0], stripR.b[0]), Math.min(stripR.a[1], stripR.b[1])]), n = S([Math.max(stripR.a[0], stripR.b[0]), Math.max(stripR.a[1], stripR.b[1])]); const R = stripR.ax ? [q[0], m[1], z[0] - q[0], n[1] - m[1]] : [m[0], q[1], n[0] - m[0], z[1] - q[1]]; g.fillRect(...R); g.strokeRect(...R); g.setLineDash([]); }
  const dot = (P, R, f, s) => { const q = S(P); g.beginPath(); g.arc(q[0], q[1], R, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = 2.5; g.strokeStyle = s; g.stroke(); return q; };
  if (draft && draft.t === 'arrow') draft.pts.forEach((q) => dot(q, 6, '#fff', '#8f00ff'));
  else if (!typing) { const it = cur(); if (it && !it.pts && it.t !== 'mag') { const b = box(it), q = S([b[0], b[1]]); g.strokeStyle = 'rgba(143,0,255,.95)'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.strokeRect(q[0] - 3, q[1] - 3, b[2] * V.s + 6, b[3] * V.s + 6); g.setLineDash([]); }
    if (it && (it.t === 'pen' || it.t === 'hl')) { const b = box(it), q = S([b[0], b[1]]), m = it.w * V.s / 2 + 4; g.strokeStyle = 'rgba(143,0,255,.95)'; g.setLineDash([5, 4]); g.lineWidth = 1.5; g.strokeRect(q[0] - m, q[1] - m, b[2] * V.s + 2 * m, b[3] * V.s + 2 * m); g.setLineDash([]); }
    handles().forEach((k) => { const q = dot(k.p, k.add ? 9 : 7, k.add ? '#8f00ff' : '#fff', k.add ? '#fff' : '#8f00ff'); if (k.add) { g.beginPath(); g.moveTo(q[0] - 4, q[1]); g.lineTo(q[0] + 4, q[1]); g.moveTo(q[0], q[1] - 4); g.lineTo(q[0], q[1] + 4); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); } }); }
  const b = $('#done'); if (draft && draft.t === 'arrow' && draft.pts.length > 1 && !act) { const q = S(draft.pts[draft.pts.length - 1]); b.style.display = 'inline-flex'; b.style.left = clamp(q[0] + 18, 4, r.width - 96) + 'px'; b.style.top = clamp(q[1] + 18, 4, r.height - 46) + 'px'; } else b.style.display = 'none';
  if (typing) placeTyping(); ui();
}
const paintMask = (x, c) => { x.strokeStyle = x.fillStyle = c; x.lineCap = x.lineJoin = 'round'; mask.forEach((m) => { x.lineWidth = m.w; trace(x, m.pts.length > 1 ? m.pts : [m.pts[0], [m.pts[0][0] + 0.1, m.pts[0][1]]]); x.stroke(); }); };

/* handles: each one knows where it is and what moving it does */
function boxHandles(o) { const set = (l, t, r, b) => { o.x = Math.min(l, r); o.y = Math.min(t, b); o.w = Math.abs(r - l); o.h = Math.abs(b - t); }, L = o.x, T = o.y, R = o.x + o.w, B = o.y + o.h, mx = (L + R) / 2, my = (T + B) / 2;
  return [[[L, T], (p) => set(p[0], p[1], R, B)], [[R, T], (p) => set(L, p[1], p[0], B)], [[L, B], (p) => set(p[0], T, R, p[1])], [[R, B], (p) => set(L, T, p[0], p[1])], [[mx, T], (p) => set(L, p[1], R, B)], [[mx, B], (p) => set(L, T, R, p[1])], [[L, my], (p) => set(p[0], T, R, B)], [[R, my], (p) => set(L, T, p[0], B)]].map(([p, move]) => ({ p, move })); }
function handles() {
  if (tool === 'crop' && cropR) return boxHandles(cropR); const it = cur(); if (!it) return [];
  if (it.t === 'arrow') return [...it.pts.map((p, i) => ({ p, pt: i, move: (q) => { it.pts[i] = q; } })), ...mids(it).map((p, i) => ({ p, add: i + 1 }))];
  if (it.t === 'image') { const k = it.h / it.w, x = it.x, y = it.y; return [{ p: [x + it.w, y + it.h], move: (q) => { it.w = Math.max(10, q[0] - x); it.h = it.w * k; } }, { p: [x, y], move: (q) => { const r = x + it.w0, b = y + it.w0 * k; it.w = Math.max(10, r - q[0]); it.h = it.w * k; it.x = r - it.w; it.y = b - it.h; }, start: () => { it.w0 = it.w; } }]; }
  if (it.t === 'mag') return [{ p: it.src, move: (q) => { it.src = q; } }, { p: [it.x + it.r * 0.7071, it.y + it.r * 0.7071], move: (q) => { it.r = Math.max(20, dist(q, [it.x, it.y])); } }];
  if (it.t === 'text' || it.t === 'callout') { const b = box(it), s0 = it.size, h = { p: [b[0] + b[2], b[1] + b[3]], move: (q) => { it.size = clamp(s0 * Math.max(0.1, (q[1] - b[1]) / b[3]), 6, 2000); } }; return [h, ...(it.tails || []).map((p, i) => ({ p, move: (q) => { it.tails[i] = q; } }))]; }
  if (it.t === 'step' || it.t === 'stamp') return [{ p: [it.x + it.size * 0.4, it.y + it.size * 0.4], move: (q) => { it.size = Math.max(10, dist(q, [it.x, it.y]) / 0.5657); } }];
  if ('h' in it) return boxHandles(it); return [];
}
const segHit = (l, p, r) => { for (let j = 1; j < l.length; j++) { const A = l[j - 1], B = l[j], L = dist(A, B) || 1, t = clamp(((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1])) / L / L, 0, 1); if (dist(p, [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]) < r) return true; } return l.length === 1 && dist(l[0], p) < r; };
function over(it, p) {
  if (it.pts) return segHit(it.t === 'arrow' ? route(it.pts, it.kind) : it.pts, p, Math.max(9 / V.s, it.w / 2 + 5 / V.s)); const b = box(it), m = 5 / V.s, inn = (e) => p[0] > b[0] - e && p[1] > b[1] - e && p[0] < b[0] + b[2] + e && p[1] < b[1] + b[3] + e;
  if (it.t === 'mag') return dist(p, [it.x, it.y]) < it.r; if ((it.t === 'rect' || it.t === 'ell') && it.fill === 'none' || it.t === 'spot') return inn(m + 4 / V.s) && !(p[0] > b[0] + 10 / V.s + (it.lw || 0) && p[1] > b[1] + 10 / V.s + (it.lw || 0) && p[0] < b[0] + b[2] - 10 / V.s - (it.lw || 0) && p[1] < b[1] + b[3] - 10 / V.s - (it.lw || 0)); return inn(m);
}
const topAt = (p, any) => { for (let i = D.items.length - 1; i >= 0; i--) if ((any || D.items[i].t === TYPE[tool] || tool === 'arrow') && over(D.items[i], p)) return i; if (any) { const b = D.items.findIndex((it) => (it.t === 'spot' || it.t === 'rect' || it.t === 'ell') && (() => { const q = box(it); return p[0] > q[0] && p[1] > q[1] && p[0] < q[0] + q[2] && p[1] < q[1] + q[3]; })()); return b; } return -1; };
const TYPE = { arrow: 'arrow', ring: 'arrow', pen: 'pen', hl: 'hl', rect: 'rect', ell: 'ell', text: 'text', callout: 'callout', step: 'step', stamp: 'stamp', hide: 'hide', spot: 'spot', mag: 'mag' };
/* the marks you draw remember how you last set them, per tool */
const DEF = { arrow: { kind: 'curve', a: false, b: true, w: 8, c: '#8f00ff', dash: false }, pen: { w: 7, c: '#8f00ff', b: false }, hl: { w: 34, c: '#ffe14a' }, rect: { lw: 6, c: '#8f00ff', fill: 'none' }, ell: { lw: 6, c: '#8f00ff', fill: 'none' }, text: { size: 44, c: '#8f00ff', style: 'outline' }, callout: { size: 34, c: '#8f00ff' }, step: { size: 62, c: '#8f00ff', abc: false }, stamp: { size: 90, c: '#00c936', k: 'check' }, hide: { mode: 'box', c: '#111111' }, spot: { round: false, dark: 62 }, mag: { zoom: 2.5, c: '#8f00ff' }, image: { op: 100 } };
let ST = store.get('styles', {}); for (const k in DEF) ST[k] = { ...DEF[k], ...ST[k] };
const PX = ['w', 'lw', 'size'], fresh = (t) => { const o = { t, ...ST[t] }; PX.forEach((k) => { if (k in o) o[k] *= unit(); }); return o; };
const oval = (a, b) => { const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], R = [Math.abs(a[0] - b[0]) / 2, Math.abs(a[1] - b[1]) / 2], o = []; for (let i = 0; i < 8; i++) { const t = (-60 + i * 46) * Math.PI / 180; o.push([c[0] + R[0] * Math.cos(t), c[1] + R[1] * Math.sin(t)]); } return o; };
function add(it, keep) { D.items.push(it); sel = D.items.length - 1; if (!keep) fire('add', it.t); }
function finishLine() { if (!draft) return; const d = draft; draft = null; mouse = null; const p = d.pts.filter((q, i, l) => !i || dist(q, l[i - 1]) * V.s > 4); if (p.length > 1) edit(() => add({ ...d, pts: p })); else draw(); }
function setTool(t) { if (typing) endTyping(); finishLine(); if (tool === 'erase' && t !== 'erase') mask = []; tool = t; sel = -1; stripR = null; cropR = t === 'crop' && D ? { x: 0, y: 0, w: D.base.width, h: D.base.height } : null; fire('tool', t); draw(); }

cv.addEventListener('pointerdown', (e) => {
  if (!D) return; if (typing) { endTyping(); return; } cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ }
  if (e.pointerType === 'touch') { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { if (act && act.before && act.live) restore(act.before); act = null; draft = draft && draft.t === 'arrow' ? draft : null; const f = [...fingers.values()]; pinch = { d: dist(f[0], f[1]), c: [(f[0][0] + f[1][0]) / 2, (f[0][1] + f[1][1]) / 2] }; draw(); return; } }
  if (e.button === 1 || space || e.button === 2) { act = { t: 'pan', x: e.clientX, y: e.clientY }; e.preventDefault(); return; } if (e.button) return;
  const p = I(e), before = snap();
  if (draft) { act = { t: 'click', p }; return; }
  const touch = e.pointerType === 'touch' ? 24 : 14, h = handles().filter((k) => dist(S(k.p), S(p)) < touch).sort((a, b) => dist(a.p, p) - dist(b.p, p) + (a.add ? 6 / V.s : 0) - (b.add ? 6 / V.s : 0))[0];
  if (h) { if (h.add) { cur().pts.splice(h.add, 0, p); const it = cur(); act = { t: 'handle', move: (q) => { it.pts[h.add] = q; }, before, moved: true, add: true }; } else { if (h.start) h.start(); act = { t: 'handle', move: h.move, pt: h.pt, before, crop: tool === 'crop' }; } draw(); return; }
  if (tool === 'crop') { const c = cropR, inn = c && p[0] > c.x && p[1] > c.y && p[0] < c.x + c.w && p[1] < c.y + c.h && (c.w < D.base.width || c.h < D.base.height); act = inn ? { t: 'cropmove', p } : { t: 'cropnew', p }; return; }
  if (tool === 'strip') { act = { t: 'strip', p }; return; }
  if (tool === 'erase') { mask.push({ w: brush * unit(), pts: [p] }); act = { t: 'mask' }; draw(); return; }
  const own = cur() && over(cur(), p) ? sel : -1, i = own >= 0 ? own : topAt(p, tool === 'select');
  if (i >= 0 && tool !== 'pen' && tool !== 'hl') { sel = i; act = { t: 'move', p, before }; draw(); return; }
  sel = -1; if (tool === 'select') { act = { t: 'pan', x: e.clientX, y: e.clientY }; draw(); return; }
  if (tool === 'pen' || tool === 'hl') { draft = { ...fresh(tool), pts: [p] }; mouse = null; act = { t: 'free' }; draw(); return; }
  if (tool === 'step' || tool === 'stamp') { add({ ...fresh(tool), x: p[0], y: p[1] }, true); act = { t: 'move', p, before, moved: true, isNew: tool }; draw(); return; }
  if (tool === 'text') { act = { t: 'text', p }; draw(); return; }
  act = { t: 'new', p, before }; draw();
});
cv.addEventListener('pointermove', (e) => {
  if (!D) return; if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (pinch && fingers.size === 2) { const f = [...fingers.values()], d = dist(f[0], f[1]), c = [(f[0][0] + f[1][0]) / 2, (f[0][1] + f[1][1]) / 2], r = cv.getBoundingClientRect(); V.x += c[0] - pinch.c[0]; V.y += c[1] - pinch.c[1]; zoom(d / pinch.d, c[0] - r.left, c[1] - r.top); pinch = { d, c }; return; } }
  let p = I(e);
  if (!act) { if (draft) { mouse = p; draw(); } else if (tool === 'erase') { mouse = p; cv.style.cursor = 'none'; draw(); } else { const h = handles().some((k) => dist(S(k.p), S(p)) < 14), o = h ? 'grab' : tool === 'crop' || tool === 'strip' ? 'crosshair' : (cur() && over(cur(), p)) || (tool !== 'pen' && tool !== 'hl' && topAt(p, tool === 'select') >= 0) ? 'move' : tool === 'select' ? 'default' : tool === 'text' ? 'text' : 'crosshair'; if (cv.style.cursor !== o) cv.style.cursor = o; } return; }
  if (act.t === 'pan') { V.x += e.clientX - act.x; V.y += e.clientY - act.y; act.x = e.clientX; act.y = e.clientY; V.fit = false; draw(); return; }
  if (act.t === 'handle') { if (act.crop) p = [clamp(p[0], 0, D.base.width), clamp(p[1], 0, D.base.height)]; act.move(p); act.moved = true; }
  else if (act.t === 'move') { if (!act.moved && dist(S(p), S(act.p)) < 3) return; const x = p[0] - act.p[0], y = p[1] - act.p[1], it = cur(); if (it.pts) it.pts = it.pts.map((q) => [q[0] + x, q[1] + y]); else { it.x += x; it.y += y; } act.p = p; act.moved = true; }
  else if (act.t === 'free') { if (dist(draft.pts[draft.pts.length - 1], p) * V.s > 2) draft.pts.push(e.shiftKey || (tool === 'hl' && Math.abs(p[1] - draft.pts[0][1]) < draft.w * 0.5) ? [p[0], e.shiftKey && Math.abs(p[0] - draft.pts[0][0]) < Math.abs(p[1] - draft.pts[0][1]) ? p[1] : draft.pts[0][1]] : p); }
  else if (act.t === 'mask') { mask[mask.length - 1].pts.push(p); mouse = p; }
  else if (act.t === 'cropmove') { cropR.x = clamp(cropR.x + p[0] - act.p[0], 0, D.base.width - cropR.w); cropR.y = clamp(cropR.y + p[1] - act.p[1], 0, D.base.height - cropR.h); act.p = p; }
  else if (act.t === 'cropnew') { const q = [clamp(p[0], 0, D.base.width), clamp(p[1], 0, D.base.height)], a = [clamp(act.p[0], 0, D.base.width), clamp(act.p[1], 0, D.base.height)]; if (dist(S(p), S(act.p)) > 6) cropR = { x: Math.min(a[0], q[0]), y: Math.min(a[1], q[1]), w: Math.abs(a[0] - q[0]), h: Math.abs(a[1] - q[1]) }; }
  else if (act.t === 'strip') stripR = { a: act.p, b: p, ax: Math.abs(p[1] - act.p[1]) >= Math.abs(p[0] - act.p[0]) };
  else if (act.t === 'new' && (act.live || dist(S(p), S(act.p)) > 8)) {
    if (!act.live) { act.live = make(act.p); add(act.live, true); } const it = act.live, a = act.p;
    if (it.t === 'arrow' && tool === 'ring') it.pts = oval(a, p); else if (it.t === 'arrow') { if (e.shiftKey) { const n = Math.round(Math.atan2(p[1] - a[1], p[0] - a[0]) / (Math.PI / 4)) * Math.PI / 4, L = dist(p, a); p = [a[0] + Math.cos(n) * L, a[1] + Math.sin(n) * L]; } it.pts[1] = p; }
    else if (it.t === 'callout') { const b = box(it); it.x = p[0] - b[2] / 2; it.y = p[1] - b[3] / 2; }
    else if (it.t === 'mag') { it.x = p[0]; it.y = p[1]; }
    else { let w = p[0] - a[0], h = p[1] - a[1]; if (e.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(h)); w = m * Math.sign(w || 1); h = m * Math.sign(h || 1); } it.x = Math.min(a[0], a[0] + w); it.y = Math.min(a[1], a[1] + h); it.w = Math.abs(w); it.h = Math.abs(h); }
  }
  draw();
});
function make(p) { const it = fresh(TYPE[tool]); if (it.t === 'arrow') { it.pts = [p, [...p]]; if (tool === 'ring') it.kind = 'curve'; } else if (it.t === 'callout') { it.text = 'Text'; it.tails = [p]; it.x = p[0]; it.y = p[1]; } else if (it.t === 'mag') { it.src = p; it.x = p[0]; it.y = p[1]; it.r = 130 * unit(); } else { it.x = p[0]; it.y = p[1]; it.w = it.h = 0; if (it.t === 'hide') it.seed = (Math.random() * 1e9) | 0; } return it; }
function up(e) {
  fingers.delete(e.pointerId); if (pinch) { if (!fingers.size) pinch = null; return; } if (!act || !D) return; const a = act, p = I(e), now = performance.now(), dbl = now - lastTap.t < 380 && dist(S(p), S(lastTap.p)) < 10; act = null; lastTap = { t: now, p };
  if (a.t === 'click') { if (dbl) finishLine(); else { draft.pts.push(p); mouse = null; fire('point'); } }
  else if (a.t === 'handle') { if (a.crop) { cropR.w = Math.max(4, cropR.w); cropR.h = Math.max(4, cropR.h); fire('croprect'); } else if (dbl && !a.add && a.pt != null && cur().pts.length > 2) { restore0(a.before); edit(() => { cur().pts.splice(a.pt, 1); }); } else if (a.moved) { push(a.before); fire('bend'); } }
  else if (a.t === 'move') { if (a.isNew) { push(a.before); fire('add', a.isNew); } else if (dbl && ['text', 'callout'].includes(cur().t)) { startTyping(sel); } else if (a.moved) push(a.before); }
  else if (a.t === 'free') { const d = draft; draft = null; edit(() => add(d)); if (tool === 'pen' || tool === 'hl') sel = -1; }
  else if (a.t === 'mask') fire('mask');
  else if (a.t === 'cropnew') fire('croprect');
  else if (a.t === 'strip') { const s = stripR; stripR = null; if (s) { const k = s.ax ? 1 : 0; strip(s.ax, Math.min(s.a[k], s.b[k]), Math.max(s.a[k], s.b[k])); toast('Strip removed. Undo brings it back.'); fire('strip'); } }
  else if (a.t === 'text') { D.items.push({ ...fresh('text'), text: '', x: a.p[0], y: a.p[1] - ST.text.size * unit() * 0.6 }); sel = D.items.length - 1; startTyping(sel, a.p && snap0(-1)); }
  else if (a.t === 'new') {
    if (a.live) { const it = a.live; if (it.t === 'mag' && dist(it.src, [it.x, it.y]) < 20 / V.s) it.x += it.r * 1.8; push(a.before); if (it.t === 'callout') startTyping(sel, null, true); if (it.t === 'arrow') fire('point'); fire('add', it.t); }
    else if (tool === 'arrow') { draft = { ...fresh('arrow'), pts: [a.p] }; mouse = null; fire('point'); }
    else { const it = make(a.p), u = unit(); if (it.t === 'arrow') { it.pts = oval([a.p[0] - 110 * u, a.p[1] - 80 * u], [a.p[0] + 110 * u, a.p[1] + 80 * u]); } else if (it.t === 'callout') { it.tails = [[a.p[0], a.p[1] + 120 * u]]; } else if (it.t === 'mag') { it.x += it.r * 1.8 * (it.x > D.base.width / 2 ? -1 : 1); } else { it.w = 220 * u; it.h = 130 * u; it.x -= it.w / 2; it.y -= it.h / 2; } edit(() => add(it)); if (it.t === 'callout') startTyping(sel, null, true); }
  }
  draw();
}
const restore0 = (s) => { const k = sel; restore(s); sel = k; }, snap0 = (n) => { const s = snap(); s.items = s.items.slice(0, n); return s; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); if (act && act.before && (act.moved || act.live)) restore(act.before); act = null; if (!fingers.size) pinch = null; draw(); });
cv.addEventListener('pointerleave', () => { if (tool === 'erase' && !act) { mouse = null; draw(); } }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('wheel', (e) => { if (!D) return; e.preventDefault(); const r = cv.getBoundingClientRect(); if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0022)), e.clientX - r.left, e.clientY - r.top); else { V.x -= e.shiftKey ? e.deltaY : e.deltaX; V.y -= e.shiftKey ? 0 : e.deltaY; V.fit = false; draw(); } }, { passive: false });

/* typing happens right on the picture */
const ta = $('#type');
function startTyping(i, before, quiet) { typing = { i, before: before || snap(), quiet, was: D.items[i].text }; sel = i; ta.value = D.items[i].text; ta.style.display = 'block'; placeTyping(); setTimeout(() => { ta.focus(); ta.select(); }, 0); draw(); }
function placeTyping() { const it = D.items[typing.i], b = box({ ...it, text: ta.value || ' ' }), P = it.t === 'callout' ? pad(it) : it.style === 'box' ? pad(it) * 0.7 : 0, q = S([b[0] + P, b[1] + P]); Object.assign(ta.style, { left: q[0] - 4 + 'px', top: q[1] - 2 + 'px', width: (b[2] - 2 * P) * V.s + it.size * V.s + 12 + 'px', height: (b[3] - 2 * P) * V.s + 6 + 'px', font: FONT(it.size * V.s), lineHeight: it.size * V.s * 1.22 + 'px' }); }
ta.addEventListener('input', () => { D.items[typing.i].text = ta.value; draw(); });
ta.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); endTyping(); } });
ta.addEventListener('blur', () => setTimeout(() => { if (typing && document.activeElement !== ta && !$('#opts').contains(document.activeElement)) endTyping(); }, 120));
function endTyping() { if (!typing) return; const t = typing, it = D.items[t.i]; typing = null; ta.style.display = 'none'; if (!it.text.trim()) { D.items.splice(t.i, 1); sel = -1; if (t.quiet) hist.pop(); else if (t.was) push(t.before); } else if (it.text !== t.was) { if (!t.quiet) push(t.before); else changed(); fire('add', 'typed'); } draw(); }
