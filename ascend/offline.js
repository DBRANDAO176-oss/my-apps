// Saves the app for offline use, and shows how to add it to the Home Screen.
(() => {
  const bar = document.getElementById('bar'), ios = /iPhone|iPad/.test(navigator.userAgent);
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const show = (text, ms) => { bar.textContent = text; bar.hidden = false; if (ms) setTimeout(() => { bar.hidden = true; }, ms); };
  if (ios && !installed) {
    const el = document.getElementById('install'); el.hidden = false;
    document.getElementById('here').onclick = () => { el.hidden = true; };
  }
  navigator.storage?.persist?.().catch(() => {});
  if (!('serviceWorker' in navigator)) return;
  const visible = installed || !ios;   // in Safari on iPhone the install steps show instead
  let told = false; try { told = !!localStorage.getItem('ascend.offline'); } catch {}
  const say = (text, ms) => { if (visible && !told) show(text, ms); };
  const saved = async () => {
    for (const k of await caches.keys()) if (k.startsWith('ascend-') && await (await caches.open(k)).match('app.js')) return true;
    return false;
  };
  // Settles when this version is saved, and fails if the download fails. navigator.serviceWorker.ready would wait forever.
  const done = reg => new Promise((ok, no) => {
    const w = reg.installing;
    if (!w) return reg.active || reg.waiting ? ok() : no();
    w.addEventListener('statechange', () => {
      if (w.state === 'activated') ok(); else if (w.state === 'redundant') reg.active ? ok() : no();
    });
  });
  say('Saving ASCEND to this phone. Keep it open…');
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(done).then(saved).then(ok => {
    if (!ok) throw 0;
    if (!visible || told) return;
    say('Ready. ASCEND now opens without internet.', 6000);
    try { localStorage.setItem('ascend.offline', '1'); } catch {}
  }).catch(() => say('Not saved for offline yet. Close ASCEND and open it again with internet.', 10000));
})();
