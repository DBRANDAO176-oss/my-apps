// The packing list as a PDF for someone who doesn't know the clothes: each piece with its clean picture, the person's own photo and a description.
// Small PDF writer: standard fonts, JPEG pictures, real selectable text. Points, measured from the top left.
const PDFW = {
  H: '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number),
  B: '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'.split(',').map(Number)
};
const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, 'Š': 138, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, 'š': 154, 'ž': 158, 'Ÿ': 159 };
const winCode = c => WIN[c] || (c.charCodeAt(0) < 127 || (c.charCodeAt(0) > 159 && c.charCodeAt(0) < 256) ? c.charCodeAt(0) : 0);
const winText = s => [...String(s).replace(/\s+/g, ' ')].map(c => winCode(c) ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join(''); // Š stays, ğ becomes g
const winFits = s => [...s].every(winCode);
class Pdf {
  constructor() { this.W = 595.28; this.H = 841.89; this.pages = []; this.imgs = new Map(); this.add(); }
  add() { this.p = { c: [], im: new Set() }; this.pages.push(this.p); }
  col(h) { return [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' '); }
  rect(x, y, w, h, fill) { this.p.c.push(`${this.col(fill)} rg ${x.toFixed(2)} ${(this.H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); }
  box(x, y, w, h, line = '#111111', t = 1) { this.p.c.push(`${this.col(line)} RG ${t} w ${x.toFixed(2)} ${(this.H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`); }
  width(s, size, f = 'H') { const T = PDFW[f] || PDFW.H; return [...s].reduce((q, c) => q + (T[c.charCodeAt(0) - 32] || 556), 0) * size / 1000; }
  wrap(s, w, size, f = 'H') { const out = []; let l = ''; for (let k of winText(s).split(' ')) { while (this.width(k, size, f) > w && k.length > 3) { let n = k.length; while (this.width(k.slice(0, n), size, f) > w) n--; if (l) { out.push(l); l = ''; } out.push(k.slice(0, n)); k = k.slice(n); } const t = l ? l + ' ' + k : k; if (this.width(t, size, f) > w && l) { out.push(l); l = k; } else l = t; } if (l) out.push(l); return out; }
  // y is the baseline
  text(s, x, y, size, { f = 'H', col = '#111111' } = {}) {
    s = winText(s); if (!winFits(s)) return this.drawn(s, x, y, size, f, col); // letters the standard fonts lack, such as Arabic, go in as a small picture
    const b = [...s].map(c => { const n = winCode(c); return n < 127 && !'()\\'.includes(c) ? c : '\\' + n.toString(8).padStart(3, '0'); }).join(''); this.p.c.push(`BT /${f} ${size} Tf ${this.col(col)} rg ${x.toFixed(2)} ${(this.H - y).toFixed(2)} Td (${b}) Tj ET`);
  }
  drawn(s, x, y, size, f, col) { const c = document.createElement('canvas'), g = c.getContext('2d'), k = 4, font = `${f === 'B' ? 'bold ' : ''}${size * k}px sans-serif`; g.font = font; c.width = Math.ceil(g.measureText(s).width) + 4; c.height = Math.ceil(size * k * 1.5); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.font = font; g.fillStyle = col; g.fillText(s, 2, size * k * 1.1); const key = 't' + this.imgs.size; this.imgs.set(key, { w: c.width, h: c.height, d: Uint8Array.from(atob(c.toDataURL('image/jpeg', .9).split(',')[1]), q => q.charCodeAt(0)) }); this.image(key, x, y - size * 1.1, Math.min(c.width / k, this.W - 36 - x), size * 1.5); }
  image(key, x, y, w, h) { if (!this.imgs.has(key)) return; this.p.im.add(key); this.p.c.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(this.H - y - h).toFixed(2)} cm /I${[...this.imgs.keys()].indexOf(key)} Do Q`); }
  blob(title) {
    const enc = new TextEncoder(), parts = [], off = []; let at = 0; const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); at += b.length; }, obj = (n, head, stream) => { off[n] = at; push(`${n} 0 obj\n${head}`); if (stream) { push('\nstream\n'); push(stream); push('\nendstream'); } push('\nendobj\n'); };
    push('%PDF-1.4\n'); push(new Uint8Array([37, 226, 227, 207, 211, 10])); const K = [...this.imgs.keys()], I = 7, P = I + K.length, hex = [...title].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
    obj(1, '<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) >>'); obj(2, `<< /Type /Pages /Count ${this.pages.length} /Kids [${this.pages.map((_, i) => `${P + i * 2} 0 R`).join(' ')}] >>`);
    [['H', 'Helvetica'], ['B', 'Helvetica-Bold'], ['T', 'Times-Roman']].forEach(([, n], i) => obj(3 + i, `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`)); obj(6, `<< /Title <FEFF${hex}> >>`);
    K.forEach((k, i) => { const m = this.imgs.get(k); obj(I + i, `<< /Type /XObject /Subtype /Image /Width ${m.w} /Height ${m.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${m.d.length} >>`, m.d); });
    this.pages.forEach((p, i) => { const s = enc.encode(p.c.join('\n')); obj(P + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Contents ${P + i * 2 + 1} 0 R /Resources << /Font << /H 3 0 R /B 4 0 R /T 5 0 R >> /XObject << ${[...p.im].map(k => `/I${K.indexOf(k)} ${I + K.indexOf(k)} 0 R`).join(' ')} >> >> >>`); obj(P + i * 2 + 1, `<< /Length ${s.length} >>`, s); });
    const n = off.length, x = at; push(`xref\n0 ${n}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${n} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new Blob(parts, { type: 'application/pdf' });
  }
}
const SOFT = '#f4f2ef';
// a picture placed whole on a pale card. Photos fill the card edge to edge where the shape is close.
async function pdfPic(url, w, h, photo) {
  const r = await fetch(url); if (!r.ok) throw new Error('picture'); const u = URL.createObjectURL(await r.blob()), im = new Image(); im.src = u; try { await im.decode(); } finally { setTimeout(() => URL.revokeObjectURL(u), 1e3); }
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; g.fillStyle = SOFT; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; const pad = photo ? 0 : .06, fit = Math.min(w * (1 - pad * 2) / im.width, h * (1 - pad * 2) / im.height), fill = Math.max(w / im.width, h / im.height), k = photo && fill / fit < 1.12 ? fill : fit; g.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k);
  const b = await new Promise(o => c.toBlob(o, 'image/jpeg', .86)); return { w, h, d: new Uint8Array(await b.arrayBuffer()) };
}
const cap1 = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
// what to look for, as label and text
function pdfFacts(i, days, real, photo) {
  const plain = !i.pattern || /^plain$/i.test(i.pattern.trim()), f = famOf(i), like = real().filter(o => o.id !== i.id && o.cat === i.cat && secOf(o) === secOf(i) && o.type === i.type && famOf(o) === f).length;
  return [['Colour', cap1(i.colour)], ['Made of', cap1(i.fabric)], ['Details', plain ? 'Plain, no pattern' : cap1(i.pattern)], ['Fastens', { zip: 'With a zip', buttons: 'With buttons' }[i.front] || ''], ['Brand', i.brand], ['Size', i.size], ['For', days.join(', ')], ['Take care', f && like ? `There ${like === 1 ? 'is 1 other' : `are ${like} others`} like this in ${fword(f)}, so ${photo ? 'match it to the photo' : 'check the details'}` : '']].filter(x => x[1]);
}
// A = the app's own helpers, which live inside app.js
async function tripPdf(t, say, A) {
  const { qty, tripPieces, extraText, nice, mainOf, mine, shopSrc, sort, get, real } = A;
  const d = new Pdf(), M = 36, R = d.W - M, P = t.packed || {}, nil = !t.days.length, on = k => qty(t, k), left = k => on(k) && !P[k], G0 = SECTIONS.map(([c, name]) => [name, tripPieces(t).filter(i => secOf(i) === c && on(i.id))]), some = G0.some(g => g[1].some(i => left(i.id))) || t.extras.some((_, i) => left('x' + i));
  const G = G0.map(([n, L]) => [n, some ? L.filter(i => left(i.id)) : L]).filter(g => g[1].length), X = t.extras.map((x, i) => [i, extraText(t, i)]).filter(([i]) => some ? left('x' + i) : on('x' + i)), pieces = G.flatMap(g => g[1]), when = `${nice(t.from)}${t.to !== t.from ? ' to ' + nice(t.to) : ''}`, grey = '#5f5b57';
  const own = i => i.example ? '' : mainOf(i) || mine(i)[0] || '', inDays = [...new Set(t.days.flatMap(x => x.ids))].map(get).filter(i => i && on(i.id)), jobs = [...new Set([...pieces, ...inDays])].flatMap(i => [['n' + i.id, shopSrc(i), 0], ...(own(i) && pieces.includes(i) ? [['o' + i.id, '/_blob/' + own(i), 1]] : [])]); let done = 0, failed = 0;
  const work = async () => { for (let j; (j = jobs.shift());) { try { d.imgs.set(j[0], await pdfPic(j[1], 480, 640, j[2])); } catch (e) { failed++; } say(`Adding picture ${++done}`); } }; await Promise.all([work(), work(), work()]);
  let y = 0; const page = () => { d.add(); d.text(`Packing list for ${t.place}`, M, 30, 9, { col: grey }); const s = 'Left: clean picture. Right: photo of the real thing.'; d.text(s, R - d.width(s, 9), 30, 9, { col: grey }); y = 48; }, need = h => { if (y + h > d.H - 40) page(); }, lines = (s, x, w, size, o = {}) => { for (const l of d.wrap(s, w, size, o.f)) { y += size * 1.32; d.text(l, x, y, size, o); } };
  // first page: what this is, then the outfits so pieces can be kept together
  y = 66; d.text(`Packing list for ${t.place}`, M, y, 30, { f: 'T' }); y += 22; d.text(`${when}. ${t.bag}.${t.weather ? ` ${t.weather.low} to ${t.weather.high}°C.` : ''}`, M, y, 11, { col: grey }); y += 18;
  d.rect(M, y, R - M, 80, SOFT); const y0 = y; y += 7; lines(`${pieces.length} piece${pieces.length === 1 ? '' : 's'} to pack${X.length ? `, plus ${X.length} other thing${X.length === 1 ? '' : 's'} at the end` : ''}. ${pieces.every(i => d.imgs.has('o' + i.id)) ? 'Every piece has' : 'Most pieces have'} two pictures.`, M + 14, R - M - 28, 11, { f: 'B' }); lines('The left one is a clean picture that shows the shape and details. The right one is a photo of the real thing at home, so match that one. Room light can change a colour in the photo, so go by the shape and details too.', M + 14, R - M - 28, 10.5); y = y0 + 80 + 30;
  if (!nil) {
    d.text('What goes together', M, y, 18, { f: 'T' }); y += 14;
    for (const x of t.days) { const L = sort(x.ids).filter(i => on(i.id)); if (!L.length) continue; const N = Math.max(7, Math.min(9, L.length)), gap = 10, w = (R - M - gap * (N - 1)) / N, ih = w * 4 / 3;
      for (let r = 0; r < L.length; r += N) { const row = L.slice(r, r + N), caps = row.map(i => d.wrap(i.name, w, 8).slice(0, 4)), h = ih + Math.max(...caps.map(c => c.length)) * 10; need(h + 34); if (!r) { y += 16; d.text(nice(x.date), M, y, 12, { f: 'B' }); y += 8; } row.forEach((i, n) => { const X0 = M + n * (w + gap); if (d.imgs.has('n' + i.id)) d.image('n' + i.id, X0, y, w, ih); else d.rect(X0, y, w, ih, SOFT); caps[n].forEach((c, k) => d.text(c, X0, y + ih + 10 + k * 10, 8, { col: grey })); }); y += h + 12; } }
  }
  if (pieces.length) page(); const PW = 120, PH = 160;
  G.forEach(([name, L], gi) => L.forEach((i, n) => {
    const head = n ? 0 : 30; need(PH + 14 + head); if (!n) { y += gi && y > 60 ? 18 : 14; d.text(name, M, y, 18, { f: 'T' }); y += 12; } const top = y, x2 = M + PW + 8, tx = x2 + PW + 16, tw = R - tx;
    d.imgs.has('n' + i.id) ? d.image('n' + i.id, M, top, PW, PH) : d.rect(M, top, PW, PH, SOFT);
    if (d.imgs.has('o' + i.id)) d.image('o' + i.id, x2, top, PW, PH); else { d.rect(x2, top, PW, PH, SOFT); y = top + 48; lines('No photo of the real one.', x2 + 12, PW - 24, 10, { f: 'B' }); y += 2; lines('Go by the picture on the left and the details.', x2 + 12, PW - 24, 10, { col: grey }); }
    d.box(tx, top + 1, 14, 14); y = top - 3; const q = on(i.id); for (const l of d.wrap(i.name + (q > 1 ? `, pack ${q}` : ''), tw - 24, 13, 'B')) { y += 16; d.text(l, tx + 24, y, 13, { f: 'B' }); } y += 5;
    const hex = cols([i])[0], days = t.days.filter(z => z.ids.includes(i.id)).map(z => nice(z.date)); if (t.workouts.some(z => z.ids.includes(i.id))) days.push('workouts');
    for (const [k, v] of pdfFacts(i, days, real, d.imgs.has('o' + i.id))) { const sw = k === 'Colour' && hex ? 15 : 0, ls = d.wrap(v, tw - 62 - sw, 11); if (y + ls.length * 14 > top + PH + 3) break; y += 14; d.text(k, tx, y, 11, { col: grey }); if (sw) { d.rect(tx + 62, y - 8.5, 10, 10, hex); d.box(tx + 62, y - 8.5, 10, 10, '#b9b4ae', .5); } ls.forEach((l, m) => { if (m) y += 14; d.text(l, tx + 62 + sw, y, 11); }); }
    y = top + PH + 14;
  }));
  if (X.length) { need(70); y += 18; d.text('Everything else', M, y, 18, { f: 'T' }); y += 16; const cw = (R - M - 24) / 2; for (let n = 0; n < X.length; n += 2) { const two = X.slice(n, n + 2).map(x => d.wrap(x[1], cw - 24, 11)), h = Math.max(...two.map(l => l.length)) * 14 + 10; need(h); two.forEach((l, c) => { const x0 = M + c * (cw + 24); d.box(x0, y, 12, 12); l.forEach((s, m) => d.text(s, x0 + 22, y + 10 + m * 14, 11)); }); y += h; } }
  d.pages.forEach((p, n) => { d.p = p; const s = `${n + 1} of ${d.pages.length}`; d.text(s, R - d.width(s, 9), d.H - 22, 9, { col: grey }); });
  return { blob: d.blob(`Packing list for ${t.place}`), failed, pages: d.pages.length };
}
