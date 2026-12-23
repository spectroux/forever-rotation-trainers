// Survival hunter, melee weaving, as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// There is no walking here: the weave is walked for you on a fixed beat, and the buttons follow it. After each Auto Shot
// you go in; the melee swing lands 0.95 seconds later and the melee buttons work for 0.8 seconds from then (Serpent
// Sting and Arcane Shot still work on the first 0.7 seconds of the way in); 1.3 seconds after the swing you are back at
// range and the shots work. The melee swing starts Auto Shot's timer again, as in the game, so the next Auto Shot comes
// 3.03 seconds after the swing (less under Rapid Fire), later if the melee button was late or an Aimed Shot is still casting.
// Modelled: Auto Shot, the melee swing, Raptor Strike taking the place of the next swing, Windfury Totem as a real extra
// attack, Mongoose Bite lighting up through Expose Prey, Immolation Trap and Serpent Sting ticking, Arcane Shot, Aimed
// Shot's cast, Multi-Shot on the same cooldown, Wing Clip, Rapid Fire, mana with a potion and runes.
// Played before the first press: Serpent Sting, two Auto Shots, Arcane Shot and Multi-Shot from range.
// Folded in as steady damage: Lacerating Strikes and the small procs (38 a second, set so the averages match). Folded into the averages: Quick
// Shots, trinkets, Blood Fury, resisted ticks.
// Estimates: the beat above, read off one sim fight; Expose Prey's chance (set so Mongoose Bite comes as often as in the sim).
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var RAPTOR = '{SpellID: 14266}', BITE = '{SpellID: 14271}', WC = '{SpellID: 14268}', TRAP = '{SpellID: 14305}', SS = '{SpellID: 13555}', ARC = '{SpellID: 14287}', AIMED = '{SpellID: 20904}',
    MULTI = '{SpellID: 2643}', RF = '{SpellID: 3045}', SHOT = '{SpellID: 75}';
  var WF = 0.175, EP = 0.55, IN = 0.95, OPEN = 0.8, STEP = 0.7, BACK = 1.3, AIM = 1.52, RANGED = 3.03;
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function inMelee(s) { return s.t >= s.x.m - 1e-9 && s.t < s.x.m + OPEN; }
  function atRange(s) { return s.t >= s.x.r - 1e-9; }
  function leaving(s) { return s.t < s.x.shot + STEP; }      // the first steps in: still far enough for an instant shot
  var wf = { key: 'wf', id: 10610, kind: 8, hit: 759, crit: 1520, critP: 0.267, spread: 0.1 };
  var raptor = { kind: 9, hit: 764, crit: 2057, critP: 0.313, miss: 0.063, spread: 0.1 };
  var M = {
    id: 'sv-weave', weave: true, weaveIn: IN, dur: 180, mana: 4400, manaRate: 53.8, travel: 0, haste: {}, pet: { dps: 38 }, burst: { from: 0, to: 25, mult: 1.085 },      // Blood Fury and the trinkets at the pull
    start: { mana: 3781, gcd: 4.4, aura: { mark: 9999 }, x: { rs: 0, m: 999, r: 0, aimed: 0, shot: -9 }, cd: {}, land: [{ at: 0, key: SS }, { at: 1.06, key: SHOT }, { at: 1.5, key: ARC }, { at: 3.5, key: MULTI }] },
    auto: { first: 3.49, speed: 3.28,      /* the speed only sets the first wait: after that the melee swing restarts Auto Shot */ dmg: { kind: 1, hit: 687, crit: 1542, critP: 0.273, spread: 0.08 } },
    auto2: { first: 9999, speed: 9999, dmg: { kind: 2, hit: 689, crit: 1381, critP: 0.291, glanceP: 0.425, glance: 448, miss: 0.068, spread: 0.1 } },
    spells: {},
    shown: { ep: { id: 1310726, l: 'Expose Prey' }, rf: { id: 3045, l: 'Rapid Fire' }, rs: { id: 14266, l: 'Raptor Strike queued' }, mark: { id: 14325, l: "Hunter's Mark", target: true } }
  };
  M.start.cd[ARC] = 7.2; M.start.cd[AIMED] = 9; M.start.cd[MULTI] = 9;
  M.spells[RAPTOR] = { id: 14266, cd: 0, gcd: 0, cast: 0, cost: 0 };
  M.spells[BITE] = { id: 14271, cd: 5, gcd: 1.5, cast: 0, cost: 26, dmg: { kind: 3, hit: 688, crit: 1584, critP: 0.313, miss: 0.064, spread: 0.1 } };
  M.spells[WC] = { id: 14268, cd: 0, gcd: 1.5, cast: 0, cost: 32, dmg: { kind: 4, hit: 58, crit: 134, critP: 0.313, miss: 0.064, spread: 0.1 } };
  M.spells[TRAP] = { id: 14305, cd: 25, gcd: 1.5, cast: 0, cost: 98, dot: { dur: 15, every: 3, dmg: { kind: 5, hit: 268, crit: 402, critP: 0.253, spread: 0.03 } } };
  M.spells[SS] = { id: 13555, cd: 0, gcd: 1.5, cast: 0, cost: 230, dot: { dur: 15, every: 3, dmg: { kind: 6, hit: 325, crit: 730, critP: 0.27, spread: 0.03 } } };
  M.spells[ARC] = { id: 14287, cd: 5.7, gcd: 1.5, cast: 0, cost: 189, dmg: { kind: 7, hit: 577, crit: 1294, critP: 0.272, spread: 0.05 } };
  M.spells[AIMED] = { id: 20904, cd: 6, cdAfter: true, gcd: 1.5, cast: AIM, cost: 310, shares: MULTI, dmg: { kind: 10, hit: 1002, crit: 2247, critP: 0.272, spread: 0.05 } };
  M.spells[MULTI] = { id: 2643, cd: 6, gcd: 1.5, cast: 0.5, cost: 239, shares: AIMED, dmg: { kind: 11, hit: 659, crit: 1484, critP: 0.29, spread: 0.05 } };
  M.spells[RF] = { id: 3045, cd: 300, gcd: 0, cast: 0, cost: 100, aura: { name: 'rf', dur: 15 } };
  M.spells[SHOT] = { id: 75, cd: 0, gcd: 0, cast: 0, cost: 0, dmg: M.auto.dmg };      // the two Auto Shots of the opening

  M.can = function (M, s, key) {
    if (key === SHOT) return false;
    if (key === RAPTOR) return !s.x.rs && ok(s, 'rs');
    if (key === RF) return true;
    if (key === BITE) return up(s, 'ep') && inMelee(s);
    if (key === WC || key === TRAP) return inMelee(s);
    if (key === SS || key === ARC) return atRange(s) || leaving(s);
    return atRange(s);      // Aimed Shot and Multi-Shot need you standing at range
  };
  M.swing = function (M, s) {      // an Auto Shot: the trip into melee starts
    s.x.m = s.t + IN; s.x.shot = s.t;
    s.x.r = s.x.m + BACK;
    s.auto2.last = s.t; s.auto2.next = s.x.m;
    return false;
  };
  M.swing2 = function (M, s) {      // the melee swing: the next Auto Shot waits for the walk back
    var hit = false;
    s.auto.next = s.t + RANGED / (up(s, 'rf') ? 1.4 : 1);      // a melee swing starts Auto Shot's timer again
    if (s.x.rs) {
      s.x.rs = 0; s.aura.rs = 0;
      if (s.mana >= 40) { s.mana = s.mana - 40; s.cd.rs = s.t + 6; LIGHT.hurt(M, s, raptor, RAPTOR, s.t, false); hit = true; }
    }
    return hit;
  };
  M.hit = function (M, s, p) {
    var k = p.key;
    if (k === 'auto2' || k === RAPTOR || k === BITE || k === WC) {
      if (LIGHT.roll(s, 94) < WF) LIGHT.hurt(M, s, wf, 'wf', s.t, false);
      if ((k === 'auto2' || k === RAPTOR) && LIGHT.roll(s, 95) < EP) { s.aura.ep = s.t + 8; s.auraFrom.ep = s.t; }
    }
  };
  M.pressed = function (M, s, key) {
    if (key === RAPTOR) { s.x.rs = 1; s.aura.rs = s.t + 60; s.auraFrom.rs = s.t; }
    if (key === BITE) s.aura.ep = 0;
    if ((key === BITE || key === WC || key === TRAP) && s.t > s.x.m + 0.25) {      // a late melee button: you leave later, and the shot waits for you
      if (s.auto.next < s.t + 2.64 / (up(s, 'rf') ? 1.4 : 1)) s.auto.next = s.t + 2.64 / (up(s, 'rf') ? 1.4 : 1);
      if (s.x.r < s.t + 1.5) s.x.r = s.t + 1.5;
    }
    if (key === AIMED) { if (s.auto.next < s.t + AIM + 0.02) s.auto.next = s.t + AIM + 0.02; }      // Auto Shot waits for the cast
    if (key === MULTI && s.auto.next < s.t + 0.52) s.auto.next = s.t + 0.52;
  };
  M.autos = function (M, s) {
    if (!s.used.pot && M.mana - s.mana >= 2000) { s.used.pot = 1; s.mana = s.mana + 1450; }
    else if (s.t - (s.used.rune || -999) >= 120 && M.mana - s.mana >= 1500) { s.used.rune = s.t; s.mana = s.mana + 1182; }
  };
  M.list = function (M, s, when) {
    var k = null, at, raptorNow = !s.x.rs && ok(s, 'rs') && s.mana >= 40;
    var soon = Math.max(s.t, s.gcd, s.cd[ARC] || 0);
    if (leaving(s) && s.gcd <= s.t + 1e-9 && !s.dot[SS] && s.mana >= 230) { k = SS; at = s.t; }      // an instant on the first steps in
    else if (leaving(s) && soon < s.x.shot + STEP && s.mana >= 189) { k = ARC; at = soon; }
    else if (s.t < s.x.m + OPEN - 1e-9 && s.x.m < 900) {      // on the way in, or in melee
      if (up(s, 'ep') && ok(s, BITE) && s.mana >= 26) k = BITE;
      else if (ok(s, TRAP) && s.mana >= 98) k = TRAP;
      else if (s.mana >= 32) k = WC;
      at = k ? Math.max(s.t, s.x.m, LIGHT.ready(M, s, k)) : s.x.r;
      if (at >= s.x.m + OPEN) { k = null; at = s.x.r; }
    } else {
      if (!s.dot[SS] && s.mana >= 230) k = SS;
      else if (ok(s, ARC) && s.mana >= 189) k = ARC;
      else if (ok(s, MULTI) && ok(s, 'rs') && s.mana >= 239) k = MULTI;
      else if (ok(s, AIMED) && s.mana >= 310) k = AIMED;
      at = k ? Math.max(s.t, s.x.r, LIGHT.ready(M, s, k)) : Math.max(s.t, s.x.r, s.gcd) + 0.2;
      if (k && at >= s.auto.next - 1e-9 && s.auto.next > s.t) { k = null; at = s.auto.next + IN; }      // too late before the shot: it would cost the melee button
    }
    if (when) return raptorNow ? s.t : at;
    if (raptorNow) return RAPTOR;
    if (at > s.t + 1e-9) return null;
    if (k && k !== WC && k !== BITE && k !== TRAP && ok(s, RF) && s.t >= 5 && s.mana >= 100) return RF;
    return k;
  };
  LIGHT_SPECS['sv-weave'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
