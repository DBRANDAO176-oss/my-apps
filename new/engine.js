// What the app knows about clothes, colour and weather. No network, no accounts.
const CATS = [['full', 'Dresses and one-pieces'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['mid', 'Knitwear and layers'], ['outer', 'Coats and jackets'], ['shoes', 'Shoes'], ['bag', 'Bags'], ['scarf', 'Scarves'], ['jewel', 'Jewellery'], ['extra', 'Hats, belts and extras']];
const CATNAME = Object.fromEntries(CATS), ONE = { full: 'dress or one-piece', top: 'top', bottom: 'bottoms', mid: 'layer', outer: 'coat or jacket', shoes: 'shoes', bag: 'bag', scarf: 'scarf', jewel: 'jewellery', extra: 'extra' };
// type: [warmth 1-5, dressiness 1-5, sleeves none|short|long, length short|knee|long, copes with rain, sport]
const T = (w, d, o = {}) => ({ w, d, ...o });
const TYPES = {
  full: { 'Mini dress': T(1, 3, { len: 'short', sl: 'short' }), 'Midi dress': T(2, 3, { len: 'knee', sl: 'short' }), 'Maxi dress': T(2, 3, { len: 'long', sl: 'short' }), 'Evening dress': T(1, 5, { len: 'long', sl: 'none' }), 'Knitted dress': T(3, 3, { len: 'knee', sl: 'long' }), Jumpsuit: T(2, 3, { len: 'long', sl: 'short' }), Abaya: T(2, 3, { len: 'long', sl: 'long' }), 'Shalwar kameez': T(2, 4, { len: 'long', sl: 'long' }), Sari: T(2, 5, { len: 'long', sl: 'short' }), Suit: T(3, 4, { len: 'long', sl: 'long' }) },
  top: { 'T-shirt': T(1, 2, { sl: 'short' }), 'Vest or cami': T(1, 2, { sl: 'none' }), 'Long-sleeve top': T(2, 2, { sl: 'long' }), Blouse: T(2, 3, { sl: 'long' }), Shirt: T(2, 3, { sl: 'long' }), Bodysuit: T(1, 3, { sl: 'long' }), Tunic: T(2, 3, { sl: 'long' }), 'Dressy top': T(1, 4, { sl: 'none' }), 'Polo neck': T(2, 3, { sl: 'long' }), 'Sports top': T(1, 1, { sl: 'short', sport: 1 }) },
  bottom: { Jeans: T(2, 2, { len: 'long' }), Trousers: T(2, 3, { len: 'long' }), 'Wide-leg trousers': T(2, 3, { len: 'long' }), Leggings: T(2, 1, { len: 'long' }), Joggers: T(2, 1, { len: 'long' }), 'Mini skirt': T(1, 3, { len: 'short' }), 'Midi skirt': T(2, 3, { len: 'knee' }), 'Maxi skirt': T(2, 3, { len: 'long' }), Shorts: T(1, 2, { len: 'short' }), 'Sports leggings': T(2, 1, { len: 'long', sport: 1 }) },
  mid: { Jumper: T(3, 2, { sl: 'long' }), Cardigan: T(3, 3, { sl: 'long' }), Hoodie: T(3, 1, { sl: 'long' }), Sweatshirt: T(3, 1, { sl: 'long' }), Gilet: T(2, 2, { sl: 'none' }), 'Sports layer': T(2, 1, { sl: 'long', sport: 1 }) },
  outer: { Blazer: T(2, 4, { sl: 'long' }), 'Denim jacket': T(2, 2, { sl: 'long' }), 'Leather jacket': T(3, 3, { sl: 'long' }), Trench: T(3, 4, { sl: 'long', rain: 1 }), 'Wool coat': T(4, 4, { sl: 'long' }), 'Puffer coat': T(5, 2, { sl: 'long', rain: 1 }), Raincoat: T(3, 2, { sl: 'long', rain: 1 }), 'Light jacket': T(2, 2, { sl: 'long' }) },
  shoes: { Trainers: T(2, 2), Flats: T(1, 3), Loafers: T(2, 3), Heels: T(1, 4), 'Ankle boots': T(3, 3, { rain: 1 }), 'Knee boots': T(4, 3, { rain: 1 }), Sandals: T(1, 2), 'Dressy sandals': T(1, 4), 'Running shoes': T(2, 1, { sport: 1 }), Wellies: T(3, 1, { rain: 1 }) },
  bag: { Handbag: T(1, 3), 'Cross-body bag': T(1, 2), Tote: T(1, 2), Clutch: T(1, 5), Backpack: T(1, 1), 'Gym bag': T(1, 1, { sport: 1 }) },
  scarf: { 'Winter scarf': T(4, 2), 'Light scarf': T(1, 3), Headscarf: T(1, 3), Shawl: T(3, 4) },
  jewel: { Necklace: T(1, 3), Earrings: T(1, 3), Bracelet: T(1, 3), Ring: T(1, 3), Watch: T(1, 3) },
  extra: { Belt: T(1, 3), 'Sun hat': T(1, 2), 'Woolly hat': T(4, 2), Cap: T(1, 1), Sunglasses: T(1, 2), Gloves: T(4, 2), Tights: T(2, 3) }
};
const typeOf = i => TYPES[i.cat]?.[i.type] || T(2, 2);
const OCC = [['everyday', 'Everyday', 2.2], ['work', 'Work', 3.3], ['dinner', 'Dinner out', 3.7], ['special', 'Special occasion', 4.7], ['active', 'Exercise', 1], ['home', 'At home', 1.4]];
const OCCNAME = Object.fromEntries(OCC.map(o => [o[0], o[1]])), OCCLEVEL = Object.fromEntries(OCC.map(o => [o[0], o[2]]));

// ---- colour
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function hsl(hex) { const [r, g, b] = rgbOf(hex).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = M === r ? (g - b) / d % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; }
function lab(hex) { const [r, g, b] = rgbOf(hex).map(v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92), f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, x = f((r * .4124 + g * .3576 + b * .1805) / .95047), y = f(r * .2126 + g * .7152 + b * .0722), z = f((r * .0193 + g * .1192 + b * .9505) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; }
const COLOURS = [['Black', '#1b1b1d'], ['Charcoal', '#44464a'], ['Grey', '#8b8d91'], ['Light grey', '#c4c5c8'], ['White', '#f3f3f1'], ['Cream', '#ece2cc'], ['Beige', '#d2bd9c'], ['Camel', '#b98a55'], ['Tan', '#a06a42'], ['Brown', '#5f4030'], ['Navy', '#1f2a48'], ['Denim blue', '#54708f'], ['Blue', '#2c5bb5'], ['Light blue', '#a5c4e0'], ['Teal', '#1f6f73'], ['Turquoise', '#3bb3b5'], ['Green', '#2f7a47'], ['Dark green', '#33493c'], ['Olive', '#666540'], ['Sage', '#a5b295'], ['Yellow', '#ebc944'], ['Mustard', '#c4942c'], ['Orange', '#df7430'], ['Coral', '#ee8070'], ['Red', '#c22530'], ['Burgundy', '#661f30'], ['Pink', '#e8a3b7'], ['Blush', '#ecccc7'], ['Hot pink', '#d63680'], ['Purple', '#67428c'], ['Lilac', '#bba7d4'], ['Gold', '#cda94f'], ['Silver', '#b4b8be']];
const nameColour = hex => { const a = lab(hex); return COLOURS.filter(c => !['Gold', 'Silver'].includes(c[0])).map(c => [c[0], Math.hypot(...lab(c[1]).map((v, i) => v - a[i]))]).sort((x, y) => x[1] - y[1])[0][0]; };
function neutral(hex) { const [h, s, l] = hsl(hex), v = rgbOf(hex), ch = Math.max(...v) - Math.min(...v); return ch < 26 || l < .13 || l > .92 || (h > 200 && h < 250 && l < .32) || (h > 200 && h < 232 && s < .42) || (h > 18 && h < 52 && s < .5 && (l > .5 || l < .3)); }
const MAIN = ['full', 'top', 'bottom', 'mid', 'outer', 'shoes', 'bag', 'scarf'];
const hexes = L => L.filter(i => MAIN.includes(i.cat)).flatMap(i => (i.colours || []).filter((c, n) => !n || c.share > .22).slice(0, 2).map(c => c.hex)).filter(h => /^#[0-9a-f]{6}$/i.test(h));
function colourScore(L) {
  const all = hexes(L); if (!all.length) return { score: 70, note: '' };
  const ls = all.map(h => hsl(h)[2]), range = Math.max(...ls) - Math.min(...ls), hues = [];
  for (const h of all.filter(h => !neutral(h))) { const H = hsl(h); if (!hues.some(q => Math.min(Math.abs(q[0] - H[0]), 360 - Math.abs(q[0] - H[0])) < 22)) hues.push(H); }
  let s = 80 + (range > .35 ? 9 : range < .12 ? -3 : 4), note;
  if (!hues.length) note = range > .35 ? 'Neutrals with a clear light and dark contrast.' : 'Close neutral shades, worn tonally.';
  else if (hues.length === 1) { s += 8; note = 'One colour leads and the neutrals frame it.'; }
  else {
    let worst = 9; note = 'Neighbouring colours that blend easily.';
    for (let i = 0; i < hues.length; i++) for (let j = i + 1; j < hues.length; j++) { const d0 = Math.abs(hues[i][0] - hues[j][0]), d = Math.min(d0, 360 - d0), quiet = Math.min(hues[i][1], hues[j][1]) < .35, v = d < 60 ? 3 : d > 145 ? 5 : quiet ? -7 : -16; s += v; if (v < worst) { worst = v; note = v === 5 ? 'Opposite colours, so each looks brighter.' : v === 3 ? note : quiet ? 'Two soft colours side by side.' : 'A bold colour clash.'; } }
    if (hues.length > 2) { s -= 10; note = 'A colourful mix.'; }
  }
  return { score: Math.max(20, Math.min(99, Math.round(s))), note };
}

// ---- outfits
const keyOf = L => L.filter(i => ['full', 'top', 'bottom', 'mid', 'outer'].includes(i.cat)).map(i => i.id).sort().join('+');
const sport = i => !!typeOf(i).sport;
const lvl = i => i.dress || typeOf(i).d, wrm = i => i.warmth || typeOf(i).w, sleeve = i => i.sleeve || typeOf(i).sl, len = i => i.len || typeOf(i).len, dry = i => i.rain ?? !!typeOf(i).rain;
const patterned = i => i.pattern && i.pattern !== 'Plain';
const needCover = (L, cover) => cover && L.some(i => ['full', 'top'].includes(i.cat) && sleeve(i) !== 'long') && !L.some(i => ['mid', 'outer'].includes(i.cat) && sleeve(i) === 'long');
// how one piece suits the day by itself
function alone(i, c) {
  const want = OCCLEVEL[c.occ] ?? 2.2, w = c.worn?.[i.id]; let s = -Math.abs(lvl(i) - want) * (lvl(i) < want ? 11 : 8);
  if (c.occ === 'active' ? !sport(i) : sport(i)) s -= c.occ === 'home' ? 12 : 60;
  if (w != null) s -= w < 2 ? 22 : w < 7 ? 12 - w : 0; else s += 3;
  if (i.love) s += 5; if (c.reuse?.has(i.id)) s += c.tight || 12; if (c.shy?.has(i.id)) s -= 14;
  const n = (i.colour || '').toLowerCase(); if (c.likes?.some(x => n.includes(x))) s += 5; if (c.dislikes?.some(x => n.includes(x))) s -= 25;
  return s;
}
function heat(i, t) { const w = wrm(i); // base layers and shoes
  if (i.cat === 'shoes') return (/sandal/i.test(i.type) && t < 15 ? -40 : 0) + (w >= 3 && t > 21 ? -30 : 0) + (w >= 3 && t < 8 ? 8 : 0);
  if (['full', 'bottom'].includes(i.cat) && len(i) === 'short' && t < 14) return -35;
  return t > 23 ? -(w - 1) * 9 : t < 10 ? (w - 2) * 6 : 0; }
function together(L, c) {
  let s = colourScore(L).score; const p = L.filter(i => MAIN.includes(i.cat) && patterned(i)).length; if (p > 1) s -= (p - 1) * 13;
  const d = L.filter(i => MAIN.includes(i.cat)).map(lvl); s -= Math.max(0, Math.max(...d) - Math.min(...d) - 1.5) * 9;
  for (const i of L) if (i.set && L.some(x => x !== i && x.set === i.set)) s += 5; return s;
}
function outfits(all, c, n = 1) {
  const t = c.temp ?? 14, hold = (c.hold || []).filter(Boolean), held = k => hold.filter(i => i.cat === k), J = c.jitter ?? 8, r = () => Math.random() * J;
  const ok = all.filter(i => !i.wash && !i.todo && !(c.cover && ['full', 'bottom'].includes(i.cat) && len(i) !== 'long')), pool = (k, m) => held(k).length ? held(k) : ok.filter(i => i.cat === k).map(i => [i, alone(i, c) + heat(i, t) + r()]).sort((a, b) => b[1] - a[1]).slice(0, m).map(x => x[0]);
  const single = i => hold.includes(i) ? 0 : alone(i, c) + heat(i, t); let bases = [];
  if (!held('top').length && !held('bottom').length) for (const f of pool('full', 40)) bases.push([[f], together([f], c) + single(f) + 4]);
  // a jumper can stand in for a top
  if (!held('full').length) { const tops = pool('top', 34).concat(held('top').length ? [] : pool('mid', 10).filter(i => t < 19 && !/cardigan|gilet/i.test(i.type))), bots = pool('bottom', 28); for (const a of tops) for (const b of bots) bases.push([[a, b], together([a, b], c) + (single(a) + single(b)) / 1.5]); }
  bases = bases.map(b => [b[0], b[1] + r()]).sort((a, b) => b[1] - a[1]).slice(0, Math.max(60, n * 6)); const out = [];
  for (const [base, s0] of bases) {
    let L = [...base], s = s0;
    const add = (k, must, gate = () => true) => { if (L.some(i => i.cat === k)) return; const P = (held(k).length ? held(k) : pool(k, 14)).filter(i => !L.includes(i) && (hold.includes(i) || gate(i))); if (!P.length) return; const [b, v] = P.map(i => [i, together([...L, i], c) + single(i) / 1.5]).sort((x, y) => y[1] - x[1])[0]; if (must || held(k).length || v > together(L, c) - 4) { L.push(b); s += (v - together(L.filter(i => i !== b), c)) * .5; } };
    add('shoes', true, i => !(c.rain && /sandal|heel|flat/i.test(i.type)));
    if (!L.some(i => i.cat === 'shoes')) add('shoes', true);
    const cov = () => needCover(L, c.cover), only = i => !c.cover || sleeve(i) === 'long';
    if (c.occ !== 'home' && (t < 13 || c.rain || held('outer').length)) add('outer', true, i => (t > 8 || wrm(i) >= 3) && (t < 17 || wrm(i) <= 3) && (!c.rain || dry(i))); if (c.occ !== 'home' && !L.some(i => i.cat === 'outer') && t < 13) add('outer', true);
    if (t < 9 || cov() || held('mid').length || (t < 17 && !L.some(i => i.cat === 'outer'))) add('mid', true, only);
    if (cov()) add('outer', true, only); if (cov()) continue;
    if (c.head || held('scarf').length) add('scarf', true, i => !c.head || /head/i.test(i.type)); else if (t < 8) add('scarf', false, i => wrm(i) >= 3);
    if (!['active', 'home'].includes(c.occ)) add('bag', false); for (const k of ['jewel', 'extra']) if (held(k).length) L.push(...held(k)); else if (k === 'jewel' && ['dinner', 'special'].includes(c.occ)) add('jewel', false);
    if (c.avoid?.has(keyOf(L))) s -= 40; out.push({ L, s });
  }
  out.sort((a, b) => b.s - a.s); const pick = [], used = {}, seen = new Set(); // spread the pieces out
  while (pick.length < n && out.length) { let bi = -1, bv = -1e9; const lim = Math.min(out.length, 120); for (let i = 0; i < lim; i++) { const v = out[i].s - out[i].L.reduce((q, x) => q + (['full', 'top', 'bottom'].includes(x.cat) ? (used[x.id] || 0) * (c.spread ?? 12) : 0), 0); if (v > bv) { bv = v; bi = i; } } const [o] = out.splice(bi, 1), k = keyOf(o.L); if (seen.has(k)) continue; seen.add(k); for (const x of o.L) used[x.id] = (used[x.id] || 0) + 1; pick.push(o); }
  return pick.map(o => ({ ids: o.L.map(i => i.id), title: titleOf(o.L), why: whyOf(o.L, c) }));
}
const low1 = s => s.charAt(0).toLowerCase() + s.slice(1);
function titleOf(L) { const f = k => L.find(i => i.cat === k), a = f('full') || f('top') || f('mid') || L[0], b = f('bottom') || (f('full') && (f('outer') || f('shoes'))); return a ? a.name + (b && b !== a ? ' with ' + low1(b.name) : '') : 'Outfit'; }
function whyOf(L, c) { const t = Math.round(c.temp ?? 14), o = L.some(i => i.cat === 'outer'), m = L.some(i => i.cat === 'mid'); return [colourScore(L).note, o && m ? `Two layers for ${t}°.` : o || m ? `One layer for ${t}°.` : `Light enough for ${t}°.`, c.rain && L.some(i => i.cat === 'shoes' && dry(i)) ? 'The shoes cope with rain.' : ''].filter(Boolean).join(' '); }
// other pieces for one place in an outfit, best first
const swaps = (all, L, out, c) => { const rest = L.filter(i => i !== out); return all.filter(i => i.cat === out.cat && i !== out && !i.wash && !i.todo).map(i => ({ i, s: together([...rest, i], c) + (alone(i, c) + heat(i, c.temp ?? 14)) / 1.5 })).sort((a, b) => b.s - a.s); };
// what the wardrobe can't do yet
function gaps(all, cover) {
  const L = all.filter(i => !i.todo), n = (k, f = () => 1) => L.filter(i => i.cat === k && f(i)).length, out = [], say = (t, w) => out.push([t, w]); if (L.length < 8) return null;
  if (!n('bottom') && !n('full')) say('Trousers or a skirt', 'There is nothing to wear with your tops yet.');
  if (n('top') > 3 && n('bottom') < n('top') / 4) say('One more pair of trousers or a skirt', `You have ${n('top')} tops and ${n('bottom')} bottoms, so a neutral pair would make the most new outfits.`);
  if (n('bottom') > 2 && n('top') < n('bottom')) say('A plain top or two', `You have ${n('bottom')} bottoms and only ${n('top')} tops.`);
  if (!n('outer', dry)) say('A coat that copes with rain', 'None of your coats or jackets is marked as good in the rain.');
  if (!n('outer', i => wrm(i) >= 4)) say('A warm winter coat', 'Nothing here is warm enough for a day near freezing.');
  if (!n('shoes', dry)) say('Shoes for wet days', 'None of your shoes is marked as good in the rain.');
  if (!n('shoes', i => lvl(i) >= 4)) say('Dressy shoes', 'Your smartest outfits have no shoes to match.');
  if (!n('mid')) say('A jumper or cardigan', 'You have no layer for in-between weather.');
  if (!L.some(i => ['full', 'top'].includes(i.cat) && lvl(i) >= 4)) say('Something for a special occasion', 'Nothing here is marked as dressy.');
  const plain = L.filter(i => ['top', 'bottom', 'full'].includes(i.cat) && !patterned(i) && i.colours?.[0] && neutral(i.colours[0].hex)).length, main = L.filter(i => ['top', 'bottom', 'full'].includes(i.cat)).length; if (main > 6 && plain < main / 3) say('More plain neutrals', 'Most of your pieces are colourful or patterned, so a plain neutral would link them.');
  return out;
}
if (typeof module !== 'undefined') module.exports = { outfits, swaps, gaps, colourScore, nameColour, TYPES, CATS, typeOf, keyOf, needCover, len, wrm };
