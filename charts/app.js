// Draws the charts from data.json. A trinket's row is [item, damage without its condition, {condition: damage with it}];
// Every build has one set of charts per view (number of targets and fight length); D.views names them, and a picker shows once there are two.
// a view's h holds its trinkets and pairs again with the gear 3% under the hit cap, where that was worked out, and a build's short is how far its gear sits from the cap without trinkets;
// a tank's view has t, the same charts again with threat in place of damage, and exp is how far its gear sits from the dodge cap (6.5% expertise);
// a condition is a letter and a number: a = area type, m = creature type, f = creature family, as the simulator numbers them.
{
const COLOUR = { druid: '#ff9a4d', hunter: '#aad372', mage: '#5fd3f0', paladin: '#f7a3c8', priest: '#ffffff', rogue: '#fff468', shaman: '#6fb4ff', warlock: '#a9aaf5', warrior: '#d3aa7c' };
const AREA = { 1: 'forest', 2: 'mountains', 3: 'snow', 4: 'desert', 5: 'swamp', 6: 'wasteland', 7: 'haunted places', 8: 'caves', 9: 'volcanic places', 10: 'strongholds and cities' };
const TYPE = { 1: 'beasts', 2: 'demons', 3: 'dragonkin', 4: 'elementals', 5: 'giants', 6: 'humanoids', 7: 'mechanicals', 8: 'undead' };
const FAMILY = { 1: ['naga', 6], 2: ['satyrs', 2], 3: ['murlocs, fish and other sea life', 0], 4: ['earth elementals', 4], 5: ['fire elementals', 4], 8: ['plants', 4], 9: ['trolls', 6], 10: ['orcs', 6], 11: ['ogres', 6], 14: ['murlocs', 6], 15: ['furbolgs', 6], 16: ['dwarves', 6], 17: ['dinosaurs', 1], 19: ['elves', 6], 20: ['winged creatures', 0] };
const PLACES = [['Raids', [['Hyjal Summit', [1, 2]], ['The Barrow Deeps', [7, 8]], ["Onyxia's Lair", [8, 9]]]],
  ['Dungeons', [['Blackmaw Hold', [1, 2, 8, 10]], ['Blackrock Depths', [8, 9, 10]], ['Blackrock Spire', [8, 9, 10]], ['Dire Maul', [1, 7, 10]], ["The Shaper's Terrace", [1, 5]], ['Scholomance', [7, 10]], ['Stratholme', [6, 7, 10]]]],
  ['Anywhere that counts as', Object.keys(AREA).map(a => [AREA[a], [+a]])], ['Or', [['none of these', []]]]];
const TRAINERS = '../trainers/', TRAINER = { 'frost-incin': 'frost', 'frost-med': 'frost' };      // the other builds share their name with their trainer
const GUIDES = { 'arcane-fire': 'arcane fire', fire: 'fire', 'frost-incin': 'frost', 'frost-med': 'frost' }, DISCORD = 'https://discord.gg/4pSBaJEktU';
const LAST = {                                   // not real suggestions: kept out of the pairs, and under the list with a note
  10725: ['and then there’s the chicken.', 'It sims well, but it’s one use every 30 minutes, so most pulls won’t have it. Don’t plan your slots around a chicken.'],
  16022: ['about that dragonling.', 'It sims well, but it’s one use an hour. Lovely for a single pull, if it lives.'] };
const GUARD = [278208, 18370, 14557, 272440, 18406, 13966, 19024, 20071, 20072, 11811, 11810], NO_BEAR = [272440, 18406];      // trinkets that keep a tank alive: listed under a tank's chart, without a rank. A bear can't block or parry
const FACE = { 2: 'dwarf_male', 3: 'gnome_male', 4: 'human_male', 5: 'nightelf_male', 6: 'orc_male', 7: 'tauren_male', 8: 'troll_male', 9: 'scourge_male', 10: 'skyborne_male', 11: 'skyborne_female' };
const ICONS = '../look/icons/', FILE = document.currentScript.dataset.file;
const TABS = [['trinkets', 'trinkets'], ['pairs', 'trinket pairs'], ['races', 'races']];
const page = document.getElementById('page');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const places = PLACES.flatMap(g => g[1]);
let D, build, view, now, tab = 'trinkets', place = 0, foe = '', partner = 0, all = false, open = '', noSlow = false, short = false, rank = 'damage';

const slow = i => D.items[i].cd >= 10 ? (D.items[i].cd >= 60 ? 'once an hour' : `once every ${D.items[i].cd} minutes`) : '';      // too long a cooldown to use on every pull
const label = c => c[0] === 'a' ? 'in ' + (AREA[c.slice(1)] || 'other places') : 'vs ' + (c[0] === 'm' ? TYPE[c.slice(1)] : (FAMILY[c.slice(1)] || ['others'])[0]);
function active(cond) {                          // is this condition met by the place and enemy picked?
  const n = +cond.k.slice(1);
  if (cond.k[0] === 'a') return cond.any.some(a => places[place][1].includes(a));
  if (cond.k[0] === 'f') return foe === cond.k;
  return foe === cond.k || (foe[0] === 'f' && FAMILY[foe.slice(1)] && FAMILY[foe.slice(1)][1] === n);
}
const areaLabel = i => c => { const x = D.items[i].c.find(y => y.k === c); return x && x.any && x.any.length > 1 ? 'in ' + x.any.map(a => AREA[a]).join(' or ') : label(c); };

const charted = () => { const v = build.views[view] || Object.values(build.views)[0]; return rank === 'threat' && v.t ? v.t : v; };      // tanks can swap damage for threat
const unit = () => build.tank && rank === 'threat' ? 'threat' : 'damage';
const low = () => short && now.h ? now.h : now;      // the trinket charts on show: the tick box swaps in the ones under the hit cap
function trinketRows() {
  return low().trinkets.filter(t => !noSlow || !slow(t[0])).map(([i, off, on]) => {
    const it = D.items[i], met = it.c.filter(c => active(c) && c.k in on).map(c => c.k), v = Math.max(off, ...met.map(k => on[k]), met.length ? -99 : off);
    const best = Object.entries(on).sort((a, b) => b[1] - a[1])[0], say = areaLabel(i);
    return { last: LAST[i], key: 't' + i, pics: [it.ic], name: it.n, off, v, max: best ? Math.max(best[1], off) : off,
      note: met.length ? `${sign(v - off)} of it ${say(met[0])}` : best ? `${sign(best[1])} ${say(best[0])}` : slow(i),
      more: about(i) + percent(v) };
  });
}
function pairRows() {
  return low().pairs.filter(p => !LAST[p[0]] && !LAST[p[1]] && (!partner || p[0] === partner || p[1] === partner) && (!noSlow || !slow(p[0]) && !slow(p[1]))).map(([a, b, st]) => {
    const conds = [...D.items[a].c, ...D.items[b].c], key = l => [...new Set(l)].sort().join('+');
    const v = st[key(conds.filter(active).map(c => c.k))];
    if (v === undefined) return null;
    const off = st[''], states = Object.entries(st).sort((x, y) => y[1] - x[1]), top = states[0], say = k => k.split('+').map(c => (D.items[a].c.some(x => x.k === c) ? areaLabel(a) : areaLabel(b))(c)).join(', ');
    return { key: `p${a}-${b}`, pics: [D.items[a].ic, D.items[b].ic], name: D.items[a].n + ' + ' + D.items[b].n, off: Math.min(off, v), v, max: v,
      note: top[1] - v > 2 ? `${sign(top[1])} ${say(top[0])}` : '', more: about(a) + about(b) + percent(v) };
  }).filter(Boolean);
}
function raceRows() {                             // a race's conditions are m1 (beasts), m4 (elementals), h (3% under the hit cap) and h+m1
  const say = c => c === 'h' ? 'under the hit cap' : label(c);
  return now.races.map(([r, off, on]) => {
    const met = [short && 'h' in on ? 'h' : '', Object.keys(on).find(c => c[0] === 'm' && active({ k: c }))].filter(Boolean);
    const v = met.length ? on[met.join('+')] : off, rest = Object.keys(on).filter(c => !c.includes('+') && !met.includes(c));
    const note = [met.length ? `${sign(v - off)} of it ${met.map(say).join(', ')}` : '', ...rest.map(c => `${sign(on[c])} ${say(c)}`)].filter(Boolean).join(', ');
    return { key: 'r' + r, pics: ['race_' + FACE[r]], name: D.races[r], off, v, max: Math.max(v, off, ...rest.map(c => on[c])), note, more: RACE[r] ? `<p>${RACE[r]}</p>` : '' };
  });
}
function raceGap(rows) {                          // the headline over the races, from whatever the pickers have on show
  const gap = l => { const v = l.slice().sort((a, b) => a - b); return ((v[v.length - 1] - v[0]) / now.dps * 100).toFixed(1) + '%'; };
  const here = gap(rows.map(r => r.v)), usual = gap(now.races.map(r => r[1])), hit = short && now.races.some(r => 'h' in r[2]);
  const when = [foe && rows.some(r => r.v !== r.off) ? label(foe) : '', hit ? 'under the hit cap' : ''].filter(Boolean).join(', ');
  return `<b>Best race to worst is ${here}${when ? ' ' + esc(when) : ''}.</b> ${here !== usual ? `The rest of the time it’s ${usual}. ` : ''}Play the race you like.`;
}
const RACE = { 2: 'Artisan’s Precision: 1% hit with everything, worth nothing extra once you’re at the cap. The sim’s best gear mostly is, so “under the hit cap” takes hit away until you’re 3% short (the cap is 8% for attacks and 17% for spells, against level 63). 5% more damage to beasts.', 3: 'A bit more mana, energy or rage, and Eureka! on a cooldown.', 4: '1% crit with everything, and 10% more spirit.', 5: "Elune's Light: 10% crit for 15 seconds, every 3 minutes.",
  6: 'Blood Fury: 10% more attack and spell power for 15 seconds, every 2 minutes. Hunter and warlock pets also do 5% more.', 7: '5% more health, so nothing for damage beyond stats.', 8: 'Berserking: 10% faster attacks and casts for 15 seconds, every 3 minutes. 5% more damage to beasts.',
  9: "Touch of the Grave: your hits can drain health, which counts as damage.", 10: '2% faster attacks and casts, and 5% more damage to elementals. Read Leyline is only in the charts where the simulator already casts it.', 11: '2% faster attacks and casts, and 5% more damage to elementals.' };
const about = i => { const t = D.items[i], side = { 1: 'Alliance only. ', 2: 'Horde only. ' }[t.side] || ''; return `<p><b>${esc(t.n)}</b> ${side}${esc(t.what)}${slow(i) ? ` You can use it ${slow(i)}.` : ''}${t.src.length ? '<br>' + esc(t.src.join('; ')) : ''}</p>`; };
const sign = v => (v < 0 ? '−' : '+') + Math.abs(Math.round(v));
const percent = v => now.dps && low() === now ? `<p>${(v / now.dps * 100).toFixed(1)}% of this build's ${now.dps.toLocaleString('en-GB')} ${unit()} a second</p>` : '';

function drawRows() {
  const box = document.getElementById('rows'); if (!box) return;
  const every = (tab === 'trinkets' ? trinketRows() : tab === 'pairs' ? pairRows() : raceRows()).sort((a, b) => b.v - a.v), last = every.filter(r => r.last).sort((a, b) => a.key < b.key ? -1 : 1);
  let rows = every.filter(r => !r.last);
  const n = tab === 'races' || all ? rows.length : 12, most = Math.max(1, ...rows.map(r => r.max)), max = tab === 'races' ? now.dps / 10 : most, w = v => (Math.min(1, Math.max(0, v) / max) * 100).toFixed(2) + '%';
  const kinds = { on: rows.some(r => r.v - r.off > 1), off: rows.slice(0, n).some(r => r.max - r.v > 1) };
  const hidden = rows.length - n; rows = rows.slice(0, n);
  document.getElementById('key').innerHTML = kinds.on || kinds.off ? '<span><i class="base"></i>always</span>' + (kinds.on ? '<span><i class="on"></i>' + (tab === 'races' ? 'from this enemy or low hit' : 'from this place or enemy') + '</span>' : '') + (kinds.off ? '<span><i class="off"></i>' + (tab === 'races' ? 'more, in other cases' : 'more, against or in something else') + '</span>' : '') : '';
  box.className = 'rows ' + tab;
  document.getElementById('gap').innerHTML = tab === 'races' && rows.length ? raceGap(rows) : '';
  const line = r => `<li><button class="r" type="button" data-k="${r.key}" aria-expanded="${open === r.key}"><span class="pics">${r.pics.map(p => `<img src="${ICONS}${esc(p)}.jpg" alt="" width="46" height="46" loading="lazy">`).join('')}</span><span class="mid"><span class="bar"><i class="base" style="width:${w(Math.min(r.off, r.v))}"></i><i class="on" style="width:${w(r.v - Math.max(0, r.off))}"></i><i class="off" style="width:${w(r.max - Math.max(0, r.v))}"></i></span><b>${esc(r.name)}</b>${r.note ? `<small>${esc(r.note)}</small>` : ''}</span><strong>${sign(r.v)}</strong></button>${open === r.key && r.more ? `<div class="more">${r.more}</div>` : ''}</li>`;
  box.innerHTML = rows.map(line).join('') || '<li class="more">nothing to show here yet</li>';
  document.getElementById('last').innerHTML = last.map(r => `<p class="lead"><b>${esc(r.last[0])}</b> ${esc(r.last[1])}</p><ul class="rows">${line(r)}</ul>`).join('');
  const b = document.getElementById('all'); b.hidden = !(hidden > 0 || (all && rows.length > 12)) || tab === 'races'; b.textContent = all ? 'show the top 12' : `show ${hidden} more`;
}
const LEAD = { trinkets: 'Extra damage a second from each trinket, over an empty slot. Tap one to see what it does and where it comes from.', pairs: 'Extra damage a second from both together, over two empty slots. This counts trinkets sharing a cooldown, so it isn’t always the top two.', races: 'Extra damage a second over the lowest race here. A bar right across would be 10% of this build’s damage. Tap one to see where it comes from.' };
function foes() {
  const used = new Set();
  low().trinkets.forEach(t => Object.keys(t[2]).forEach(c => used.add(c))); now.races.forEach(r => Object.keys(r[2]).forEach(c => used.add(c)));
  const opts = l => l.filter(c => used.has(c)).map(c => `<option value="${c}"${foe === c ? ' selected' : ''}>${esc(label(c).slice(3))}</option>`).join('');
  if (foe && !used.has(foe)) foe = '';
  const a = opts(Object.keys(TYPE).map(k => 'm' + k)), b = opts(Object.keys(FAMILY).map(k => 'f' + k));
  return `<option value="">anything</option>${a ? `<optgroup label="Creature types">${a}</optgroup>` : ''}${b ? `<optgroup label="More exactly">${b}</optgroup>` : ''}`;
}
function drawPanel() {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
  let n = 0;
  const who = [...new Set(low().pairs.flatMap(p => [p[0], p[1]]))].filter(i => !LAST[i]).sort((a, b) => D.items[a].n.localeCompare(D.items[b].n));
  if (!who.includes(partner)) partner = 0;
  document.getElementById('panel').innerHTML = `<div class="fight">${views().length > 1 ? `<label><span>fight</span><select id="view">${views().map(v => `<option value="${v.id}"${v.id === view ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>` : ''}${build.tank ? `<label><span>rank by</span><select id="rank">${['damage', 'threat'].map(r => `<option${r === rank ? ' selected' : ''}>${r}</option>`).join('')}</select></label>` : ''}<label id="whereBox"><span>where</span><select id="where"${tab === 'races' ? ' disabled hidden' : ''}>${PLACES.map(g => `<optgroup label="${g[0]}">${g[1].map(p => { const i = n++; return `<option value="${i}"${i === place ? ' selected' : ''}>${esc(p[0])}</option>`; }).join('')}</optgroup>`).join('')}</select></label><label><span>against</span><select id="foe">${foes()}</select></label>${tab === 'pairs' ? `<label><span>with</span><select id="with"><option value="0">any trinket</option>${who.map(i => `<option value="${i}"${i === partner ? ' selected' : ''}>${esc(D.items[i].n)}</option>`).join('')}</select></label>` : ''}${tab !== 'races' ? `<label class="tick"><input type="checkbox" id="slow"${noSlow ? ' checked' : ''}><span>leave out trinkets with a cooldown of 10 minutes or more</span></label>` : ''}${(tab === 'races' ? now.races.some(r => 'h' in r[2]) : now.h) ? `<label class="tick"><input type="checkbox" id="short"${short ? ' checked' : ''}><span>3% under the ${build.tank ? 'hit and dodge caps' : 'hit cap'}</span></label>` : ''}</div><p class="gap" id="gap"></p><p class="lead">${LEAD[tab].replace(/damage/g, unit())}</p>${now.flat ? `<p class="lead">The sim’s own rotation for this build ${now.dps < (unit() === 'threat' ? build.views['1-180'].t : build.views['1-180']).dps ? 'does less ${unit()} here than against one enemy' : 'hardly gains from extra enemies'}, so treat this view as a rough guide.</p>` : ''}<div class="key" id="key"></div><ul class="rows" id="rows"></ul><button class="all" id="all" type="button"></button><div class="last" id="last"></div>${build.tank && tab !== 'races' ? guards() : ''}`;
  if (tab === 'races') document.getElementById('whereBox').hidden = true;
  drawRows();
}
const guards = () => `<div class="last guard"><p class="lead"><b>and the ones that keep you alive.</b> They add little or no damage, so they have no rank here. Pick these by the fight.</p><ul class="rows">${GUARD.filter(i => build.id !== 'bear' || !NO_BEAR.includes(i)).map(i => { const t = D.items[i], k = 'g' + i; return `<li><button class="r" type="button" data-k="${k}" aria-expanded="${open === k}"><span class="pics"><img src="${ICONS}${esc(t.ic)}.jpg" alt="" width="46" height="46" loading="lazy"></span><span class="mid"><b>${esc(t.n)}</b><small>${esc(t.guard)}</small></span></button>${open === k ? `<div class="more">${about(i)}</div>` : ''}</li>`; }).join('')}</ul></div>`;
const views = () => D.views.filter(v => v.id in build.views);
const worth = () => { const v = build.views[view] || Object.values(build.views)[0], n = x => x.toLocaleString('en-GB'); return v.t ? `${n(v.dps)} damage and ${n(v.t.dps)} threat a second` : `${n(v.dps)} damage a second`; };
const missing = c => ({ mage: 1, warlock: 1, priest: 1 }[c] || ['balance', 'elemental'].includes(build.id)) ? "Burst of Knowledge, the Left Tusk of Umbrinoth's bonus hit on demons, Barov Peasant Caller, Six Demon Bag and Ramstein's Lightning Bolts" : "Fingerbreaker Stamp, Barov Peasant Caller, Six Demon Bag, Ramstein's Lightning Bolts and the two ancestor trinkets";
function hitNote() {                              // where this build's gear sits against the hit cap before any trinkets, and what that does to trinkets with hit
  if (build.tank) return tankNote();
  const s = build.short, by = Math.abs(s) + '%', past = build.two ? 'hit past the cap only helps your white hits' : 'hit past the cap adds nothing';
  if (s >= 2.5) return `Before trinkets, the sim’s gear for this build is ${by} under the hit cap, so all the hit on a trinket counts. If you’re already at the cap, trinkets with hit are worth less than this.`;
  return `Before trinkets, the sim’s gear for this build is ${Math.abs(s) < .3 ? 'at the hit cap' : by + (s > 0 ? ' under the hit cap' : ' over the hit cap')}, and ${past}.${Object.values(build.views).some(v => v.h) ? ' Tick “3% under the hit cap” if you’re short of hit, as trinkets that have it can move up.' : ''}`;
}
function tankNote() {                             // the same for a tank, with expertise too: a level 63 boss dodges 6.5% and, from the front, parries 14%
  const at = (s, cap) => Math.abs(s) < .3 ? `at the ${cap}` : `${Math.abs(s)}% ${s > 0 ? 'under' : 'over'} the ${cap}`;
  return `Before trinkets, the sim’s gear for this build is ${at(build.short, 'hit cap')} (8%) and ${at(build.exp, 'dodge cap')} (6.5% expertise).${Object.values(build.views).some(v => v.h) ? ' Tick “3% under the hit and dodge caps” if you’re short of either.' : ' All the hit and expertise on a trinket counts here.'}</p><p>Expertise is what stops a boss dodging and parrying you. Up to 6.5% it cuts both. After that it still cuts parries, which start at 14% from the front, so more of it keeps helping your threat.`;
}
function drawBuild() {
  page.innerHTML = `<div class="in"><div class="top"><div><h1>${esc(build.name)} ${build.build ? `<small>${esc(build.build)}</small>` : ''}</h1><p>${worth()} in ${build.id === 'cat' || build.id === 'bear' ? `the sim's ${build.id} gear, which has no raid drops` : "the sim's best gear"}, ${esc((D.views.find(v => v.id === view) || D.views[0]).name)}</p><label class="swap"><select id="spec" aria-label="Change spec">${classes().map(([c, bs]) => `<optgroup label="${c}">${bs.map(b => `<option value="${b.id}"${b === build ? ' selected' : ''}>${esc(full(b))}</option>`).join('')}</optgroup>`).join('')}</select></label>${build.tank ? '' : ` <a class="do go" href="${TRAINERS}${TRAINER[build.id] || build.id}.html">Practice this rotation</a>`}${build.tank ? '<p class="only">These charts rank damage and threat only. Trinkets that keep you alive are listed under them.</p>' : ''}</div></div>
<div class="tabs" role="tablist">${TABS.map(t => `<button type="button" role="tab" data-t="${t[0]}">${t[1]}</button>`).join('')}</div><section class="panel" id="panel"></section></div>
<div class="in notes"><div><h2>your gear can change the order</h2><p>These are for the sim's ${build.id === 'bear' ? 'bear' : 'best'} gear and its own rotation. ${hitNote()} Swapping other gear to suit a trinket isn’t worked out here. A gap of a point or two${build.tank ? ' (about six in threat)' : ''} is as good as a tie. Trinkets with a long cooldown say so, and won’t be ready for every pull.</p>${GUIDES[build.id] ? `<p><a href="${DISCORD}" target="_blank" rel="noopener">The ${GUIDES[build.id]} guide is in the Discord</a></p>` : ''}</div><div><h2>what's in here</h2><p>Trinkets you can get now, against level 63 targets. Made with wowsims for WoW Forever, version ${esc(D.sim)}, ${esc(D.made)}. The sim still marks its specs as alpha.${build.tank ? ` The boss hits you for the whole fight, and in the fights with more targets the others leave you alone.${build.cls === 'paladin' ? ' The gear is the raid set the sim added on 29 December.' : ''}` : ''}</p><p>The sim doesn't work out ${missing(build.cls)}, so they're missing or too low.</p></div></div>`;
  drawPanel();
}
const full = b => b.name + (b.build ? ', ' + b.build : '');
const classes = () => Object.keys(COLOUR).map(c => [c, D.builds.filter(b => b.cls === c)]);
const drawHome = () => { page.innerHTML = `<div class="in front"><h1>sim charts</h1><p>The best trinkets, trinket pairs and races for every damage and tank spec in WoW Forever, by the numbers. Pick yours.</p><div class="classes">${classes().map(([c, bs]) => `<section style="--k:${COLOUR[c]}"><h2>${c}</h2>${bs.map(b => `<a href="#${b.id}">${esc(b.name)}${b.build ? `<span>${esc(b.build)}</span>` : ''}</a>`).join('')}</section>`).join('')}</div></div>`; };

// The address says what is on show, as in #arms/pairs?fight=3-180&hit=under, so a chart can be shared or bookmarked. Anything left out is as the page starts.
const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const FOES = [...Object.keys(TYPE).map(k => 'm' + k), ...Object.keys(FAMILY).map(k => 'f' + k)], foeSlug = c => slug(label(c).slice(3));
function readAddress() {                          // gives the build's id. A bare #arms keeps the choices already made, for the links on the front page
  const [, id, t, query] = location.hash.match(/^#([^/?]*)(?:\/([^?]*))?(?:\?(.*))?$/) || [, ''], q = new URLSearchParams(query || '');
  if (t || query) {
    tab = TABS.some(x => x[0] === t) ? t : 'trinkets'; view = D.views.some(v => v.id === q.get('fight')) ? q.get('fight') : D.views[0].id;
    place = Math.max(0, places.findIndex(p => slug(p[0]) === q.get('where'))); foe = FOES.find(c => foeSlug(c) === q.get('vs')) || '';
    partner = +q.get('with') || 0; short = q.get('hit') === 'under'; rank = q.get('by') === 'threat' ? 'threat' : 'damage'; noSlow = q.get('cooldown') === 'short';
  }
  return decodeURIComponent(id);
}
function writeAddress(add) {                      // add: a new step for the back button
  const q = new URLSearchParams(), box = document.getElementById('short');      // the box is only there where those sims are
  if (view !== D.views[0].id) q.set('fight', view);
  if (build.tank && rank === 'threat') q.set('by', rank);
  if (tab !== 'races' && place) q.set('where', slug(places[place][0]));
  if (foe) q.set('vs', foeSlug(foe));
  if (tab === 'pairs' && partner) q.set('with', partner);
  if (short && box) q.set('hit', 'under');
  if (tab !== 'races' && noSlow) q.set('cooldown', 'short');
  const more = q.toString(), to = `#${build.id}/${tab}${more && '?' + more}`;
  if (to !== location.hash) history[add ? 'pushState' : 'replaceState'](null, '', to);
}
function route() {
  const was = build, id = readAddress(), b = D.builds.find(x => x.id === id);
  build = b; now = b && charted(); open = ''; all = false;
  document.documentElement.style.setProperty('--k', b ? COLOUR[b.cls] : COLOUR.mage);
  const gold = b && b.cls === 'hunter'; document.documentElement.style.setProperty('--c1', gold ? '#96701f' : '#33804f'); document.documentElement.style.setProperty('--c2', gold ? '#b0862b' : '#409a60');
  document.title = b ? full(b) + ', sim charts for WoW Forever' : 'Sim charts for World of Warcraft: Forever (unofficial)';
  document.querySelector('.sides a').href = b && !b.tank ? TRAINERS + (TRAINER[b.id] || b.id) + '.html' : '../';      // the tab at the top swaps to the same spec's trainer
  if (b) { drawBuild(); writeAddress(); } else drawHome();
  document.getElementById('foot').hidden = false;
  if (b !== was || !b) scrollTo(0, 0);
}
page.addEventListener('change', e => {
  const v = e.target.value;
  if (e.target.id === 'spec') { location.hash = v; return; }
  if (e.target.id === 'view') { view = v; now = charted(); drawBuild(); writeAddress(); return; }
  if (e.target.id === 'rank') { rank = v; now = charted(); drawPanel(); writeAddress(); document.getElementById('rank').focus(); return; }
  if (e.target.id === 'short') { short = e.target.checked; drawPanel(); writeAddress(); document.getElementById('short').focus(); return; }
  if (e.target.id === 'slow') noSlow = e.target.checked;
  if (e.target.id === 'where') place = +v; if (e.target.id === 'foe') foe = v; if (e.target.id === 'with') partner = +v;
  drawRows(); writeAddress();
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-t]'), r = e.target.closest('.r');
  if (t) { tab = t.dataset.t; open = ''; all = false; drawPanel(); writeAddress(true); }
  else if (r) { const g = r.dataset.k[0] === 'g' || open[0] === 'g'; open = open === r.dataset.k ? '' : r.dataset.k; g ? drawPanel() : drawRows(); const again = document.querySelector(`.r[data-k="${r.dataset.k}"]`); if (again) again.focus({ preventScroll: true }); }
  else if (e.target.id === 'all') { all = !all; drawRows(); }
  else if (e.target.id === 'toThings') { const s = document.getElementById('add-ons'); s.focus({ preventScroll: true }); s.scrollIntoView(); }
});
addEventListener('hashchange', () => D && route());
fetch(FILE).then(r => r.json()).then(d => { D = d; view = d.views[0].id; route(); }).catch(() => { page.innerHTML = '<p class="in wait">the charts didn’t load. try again in a moment.</p>'; });
}
