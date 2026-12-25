// Balance druid as a light model. Numbers measured from the WoWSims Forever sim (461de2d) on this trainer's preset.
// Modelled: Eclipse (each Wrath gives two charges, up to four, and each Starfire spends one), Nature's Grace (a crit that is
// not a tick shortens casts and the global cooldown for 3 seconds, starting with the cast after the one under way),
// Moonfire and Insect Swarm with their ticks, Wrath's flight time, the two Wraths before the pull, Innervate, a potion and runes.
// Folded into the averages: Clearcasting (as cheaper casts), trinkets, racial, the small item procs (24 a second).
// Simplified: Innervate hands its mana over at once where the game spreads it over 20 seconds.
var LIGHT_SPECS = typeof LIGHT_SPECS === 'undefined' ? {} : LIGHT_SPECS;
(function () {
  var W = '{SpellID: 9912}', SF = '{SpellID: 9876}', MF = '{SpellID: 9835}', IS = '{SpellID: 24977}', INN = '{SpellID: 29166}';
  function up(s, n) { return (s.aura[n] || 0) > s.t; }
  function charges(s) { return up(s, 'ec') ? s.x.ec : 0; }
  function grace(s) { return up(s, 'ng') && s.x.ngAt < s.t - 1e-6; }      // a cast that starts as the crit lands is too early for it
  function gcd(s) { return grace(s) ? 1.17 : 1.43; }
  var M = {
    id: 'balance', fair: true, dur: 180, mana: 6501, manaRate: 47.5, travel: 0, pet: { dps: 24.3 }, haste: {}, burst: { from: 0, to: 30, mult: 1.04 },
    start: { mana: 6249, gcd: 0.48, aura: {}, x: { ec: 0, ecAt: -9, ngAt: -9 }, land: [{ at: -0.95, key: W }, { at: 0.48, key: W }] },
    spells: {},
    shown: { mf: { id: 9835, l: 'Moonfire', target: true, mine: true }, is: { id: 24977, l: 'Insect Swarm', target: true, mine: true }, ec: { id: 408255, l: 'Eclipse', stacks: 'ec' }, ng: { id: 16886, l: 'Nature\'s Grace' } }
  };
  M.spells[W] = { id: 9912, cd: 0, gcd: 1.43, gcdFor: gcd, cast: 1.43, castFor: function (s) { return grace(s) ? 1.3 : 1.43; }, cost: 45, travel: 1,
    dmg: { kind: 1, hit: 733, crit: 1465, critP: 0.444, spread: 0.06 } };
  M.spells[SF] = { id: 9876, cd: 0, gcd: 1.43, gcdFor: gcd, cast: 2.38, castFor: function (s) { return grace(s) ? 2.17 : 2.38; }, cost: 197,
    dmg: { kind: 2, hit: 1671, crit: 3343, critP: 0.245, spread: 0.06 } };
  M.spells[MF] = { id: 9835, cd: 0, gcd: 1.43, gcdFor: gcd, cast: 0, cost: 271, aura: { name: 'mf', dur: 15 },
    dmg: { kind: 3, hit: 376, crit: 752, critP: 0.348, spread: 0.05 }, dot: { dur: 15, every: 3, dmg: { kind: 4, hit: 255, crit: 509, critP: 0.352, spread: 0.03 } } };
  M.spells[IS] = { id: 24977, cd: 0, gcd: 1.43, gcdFor: gcd, cast: 0, cost: 107, aura: { name: 'is', dur: 16 },
    dot: { dur: 16, every: 2, dmg: { kind: 5, hit: 232, crit: 463, critP: 0.25, spread: 0.03 } } };
  M.spells[INN] = { id: 29166, cd: 360, gcd: 1.43, gcdFor: gcd, cast: 0, cost: 62, mana: 2600 };

  M.landed = function (M, s, key) {
    if (key === W) { if (!up(s, 'ec')) { s.x.ec = 0; s.x.ecAt = s.t; s.auraFrom.ec = s.t; } s.x.ec = Math.min(4, s.x.ec + 2); s.aura.ec = s.t + 15; }
    if (key === SF && up(s, 'ec')) { s.x.ec = s.x.ec - 1; if (s.x.ec <= 0) s.aura.ec = 0; }
  };
  M.hit = function (M, s, p) {
    if (p.crit && !p.tick && (p.key === W || p.key === SF || p.key === MF)) { if (!up(s, 'ng')) { s.x.ngAt = s.t; s.auraFrom.ng = s.t; } s.aura.ng = s.t + 3; }
  };
  M.autos = function (M, s) {
    if (s.mana < 0.8 * M.mana && !s.used.pot) { s.used.pot = 1; s.mana = s.mana + 1800; }
    else if (s.mana < 0.7 * M.mana && s.t - (s.used.rune || -999) >= 120) { s.used.rune = s.t; s.mana = s.mana + 1200; }
  };
  M.list = function (M, s, when) {
    var at = LIGHT.ready(M, s, W), k, left = s.dur - s.t;
    if (at < s.t) at = s.t;
    if (when) return at;
    if (at > s.t + 1e-9) return null;
    if (s.mana < 0.4 * M.mana && (s.cd[INN] || 0) <= s.t) k = INN;
    else if (left <= 2.5) k = MF;
    else if (left > 8 && !up(s, 'mf')) k = MF;
    else if (left > 8 && !up(s, 'is')) k = IS;
    else if (charges(s) > 0 && s.x.ecAt < s.t - 0.05) k = SF;      // charges that arrived this instant are not seen yet, so the second Wrath follows the first
    else k = W;
    if (LIGHT.cost(M, s, k) > s.mana) k = s.mana >= 45 ? W : null;
    return k;
  };
  LIGHT_SPECS.balance = M;
})();
if (typeof module !== 'undefined') module.exports = LIGHT_SPECS;
