// Marksmanship hunter as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Folded into the averages: Blood Fury, the trinkets, the frenzy potion, the sapper charge. The pet is a steady 139 damage a second.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var SS = '{SpellID: 13555}', AR = '{SpellID: 14287}', AI = '{SpellID: 20904}', RF = '{SpellID: 3045}', HM = '{SpellID: 14325}', SN = '{SpellID: 1310786}';
  var extra = { key: 'extra', id: 27655, kind: 5, chance: 0.224, hit: 165, crit: 247, critP: 0.224, miss: 0.089, spread: 0.2 };
  var aimed6 = { cost: 264, dmg: { kind: 3, hit: 909, crit: 2094, critP: 0.256, spread: 0.05 } };
  var aimed1 = { cost: 64, dmg: { kind: 3, hit: 606, crit: 1395, critP: 0.256, spread: 0.05 } };
  var sting8 = { cost: 196, dot: { dur: 15, every: 3, dmg: { kind: 4, hit: 303, crit: 697, critP: 0.253, spread: 0.04 } } };
  var sting4 = { cost: 68, dot: { dur: 15, every: 3, dmg: { kind: 4, hit: 122, crit: 281, critP: 0.253, spread: 0.04 } } };
  var M = {
    id: 'mm', fair: true, dur: 180, mana: 4300, manaRate: 26, gain: 29, travel: 0.3, far: { until: 2.5, travel: 0.62 }, pet: { dps: 139.2 },
    haste: { rf: 1.4, qs: 1.3 }, burst: { from: 5, to: 35, mult: 1.085 },
    start: { aura: { mark: 98 }, cd: {}, land: [{ at: 0.12, key: SN }] },
    auto: { first: 0.43, speed: 2.8696, dmg: { kind: 1, hit: 640, crit: 1476, critP: 0.2545, spread: 0.08 }, proc: { name: 'qs', chance: 0.09, dur: 12 } },
    spells: {},
    shown: { rf: { id: 3045, l: 'Rapid Fire' }, qs: { id: 6150, l: 'Quick Shots' }, mark: { id: 14325, l: "Hunter's Mark", target: true } }
  };
  M.start.cd[SN] = 15;
  M.spells[RF] = { id: 3045, cd: 180, gcd: 0, cast: 0, cost: 100, aura: { name: 'rf', dur: 15 } };
  M.spells[HM] = { id: 14325, cd: 0, gcd: 1.5, cast: 0, cost: 60, aura: { name: 'mark', dur: 120 } };
  M.spells[SS] = { id: 13555, cd: 0, gcd: 1.5, cast: 0, cost: 196, pick: function (s) { return s.mana >= 196 ? sting8 : sting4; } };
  M.spells[AR] = { id: 14287, cd: 4.5, gcd: 1.5, cast: 0, cost: 161, dmg: { kind: 2, hit: 513, crit: 1182, critP: 0.2575, spread: 0.05 }, also: extra };
  M.spells[AI] = { id: 20904, cd: 6, gcd: 1.5, cast: 1.7391, hasted: true, cdAfter: true, cost: 264,
    pick: function (s) { return s.mana >= 264 && s.mana / M.mana >= 1 - s.t / s.dur - 0.2 ? aimed6 : aimed1; }, also: extra };
  M.spells[SN] = { id: 1310786, cd: 15, gcd: 1.5, cast: 3.4783, hasted: true, cdAfter: true, cost: 310, dmg: { kind: 6, hit: 1129, crit: 2599, critP: 0.25, spread: 0.05 }, also: extra };
  M.autos = function (M, s) {
    if (s.t - (s.used.rune || -999) >= 120 && M.mana - s.mana >= 1500) { s.used.rune = s.t; s.mana = s.mana + 1200; }
    else if (s.t - (s.used.pot || -999) >= 120 && M.mana - s.mana >= 2250) { s.used.pot = s.t; s.mana = s.mana + 1804; }
  };
  // Rapid Fire after 5 seconds, the mark and the sting when they are missing, then whichever shot is ready first, in this order.
  var order = [RF, HM, SS, AR, AI, SN];
  M.list = function (M, s, when) {
    var i, k, at, best = null, bestKey = null, free;
    for (i = 0; i < order.length; i++) {
      k = order[i]; at = 0;
      if (k === HM) { if ((s.aura.mark || 0) >= s.dur) continue; at = s.aura.mark || 0; }
      if (k === SS && s.dot[SS]) at = s.dot[SS].end;
      if (k === RF) at = 5;
      free = LIGHT.ready(M, s, k); if (free > at) at = free;
      if (at < s.t) at = s.t;
      if (LIGHT.cost(M, s, k) > s.mana) continue;
      if (best === null || at < best - 1e-9) { best = at; bestKey = k; }
    }
    if (when) return best;
    return best !== null && best <= s.t + 1e-9 ? bestKey : null;
  };
  LIGHT_SPECS.mm = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
