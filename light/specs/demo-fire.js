// Demonology warlock, Fire Brand, as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: Demonic Brand (Searing Pain puts it on the target for 10 seconds and the imp's Firebolts do more while it is there),
// Immolate, Corruption, Bane of Doom's single tick after a minute, Bane of Agony at the end, Decimation (a Searing Pain that
// lands in the last 35% of the fight gives it for 10 seconds) and Soul Fire under it, Life Tap, the Soul Fire and Immolate
// cast before the pull, runes and potions.
// Read off the sim's presses: Bane of Doom puts Soul Fire on its one minute cooldown too, and a Soul Fire cast under
// Decimation takes 2.4 seconds and can go again 6 seconds after it lands.
// Folded into the averages: the imp's own damage (133 a second with the small item procs), Blood Fury, trinkets.
// Simplified: the brand is worth the same each second it is up. Soul Fire is refused here without Decimation, where the game
// lets you cast the slow one for a Soul Shard. Left out: Death Coil in the last second and a half.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var COE = '{SpellID: 1311680}', DOOM = '{SpellID: 603}', AGONY = '{SpellID: 11713}', IMMO = '{SpellID: 11668}', CORR = '{SpellID: 11672}', SF = '{SpellID: 17924}', TAP = '{SpellID: 11689}', SP = '{SpellID: 17923}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  var M = {
    id: 'demo-fire', fair: true, dur: 180, mana: 6744, manaRate: 28.3, travel: 0, pet: { dps: 132.6 }, haste: {},
    start: { mana: 6060, gcd: 1.4, aura: {}, x: {}, land: [{ at: 0, key: SF }, { at: 1.4, key: IMMO }] },
    spells: {},
    shown: { immo: { id: 11668, l: 'Immolate', target: true, mine: true }, corr: { id: 11672, l: 'Corruption', target: true, mine: true }, doom: { id: 603, l: 'Bane of Doom', target: true, mine: true },
      agony: { id: 11713, l: 'Bane of Agony', target: true, mine: true }, brand: { id: 1293696, l: 'Demonic Brand', target: true, mine: true }, dec: { id: 440873, l: 'Decimation' } }
  };
  M.spells[COE] = { id: 1311680, cd: 0, gcd: 1.5, cast: 0, cost: 200, aura: { name: 'coe', dur: 600 } };
  M.spells[DOOM] = { id: 603, cd: 60, shares: SF, gcd: 1.5, cast: 0, cost: 300, aura: { name: 'doom', dur: 60 }, dot: { dur: 60, every: 60, dmg: { kind: 2, hit: 6165, crit: 9251, critP: 0.19, spread: 0.02 } } };
  M.spells[AGONY] = { id: 11713, cd: 0, gcd: 1.5, cast: 0, cost: 215, aura: { name: 'agony', dur: 24 }, dot: { dur: 24, every: 2, dmg: { kind: 3, hit: 185, crit: 278, critP: 0.197, spread: 0.03 } } };
  M.spells[IMMO] = { id: 11668, cd: 0, gcd: 1.5, cast: 1.5, cost: 370, aura: { name: 'immo', dur: 15 },
    dmg: { kind: 4, hit: 750, crit: 1500, critP: 0.188, spread: 0.05 }, dot: { dur: 15, every: 3, dmg: { kind: 5, hit: 261, crit: 522, critP: 0.202, spread: 0.03 } } };
  M.spells[CORR] = { id: 11672, cd: 0, gcd: 1.5, cast: 1.6, cost: 290, aura: { name: 'corr', dur: 18 }, dot: { dur: 18, every: 3, dmg: { kind: 6, hit: 271, crit: 406, critP: 0.199, spread: 0.03 } } };
  M.spells[SF] = { id: 17924, cd: 6, cdAfter: true, gcd: 1.5, cast: 2.4, cost: 335, dmg: { kind: 7, hit: 2013, crit: 4025, critP: 0.193, spread: 0.06 } };
  M.spells[SP] = { id: 17923, cd: 0, gcd: 1.5, cast: 1.5, cost: 168, aura: { name: 'brand', dur: 10 }, stream: { dps: 102, dur: 10, max: 1 }, dmg: { kind: 10, hit: 815, crit: 1630, critP: 0.291, spread: 0.06 } };
  M.spells[TAP] = { id: 11689, cd: 0, gcd: 1.5, cast: 0, cost: 0, mana: 615 };

  M.can = function (M, s, key) { return key !== SF || up(s, 'dec'); };
  M.landed = function (M, s, key) {
    if (key === SP && s.t >= 0.65 * s.dur) { if (!up(s, 'dec')) s.auraFrom.dec = s.t; s.aura.dec = s.t + 10; }
  };
  M.pressed = function (M, s, key) {
    if (key === DOOM) { delete s.dot[AGONY]; s.aura.agony = 0; }      // one bane at a time: a new one takes the other off
    if (key === AGONY) { delete s.dot[DOOM]; s.aura.doom = 0; }
  };
  M.autos = function (M, s) {
    if (s.mana < 0.7 * M.mana && s.t - (s.used.rune || -999) >= 120) { s.used.rune = s.t; s.mana = s.mana + 1198; }
    else if (s.mana < 0.5 * M.mana && s.t - (s.used.pot || -999) >= 120) { s.used.pot = s.t; s.mana = s.mana + 1847; }
  };
  M.list = function (M, s, when) {
    var at = LIGHT.ready(M, s, SP), k, left = s.dur - s.t;
    if (at < s.t) at = s.t;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (!up(s, 'coe')) k = COE;
    else if (left > 60 && ok(s, DOOM)) k = DOOM;
    else if ((s.aura.brand || 0) - s.t < 2.5) k = SP;
    else if (!up(s, 'doom') && !up(s, 'agony') && left > 24) k = AGONY;
    else if (!up(s, 'immo') && left > 15) k = IMMO;
    else if (!up(s, 'corr') && left > 18) k = CORR;
    else if (up(s, 'dec') && ok(s, SF) && left > 2.4) k = SF;
    else if (s.mana < 0.35 * M.mana && left > 60) k = TAP;
    else k = SP;
    if (LIGHT.cost(M, s, k) > s.mana) k = TAP;
    return k;
  };
  LIGHT_SPECS['demo-fire'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
