// Feral cat druid as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: energy, combo points with Primal Fury's extra point on a crit, Shred and Rake missing about one time in ten and
// handing back 80% of their energy, Rake and Rip with their ticks, Ferocious Bite, Shifting Power's 40 energy every 8 seconds,
// Faerie Fire, Thistle Tea, the list pooling energy from 4 points up (60 for a builder, 65 for a Bite), the run in before the first press.
// Folded into the swing: Windfury Totem and the small procs. Folded into the averages: Clearcasting (as cheaper Shreds),
// the weapon swap, potions, the trinket.
// Left out: mana. Shifting Power costs 684 of it and the sim's cat never runs dry in 5 minutes on this gear, so Innervate and
// Cat Form have no buttons here.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var SHRED = '{SpellID: 9830}', RAKE = '{SpellID: 9904}', RIP = '{SpellID: 9896}', BITE = '{SpellID: 22829}', SP = '{SpellID: 1322605}', FF = '{SpellID: 9907}', TEA = '{ItemID: 7676}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function left(s, k) { return s.dot[k] ? s.dot[k].end - s.t : 0; }
  function add(s, n) { s.x.cp = Math.min(5, s.x.cp + n); }
  var M = {
    id: 'cat', fair: true, melee: true, power: 'energy', dur: 180, mana: 100, manaRate: 10, travel: 0, haste: {}, burst: { from: 0, to: 30, mult: 1.08 },
    start: { gcd: 1.91, aura: { ff: 40 }, x: { cp: 0 }, cd: {} },
    auto: { first: 1.91, speed: 0.923, dmg: { kind: 1, hit: 255, crit: 508, critP: 0.492, glanceP: 0.448, glance: 164, miss: 0.105, spread: 0.1 } },
    spells: {},
    shown: { ff: { id: 9907, l: 'Faerie Fire', target: true } }
  };
  M.spells[SHRED] = { id: 9830, cd: 0, gcd: 1, cast: 0, cost: 38, dmg: { kind: 3, hit: 666, crit: 1463, critP: 0.4427, miss: 0.106, spread: 0.1 } };
  M.spells[RAKE] = { id: 9904, cd: 0, gcd: 1, cast: 0, cost: 35, dmg: { kind: 4, hit: 281, crit: 620, critP: 0.441, miss: 0.103, spread: 0.1 },
    dot: { dur: 9, every: 3, dmg: { kind: 5, hit: 248, crit: 547, critP: 0.438, spread: 0.05 } } };
  var rip = [null], n;
  for (n = 1; n <= 5; n++) rip[n] = { cost: 30, dot: { dur: 14, every: 2, dmg: { kind: 6, hit: 359 * (0.37 + 0.14 * n), crit: 791 * (0.37 + 0.14 * n), critP: 0.439, spread: 0.05 } } };
  M.spells[RIP] = { id: 9896, cd: 0, gcd: 1, cast: 0, cost: 30, pick: function (s) { return rip[s.x.cp > 0 ? s.x.cp : 1]; } };
  var bite = [null];
  for (n = 1; n <= 5; n++) bite[n] = { cost: 35, dmg: { kind: 7, hit: 1280 * (0.37 + 0.14 * n), crit: 2828 * (0.37 + 0.14 * n), critP: 0.44, miss: 0.105, spread: 0.1 } };
  M.spells[BITE] = { id: 22829, cd: 0, gcd: 1, cast: 0, cost: 35, pick: function (s) { return bite[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[SP] = { id: 1322605, cd: 8, gcd: 1, cast: 0, cost: 0, mana: 40 };
  M.spells[FF] = { id: 9907, cd: 6, gcd: 1, cast: 0, cost: 0, aura: { name: 'ff', dur: 40 } };
  M.spells[TEA] = { id: 7676, cd: 300, gcd: 0, cast: 0, cost: 0, mana: 88 };

  M.can = function (M, s, key) { return (key !== RIP && key !== BITE) || s.x.cp > 0; };
  M.hit = function (M, s, p) { if (p.key === SHRED || p.key === RAKE) add(s, p.crit ? 2 : 1); };
  M.missed = function (M, s, p) { if (p.key === SHRED || p.key === RAKE || p.key === BITE) s.mana = Math.min(M.mana, s.mana + 0.8 * M.spells[p.key].cost); };
  M.pressed = function (M, s, key) { if (key === RIP || key === BITE) s.x.cp = 0; };
  M.list = function (M, s, when) {
    var k, at, need, end = s.dur - s.t, cp = s.x.cp, r = left(s, RIP), free = Math.max(s.t, s.gcd), wait = 0, tea;
    if (!up(s, 'ff') && ok(s, FF)) { k = FF; need = 0; }
    else if (end <= 1 && cp >= 2) { k = BITE; need = 35; }
    else if (cp >= 4 && r >= 4 && s.mana >= 65) { k = BITE; need = 65; }
    else if (ok(s, SP) && s.mana <= 53) { k = SP; need = 0; }
    else if (cp >= 5 && end < 8) { k = BITE; need = 35; }
    else if (cp >= 4 && r <= 0 && end >= 8 && (cp >= 5 || s.mana < 68)) { k = RIP; need = 30; }      // at 4 points only when one more builder would leave too little for it
    else if (cp >= 4 && r >= 4) { k = BITE; need = 65; }      // pooling for the Bite
    else if (!s.dot[RAKE] && end >= 3) { k = RAKE; need = 35; }
    else { k = SHRED; need = cp >= 4 ? 60 : 38; }
    at = Math.max(s.t + wait, LIGHT.ready(M, s, k), s.mana >= need ? s.t : s.t + (need - s.mana) / 10);
    tea = k !== SP && k !== FF && ok(s, TEA) && s.mana + (free - s.t) * 10 <= 15;
    if (tea) at = free;
    if (when) return (s.cd[SP] || 0) > s.t && s.cd[SP] < at ? Math.max(s.cd[SP], free) : at;
    if (at > s.t + 1e-9) return null;
    if (tea) return TEA;
    return k;
  };
  LIGHT_SPECS.cat = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
