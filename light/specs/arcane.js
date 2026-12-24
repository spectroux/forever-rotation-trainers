// Arcane mage as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: Arcane Blast's charges and what they do to its cost, Missile Barrage, Arcane Missiles as a channel, Arcane Power,
// Presence of Mind on Arcane Wrath, Evocation, mana gems and potions. Folded into the averages: Clearcasting (as cheaper
// casts), the spell damage the charges give, trinkets, racial, the small item procs (26 a second).
// Estimates: Missile Barrage is a 20.5% chance on each Arcane Blast, Fire Blast and Arcane Wrath cast and lasts 15 seconds.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var AB = '{SpellID: 1239700}', AM = '{SpellID: 10212}', AW = '{SpellID: 1326082}', FB = '{SpellID: 10199}', AP = '{SpellID: 12042}', PM = '{SpellID: 12043}', EV = '{SpellID: 12051}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function charges(s) { return up(s, 'ab') ? s.x.ab : 0; }
  var M = {
    id: 'arcane', fair: true, dur: 180, mana: 7722, manaRate: 90, travel: 0, pet: { dps: 26 }, haste: {},
    start: { aura: {}, x: { ab: 0 }, cd: {}, land: [{ at: 0, key: AW }] },
    spells: {},
    shown: { ab: { id: 400573, l: 'Arcane Blast stacks', stacks: 'ab' }, mb: { id: 400589, l: 'Missile Barrage' }, ap: { id: 12042, l: 'Arcane Power' }, pom: { id: 12043, l: 'Presence of Mind' } }
  };
  M.start.cd[AW] = 6;
  var blast = [], n, apCost = 1.3;
  for (n = 0; n <= 4; n++) blast[n] = { cost: Math.round(182 * (1 + n) * 0.87), dmg: { kind: 1, hit: 762, crit: 1524, critP: 0.39, spread: 0.06 } };
  M.spells[AB] = { id: 1239700, cd: 0, gcd: 1.47, cast: 1.47, cost: 158, pick: function (s) { return blast[charges(s)]; } };
  var barrage = { cost: 0, waves: 5, wave: { kind: 2, hit: 535, crit: 1072, critP: 0.292, spread: 0.06 } };
  var missiles = { cost: 595, waves: 5, wave: barrage.wave };
  M.spells[AM] = { id: 10212, cd: 0, gcd: 1.47, cast: 5, channel: true, cost: 595, pick: function (s) { return up(s, 'mb') ? barrage : missiles; }, castFor: function (s) { return up(s, 'mb') ? 2.63 : 4.9; } };
  M.spells[AW] = { id: 1326082, cd: 6, cdAfter: true, gcd: 1.47, cast: 2.94, cost: 342, castFor: function (s) { return up(s, 'pom') ? 0.001 : 2.94; }, dmg: { kind: 3, hit: 2127, crit: 4263, critP: 0.293, spread: 0.06 } };
  M.spells[FB] = { id: 10199, cd: 8, gcd: 1.47, cast: 0, cost: 323, dmg: { kind: 4, hit: 1016, crit: 1526, critP: 0.328, spread: 0.06 } };
  M.spells[AP] = { id: 12042, cd: 120, gcd: 0, cast: 0, cost: 0, aura: { name: 'ap', dur: 15 } };
  M.spells[PM] = { id: 12043, cd: 180, gcd: 0, cast: 0, cost: 0, aura: { name: 'pom', dur: 15 } };
  M.spells[EV] = { id: 12051, cd: 480, gcd: 1.47, cast: 8, cost: 0, mana: 4613 };

  // Arcane Power: 30% more damage for 15 seconds. It is up for 30 of the 180 seconds the averages were measured over (5%),
  // and about as much again comes from hits that pierce, which the hit and crit averages leave out. The two cancel.
  M.scale = function (M, s) { return up(s, 'ap') ? 1.3 : 1; };
  M.pressed = function (M, s, key) {
    if (key === AB) { if (!up(s, 'ab')) { s.x.ab = 1; s.aura.ab = s.t + 18; s.auraFrom.ab = s.t; } else s.x.ab = Math.min(4, s.x.ab + 1); }      // 18 seconds from the first charge, then they all go
    if (key === AM) s.aura.mb = 0;
    if (key === AW) s.aura.pom = 0;
    if ((key === AB || key === FB || key === AW) && LIGHT.roll(s, 92) < 0.205) { s.aura.mb = s.t + 15; s.auraFrom.mb = s.t; }
  };
  M.autos = function (M, s) {
    var need = M.mana - s.mana;
    if (!s.used.gem1 && need >= 1150) { s.used.gem1 = 1; s.mana = s.mana + 1101; }
    else if (s.t - (s.used.pot || -999) >= 120 && need >= 1900) { s.used.pot = s.t; s.mana = s.mana + 1820; }
    else if (s.used.gem1 && !s.used.gem2 && need >= 900) { s.used.gem2 = 1; s.mana = s.mana + 845; }
  };
  M.list = function (M, s, when) {
    var at = LIGHT.ready(M, s, AB), k, wrath;
    if (at < s.t) at = s.t;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    wrath = (s.cd[AW] || 0) <= s.t + 1e-9;
    if (s.mana <= 0.1 * M.mana && (s.cd[EV] || 0) <= s.t) return EV;
    if ((up(s, 'mb') || wrath) && (s.cd[AP] || 0) <= s.t) return AP;
    if (up(s, 'mb')) k = AM;
    else if (wrath && (s.cd[PM] || 0) <= s.t) return PM;
    else if (wrath) k = AW;
    else if ((s.cd[FB] || 0) <= s.t + 1e-9) k = FB;
    else k = AB;
    if (LIGHT.cost(M, s, k) > s.mana) k = (s.cd[FB] || 0) <= s.t && s.mana >= 323 ? FB : null;
    return k;
  };
  LIGHT_SPECS.arcane = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
