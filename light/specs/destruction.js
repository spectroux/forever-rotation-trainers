// Destruction warlock as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: Immolate, Corruption, Bane of Doom's single tick after a minute, Amplify Curse and Bane of Agony at the end,
// Conflagrate, Shadowburn and the Flame buff it gives for 20 seconds, Incinerate doing a quarter more with Immolate up,
// Life Tap, the Soul Fire and Immolate cast before the pull, a rune and a potion.
// Folded into the averages: the succubus (68 a second with the small item procs), what the Flame and Shadow buffs add,
// Amplify Curse's share of Bane of Agony, Blood Fury, trinkets. Left out: Death Coil in the last second and a half,
// and the health Life Tap costs.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var COE = '{SpellID: 1311680}', DOOM = '{SpellID: 603}', AMP = '{SpellID: 18288}', AGONY = '{SpellID: 11713}', IMMO = '{SpellID: 11668}', CORR = '{SpellID: 11672}',
    CONF = '{SpellID: 18932}', SB = '{SpellID: 18871}', INC = '{SpellID: 1293813}', TAP = '{SpellID: 11689}', SP = '{SpellID: 17923}', SF = '{SpellID: 17924}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  var M = {
    id: 'destruction', fair: true, dur: 180, mana: 5814, manaRate: 26.6, travel: 0, pet: { dps: 68.3 }, haste: {},
    start: { mana: 4980, gcd: 1.4, aura: {}, x: {}, land: [{ at: 0, key: SF }, { at: 1.4, key: IMMO }] },
    spells: {},
    shown: { immo: { id: 11668, l: 'Immolate', target: true, mine: true }, corr: { id: 11672, l: 'Corruption', target: true, mine: true }, doom: { id: 603, l: 'Bane of Doom', target: true, mine: true },
      agony: { id: 11713, l: 'Bane of Agony', target: true, mine: true }, flame: { id: 426311, l: 'Flame' }, amp: { id: 18288, l: 'Amplify Curse' } }
  };
  M.spells[SF] = { id: 17924, cd: 0, gcd: 1.5, cast: 4, cost: 302, dmg: { kind: 1, hit: 1399, crit: 2798, critP: 0.19, spread: 0.06 } };
  M.spells[COE] = { id: 1311680, cd: 0, gcd: 1.5, cast: 0, cost: 200, aura: { name: 'coe', dur: 600 } };
  M.spells[DOOM] = { id: 603, cd: 60, gcd: 1.5, cast: 0, cost: 300, aura: { name: 'doom', dur: 60 }, dot: { dur: 60, every: 60, dmg: { kind: 2, hit: 6694, crit: 13377, critP: 0.2, spread: 0.02 } } };
  M.spells[AMP] = { id: 18288, cd: 180, gcd: 0, cast: 0, cost: 0, aura: { name: 'amp', dur: 30 } };
  M.spells[AGONY] = { id: 11713, cd: 0, gcd: 1.5, cast: 0, cost: 215, aura: { name: 'agony', dur: 24 }, dot: { dur: 24, every: 2, dmg: { kind: 3, hit: 276, crit: 550, critP: 0.247, spread: 0.03 } } };
  M.spells[IMMO] = { id: 11668, cd: 0, gcd: 1.5, cast: 1.5, cost: 333, aura: { name: 'immo', dur: 15 },
    dmg: { kind: 4, hit: 669, crit: 1338, critP: 0.208, spread: 0.05 }, dot: { dur: 15, every: 3, dmg: { kind: 5, hit: 230, crit: 461, critP: 0.213, spread: 0.03 } } };
  M.spells[CORR] = { id: 11672, cd: 0, gcd: 1.5, cast: 0, cost: 290, aura: { name: 'corr', dur: 18 }, dot: { dur: 18, every: 3, dmg: { kind: 6, hit: 315, crit: 630, critP: 0.212, spread: 0.03 } } };
  M.spells[CONF] = { id: 18932, cd: 10, gcd: 1.5, cast: 0, cost: 230, dmg: { kind: 7, hit: 923, crit: 1847, critP: 0.463, spread: 0.06 } };
  M.spells[SB] = { id: 18871, cd: 15, gcd: 1.5, cast: 0, cost: 328, aura: { name: 'flame', dur: 20 }, dmg: { kind: 8, hit: 907, crit: 1814, critP: 0.215, spread: 0.06 } };
  M.spells[INC] = { id: 1293813, cd: 0, gcd: 1.5, cast: 2, cost: 292, dmg: { kind: 9, hit: 1476, crit: 2953, critP: 0.213, spread: 0.06 } };
  M.spells[SP] = { id: 17923, cd: 0, gcd: 1.5, cast: 1.5, cost: 151, dmg: { kind: 10, hit: 728, crit: 1456, critP: 0.39, spread: 0.06 } };
  M.spells[TAP] = { id: 11689, cd: 0, gcd: 1.5, cast: 0, cost: 0, mana: 752 };

  M.can = function (M, s, key) { return key !== CONF || up(s, 'immo'); };
  M.scale = function (M, s, key) { return key === INC && !up(s, 'immo') ? 0.8 : 1; };      // the averages were measured with Immolate up
  M.pressed = function (M, s, key) {
    if (key === AGONY) s.aura.amp = 0;
    if (key === DOOM) { delete s.dot[AGONY]; s.aura.agony = 0; }      // one bane at a time: a new one takes the other off
    if (key === AGONY) { delete s.dot[DOOM]; s.aura.doom = 0; }
  };
  M.autos = function (M, s) {
    if (s.mana < 0.7 * M.mana && s.t - (s.used.rune || -999) >= 120) { s.used.rune = s.t; s.mana = s.mana + 1199; }
    else if (s.mana < 0.5 * M.mana && s.t - (s.used.pot || -999) >= 120) { s.used.pot = s.t; s.mana = s.mana + 1804; }
  };
  M.list = function (M, s, when) {
    var at = LIGHT.ready(M, s, INC), k, left = s.dur - s.t, bane = !up(s, 'doom') && !up(s, 'agony') && left > 24;
    if (at < s.t) at = s.t;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (!up(s, 'coe')) k = COE;
    else if (left > 60 && ok(s, DOOM)) k = DOOM;
    else if (bane && ok(s, AMP)) return AMP;
    else if (bane) k = AGONY;
    else if (!up(s, 'immo') && left > 15) k = IMMO;
    else if (!up(s, 'corr') && left > 18) k = CORR;
    else if (ok(s, CONF) && up(s, 'immo')) k = CONF;
    else if (ok(s, SB)) k = SB;
    else if (left < 2) k = SP;
    else if (s.mana < 0.35 * M.mana && left > 60) k = TAP;
    else if ((s.aura.immo || 0) - s.t < 2) k = IMMO;
    else k = INC;
    if (LIGHT.cost(M, s, k) > s.mana) k = TAP;
    return k;
  };
  LIGHT_SPECS.destruction = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
