// Beast Mastery hunter as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Folded into the averages: Blood Fury, the trinkets, the frenzy potion, the sapper charge.
// The cat is a steady 221 damage a second, half as much again under Bestial Wrath (measured: 215 outside it, 357 inside,
// where the other cooldowns are up too). A hawk is 41 a second for 18 seconds, two at most.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var SS = '{SpellID: 13555}', AR = '{SpellID: 14287}', AI = '{SpellID: 20904}', RF = '{SpellID: 3045}', HM = '{SpellID: 14325}', HK = '{SpellID: 1293527}', BW = '{SpellID: 19574}';
  var extra = { key: 'extra', id: 27655, kind: 5, chance: 0.25, hit: 157, crit: 235, critP: 0.225, miss: 0.088, spread: 0.2 };
  var aimed6 = { cost: 310, dmg: { kind: 3, hit: 826, crit: 1852, critP: 0.255, spread: 0.05 } };
  var aimed1 = { cost: 75, dmg: { kind: 3, hit: 549, crit: 1230, critP: 0.255, spread: 0.05 } };
  var sting8 = { cost: 230, dot: { dur: 15, every: 3, dmg: { kind: 4, hit: 275, crit: 616, critP: 0.255, spread: 0.04 } } };
  var sting4 = { cost: 80, dot: { dur: 15, every: 3, dmg: { kind: 4, hit: 110, crit: 247, critP: 0.255, spread: 0.04 } } };
  var M = {
    id: 'bm', fair: true, dur: 180, mana: 4300, manaRate: 27.3, gain: 29.5, travel: 0.3, far: { until: 2.5, travel: 0.62 },
    pet: { dps: 221, boost: { aura: 'bw', mult: 1.5 } },
    haste: { rf: 1.4, qs: 1.3 }, burst: { from: 5, to: 35, mult: 1.15 },
    start: { aura: { mark: 98 } },
    auto: { first: 0.43, speed: 2.8696, dmg: { kind: 1, hit: 581, crit: 1304, critP: 0.254, spread: 0.08 }, proc: { name: 'qs', chance: 0.09, dur: 12 } },
    spells: {},
    shown: { rf: { id: 3045, l: 'Rapid Fire' }, qs: { id: 6150, l: 'Quick Shots' }, bw: { id: 19574, l: 'Bestial Wrath' }, mark: { id: 14325, l: "Hunter's Mark", target: true } },
    streamShown: { id: 1293527, l: 'Hawk' }
  };
  M.spells[BW] = { id: 19574, cd: 120, gcd: 0, cast: 0, cost: 206, aura: { name: 'bw', dur: 18 } };
  M.spells[RF] = { id: 3045, cd: 300, gcd: 0, cast: 0, cost: 100, aura: { name: 'rf', dur: 15 } };
  M.spells[HM] = { id: 14325, cd: 0, gcd: 1.5, cast: 0, cost: 60, aura: { name: 'mark', dur: 120 } };
  M.spells[SS] = { id: 13555, cd: 0, gcd: 1.5, cast: 0, cost: 230, pick: function (s) { return s.mana >= 230 ? sting8 : sting4; } };
  M.spells[HK] = { id: 1293527, cd: 6, shares: AR, gcd: 1.5, cast: 0, cost: 189, dmg: { kind: 7, hit: 171, crit: 342, critP: 0.2526, spread: 0.05 }, stream: { dps: 41, dur: 18, max: 2 }, also: extra };
  M.spells[AR] = { id: 14287, cd: 5.4, shares: HK, gcd: 1.5, cast: 0, cost: 189, dmg: { kind: 2, hit: 464, crit: 1041, critP: 0.2495, spread: 0.05 }, also: extra };
  M.spells[AI] = { id: 20904, cd: 6, gcd: 1.5, cast: 1.7391, hasted: true, cdAfter: true, cost: 310,
    pick: function (s) { return s.mana >= 310 && s.mana / M.mana >= 1 - s.t / s.dur - 0.2 ? aimed6 : aimed1; }, also: extra };
  M.autos = function (M, s) {
    if (s.t - (s.used.rune || -999) >= 120 && M.mana - s.mana >= 1500) { s.used.rune = s.t; s.mana = s.mana + 1200; }
    else if (s.t - (s.used.pot || -999) >= 120 && M.mana - s.mana >= 2250) { s.used.pot = s.t; s.mana = s.mana + 1804; }
  };
  // Summon Hawk twice, then Arcane Shot, and round again: s.seq counts the steps, whoever presses them.
  M.pressed = function (M, s, key) { if (key === (s.seq < 2 ? HK : AR)) s.seq = (s.seq + 1) % 3; };
  M.list = function (M, s, when) {
    var order = [BW, RF, HM, SS, s.seq < 2 ? HK : AR, AI], i, k, at, best = null, bestKey = null, free;
    for (i = 0; i < order.length; i++) {
      k = order[i]; at = 0;
      if (k === HM) { if ((s.aura.mark || 0) >= s.dur) continue; at = s.aura.mark || 0; }
      if (k === SS && s.dot[SS]) at = s.dot[SS].end;
      if (k === RF || k === BW) at = 5;
      free = LIGHT.ready(M, s, k); if (free > at) at = free;
      if (at < s.t) at = s.t;
      if (LIGHT.cost(M, s, k) > s.mana) continue;
      if (best === null || at < best - 1e-9) { best = at; bestKey = k; }
    }
    if (when) return best;
    return best !== null && best <= s.t + 1e-9 ? bestKey : null;
  };
  LIGHT_SPECS.bm = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
