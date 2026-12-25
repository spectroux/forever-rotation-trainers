// Checks for the Frost trainer's model. Run by npm test, or alone: node test/frost.js trainers/frost.html
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(process.argv[2], 'utf8'), src = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1], mod = { exports: {} };
new Function('module', src)(mod);
const E = mod.exports;
assert.ok(!/\b(document|window)\.|localStorage/.test(src), 'the engine has no page code in it');
for (const c of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new Function('module', 'window', 'document', c[1]);
const go = (s, d) => E.advance(s, s.t + d);
// a fight under way, free to cast, with whatever state is asked for; no luck of its own unless given
function fight(o = {}, luck = 0.999) {
  const s = E.create({ mode: 'raid', dur: 300, race: 'none', seed: 3 });
  E.advance(s, 1); s.r = () => luck; s.frigidEnd = s.t + (o.frigid == null ? 40 : o.frigid);
  if (o.wc) { s.wcN = o.wc; s.wcEnd = s.t + 14; } if (o.fof) { s.fofN = o.fof; s.fofEnd = s.t + 14; }
  if (o.mana != null) s.mana = o.mana * s.P.maxMana;
  return s;
}
const lastLog = s => s.log[s.log.length - 1];
const toEnd = (s, left) => go(s, s.cast.end - s.t - left);

// the list, in order
assert.deepStrictEqual(E.rules('skyborne').map(r => r[0]), ['evo', 'cone', 'lance', 'barrier', 'bolt']);
assert.strictEqual(E.advise(fight()).id, 'bolt');
assert.strictEqual(E.advise(fight({ wc: 4 })).id, 'bolt', 'four stacks are not five');
assert.strictEqual(E.advise(fight({ wc: 5 })).id, 'cone');
assert.strictEqual(E.advise(fight({ wc: 5, fof: 1 })).id, 'cone', 'the Cone before the Ice Lance');
assert.strictEqual(E.advise(fight({ fof: 1 })).id, 'bolt', 'free on the last charge: the Frostbolt first');
assert.strictEqual(E.advise(fight({ frigid: 2 })).id, 'barrier');
assert.strictEqual(E.advise(fight({ mana: 0.04, wc: 5 })).id, 'evo');

// Ice Lance queued behind a Frostbolt on the last charge: one charge covers both, and the Ice Lance adds a stack of its own
let s = fight({ fof: 1 });
E.press(s, 'bolt'); toEnd(s, 0.3);
assert.strictEqual(E.advise(s).id, 'lance'); assert.strictEqual(E.barWord(s), 'lance');
assert.ok(E.press(s, 'lance').queued); go(s, 0.5);
assert.strictEqual(lastLog(s).id, 'lance'); assert.ok(lastLog(s).ok);
assert.deepStrictEqual([s.st.lanceFrozen, s.st.lancePlain, s.st.lanceMissed], [1, 0, 0]);
assert.strictEqual(E.fof(s), 0); assert.strictEqual(E.wc(s), 2, 'a stack from each');

// a moment late: the Frostbolt has taken the charge with it
s = fight({ fof: 1 });
E.press(s, 'bolt'); toEnd(s, -0.1);
assert.strictEqual(E.fof(s), 0); E.press(s, 'lance');
assert.deepStrictEqual([s.st.lanceFrozen, s.st.lancePlain], [0, 1]);
assert.ok(!lastLog(s).ok && lastLog(s).late, 'a slip, and told as a late one');

// on two charges the list keeps to Frostbolt, and an Ice Lance is a slip
s = fight({ fof: 2 });
E.press(s, 'bolt'); toEnd(s, 0.2); assert.strictEqual(E.advise(s).id, 'bolt');
E.press(s, 'lance'); go(s, 0.3); assert.ok(!lastLog(s).ok); assert.strictEqual(E.fof(s), 0, 'and both charges are gone');
// the last charge with nothing behind it is counted, and is a slip
s = fight({ fof: 1 });
E.press(s, 'bolt'); toEnd(s, 0.2); E.press(s, 'bolt'); go(s, 0.3);
assert.strictEqual(s.st.lanceMissed, 1); assert.strictEqual(lastLog(s).want, 'lance'); assert.ok(!lastLog(s).ok);
// charges granted by the very Frostbolt that used the last one stay full
s = fight({ fof: 1 }, 0.01);
E.press(s, 'bolt'); toEnd(s, -0.1); assert.strictEqual(E.fof(s), 2);

// a Cone queued behind the Frostbolt that brings the fifth stack goes out on four
s = fight({ wc: 4 });
E.press(s, 'bolt'); toEnd(s, 0.2); assert.strictEqual(E.advise(s).id, 'bolt'); E.press(s, 'cone'); go(s, 0.3);
assert.deepStrictEqual(s.st.cones, [4]); assert.ok(!lastLog(s).ok); assert.strictEqual(E.wc(s), 1, 'the fifth lands after it');
// with five showing it takes all five, and the Frostbolt's own stack starts the next
s = fight({ wc: 5 });
E.press(s, 'bolt'); toEnd(s, 0.2); assert.strictEqual(E.barWord(s), 'cone'); E.press(s, 'cone'); go(s, 0.3);
assert.deepStrictEqual(s.st.cones, [5]); assert.ok(lastLog(s).ok); assert.strictEqual(E.wc(s), 1); assert.strictEqual(s.st.wcOver, 0);
// five stacks are worth about three times none
const cone = n => { const x = fight({ wc: n }); E.press(x, 'cone'); return x.dmg.cone; };
assert.ok(cone(5) / cone(0) > 2.9 && cone(5) / cone(0) < 3.5, cone(5) / cone(0));

// Ice Barrier: early or late by up to ten seconds is no slip, earlier or with Frigid Power down is
const barr = (frigid, id) => { const x = fight({ frigid }); x.cd.barrier = -99; E.press(x, id); return lastLog(x).ok; };
assert.ok(barr(2, 'barrier') && barr(9, 'barrier') && barr(2, 'bolt'));
assert.ok(!barr(25, 'barrier') && !barr(-1, 'bolt'));
// five stacks on two charges with Ice Lance ready: one more Frostbolt is no slip; on one charge, or an Ice Lance first, it is (18 Dec 2026)
const held = (fof, id, cd) => { const x = fight({ wc: 5, fof }); if (cd) x.cd.lance = x.t + cd; E.press(x, id); return lastLog(x).ok; };
assert.ok(held(2, 'bolt') && held(2, 'cone') && held(1, 'cone'));
assert.ok(!held(1, 'bolt') && !held(0, 'bolt') && !held(2, 'lance') && !held(2, 'bolt', 6));
// Evocation: up to 15% is no slip, 30% is
const evo = m => { const x = fight({ mana: m }); E.press(x, 'evo'); return lastLog(x).ok; };
assert.ok(evo(0.04) && evo(0.14) && !evo(0.3));

// the queue: a second press keeps its place, and a press too early is refused
s = fight(); E.press(s, 'bolt'); assert.strictEqual(E.press(s, 'bolt').why, 'still casting');
toEnd(s, 0.2); E.press(s, 'bolt'); const at = s.queue.at; go(s, 0.05); E.press(s, 'bolt'); assert.strictEqual(s.queue.at, at);
// gems: one of each rank, the best first, then none
s = fight({ mana: 0.1 }); const gave = [];
for (let i = 0; i < 5; i++) { s.mana = 0; const r = E.press(s, 'gem'); gave.push(r.ok ? s.mana : r.why); s.cd.gem = -99; }
assert.deepStrictEqual(gave, [1100, 850, 600, 400, 'none left']);

// before the pull: Ice Barrier, then a Frostbolt that lands as it starts
s = E.create({ mode: 'raid', dur: 60, race: 'none', seed: 1 });
assert.strictEqual(E.advise(s).id, 'barrier'); E.press(s, 'barrier'); go(s, 2); assert.strictEqual(E.advise(s).id, 'wait');
E.advance(s, -2.4); assert.strictEqual(E.advise(s).id, 'bolt'); E.press(s, 'bolt'); go(s, 2.6); assert.ok(s.pulled && s.log.every(e => e.ok));

// The list's own play makes no slip, and casts what the sim casts: Frost Med, human, client 1.0.92, 18 Dec 2026
const SIM = [['tier', 'full', 180, 979.7, { bolt: 59.5, lance: 7.2, cone: 12.4, barrier: 4 }], ['tier', 'full', 480, 936.7, { bolt: 153, lance: 18.3, cone: 31.3 }],
             ['tier', 'little', 180, 932.6, { bolt: 56.9, lance: 6.7, cone: 11.9 }], ['pre', 'full', 180, 918.5, { bolt: 60.4, lance: 5.9, cone: 12.3 }]];
for (const [gear, group, dur, dps, want] of SIM) {
  const n = 120, c = {}; let t = 0;
  for (let i = 0; i < n; i++) {
    const b = E.bot({ mode: 'raid', gear, group, dur, race: 'human', seed: 11 + i * 7919 });
    t += b.total / dur / n; for (const k in want) c[k] = (c[k] || 0) + (b.casts[k] || 0) / n;
    const bad = b.log.filter(e => !e.ok); assert.strictEqual(bad.length, 0, JSON.stringify(bad[0]));
    assert.strictEqual(b.st.lancePlain, 0); assert.ok(b.st.cones.every(x => x === 5), 'every Cone on five');
  }
  assert.ok(Math.abs(t / dps - 1) < 0.03, `${gear} ${group} ${dur}: ${t.toFixed(0)} against the sim's ${dps}`);
  for (const k in want) assert.ok(Math.abs(c[k] / want[k] - 1) < 0.07, `${gear} ${group} ${dur} ${k}: ${c[k].toFixed(1)} against ${want[k]}`);
}
// the habits cost what the sim says they do, near enough
function play(choose, never) {
  let t = 0; const n = 150;
  for (let i = 0; i < n; i++) {
    const x = E.create({ mode: 'raid', dur: 180, race: 'human', seed: 5 + i * 7919 }); if (never) x.cd[never] = 1e9;
    while (!x.over) {
      const until = Math.max(x.gcdEnd, x.cast ? x.cast.end : -99);
      if (!x.queue && until - x.t <= 0.05) { const w = choose(x, E.advise(x).id, E.view(x)); if (w !== 'wait') E.press(x, w); }
      if (x.P.maxMana - x.mana > 2250) { E.press(x, 'pot'); E.press(x, 'gem'); }
      E.advance(x, x.t + 0.02);
    }
    t += x.total / 180 / n;
  }
  return t;
}
const base = play((x, w) => w), cost = (f, never) => 100 * (play(f, never) / base - 1), same = (x, w) => w;
const four = cost((x, w, v) => v.wc === 4 && E.ready(x, 'cone') && w === 'bolt' ? 'cone' : w), none = cost(same, 'lance'), noCone = cost(same, 'cone');
console.log(`Cone at 4 ${four.toFixed(1)}% (sim -1.7), no Ice Lance ${none.toFixed(1)}% (sim -4.4), no Cone ${noCone.toFixed(1)}% (sim -16)`);
assert.ok(four < 0 && four > -4); assert.ok(none < -3 && none > -6.5); assert.ok(noCone < -13 && noCone > -20);
console.log('all frost trainer checks passed');
