// Esc on the older mage and warlock trainers: it drops the cast and pays nothing. Run by npm test, or alone: node test/esc.js
const fs = require('fs'), assert = require('assert'), path = require('path');
const HARD = { 'arcane-fire': ['ab', 'race'], fire: ['fball', 'race'], frost: ['bolt', 'race'], affliction: ['sb'] }, CHANNEL = { 'arcane-fire': 'evo', fire: 'evo', frost: 'evo', affliction: 'wrack' };
for (const page in HARD) {
  const src = fs.readFileSync(path.join(__dirname, '../trainers', page + '.html'), 'utf8').match(/<script id="engine">([\s\S]*?)<\/script>/)[1], mod = { exports: {} };
  new Function('module', src)(mod); const E = mod.exports;
  const fight = () => { const s = E.create({ mode: 'raid', dur: 120, race: 'skyborne', seed: 4 }); E.advance(s, 20); s.mana *= 0.5; return s; };
  for (const id of HARD[page]) {
    const s = fight(); s.ccEnd = s.t + 10;      // Clearcasting comes back with the cast
    const cc = s.ccEnd, n = s.log.length, casts = s.casts[id] || 0, cd = s.cd[id], idle = s.st.idle;
    E.press(s, id); assert.ok(s.cast && !s.cast.channel, page + ' ' + id + ' is a cast');
    const gcd = s.gcdEnd; E.advance(s, s.t + 0.3); const mana = s.mana, total = s.total, r = E.cancel(s);
    assert.ok(r.ok && !s.cast && Math.abs(r.spent - 0.3) < 1e-6);
    assert.deepStrictEqual([s.mana, s.total, s.log.length, s.casts[id] || 0, s.cd[id], s.ccEnd, s.gcdEnd], [mana, total, n, casts, cd, cc, gcd], page + ' ' + id + ': nothing paid, nothing counted');
    assert.ok(Math.abs(s.st.idle - idle - 0.3) < 1e-6, 'the time is lost');
    assert.ok(!E.cancel(s).ok, 'nothing left to cancel'); assert.ok(!s.over, 'and the fight goes on');
    E.advance(s, s.t + 2); assert.strictEqual(E.press(s, id).ok, true, 'and it can be cast again');
  }
  const s = fight(); E.press(s, CHANNEL[page]); assert.ok(s.cast.channel); E.advance(s, s.t + 1.2);
  const cuts = s.st.clips, ev = s.events.length; assert.ok(E.cancel(s).channel && !s.cast);
  assert.ok(s.st.clips >= cuts && s.events.length === ev, page + ': a channel stops where it is');
  E.advance(s, 119); while (!s.over) E.advance(s, s.t + 1);
}
console.log('Esc cancels the cast on every older trainer with one\nall Esc checks passed');
