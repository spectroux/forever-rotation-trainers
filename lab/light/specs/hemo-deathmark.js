// Hemorrhage rogue (Death Mark) as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: energy, combo points, both weapons' swings, Garrote kept up through Ghostly Strike (which lets the next Garrote go
// without stealth for 7 seconds), Rupture lasting longer with more points, Death Mark's hit 6 seconds after the press,
// Premeditation's two points, Garrote's two points, Shank's two points and energy, Preparation bringing Premeditation,
// Ghostly Strike and Shank back, Ruthlessness (60% for a point after a finisher), Thistle Tea.
// Folded into the swings: Windfury Totem, both poisons and the weapon and trinket procs. Folded into the averages: what
// Hemorrhage adds to Rupture and Garrote, the potion, the trinket.
// Simplified: Death Mark hits for its average at 4 or 5 points, where the game stores a share of what you deal in those
// 6 seconds. So here it does not reward having Garrote and Rupture running under it.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var HEMO = '{SpellID: 16511}', EV = '{SpellID: 11300}', SHANK = '{SpellID: 1329549}', RUP = '{SpellID: 11275}', GS = '{SpellID: 14278}', DM = '{SpellID: 1325758}',
    VAN = '{SpellID: 1857}', GAR = '{SpellID: 11290}', PRE = '{SpellID: 14183}', PREP = '{SpellID: 14185}', TEA = '{ItemID: 7676}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function left(s, k) { return s.dot[k] ? s.dot[k].end - s.t : 0; }
  function add(s, n) { s.x.cp = Math.min(5, s.x.cp + n); }
  var M = {
    id: 'hemo-deathmark', fair: true, melee: true, power: 'energy', dur: 180, mana: 100, manaRate: 10, travel: 0, haste: {}, burst: { from: 0, to: 30, mult: 1.02 },
    start: { aura: {}, x: { cp: 2 }, cd: {} },
    auto: { first: 0.03, speed: 2.88, dmg: { kind: 1, hit: 835, crit: 1665, critP: 0.478, glanceP: 0.471, glance: 542, miss: 0.1506, spread: 0.1 } },
    auto2: { first: 0.8, speed: 1.5, dmg: { kind: 2, hit: 195, crit: 390, critP: 0.4767, glanceP: 0.47, glance: 127, miss: 0.15, spread: 0.1 } },
    spells: {},
    shown: { gs: { id: 1329326, l: 'Garrote without stealth' } }
  };
  M.start.cd[PRE] = 118;
  M.spells[HEMO] = { id: 16511, cd: 0, gcd: 1, cast: 0, cost: 30, dmg: { kind: 3, hit: 510, crit: 1122, critP: 0.406, miss: 0.0256, spread: 0.1 } };
  var evis = [null], base = [0, 342, 564, 786, 1008, 1228], rup = [null], tick = [0, 181, 191, 201, 211, 220], mark = [null], stored = [0, 1335, 1987, 2639, 3291, 3944], n;
  for (n = 1; n <= 5; n++) {
    evis[n] = { cost: 20, dmg: { kind: 4, hit: base[n], crit: base[n] * 2, critP: 0.4, spread: 0.1 } };
    rup[n] = { cost: 15, dot: { dur: 12 + 2 * n, every: 2, dmg: { kind: 7, hit: tick[n], crit: tick[n] * 2, critP: 0.407, spread: 0.05 } } };
    mark[n] = { cost: 15, dot: { dur: 6, every: 6, dmg: { kind: 9, hit: stored[n], crit: stored[n], critP: 0, spread: 0.25 } } };
  }
  M.spells[EV] = { id: 11300, cd: 0, gcd: 1, cast: 0, cost: 20, pick: function (s) { return evis[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[RUP] = { id: 11275, cd: 0, gcd: 1, cast: 0, cost: 15, pick: function (s) { return rup[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[DM] = { id: 1325758, cd: 10, gcd: 1, cast: 0, cost: 15, pick: function (s) { return mark[s.x.cp > 0 ? s.x.cp : 1]; } };
  M.spells[SHANK] = { id: 1329549, cd: 10, gcd: 1, cast: 0, cost: 5, mana: 25, dmg: { kind: 5, hit: 58, crit: 116, critP: 0.403, spread: 0.1 } };
  M.spells[GS] = { id: 14278, cd: 20, gcd: 1, cast: 0, cost: 40, dmg: { kind: 8, hit: 428, crit: 943, critP: 0.399, miss: 0.027, spread: 0.1 } };
  M.spells[VAN] = { id: 1857, cd: 210, gcd: 0, cast: 0, cost: 0, aura: { name: 'vanish', dur: 10 } };
  M.spells[PRE] = { id: 14183, cd: 120, gcd: 0, cast: 0, cost: 0 };
  M.spells[PREP] = { id: 14185, cd: 600, gcd: 1, cast: 0, cost: 0 };
  M.spells[GAR] = { id: 11290, cd: 0, gcd: 1, cast: 0, cost: 30, dot: { dur: 27, every: 3, dmg: { kind: 6, hit: 268, crit: 535, critP: 0.404, spread: 0.05 } } };
  M.spells[TEA] = { id: 7676, cd: 300, gcd: 0, cast: 0, cost: 0, mana: 83 };

  M.can = function (M, s, key) {
    if (key === EV || key === RUP || key === DM) return s.x.cp > 0;
    if (key === GAR) return up(s, 'vanish') || up(s, 'gs');
    return true;
  };
  M.hit = function (M, s, p) {
    if (p.key === HEMO || p.key === GS) add(s, 1);
    if (p.key === GS) { s.aura.gs = s.t + 7; s.auraFrom.gs = s.t; }
  };
  M.pressed = function (M, s, key) {
    if (key === PRE || key === SHANK) add(s, 2);
    if (key === GAR) { add(s, 2); s.aura.vanish = 0; s.aura.gs = 0; }
    if (key === PREP) { s.cd[PRE] = 0; s.cd[GS] = 0; s.cd[SHANK] = 0; }
    if (key === EV || key === RUP || key === DM) s.x.cp = LIGHT.roll(s, 92) < 0.6 ? 1 : 0;
  };
  M.list = function (M, s, when) {
    var k = null, at, end = s.dur - s.t, cp = s.x.cp, gar = left(s, GAR), wait = 0, tea;
    if (gar <= 0 && cp < 5 && (up(s, 'vanish') || up(s, 'gs'))) k = GAR;
    else if (ok(s, PREP) && !ok(s, PRE) && !ok(s, GS) && !ok(s, SHANK) && s.mana <= 75 && s.dot[RUP]) k = PREP;
    else if (ok(s, SHANK) && s.mana <= 80 && cp <= 3) k = SHANK;
    else if (cp >= 4 && ok(s, DM) && end > 6) k = DM;
    else if (cp >= 4 && !s.dot[RUP] && end > 6) k = RUP;
    else if (cp >= 3 && end <= 6) k = EV;
    else if (cp < 5 && ok(s, GS) && gar <= 4) k = GS;
    else if (s.mana >= 75 || (cp < 5 && gar >= 6)) k = HEMO;
    else {      // nothing to press yet: wait for Death Mark, for Garrote to run down to 4 seconds, or for 75 energy
      wait = (75 - s.mana) / 10;
      if (cp >= 4 && end > 6 && (s.cd[DM] || 0) - s.t < wait) { wait = (s.cd[DM] || 0) - s.t; k = DM; }
      if (cp < 5 && gar > 4 && gar - 4 < wait) { wait = gar - 4; k = null; }
      if (cp < 5 && gar <= 4 && (s.cd[GS] || 0) - s.t < wait) { wait = (s.cd[GS] || 0) - s.t; k = GS; }
      if (wait < 0.01) wait = 0.01;
    }
    at = Math.max(s.t + wait, k ? LIGHT.ready(M, s, k) : s.gcd, k ? LIGHT.afford(M, s, k) : 0);
    // Thistle Tea is off the global cooldown: it goes the moment a press could, if energy is 15 or less then
    tea = k !== SHANK && k !== GAR && ok(s, TEA) && s.x.cp < 5 && s.mana + (Math.max(s.t, s.gcd) - s.t) * 10 <= 15;
    if (tea) at = Math.max(s.t, s.gcd);
    if (when) return (s.cd[SHANK] || 0) > s.t && s.cd[SHANK] < at ? s.cd[SHANK] : at;
    if (at > s.t + 1e-9 || !k) return null;
    if (ok(s, VAN) && gar <= 0 && !up(s, 'vanish') && !up(s, 'gs') && !ok(s, GS) && cp < 5 && s.gcd <= s.t + 1e-9) return VAN;
    if (ok(s, PRE) && cp <= 3) return PRE;
    if (tea) return TEA;
    return k;
  };
  LIGHT_SPECS['hemo-deathmark'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
