// Fury warrior with a two-hander as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: rage from white hits in step with their damage, Windfury Totem as a real extra attack with its own rage, Heroic
// Strike taking the place of the next swing, Whirlwind, Bloodthirst, Execute in the last fifth of the fight spending all rage,
// the two stances (Overpower and Rend need Battle Stance, Whirlwind and Berserker Rage need Berserker Stance, a swap keeps
// at most 50 rage), Overpower lighting up, Rend, Hamstring, Death Wish for the last 30 seconds, Bloodrage, Berserker Rage,
// Reckless Swings, the rage potion.
// Folded into the swing speed: Flurry, which is up 98% of the time in the sim. Folded in as steady damage: Deep Wounds and
// the small procs (128 a second). Folded into the averages: Blood Fury, trinkets, misses on the yellow attacks.
// Estimates: the 50 rage a swap keeps; Overpower lights up on 4% of attacks for 5 seconds (set so it comes as often as in
// the sim); Execute's damage rises in a straight line with the rage it spends; Reckless Swings is worth 17 rage.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var BT = '{SpellID: 23894}', WW = '{SpellID: 1680, Tag: 14}', OP = '{SpellID: 11585}', REND = '{SpellID: 11574}', EXEC = '{SpellID: 20662}', HAM = '{SpellID: 7373}',
    HS = '{SpellID: 11567, Tag: 1}', BR = '{SpellID: 2687}', RS = '{SpellID: 1329555}', DW = '{SpellID: 12328}', BERS = '{SpellID: 18499}', BATTLE = '{SpellID: 2457}', ZERK = '{SpellID: 2458}';
  var WF = 0.21, OPC = 0.027, HSAT = 70, KEEP = 50;
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function gain(M, s, n) { s.mana = Math.min(M.mana, s.mana + n); }
  var wf = { key: 'wf', id: 10610, kind: 8, hit: 731, crit: 1461, critP: 0.425, spread: 0.1 };
  var heroic = { kind: 9, hit: 773, crit: 1699, critP: 0.428, spread: 0.1 };
  var M = {
    id: 'fury-2h', fair: true, melee: true, power: 'rage', dur: 180, mana: 100, manaRate: 0.62, travel: 0, haste: {}, pet: { dps: 128 },
    start: { mana: 45, gcd: 0, aura: {}, x: { hs: 0, battle: 0 }, cd: {} },
    auto: { first: 0.5, speed: 2.74, dmg: { kind: 1, hit: 669, crit: 1339, critP: 0.432, glanceP: 0.409, glance: 435, miss: 0.023, spread: 0.1 } },
    spells: {},
    shown: { op: { id: 1282733, l: 'Overpower' }, hs: { id: 11567, l: 'Heroic Strike queued' }, br: { id: 29131, l: 'Bloodrage' }, rs: { id: 1329555, l: 'Reckless Swings' }, dw: { id: 12328, l: 'Death Wish' }, battle: { id: 2457, l: 'Battle Stance' } }
  };
  M.start.cd[BR] = 57; M.start.cd[RS] = 13.5; M.start.cd[BERS] = 25.5;
  M.spells[BT] = { id: 23894, cd: 6, gcd: 1.5, cast: 0, cost: 30, dmg: { kind: 2, hit: 749, crit: 1647, critP: 0.421, miss: 0.02, spread: 0.1 } };
  M.spells[WW] = { id: 1680, cd: 8, gcd: 1.5, cast: 0, cost: 25, dmg: { kind: 3, hit: 800, crit: 1762, critP: 0.421, miss: 0.02, spread: 0.1 } };
  M.spells[OP] = { id: 11585, cd: 5, gcd: 1.5, cast: 0, cost: 5, dmg: { kind: 4, hit: 650, crit: 1430, critP: 0.92, spread: 0.1 } };
  M.spells[REND] = { id: 11574, cd: 0, gcd: 1.5, cast: 0, cost: 10, dot: { dur: 21, every: 3, dmg: { kind: 5, hit: 79, crit: 175, critP: 0.425, spread: 0.05 } } };
  M.spells[HAM] = { id: 7373, cd: 0, gcd: 1.5, cast: 0, cost: 10, dmg: { kind: 7, hit: 48, crit: 107, critP: 0.425, miss: 0.02, spread: 0.1 } };
  M.spells[EXEC] = { id: 20662, cd: 0, gcd: 1.5, cast: 0, cost: 10, pick: function (s, landing) { var r = landing ? s.paid : s.mana < 10 ? 10 : s.mana; return { cost: r, dmg: { kind: 10, hit: 915 * (0.5 + 0.0145 * r), crit: 2018 * (0.5 + 0.0145 * r), critP: 0.418, miss: 0.02, spread: 0.1 } }; } };
  M.spells[HS] = { id: 11567, cd: 0, gcd: 0, cast: 0, cost: 0 };
  M.spells[BR] = { id: 2687, cd: 60, gcd: 0, cast: 0, cost: 0, mana: 19, aura: { name: 'br', dur: 10 } };
  M.spells[RS] = { id: 1329555, cd: 15, gcd: 1.5, cast: 0, cost: 0, mana: 17, aura: { name: 'rs', dur: 5.4 } };
  M.spells[DW] = { id: 12328, cd: 180, gcd: 1.5, cast: 0, cost: 10, aura: { name: 'dw', dur: 30 } };
  M.spells[BERS] = { id: 18499, cd: 30, gcd: 1.5, cast: 0, cost: 0, mana: 10 };
  M.spells[BATTLE] = { id: 2457, cd: 1, gcd: 0, cast: 0, cost: 0, shares: ZERK };
  M.spells[ZERK] = { id: 2458, cd: 1, gcd: 0, cast: 0, cost: 0, shares: BATTLE };

  M.can = function (M, s, key) {
    if (key === OP) return up(s, 'op') && s.x.battle === 1;
    if (key === REND) return s.x.battle === 1;
    if (key === WW || key === BERS) return s.x.battle !== 1;
    if (key === BATTLE) return s.x.battle !== 1;
    if (key === ZERK) return s.x.battle === 1;
    if (key === EXEC) return s.t >= 0.8 * s.dur;
    if (key === HS) return !s.x.hs;
    return true;
  };
  M.swing = function (M, s) {
    if (!s.x.hs) return false;
    s.x.hs = 0; s.aura.hs = 0;
    if (s.mana < 12) return false;
    s.mana = s.mana - 12; LIGHT.hurt(M, s, heroic, HS, s.t, false);
    return true;
  };
  M.scale = function (M, s) { return up(s, 'dw') ? 1.17 : 0.975; };      // Death Wish is worth 20%; the measured averages already hold its share, so everything is scaled down to match
  M.hit = function (M, s, p) {
    if (p.key === 'auto') gain(M, s, 0.0285 * p.n);
    if (p.key === 'wf') { gain(M, s, 0.023 * p.n); return; }
    if (p.key === 'auto' || p.key === BT || p.key === WW || p.key === OP || p.key === HAM || p.key === EXEC || p.key === HS) {
      if (LIGHT.roll(s, 94) < WF) LIGHT.hurt(M, s, wf, 'wf', s.t, false);
      if (LIGHT.roll(s, 95) < OPC) { s.aura.op = s.t + 5; s.auraFrom.op = s.t; }
    }
  };
  M.pressed = function (M, s, key) {
    if (key === HS) { s.x.hs = 1; s.aura.hs = s.t + 60; s.auraFrom.hs = s.t; }
    if (key === OP) s.aura.op = 0;
    if (key === BATTLE) { s.x.battle = 1; s.aura.battle = s.t + 9999; s.auraFrom.battle = s.t; if (s.mana > KEEP) s.mana = KEEP; }
    if (key === ZERK) { s.x.battle = 0; s.aura.battle = 0; if (s.mana > KEEP) s.mana = KEEP; }
  };
  M.autos = function (M, s) { if (s.mana < 10 && s.t > 5 && (s.used.pot || -999) + 120 <= s.t) { s.used.pot = s.t; gain(M, s, 60); } };
  M.list = function (M, s, when) {
    var k = null, at, exec = s.t >= 0.8 * s.dur, battle = s.x.battle === 1, free = Math.max(s.t, s.gcd, s.cast ? s.cast.e : 0), swap = ok(s, BATTLE),
      op = up(s, 'op') && s.mana >= 5 && ok(s, OP), rend = !exec && !s.dot[REND] && s.mana >= 10, both = (s.cd[BT] || 0) - s.t >= 1.5 && (s.cd[WW] || 0) - s.t >= 1.5;
    if (battle && !op && !rend) { if (when) return Math.max(s.t, s.cd[ZERK] || 0); if (swap) return ZERK; }      // back to Berserker Stance as soon as Battle Stance has nothing to do
    if (ok(s, DW) && s.t >= s.dur - 30 && s.mana >= 10) k = DW;
    else if (op && battle) k = OP;
    else if (op && swap && s.mana <= 70 && s.aura.op - free > 0) k = BATTLE;
    else if (!battle && ok(s, WW) && s.mana >= 25) k = WW;
    else if (exec && s.mana >= 10) k = EXEC;
    else if (ok(s, BT) && s.mana >= 30) k = BT;
    else if (rend && battle) k = REND;
    else if (rend && swap && s.mana <= 30) k = BATTLE;
    else if (!exec && s.mana >= 10) k = HAM;
    else if (ok(s, RS)) k = RS;
    else if (!battle && both && ok(s, BERS)) k = BERS;
    at = k ? Math.max(s.t, k === BATTLE ? free : LIGHT.ready(M, s, k)) : free + 0.2;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (ok(s, BR) && s.mana < 90 && s.dur - s.t > 60) return BR;
    if (!exec && !s.x.hs && s.mana >= HSAT) return HS;
    return k;
  };
  LIGHT_SPECS['fury-2h'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
