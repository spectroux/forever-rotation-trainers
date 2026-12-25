// Combat rogue (Backstab) as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: energy at 10 a second (20 under Adrenaline Rush), combo points, both weapons' swings with Slice and Dice (30%) and
// Blade Flurry (20%), Slice and Dice lasting longer with more points, Eviscerate by points, Backstab's 45% chance of a second point, Shank's energy,
// Ruthlessness (60% for a point after a finisher), Vanish into Garrote at the start, Thistle Tea.
// Folded into the swings: Windfury Totem, Sword Specialization, both poisons and the weapon and trinket procs, so they rise and
// fall with attack speed. Folded into the averages: Blood Fury, the potion, misses on the yellow attacks.
// Simplified: a swing under way keeps its length when Slice and Dice or Blade Flurry starts or ends.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var SS = '{SpellID: 11281}', EV = '{SpellID: 11300}', SND = '{SpellID: 6774}', SHANK = '{SpellID: 1329549}', AR = '{SpellID: 13750}', BF = '{SpellID: 13877}',
    VAN = '{SpellID: 1857}', GAR = '{SpellID: 11290}', TEA = '{ItemID: 7676}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  var M = {
    id: 'combat-daggers', fair: true, melee: true, power: 'energy', dur: 180, mana: 100, manaRate: 10, travel: 0, haste: { snd: 1.3, bf: 1.2 }, burst: { from: 0, to: 30, mult: 1.025 },      // the potion, Blood Fury and the trinket at the pull
    start: { aura: { bf: 12 }, x: { cp: 0 }, cd: {} },
    auto: { first: 0.03, speed: 2, dmg: { kind: 1, hit: 481, crit: 961, critP: 0.484, glanceP: 0.452, glance: 312, miss: 0.115, spread: 0.1 } },
    auto2: { first: 1.28, speed: 2.5, dmg: { kind: 2, hit: 456, crit: 911, critP: 0.4504, glanceP: 0.4526, glance: 297, miss: 0.115, spread: 0.1 } },
    spells: {},
    shown: { snd: { id: 6774, l: 'Slice and Dice' }, bf: { id: 13877, l: 'Blade Flurry' }, ar: { id: 13750, l: 'Adrenaline Rush' } }
  };
  M.start.cd[BF] = 117;
  M.regen = function (M, s) { return up(s, 'ar') ? 20 : 10; };
  M.spells[SS] = { id: 11281, cd: 0, gcd: 1, cast: 0, cost: 60, dmg: { kind: 3, hit: 651, crit: 1433, critP: 0.73, spread: 0.1 } };      // Backstab
  var evis = [null], base = [0, 433, 720, 1007, 1300, 1587], n;
  for (n = 1; n <= 5; n++) evis[n] = { cost: 15, dmg: { kind: 4, hit: base[n], crit: base[n] * 2, critP: 0.425, spread: 0.1 } };
  M.spells[EV] = { id: 11300, cd: 0, gcd: 1, cast: 0, cost: 15, pick: function (s) { return evis[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[SND] = { id: 6774, cd: 0, gcd: 1, cast: 0, cost: 25 };
  M.spells[SHANK] = { id: 1329549, cd: 8, gcd: 1, cast: 0, cost: 5, mana: 40, dmg: { kind: 5, hit: 176, crit: 351, critP: 0.396, spread: 0.1 } };
  M.spells[AR] = { id: 13750, cd: 300, gcd: 1, cast: 0, cost: 0, aura: { name: 'ar', dur: 15 } };
  M.spells[BF] = { id: 13877, cd: 120, gcd: 1, cast: 0, cost: 25, aura: { name: 'bf', dur: 15 } };
  M.spells[VAN] = { id: 1857, cd: 300, gcd: 0, cast: 0, cost: 0, aura: { name: 'vanish', dur: 10 } };
  M.spells[GAR] = { id: 11290, cd: 0, gcd: 1, cast: 0, cost: 50, dot: { dur: 18, every: 3, dmg: { kind: 6, hit: 161, crit: 322, critP: 0.4, spread: 0.05 } } };
  M.spells[TEA] = { id: 7676, cd: 300, gcd: 0, cast: 0, cost: 0, mana: 89 };

  M.can = function (M, s, key) {
    if (key === EV || key === SND) return s.x.cp > 0;
    if (key === GAR) return up(s, 'vanish');
    return true;
  };
  M.pressed = function (M, s, key) {
    if (key === SS) s.x.cp = Math.min(5, s.x.cp + (LIGHT.roll(s, 93) < 0.452 ? 2 : 1));
    if (key === GAR) { s.x.cp = Math.min(5, s.x.cp + 1); s.aura.vanish = 0; s.aura.gar = s.t + 18; }
    if (key === SND) { s.aura.snd = s.t + (6 + 3 * s.x.cp) * 1.45; s.auraFrom.snd = s.t; }      // 13, 17.4, 21.75, 26.1 and 30.45 seconds
    if (key === EV || key === SND) s.x.cp = LIGHT.roll(s, 92) < 0.6 ? 1 : 0;
  };
  M.list = function (M, s, when) {
    var k, at, left = s.dur - s.t, tea;
    if (up(s, 'vanish')) k = GAR;
    else if (ok(s, SHANK) && s.mana <= 80) k = SHANK;
    else if (ok(s, AR) && up(s, 'snd')) k = AR;
    else if (ok(s, BF)) k = BF;
    else if (!up(s, 'snd') && s.x.cp >= 1 && left > 6) k = SND;
    else if (s.x.cp >= 4 || (s.x.cp >= 3 && left <= 6)) k = EV;
    else k = SS;
    at = Math.max(s.t, LIGHT.ready(M, s, k), LIGHT.afford(M, s, k));
    // Thistle Tea is off the global cooldown: it goes the moment a press could, if energy is 15 or less then
    tea = k !== SHANK && k !== GAR && ok(s, TEA) && s.x.cp < 5 && s.mana + (Math.max(s.t, s.gcd) - s.t) * 10 <= 15;
    if (tea) at = Math.max(s.t, s.gcd);
    if (when) return (s.cd[SHANK] || 0) > s.t && s.cd[SHANK] < at ? s.cd[SHANK] : at;      // look again when Shank comes off cooldown
    if (at > s.t + 1e-9) return null;
    if (ok(s, VAN) && !up(s, 'gar') && !up(s, 'vanish') && s.mana >= 50 && s.x.cp < 5 && s.t >= 1 && s.gcd <= s.t + 1e-9) return VAN;
    if (tea) return TEA;
    return k;
  };
  LIGHT_SPECS['combat-daggers'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
