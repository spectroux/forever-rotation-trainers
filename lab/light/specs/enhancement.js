// Enhancement shaman as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: swings with Flurry, Windfury Totem and Windfury Weapon hits, Maelstrom Weapon stacks, Stormstrike's bonus to
// the next Lightning Bolt or Earth Shock, the shared shock cooldown, Magma Totem and Fire Nova needing it, mana.
// Folded into the averages: trinkets, racial, Clearcasting, Elemental Devastation, the small item procs (51 a second).
// Rage of the Farseer is 30% attack speed for 25 seconds, read off the sim's swing times.
// Calibrated: the swing is 3.36 seconds before haste where the sim's is 3.55, which brings the swing count level.
// Estimates: the earth and water totems running out change nothing here; Maelstrom Weapon is a 0.82 chance on each main-hand and
// Windfury Weapon hit, set so that Lightning Bolt comes as often as in the sim.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var AIR = '{SpellID: 10614}', EARTH = '{SpellID: 10442}', WATER = '{SpellID: 10497}', MAGMA = '{SpellID: 10587}', FS = '{SpellID: 10448}', SS = '{SpellID: 17364}',
    LB = '{SpellID: 15208}', ES = '{SpellID: 10414}', FN = '{SpellID: 408345}', RF = '{SpellID: 425336}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function stacks(s) { return up(s, 'mw') ? s.x.mw : 0; }
  var wfTotem = { key: 'wf', id: 10610, kind: 8, hit: 623, crit: 1245, critP: 0.303, spread: 0.1 };
  var wfWeapon = { key: 'wfw', id: 439440, kind: 9, hit: 652, crit: 1304, critP: 0.304, spread: 0.1 };
  var M = {
    id: 'enhancement', fair: true, melee: true, dur: 180, mana: 6400, manaRate: 56.6, travel: 0, pet: { dps: 51 },
    haste: { flurry: 1.3, rf: 1.3 }, burst: { from: 0, to: 30, mult: 1.0 },
    start: { mana: 5104, aura: { air: 116, earth: 118, water: 117 }, x: { mw: 0, flurry: 0 }, land: [{ at: -1, key: MAGMA }] },
    auto: { first: 0.05, speed: 3.55, dmg: { kind: 1, hit: 567, crit: 1135, critP: 0.305, glanceP: 0.426, glance: 369, spread: 0.1 } },
    spells: {},
    shown: { ss: { id: 17364, l: 'Stormstrike', target: true, mine: true }, mw: { id: 408505, l: 'Maelstrom Weapon', stacks: 'mw' }, ready: { id: 408501, l: 'Maelstrom ready' }, flurry: { id: 16257, l: 'Flurry' }, rf: { id: 425336, l: 'Rage of the Farseer' } }
  };
  M.spells[AIR] = { id: 10614, cd: 0, gcd: 1, cast: 0, cost: 250, aura: { name: 'air', dur: 120 } };
  M.spells[EARTH] = { id: 10442, cd: 0, gcd: 1, cast: 0, cost: 225, aura: { name: 'earth', dur: 120 } };
  M.spells[WATER] = { id: 10497, cd: 0, gcd: 1, cast: 0, cost: 100, aura: { name: 'water', dur: 120 } };
  M.spells[MAGMA] = { id: 10587, cd: 0, gcd: 1, cast: 0, cost: 650, aura: { name: 'fire', dur: 40.7 }, stream: { dps: 63.8, dur: 40.7, max: 1 } };
  M.spells[RF] = { id: 425336, cd: 180, gcd: 0, cast: 0, cost: 0, aura: { name: 'rf', dur: 25 } };
  M.spells[FS] = { id: 10448, cd: 5.4, shares: ES, gcd: 1.44, cast: 0, cost: 170, pick: function () { return flame; } };
  var flame = { cost: 170, dmg: { kind: 2, hit: 459, crit: 689, critP: 0.24, spread: 0.05 }, dot: { dur: 21, every: 3, dmg: { kind: 3, hit: 146, crit: 219, critP: 0.247, spread: 0.04 } } };
  M.spells[SS] = { id: 17364, cd: 7.5, gcd: 1.5, cast: 0, cost: 122, dmg: { kind: 4, hit: 529, crit: 1059, critP: 0.31, miss: 0.025, spread: 0.1 }, aura: { name: 'ss', dur: 12 } };
  M.spells[LB] = { id: 15208, cd: 0, gcd: 1.44, cast: 2.5, cost: 220, pick: function (s) { return bolt[stacks(s)]; }, castFor: function (s) { return 2.5 * (1 - 0.2 * stacks(s)); } };
  // each stack of Maelstrom Weapon takes a fifth off Lightning Bolt's cast time and its cost
  var bolt = [], n;
  for (n = 0; n <= 5; n++) bolt[n] = { cost: Math.round(220 * (1 - 0.2 * n)), dmg: { kind: 5, hit: 1711, crit: 2559, critP: 0.245, spread: 0.06 } };
  M.spells[ES] = { id: 10414, cd: 5.4, shares: FS, gcd: 1.44, cast: 0, cost: 215, dmg: { kind: 6, hit: 952, crit: 1428, critP: 0.248, spread: 0.05 } };
  M.spells[FN] = { id: 408345, cd: 6, gcd: 1.44, cast: 0, cost: 331, dmg: { kind: 7, hit: 484, crit: 726, critP: 0.25, spread: 0.08 } };

  M.mark = function (M, s, key) { return (key === LB || key === ES) && up(s, 'ss'); };
  M.can = function (M, s, key) { return key !== FN || up(s, 'fire'); };
  // Stormstrike's mark: 20% on the next Lightning Bolt or Earth Shock. The averages have it on about 62% of them, so they are the 1.124.
  M.scale = function (M, s, key, p) { if (key !== LB && key !== ES) return 1; return (p.marked ? 1.2 : 1) / 1.124; };
  M.pressed = function (M, s, key) {
    if (key === LB) { s.x.mw = 0; s.aura.mw = 0; s.aura.ready = 0; }
    if ((key === LB || key === ES) && up(s, 'ss')) s.x.spend = 1;
  };
  function stack(s) {
    if (LIGHT.roll(s, 93) >= 0.77) return;
    s.x.mw = Math.min(5, stacks(s) + 1); s.aura.mw = s.t + 30; if (s.x.mw === 1) s.auraFrom.mw = s.t;
    if (s.x.mw === 5 && !up(s, 'ready')) { s.aura.ready = s.t + 30; s.auraFrom.ready = s.t; }
  }
  M.hit = function (M, s, p) {
    if (p.key === 'auto') {
      if (s.x.flurry > 0) { s.x.flurry = s.x.flurry - 1; if (s.x.flurry === 0) s.aura.flurry = 0; }
      stack(s);
      if (up(s, 'air') && LIGHT.roll(s, 94) < 0.256) LIGHT.hurt(M, s, wfTotem, 'wf', s.t, false);
      if (LIGHT.roll(s, 95) < 0.278) { LIGHT.hurt(M, s, wfWeapon, 'wfw', s.t, false); LIGHT.hurt(M, s, wfWeapon, 'wfw', s.t, false); }
    }
    if (p.key === 'wfw') stack(s);
    if (p.crit && (p.key === 'auto' || p.key === 'wf' || p.key === 'wfw' || p.key === SS)) { s.x.flurry = 3; s.aura.flurry = s.t + 15; s.auraFrom.flurry = s.t; }      // any melee crit: the next three swings are 30% faster
    if ((p.key === LB || p.key === ES) && s.x.spend) { s.x.spend = 0; s.aura.ss = 0; }
  };
  M.autos = function (M, s) {
    if (s.t - (s.used.pot || -999) >= 120 && s.mana < 0.75 * M.mana && M.mana - s.mana >= 1750) { s.used.pot = s.t; s.mana = s.mana + 1707; }
    else if (s.t - (s.used.rune || -999) >= 120 && s.mana < 0.7 * M.mana) { s.used.rune = s.t; s.mana = s.mana + 1200; }
  };
  var totems = [[AIR, 'air'], [EARTH, 'earth'], [WATER, 'water'], [MAGMA, 'fire']];
  M.list = function (M, s, when) {
    var free = LIGHT.ready(M, s, ES), i, k = null, sc = Math.max(s.cd[ES] || 0, 0);
    if (free < s.t) free = s.t;
    // Rage of the Farseer is off the global cooldown: it goes the moment it is ready.
    if ((s.cd[RF] || 0) <= s.t) { if (when) return s.t; return RF; }
    // the earliest moment something on the list can go
    var gcdAt = s.gcd > s.t ? s.gcd : s.t; if (s.cast && s.cast.e > gcdAt) gcdAt = s.cast.e;
    if (when) {
      var at = null, c;
      function take(x) { if (x < gcdAt) x = gcdAt; if (at === null || x < at) at = x; }
      for (i = 0; i < 4; i++) take((s.aura[totems[i][1]] || 0) - 2);
      take(s.dot[FS] ? Math.max(s.dot[FS].end, s.cd[FS] || 0) : (s.cd[FS] || 0));
      take(s.cd[SS] || 0); take(s.cd[ES] || 0); if (up(s, 'fire')) take(s.cd[FN] || 0);
      if (stacks(s) >= 5) take(gcdAt);
      c = s.cd[RF] || 0; if (at === null || c < at) at = c;
      return at;
    }
    if (gcdAt > s.t + 1e-9) return null;
    for (i = 0; i < 4; i++) if ((s.aura[totems[i][1]] || 0) - s.t <= 2) { k = totems[i][0]; break; }
    if (!k && !s.dot[FS] && (s.cd[FS] || 0) <= s.t + 1e-9) k = FS;
    if (!k && (s.cd[SS] || 0) <= s.t + 1e-9) k = SS;
    if (!k && stacks(s) >= 5) k = LB;
    if (!k && (s.cd[ES] || 0) <= s.t + 1e-9) k = ES;
    if (!k && up(s, 'fire') && (s.cd[FN] || 0) <= s.t + 1e-9) k = FN;
    if (k && LIGHT.cost(M, s, k) > s.mana) k = null;
    return k;
  };
  LIGHT_SPECS.enhancement = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
