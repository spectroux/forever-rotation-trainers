// Demonology warlock, Shadow Brand, as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: Demonic Brand (Searing Pain puts it on the target for 10 seconds and the succubus's hits do more while it is there),
// Corruption, Bane of Doom's single tick after a minute, Bane of Agony at the end, Shadow Bolt, Life Tap, the Shadow Bolt and
// Corruption cast before the pull, runes and potions.
// Folded into the averages: the succubus's own damage (86 a second with the small item procs), Shadow Vulnerability,
// Blood Fury, trinkets. Simplified: the brand is worth the same each second it is up, where the game gives it six charges
// that the pet's hits use up, about one every 1.7 seconds. Left out: Death Coil in the last second and a half.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var COE = '{SpellID: 1311680}', DOOM = '{SpellID: 603}', AGONY = '{SpellID: 11713}', CORR = '{SpellID: 11672}', SB = '{SpellID: 11661}', TAP = '{SpellID: 11689}', SP = '{SpellID: 17923}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  var M = {
    id: 'demo-shadow', fair: true, dur: 180, mana: 6667, manaRate: 23.9, travel: 0, pet: { dps: 85.7 }, haste: {}, burst: { from: 40, to: 60, mult: 1.08 },      // Blood Fury and the trinket, which the list holds for the end of the first Bane of Doom
    start: { mana: 6050, gcd: 1.44, aura: {}, x: {}, land: [{ at: 0, key: SB }, { at: 1.44, key: CORR }] },
    spells: {},
    shown: { corr: { id: 11672, l: 'Corruption', target: true, mine: true }, doom: { id: 603, l: 'Bane of Doom', target: true, mine: true },
      agony: { id: 11713, l: 'Bane of Agony', target: true, mine: true }, brand: { id: 1293696, l: 'Demonic Brand', target: true, mine: true } }
  };
  M.spells[COE] = { id: 1311680, cd: 0, gcd: 1.44, cast: 0, cost: 200, aura: { name: 'coe', dur: 600 } };
  M.spells[DOOM] = { id: 603, cd: 60, gcd: 1.44, cast: 0, cost: 300, aura: { name: 'doom', dur: 60 }, dot: { dur: 60, every: 60, dmg: { kind: 2, hit: 9082, crit: 13555, critP: 0.165, spread: 0.02 } } };
  M.spells[AGONY] = { id: 11713, cd: 0, gcd: 1.44, cast: 0, cost: 215, aura: { name: 'agony', dur: 24 }, dot: { dur: 24, every: 2, dmg: { kind: 3, hit: 266, crit: 400, critP: 0.178, spread: 0.03 } } };
  M.spells[CORR] = { id: 11672, cd: 0, gcd: 1.44, cast: 1.54, cost: 290, aura: { name: 'corr', dur: 18 }, dot: { dur: 18, every: 3, dmg: { kind: 6, hit: 387, crit: 581, critP: 0.179, spread: 0.03 } } };
  M.spells[SB] = { id: 11661, cd: 0, gcd: 1.44, cast: 2.4, cost: 370, dmg: { kind: 9, hit: 1872, crit: 3745, critP: 0.175, spread: 0.06 } };
  M.spells[SP] = { id: 17923, cd: 0, gcd: 1.44, cast: 1.44, cost: 168, aura: { name: 'brand', dur: 10 }, stream: { dps: 105, dur: 10, max: 1 }, dmg: { kind: 10, hit: 594, crit: 1189, critP: 0.27, spread: 0.06 } };
  M.spells[TAP] = { id: 11689, cd: 0, gcd: 1.44, cast: 0, cost: 0, mana: 628 };

  M.pressed = function (M, s, key) {
    if (key === DOOM) { delete s.dot[AGONY]; s.aura.agony = 0; }      // one bane at a time: a new one takes the other off
    if (key === AGONY) { delete s.dot[DOOM]; s.aura.doom = 0; }
  };
  M.autos = function (M, s) {
    if (s.mana < 0.7 * M.mana && s.t - (s.used.rune || -999) >= 120) { s.used.rune = s.t; s.mana = s.mana + 1200; }
    else if (s.mana < 0.5 * M.mana && s.t - (s.used.pot || -999) >= 120) { s.used.pot = s.t; s.mana = s.mana + 1803; }
  };
  M.list = function (M, s, when) {
    var at = LIGHT.ready(M, s, SB), k, left = s.dur - s.t;
    if (at < s.t) at = s.t;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (!up(s, 'coe')) k = COE;
    else if (left > 60 && ok(s, DOOM)) k = DOOM;
    else if ((s.aura.brand || 0) - s.t < 2.5) k = SP;
    else if (!up(s, 'doom') && !up(s, 'agony') && left > 24) k = AGONY;
    else if (!up(s, 'corr') && left > 18) k = CORR;
    else if (left < 2.4) k = SP;
    else if (s.mana < 0.3 * M.mana && left > 60) k = TAP;
    else k = SB;
    if (LIGHT.cost(M, s, k) > s.mana) k = TAP;
    return k;
  };
  LIGHT_SPECS['demo-shadow'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
