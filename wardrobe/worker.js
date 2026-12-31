// Photo studio: finds the garment, cuts it out, evens the light and softens creases. Runs on the device.
importScripts('vendor/ort.js');
ort.env.wasm.numThreads = 1; ort.env.wasm.simd = true;
ort.env.wasm.wasmPaths = new URL('vendor/', self.location.href).href;
// Model weights travel as a custom section in a .wasm container: the first 25 bytes are its header.
const HEAD = 0;
const say = pct => postMessage({ progress: pct });
async function bytes(parts, size) { // kept in the browser cache after the first visit
  const out = new Uint8Array(size); let at = 0, last = 0, store = null; try { store = await caches.open('wm-studio-1'); } catch (e) {}
  for (const u of parts) {
    let r = store && await store.match(u).catch(() => null); const had = !!r; if (!r) r = await fetch(u); if (!r.ok) throw Error('Studio file ' + r.status);
    if (!had && store) store.put(u, r.clone()).catch(() => {});
    let skip = HEAD; const rd = r.body.getReader(); for (;;) { let { done, value } = await rd.read(); if (done) break; if (skip) { const k = Math.min(skip, value.length); skip -= k; value = value.subarray(k); } out.set(value, at); at += value.length; if (at - last > 1e6) { last = at; say(Math.round(at / size * 100)); } }
  }
  say(100); return out;
}
const MODELS = { full: [['vendor/silueta.onnx'], 44173029], lite: [['vendor/u2netp.onnx'], 4574861] }, sess = {};
const model = k => sess[k] ||= bytes(...MODELS[k]).then(b => ort.InferenceSession.create(b, { executionProviders: ['wasm'] })).catch(e => { delete sess[k]; throw e; });
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

function box(src, w, h, r) { // mean filter, any radius, linear time
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0, k = y * w, n = 0;
    for (let x = 0; x < Math.min(r, w); x++) { s += src[k + x]; n++; }
    for (let x = 0; x < w; x++) { if (x + r < w) { s += src[k + x + r]; n++; } if (x - r - 1 >= 0) { s -= src[k + x - r - 1]; n--; } t[k + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0;
    for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + x]; n++; }
    for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } o[y * w + x] = s / n; } }
  return o;
}
const mul = (a, b) => { const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] * b[i]; return o; };
function guided(I, p, w, h, r, eps) {
  const mI = box(I, w, h, r), mp = box(p, w, h, r), cIp = box(mul(I, p), w, h, r), cII = box(mul(I, I), w, h, r), a = new Float32Array(I.length), b = new Float32Array(I.length);
  for (let i = 0; i < a.length; i++) { a[i] = (cIp[i] - mI[i] * mp[i]) / (cII[i] - mI[i] * mI[i] + eps); b[i] = mp[i] - a[i] * mI[i]; }
  const ma = box(a, w, h, r), mb = box(b, w, h, r), o = new Float32Array(I.length);
  for (let i = 0; i < o.length; i++) o[i] = ma[i] * I[i] + mb[i];
  return o;
}
const luma = (d, n) => { const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = (d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114) / 255; return L; };

