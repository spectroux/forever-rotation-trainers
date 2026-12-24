// Frostfire mage as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: Fire Vulnerability stacks, Heating Up stacks and what they do to Pyroblast, Fingers of Frost charges, Ignite as
// 40% on top of a crit, Evocation, mana gems and potions. Folded into the averages: trinkets, racial, the small item procs.
// Estimates, not read from the sim: Fingers of Frost adds 25 points of crit to the cast that uses a charge, and
// Heating Up lasts 20 seconds.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var SC = '{SpellID: 10207}', PY = '{SpellID: 18809}', FB = '{SpellID: 10199}', FF = '{SpellID: 1237313}', EV = '{SpellID: 12051}';
  var M = {
    id: 'frostfire', fair: true, dur: 180, mana: 6214, manaRate: 65, travel: 0,
    pet: { dps: 22 },      // the small procs and the engineering item, as a steady trickle
    haste: {},
    start: { mana: 5848, aura: {}, x: { fv: 0, heat: 0, fof: 0, shat: 0 }, land: [{ at: 0, key: PY }] },
    spells: {},
    shown: { fv: { id: 22959, l: 'Fire Vulnerability', target: true, stacks: 'fv' }, heat: { id: 400625, l: 'Heating Up', stacks: 'heat' }, fof: { id: 400669, l: 'Fingers of Frost', stacks: 'fof' }, ignite: { id: 412538, l: 'Ignite', target: true, mine: true } }
  };
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function heat(s) { return up(s, 'heat') ? s.x.heat : 0; }
  M.spells[SC] = { id: 10207, cd: 0, gcd: 1.5, cast: 1.5, cost: 150, dmg: { kind: 1, hit: 715, crit: 1081, critP: 0.377, spread: 0.06 } };
  M.spells[FB] = { id: 10199, cd: 6, gcd: 1.5, cast: 0, cost: 340, dmg: { kind: 2, hit: 1134, crit: 1703, critP: 0.388, spread: 0.06 } };
  M.spells[FF] = { id: 1237313, cd: 0, gcd: 1.5, cast: 2.5, cost: 314, travel: 0.83, dmg: { kind: 3, hit: 1303, crit: 2589, critP: 0.325, spread: 0.06 } };
  var pyro = [], i;
  for (i = 0; i <= 3; i++) pyro[i] = { cost: 440, travel: 0.83, dmg: { kind: 4, hit: 1940, crit: 2925, critP: 0.299, spread: 0.06 }, dot: { dur: 12, every: 3, dmg: { kind: 5, hit: 236, crit: 354, critP: 0.347, spread: 0.04 } } };
  // Each stack of Heating Up takes a quarter off the six second cast; the global cooldown is the floor.
  M.spells[PY] = { id: 18809, cd: 0, gcd: 1.5, cast: 6, cost: 440, pick: function (s) { return pyro[0]; }, castFor: function (s) { return 6 * (1 - 0.25 * heat(s)); } };
  M.spells[EV] = { id: 12051, cd: 480, gcd: 1.5, cast: 8.14, cost: 0, mana: 4495 };

  M.crit = function (M, s, key) { return s.x.shat ? 0.25 : 0; };
  // Fire Vulnerability: 3% a stack. The measured averages have five stacks up nearly all the time, so they are the 1.15.
  // The last 1.03 is a calibration: with it the list's total matches the sim's at 1, 2 and 3 minutes.
  M.scale = function (M, s, key, p) { return (1 + 0.03 * (up(s, 'fv') ? s.x.fv : 0)) / 1.15 * (p.crit && !p.tick ? 1.4 : 1) * 1.008; };
  M.pressed = function (M, s, key) {
    if (key === EV) { s.x.shat = 0; return; }
    if (up(s, 'fof') && s.x.fof > 0) { s.x.fof = s.x.fof - 1; s.x.shat = 1; if (s.x.fof === 0) s.aura.fof = 0; } else s.x.shat = 0;
    if (key === PY) { s.x.heat = 0; s.aura.heat = 0; }
  };
  M.hit = function (M, s, p) {
    var add = 0;
    if (p.key === SC) { s.x.fv = up(s, 'fv') ? Math.min(5, s.x.fv + 1) : 1; s.aura.fv = s.t + 30; if (!s.auraFrom.fv || s.x.fv === 1) s.auraFrom.fv = s.t; }
    if (p.key === SC || p.key === FB || p.key === FF) { if (p.crit) add = 1; if (p.key === FB) add = add + 1; }
    if (add > 0) { s.x.heat = Math.min(3, heat(s) + add); s.aura.heat = s.t + 20; s.auraFrom.heat = s.t; }
    if (p.crit) { s.aura.ignite = s.t + 4; s.auraFrom.ignite = s.t; }
    if (p.key === FF && LIGHT.roll(s, 92) < 0.1475) { s.x.fof = 2; s.aura.fof = s.t + 15; s.auraFrom.fof = s.t; }
  };
  M.autos = function (M, s) {
    var need = M.mana - s.mana;
    if (!s.used.item && need >= 500 && s.t >= 9) { s.used.item = 1; s.mana = s.mana + 496; }
    else if (!s.used.gem1 && need >= 1100) { s.used.gem1 = 1; s.mana = s.mana + 1100; }
    else if (s.t - (s.used.pot || -999) >= 120 && need >= 1800) { s.used.pot = s.t; s.mana = s.mana + 1783; }
    else if (s.used.gem1 && !s.used.gem2 && need >= 900) { s.used.gem2 = 1; s.mana = s.mana + 849; }
  };
  M.list = function (M, s, when) {
    var at = LIGHT.ready(M, s, FF), k;
    if (at < s.t) at = s.t;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (s.mana < 440 && (s.cd[EV] || 0) <= s.t) return EV;
    if (!up(s, 'fv') || s.x.fv < 5 || s.aura.fv - s.t < 5) k = SC;
    else if (heat(s) >= 3) k = PY;
    else if ((s.cd[FB] || 0) <= s.t + 1e-9 && !(up(s, 'fof') && s.x.fof >= 2)) k = FB;
    else k = FF;
    if (LIGHT.cost(M, s, k) > s.mana) k = s.mana >= 150 ? SC : null;
    return k;
  };
  LIGHT_SPECS.frostfire = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
