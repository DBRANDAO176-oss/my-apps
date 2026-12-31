// A copy of the wardrobe as one .zip: data.json, then every picture. Made in one app and loaded in the other, and used as the backup.
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; t[n] = c >>> 0; } return b => { let c = ~0; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; }; })();
class Zip { // stored, not squeezed: pictures are already small. Parts stay separate so a phone never holds the whole file twice
  constructor() { this.parts = []; this.dir = []; this.at = 0; }
  add(name, u8) {
    const n = new TextEncoder().encode(name), crc = CRC(u8), head = (sig, extra) => { const h = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const u4 = v => { h.setUint32(o, v, true); o += 4; }, u2 = v => { h.setUint16(o, v, true); o += 2; }; u4(sig); if (extra) u2(20); u2(20); u2(0x800); u2(0); u2(0); u2(0x5c21); u4(crc); u4(u8.length); u4(u8.length); u2(n.length); u2(0); if (extra) { u2(0); u2(0); u2(0); u4(0); u4(this.at); } return new Uint8Array(h.buffer); };
    this.dir.push(head(0x02014b50, true), n); this.parts.push(head(0x04034b50), n, new Blob([u8])); this.at += 30 + n.length + u8.length; this.n = (this.n || 0) + 1;
  }
  blob() { const size = this.dir.reduce((s, d) => s + d.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.n, true); e.setUint16(10, this.n, true); e.setUint32(12, size, true); e.setUint32(16, this.at, true); return new Blob([...this.parts, ...this.dir, new Uint8Array(e.buffer)], { type: 'application/zip' }); }
}
async function readZip(file) { // [{ name, blob() }], for zips this file made
  const view = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer()), tail = await view(Math.max(0, file.size - 66000), file.size); let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('notzip');
  const n = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), from = tail.getUint32(e + 16, true), d = await view(from, from + size), out = []; let o = 0;
  for (let i = 0; i < n; i++) { if (d.getUint16(o + 10, true)) throw Error('squeezed'); const len = d.getUint32(o + 24, true), nl = d.getUint16(o + 28, true), at = d.getUint32(o + 42, true), name = new TextDecoder().decode(new Uint8Array(d.buffer, o + 46, nl)); out.push({ name, len, async blob() { const h = await view(at + 26, at + 30), s = at + 30 + h.getUint16(0, true) + h.getUint16(2, true); return file.slice(s, s + len); } }); o += 46 + nl + d.getUint16(o + 30, true) + d.getUint16(o + 32, true); }
  return out;
}
// every saved picture a document points at
const idsIn = o => new Set(JSON.stringify(o).match(/\b(?:[0-9a-f]{32}|p[0-9a-z]{12,})\b/g) || []);
// data = { items: {id: doc}, ... }. site = the app's own pictures to carry along. small = leave the original photos out
async function makeCopy(data, { say, small, site = [] }) {
  const D = JSON.parse(JSON.stringify(data)); for (const i of Object.values(D.items)) { delete i.prev; delete i.flat; }
  const shots = new Set(Object.values(D.items).flatMap(i => [i.raw, ...(i.photos || []).map(p => p.id)]).filter(Boolean)), look = new Set(Object.values(D.items).flatMap(i => [i.img, i.wear, i.main]).filter(Boolean)); for (const x of D.meta?.inbox?.list || []) shots.add(x.id);
  const all = [...new Set([...look, ...shots, ...idsIn({ meta: D.meta })])].filter(k => !small || look.has(k) || !shots.has(k)), z = new Zip(), types = {}; let done = 0, lost = 0;
  const jobs = [...all.map(k => [k, '/_blob/' + k]), ...site.map(u => [u, u])];
  for (const [k, url] of jobs) {
    try {
      const r = await fetch(url); if (!r.ok) throw Error(r.status); let b = await r.blob();
      if (shots.has(k) && !look.has(k) && b.size > 160e3) { const u = URL.createObjectURL(b), im = new Image(); im.src = u; try { await im.decode(); const f = Math.min(1, 1200 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * f; c.height = im.naturalHeight * f; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const s = await new Promise(o => c.toBlob(o, 'image/jpeg', .82)); if (s && s.size < b.size) b = s; c.width = c.height = 0; } catch (e) {} finally { URL.revokeObjectURL(u); } }
      types[k] = b.type; z.add('pictures/' + k.replace(/\//g, '~') + (/\.\w+$/.test(k) ? '' : '.' + (b.type.split('/')[1] || 'bin').replace('jpeg', 'jpg')), new Uint8Array(await b.arrayBuffer()));
    } catch (e) { lost++; }
    if (!(++done % 5) || done === jobs.length) say(`Adding picture ${done} of ${jobs.length}`);
  }
  if (lost > jobs.length / 10) throw Error('pictures'); // a copy with holes is worse than none
  z.add('data.json', new TextEncoder().encode(JSON.stringify({ app: 'wardrobe', v: 1, at: Date.now(), small: !!small, types, data: D })));
  return { blob: z.blob(), lost, n: jobs.length };
}
