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
  let first = true; try { first = !localStorage.getItem('ascend.offline'); } catch {}
  if (first && (installed || !ios)) show('Saving ASCEND to this phone…');
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then(() => {
    if (!first) return;
    try { localStorage.setItem('ascend.offline', '1'); } catch {}
    if (installed || !ios) show('Ready. ASCEND now opens without internet.', 6000);
  }).catch(() => { if (first && (installed || !ios)) show('Not saved for offline yet. Open ASCEND again with internet.', 8000); });
})();