async function segment(d, w, h) {
  const N = 320, x = new Float32Array(3 * N * N), M = [.485, .456, .406], D = [.229, .224, .225];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { // area sample
    const x0 = i * w / N | 0, x1 = Math.max(x0 + 1, (i + 1) * w / N | 0), y0 = j * h / N | 0, y1 = Math.max(y0 + 1, (j + 1) * h / N | 0); let r = 0, g = 0, b = 0, n = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const k = (yy * w + xx) * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
    const q = j * N + i; x[q] = (r / n / 255 - M[0]) / D[0]; x[q + N * N] = (g / n / 255 - M[1]) / D[1]; x[q + 2 * N * N] = (b / n / 255 - M[2]) / D[2];
  }
  const run = async k => { const s = await model(k), out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x.slice(), [1, 3, N, N]) }), o = out[s.outputNames[0]].data, m = new Float32Array(N * N);
    let lo = 1e9, hi = -1e9; for (let i = 0; i < N * N; i++) { lo = Math.min(lo, o[i]); hi = Math.max(hi, o[i]); } for (let i = 0; i < m.length; i++) m[i] = (o[i] - lo) / (hi - lo || 1); return m; };
  const area = m => m.reduce((s, v) => s + (v > .5), 0), lite = await run('lite'); let m = lite;
  // two opinions: the big model draws the edge, the small one catches parts it dropped
  try { m = await run('full'); if (area(m) < area(lite) * .6) m = m.map((v, i) => Math.max(v, lite[i])); } catch (e) { console.warn('Using the light cut-out model', e); }
  // drop stray specks: keep blobs at least 8% the size of the biggest
  const lab = new Int32Array(N * N), size = [0]; let c = 0;
  for (let i = 0; i < m.length; i++) if (m[i] > .4 && !lab[i]) { c++; size[c] = 0; const st = [i]; lab[i] = c;
    while (st.length) { const k = st.pop(), X = k % N; size[c]++; for (const q of [X && k - 1, X < N - 1 && k + 1, k - N, k + N]) if (q !== false && q >= 0 && q < m.length && !lab[q] && m[q] > .4) { lab[q] = c; st.push(q); } } }
  const big = Math.max(...size), ok = size.map(v => v >= big * .08), kill = new Float32Array(N * N);
  for (let i = 0; i < m.length; i++) if (lab[i] && !ok[lab[i]]) kill[i] = 1;
  const near = box(kill, N, N, 3); for (let i = 0; i < m.length; i++) if (near[i] > .01 && !(lab[i] && ok[lab[i]])) m[i] = 0;
  const a = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const fy = clamp((y + .5) * N / h - .5, 0, N - 1.001), y0 = fy | 0, ty = fy - y0;
    for (let X = 0; X < w; X++) { const fx = clamp((X + .5) * N / w - .5, 0, N - 1.001), x0 = fx | 0, tx = fx - x0, k = y0 * N + x0;
      a[y * w + X] = (m[k] * (1 - tx) + m[k + 1] * tx) * (1 - ty) + (m[k + N] * (1 - tx) + m[k + N + 1] * tx) * ty; } }
  const L = luma(d, w * h), g = guided(L, a, w, h, Math.max(4, Math.round(Math.max(w, h) / 110)), 2e-4), A = new Uint8ClampedArray(w * h);
  for (let i = 0; i < A.length; i++) A[i] = clamp((g[i] - .32) / .4, 0, 1) * 255;
  return tidy(d, gaps(d, A, w, h), w, h);
}
// Take out a dark hanger poking out of the top of lighter clothes, then pull the edge in slightly so no wall shows round it
function tidy(d, A, w, h) {
  const n = w * h, lum = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11, S = []; let y0 = h, y1 = 0, all = 0; for (let i = 0; i < n; i++) if (A[i] > 128) { const y = i / w | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; all++; if (!(i % 13)) S.push(lum(i)); } if (!all) return A;
  const med = S.sort((a, b) => a - b)[S.length >> 1], lim = y0 + (y1 - y0) * .3; if (med > 105) { const seen = new Uint8Array(n), kill = new Float32Array(n); let any = 0;
    for (let i = y0 * w; i < lim * w; i++) if (!seen[i] && A[i] > 40 && lum(i) < Math.min(80, med * .5)) { const st = [i], C = []; let top = h; seen[i] = 1; while (st.length) { const k = st.pop(), X = k % w, y = k / w | 0; C.push(k); if (y < top) top = y; for (const q of [X ? k - 1 : -1, X < w - 1 ? k + 1 : -1, k - w, k + w]) if (q >= 0 && q < n && !seen[q] && A[q] > 40 && lum(q) < Math.min(95, med * .6)) { seen[q] = 1; st.push(q); } } if (C.length > all * .001 && C.length < all * .06 && top < y0 + (y1 - y0) * .06) { any = 1; for (const k of C) kill[k] = 1; } }
    if (any) { const f = box(kill, w, h, 3); for (let i = 0; i < n; i++) if (f[i] > .04) A[i] = 0; } }
  const r = Math.max(1, Math.round(Math.max(w, h) / 500)), s = box(box(Float32Array.from(A, v => v / 255), w, h, r), w, h, r); for (let i = 0; i < n; i++) A[i] = clamp((s[i] - .52) / .34, 0, 1) * 255; return A;
}
// Backdrop showing through between sleeve and body: same colour as the backdrop, unlike the garment, touching the edge
function gaps(d, A, w, h) {
  const n = w * h, pick = t => { const P = []; for (let i = 0; i < n; i += 11) if (t(A[i], i)) P.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); return P; }, r = Math.round(Math.max(w, h) / 30);
  const near = box(Float32Array.from(A, v => v > 128 ? 1 : 0), w, h, r), B = pick((a, i) => a < 8 && near[i] > .02), G = pick((a, i) => a > 250 && near[i] > .97); if (B.length < 40 || G.length < 40) return A;
  const med = P => [0, 1, 2].map(c => P.map(p => p[c]).sort((a, b) => a - b)[P.length >> 1]), b = med(B), g = med(G), D = Math.hypot(b[0] - g[0], b[1] - g[1], b[2] - g[2]); if (D < 70) return A;
  const like = new Uint8Array(n); let tot = 0, all = 0; for (let i = 0; i < n; i++) if (A[i] > 30) { all++; const x = d[i * 4], y = d[i * 4 + 1], z = d[i * 4 + 2]; if (Math.hypot(x - b[0], y - b[1], z - b[2]) < D * .42 && Math.hypot(x - g[0], y - g[1], z - g[2]) > D * .55) { like[i] = 1; tot++; } }
  if (tot / all > .14) return A; const seen = new Uint8Array(n), kill = new Float32Array(n); let any = 0;
  for (let i = 0; i < n; i++) if (like[i] && !seen[i]) { const st = [i], C = []; let edge = 0; seen[i] = 1; while (st.length) { const k = st.pop(), X = k % w; C.push(k); for (const q of [X ? k - 1 : -1, X < w - 1 ? k + 1 : -1, k - w, k + w]) if (q >= 0 && q < n) { if (A[q] < 30) edge++; if (like[q] && !seen[q]) { seen[q] = 1; st.push(q); } } } if (C.length > all * .0012 && edge > 3) { any = 1; for (const k of C) kill[k] = 1; } }
  if (any) { const f = box(kill, w, h, 2); for (let i = 0; i < n; i++) if (f[i] > .05) A[i] *= clamp(1 - f[i] * 1.8, 0, 1); }
  return A;
}

