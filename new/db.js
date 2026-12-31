// Everything lives in this browser on this phone. Pictures are kept as files beside the records.
const DB = (() => {
  const STORES = ['items', 'looks', 'ideas', 'wears', 'trips', 'meta', 'blobs']; let mem = null;
  const open = new Promise((ok, no) => { let q; try { q = indexedDB.open('wardrobe-new', 1); } catch (e) { return no(e); } q.onupgradeneeded = () => { for (const s of STORES) if (!q.result.objectStoreNames.contains(s)) q.result.createObjectStore(s, { keyPath: 'id' }); }; q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(Error('blocked')); }).catch(e => { console.warn('No storage here', e); mem = Object.fromEntries(STORES.map(s => [s, new Map()])); return null; });
  const run = async (stores, mode, f) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction(stores, mode); let r; t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || Error('storage')); r = f(t); }); };
  return {
    STORES, temporary: () => open.then(() => !!mem),
    all: async s => { await open; return mem ? [...mem[s].values()] : run([s], 'readonly', t => t.objectStore(s).getAll()); },
    keys: async s => { await open; return mem ? [...mem[s].keys()] : run([s], 'readonly', t => t.objectStore(s).getAllKeys()); },
    get: async (s, id) => { await open; return mem ? mem[s].get(id) : run([s], 'readonly', t => t.objectStore(s).get(id)); },
    put: async (s, o) => { await open; if (mem) return void mem[s].set(o.id, o); await run([s], 'readwrite', t => t.objectStore(s).put(o)); },
    del: async (s, id) => { await open; if (mem) return void mem[s].delete(id); await run([s], 'readwrite', t => t.objectStore(s).delete(id)); },
    many: async (s, L) => { await open; if (mem) return void L.forEach(o => mem[s].set(o.id, o)); await run([s], 'readwrite', t => { for (const o of L) t.objectStore(s).put(o); }); },
    clear: async s => { await open; if (mem) return void mem[s].clear(); await run([s], 'readwrite', t => t.objectStore(s).clear()); }
  };
})();
