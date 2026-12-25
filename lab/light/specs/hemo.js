// Hemorrhage rogue (Slice and Dice) as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: energy, combo points, both weapons' swings with Slice and Dice (30%), Garrote kept up through Vanish and then
// Ghostly Strike (which lets the next Garrote go without stealth for 7 seconds), Rupture and Slice and Dice lasting longer with
// more points, Eviscerate by points, Cold Blood, Premeditation's two points, Garrote's two points, Seal Fate (66% for a second
// point on a Hemorrhage or Ghostly Strike crit), Ruthlessness (60% for a point after a finisher), Relentless Strikes
// (20% a point for 25 energy), Shank's energy, Thistle Tea.
// Folded into the swings: Windfury Totem, both poisons and the weapon and trinket procs. Folded into the averages: what
// Hemorrhage adds to Rupture and Garrote, the potion, the trinket. Venom is shown for 6 seconds after each Shank.
// Simplified: a swing under way keeps its length when Slice and Dice starts or ends.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var HEMO = '{SpellID: 16511}', EV = '{SpellID: 11300}', SND = '{SpellID: 6774}', SHANK = '{SpellID: 1329549}', RUP = '{SpellID: 11275}', GS = '{SpellID: 14278}',
    CB = '{SpellID: 14177}', VAN = '{SpellID: 1857}', GAR = '{SpellID: 11290}', PRE = '{SpellID: 14183}', TEA = '{ItemID: 7676}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function left(s, k) { return s.dot[k] ? s.dot[k].end - s.t : 0; }
  function add(s, n) { s.x.cp = Math.min(5, s.x.cp + n); }
  var M = {
    id: 'hemo', fair: true, melee: true, power: 'energy', dur: 180, mana: 100, manaRate: 10, travel: 0, haste: { snd: 1.3 }, burst: { from: 0, to: 30, mult: 1.06 },
    start: { aura: {}, x: { cp: 2 }, cd: {} },
    auto: { first: 0.03, speed: 2.88, dmg: { kind: 1, hit: 853, crit: 1709, critP: 0.49, glanceP: 0.481, glance: 556, miss: 0.171, spread: 0.1 } },
    auto2: { first: 0.8, speed: 1.5, dmg: { kind: 2, hit: 225, crit: 451, critP: 0.4866, glanceP: 0.484, glance: 146, miss: 0.172, spread: 0.1 } },
    spells: {},
    shown: { snd: { id: 6774, l: 'Slice and Dice' }, gs: { id: 1329326, l: 'Garrote without stealth' }, venom: { id: 1310703, l: 'Venom' }, cb: { id: 14177, l: 'Cold Blood' } }
  };
  M.start.cd[PRE] = 118;
  M.spells[HEMO] = { id: 16511, cd: 0, gcd: 1, cast: 0, cost: 30, dmg: { kind: 3, hit: 513, crit: 1126, critP: 0.4066, miss: 0.026, spread: 0.1 } };
  var evis = [null], base = [0, 281, 468, 655, 842, 1030], rup = [null], tick = [0, 181, 191, 201, 211, 220], n;
  for (n = 1; n <= 5; n++) {
    evis[n] = { cost: 30, dmg: { kind: 4, hit: base[n], crit: base[n] * 2, critP: 0.393, spread: 0.1 } };
    rup[n] = { cost: 25, dot: { dur: 12 + 2 * n, every: 2, dmg: { kind: 7, hit: tick[n], crit: tick[n] * 2, critP: 0.404, spread: 0.05 } } };
  }
  M.spells[EV] = { id: 11300, cd: 0, gcd: 1, cast: 0, cost: 30, pick: function (s) { return evis[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[RUP] = { id: 11275, cd: 0, gcd: 1, cast: 0, cost: 25, pick: function (s) { return rup[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[SND] = { id: 6774, cd: 0, gcd: 1, cast: 0, cost: 25 };
  M.spells[SHANK] = { id: 1329549, cd: 10, gcd: 1, cast: 0, cost: 5, mana: 25, aura: { name: 'venom', dur: 6 }, dmg: { kind: 5, hit: 58, crit: 116, critP: 0.408, spread: 0.1 } };
  M.spells[GS] = { id: 14278, cd: 20, gcd: 1, cast: 0, cost: 40, dmg: { kind: 8, hit: 443, crit: 975, critP: 0.415, miss: 0.026, spread: 0.1 } };
  M.spells[CB] = { id: 14177, cd: 180, gcd: 0, cast: 0, cost: 0, aura: { name: 'cb', dur: 60 } };
  M.spells[VAN] = { id: 1857, cd: 210, gcd: 0, cast: 0, cost: 0, aura: { name: 'vanish', dur: 10 } };
  M.spells[PRE] = { id: 14183, cd: 120, gcd: 0, cast: 0, cost: 0 };
  M.spells[GAR] = { id: 11290, cd: 0, gcd: 1, cast: 0, cost: 30, dot: { dur: 27, every: 3, dmg: { kind: 6, hit: 269, crit: 537, critP: 0.404, spread: 0.05 } } };
  M.spells[TEA] = { id: 7676, cd: 300, gcd: 0, cast: 0, cost: 0, mana: 93 };

  M.can = function (M, s, key) {
    if (key === EV || key === SND || key === RUP) return s.x.cp > 0;
    if (key === GAR) return up(s, 'vanish') || up(s, 'gs');
    return true;
  };
  M.crit = function (M, s, key) { return key === EV && up(s, 'cb') ? 1 : 0; };
  M.hit = function (M, s, p) {
    if (p.key === HEMO || p.key === GS) { add(s, 1); if (p.crit && LIGHT.roll(s, 94) < 0.664) add(s, 1); }
    if (p.key === GS) { s.aura.gs = s.t + 7; s.auraFrom.gs = s.t; }
  };
  M.pressed = function (M, s, key) {
    if (key === PRE) add(s, 2);
    if (key === GAR) { add(s, 2); s.aura.vanish = 0; s.aura.gs = 0; }
    if (key === SND) { s.aura.snd = s.t + (6 + 3 * s.x.cp) * 1.45; s.auraFrom.snd = s.t; }
    if (key === EV) s.aura.cb = 0;
    if (key === EV || key === SND || key === RUP) {
      if (LIGHT.roll(s, 95) < 0.2 * s.x.cp) s.mana = Math.min(M.mana, s.mana + 25);
      s.x.cp = LIGHT.roll(s, 92) < 0.6 ? 1 : 0;
    }
  };
  M.list = function (M, s, when) {
    var k, at, end = s.dur - s.t, cp = s.x.cp, gar = left(s, GAR), tea;
    if (gar <= 0 && cp < 5 && (up(s, 'vanish') || up(s, 'gs'))) k = GAR;
    else if (ok(s, SHANK) && s.mana <= 80) k = SHANK;
    else if (cp >= 3 && !s.dot[RUP] && end > 6) k = RUP;
    else if (!up(s, 'snd') && cp >= 1 && end > 6) k = SND;
    else if (cp >= 5 || (cp >= 3 && end <= 6)) k = EV;
    else if (ok(s, GS) && gar <= 4) k = GS;
    else k = HEMO;
    at = Math.max(s.t, LIGHT.ready(M, s, k), LIGHT.afford(M, s, k));
    // Thistle Tea is off the global cooldown: it goes the moment a press could, if energy is 15 or less then
    tea = k !== SHANK && k !== GAR && ok(s, TEA) && s.x.cp < 5 && s.mana + (Math.max(s.t, s.gcd) - s.t) * 10 <= 15;
    if (tea) at = Math.max(s.t, s.gcd);
    if (when) return (s.cd[SHANK] || 0) > s.t && s.cd[SHANK] < at ? s.cd[SHANK] : at;
    if (at > s.t + 1e-9) return null;
    if (ok(s, VAN) && gar <= 0 && !up(s, 'vanish') && !up(s, 'gs') && cp < 5 && s.t >= 1 && s.gcd <= s.t + 1e-9 && (s.mana >= 30 && s.t < 2 || !ok(s, GS))) return VAN;
    if (ok(s, PRE) && cp <= 3) return PRE;
    if (tea) return TEA;
    if (k === EV && cp >= 5 && ok(s, CB)) return CB;
    return k;
  };
  LIGHT_SPECS.hemo = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