function finish(d, A, w, h, steam) {
  const n = w * h, out = new Uint8ClampedArray(d);
  // light: a near-neutral backdrop tells us the colour cast and exposure
  const br = [], bg = [], bb = []; for (let i = 0; i < n; i += 7) if (A[i] < 8) { br.push(d[i * 4]); bg.push(d[i * 4 + 1]); bb.push(d[i * 4 + 2]); }
  let gain = [1, 1, 1];
  if (br.length > n / 7 * .08) { const med = v => v.sort((a, b) => a - b)[v.length * .6 | 0], r = med(br), g = med(bg), b = med(bb), m = (r + g + b) / 3, sp = Math.max(r, g, b) - Math.min(r, g, b);
    if (m > 105 && sp / m < .24) { const e = clamp(236 / m, 1, 1.35); gain = [r, g, b].map(v => clamp(m / v, .85, 1.18) * e); } }
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const v = d[i * 4 + c] * gain[c]; out[i * 4 + c] = v > 215 ? 215 + (v - 215) * .5 : v; }
  if (steam > 0) {
    const L = luma(out, n), m = new Float32Array(n); let s = 0, s2 = 0, k = 0;
    for (let i = 0; i < n; i++) { m[i] = A[i] > 128 ? 1 : 0; if (m[i]) { s += L[i]; s2 += L[i] * L[i]; k++; } }
    const mean = s / (k || 1), sd = Math.sqrt(Math.max(0, s2 / (k || 1) - mean * mean)), F = new Float32Array(n);
    // fill outside with the local garment tone so edges don't halo
    const R = Math.max(6, Math.round(Math.max(w, h) / 45)), bm = box(m, w, h, R), bl = box(mul(L, m), w, h, R);
    for (let i = 0; i < n; i++) F[i] = m[i] ? L[i] : bm[i] > .001 ? bl[i] / bm[i] : mean;
    const eps = Math.pow((.02 + .085 * steam) * clamp(mean * 1.7, .3, 1), 2); let G = guided(F, F, w, h, R, eps); if (steam > .5) G = guided(G, G, w, h, R, eps * .5);
    const soft = box(F, w, h, 1), wide = Math.round(Math.max(w, h) / 9), wm = box(m, w, h, wide), wl = box(mul(G, m), w, h, wide), flat = .4 * steam * clamp(1 - (sd - .1) / .12, 0, 1);
    for (let i = 0; i < n; i++) if (A[i]) { let v = G[i] + (F[i] - soft[i]) * .9; if (wm[i] > .001) v -= flat * (wl[i] / wm[i] - mean); const q = clamp((v + .015) / (L[i] + .015), .55, 1.9);
      for (let c = 0; c < 3; c++) { const z = out[i * 4 + c]; out[i * 4 + c] = .5 * z * q + .5 * (z + L[i] * (q - 1) * 255); } }
  }
  { // even out colour noise: strongly on single-colour pieces, and in deep shadow
    let c0 = 0, c1 = 0, dev = 0, k = 0; const at = i => { const r = out[i * 4], g = out[i * 4 + 1], b = out[i * 4 + 2], l = r * .299 + g * .587 + b * .114; return [l, r - l, b - l]; };
    for (let i = 0; i < n; i += 5) if (A[i] > 200) { const q = at(i); c0 += q[1]; c1 += q[2]; k++; } c0 /= k || 1; c1 /= k || 1; for (let i = 0; i < n; i += 5) if (A[i] > 200) { const q = at(i); dev += Math.abs(q[1] - c0) + Math.abs(q[2] - c1); } dev /= k || 1; const base = clamp(1.15 - dev / 16, 0, .85);
    for (let i = 0; i < n; i++) if (A[i]) { const [l, r, b] = at(i), t = Math.max(base, dev < 22 ? clamp(1 - l / 60, 0, .85) : 0), r2 = r + (c0 - r) * t, b2 = b + (c1 - b) * t; out[i * 4] = l + r2; out[i * 4 + 2] = l + b2; out[i * 4 + 1] = l - (.299 * r2 + .114 * b2) / .587; }
  }
  return out;
}
function palette(d, A, n) { // k-means on the garment only
  const P = []; const step = Math.max(1, n / 6000 | 0); for (let i = 0; i < n; i += step) if (A[i] > 220) P.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
  if (!P.length) return []; let C = [0, .2, .4, .6, .8].map(q => [...P[q * (P.length - 1) | 0]]), N;
  for (let t = 0; t < 12; t++) { const S = C.map(() => [0, 0, 0]); N = C.map(() => 0); for (const p of P) { let b = 0, bd = 1e9; C.forEach((c, i) => { const e = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (e < bd) { bd = e; b = i; } }); N[b]++; for (let c = 0; c < 3; c++) S[b][c] += p[c]; } C = C.map((c, i) => N[i] ? S[i].map(v => v / N[i]) : c); }
  const out = []; C.map((c, i) => ({ c, s: N[i] / P.length })).sort((a, b) => b.s - a.s).forEach(o => { const m = out.find(q => Math.hypot(q.c[0] - o.c[0], q.c[1] - o.c[1], q.c[2] - o.c[2]) < 62); if (m) { m.s += o.s; } else out.push(o); });
  return out.filter(o => o.s > .07).slice(0, 3).map(o => ({ hex: '#' + o.c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), share: +o.s.toFixed(2) }));
}
onmessage = async ({ data: { id, buf, w, h, steam, mask, plain, plan, shade } }) => {
  try {
    if (plan) { if (!self.PRESS) importScripts('press.js', 'real.js'); const d = new Uint8ClampedArray(buf), A = await segment(d.slice(), w, h), line = REAL.line(plan.outline, A, w, h), words = plan.colour, ok = PRESS.check(plan, A, w, h); if (!ok && !line) throw Error('unreadable'); const use = ok || { colour: words }; if (line) use.outline = line; else delete use.outline;
      const r = REAL.real({ rgba: d, mask: A, w, h, plan: use }); let f = null; if (ok) try { f = PRESS.press({ rgba: d, mask: A, w, h, plan: ok, shade }); } catch (e) { console.warn(e); } return postMessage({ id, rgb: r.data.buffer, w: r.w, h: r.h, colour: r.colour, flat: f && { rgb: f.data.buffer, w: f.w, h: f.h, rig: f.rig } }, f ? [r.data.buffer, f.data.buffer] : [r.data.buffer]); }
    const d = new Uint8ClampedArray(buf), A = mask ? new Uint8ClampedArray(mask) : await segment(d, w, h), rgb = plain ? d : finish(d, A, w, h, steam);
    postMessage({ id, rgb: rgb.buffer, mask: A.buffer, colours: palette(rgb, A, w * h) }, [rgb.buffer, A.buffer]);
  } catch (e) { postMessage({ id, error: String(e && e.message || e) }); }
};
