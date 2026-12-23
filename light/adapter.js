// Browser side only: lets the trainer page talk to the light model through the calls it makes to the full sim.
// Nothing here goes into an add-on. The model is light/core.js and one file under light/specs.
var LIGHT_ENGINE = (function () {
  var M = null, dur = 180, seed = 1, live = null;
  function auras(s, target) {
    var out = [], k, sh, d;
    for (k in M.shown) { sh = M.shown[k]; if (!!sh.target === target && (s.aura[k] || 0) > s.t) out.push({ id: sh.id, l: sh.l, n: sh.stacks ? s.x[sh.stacks] : 0, s: s.auraFrom[k] || 0, e: s.aura[k] - s.t > 5000 ? -1 : s.aura[k], m: !!sh.mine }); }
    if (!target && M.streamShown) for (k = 0; k < s.streams.length; k++) if (s.streams[k].to > s.t) out.push({ id: M.streamShown.id, tag: k + 1, l: M.streamShown.l + ' ' + (k + 1), s: s.streams[k].from, e: s.streams[k].to });
    if (target) for (k in s.dot) { d = s.dot[k]; out.push({ id: M.spells[k].id, l: M.spells[k].name || '', s: d.end - d.r.dur, e: d.end, m: true }); }
    return out;
  }
  function state(s) {
    var b = [], k, sp, c, ev = s.ev; s.ev = [];
    for (k in M.spells) { sp = M.spells[k]; c = LIGHT.cost(M, s, k); b.push({ key: k, r: Math.max(0, s.cd[k] || 0), cd: sp.cd, why: c > s.mana ? 'cost' : '', cost: c, cast: sp.cast }); }
    return { t: s.t, dur: s.dur, over: s.over, dmg: s.dmg, hp: Math.max(0, 1 - s.t / s.dur), mana: M.power ? 0 : s.mana, mmana: M.power ? 0 : M.mana, en: M.power === 'energy' ? s.mana : 0, men: M.power === 'energy' ? M.mana : 0, rage: M.power === 'rage' ? s.mana : 0, mrage: M.power === 'rage' ? M.mana : 0, cp: s.x.cp || 0, health: 1, mhealth: 1,
      gcd: s.gcd, cast: s.cast ? { key: s.cast.key, id: s.cast.id, s: s.cast.s, e: s.cast.e } : null, q: s.queued || '', mh: M.weave ? (s.auto2.next > s.t + 100 ? [s.auto2.last, s.auto.next + M.weaveIn, s.auto.next + M.weaveIn - s.auto2.last] : [s.auto2.last, s.auto2.next, s.auto2.next - s.auto2.last]) :      /* weaving: the next melee swing follows the next Auto Shot */ s.auto && M.melee ? [s.auto.last, s.auto.next, s.auto.dur] : null, oh: s.auto2 && !M.weave ? [s.auto2.last, s.auto2.next, s.auto2.dur] : null,
      rng: s.auto && !M.melee ? [s.auto.last, s.auto.next, s.auto.dur] : null, mov: false, shot: s.auto ? s.auto.last : 0, swing: 0, mhn: null, rngn: s.auto && !M.melee ? [s.auto.next, s.auto.dur] : null,
      spd: 7, wind: 0, dist: M.dist || 0, b: b, self: auras(s, false), target: auras(s, true), ev: ev, presses: s.hist.length, pets: [], petdmg: s.pet };
  }
  function info() {
    var out = [], k, sp, r, blank = { mana: 1e9, t: 0, dur: 1, aura: {}, auraFrom: {}, x: {}, dot: {}, cd: {} };
    for (k in M.spells) { sp = M.spells[k]; r = sp.pick ? sp.pick(blank) : sp; out.push({ key: k, id: sp.id, tag: 0, cd: sp.cd, gcd: sp.gcd, cast: sp.cast, cost: sp.cost, channel: false, major: sp.cd >= 120, dot: !!r.dot, dotFor: r.dot ? r.dot.dur : 0, usage: 1, range: M.melee && !r.dot && sp.cast === 0 && sp.gcd === 1.5 ? 5 : 30 }); }
    return out;
  }
  function run(name, a) {
    switch (name) {
      case 'loadGhost': return { buttons: info() };
      case 'load': M = LIGHT_SPECS[window.SPEC.light]; dur = a.request && a.request.encounter ? a.request.encounter.duration : M.dur; return { buttons: info(), pull: 0 };
      case 'start': seed = a.seed; live = LIGHT.begin(M, seed, dur); return state(live);
      case 'advance': LIGHT.advance(M, live, a.to); return state(live);
      case 'press': var res = LIGHT.press(M, live, a.key); return { res: res, state: state(live) };
      case 'history': return live.hist;
      case 'walks': return [];
      case 'walk': case 'take': return state(live);
      case 'next': return LIGHT.next(M, a.seed, dur, a.history || live.hist, a.to, a.count, a.luck || 1);
      case 'grade': return LIGHT.grade(M, a.seed, dur, a.history, a.k, a.runs, a.horizon);
      case 'par': return LIGHT.par(M, a.seed, dur, a.runs);
      case 'seen': return [];
    }
    throw new Error('no such call: ' + name);
  }
  return { call: function (name, json) { try { return JSON.stringify(run(name, JSON.parse(json))); } catch (e) { return JSON.stringify({ error: String(e && e.message || e) }); } } };
})();
