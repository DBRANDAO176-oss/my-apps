// The Home Screen version. Stands in for what the Claude app provides (saved data, pictures, file saving) using this phone's own storage,
// so app.js runs unchanged with no internet. Asking Claude isn't available here, and the app falls back to its built-in picker.
window.LOCAL = (() => {
  const open = new Promise((ok, no) => { const r = indexedDB.open('wardrobe-mine', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('pics'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (stores, mode, f) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction(stores, mode); let out; t.oncomplete = () => ok(out?.result ?? out); t.onerror = t.onabort = () => no(t.error?.name === 'QuotaExceededError' ? { code: 'quota_exceeded' } : t.error || Error('storage')); out = f(t); }); };
  const mem = {}, subs = {}, clone = o => JSON.parse(JSON.stringify(o));
  const ready = tx(['docs'], 'readonly', t => { const s = t.objectStore('docs'); s.openCursor().onsuccess = e => { const c = e.target.result; if (!c) return; mem[c.key] = c.value; c.continue(); }; });
  // mem = 'items/id' -> { d: the document, c: 1 if changed on this phone since the last copy }
  const snap = col => { const docs = Object.keys(mem).filter(k => k.startsWith(col + '/') && !mem[k].gone).map(k => ({ id: k.slice(col.length + 1), exists: true, data: () => clone(mem[k].d) })); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } }; };
  const fire = col => setTimeout(() => (subs[col] || []).forEach(f => f(snap(col))));
  const write = async (k, v) => { await ready; if (v) mem[k] = v; else delete mem[k]; await tx(['docs'], 'readwrite', t => { v ? t.objectStore('docs').put(v, k) : t.objectStore('docs').delete(k); }); fire(k.split('/')[0]); };
  const doc = k => ({ id: k.split('/').pop(), path: k, get: async () => { await ready; const m = mem[k]; return { id: k.split('/').pop(), exists: !!m && !m.gone, data: () => m && !m.gone ? clone(m.d) : undefined, metadata: { fromCache: false } }; }, set: d => write(k, { d: clone(d), c: 1 }), update: async d => { await ready; return write(k, { d: { ...mem[k]?.d, ...clone(d) }, c: 1 }); }, delete: () => write(k, { d: null, c: 1, gone: 1 }) });
  const db = { doc, collection: col => ({ path: col, doc: id => doc(col + '/' + id), get: async () => { await ready; return snap(col); }, onSnapshot(f) { (subs[col] ||= []).push(f); ready.then(() => f(snap(col))); return () => { subs[col] = subs[col].filter(x => x !== f); }; } }) };
  const putPic = (id, buf, type) => tx(['pics'], 'readwrite', t => { t.objectStore('pics').put({ buf, type }, id); });
  const assets = { upload: async b => { const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10).padEnd(8, '0'); await putPic(id, await b.arrayBuffer(), b.type); return { id, url: '/_blob/' + id, sizeBytes: b.size, contentType: b.type }; }, delete: id => tx(['pics'], 'readwrite', t => { t.objectStore('pics').delete(id); }) };
  // iPhones only open the share sheet straight from a tap, so a finished file waits behind a button
  const downloads = { save: ({ filename, data }) => new Promise((ok, no) => {
    const f = new File([data], filename, { type: data.type || { pdf: 'application/pdf', zip: 'application/zip', jpg: 'image/jpeg' }[filename.split('.').pop()] || '' }), b = document.createElement('div'); b.className = 'lsave'; b.setAttribute('role', 'dialog'); b.innerHTML = '<p></p><button class="go">Save it</button><button class="link">Not now</button>'; b.firstChild.textContent = `${filename} is ready.`; (document.querySelector('dialog[open]') || document.body).append(b); const [yes, nope] = b.querySelectorAll('button'), end = () => b.remove(); yes.focus();
    yes.onclick = async () => { if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [f] }); end(); return ok({ status: 'saved' }); } catch (e) { if (e.name === 'AbortError') return; } } const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); end(); ok({ status: 'saved' }); };
    nope.onclick = () => { end(); no({ code: 'declined' }); };
  }) };
  window.claude = { use: async n => ({ db, assets, downloads })[n] || null };

  // Loading a copy. keep = leave anything changed on this phone as it is. Pictures go in first, so a stop half way changes no clothes.
  async function load(file, { keep, say }) {
    const Z = await readZip(file), dj = Z.find(z => z.name === 'data.json'); if (!dj) throw Error('notcopy'); const j = JSON.parse(await (await dj.blob()).text()); if (j.app !== 'wardrobe' || !j.data?.items) throw Error('notcopy'); await ready;
    const pics = Z.filter(z => z.name.startsWith('pictures/')); let n = 0;
    for (const z of pics) { let id = z.name.slice(9).replace(/~/g, '/'); if (!id.includes('/')) id = id.replace(/\..*$/, ''); await putPic(id, await (await z.blob()).arrayBuffer(), j.types[id] || 'image/webp'); if (!(++n % 5) || n === pics.length) say(`Saving picture ${n} of ${pics.length}`); }
    const next = {}; for (const [c, o] of Object.entries(j.data)) if (o && typeof o === 'object') for (const [id, d] of Object.entries(o)) next[c + '/' + id] = { d, c: 0 };
    let kept = 0; if (keep) for (const k in mem) if (mem[k].c) { next[k] = mem[k]; kept++; }
    await tx(['docs'], 'readwrite', t => { const s = t.objectStore('docs'); s.clear(); for (const k in next) s.put(next[k], k); s.put({ d: { at: j.at, loaded: Date.now(), small: j.small }, c: 0 }, 'local/copy'); });
    for (const k in mem) delete mem[k]; Object.assign(mem, next); mem['local/copy'] = { d: { at: j.at, loaded: Date.now(), small: j.small }, c: 0 }; Object.keys(subs).forEach(fire); return { items: Object.keys(j.data.items).length, kept };
  }
  // the photo studio (about 60 MB) is fetched once, in the background, so new clothes can be cut out offline
  const STUDIO = ['vendor/ort-wasm-simd.wasm', 'vendor/u2netp.onnx', 'vendor/silueta.onnx'];
  const studioHas = async () => { try { const c = await caches.open('wm-studio-1'); for (const u of STUDIO) if (!await c.match(u)) return false; return true; } catch (e) { return false; } };
  const studioGet = async () => { const c = await caches.open('wm-studio-1'); for (const u of STUDIO) if (!await c.match(u)) { const r = await fetch(u); if (!r.ok) throw Error('studio'); await c.put(u, r); } };
  const home = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  // The app itself (about 1 MB) is saved first and checked, before anything bigger. off.state: saving, ok or failed. The bar at the top says which.
  const off = { state: 'saving' }, saved = async () => { const N = (await caches.keys()).filter(k => k.startsWith('wm-app-')); for (const k of N) if (await (await caches.open(k)).match('all-saved')) return true; return false; };
  const tell = (state, was) => { off.state = state; const b = document.getElementById('offBar'); if (!b) return; const T = { saving: 'Saving the app to this phone. Keep it open.', ok: 'Ready. My wardrobe now opens without internet.', failed: "The app isn't saved to this phone yet." }; document.querySelectorAll('.offs').forEach(e => e.textContent = T[state]); if (was) return; b.textContent = T[state]; b.hidden = false; if (state === 'failed') { const t = document.createElement('button'); t.textContent = 'Try again'; t.onclick = () => save(); b.append(t); } if (state === 'ok') setTimeout(() => b.hidden = true, 12000); };
  async function save() {
    if (!('serviceWorker' in navigator)) return tell('failed'); const had = await saved().catch(() => false); if (had && navigator.serviceWorker.controller) tell('ok', true); else tell('saving');
    try {
      const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); if (had) { if (off.state !== 'ok') tell('ok', true); r.update().catch(() => {}); return; } // looks for a newer version each time it opens with internet
      for (let t = Date.now(); !(r.active && await saved());) { if (!r.installing && !r.waiting && !r.active || Date.now() - t > 9e4) throw Error('sw'); await new Promise(o => setTimeout(o, 300)); } tell('ok');
    } catch (e) { tell(had ? 'ok' : 'failed', had); }
  }
  const sw = document.readyState === 'loading' ? new Promise(o => addEventListener('DOMContentLoaded', () => save().then(o))) : save(); addEventListener('online', () => { if (off.state === 'failed') save(); });
  const persist = () => navigator.storage?.persist?.().catch(() => false);
  return { ready, load, studioHas, studioGet, sw, off, persist, changed: () => Object.values(mem).filter(m => m.c).length, info: () => mem['local/copy']?.d, home, cols: () => { const o = {}; for (const k in mem) if (!mem[k].gone && !k.startsWith('local/')) { const [c, ...r] = k.split('/'); (o[c] ||= {})[r.join('/')] = clone(mem[k].d); } return o; } };
})();
