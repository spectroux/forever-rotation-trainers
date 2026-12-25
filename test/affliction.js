// Checks for the Affliction trainer's model. Run by npm test, or alone: node test/affliction.js trainers/affliction.html
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(process.argv[2], 'utf8'), src = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1], mod = { exports: {} };
new Function('module', src)(mod);
const E = mod.exports, S = E.SPELLS;
assert.ok(!/\b(document|window)\.|localStorage/.test(src), 'the engine has no page code in it');
for (const c of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new Function('module', 'window', 'document', c[1]);
assert.ok(/href="https:\/\/github\.com\/wowsims\/forever"/.test(html), 'the page links to WoWSims');
const go = (s, d) => E.advance(s, s.t + d), near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
// A fight under way, free to cast, with the Curse and the three effects on the target unless told otherwise (seconds left; 0 is off).
// No misses, crits or procs unless luck is given: under 0.04 a tick brings Shadow Trance, under 0.1 a cast misses, under 0.203 it crits.
function fight(o = {}, luck = 0.95) {
  const s = E.create({ group: o.group || 'full', dur: o.dur || 400, seed: 3, ampKey: o.ampKey });
  E.advance(s, 1); s.r = () => luck;
  const put = (id, left) => { if (!left) return; const sp = S[id], start = s.t - (sp.dot - left); s.dots[id] = { start, end: start + sp.dot, next: start + sp.tick * (Math.floor((s.t - start) / sp.tick + 1e-9) + 1), amp: false }; };
  put('corr', o.corr == null ? 12 : o.corr); put('agony', o.agony == null ? 16 : o.agony); put('siphon', o.siphon == null ? 21 : o.siphon);
  s.coeEnd = o.coe === 0 ? -99 : s.t + 200;
  if (o.trance) { s.tranceEnd = s.t + 9; s.tranceAt = s.t - 2; }
  s.cd.amp = s.t + (o.amp == null ? 100 : o.amp);
  if (o.mana != null) s.mana = o.mana * s.P.maxMana;
  if (o.left != null) s.dur = s.t - s.t0 + o.left;
  return s;
}
const lastLog = s => s.log[s.log.length - 1], want = o => E.advise(fight(o)).id;
const ok = (o, id) => { const s = fight(o); const r = E.press(s, id); assert.ok(r.ok, id + ': ' + r.why); return lastLog(s).ok; };
let s;

// the list, in order
assert.deepStrictEqual(E.rules().map(r => r[0]), ['coe', 'corr', 'agony', 'siphon', 'sb', 'tap', 'wrack']);
assert.strictEqual(want({}), 'wrack', 'nothing to put back: Wrack');
assert.strictEqual(want({ coe: 0, corr: 0, agony: 0, siphon: 0, trance: 1 }), 'coe'); assert.strictEqual(want({ corr: 0, agony: 0, siphon: 0, trance: 1 }), 'corr');
assert.strictEqual(want({ agony: 0, siphon: 0, trance: 1 }), 'agony'); assert.strictEqual(want({ siphon: 0, trance: 1 }), 'siphon'); assert.strictEqual(want({ trance: 1, mana: 0.058 }), 'sb', 'the bolt before the tap');
assert.strictEqual(want({ mana: 0.05 }), 'tap'); assert.strictEqual(want({ mana: 0.07 }), 'wrack'); assert.strictEqual(want({ mana: 0.02, corr: 0 }), 'tap', 'no mana for Corruption: tap');
// Corruption under 1.5 seconds and Siphon Life under 3 go back on; Bane of Agony only once it has gone
assert.strictEqual(want({ corr: 1.2 }), 'corr'); assert.strictEqual(want({ corr: 2.5 }), 'wrack'); assert.strictEqual(want({ siphon: 2.5 }), 'siphon'); assert.strictEqual(want({ agony: 1 }), 'wrack');
// near the end the list leaves them, and Death Coil stands in for a Shadow Bolt that would not land
assert.strictEqual(want({ corr: 0, left: 5 }), 'wrack'); assert.strictEqual(want({ siphon: 0, left: 9 }), 'wrack'); assert.strictEqual(want({ left: 3 }), 'coil');
console.log('the list ok');

// what the sim cannot tell apart is never a slip, and what it can is
assert.ok(ok({ corr: 2.5 }, 'corr'), 'Corruption with under 3 seconds left'); assert.ok(!ok({ corr: 5 }, 'corr'), 'and not with 5');
assert.ok(ok({ corr: 1.2 }, 'wrack'), 'Wrack while Corruption still has a second: it is cut for it later'); assert.ok(!ok({ corr: 0 }, 'wrack'), 'Wrack with Corruption off is a slip');
assert.ok(ok({ siphon: 2.5 }, 'wrack')); assert.ok(!ok({ siphon: 0 }, 'wrack')); assert.ok(!ok({ siphon: 8 }, 'siphon'));
assert.ok(ok({ corr: 0, agony: 0 }, 'agony'), 'Bane of Agony ahead of Corruption'); assert.ok(!ok({ agony: 6 }, 'agony'), 'Bane of Agony with 6 seconds left is a slip');
assert.ok(ok({ mana: 0.12 }, 'tap'), 'Life Tap anywhere under 15%'); assert.ok(!ok({ mana: 0.3, left: 12 }, 'tap'), 'at 30% with the end near it is a slip'); assert.ok(ok({ mana: 0.3 }, 'tap'), 'at 30% in a long fight the mana will be spent'); assert.ok(!ok({ mana: 0.3, corr: 0 }, 'tap'), 'and never ahead of a dropped Corruption'); assert.ok(!ok({ mana: 0.12, corr: 0 }, 'tap'), 'not ahead of a dropped Corruption');
assert.ok(ok({ mana: 0.05 }, 'wrack'), 'one more Wrack before the tap'); assert.ok(!ok({ trance: 1 }, 'wrack'), 'Wrack with Shadow Trance up is a slip');
assert.ok(!ok({}, 'sb'), 'a hard-cast Shadow Bolt in the fight is a slip'); assert.ok(!ok({}, 'coil')); assert.ok(ok({ left: 3 }, 'wrack')); assert.ok(!ok({}, 'coe'));
s = fight({ trance: 1 }); s.tranceAt = s.t - 0.1; E.press(s, 'wrack'); assert.ok(lastLog(s).ok, 'a Trance a tenth of a second old has not been seen yet');
console.log('ties and slips ok');

// Wrack: 200 mana up front, six ticks a second apart, 12% more for each effect on the target
s = fight(); let m = s.mana; E.press(s, 'wrack'); assert.ok(near(m - s.mana, 200, 0.5)); assert.ok(E.channel(s)); go(s, 3.01); assert.strictEqual(E.ticksDone(s), 3); go(s, 3); assert.ok(!E.channel(s));
assert.ok(near(s.dmg.wrack, 6 * 318.4 * 1.36, 2), 'six ticks with three effects up'); assert.deepStrictEqual(s.st.wracks, [6]);
s = fight({ corr: 0, siphon: 0 }); E.press(s, 'wrack'); go(s, 1.01); assert.ok(near(s.dmg.wrack, 318.4 * 1.12, 1), 'one effect up: 12%');
// while it channels the three effects also tick half way between their own ticks; their timers are left alone
const ticked = (id, wrack) => { const x = fight(); if (wrack) E.press(x, 'wrack'); go(x, 6.001); return [Math.round(x.dmg[id] / (id === 'agony' ? 1 : x.P[id])), Math.round(E.rem(x, id) * 10) / 10]; };
assert.deepStrictEqual([ticked('corr', false), ticked('corr', true)], [[2, 6], [4, 6]]); assert.deepStrictEqual([ticked('siphon', false), ticked('siphon', true)], [[2, 15], [4, 15]]);
s = fight(); go(s, 6.001); const plain = s.dmg.agony; s = fight(); E.press(s, 'wrack'); go(s, 6.001); assert.ok(near(s.dmg.agony / plain, 2, 0.02), 'Bane of Agony twice as fast'); assert.ok(s.st.half > 0);
// pressed again while it channels it does nothing; in the last of the channel the press is queued for its end
s = fight(); E.press(s, 'wrack'); go(s, 3.2); let r = E.press(s, 'wrack'); assert.ok(!r.ok && r.quiet && E.ticksDone(s) === 3 && s.log.length === 1);
go(s, 2.5); r = E.press(s, 'wrack'); assert.ok(r.queued); go(s, 0.5); assert.ok(E.channel(s) && s.st.clips === 0 && s.log.length === 2 && lastLog(s).ok); assert.deepStrictEqual(s.st.wracks, [6]);
console.log('wrack ok');

// cutting it: right for a dropped Corruption or Bane of Agony after a tick or two, a slip for anything else
const cut = (o, at, id) => { const x = fight(o); E.press(x, 'wrack'); go(x, at); const w = E.advise(x); E.press(x, id); return [lastLog(x).ok, x.st.clips, !!w.cut, lastLog(x).cut]; };
assert.deepStrictEqual(cut({ corr: 1.8 }, 2.1, 'corr'), [true, 0, true, 2], 'Corruption dropped at 1.8 seconds: cut after the second tick');
assert.deepStrictEqual(cut({ corr: 0.9 }, 1.6, 'corr'), [true, 0, false, 1], 'after one tick the list would wait, and it is no slip');
assert.deepStrictEqual(cut({ agony: 2.5 }, 3.1, 'agony'), [true, 0, true, 3]);
assert.deepStrictEqual(cut({ corr: 9 }, 2.1, 'corr'), [false, 1, false, 2], 'Corruption still up: a slip'); assert.deepStrictEqual(cut({ trance: 1 }, 2.1, 'sb'), [false, 1, false, 2], 'Shadow Trance waits for the channel');
assert.deepStrictEqual(cut({ siphon: 1.5 }, 2.1, 'siphon'), [false, 1, false, 2], 'and so does Siphon Life'); assert.deepStrictEqual(cut({ mana: 0.1 }, 2.1, 'tap'), [false, 1, false, 2]);
s = fight({ corr: 9 }); E.press(s, 'wrack'); go(s, 2.1); E.press(s, 'corr'); assert.strictEqual(lastLog(s).rule, 'cut'); assert.strictEqual(lastLog(s).want, 'wrack'); assert.deepStrictEqual(s.st.wracks, [2]);
console.log('cuts ok');

// Shadow Trance from a tick of Corruption or Wrack: the next Shadow Bolt is instant, flies a second, and a crit brings 20% for 12 seconds
s = fight({}, 0.01); go(s, 3.01); assert.ok(E.trance(s) && s.st.tranceProcs === 1); assert.ok(s.events.some(e => e.kind === 'trance'));
s.r = () => 0.15; assert.strictEqual(E.castTime(s, 'sb'), 0); m = s.mana; E.press(s, 'sb'); assert.ok(lastLog(s).ok && !E.trance(s) && near(m - s.mana, 370, 0.5) && !s.dmg.sb); go(s, 1.01); assert.ok(s.dmg.sb > 1900 && E.isb(s));
const d0 = s.dmg.wrack || 0; s.r = () => 0.95; go(s, 0.6); E.press(s, 'wrack'); go(s, 1.01); assert.ok(near((s.dmg.wrack - d0) / (318.4 * 1.36), 1.2, 0.01), 'Improved Shadow Bolt on the Wrack tick');
s = fight({ trance: 1 }); go(s, 9.5); assert.strictEqual(s.st.tranceLost, 1, 'a Trance left for 10 seconds is lost');
assert.ok(near(E.castTime(fight(), 'sb'), 2.94, 0.01));
console.log('shadow trance ok');

// Amplify Curse: off the global cooldown, the next Bane of Agony half as strong again; the key's macro presses both
s = fight({ agony: 0, amp: 0 }); const g = s.gcdEnd; E.press(s, 'amp'); assert.ok(lastLog(s).ok && E.amped(s) && s.gcdEnd === g && !E.ready(s, 'amp')); E.press(s, 'agony'); assert.ok(lastLog(s).ok && s.dots.agony.amp && !E.amped(s));
go(s, 2.001); const a1 = s.dmg.agony; s = fight({ agony: 0 }); E.press(s, 'agony'); go(s, 2.001); assert.ok(near(a1 / s.dmg.agony, 1.5, 0.001)); assert.ok(near(s.dmg.agony, 0.5 * 70 + 172, 0.5), 'the first third');
go(s, 8); assert.ok(near(s.dmg.agony, 4 * 207 + 242, 1), 'the second third from 8 seconds'); go(s, 14.01); assert.ok(near(s.dmg.agony, 4 * 207 + 4 * 242 + 4 * 277, 2) && !E.up(s, 'agony'), '24 seconds, twelve ticks');
s = fight({ agony: 0, amp: 0 }); E.press(s, 'agony'); assert.ok(!lastLog(s).ok && lastLog(s).rule === 'amp' && lastLog(s).want === 'amp', 'Bane of Agony with Amplify Curse ready and not pressed');
s = fight({ agony: 0, amp: 0, ampKey: true }); E.press(s, 'agony'); assert.ok(lastLog(s).ok && s.dots.agony.amp && !E.ready(s, 'amp') && s.st.agoniesAmp === 1, 'the macro');
s = fight({ amp: 0 }); E.press(s, 'wrack'); go(s, 2.1); E.press(s, 'amp'); assert.ok(!lastLog(s).ok && s.st.clips === 1, 'Amplify Curse stops a channel');
s = fight({ amp: 0, agony: 1.5 }); E.press(s, 'wrack'); go(s, 2.1); E.press(s, 'amp'); assert.ok(lastLog(s).ok && s.st.clips === 0, 'which is right when Bane of Agony has dropped'); E.press(s, 'agony'); assert.ok(lastLog(s).ok && s.dots.agony.amp);
console.log('amplify curse ok');

// Life Tap, the rune and the potion; a miss; mana
s = fight({ mana: 0.1 }); m = s.mana; let hp = s.hp; E.press(s, 'tap'); assert.ok(near(s.mana - m, 814, 0.5) && near(hp - s.hp, 678, 0.5) && s.gcdEnd > s.t + 1.4 && s.st.taps === 1);
s = fight({ mana: 0.3 }); m = s.mana; r = E.press(s, 'rune'); assert.ok(r.ok && r.off && s.mana - m >= 900 && s.mana - m <= 1500 && s.gcdEnd <= s.t && !E.ready(s, 'rune')); m = s.mana; E.press(s, 'pot'); assert.ok(s.mana - m >= 1350 && s.mana - m <= 2250);
s = fight({ corr: 0 }, 0.05); m = s.mana; E.press(s, 'corr'); assert.ok(!E.up(s, 'corr') && near(m - s.mana, 290, 0.5) && s.st.misses === 1 && s.gcdEnd > s.t + 1.4 && lastLog(s).ok, 'a miss costs the mana and the global cooldown');
assert.strictEqual(E.advise(s).id, 'corr', 'and it is cast again');
s = fight({ mana: 0.02 }); r = E.press(s, 'wrack'); assert.ok(!r.ok && s.st.noMana === 1 && s.events.some(e => e.kind === 'nomana'));
s = fight({ mana: 0.5 }); s.P.regen = 0; m = s.mana; E.press(s, 'sb'); assert.strictEqual(s.mana, m, 'a hard cast pays as it lands'); go(s, 3); assert.ok(near(m - s.mana, 370, 0.5));
assert.ok(E.GROUP.full.regen > E.GROUP.little.regen);
console.log('mana and misses ok');

// before the pull: a hard-cast Shadow Bolt to land as the fight starts, and nothing else
s = E.create({ dur: 60, seed: 1 }); assert.strictEqual(E.advise(s).id, 'wait'); go(s, E.PREPULL - E.precastAt(s)); assert.strictEqual(E.advise(s).id, 'sb'); E.press(s, 'sb'); assert.ok(lastLog(s).ok && !s.pulled);
go(s, 2.7); assert.ok(E.press(s, 'coe').queued); go(s, 1.5); assert.ok(s.pulled && lastLog(s).ok && lastLog(s).id === 'coe');
s = E.create({ dur: 60, seed: 1 }); go(s, 1); E.press(s, 'corr'); assert.ok(!lastLog(s).ok && s.pulled, 'Corruption 5 seconds early pulls, and is a slip');
// the word on the tracker: the upkeep and the proc, never the filler
assert.deepStrictEqual([{}, { corr: 0 }, { agony: 0 }, { siphon: 2 }, { trance: 1 }, { coe: 0 }, { mana: 0.03 }].map(o => E.barWord(fight(o))), [null, 'corr', 'agony', 'siphon', 'sb', 'coe', null]);
console.log('the pull and the tracker ok');

// the list's own play against the sim (client 1.0.92, 18 Dec 2026, a human with a mana potion; 6,000 fights a figure):
// damage a second, then casts of Wrack, Corruption, Bane of Agony, Siphon Life, Shadow Bolt and Life Tap
const SIM = { 'full 120': [963.8, 16.74, 7.73, 5.52, 4.45, 5.56, 0.07], 'full 180': [955.9, 25.24, 11.14, 7.73, 6.64, 7.99, 1.34], 'full 300': [939.6, 41.19, 18.69, 13.26, 10.94, 12.43, 6.76], 'full 480': [927.7, 65.03, 29.63, 21.02, 17.41, 18.99, 15.01],
              'little 120': [959.5, 16.69, 7.7, 5.53, 4.43, 5.5, 0.52], 'little 180': [945.9, 24.89, 11.12, 7.75, 6.63, 7.88, 2.76], 'little 300': [926.9, 40.46, 18.64, 13.27, 10.92, 12.19, 9.75], 'little 480': [912.1, 63.64, 29.54, 21.02, 17.36, 18.57, 20.92] };
const IDS = ['wrack', 'corr', 'agony', 'siphon', 'sb', 'tap'], line = [];
for (const [name, [dps, ...casts]] of Object.entries(SIM)) {
  const [group, d] = name.split(' '), dur = +d, n = 80, c = {}; let t = 0, share = 0;
  for (let i = 0; i < n; i++) {
    const b = E.bot({ group, dur, seed: 11 + i * 7919 });
    t += b.total / dur / n; share += b.dmg.wrack / b.total / n; for (const k of IDS) c[k] = (c[k] || 0) + (b.casts[k] || 0) / n;
    const bad = b.log.filter(e => !e.ok); assert.strictEqual(bad.length, 0, name + ': ' + JSON.stringify(bad[0])); assert.strictEqual(b.st.clips, 0);
  }
  assert.ok(Math.abs(t / dps - 1) < 0.03, `${name}: ${t.toFixed(0)} against the sim's ${dps}`);
  IDS.forEach((k, i) => assert.ok(Math.abs(c[k] - casts[i]) < Math.max(1, 0.06 * casts[i]), `${name} ${k}: ${c[k].toFixed(1)} against ${casts[i]}`));
  assert.ok(share > 0.33 && share < 0.39, 'Wrack is about 36% of the damage');
  if (group === 'full') line.push(`${dur}s ${Math.round(t / 10) * 10}`);
}
console.log('the list scores ' + line.join(', ') + ' (the sim: 964, 956, 940, 928)');

// the habits cost what the sim says they do, near enough: the list's own play with a part left out
function play(without, dur = 180) {
  let t = 0; const n = 150;
  for (let i = 0; i < n; i++) t += E.bot({ group: 'full', dur, seed: 5 + i * 7919, without }).total / dur / n;
  return t;
}
const base = play(null), cost = w => 100 * (play(w) / base - 1);
const noAgony = cost({ agony: true }), noCorr = cost({ corr: true }), noSiphon = cost({ siphon: true }), noAmp = cost({ amp: true }), noCut = cost({ cut: true }), noTrance = cost({ sb: true }), bolt = cost({ bolt: true });
console.log(`No Bane of Agony ${noAgony.toFixed(1)}% (sim -26), no Corruption ${noCorr.toFixed(1)}% (sim -21), no Siphon Life ${noSiphon.toFixed(1)}% (sim -6.4), no Amplify Curse ${noAmp.toFixed(1)}% (sim -1.9), no cuts ${noCut.toFixed(1)}% (sim -1.5), no Shadow Trance ${noTrance.toFixed(1)}% (sim -1.0), Shadow Bolt for Wrack ${bolt.toFixed(1)}% (sim -29)`);
assert.ok(noAgony < -20 && noAgony > -32); assert.ok(noCorr < -15 && noCorr > -27); assert.ok(noSiphon < -3.5 && noSiphon > -9.5); assert.ok(noAmp < -0.8 && noAmp > -3.5); assert.ok(noCut < -0.3 && noCut > -3); assert.ok(noTrance < 0.3 && noTrance > -2.5); assert.ok(bolt < -20 && bolt > -38);
// Curse of the Elements counts in the score: leaving it off costs about what the sim says (-8.2% over 3 minutes), and on a
// fight of a quarter of a minute the cast is not paid back
const noCurse = cost({ coe: true }), short = 100 * (play({ coe: true }, 15) / play(null, 15) - 1);
console.log(`No Curse of the Elements ${noCurse.toFixed(1)}% (sim -8.2); on a 15 second fight ${short.toFixed(1)}%`);
assert.ok(noCurse < -7 && noCurse > -9.5); assert.ok(short > 0);
// Misses can be switched off for a fight: none land as a miss, the same seed otherwise plays on, and the list scored against plays without them too
{
  let on = 0, off = 0;
  for (let i = 0; i < 40; i++) { on += E.bot({ group: 'full', dur: 180, seed: 500 + i }).st.misses; off += E.bot({ group: 'full', dur: 180, seed: 500 + i, miss: false }).st.misses; }
  assert.ok(on / 40 > 4 && on / 40 < 8, 'about six misses a fight of three minutes'); assert.strictEqual(off, 0);
  const withM = E.par({ group: 'full', dur: 180 }, 30).mean, without = E.par({ group: 'full', dur: 180, miss: false }, 30).mean;
  assert.ok(without > withM * 1.03 && without < withM * 1.08, 'the list without misses scores about a twentieth more');
  console.log(`misses off: none in 40 fights (on: ${(on / 40).toFixed(1)} a fight); the list scores ${Math.round(without)} against ${Math.round(withM)}`);
}
// A Life Tap over 15% mana is no slip where the fight will spend its mana and all of it fits: mid-fight with a third of the bar it is
// fine; with the end near, or with the bar too full to take it, it is a cast thrown away
{
  const tapAt = (mana, left, noItems) => { const s = fight({ mana, left }); if (noItems) { s.cd.rune = s.t + 999; s.cd.pot = s.t + 999; } E.press(s, 'tap'); return [s.log[s.log.length - 1].ok, s.st.tapsHigh]; };
  assert.deepStrictEqual(tapAt(0.30, 150), [true, 0], 'a third of the bar with two and a half minutes to go: the fight will need it');
  assert.deepStrictEqual(tapAt(0.30, 12), [false, 1], 'the same with twelve seconds left: not needed');
  assert.deepStrictEqual(tapAt(0.95, 150), [false, 1], 'a full bar: it does not fit');
  assert.deepStrictEqual(tapAt(0.60, 60), [false, 1], 'more than the last minute needs');
  assert.deepStrictEqual(tapAt(0.60, 150, true), [true, 0], 'with no rune or potion to come, 60% will not last two and a half minutes');
  assert.deepStrictEqual(tapAt(0.10, 60), [true, 0], 'under 15% it is fine as before');
  console.log('Life Tap: fine wherever the fight will spend the mana and it fits');
}
console.log('all affliction trainer checks passed');
