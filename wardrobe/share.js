// Pictures of an outfit, made on the phone. No storage, no app code: pieces are { name, src, cat }, and src is anything an <img> can load, blob: URLs too.
// outfitPicture(o) -> a JPEG Blob to send to a friend.   o = { title, line, pieces, model (canvas or image, optional), foot, serif, sans, ink, mute, paper, soft }
// piecesPicture(o) -> a JPEG Blob with every piece numbered, to give to an image tool.   o = { pieces, sans }
// tryOnPrompt(o)   -> the words that go with it.   o = { pieces, extra: ['more rules'] }
const Share = (() => {
  const ORD = ['outer', 'mid', 'full', 'onepiece', 'top', 'bottom', 'scarf', 'shoes', 'bag', 'accessory', 'extra'], sorted = P => P.map((p, n) => [p, n]).sort((a, b) => (ORD.indexOf(a[0].cat) + 99) % 99 - (ORD.indexOf(b[0].cat) + 99) % 99 || a[1] - b[1]).map(x => x[0]);
  const load = s => new Promise(ok => { if (typeof s !== 'string') return ok(s || null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
  const size = i => [i.naturalWidth || i.width, i.naturalHeight || i.height];
  const fit = (x, i, l, t, w, h) => { const [a, b] = size(i), k = Math.min(w / a, h / b); x.drawImage(i, l + (w - a * k) / 2, t + (h - b * k) / 2, a * k, b * k); };
  const cover = (x, i, l, t, w, h) => { const [a, b] = size(i), k = Math.max(w / a, h / b), sw = w / k, sh = h / k; x.drawImage(i, (a - sw) / 2, (b - sh) / 2, sw, sh, l, t, w, h); };
  const wrap = (x, s, w, max) => { const L = []; let q = ''; for (const v of String(s).split(/\s+/)) { if (q && x.measureText(q + ' ' + v).width > w) { L.push(q); q = v; } else q = q ? q + ' ' + v : v; } if (q) L.push(q); if (L.length > max) { L.length = max; while (x.measureText(L[max - 1] + '…').width > w) L[max - 1] = L[max - 1].slice(0, -1); L[max - 1] += '…'; } return L; };
  const blank = (w, h, c) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, w, h); x.textBaseline = 'alphabetic'; return [k, x]; };
  const D = { serif: 'Georgia, serif', sans: 'system-ui, sans-serif', ink: '#141414', mute: '#6b6866', paper: '#ffffff', soft: '#f5f4f3' };
  async function outfitPicture(o) {
    o = { ...D, ...o }; await document.fonts?.ready; const P = sorted(o.pieces), I = await Promise.all(P.map(p => load(p.src))), W = 1080, M = 60, [k, x] = blank(W, 1350, o.paper);
    x.fillStyle = o.ink; x.font = `400 56px ${o.serif}`; const T = wrap(x, o.title || 'Outfit', W - M * 2, 2); T.forEach((s, n) => x.fillText(s, M, M + 52 + n * 62)); let y = M + 52 + (T.length - 1) * 62;
    if (o.line) { x.font = `400 27px ${o.sans}`; x.fillStyle = o.mute; wrap(x, o.line, W - M * 2, 2).forEach((s, n) => { y += n ? 38 : 50; x.fillText(s, M, y); }); }
    y += 40; const H = 1350 - y - M - (o.foot ? 34 : 0), left = o.model ? 520 : 0, gx = o.model ? M + left + 30 : M, gw = W - M - gx, cols = P.length > 8 ? 3 : o.model ? P.length > 4 ? 2 : 1 : P.length > 4 ? 3 : 2, rows = Math.ceil(P.length / cols), g = 16, cw = (gw - g * (cols - 1)) / cols, ch = (H - g * (rows - 1)) / rows;
    if (o.model) { x.fillStyle = o.soft; x.fillRect(M, y, left, H); x.save(); x.beginPath(); x.rect(M, y, left, H); x.clip(); if (o.photo) cover(x, o.model, M, y, left, H); else { const [a, b] = size(o.model); x.drawImage(o.model, 0, 0, 1, b, M, y, left, H); fit(x, o.model, M, y, left, H); } x.restore(); }
    P.forEach((p, n) => { const cx = gx + n % cols * (cw + g), cy = y + Math.floor(n / cols) * (ch + g), two = cols === 1; x.fillStyle = o.soft; x.fillRect(cx, cy, cw, ch); x.font = `400 ${two ? 25 : 20}px ${o.sans}`;
      if (two) { const iw = cw * .46; if (I[n]) fit(x, I[n], cx + 14, cy + 14, iw - 20, ch - 28); const L = wrap(x, p.name, cw - iw - 24, 5); x.fillStyle = o.ink; L.forEach((s, m) => x.fillText(s, cx + iw + 6, cy + ch / 2 - (L.length - 1) * 16 + 8 + m * 32)); }
      else { const L = wrap(x, p.name, cw - 24, 2), th = L.length * 25 + 12; if (I[n]) fit(x, I[n], cx + 12, cy + 12, cw - 24, ch - th - 24); x.fillStyle = o.ink; L.forEach((s, m) => x.fillText(s, cx + 12, cy + ch - th + 16 + m * 25)); } });
    if (o.foot) { x.font = `400 22px ${o.sans}`; x.fillStyle = o.mute; x.fillText(o.foot, M, 1350 - 38); }
    return toFile(k);
  }
  async function piecesPicture(o) {
    o = { ...D, ...o }; const P = sorted(o.pieces), I = await Promise.all(P.map(p => load(p.src))), cols = P.length < 3 ? P.length : P.length < 5 ? 2 : 3, rows = Math.ceil(P.length / cols), c = 640, h = 760, [k, x] = blank(cols * c, rows * h, '#ffffff');
    P.forEach((p, n) => { const l = n % cols * c, t = Math.floor(n / cols) * h; x.strokeStyle = '#dddddd'; x.strokeRect(l + .5, t + .5, c - 1, h - 1); if (I[n]) fit(x, I[n], l + 40, t + 80, c - 80, h - 120); x.fillStyle = '#141414'; x.font = `500 44px ${o.sans}`; x.fillText(String(n + 1), l + 26, t + 56); }); return toFile(k);
  }
  const tryOnPrompt = o => { const P = sorted(o.pieces); return `I've attached two pictures. One is a full-length photo of me. The other shows ${P.length} numbered pieces of my own clothing on white.

Make one realistic full-length photo of me wearing all of these together:
${P.map((p, n) => `${n + 1}. ${p.name}`).join('\n')}

- Keep my face, hair, body shape, height, skin tone, pose and the background exactly as they are.
- Copy each piece's real colour, length, fit, fabric and details from its picture. Keep logos exactly as they are, and don't add anything that isn't in the picture.
- Layer them the way they would really be worn, with natural drape, folds and shadows.
- Show me from head to shoes, with nothing cropped.
- Leave the numbers out of the photo.${(o.extra || []).map(s => `\n- ${s}`).join('')}`; };
  const toFile = (k, type = 'image/jpeg', q = .9) => new Promise((ok, no) => k.toBlob(b => b ? ok(b) : no(Error('encode')), type, q));
  return { outfitPicture, piecesPicture, tryOnPrompt };
})();
