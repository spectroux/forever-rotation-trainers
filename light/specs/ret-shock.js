// Retribution paladin (Holy Shock) as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: the Manual Crowd Pummeler for the first 34 seconds (a fast, weak weapon with Seal of Righteousness hitting on
// every swing), then the main weapon with Seal of Command's extra hit; Judgement off the global cooldown with its mana
// back, Consecration ticking, Holy Strike, Holy Shock, Divine Favor making the next Holy Shock crit, Hammer of Wrath in
// the last fifth, Windfury Totem as a real extra attack, mana and a rune.
// Folded into the averages: Vengeance, Infusion of Light, trinkets, resisted Consecration ticks. Small procs are steady
// damage (29 a second).
// The Pummeler's haste lasts 30 seconds and the weapon stays in hand for two more swings. Windfury comes half as often
// with it, as it does in the sim.
// Estimates: the split of white and Windfury damage between the two weapons (the sim reports them together); Seal of
// Command also comes off 1 Holy Strike in 5; Windfury off 20% of main-hand hits. Hammer of Wrath is instant here, as it
// is in the sim on this gear.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var J = '{SpellID: 20271}', SOC = '{SpellID: 20920}', SOR = '{SpellID: 20293}', HST = '{SpellID: 10333}', CONS = '{SpellID: 20924}', HOW = '{SpellID: 24239}', SHOCK = '{SpellID: 25902}', DF = '{SpellID: 20216}';
  var WF = 0.198, WFFAST = 0.06, PC = 0.413, MCP = 33.6;
  function ok(s, k) { return (s.cd[k] || 0) <= s.t + 1e-9; }
  function left(s, k) { return Math.max(0, (s.cd[k] || 0) - s.t); }
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  var wf = { key: 'wf', id: 10610, kind: 8, hit: 588, crit: 1176, critP: 0.224, spread: 0.1 };
  var wfFast = { key: 'wf', id: 10610, kind: 8, hit: 294, crit: 588, critP: 0.224, spread: 0.1 };
  var fast = { kind: 1, hit: 240, crit: 480, critP: 0.241, glanceP: 0.421, glance: 152, miss: 0.055, spread: 0.1 };
  var command = { key: 'soc', id: 20424, kind: 9, hit: 882, crit: 1766, critP: 0.225, spread: 0.1 };
  var right = { key: 'sor', id: 25713, kind: 11, hit: 244, crit: 488, critP: 0.227, spread: 0.05 };
  var M = {
    id: 'ret-shock', fair: true, melee: true, dur: 180, mana: 5000, manaRate: 57.1, travel: 0, haste: { mcp: 1.5, mcpw: 1.806 }, pet: { dps: 29 },
    start: { mana: 4667, gcd: 3.6, aura: { sor: 32.1, mcp: MCP, mcpw: 36.7 }, x: { df: 0 }, cd: {} },
    auto: { first: 2.65, speed: 3.54, dmg: { kind: 1, hit: 571, crit: 1142, critP: 0.241, glanceP: 0.421, glance: 371, miss: 0.055, spread: 0.1 } },
    spells: {},
    shown: { soc: { id: 20920, l: 'Seal of Command' }, sor: { id: 20293, l: 'Seal of Righteousness' }, cons: { id: 20924, l: 'Consecration' }, df: { id: 20216, l: 'Divine Favor' } }
  };
  M.start.cd[J] = 10.1;      // the walk in, the first Judgement and Seal of Righteousness are played before the first press
  M.spells[J] = { id: 20271, cd: 8, gcd: 0, cast: 0, cost: 82, mana: 111, dmg: { kind: 2, hit: 855, crit: 1710, critP: 0.217, spread: 0.1 } };
  M.spells[SOC] = { id: 20920, cd: 0, gcd: 1.5, cast: 0, cost: 189, aura: { name: 'soc', dur: 30 } };
  M.spells[SOR] = { id: 20293, cd: 0, gcd: 1.5, cast: 0, cost: 180, aura: { name: 'sor', dur: 30 } };
  M.spells[HST] = { id: 10333, cd: 10, gcd: 1.5, cast: 0, cost: 18, dmg: { kind: 3, hit: 814, crit: 1629, critP: 0.227, miss: 0.054, spread: 0.1 } };
  M.spells[CONS] = { id: 20924, cd: 8, gcd: 1.5, cast: 0, cost: 305, aura: { name: 'cons', dur: 8 }, dot: { dur: 8, every: 1, dmg: { kind: 4, hit: 99.7, crit: 149, critP: 0.235, spread: 0.03 } } };
  M.spells[SHOCK] = { id: 25902, cd: 10, gcd: 1.5, cast: 0, cost: 292, dmg: { kind: 6, hit: 983, crit: 1467, critP: 0.231, spread: 0.1 } };
  M.spells[DF] = { id: 20216, cd: 120, gcd: 0, cast: 0, cost: 60, aura: { name: 'df', dur: 9999 } };
  M.spells[HOW] = { id: 24239, cd: 6, gcd: 1, cast: 0, cost: 255, dmg: { kind: 5, hit: 1184, crit: 2369, critP: 0.167, spread: 0.1 } };

  M.can = function (M, s, key) { return key === HOW ? s.t >= 0.8 * s.dur : true; };
  M.crit = function (M, s, key) { return key === SHOCK && up(s, 'df') ? 1 : 0; };
  M.pressed = function (M, s, key) {
    if (key === SOC) s.aura.sor = 0;      // one seal at a time
    if (key === SOR) s.aura.soc = 0;
  };
  M.swing = function (M, s) {      // the Crowd Pummeler's swings are weaker
    if (!up(s, 'mcpw')) return false;
    LIGHT.hurt(M, s, fast, 'auto', s.t, false);
    return true;
  };
  M.hit = function (M, s, p) {
    var k = p.key;
    if (k === SHOCK) s.aura.df = 0;
    if (up(s, 'sor') && (k === 'auto' || k === 'wf' || k === HST)) LIGHT.hurt(M, s, right, 'sor', s.t, false);
    if (up(s, 'soc') && (k === 'auto' && LIGHT.roll(s, 95) < PC || k === HST && LIGHT.roll(s, 95) < 0.2)) LIGHT.hurt(M, s, command, 'soc', s.t, false);
    if ((k === 'auto' || k === HST || k === J || k === 'soc') && LIGHT.roll(s, 94) < (up(s, 'mcpw') ? WFFAST : WF)) LIGHT.hurt(M, s, up(s, 'mcpw') ? wfFast : wf, 'wf', s.t, false);
  };
  M.autos = function (M, s) { if (s.t - (s.used.rune || -999) >= 120 && M.mana - s.mana >= 1500) { s.used.rune = s.t; s.mana = s.mana + 1200; } };
  M.list = function (M, s, when) {
    var k = null, at, free = Math.max(s.t, s.gcd), exec = s.t >= 0.8 * s.dur, want = up(s, 'mcp') ? SOR : SOC, name = want === SOR ? 'sor' : 'soc',
      has = Math.max(0, (s.aura[name] || 0) - s.t), idle = left(s, CONS) >= 1.5 && left(s, SHOCK) >= 1.5 && left(s, HST) >= 1.5;
    if (ok(s, J) && s.mana >= 82) { if (when) return s.t; return J; }
    if (ok(s, CONS) && s.mana >= 305) k = CONS;
    else if ((has <= 0 || has <= 10 && idle) && s.mana >= 189) k = want;
    else if (ok(s, HST) && s.mana >= 18) k = HST;
    else if (ok(s, SHOCK) && s.mana >= 292) k = SHOCK;
    else if (exec && ok(s, HOW) && s.mana >= 255) k = HOW;
    at = k ? Math.max(s.t, LIGHT.ready(M, s, k)) : Math.min(free + 0.2, Math.max(s.t, s.cd[J] || 0));
    if (when) return Math.max(s.t, Math.min(at, s.mana >= 82 ? Math.max(s.t, s.cd[J] || 0) : at));
    if (at > s.t + 1e-9) return null;
    if (k === SHOCK && ok(s, DF) && s.mana >= 352) return DF;
    return k;
  };
  LIGHT_SPECS['ret-shock'] = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
