// How well one piece suits the rest of an outfit, out of 100, with the reason in words.
// Four parts: colour, dressiness, weather and the house style in guide.js. It works without Claude, so suggestions are instant.
function suit(rest, i, { weather, plan } = {}) {
  const clamp = v => Math.max(0, Math.min(1, v)), P = readPlan(plan), acc = i.cat === 'accessory', kind = secOf(i), L = [...rest, i], at = c => rest.find(x => x.cat === c), T = feels(weather), wet = weather && weather.rain >= 45, clothes = rest.filter(x => x.cat !== 'accessory');
  const near = i.cat === 'bottom' ? at('mid') || at('top') || at('outer') || at('shoes') : kind === 'watches' || kind === 'bags' ? at('shoes') || at('bottom') : i.cat === 'shoes' ? at('bottom') || at('onepiece') : ['outer', 'mid', 'top'].includes(i.cat) ? at('bottom') || clothes[0] : at('outer') || at('mid') || at('top') || clothes[0];
  const why = [], bad = [], nearName = near ? thing(near) : '', fam = famOf(i), nf = near ? famOf(near) : '', gap = near ? Math.abs(light(i) - light(near)) : 0;
  // colour
  const cs = colourScore([...clothes, { ...i, cat: 'x' }]).score, before = clothes.length ? colourScore(clothes).score : 80; let c = clamp((cs - 45) / 50);
  if (kind === 'watches') { const strap = /leather/i.test(i.name + ' ' + i.fabric); c = !strap ? .84 : fam === nf ? 1 : fam === 'black' ? ['brown', 'tan'].includes(nf) ? .5 : .86 : nf === 'black' ? .42 : ['tan', 'white'].includes(nf) ? .9 : .66; if (nf) (c < .6 ? bad : why).push(!strap ? 'Steel goes with any shoes' : fam === nf ? 'The strap matches your shoes' : c < .6 ? `The ${fam} strap fights your ${nf} shoes` : `The ${fam} strap sits well with your ${nf} shoes`); }
  else if (cs < before - 8) bad.push('Its colour competes with the rest');
  else if (near && fam && fam === nf) why.push(`Same colour family as your ${nearName}, so it looks tonal`);
  else if (near && gap > .3) why.push(`Clear contrast with your ${nearName}`);
  else if (near) why.push(`Blends quietly with your ${nearName}`);
  // dressiness, against the rest of the outfit and then the plan
  const f = clothes.length ? clothes.reduce((s, x) => s + formal(x), 0) / clothes.length : P.formality, aim = plan ? f * .6 + P.formality * .4 : f, off = formal(i) - aim; let d = clamp(1 - Math.max(0, Math.abs(off) - .3) / (acc ? 3.4 : 2.6));
  if (gymOnly(i) !== (P.sport || (clothes.length > 0 && clothes.every(gymOnly)))) { d *= .35; bad.push(gymOnly(i) ? "It's gym wear" : 'Not made for training'); }
  else if (i.uses?.length && i.uses.every(u => u === 'lounge') && !P.sport) { d *= .3; bad.push('Made for the house'); }
  else if (off > 1.1) bad.push('Dressier than the rest'); else if (off < -1.1) bad.push('More casual than the rest');
  if (i.cat === 'shoes' && P.comfy) { if (/patent|dress shoe|studded|penny/i.test(i.name + ' ' + i.type)) { d *= .7; bad.push('Hard on your feet for a long day'); } else if (/trainer/i.test(i.name + ' ' + i.type)) why.push('Easy to walk in'); }
  // weather
  let w = .85; const deg = weather ? `${Math.round(weather.low)} to ${Math.round(weather.high)}°C` : '';
  if (['outer', 'mid', 'top', 'onepiece'].includes(i.cat)) { const need = Math.max(1, Math.min(9, (25 - T) / 2.8)), warm = L.reduce((s, x) => s + (['outer', 'mid', 'top', 'onepiece'].includes(x.cat) ? x.warmth || 2 : 0), 0), miss = warm - need; w = clamp(1 - Math.max(0, Math.abs(miss) - 1) / 5); if (deg && miss < -2 && i.cat !== 'top') bad.push(`A bit thin for ${deg}`); else if (deg && miss > 3) bad.push(`Warm for ${deg}`); else if (deg && i.cat === 'outer') why.push(`Right weight for ${deg}`); if (i.cat === 'outer' && wet) { w *= i.rain > 1 ? 1 : .72; if (i.rain > 1) why.push('handles rain'); else bad.push("Doesn't keep rain out"); } }
  else if (i.cat === 'shoes') { const s = i.name + ' ' + i.type; w = wet ? /suede|nubuck/i.test(s + ' ' + i.fabric) && !(i.rain > 1) ? .2 : [.5, .5, .85, 1][i.rain || 1] : .9; if (wet) w < .6 ? bad.push('Not great in the rain') : why.push('fine in the rain'); if (/clog|sandal|slide|slipper/i.test(s) && T < 14) { w = .15; bad.push('Too open for the cold'); } }
  else if (i.cat === 'bottom') { if (/short/i.test(i.type || '') && T < 16) { w = 0; bad.push('Too cold for shorts'); } }
  else if (/beanie/i.test(i.name)) { w = T < 11 ? 1 : .25; T < 11 ? why.push('Keeps you warm') : bad.push('Too warm for it'); }
  else if (/sunglass/i.test(i.name + ' ' + i.type) && wet) { w = .3; bad.push('Little sun expected'); }
  // the clean-casual rules
  const g = clamp((guideScore(L) - guideScore(rest) + 8) / 18), parts = acc ? [[c, 45], [d, 35], [w, 20]] : [[c, 32], [d, 28], [w, 20], [g, 20]];
  const low = Math.min(...parts.map(x => x[0])), score = Math.round(Math.max(5, Math.min(98, parts.reduce((s, [v, k]) => s + v * k, 0) - (low < .4 ? (.4 - low) * 45 : 0) + (near && !acc ? Math.min(1, gap / .6) * 6 - 3 : 0) + (i.cat === 'top' && at('mid') && plainTee(i) ? (light(i) > .75 ? 2 : -2) : 0))));
  const say = [...new Set(score >= 70 || !bad.length ? [...why.slice(0, bad.length ? 1 : 2), ...bad.slice(0, 1)] : bad.slice(0, 2))];
  return { score, why: say.map((s, n) => n ? s[0].toLowerCase() + s.slice(1) : s[0].toUpperCase() + s.slice(1)).join(', ') };
}
// "navy chinos", "camel knit": enough to know which piece is meant, without its full name
const thing = i => { const n = `${i.name} ${i.type || ''}`, m = n.match(/chinos|jeans|shorts|joggers|loafers|boots|trainers|hoodie|sweatshirt|gilet|coat|blazer|polo|t-?shirt|shirt|thobe/i)?.[0].toLowerCase(); return `${(i.colour || '').toLowerCase()} ${i.cat === 'bottom' && !/chinos|jeans|shorts|joggers/.test(m || '') ? 'trousers' : i.cat === 'mid' && !/hoodie|sweatshirt/.test(m || '') ? 'knit' : i.cat === 'outer' && !/coat|gilet|blazer/.test(m || '') ? 'jacket' : i.cat === 'shoes' && !/loafers|boots|trainers/.test(m || '') ? 'shoes' : (m || 'top').replace(/^t-?shirt/, 'T-shirt')}`.trim(); };
