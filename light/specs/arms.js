// Arms warrior as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: rage from white hits in step with their damage, Windfury Totem as a real extra attack off any main-hand hit
// (21% of the time, with its own rage), Heroic Strike taking the place of the next swing, Slam's 1 second cast, Mortal Strike,
// Overpower lighting up, Rend, Spearing Strike's rage, Hamstring, Execute in the last fifth of the fight spending all rage,
// Bloodrage, Reckless Swings, the rage potion.
// Folded into the swing: the extra swings from talents. Folded in as steady damage: Deep Wounds and the small procs (99 a
// second). Folded into the averages: Blood Fury, trinkets, misses on the yellow attacks.
// Estimates: Overpower lights up on 8.6% of main-hand attacks for 5 seconds (set so it comes as often as in the sim);
// Execute's damage rises in a straight line with the rage it spends; the list presses Heroic Strike from 55 rage, which
// gives the sim's count; Reckless Swings is worth 15 rage. Left out: Slam and the swing timer pushing each other back.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var MS = '{SpellID: 21553}', SLAM = '{SpellID: 11605}', OP = '{SpellID: 11585}', REND = '{SpellID: 11574}', SPEAR = '{SpellID: 1310222}', EXEC = '{SpellID: 20662}',
    HAM = '{SpellID: 7373}', HS = '{SpellID: 11567, Tag: 1}', BR = '{SpellID: 2687}', RS = '{SpellID: 1329555}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function gain(M, s, n) { s.mana = Math.min(M.mana, s.mana + n); }
  var WF = 0.2, OPC = 0.092, XA = 0.058, HSAT = 80;
  var wf = { key: 'wf', id: 10610, kind: 8, hit: 714, crit: 1428, critP: 0.394, spread: 0.1 };
  var extra = { key: 'xa', kind: 11, hit: 654, crit: 1309, critP: 0.405, glanceP: 0.41, glance: 425, miss: 0.023, spread: 0.1 };
  var heroic = { kind: 9, hit: 778, crit: 1714, critP: 0.399, spread: 0.1 };
  var M = {
    id: 'arms', fair: true, melee: true, power: 'rage', dur: 180, mana: 100, manaRate: 0.52, travel: 0, haste: {}, pet: { dps: 99 }, burst: { from: 0, to: 30, mult: 1.05 },
    start: { mana: 45, gcd: 0.05, aura: {}, x: { hs: 0 }, cd: {} },
    auto: { first: 0.5, speed: 3.5, dmg: { kind: 1, hit: 654, crit: 1309, critP: 0.405, glanceP: 0.41, glance: 425, miss: 0.023, spread: 0.1 } },
    spells: {},
    shown: { op: { id: 1282733, l: 'Overpower' }, hs: { id: 11567, l: 'Heroic Strike queued' }, br: { id: 29131, l: 'Bloodrage' }, rs: { id: 1329555, l: 'Reckless Swings' } }
  };
  M.start.cd[BR] = 57; M.start.cd[RS] = 13.5;
  M.spells[MS] = { id: 21553, cd: 6, gcd: 1.5, cast: 0, cost: 30, dmg: { kind: 2, hit: 1109, crit: 2438, critP: 0.397, miss: 0.02, spread: 0.1 } };
  M.spells[SLAM] = { id: 11605, cd: 10, cdAfter: true, gcd: 1, cast: 1, cost: 15, dmg: { kind: 3, hit: 731, crit: 1608, critP: 0.397, miss: 0.02, spread: 0.1 } };
  M.spells[OP] = { id: 11585, cd: 5, gcd: 1.5, cast: 0, cost: 5, dmg: { kind: 4, hit: 627, crit: 1378, critP: 0.896, spread: 0.1 } };
  M.spells[REND] = { id: 11574, cd: 0, gcd: 1.5, cast: 0, cost: 10, dot: { dur: 21, every: 3, dmg: { kind: 5, hit: 79, crit: 175, critP: 0.394, spread: 0.05 } } };
  M.spells[SPEAR] = { id: 1310222, cd: 15, gcd: 1.5, cast: 0, cost: 0, mana: 13.4, dmg: { kind: 6, hit: 451, crit: 993, critP: 0.397, miss: 0.02, spread: 0.1 } };
  M.spells[HAM] = { id: 7373, cd: 0, gcd: 1.5, cast: 0, cost: 10, dmg: { kind: 7, hit: 48, crit: 107, critP: 0.395, miss: 0.02, spread: 0.1 } };
  M.spells[EXEC] = { id: 20662, cd: 0, gcd: 1.5, cast: 0, cost: 10, pick: function (s, landing) { var r = landing ? s.paid : s.mana < 10 ? 10 : s.mana; return { cost: r, dmg: { kind: 10, hit: 965 * (0.5 + 0.0125 * r), crit: 2102 * (0.5 + 0.0125 * r), critP: 0.395, miss: 0.02, spread: 0.1 } }; } };
  M.spells[HS] = { id: 11567, cd: 0, gcd: 0, cast: 0, cost: 0 };
  M.spells[BR] = { id: 2687, cd: 60, gcd: 0, cast: 0, cost: 0, mana: 23, aura: { name: 'br', dur: 10 } };
  M.spells[RS] = { id: 1329555, cd: 15, gcd: 1.5, cast: 0, cost: 0, mana: 15, aura: { name: 'rs', dur: 5.4 } };

  M.can = function (M, s, key) {
    if (key === OP) return up(s, 'op');
    if (key === EXEC) return s.t >= 0.8 * s.dur;
    if (key === HS) return !s.x.hs;
    return true;
  };
  // Heroic Strike waits for the swing, costs its 12 rage then and takes the swing's place. With too little rage the swing is white.
  M.swing = function (M, s) {
    if (!s.x.hs) return false;
    s.x.hs = 0; s.aura.hs = 0;
    if (s.mana < 12) return false;
    s.mana = s.mana - 12; LIGHT.hurt(M, s, heroic, HS, s.t, false);
    return true;
  };
  M.hit = function (M, s, p) {
    if (p.key === 'auto' || p.key === 'xa') gain(M, s, 0.0285 * p.n);
    if (p.key === 'wf') gain(M, s, 0.0222 * p.n);
    if (p.key === 'wf' || p.key !== 'xa' && LIGHT.roll(s, 96) < XA) { if (LIGHT.roll(s, 96) < (p.key === 'wf' ? XA : 2)) LIGHT.hurt(M, s, extra, 'xa', s.t, false); }
    if (p.key === 'wf') return;
    if (p.key === 'auto' || p.key === 'xa' || p.key === MS || p.key === SLAM || p.key === OP || p.key === SPEAR || p.key === HAM || p.key === EXEC || p.key === HS) {
      if (LIGHT.roll(s, 94) < WF) LIGHT.hurt(M, s, wf, 'wf', s.t, false);
      if (LIGHT.roll(s, 95) < OPC) { s.aura.op = s.t + 5; s.auraFrom.op = s.t; }
    }
  };
  M.pressed = function (M, s, key) {
    if (key === HS) { s.x.hs = 1; s.aura.hs = s.t + 60; s.auraFrom.hs = s.t; }
    if (key === OP) s.aura.op = 0;
  };
  M.autos = function (M, s) { if (!s.used.pot && s.mana <= 15 && s.t > 5) { s.used.pot = 1; gain(M, s, 60); } };
  M.list = function (M, s, when) {
    var k, at, exec = s.t >= 0.8 * s.dur, rend = s.dot[REND] ? s.dot[REND].end - s.t : 0, free = Math.max(s.t, s.gcd, s.cast ? s.cast.e : 0);
    if (up(s, 'op') && ok(s, OP) && s.mana >= 5) k = OP;
    else if (ok(s, SLAM) && s.mana >= 15) k = SLAM;
    else if (ok(s, MS) && s.mana >= 30) k = MS;
    else if (exec && s.mana >= 10) k = EXEC;
    else if (!exec && rend <= 1.5 && s.mana >= 10) k = REND;
    else if (ok(s, SPEAR)) k = SPEAR;
    else if (!exec && s.mana >= 10) k = HAM;
    else if (ok(s, RS) && s.mana < 50) k = RS;
    else k = null;
    at = k ? Math.max(s.t, LIGHT.ready(M, s, k)) : free + 0.2;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (ok(s, BR) && s.mana < 90) return BR;
    if (!exec && !s.x.hs && s.mana >= HSAT) return HS;
    return k;
  };
  LIGHT_SPECS.arms = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
