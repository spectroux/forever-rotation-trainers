// Mutilate rogue as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: energy, combo points, both daggers' swings with Slice and Dice (30%), Mutilate's two points and Seal Fate's extra
// one (80% of the time here), Eviscerate by points, Cold Blood, Slice and Dice lasting longer with more points, Ruthlessness
// (60% for a point after a finisher), Relentless Strikes (20% a point for 25 energy), Shank's energy, Vanish into Garrote at
// the start, Thistle Tea.
// Folded into the swings: Windfury Totem, both poisons and the weapon and trinket procs. Folded into the averages: Mutilate's
// two hits as one, its bonus on a poisoned target, the potion, the trinket. Venom is shown for 6 seconds after each Shank.
// Simplified: a swing under way keeps its length when Slice and Dice starts or ends.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var MUT = '{SpellID: 1241584}', EV = '{SpellID: 11300}', SND = '{SpellID: 6774}', SHANK = '{SpellID: 1329549}',
    CB = '{SpellID: 14177}', VAN = '{SpellID: 1857}', GAR = '{SpellID: 11290}', TEA = '{ItemID: 7676}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function add(s, n) { s.x.cp = Math.min(5, s.x.cp + n); }
  var M = {
    id: 'mutilate', fair: true, melee: true, power: 'energy', dur: 180, mana: 100, manaRate: 10, travel: 0, haste: { snd: 1.3 }, burst: { from: 0, to: 30, mult: 1.05 },
    start: { aura: {}, x: { cp: 0 }, cd: {} },
    auto: { first: 0.03, speed: 1.6, dmg: { kind: 1, hit: 436, crit: 869, critP: 0.459, glanceP: 0.451, glance: 283, miss: 0.113, spread: 0.1 } },
    auto2: { first: 0.85, speed: 1.7, dmg: { kind: 2, hit: 255, crit: 508, critP: 0.4603, glanceP: 0.4516, glance: 167, miss: 0.1143, spread: 0.1 } },
    spells: {},
    shown: { snd: { id: 6774, l: 'Slice and Dice' }, venom: { id: 1310703, l: 'Venom' }, cb: { id: 14177, l: 'Cold Blood' } }
  };
  M.spells[MUT] = { id: 1241584, cd: 0, gcd: 1, cast: 0, cost: 60, dmg: { kind: 3, hit: 746, crit: 1643, critP: 0.575, miss: 0.016, spread: 0.1 } };
  var evis = [null], base = [0, 430, 716, 1002, 1289, 1574], n;
  for (n = 1; n <= 5; n++) evis[n] = { cost: 15, dmg: { kind: 4, hit: base[n], crit: base[n] * 2, critP: 0.42, spread: 0.1 } };
  M.spells[EV] = { id: 11300, cd: 0, gcd: 1, cast: 0, cost: 15, pick: function (s) { return evis[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[SND] = { id: 6774, cd: 0, gcd: 1, cast: 0, cost: 25 };
  M.spells[SHANK] = { id: 1329549, cd: 10, gcd: 1, cast: 0, cost: 5, mana: 25, aura: { name: 'venom', dur: 6 }, dmg: { kind: 5, hit: 60, crit: 121, critP: 0.42, spread: 0.1 } };
  M.spells[CB] = { id: 14177, cd: 180, gcd: 0, cast: 0, cost: 0, aura: { name: 'cb', dur: 60 } };
  M.spells[VAN] = { id: 1857, cd: 300, gcd: 0, cast: 0, cost: 0, aura: { name: 'vanish', dur: 10 } };
  M.spells[GAR] = { id: 11290, cd: 0, gcd: 1, cast: 0, cost: 50, dot: { dur: 27, every: 3, dmg: { kind: 6, hit: 167, crit: 334, critP: 0.433, spread: 0.05 } } };
  M.spells[TEA] = { id: 7676, cd: 300, gcd: 0, cast: 0, cost: 0, mana: 94 };

  M.can = function (M, s, key) {
    if (key === EV || key === SND) return s.x.cp > 0;
    if (key === GAR) return up(s, 'vanish');
    return true;
  };
  M.scale = function () { return 1; };      // calibrated: brings the 3 minute figure level with the sim's
  M.crit = function (M, s, key) { return key === EV && up(s, 'cb') ? 1 : 0; };
  M.hit = function (M, s, p) { if (p.key === MUT) add(s, LIGHT.roll(s, 94) < 0.8 ? 3 : 2); };
  M.pressed = function (M, s, key) {
    if (key === GAR) { add(s, 1); s.aura.vanish = 0; s.aura.gar = s.t + 27; }
    if (key === SND) { s.aura.snd = s.t + (6 + 3 * s.x.cp) * 1.45; s.auraFrom.snd = s.t; }
    if (key === EV) s.aura.cb = 0;
    if (key === EV || key === SND) {
      if (LIGHT.roll(s, 95) < 0.2 * s.x.cp) s.mana = Math.min(M.mana, s.mana + 25);
      s.x.cp = LIGHT.roll(s, 92) < 0.6 ? 1 : 0;
    }
  };
  M.list = function (M, s, when) {
    var k, at, end = s.dur - s.t, cp = s.x.cp, tea;
    if (up(s, 'vanish')) k = GAR;
    else if (ok(s, SHANK) && s.mana <= 80) k = SHANK;
    else if (!up(s, 'snd') && cp >= 1 && end > 6) k = SND;
    else if (cp >= 3) k = EV;
    else k = MUT;
    at = Math.max(s.t, LIGHT.ready(M, s, k), LIGHT.afford(M, s, k));
    // Thistle Tea is off the global cooldown: it goes the moment a press could, if energy is 15 or less then
    tea = k !== SHANK && k !== GAR && ok(s, TEA) && s.x.cp < 5 && s.mana + (Math.max(s.t, s.gcd) - s.t) * 10 <= 15;
    if (tea) at = Math.max(s.t, s.gcd);
    if (when) return (s.cd[SHANK] || 0) > s.t && s.cd[SHANK] < at ? s.cd[SHANK] : at;
    if (at > s.t + 1e-9) return null;
    if (ok(s, VAN) && !up(s, 'gar') && !up(s, 'vanish') && s.mana >= 50 && cp < 5 && s.t >= 1 && s.gcd <= s.t + 1e-9) return VAN;
    if (tea) return TEA;
    if (k === EV && cp >= 4 && ok(s, CB)) return CB;
    return k;
  };
  LIGHT_SPECS.mutilate = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
