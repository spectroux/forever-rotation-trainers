// The five older trainers (Arcane Fire, Fire, Frost, Affliction, dual wield Fury) each carry their own fight model in the page, in a
// variable called Engine. This gives export.js and timeline.js the same view of them that the sim-powered pages have: window.TRAINER and
// window.SPEC. It only listens: the page's own code and scoring are as they were.
//   <script src="shared/older.js"></script>   after look.js, then export.js and timeline.js
// For the list's own fight, the page's bot() has to call opts.watch(s) after each step. add_export.py adds that line.
(function () {
  'use strict';
  var E = window.Engine, start = document.getElementById('start'); if (!E || !start || window.TRAINER) return;
  var id = location.pathname.replace(/^.*\//, '').replace(/\.html$/, ''), S = E.SPELLS, FURY = id === 'fury';
  function until(end) { return end > 1e6 ? -1 : end; }
  function racial(s) { return E.racial && E.racial(s); }

  // ---- what each page shows over a fight. of(s) gives [stacks, when it ends], with -1 for no end, or nothing when it is down
  var ICONS = {
    'arcane-fire': { ab: 'spell_arcane_blast', am: 'spell_nature_starfall', aw: 'ability_mage_netherwindpresence', fb: 'spell_fire_fireball', pyro: 'spell_fire_fireball02', scorch: 'spell_fire_soulburn', fball: 'spell_fire_flamebolt', ap: 'spell_nature_lightning', pom: 'spell_nature_enchantarmor' },
    fire: { fball: 'spell_fire_flamebolt', r1: 'spell_fire_flamebolt', scorch: 'spell_fire_soulburn', fb: 'spell_fire_fireball', pyro: 'spell_fire_fireball02', ab: 'spell_arcane_blast', am: 'spell_nature_starfall', comb: 'spell_fire_sealoffire' },
    frost: { bolt: 'spell_frost_frostbolt02', lance: 'spell_frost_frostblast', cone: 'spell_frost_glacier', barrier: 'spell_ice_lament' },
    affliction: { wrack: 'ability_deathknight_hemorrhagicfever', corr: 'spell_shadow_abominationexplosion', agony: 'spell_shadow_curseofsargeras', siphon: 'spell_shadow_requiem', sb: 'spell_shadow_shadowbolt', tap: 'spell_shadow_burningspirit', coe: 'warlock_curse_shadow', amp: 'spell_shadow_contagion', coil: 'spell_shadow_deathcoil', rune: 'inv_misc_rune_04' },
    fury: { bt: 'spell_nature_bloodlust', ww: 'ability_whirlwind', ex: 'inv_sword_48', hs: 'ability_rogue_ambush', ham: 'ability_shockwave', op: 'ability_meleedamage', rend: 'ability_gouge', ss: 'inv_spear_01', bs: 'ability_warrior_offensivestance', zs: 'ability_racial_avatar', dw: 'spell_shadow_deathpact', rs: 'ability_warrior_bloodfrenzy', br: 'ability_racial_bloodrage', zr: 'spell_nature_ancestralguardian', pot: 'inv_potion_41', shout: 'ability_warrior_battleshout' }
  }[id];
  if (!ICONS) return;
  if (!FURY) { ICONS.evo = 'spell_nature_purge'; ICONS.gem = 'inv_misc_gem_ruby_01'; ICONS.pot = 'inv_potion_76'; ICONS.robe = 'inv_chest_cloth_38'; }
  var RACE_ICONS = { ley: 'ability_mage_incantersabsorbtion', eureka: 'inv_gnometoy', berserk: 'racial_troll_berserk' };
  function aura(name, icon, kind, of, target) { return { id: name, name: name, icon: icon, kind: kind, on: target ? 'target' : 'self', of: of }; }
  var heat = aura('Heating Up', 'spell_fire_firebolt', 'proc', function (s) { return E.heat(s) && [s.heatN, s.heatEnd]; }), bar = aura('Missile Barrage', 'ability_mage_missilebarrage', 'proc', function (s) { return E.barrage(s) && [1, s.barEnd]; }),
      stacks = aura('Arcane Blast stacks', ICONS.ab, 'buff', function (s) { return E.charges(s) && [s.chN, s.chEnd]; }), cc = aura('Clearcasting', 'spell_shadow_manaburn', 'proc', function (s) { return E.clear(s) && [1, s.ccEnd]; }), race = aura('Racial', '', 'buff', function (s) { return s.t < s.raceEnd && [1, s.raceEnd]; });
  function dot(k) { return aura(S[k].name, ICONS[k], 'dot', function (s) { return s.dots[k] && s.dots[k].end > s.t && [1, s.dots[k].end]; }, true); }
  var TRACK = {
    'arcane-fire': function () { return [heat, bar, stacks, cc, aura('Arcane Power', ICONS.ap, 'buff', function (s) { return s.t < s.apEnd && [1, s.apEnd]; }), aura('Presence of Mind', ICONS.pom, 'buff', function (s) { return s.pom && [1, -1]; }), race]; },
    fire: function () { var v = aura('Fire Vulnerability at 5', ICONS.scorch, 'debuff', function (s) { return E.fv(s) >= E.FV_MAX && [E.FV_MAX, s.fvEnd]; }, true); v.main = true;
      return [heat, bar, stacks, aura('Fire Vulnerability', ICONS.scorch, 'debuff', function (s) { return E.fv(s) && [s.fvN, s.fvEnd]; }, true), v, aura('Combustion', ICONS.comb, 'buff', function (s) { return s.combN > 0 && [s.combN, -1]; }), cc, race]; },
    frost: function () { return [aura('Winter\'s Chill', 'spell_frost_chillingblast', 'debuff', function (s) { return E.wc(s) && [s.wcN, s.wcEnd]; }, true), aura('Fingers of Frost', 'ability_mage_wintersgrasp', 'proc', function (s) { return E.fof(s) && [s.fofN, s.fofEnd]; }), (function (f) { f.main = true; return f; })(aura('Frigid Power', 'ability_creature_cursed_05', 'buff', function (s) { return E.frigid(s) && [1, s.frigidEnd]; })), cc, race]; },
    affliction: function () { return [dot('corr'), dot('agony'), dot('siphon'), aura(S.coe.name, ICONS.coe, 'debuff', function (s) { return E.coe(s) && [1, until(s.coeEnd)]; }, true), aura('Shadow Trance', 'spell_shadow_twilight', 'proc', function (s) { return E.trance(s) && [1, s.tranceEnd]; }), aura('Amplify Curse', ICONS.amp, 'proc', function (s) { return E.amped(s) && [1, s.ampEnd]; }), aura('Improved Shadow Bolt', ICONS.sb, 'proc', function (s) { return E.isb(s) && [1, s.isbEnd]; }, true)]; },
    fury: function () { return [aura('Rend', ICONS.rend, 'dot', function (s) { return E.rendUp(s) && [1, s.rendEnd]; }, true), aura('Deep Wounds', 'ability_backstab', 'proc', function (s) { return s.deepEnd > s.t && [1, s.deepEnd]; }, true), aura('Flurry', 'ability_ghoulfrenzy', 'proc', function (s) { return s.flurry > 0 && [s.flurry, -1]; }), aura('Overpower window', ICONS.op, 'proc', function (s) { return E.opUp(s) && [1, s.opEnd]; }), aura('In Battle Stance', ICONS.bs, 'buff', function (s) { return s.stance === 'battle' && [1, -1]; }),
      aura('Death Wish', ICONS.dw, 'buff', function (s) { return s.t < s.dwEnd && [1, s.dwEnd]; }), aura('Reckless Swings', ICONS.rs, 'proc', function (s) { return s.rsN > 0 && s.t < s.rsEnd && [s.rsN, s.rsEnd]; }), aura('Battle Shout', ICONS.shout, 'buff', function (s) { return s.shoutEnd > s.t && [1, until(s.shoutEnd)]; })]; }
  }[id]();
  // Each engine counts a fight from the pull, which can fall a moment before 0. During a fight all times here are the engine's own; once it is over they count from the pull.
  function zero() { return cur && !live() ? cur.s.t0 : 0; }
  function look(s, z) {
    function side(on) { return TRACK.filter(function (x) { return x.on === on; }).map(function (x) { var a = x.of(s); return a ? { id: x.id, l: x.name, s: s.t - z, e: a[1] < 0 ? -1 : a[1] - z, n: a[0] } : null; }).filter(Boolean); }
    return { t: s.t - z, dur: s.dur, dmg: s.total, mana: s.mana, mmana: s.P && s.P.maxMana, rage: s.rage, mrage: FURY ? 100 : 0, self: side('self'), target: side('target'),
      b: E.ORDER.filter(function (k) { return S[k].cd || k === 'race'; }).map(function (k) { return { key: k, cd: k === 'race' ? (racial(s) || {}).cd || 0 : S[k].cd, r: (s.cd[k] || -99) - z }; }),
      cast: s.cast ? { key: s.cast.id, s: s.cast.start - z, e: Math.max(s.cast.end, s.gcdEnd) - z } : null };
  }

  // ---- the fight on the page: caught as the page makes it, and every press the engine takes is noted, for playing it again
  var cur = null, last = null, make = E.create, push = E.press, drop = E.cancel;
  E.create = function (o) { var s = make(o); last = { s: s, o: JSON.parse(JSON.stringify(o)), taken: [], list: [], seen: new Map(), offs: {} }; return s; };
  E.press = function (s, k) { var t = s.t, r = push.apply(E, arguments); if (cur && s === cur.s && r && r.ok) cur.taken.push({ At: t * 1e9, Key: k }); return r; };
  if (drop) E.cancel = function (s) { var t = s.t, r = drop(s); if (cur && s === cur.s && r && r.ok) cur.taken.push({ At: t * 1e9, Key: 'cancel' }); return r; };
  function live() { return /^Stop/.test(start.textContent); }
  function turn() { if (live() && last && last !== cur && !last.used) { last.used = true; cur = last; } }

  // Presses as the page judged them, oldest first. Those off the global cooldown that the page does not judge are added, as good.
  // Nothing is ever taken out, so a press keeps its place: one that was cancelled is marked so.
  function gather(f) {
    var s = f.s, off = racial(s) && racial(s).off, now = new Set(s.log);
    f.seen.forEach(function (j, e) { if (!now.has(e)) j.state = 'cancel'; });
    s.log.forEach(function (e) {
      if (f.seen.has(e)) return;
      var j = { k: f.list.length, key: e.id, raw: e.pulled === false ? e.t : e.t + s.t0, state: e.ok ? 'ok' : 'bad', cost: 0, want: e.want || e.id, wantAt: null, why: e.why, rule: e.rule, snap: e.snap }; f.seen.set(e, j); f.list.push(j);
    });
    if (!FURY) E.ORDER.forEach(function (k) {
      if (k === 'race' ? !off : !S[k].off) return; var a = s.st[k + 'At'] || [], n = f.offs[k] || 0;
      for (; n < a.length; n++) { var at = a[n] + s.t0; if (!f.list.some(function (j) { return j.key === k && Math.abs(j.raw - at) < 0.1; })) f.list.push({ k: f.list.length, key: k, raw: at, state: 'ok', cost: 0, want: k, wantAt: null }); }
      f.offs[k] = a.length;
    });
    // how long there was nothing going before a press, for those whose casts should follow on
    return f.list;
  }
  // A gap is read off the casts: from the end of the last one, or of its global cooldown, to the next press
  function gaps(list, busy) {
    if (FURY) return; var free = null;
    list.forEach(function (j) { if (!T.info[j.key].gcd || j.state === 'cancel') return; var b = busy.filter(function (x) { return Math.abs(x[0] - j.raw) < 0.06; })[0]; if (free !== null && j.raw > 0 && j.raw - Math.max(0, free) > 0.3) j.gap = j.raw - Math.max(0, free); free = b ? b[1] : j.raw + T.info[j.key].gcd; });
  }
  function judged() { if (!cur) return []; var z = zero(), l = gather(cur); l.forEach(function (j) { j.at = j.raw - z; }); return l; }

  // Fury's page can price a slip by playing on from it. The mages' and the warlock's say only whether a press was on the list.
  function price() {
    if (!FURY || !cur || live()) return; var t = performance.now(), l = cur.list, dps = T.par().dps;
    for (var i = 0; i < l.length && performance.now() - t < 12; i++) { var j = l[i]; if (!j.snap || j.graded) continue; var p = E.price(j.snap, j.key, 50); j.cost = Math.max(0, p.cost); j.err = p.se; j.graded = true; j.state = j.cost >= 0.75 * dps ? 'bad' : 'close'; }
  }

  var pars = {};
  function average() { if (!cur) return 0; var o = Object.assign({}, cur.o), t = E.fightTime(cur.s); delete o.seed; delete o.snaps; if (!FURY && !live()) o.dur = Math.round(t); var k = JSON.stringify(o), p; if (!pars[k]) { p = E.par(o, 30); pars[k] = p.dps || p.mean; } return pars[k]; }
  function ruleText(rule) { if (!cur || !rule) return ''; var o = cur.o, r = (id === 'arcane-fire' ? E.rules(o.build, o.race, o.filler) : id === 'fire' ? E.rules(o.race, o.low) : id === 'frost' ? E.rules(o.race) : FURY ? E.rules(o.level, o.wf, o.shout) : E.rules()).filter(function (x) { return x[0] === rule; })[0]; return r ? r[1] : ''; }
  function settings() {
    var o = cur.o, has = function (t, k) { return t && t[k] && t[k].name; };
    return [has(E.RACES, o.race), o.attuned && 'attuned', o.mode === 'dungeon' ? 'dungeon' : FURY && 'raid', has(E.GEAR, o.gear), has(E.GROUP, o.group), o.build && 'plan ' + o.build, o.filler && 'filler ' + E.FILLERS[o.filler].name, o.low && 'Rank 1 Fireball under 30% mana', o.level && 'rotation ' + o.level, FURY && (o.wf ? 'Windfury' : 'no Windfury'), FURY && 'stance macro ' + (o.macro || 'off'), o.guard && 'missiles macro', o.lock && 'Arcane Wrath held', o.seq && 'Evocation sequence', o.ampKey && 'Amplify Curse on the same key', o.miss === false && 'no misses', 'queue ' + (o.queue || 0.4) + ' s'].filter(Boolean).join(', ');
  }

  // The list's own fight on the same settings and other luck, whole at once: these engines take a few hundredths of a second.
  function listFight(to, Recorder, Tools) {
    var o = Object.assign({}, cur.o, { seed: 1 + Math.floor(Math.random() * 2e9) }), rec = Recorder(T, SPEC), f = null, next = -1e9, busy = []; delete o.snaps; delete o.guard; delete o.lock; delete o.seq; delete o.ampKey;
    o.watch = function (s) { if (!f) f = { s: s, list: [], seen: new Map(), offs: {} }; if (s.t < next && !(s.cast && s.cast.start > next - 0.1)) return; next = s.t + 0.05; rec.feed(look(s, 0)); note(busy, s); };
    E.bot(o); if (!f) return null;      // the page's bot has no watch line
    var z = f.s.t0; gather(f); Tools.shift(rec, z); var l = f.list.filter(function (j) { return j.state !== 'cancel'; }).map(function (j) { j.at = j.raw - z; return j; }).filter(function (j) { return j.at < to; }).sort(function (a, b) { return a.at - b.at; });
    return { rec: rec, presses: l };
  }
  function note(busy, s) { if (!s.cast) return; var b = busy[busy.length - 1], e = Math.max(s.cast.end, s.gcdEnd); if (b && b[0] === s.cast.start) b[1] = e; else busy.push([s.cast.start, e]); }

  var info = {}, names = {}; E.ORDER.concat(FURY ? ['bs', 'zs'] : []).forEach(function (k) { info[k] = { id: k, gcd: S[k].off || (FURY && !S[k].gcd) ? 0 : E.GCD }; names[k] = S[k].name; });
  var busy = [], T = window.TRAINER = {
    older: true, unpriced: !FURY, info: info, order: E.ORDER.filter(function (k) { return k !== 'st'; }).concat(FURY ? ['bs', 'zs'] : []).filter(function (k, i, l) { return l.indexOf(k) === i; }), byId: {}, auto: {}, opt: { pull: 'own' }, zero: zero, live: live, running: function () { turn(); return live() && !!cur; },
    state: function () { if (!cur) return null; var l = look(cur.s, zero()); l.dur = cur.o.dur; return l; }, now: function () { return cur ? cur.s.t : 0; }, judged: judged, shown: function (k) { return info[k] ? k : null; }, par: function () { return { get dps() { return average(); } }; },
    call: function () { return []; }, weaves: function () { return []; }, listFight: listFight, rule: ruleText, settings: settings,
    seed: function () { return cur.o.seed; },
    code: function () { var o = Object.assign({}, cur.o), keys = []; delete o.seed; cur.taken.forEach(function (p) { if (keys.indexOf(p.Key) < 0) keys.push(p.Key); }); return ['o1', id, cur.o.seed, JSON.stringify(o), keys.join('+'), window.FightExport.pack(cur.taken, keys)].join(' '); },
    // plays a reported fight again: the same dice and the same presses, so the same fight
    replay: function (code) {
      var a = code.trim().split(' '), s = make(Object.assign(JSON.parse(a[3]), { seed: +a[2] })), h = window.FightExport.unpack(a[5], a[4].split('+')), refused = 0;
      h.forEach(function (p) { E.advance(s, p.At / 1e9); if (!(p.Key === 'cancel' ? drop(s) : push(s, p.Key)).ok) refused++; });
      var end = h.length ? h[h.length - 1].At / 1e9 : 0; return { s: s, refused: refused, last: end };
    }
  };
  var SPEC = window.SPEC = { id: id, names: names, icons: ICONS, track: TRACK, list: [], pull: FURY ? null : [1], races: null };
  if (FURY) document.body.style.setProperty('--res', '#c23a3a'); else document.body.style.setProperty('--res', '#2f62c4');
  (function watch() {
    requestAnimationFrame(watch); var was = cur; turn();
    if (cur && cur !== was) { busy = []; var R = racial(cur.s); if (R) { names.race = race.name = R.name; race.id = race.name; ICONS.race = race.icon = RACE_ICONS[R.icon]; info.race.gcd = R.off ? 0 : E.GCD; } }
    if (cur && live()) { gather(cur); note(busy, cur.s); } else if (cur) { if (!cur.gaps) { cur.gaps = true; gather(cur); gaps(cur.list, busy); } price(); }
  })();
})();
