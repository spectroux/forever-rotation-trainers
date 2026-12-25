// Survival hunter at range, as a light model. Every number is measured from the WoWSims Forever sim (461de2d) on the
// preset this trainer uses; tools/light-check.mjs says how close the two are.
// Folded into the averages, so not modelled one by one: Blood Fury, the trinkets, the frenzy potion and the sapper charge.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var SS = '{SpellID: 13555}', AR = '{SpellID: 14287}', AI = '{SpellID: 20904}', RF = '{SpellID: 3045}', HM = '{SpellID: 14325}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  var aimed6 = { cost: 310, dmg: { kind: 3, hit: 1007, crit: 2199, critP: 0.267, spread: 0.05 } };
  var aimed1 = { cost: 75, dmg: { kind: 3, hit: 679, crit: 1479, critP: 0.267, spread: 0.05 } };
  var sting8 = { cost: 230, dot: { dur: 15, every: 3, dmg: { kind: 4, hit: 298, crit: 650, critP: 0.269, spread: 0.04 } } };
  var sting4 = { cost: 80, dot: { dur: 15, every: 3, dmg: { kind: 4, hit: 120, crit: 262, critP: 0.269, spread: 0.04 } } };
  var M = {
    id: 'sv', fair: true, dur: 180, mana: 4300, manaRate: 25.8, gain: 29.5, travel: 0.3, far: { until: 2.5, travel: 0.62 },
    haste: { rf: 1.4, qs: 1.3 }, burst: { from: 5, to: 35, mult: 1.05 },
    start: { aura: { mark: 98 } },
    auto: { first: 0.43, speed: 2.8696, dmg: { kind: 1, hit: 723, crit: 1580, critP: 0.2713, spread: 0.08 }, proc: { name: 'qs', chance: 0.059, dur: 12 } },
    spells: {},
    // What the page shows as buffs and debuffs: name here, the game's spell id, and whether it sits on the target.
    shown: { rf: { id: 3045, l: 'Rapid Fire' }, qs: { id: 6150, l: 'Quick Shots' }, mark: { id: 14325, l: "Hunter's Mark", target: true } }
  };
  M.spells[RF] = { id: 3045, cd: 300, gcd: 0, cast: 0, cost: 100, aura: { name: 'rf', dur: 15 } };
  M.spells[HM] = { id: 14325, cd: 0, gcd: 1.5, cast: 0, cost: 60, aura: { name: 'mark', dur: 120 } };
  M.spells[SS] = { id: 13555, cd: 0, gcd: 1.5, cast: 0, cost: 230, pick: function (s) { return s.mana >= 230 ? sting8 : sting4; } };
  M.spells[AR] = { id: 14287, cd: 5.1, gcd: 1.5, cast: 0, cost: 189, dmg: { kind: 2, hit: 572, crit: 1248, critP: 0.2665, spread: 0.05 },
    also: { key: 'extra', id: 27655, kind: 5, chance: 0.24, hit: 186, crit: 279, critP: 0.256, miss: 0.059, spread: 0.2 } };
  // Aimed Shot drops to rank 1 when mana is further behind than the boss's health, as the sim's list does.
  M.spells[AI] = { id: 20904, cd: 6, gcd: 1.5, cast: 1.7391, hasted: true, cdAfter: true, cost: 310,
    pick: function (s) { return s.mana >= 310 && s.mana / M.mana >= 1 - s.t / s.dur - 0.2 ? aimed6 : aimed1; }, also: M.spells[AR].also };

  // Mana potion and rune, when they would not overflow. Both are on the list's side too, so they cost nothing to anyone.
  M.autos = function (M, s) {
    if (s.t - (s.used.rune || -999) >= 120 && M.mana - s.mana >= 1500) { s.used.rune = s.t; s.mana = s.mana + 1200; }
    else if (s.t - (s.used.pot || -999) >= 120 && M.mana - s.mana >= 2250) { s.used.pot = s.t; s.mana = s.mana + 1804; }
  };

  // The list. With `when` it answers the time of its next press (or null), without it the key to press now.
  var order = [RF, HM, SS, AR, AI];
  M.list = function (M, s, when) {
    var i, k, at, best = null, bestKey = null, sp, free;
    for (i = 0; i < order.length; i++) {
      k = order[i]; sp = M.spells[k];
      if (k === RF && s.dur - s.t < 0) continue;
      if (k === HM && (s.aura.mark || 0) > s.t + 0) { if ((s.aura.mark || 0) >= s.dur) continue; at = s.aura.mark; }
      else if (k === SS && s.dot[SS]) at = s.dot[SS].end;
      else at = 0;
      if (k === RF && at < 5) at = 5;
      free = LIGHT.ready(M, s, k); if (free > at) at = free;
      if (at < s.t) at = s.t;
      if (LIGHT.cost(M, s, k) > s.mana) continue;
      // Earliest wins, and the list's order breaks a tie: a press lower down goes only if nothing above is ready by then.
      if (best === null || at < best - 1e-9) { best = at; bestKey = k; }
    }
    if (when) return best;
    return best !== null && best <= s.t + 1e-9 ? bestKey : null;
  };
  LIGHT_SPECS.sv = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
