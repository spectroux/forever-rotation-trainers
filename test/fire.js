// Checks for the Fire trainer's model. Run by npm test, or alone: node test/fire.js trainers/fire.html
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(process.argv[2], 'utf8'), src = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1], mod = { exports: {} };
new Function('module', src)(mod);
const E = mod.exports;
assert.ok(!/\b(document|window)\.|localStorage/.test(src), 'the engine has no page code in it');
for (const c of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new Function('module', 'window', 'document', c[1]);
const go = (s, d) => E.advance(s, s.t + d), near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
// a fight under way, free to cast, with whatever state is asked for; no crits or procs unless luck is given
function fight(o = {}, luck = 0.95, race = 'none') {
  const s = E.create({ mode: 'raid', dur: 400, race, seed: 3, guard: o.guard });
  E.advance(s, 1); s.r = () => luck; s.P.miss = 0;
  s.fvN = o.fv == null ? 5 : o.fv; s.fvEnd = s.t + (o.fvLeft == null ? 28 : o.fvLeft);
  if (o.ab !== 0) { s.chN = o.ab || 1; s.chEnd = s.t + (o.abLeft || 15); }
  if (o.heat) { s.heatN = o.heat; s.heatEnd = s.t + 19; }
  if (o.bar) s.barEnd = s.t + 14;
  s.cd.fb = s.t + (o.fb == null ? 4.5 : o.fb); s.cd.comb = s.t + (o.comb == null ? 100 : o.comb);
  if (o.mana != null) s.mana = o.mana * s.P.maxMana;
  return s;
}
const lastLog = s => s.log[s.log.length - 1], want = o => E.advise(fight(o)).id, rule = o => E.advise(fight(o)).rule;
const toEnd = (s, left) => go(s, s.cast.end - s.t - left);
const ok = (o, id) => { const s = fight(o); const r = E.press(s, id); assert.ok(r.ok, id + ': ' + r.why); return lastLog(s).ok; };

// the list, in order
assert.deepStrictEqual(E.rules('skyborne').map(r => r[0]), ['evo', 'pyro', 'fb', 'fv', 'comb', 'ab', 'am', 'fball', 'scorch']);
assert.strictEqual(want({}), 'fball', 'Fire Blast 4.5 seconds off: a Fireball fits');
assert.strictEqual(want({ fb: 3 }), 'fball', 'and just fits at 3'); assert.strictEqual(want({ fb: 2.5 }), 'scorch'); assert.strictEqual(rule({ fb: 2.5 }), 'scorch');
assert.strictEqual(want({ bar: 1 }), 'am'); assert.strictEqual(want({ bar: 1, ab: 0 }), 'ab', 'the Arcane Blast before the missiles');
assert.strictEqual(want({ abLeft: 1 }), 'ab', 'a stack that would run out during the cast counts as gone');
assert.strictEqual(rule({ fv: 4, ab: 0, bar: 1 }), 'fv'); assert.strictEqual(rule({ fvLeft: 4 }), 'fv');
assert.strictEqual(want({ fb: -1, fv: 2 }), 'fb'); assert.strictEqual(want({ fb: -1, heat: 3 }), 'pyro'); assert.strictEqual(want({ heat: 2 }), 'fball');
assert.strictEqual(want({ mana: 0.05, heat: 3 }), 'evo'); assert.strictEqual(want({ mana: 0.09, heat: 3 }), 'pyro');

// the cast that brings the fifth stack is the last of the build
let s = fight({ fv: 4, fb: 5 });
E.press(s, 'scorch'); toEnd(s, 0.2); assert.notStrictEqual(E.advise(s).rule, 'fv'); go(s, 0.3); assert.strictEqual(E.fv(s), 5); assert.ok(near(s.fvEnd - s.t, 29.9));

// Heating Up: one from any Fire Blast, two from a crit, one from a crit of Scorch or Fireball (as it arrives), none from Pyroblast
const heatOf = (id, crit, before = 0) => { const x = fight({ heat: before, fb: id === 'fb' ? -1 : 5 }, crit ? 0.05 : 0.95); E.press(x, id); go(x, 3.95); return E.heat(x); };
assert.deepStrictEqual([heatOf('fb', false), heatOf('fb', true), heatOf('scorch', false), heatOf('scorch', true), heatOf('fball', true), heatOf('pyro', true, 3)], [1, 2, 0, 1, 1, 0]);
s = fight({}, 0.05); E.press(s, 'fball'); toEnd(s, -0.1); assert.strictEqual(E.heat(s), 0, 'a Fireball in the air has brought nothing yet'); go(s, 0.8); assert.strictEqual(E.heat(s), 1);
// Pyroblast: 6 seconds, a quarter off for each stack, and it uses them all
assert.deepStrictEqual([0, 1, 2, 3].map(h => E.castTime(fight({ heat: h }), 'pyro')), [6, 4.5, 3, 1.5]);
s = fight({ heat: 3, fb: 1 }); E.press(s, 'pyro'); toEnd(s, 0.2); E.press(s, 'fb'); go(s, 0.4); assert.strictEqual(E.heat(s), 1, 'a Fire Blast queued behind it starts the next three');
assert.ok(!ok({ heat: 2 }, 'pyro'), 'a Pyroblast on two stacks is a slip');

// Arcane Blast: the price goes by the stacks up as it lands, and one landing after the old stack has gone pays for none
const abCost = o => { const x = fight(o); x.P.regen = 0; const m = x.mana; E.press(x, 'ab'); go(x, 1.6); return Math.round(m - x.mana); };
assert.deepStrictEqual([abCost({ ab: 0 }), abCost({}), abCost({ abLeft: 1 })], [182, 364, 182]);
// Missile Barrage: free and twice as quick; held, a press during the missiles does nothing; not held, it cuts them
s = fight({ bar: 1 }); const before = s.mana; E.press(s, 'am'); assert.ok(near(s.cast.end - s.t, 2.5) && s.mana === before && !E.barrage(s));
s = fight({ bar: 1, guard: true }); E.press(s, 'am'); go(s, 1.6); assert.ok(!E.press(s, 'scorch').ok && s.cast.id === 'am');
s = fight({ bar: 1 }); E.press(s, 'am'); go(s, 1.6); E.press(s, 'scorch'); assert.strictEqual(s.cast.id, 'scorch'); assert.strictEqual(s.st.clips, 1);
s = fight({ fb: 0.3 }); assert.ok(E.press(s, 'fb').queued); E.press(s, 'scorch'); assert.ok(s.cast && !s.queue, 'a newer press takes the place of the one that was waiting'); go(s, 1); assert.ok(s.cast || s.log.length < 3, 'and the old one does not go off in the middle of it');
s = fight({ bar: 1 }); E.press(s, 'am'); go(s, 2.2); assert.ok(E.press(s, 'scorch').queued); go(s, 0.5); assert.strictEqual(s.st.clips, 0);

// Combustion: crit chance up with each fire hit, gone after three crits (four with five pieces of the tier set), its cooldown from then
for (const [gear, n] of [['tier', 4], ['raid', 3], ['pre', 3]]) {
  s = E.create({ mode: 'raid', gear, dur: 300, race: 'none', seed: 1 }); E.advance(s, 1); s.r = () => 0.02; s.P.miss = 0; s.fvN = 5; s.fvEnd = 99;
  E.press(s, 'comb'); assert.ok(lastLog(s).ok); let c = 0;
  while (s.combN > 0 && c < 9) { E.press(s, 'scorch'); go(s, 1.6); c++; }
  assert.strictEqual(c, n); assert.ok(near(E.readyAt(s, 'comb') - s.t, 179.9, 0.1));
}
assert.ok(!ok({ fv: 3, comb: -1 }, 'comb') && ok({ comb: -1 }, 'comb'), 'on five stacks');
assert.strictEqual(E.barWord(fight({ comb: -1 })), 'comb');

// Ignite is 40% of a crit, and Fire Power 3% for each fire effect on the target
s = fight({ fb: -1 }, 0.05); s.pyroDot = null; s.fdEnd = s.igEnd = -99; E.press(s, 'fb'); assert.ok(near(s.dmg.ignite / s.dmg.fb, 0.4, 0.001));

// What the sim cannot tell apart is no slip
assert.ok(ok({ fb: -1, heat: 3 }, 'fb') && ok({ fb: -1, heat: 3 }, 'pyro'), 'Fire Blast and Pyroblast in either order');
assert.ok(ok({ fvLeft: 14 }, 'scorch') && !ok({ fvLeft: 25 }, 'scorch'), 'the debuff up to 15 seconds early');
assert.ok(ok({ fvLeft: 4 }, 'fball') && !ok({ fvLeft: 2 }, 'fball'), 'and down to 3');
assert.ok(ok({ fv: 2, fb: -1 }, 'scorch') && ok({ fv: 2, fb: -1 }, 'fb'), 'the first five around Fire Blast');
assert.ok(ok({ bar: 1, fb: -1 }, 'am') && !ok({}, 'am'), 'a Missile Barrage at once; never without one');
assert.ok(ok({ ab: 0 }, 'fball') && !ok({ ab: 0, fb: 2.5 }, 'scorch') && !ok({}, 'ab'));
assert.ok(ok({ fb: 0.4 }, 'scorch') && !ok({ fb: -1 }, 'scorch') && !ok({ fb: 2.5 }, 'fball') && !ok({}, 'scorch'));
assert.ok(ok({ mana: 0.09 }, 'evo') && !ok({ mana: 0.3 }, 'evo'));
s = fight({ fb: 1.9 }); E.press(s, 'scorch'); toEnd(s, 0.3); assert.strictEqual(E.advise(s).id, 'fb', 'back 0.4 seconds after the cast: worth waiting for'); assert.ok(/wait for it/.test(E.advise(s).why));

// before the pull: a Pyroblast that leaves as it starts, then Fire Blast
s = E.create({ mode: 'raid', dur: 60, race: 'none', seed: 1 }); assert.strictEqual(E.advise(s).id, 'wait');
E.advance(s, -6); assert.strictEqual(E.advise(s).id, 'pyro'); E.press(s, 'pyro'); E.advance(s, -0.3); assert.strictEqual(E.advise(s).id, 'fb'); E.press(s, 'fb'); E.advance(s, 0.1);
assert.ok(s.pulled && s.log.length === 2 && s.log.every(e => e.ok)); assert.strictEqual(s.st.pyros.length, 0, 'the one before the pull is not held against its stacks');

// The list's own play makes no slip, and casts what the sim casts: the Fire preset, client 1.0.125, 22 Dec 2026, with the damage hotfix.
// tier is the preset's raid gear of 18 Dec, run on the new client
const SIM = [['human', 'raid', 'full', 180, 1114.2, [17.7, 16.6, 29.4, 15.5, 8.7, 6.1]], ['human', 'raid', 'full', 300, 1101.2, [29, 29.2, 47.1, 24.5, 14.4, 10.2]], ['human', 'raid', 'little', 180, 1054.3, [15.3, 20.2, 27.3, 14.6, 8.3, 5.6]],
             ['human', 'pre', 'full', 180, 999.8, [18.3, 17.5, 29.9, 15, 8.9, 6.3]], ['human', 'pre', 'full', 480, 977.7, [48.1, 46.9, 76, 37.1, 23.4, 16.9]], ['skyborne', 'raid', 'full', 180, 1113.5, [17.9, 18.4, 29.1, 15.4, 8.5, 6.1]],
             ['human', 'tier', 'full', 180, 1075.3, [18, 16.6, 29.6, 15.2, 8.8, 6.2]]];
const IDS = ['fball', 'scorch', 'fb', 'pyro', 'ab', 'am'];
for (const [race, gear, group, dur, dps, want] of SIM) {
  const n = 150, c = {}; let t = 0;
  for (let i = 0; i < n; i++) {
    const b = E.bot({ mode: 'raid', gear, group, dur, race, seed: 11 + i * 7919 });
    t += b.total / dur / n; for (const k of IDS) c[k] = (c[k] || 0) + (b.casts[k] || 0) / n;
    const bad = b.log.filter(e => !e.ok); assert.strictEqual(bad.length, 0, JSON.stringify(bad[0]));
    assert.ok(b.st.pyros.every(x => x === 3), 'every Pyroblast on three'); assert.ok(b.st.abs.every(x => x === 1), 'one Arcane Blast stack'); assert.strictEqual(b.st.clips, 0);
  }
  const name = `${race} ${gear} ${group} ${dur}`;
  assert.ok(Math.abs(t / dps - 1) < 0.035, `${name}: ${t.toFixed(0)} against the sim's ${dps}`);
  IDS.forEach((k, i) => assert.ok(Math.abs(c[k] - want[i]) < Math.max(1.5, 0.08 * want[i]), `${name} ${k}: ${c[k].toFixed(1)} against ${want[i]}`));
}
// Rank 1 Fireball under 30% mana, when it is asked for: the same two lists run in the sim on 23 Dec 2026 (the Fire preset, human, 10,000 fights)
{
  const at = (o, low = true) => { const x = fight(o); x.low = low; return x; }, rate = (o, id) => { const x = at(o); assert.ok(E.press(x, id).ok); return lastLog(x).ok; };
  assert.deepStrictEqual(E.rules('skyborne', true).map(r => r[0]), ['evo', 'pyro', 'fb', 'fv', 'comb', 'ab', 'am', 'low', 'fball', 'scorch']);
  assert.strictEqual(E.advise(at({ mana: 0.25 })).id, 'r1'); assert.strictEqual(E.advise(at({ mana: 0.25, fb: 2.5 })).id, 'r1', 'in place of the filler Scorch too');
  assert.strictEqual(E.advise(at({ mana: 0.25 }, false)).id, 'fball', 'only when asked for'); assert.strictEqual(E.advise(at({ mana: 0.5 })).id, 'fball');
  assert.strictEqual(E.advise(at({ mana: 0.25, fvLeft: 4 })).rule, 'fv', 'the upkeep still comes first'); assert.strictEqual(E.advise(at({ mana: 0.25, heat: 3 })).id, 'pyro');
  assert.ok(rate({ mana: 0.35 }, 'r1') && rate({ mana: 0.25 }, 'fball') && !rate({ mana: 0.6 }, 'r1') && !rate({ mana: 0.15 }, 'fball'), 'either from 20% to 40%');
  const x = at({ mana: 0.25 }, true); E.press(x, 'r1'); assert.ok(near(x.cast.end - x.t, 1) && near(x.gcdEnd - x.t, 1.5), 'a second to cast, on the whole global cooldown');
  for (const [group, dur, dps] of [['full', 180, 1121], ['full', 480, 1084], ['little', 300, 973], ['little', 480, 919]]) {
    let t = 0; const n = 100;
    for (let i = 0; i < n; i++) {
      const b = E.bot({ mode: 'raid', group, dur, race: 'human', low: true, seed: 11 + i * 7919 }); t += b.total / dur / n;
      const bad = b.log.filter(e => !e.ok && e.id !== 'comb'); assert.strictEqual(bad.length, 0, JSON.stringify(bad[0]));
    }
    assert.ok(Math.abs(t / dps - 1) < 0.04, `the swap, ${group} ${dur}: ${t.toFixed(0)} against the sim's ${dps}`);
  }
}
// the habits cost what the sim says they do, near enough
function play(choose, setup) {
  let t = 0; const n = 200;
  for (let i = 0; i < n; i++) {
    const x = E.create({ mode: 'raid', dur: 180, race: 'human', seed: 5 + i * 7919 }); if (setup) setup(x);
    while (!x.over) {
      const until = Math.max(x.gcdEnd, x.cast ? x.cast.end : -99);
      if (x.pulled && E.ready(x, 'comb') && E.fv(x) >= 5) E.press(x, 'comb');
      if (x.pulled && x.P.maxMana - x.mana > 2250) { E.press(x, 'pot'); E.press(x, 'gem'); }
      if (!x.queue && until - x.t <= 0.05) { const w = choose(x); if (w !== 'wait') E.press(x, w); }
      E.advance(x, x.t + 0.02);
    }
    t += x.total / 180 / n;
  }
  return t;
}
const skip = k => x => E.advise(x, null, false, k).id, list = x => E.advise(x).id, base = play(list), cost = (f, setup) => 100 * (play(f, setup) / base - 1);
const pyro = cost(skip({ pyro: true })), blast = cost(skip({ fb: true }), x => { x.cd.fb = 1e9; }), simple = cost(skip({ ab: true, am: true, fball: true })), comb = cost(list, x => { x.cd.comb = 1e9; });
console.log(`No Pyroblast ${pyro.toFixed(1)}% (sim -18), no Fire Blast ${blast.toFixed(1)}% (sim -17), three buttons ${simple.toFixed(1)}% (sim -4.1), no Combustion ${comb.toFixed(1)}% (sim -1.7)`);
assert.ok(pyro < -14 && pyro > -24); assert.ok(blast < -12 && blast > -24); assert.ok(simple < -1.5 && simple > -7); assert.ok(comb < -1 && comb > -5);
console.log('all fire trainer checks passed');
