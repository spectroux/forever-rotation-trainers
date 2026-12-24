// Elemental shaman as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: Lightning Bolt, Chain Lightning's cooldown starting when the cast lands, Flame Shock and its ticks, Lightning Mastery
// taking half a second off Lightning Bolt, Searing Totem running out, the other totems, mana with a potion and a rune.
// Folded into the averages: Overload's extra bolts, Clearcasting (as cheaper casts), Revelation, trinkets, racial, the small
// item procs (8 a second). Left out: Lightning Bolt rank 8 under 20% mana, which the list here never reaches.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var AIR = '{SpellID: 10614}', EARTH = '{SpellID: 10442}', WATER = '{SpellID: 10497}', SEAR = '{SpellID: 10438}', FS = '{SpellID: 10448}',
    LB = '{SpellID: 15208}', CL = '{SpellID: 10605}', LM = '{SpellID: 16166}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  var M = {
    id: 'elemental', fair: true, dur: 180, mana: 5820, manaRate: 49.3, travel: 0, pet: { dps: 8.3 }, haste: {},
    start: { aura: { earth: 296, air: 297, water: 298 }, x: {}, land: [{ at: -1, key: SEAR }] },
    spells: {},
    shown: { fs: { id: 10448, l: 'Flame Shock', target: true, mine: true }, lm: { id: 16166, l: 'Lightning Mastery' } }
  };
  M.spells[AIR] = { id: 10614, cd: 0, gcd: 1, cast: 0, cost: 188, aura: { name: 'air', dur: 300 } };
  M.spells[EARTH] = { id: 10442, cd: 0, gcd: 1, cast: 0, cost: 169, aura: { name: 'earth', dur: 300 } };
  M.spells[WATER] = { id: 10497, cd: 0, gcd: 1, cast: 0, cost: 75, aura: { name: 'water', dur: 300 } };
  M.spells[SEAR] = { id: 10438, cd: 0, gcd: 1, cast: 0, cost: 128, aura: { name: 'fire', dur: 55 }, stream: { dps: 35.6, dur: 55, max: 1 } };
  M.spells[LM] = { id: 16166, cd: 120, gcd: 0, cast: 0, cost: 0, aura: { name: 'lm', dur: 15 } };
  M.spells[FS] = { id: 10448, cd: 6, gcd: 1.44, cast: 0, cost: 291, aura: { name: 'fs', dur: 21 },
    dmg: { kind: 1, hit: 533, crit: 1067, critP: 0.23, spread: 0.05 }, dot: { dur: 21, every: 3, dmg: { kind: 2, hit: 168, crit: 337, critP: 0.226, spread: 0.04 } } };
  M.spells[LB] = { id: 15208, cd: 0, gcd: 1.44, cast: 1.92, cost: 91, castFor: function (s) { return up(s, 'lm') ? 1.44 : 1.92; },
    dmg: { kind: 3, hit: 1305, crit: 2611, critP: 0.329, spread: 0.06 } };
  M.spells[CL] = { id: 10605, cd: 6, cdAfter: true, gcd: 1.44, cast: 1.92, cost: 205, dmg: { kind: 4, hit: 1408, crit: 2817, critP: 0.327, spread: 0.06 } };

  M.autos = function (M, s) {
    if (s.mana < 0.8 * M.mana && s.t - (s.used.pot || -999) >= 120) { s.used.pot = s.t; s.mana = s.mana + 1687; }
    else if (s.mana < 0.7 * M.mana && s.t - (s.used.rune || -999) >= 120) { s.used.rune = s.t; s.mana = s.mana + 1200; }
  };
  M.list = function (M, s, when) {
    var at = LIGHT.ready(M, s, LB), k;
    if (at < s.t) at = s.t;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (!up(s, 'earth')) k = EARTH;
    else if (!up(s, 'fire')) k = SEAR;
    else if (!up(s, 'water')) k = WATER;
    else if (!up(s, 'air')) k = AIR;
    else if (up(s, 'fs') && (s.cd[LM] || 0) <= s.t) return LM;
    else if (!up(s, 'lm') && (s.cd[CL] || 0) <= s.t + 1e-9) k = CL;
    else if (!up(s, 'fs') && (s.cd[FS] || 0) <= s.t + 1e-9) k = FS;
    else k = LB;
    if (LIGHT.cost(M, s, k) > s.mana) k = null;
    return k;
  };
  LIGHT_SPECS.elemental = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
