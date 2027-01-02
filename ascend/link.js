// Links ASCEND to the Home Screen widget through the person's own Google Sheet.
// Their private link is typed in on the phone and kept there. It is never part of these files.
(() => {
  const KEY = 'ascend.sheetlink', GOOD = /^https:\/\/script\.google\.com\/(a\/)?macros\/(([\w.-]+\/)?s)\/[\w-]{20,}\/exec$/;
  const read = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
  async function call(url, body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
    try {
      // Plain text keeps this a simple request, which is the only kind a Google script answers.
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: stop.signal });
      const d = await r.json();
      if (!d || d.ok !== true) throw new Error(d?.error || 'unexpected answer');
      return d;
    } finally { clearTimeout(timer); }
  }
  globalThis.ascendLink = () => {
    const url = read(); if (!url) return undefined;
    return { settled: Promise.resolve(true), async callTool(_, tool, a) {
      if (tool === 'get_values') return { payload: { range: a.range, values: (await call(url, { op: 'taps', from: Number(/^Taps!A(\d+):/.exec(a.range)[1]), to: Number(/:E(\d+)$/.exec(a.range)[1]) })).values } };
      await call(url, { op: 'save', value: a.values[0][0] }); return { payload: {} };
    } };
  };
  globalThis.ascendConnect = () => {
    const el = document.createElement('div'); el.id = 'link'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Connect my widget');
    el.innerHTML = '<div><h2>Connect my widget</h2><p>Paste the web app link that Google gave you. It stays on this phone, so keep it to yourself.</p><input type="url" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Web app link" placeholder="https://script.google.com/…/exec"><p role="status"></p><button class="go">Connect</button><button class="no">Cancel</button></div>';
    const q = s => el.querySelector(s), box = q('input'), say = q('[role=status]'), go = q('.go');
    q('.no').onclick = () => el.remove();
    go.onclick = async () => {
      const url = box.value.trim();
      if (!GOOD.test(url)) { say.textContent = 'That link doesn’t look right. It should start with https://script.google.com and end with /exec.'; return; }
      go.disabled = true; say.textContent = 'Checking…';
      try { await call(url, { op: 'taps', from: 1, to: 1 }); localStorage.setItem(KEY, url); localStorage.removeItem('ascend.link'); say.textContent = 'Connected. Reopening ASCEND…'; setTimeout(() => location.reload(), 900); }
      catch { go.disabled = false; say.textContent = 'No answer from that link. Check you have signal, and that “Who has access” is set to Anyone in Google.'; }
    };
    document.body.appendChild(el); box.focus();
  };
})();
