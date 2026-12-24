// Shadow priest as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: Shadow Word: Pain and Devouring Plague with their ticks, Mind Blast's cooldown starting when the cast lands,
// Shadow Word: Death, Mind Flay as a channel of three ticks, Inner Focus making the next Mind Flay free, mana with a rune.
// Folded into the averages: Shadow Weaving, Inner Focus's crit chance, Mind Flay's third tick hitting harder than the first two,
// trinkets, racial, the small item procs (9 a second). Left out: the health Shadow Word: Death costs, and the list's
// mana button under 2,000 mana, which a fight of 5 minutes does not reach in this model.
// The list starts its next cast 0.17 seconds after a Mind Flay ends, as the sim's does.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var MB = '{SpellID: 10947}', SWP = '{SpellID: 10894}', DP = '{SpellID: 19280}', SWD = '{SpellID: 1309636}', FLAY = '{SpellID: 18807}', IF = '{SpellID: 14751}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  var M = {
    id: 'shadow', fair: true, dur: 180, mana: 6717, manaRate: 48.2, travel: 0, pet: { dps: 8.9 }, haste: {},
    start: { aura: {}, x: { flayEnd: -9 }, cd: {}, land: [{ at: 0, key: MB }] },
    spells: {},
    shown: { swp: { id: 10894, l: 'Shadow Word: Pain', target: true, mine: true }, dp: { id: 19280, l: 'Devouring Plague', target: true, mine: true }, inner: { id: 14751, l: 'Inner Focus' } }
  };
  M.start.cd[MB] = 6;
  M.spells[MB] = { id: 10947, cd: 6, cdAfter: true, gcd: 1.5, cast: 1.5, cost: 175, dmg: { kind: 1, hit: 1321, crit: 2641, critP: 0.207, spread: 0.06 } };
  M.spells[SWP] = { id: 10894, cd: 0, gcd: 1.5, cast: 0, cost: 235, aura: { name: 'swp', dur: 24 }, dot: { dur: 24, every: 3, dmg: { kind: 2, hit: 469, crit: 938, critP: 0.213, spread: 0.03 } } };
  M.spells[DP] = { id: 19280, cd: 24, gcd: 1.5, cast: 0, cost: 246, aura: { name: 'dp', dur: 24 }, dot: { dur: 24, every: 3, dmg: { kind: 3, hit: 311, crit: 622, critP: 0.21, spread: 0.03 } } };
  M.spells[SWD] = { id: 1309636, cd: 18, gcd: 1.5, cast: 0, cost: 170, dmg: { kind: 4, hit: 1358, crit: 2716, critP: 0.215, spread: 0.06 } };
  var flay = { cost: 102, waves: 3, wave: { kind: 5, hit: 636, crit: 1272, critP: 0.219, spread: 0.3 } };
  var freeFlay = { cost: 0, waves: 3, wave: flay.wave };
  M.spells[FLAY] = { id: 18807, cd: 0, gcd: 1.5, cast: 3, channel: true, cost: 102, pick: function (s) { return up(s, 'inner') ? freeFlay : flay; } };
  M.spells[IF] = { id: 14751, cd: 180, gcd: 0, cast: 0, cost: 0, aura: { name: 'inner', dur: 15 } };

  M.pressed = function (M, s, key) {
    if (key === FLAY) { s.x.flayEnd = s.t + 3; s.aura.inner = 0; }
  };
  M.autos = function (M, s) {
    if (s.mana < 0.7 * M.mana && s.t - (s.used.rune || -999) >= 120) { s.used.rune = s.t; s.mana = s.mana + 1200; }
  };
  M.list = function (M, s, when) {
    var at = LIGHT.ready(M, s, FLAY), k;
    if (at < s.t) at = s.t;
    if (at >= s.x.flayEnd - 1e-9 && at < s.x.flayEnd + 0.17) at = s.x.flayEnd + 0.17;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (!up(s, 'swp')) k = SWP;
    else if (!up(s, 'dp') && (s.cd[DP] || 0) <= s.t + 1e-9) k = DP;
    else if ((s.cd[MB] || 0) <= s.t + 1e-9) k = MB;
    else if ((s.cd[SWD] || 0) <= s.t + 1e-9) k = SWD;
    else if ((s.cd[IF] || 0) <= s.t && s.t >= 4.5) return IF;
    else k = FLAY;
    if (LIGHT.cost(M, s, k) > s.mana) k = null;
    return k;
  };
  LIGHT_SPECS.shadow = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
