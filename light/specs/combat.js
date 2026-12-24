// Combat rogue (Sinister Strike, Adrenaline Rush) as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: energy at 10 a second (20 under Adrenaline Rush), combo points, both weapons' swings with Slice and Dice (30%) and
// Blade Flurry (20%), Slice and Dice lasting longer with more points, Eviscerate by points, Cold Blood, Shank's energy,
// Ruthlessness (60% for a point after a finisher), Vanish into Garrote at the start, Thistle Tea.
// Folded into the swings: Windfury Totem, Sword Specialization, both poisons and the weapon and trinket procs, so they rise and
// fall with attack speed. Folded into the averages: Blood Fury, the potion, misses on the yellow attacks.
// Simplified: a swing under way keeps its length when Slice and Dice or Blade Flurry starts or ends.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var SS = '{SpellID: 11294}', EV = '{SpellID: 11300}', SND = '{SpellID: 6774}', SHANK = '{SpellID: 1329549}', AR = '{SpellID: 13750}', BF = '{SpellID: 13877}',
    CB = '{SpellID: 14177}', VAN = '{SpellID: 1857}', GAR = '{SpellID: 11290}', TEA = '{ItemID: 7676}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  var M = {
    id: 'combat', fair: true, melee: true, power: 'energy', dur: 180, mana: 100, manaRate: 10, travel: 0, haste: { snd: 1.3, bf: 1.2 }, burst: { from: 0, to: 30, mult: 1.07 },      // the potion, Blood Fury and the trinket at the pull
    start: { aura: { bf: 12 }, x: { cp: 0 }, cd: {} },
    auto: { first: 0.03, speed: 2.89, dmg: { kind: 1, hit: 850, crit: 1697, critP: 0.45, glanceP: 0.4545, glance: 551, miss: 0.12, spread: 0.1 } },
    auto2: { first: 1.28, speed: 2.5, dmg: { kind: 2, hit: 479, crit: 957, critP: 0.447, glanceP: 0.457, glance: 311, miss: 0.121, spread: 0.1 } },
    spells: {},
    shown: { snd: { id: 6774, l: 'Slice and Dice' }, bf: { id: 13877, l: 'Blade Flurry' }, ar: { id: 13750, l: 'Adrenaline Rush' }, cb: { id: 14177, l: 'Cold Blood' } }
  };
  M.start.cd[BF] = 117;
  M.regen = function (M, s) { return up(s, 'ar') ? 20 : 10; };
  M.spells[SS] = { id: 11294, cd: 0, gcd: 1, cast: 0, cost: 40, dmg: { kind: 3, hit: 523, crit: 1151, critP: 0.394, spread: 0.1 } };
  var evis = [null], base = [0, 437, 720, 1003, 1286, 1577], n;
  for (n = 1; n <= 5; n++) evis[n] = { cost: 15, dmg: { kind: 4, hit: base[n], crit: base[n] * 2, critP: 0.397, spread: 0.1 } };
  M.spells[EV] = { id: 11300, cd: 0, gcd: 1, cast: 0, cost: 15, pick: function (s) { return evis[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[SND] = { id: 6774, cd: 0, gcd: 1, cast: 0, cost: 25 };
  M.spells[SHANK] = { id: 1329549, cd: 8, gcd: 1, cast: 0, cost: 5, mana: 40, dmg: { kind: 5, hit: 172, crit: 344, critP: 0.393, spread: 0.1 } };
  M.spells[AR] = { id: 13750, cd: 300, gcd: 1, cast: 0, cost: 0, aura: { name: 'ar', dur: 15 } };
  M.spells[BF] = { id: 13877, cd: 120, gcd: 1, cast: 0, cost: 25, aura: { name: 'bf', dur: 15 } };
  M.spells[CB] = { id: 14177, cd: 180, gcd: 0, cast: 0, cost: 0, aura: { name: 'cb', dur: 60 } };
  M.spells[VAN] = { id: 1857, cd: 300, gcd: 0, cast: 0, cost: 0, aura: { name: 'vanish', dur: 10 } };
  M.spells[GAR] = { id: 11290, cd: 0, gcd: 1, cast: 0, cost: 50, dot: { dur: 18, every: 3, dmg: { kind: 6, hit: 161, crit: 322, critP: 0.4, spread: 0.05 } } };
  M.spells[TEA] = { id: 7676, cd: 300, gcd: 0, cast: 0, cost: 0, mana: 100 };

  M.can = function (M, s, key) {
    if (key === EV || key === SND) return s.x.cp > 0;
    if (key === GAR) return up(s, 'vanish');
    return true;
  };
  M.crit = function (M, s, key) { return key === EV && up(s, 'cb') ? 1 : 0; };
  M.pressed = function (M, s, key) {
    if (key === SS) s.x.cp = Math.min(5, s.x.cp + 1);
    if (key === GAR) { s.x.cp = Math.min(5, s.x.cp + 1); s.aura.vanish = 0; s.aura.gar = s.t + 18; }
    if (key === SND) { s.aura.snd = s.t + (6 + 3 * s.x.cp) * 1.45; s.auraFrom.snd = s.t; }      // 13, 17.4, 21.75, 26.1 and 30.45 seconds
    if (key === EV) s.aura.cb = 0;
    if (key === EV || key === SND) s.x.cp = LIGHT.roll(s, 92) < 0.6 ? 1 : 0;
  };
  M.list = function (M, s, when) {
    var k, at, left = s.dur - s.t, tea;
    if (up(s, 'vanish')) k = GAR;
    else if (ok(s, SHANK) && s.mana <= 80) k = SHANK;
    else if (ok(s, AR) && up(s, 'snd')) k = AR;
    else if (ok(s, BF)) k = BF;
    else if (!up(s, 'snd') && s.x.cp >= 1 && left > 6) k = SND;
    else if (s.x.cp >= 5 || (s.x.cp >= 3 && left <= 6)) k = EV;
    else k = SS;
    at = Math.max(s.t, LIGHT.ready(M, s, k), LIGHT.afford(M, s, k));
    // Thistle Tea is off the global cooldown: it goes the moment a press could, if energy is 15 or less then
    tea = k !== SHANK && k !== GAR && ok(s, TEA) && s.x.cp < 5 && s.mana + (Math.max(s.t, s.gcd) - s.t) * 10 <= 15;
    if (tea) at = Math.max(s.t, s.gcd);
    if (when) return (s.cd[SHANK] || 0) > s.t && s.cd[SHANK] < at ? s.cd[SHANK] : at;      // look again when Shank comes off cooldown
    if (at > s.t + 1e-9) return null;
    if (ok(s, VAN) && !up(s, 'gar') && !up(s, 'vanish') && s.mana >= 50 && s.x.cp < 5 && s.t >= 1 && s.gcd <= s.t + 1e-9) return VAN;
    if (tea) return TEA;
    if (k === EV && s.x.cp >= 5 && ok(s, CB)) return CB;
    return k;
  };
  LIGHT_SPECS.combat = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
