// Survival hunter in melee as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: both weapons' swings, Raptor Strike taking the place of the next main-hand swing, Windfury Totem as a real
// extra attack, Mongoose Bite lighting up through Expose Prey, Strider Kick, Summon Hawk with its hawks, Wing Clip,
// Immolation Trap and Serpent Sting ticking, mana with a potion and runes, and the run out for Serpent Sting: when Strider
// Kick goes off with the sting down and over 30% mana, you are out of melee for 2.7 seconds, the swings wait, and Serpent
// Sting can be pressed (an Auto Shot goes with it).
// Played before the first press: the opening at range (Serpent Sting, Arcane Shot, Multi-Shot), the run in and Rapid Fire.
// Folded in as steady damage: the raptor and the small procs (207 a second together, set so the 1 to 5 minute averages match). Folded into the swing speed:
// Quick Strikes and Rapid Fire. Folded into the averages: trinkets, Blood Fury, resisted trap and sting ticks.
// Estimates: Expose Prey lights Mongoose Bite on about 2 main-hand hits in 3 (set so it comes as often as in the sim); each
// Summon Hawk is worth 12 seconds of a hawk, two at most.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var RAPTOR = '{SpellID: 14266}', BITE = '{SpellID: 14271}', KICK = '{SpellID: 1317257}', HAWK = '{SpellID: 1293527}', WC = '{SpellID: 14268}', TRAP = '{SpellID: 14305}', SS = '{SpellID: 13555}', ARC = '{SpellID: 14287}', MULTI = '{SpellID: 2643}', SHOT = '{SpellID: 75}';
  var WF = 0.2, EP = 0.65, AWAY = 2.72;
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function out(s) { return s.x.out > s.t + 1e-9; }
  var wf = { key: 'wf', id: 10610, kind: 8, hit: 493, crit: 985, critP: 0.215, spread: 0.1 };
  var raptor = { kind: 9, hit: 509, crit: 1368, critP: 0.257, miss: 0.039, spread: 0.1 };
  var shot = { key: 'shot', id: 75, kind: 10, hit: 439, crit: 877, critP: 0.212, spread: 0.1 };
  var M = {
    id: 'sv-melee', fair: true, melee: true, dur: 180, mana: 4300, manaRate: 63.3, travel: 0, haste: {}, pet: { dps: 207 }, burst: { from: 5, to: 20, mult: 1.27 },      // Rapid Fire, Blood Fury and a trinket, all used at 5 seconds
    start: { mana: 3858, gcd: 6.1, aura: { mark: 9999 }, x: { rs: 0, out: 0 }, cd: {}, land: [{ at: 0, key: SS }, { at: 0.75, key: SHOT }, { at: 1.46, key: ARC }, { at: 2.2, key: SHOT }, { at: 2.96, key: MULTI }, { at: 3.7, key: SHOT }] },
    auto: { first: 5.2, speed: 2.33, dmg: { kind: 1, hit: 447, crit: 894, critP: 0.273, glanceP: 0.512, glance: 291, miss: 0.22, spread: 0.1 } },
    auto2: { first: 5.5, speed: 1.02, dmg: { kind: 2, hit: 152, crit: 304, critP: 0.275, glanceP: 0.508, glance: 105, miss: 0.218, spread: 0.1 } },
    spells: {},
    shown: { ep: { id: 1310726, l: 'Expose Prey' }, kick: { id: 1317257, l: 'Strider Kick' }, rs: { id: 14266, l: 'Raptor Strike queued' }, mark: { id: 14325, l: "Hunter's Mark", target: true } }
  };
  M.spells[RAPTOR] = { id: 14266, cd: 0, gcd: 0, cast: 0, cost: 0 };
  M.spells[BITE] = { id: 14271, cd: 5, gcd: 1.5, cast: 0, cost: 65, dmg: { kind: 3, hit: 445, crit: 1023, critP: 0.254, miss: 0.039, spread: 0.1 } };
  M.spells[KICK] = { id: 1317257, cd: 8, gcd: 1.5, cast: 0, cost: 100, aura: { name: 'kick', dur: 3 }, dmg: { kind: 4, hit: 394, crit: 905, critP: 0.257, miss: 0.041, spread: 0.1 } };
  M.spells[HAWK] = { id: 1293527, cd: 6, gcd: 1.5, cast: 0, cost: 189, dmg: { kind: 5, hit: 157, crit: 314, critP: 0.214, spread: 0.1 }, stream: { dps: 38, dur: 12, max: 2 } };
  M.spells[WC] = { id: 14268, cd: 0, gcd: 1.5, cast: 0, cost: 80, dmg: { kind: 6, hit: 52, crit: 120, critP: 0.25, miss: 0.04, spread: 0.1 } };
  M.spells[TRAP] = { id: 14305, cd: 18, gcd: 1.5, cast: 0, cost: 245, dot: { dur: 15, every: 3, dmg: { kind: 7, hit: 232, crit: 348, critP: 0.228, spread: 0.03 } } };
  M.spells[SS] = { id: 13555, cd: 0, gcd: 1.5, cast: 0, cost: 230, dot: { dur: 15, every: 3, dmg: { kind: 11, hit: 211, crit: 424, critP: 0.213, spread: 0.03 } } };

  M.spells[ARC] = { id: 14287, cd: 6, gcd: 1.5, cast: 0, cost: 189, dmg: { kind: 12, hit: 442, crit: 883, critP: 0.22, spread: 0.1 } };      // these three only in the opening, which is played for you
  M.spells[MULTI] = { id: 2643, cd: 6, gcd: 1.5, cast: 0, cost: 239, dmg: { kind: 13, hit: 431, crit: 862, critP: 0.2, spread: 0.1 } };
  M.spells[SHOT] = { id: 75, cd: 0, gcd: 0, cast: 0, cost: 0, dmg: { kind: 14, hit: 385, crit: 769, critP: 0.212, spread: 0.1 } };

  M.can = function (M, s, key) {
    if (key === ARC || key === MULTI || key === SHOT) return false;
    if (key === SS) return out(s);      // Serpent Sting needs range: only on a run out
    if (key === RAPTOR) return !s.x.rs && ok(s, 'rs');
    if (key === BITE) return up(s, 'ep') && !out(s);
    return !out(s);
  };
  M.swing = function (M, s) {
    if (!s.x.rs) return false;
    s.x.rs = 0; s.aura.rs = 0;
    if (s.mana < 100) return false;
    s.mana = s.mana - 100; s.cd.rs = s.t + 6; LIGHT.hurt(M, s, raptor, RAPTOR, s.t, false);
    return true;
  };
  M.hit = function (M, s, p) {
    var k = p.key;
    if (k === 'auto' || k === RAPTOR || k === BITE || k === KICK || k === WC) {
      if (LIGHT.roll(s, 94) < WF) LIGHT.hurt(M, s, wf, 'wf', s.t, false);
      if ((k === 'auto' || k === RAPTOR) && LIGHT.roll(s, 95) < EP) { s.aura.ep = s.t + 8; s.auraFrom.ep = s.t; }
    }
  };
  M.pressed = function (M, s, key) {
    if (key === RAPTOR) { s.x.rs = 1; s.aura.rs = s.t + 60; s.auraFrom.rs = s.t; }
    if (key === BITE) s.aura.ep = 0;
    if (key === KICK && !s.dot[SS] && s.mana > 0.3 * M.mana) {      // the run out for Serpent Sting, walked for you
      s.x.out = s.t + AWAY;
      if (s.auto.next < s.x.out) s.auto.next = s.x.out;
      if (s.auto2.next < s.x.out) s.auto2.next = s.x.out + 0.3;
    }
    if (key === SS) LIGHT.hurt(M, s, shot, 'shot', s.t + 0.1, false);
  };
  M.autos = function (M, s) {
    if (s.t - (s.used.pot || -999) >= 120 && M.mana - s.mana >= 2000) { s.used.pot = s.t; s.mana = s.mana + 1769; }
    else if (s.t - (s.used.rune || -999) >= 120 && M.mana - s.mana >= 1500) { s.used.rune = s.t; s.mana = s.mana + 1184; }
  };
  M.list = function (M, s, when) {
    var k = null, at, free = Math.max(s.t, s.gcd), away = out(s);
    if (away) k = !s.dot[SS] && s.mana >= 230 ? SS : null;
    else if (ok(s, TRAP) && s.mana >= 245) k = TRAP;
    else if (up(s, 'ep') && ok(s, BITE) && s.mana >= 65) k = BITE;
    else if (ok(s, KICK) && s.mana >= 100) k = KICK;
    else if (ok(s, HAWK) && s.mana >= 189) k = HAWK;
    else if (s.mana >= 80) k = WC;
    at = k ? Math.max(s.t, LIGHT.ready(M, s, k)) : away ? s.x.out : free + 0.2;
    if (when) return !s.x.rs && ok(s, 'rs') ? s.t : at;
    if (!s.x.rs && ok(s, 'rs') && s.mana >= 100) return RAPTOR;
    if (at > s.t + 1e-9) return null;
    return k;
  };
  LIGHT_SPECS['sv-melee'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
