// Retribution paladin (Unsealed Wrath) as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this
// trainer's preset; the echo rules are read from the sim's own code.
// Modelled: the seal swap. Each white swing that lands adds a stack to the echo of the seal you are on (Command holds 3,
// Righteousness 1) and sets off the echo of the other seal, once per stack. Seal of Command's extra hit on swings, Seal of
// Righteousness's hit on every swing, Windfury attack and Holy Strike, Judgement off the global cooldown with its mana back,
// Holy Strike, Consecration ticking, Hammer of Wrath in the last fifth, Windfury Totem as a real extra attack, mana and a rune.
// Folded into the averages: Vengeance, trinkets, resisted Consecration ticks. Small procs are steady damage (32 a second).
// Estimates: Seal of Command also comes off 1 Holy Strike in 5; Windfury off 17% of main-hand hits; the list waits 0.35 s
// after a Judgement before its next press, as the sim's list does to play like a person.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var J = '{SpellID: 20271}', SOC = '{SpellID: 20920}', SOR = '{SpellID: 20293}', HST = '{SpellID: 10333}', CONS = '{SpellID: 20924}', HOW = '{SpellID: 24239}';
  var WF = 0.173, PC = 0.413, WAIT = 0.35;
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function seal(s) { return (s.aura.soc || 0) > s.t ? 'C' : (s.aura.sor || 0) > s.t ? 'R' : ''; }
  var wf = { key: 'wf', id: 10610, kind: 8, hit: 694, crit: 1388, critP: 0.26, spread: 0.1 };
  var command = { key: 'soc', id: 20424, kind: 9, hit: 918, crit: 1838, critP: 0.26, spread: 0.1 };
  var echoC = { key: 'ec', id: 20424, kind: 10, hit: 916, crit: 1833, critP: 0.255, spread: 0.1 };
  var right = { key: 'sor', id: 25713, kind: 11, hit: 277, crit: 553, critP: 0.258, spread: 0.05 };
  var echoR = { key: 'er', id: 25713, kind: 12, hit: 277, crit: 555, critP: 0.258, spread: 0.05 };
  var M = {
    id: 'ret-wrath', fair: true, melee: true, dur: 180, mana: 5300, manaRate: 46.4, travel: 0, haste: {}, pet: { dps: 32 },
    start: { mana: 4825, gcd: 3.6, aura: { soc: 32 }, x: { ec: 0, er: 0, j: -9 }, cd: {} },
    auto: { first: 2.48, speed: 3.54, dmg: { kind: 1, hit: 627, crit: 1253, critP: 0.273, glanceP: 0.416, glance: 407, miss: 0.044, spread: 0.1 } },
    spells: {},
    shown: { soc: { id: 20920, l: 'Seal of Command' }, sor: { id: 20293, l: 'Seal of Righteousness' }, ec: { id: 1311703, l: 'Echo of Command', stacks: 'ec' }, er: { id: 1311704, l: 'Echo of Righteousness' }, cons: { id: 20924, l: 'Consecration' } }
  };
  M.start.cd[J] = 9.9;      // the walk in, the first Judgement and Seal of Command are played before the first press
  M.spells[J] = { id: 20271, cd: 8, gcd: 0, cast: 0, cost: 82, mana: 112, dmg: { kind: 2, hit: 779, crit: 1559, critP: 0.259, spread: 0.1 } };
  M.spells[SOC] = { id: 20920, cd: 0, gcd: 1.5, cast: 0, cost: 189, aura: { name: 'soc', dur: 30 } };
  M.spells[SOR] = { id: 20293, cd: 0, gcd: 1.5, cast: 0, cost: 180, aura: { name: 'sor', dur: 30 } };
  M.spells[HST] = { id: 10333, cd: 10, gcd: 1.5, cast: 0, cost: 18, dmg: { kind: 3, hit: 841, crit: 1682, critP: 0.259, miss: 0.044, spread: 0.1 } };
  M.spells[CONS] = { id: 20924, cd: 8, gcd: 1.5, cast: 0, cost: 305, aura: { name: 'cons', dur: 8 }, dot: { dur: 8, every: 1, dmg: { kind: 4, hit: 86.5, crit: 130.6, critP: 0.27, spread: 0.03 } } };
  M.spells[HOW] = { id: 24239, cd: 6, gcd: 1, cast: 0, cost: 255, dmg: { kind: 5, hit: 1122, crit: 2244, critP: 0.2, spread: 0.1 } };

  M.can = function (M, s, key) { return key === HOW ? s.t >= 0.8 * s.dur : true; };
  M.pressed = function (M, s, key) {
    if (key === SOC) s.aura.sor = 0;      // one seal at a time
    if (key === SOR) s.aura.soc = 0;
    if (key === J) s.x.j = s.t;
  };
  function echo(M, s) {      // a white swing landed: the echo of this seal grows, the other echo goes off
    var on = seal(s), i, n;
    if (on === 'C') {
      if (s.x.ec < 3) s.x.ec = s.x.ec + 1;
      if (s.x.ec === 1) s.auraFrom.ec = s.t;
      s.aura.ec = s.t + 9999;
      if (s.x.er) { s.x.er = 0; s.aura.er = 0; LIGHT.hurt(M, s, echoR, 'er', s.t, false); }
    } else if (on === 'R') {
      s.x.er = 1; s.aura.er = s.t + 9999; s.auraFrom.er = s.t;
      n = s.x.ec; s.x.ec = 0; s.aura.ec = 0;
      for (i = 0; i < n; i++) if (LIGHT.roll(s, 96) < PC) LIGHT.hurt(M, s, echoC, 'ec', s.t, false);
    }
  }
  M.hit = function (M, s, p) {
    var on = seal(s), k = p.key;
    if (k === 'auto') echo(M, s);
    if (on === 'R' && (k === 'auto' || k === 'wf' || k === HST)) LIGHT.hurt(M, s, right, 'sor', s.t, false);
    if (on === 'C' && (k === 'auto' && LIGHT.roll(s, 95) < PC || k === HST && LIGHT.roll(s, 95) < 0.2)) LIGHT.hurt(M, s, command, 'soc', s.t, false);
    if ((k === 'auto' || k === HST || k === J || k === 'soc' || k === 'ec') && LIGHT.roll(s, 94) < WF) LIGHT.hurt(M, s, wf, 'wf', s.t, false);
  };
  M.autos = function (M, s) { if (s.t - (s.used.rune || -999) >= 120 && M.mana - s.mana >= 1500) { s.used.rune = s.t; s.mana = s.mana + 1200; } };
  M.list = function (M, s, when) {
    var k = null, at, on = seal(s), free = Math.max(s.t, s.gcd), real = s.x.j + WAIT, exec = s.t >= 0.8 * s.dur,
      next = Math.max(0, s.auto.next - s.t), jl = Math.max(0, (s.cd[J] || 0) - s.t);
    if (ok(s, J) && s.mana >= 82) { if (when) return s.t; return J; }
    if (exec && ok(s, HOW) && s.mana >= 255) k = HOW;
    else if (ok(s, HST) && s.mana >= 18) k = HST;
    else if (on !== 'C' && (s.x.er >= 1 || on === '' && s.x.ec < 3) && s.mana >= 189) k = SOC;
    else if (on !== 'R' && s.x.ec >= 3 && (on !== 'C' || jl >= next + 1.5) && s.mana >= 180) k = SOR;
    else if (ok(s, CONS) && s.mana >= 0.1 * M.mana && s.mana >= 305) k = CONS;
    at = k ? Math.max(s.t, LIGHT.ready(M, s, k), k === HOW || k === CONS ? 0 : real) : Math.min(free + 0.2, Math.max(s.t, s.cd[J] || 0));
    if (when) return Math.max(s.t, Math.min(at, s.mana >= 82 ? Math.max(s.t, s.cd[J] || 0) : at));
    if (at > s.t + 1e-9) return null;
    return k;
  };
  LIGHT_SPECS['ret-wrath'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
