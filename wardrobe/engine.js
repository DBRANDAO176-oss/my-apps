// Colour theory and the offline outfit picker.
const CATS = [['outer', 'Coats and jackets'], ['mid', 'Knitwear and layers'], ['top', 'Tops'], ['onepiece', 'Thobes and one-pieces'], ['bottom', 'Bottoms'], ['shoes', 'Shoes'], ['accessory', 'Accessories']];
const SLOT = { outer: 'Outer', mid: 'Layer', top: 'Top', onepiece: 'Thobe or one-piece', bottom: 'Bottom', shoes: 'Shoes', accessory: 'Extra' };
const ORDER = CATS.map(c => c[0]);
// Accessories are one category for outfits, but watches, hats, glasses and bags each get their own section to browse, pack and try on
const KINDS = [['watches', 'Watches', /watch/i], ['hats', 'Hats', /\bhats?\b|\bcaps?\b|beanie/i], ['glasses', 'Glasses', /glasses|eyewear/i], ['bags', 'Bags', /\bbags?\b|holdall|backpack|wallet/i]];
const secOf = i => i.cat === 'accessory' ? KINDS.find(k => k[2].test(i.type || ''))?.[0] || 'accessory' : i.cat;
const SECTIONS = [...CATS.filter(c => c[0] !== 'accessory'), ...KINDS.map(k => [k[0], k[1]]), ['accessory', 'Other accessories']];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function hsl(hex) { const [r, g, b] = rgb(hex).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = M === r ? (g - b) / d % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; }
function neutral(hex) { const [h, s, l] = hsl(hex), [r, g, b] = rgb(hex), ch = Math.max(r, g, b) - Math.min(r, g, b); return ch < 26 || l < .13 || l > .92 || (h > 200 && h < 250 && l < .32) || (h > 200 && h < 232 && s < .42) || (h > 18 && h < 52 && s < .5 && (l > .5 || l < .3)); }
const cols = its => its.flatMap(i => (i.colours || []).filter((c, n) => !n || c.share > .22).slice(0, 2).map(c => c.hex)).filter(h => /^#[0-9a-f]{6}$/i.test(h));
function colourScore(its) {
  const all = cols(its.filter(i => i.cat !== 'accessory')); if (!all.length) return { score: 70, note: 'Add colours to these pieces to score them.' };
  const ls = all.map(h => hsl(h)[2]), range = Math.max(...ls) - Math.min(...ls), loud = all.filter(h => !neutral(h)), hues = [];
  for (const h of loud) { const H = hsl(h); if (!hues.some(q => Math.min(Math.abs(q[0] - H[0]), 360 - Math.abs(q[0] - H[0])) < 22)) hues.push(H); }
  let s = 80 + (range > .35 ? 9 : range < .12 ? -3 : 4), note;
  if (!hues.length) note = range > .35 ? 'All neutrals with a clear light and dark contrast.' : 'Tonal neutrals, so texture does the talking.';
  else if (hues.length === 1) { s += 7; note = 'One colour carries the look and neutrals frame it.'; }
  else { let worst = 0, kind = 'Neighbouring shades that blend easily.'; for (let i = 0; i < hues.length; i++) for (let j = i + 1; j < hues.length; j++) { const d0 = Math.abs(hues[i][0] - hues[j][0]), d = Math.min(d0, 360 - d0), mute = Math.min(hues[i][1], hues[j][1]) < .35 ? .45 : 1, v = d < 60 ? 3 : d > 145 ? 5 : -16 * mute; if (d > 145 && worst >= 0) kind = 'Opposite colours, so each sharpens the other.'; if (v < worst) { worst = v; kind = mute < 1 ? 'Two muted colours that sit side by side quietly.' : 'Two strong colours competing. Swap one for a neutral.'; } s += v; } note = kind; if (hues.length > 2) { s -= 10; note = 'Three or more colours. Swap one for a neutral to calm it down.'; } }
  return { score: Math.max(20, Math.min(99, Math.round(s))), note };
}
function readPlan(t) {
  t = (t || '').toLowerCase(); const has = r => r.test(t);
  const sport = has(/\b(gym|train|sparring|muay|bjj|boxing|run(ning)?|workout|football|hike|hiking|spa)\b/);
  const comfy = has(/comf|relax|walk|sightsee|explor|flight|airport|travel|train journey|long day|on my feet/), classy = has(/class(y|ic)|elegant|smart|dressy|presentable|stylish/);
  return { sport, comfy, thobe: has(/thobe|jubba|thawb|kandura/) ? 2 : has(/\beid\b|mosque|masjid|jumm?u?'?ah|friday prayer|taraweeh|umrah|nikk?ah/) ? 1 : 0, formality: sport ? 1 : has(/wedding|black tie|gala|formal|funeral|interview/) ? 5 : has(/dinner|date|restaurant|meeting|office|eid|mosque|masjid|jumm?u?'?ah|nikk?ah|party|theatre/) ? 3.6 : classy ? comfy ? 3 : 3.4 : has(/chill|errand|shop|sofa|home|walk/) ? 1.6 : 2.5 };
}
const feels = w => w ? (w.low * .45 + w.high * .55) - (w.wind > 25 ? 2 : 0) : 12;
const pairKey = its => its.filter(i => i.cat !== 'accessory').map(i => i.id).sort().join('+');
const formal = i => plainTee(i) ? Math.max(2, i.formality || 2) : i.formality || 2; // a plain T-shirt is a base layer here, not gym wear
const gymOnly = i => !!i.uses?.length && i.uses.every(u => u === 'sport');
function rank(items, { weather, plan, hold = [], avoid = new Set(), worn = {}, fresh = false }, n = 1) {
  const T = feels(weather), need = Math.max(1, Math.min(9, (25 - T) / 2.8)), wet = weather && weather.rain >= 45, P = plan || readPlan('');
  const held = Object.fromEntries(hold.map(i => [i.cat, i])), fit = i => ((P.sport ? (i.uses || []).includes('sport') : !gymOnly(i)) ? 0 : P.sport ? -14 : -30) - Math.abs(formal(i) - P.formality) * 5 - (worn[i.id] < 4 ? 8 : 0) + (i.love ? 4 : 0) + (i.cat === 'bottom' && /jogger|track/i.test(i.type || '') && !P.sport ? P.formality < 2 ? 0 : -11 : 0) - (i.cat === 'bottom' && P.formality > 3.3 && !P.sport ? /cargo/i.test(i.name + ' ' + i.type) ? 14 : /drawstring|elastic/i.test(i.name) ? 6 : 0 : 0) + (wet && i.cat === 'shoes' ? (i.rain || 1) * 3 : 0) - (i.cat === 'shoes' ? T >= 18 && i.warmth > 3 ? 14 : T < 14 && /clog|sandal|slide/i.test(i.type) ? 14 : 0 : 0) - (i.cat === 'bottom' && /short/i.test(i.type || '') && !P.sport ? T < 16 ? 25 : T >= 22 && P.formality < 3 ? -11 : 0 : 0);
  const ease = i => !P.comfy || P.sport ? 0 : i.cat === 'shoes' ? /patent|dress shoe|studded|penny/i.test(i.name + ' ' + i.type) ? -12 : /trainer|suede loafer/i.test(i.name + ' ' + i.type) ? 5 : 0 : 0; // a day on your feet
  const pool = c => held[c] ? [held[c]] : items.filter(i => i.cat === c && !i.wash).map(i => [i, fit(i) + ease(i) + Math.random() * 3]).sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x[0]);
  const opt = c => held[c] ? [held[c]] : [null, ...pool(c)], tops = pool('top'), bots = pool('bottom'), one = held.onepiece ? [held.onepiece] : P.thobe && !held.top && !held.bottom && !held.mid ? pool('onepiece') : [], shoes = pool('shoes'), base = [];
  for (const t of one) base.push([t]); if (!one.length || (P.thobe === 1 && !held.onepiece)) for (const t of tops.length ? tops : [null]) for (const b of bots.length ? bots : [null]) base.push([t, b]);
  const bodies = base.map(b => { const v = b.filter(Boolean); return [v, v.reduce((s, i) => s + fit(i) + (need > 4 && !P.sport && plainTee(i) ? 12 : 0), 0) + colourScore(v).score]; }).sort((a, b) => b[1] - a[1]).slice(0, 24), out = [];
  for (const [b] of bodies) for (const m of b.some(i => i.cat === 'onepiece') ? [null] : opt('mid')) for (const o of opt('outer')) for (const s of shoes.length ? shoes.slice(0, 6) : [null]) {
    const L = [o, m, ...b, s].filter(Boolean); if (!L.length) continue; const warm = L.reduce((q, i) => q + (['top', 'mid', 'outer', 'onepiece'].includes(i.cat) ? i.warmth || 2 : 0), 0), k = pairKey(L), seen = avoid.has(k);
    const f = L.map(formal), sp = Math.max(...f) - Math.min(...f);
    out.push([L, colourScore(L).score + (P.sport ? 0 : guideScore(L)) + L.reduce((q, i) => q + fit(i), 0) / L.length * 2 - Math.abs(warm - need) * 6 - sp * 3 + (P.thobe && L.some(i => i.cat === 'onepiece') ? 26 : 0) + L.reduce((q, i) => q + ease(i), 0) - (seen ? fresh ? 80 : 25 : 0) + Math.random() * 4]);
  }
  out.sort((a, b) => b[1] - a[1]); const res = []; for (const [L] of out) { if (res.every(r => r.filter(i => L.includes(i)).length <= Math.max(hold.length, L.length - 2))) res.push(L); if (res.length >= n) break; }
  return res.map(L => { if (held.accessory) L = [...L, held.accessory]; return L; });
}
function countLooks(items) { const g = c => items.filter(i => i.cat === c && !gymOnly(i)); let n = 0; for (const t of g('top')) for (const b of g('bottom')) for (const s of g('shoes')) if (colourScore([t, b, s]).score >= 78 && Math.max(t.formality, b.formality, s.formality) - Math.min(t.formality, b.formality, s.formality) < 3) n++; return n + g('onepiece').length * g('shoes').length; }
