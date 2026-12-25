// Checks for the Arcane Fire preview: the model's own checks, then the three grades and Esc. Run by npm test, or alone:
// node test/arcane-fire-preview.js lab/arcane-fire-preview.html
require('./arcane-fire.js');
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync(process.argv[2], 'utf8').match(/<script id="engine">([\s\S]*?)<\/script>/)[1], mod = { exports: {} };
new Function('module', src)(mod);
const E = mod.exports;
// a fight played by the list to a moment where it wants a given spell and is free to cast it
function at(want, o = {}) {
  for (let seed = o.seed || 1; seed < 60; seed++) {
    const s = E.create(Object.assign({ dur: 180, seed, grade: true }, o));
    while (!s.over) {
      if (s.pulled && !s.cast && s.t >= s.gcdEnd) { const w = E.advise(s); if (w.id === want && s.t > 20 && s.t < 120) return s; if (w.id !== 'wait') E.press(s, w.id); }
      else if (!s.pulled && !s.cast && s.t >= -3) E.press(s, 'aw');
      E.advance(s, s.t + 0.05);
    }
  }
  throw new Error('never wanted ' + want);
}
const graded = (want, id, o) => { const s = at(want, o), n = s.log.length; E.press(s, id); assert.strictEqual(s.log.length, n + 1); return s.log[n]; };
const many = (want, id, n = 6) => Array.from({ length: n }, (_, i) => graded(want, id, { seed: 1 + i * 7 }));
let e = graded('scorch', 'scorch'); assert.ok(e.ok && e.exact && e.g === 0 && e.cost === 0, 'the list\'s own pick is fine and is not priced');
assert.ok(many('fb', 'pyro').filter(x => x.g === 2).length >= 5, 'Pyroblast with no Heating Up is a real mistake');
assert.ok(many('fb', 'ab').filter(x => x.g === 2).length <= 1, 'Arcane Blast just ahead of Fire Blast is not');
e = graded('fb', 'evo'); assert.ok(e.g === 2 && !e.ok, 'Evocation with mana to spare is a real mistake');
// pricing is a look ahead: the fight itself is not touched, and the same press gets the same price
let s = at('fb'); const was = JSON.stringify([s.t, s.mana, s.total, s.cd, s.casts, s.log.length]), p = E.price(s, 'pyro');
assert.strictEqual(JSON.stringify([s.t, s.mana, s.total, s.cd, s.casts, s.log.length]), was); assert.deepStrictEqual(E.price(s, 'pyro'), p);
for (let i = 0; i < 6; i++) assert.ok(E.bot({ dur: 180, seed: 70 + i, grade: true }).log.every(x => x.g < 2 || !x.pulled), 'the list never tells itself off');
console.log('the three grades ok');
// Esc
s = at('scorch'); const mana = s.mana, total = s.total, casts = s.casts.scorch || 0; E.press(s, 'scorch'); E.advance(s, s.t + 0.6); const now = s.mana; E.press(s, 'ab');
let r = E.cancel(s); assert.ok(r.ok && !r.channel && Math.abs(r.spent - 0.6) < 0.01 && !s.cast && !s.queue && s.gcdEnd <= s.t && s.mana === now && (s.casts.scorch || 0) === casts, 'a cast stops, with nothing paid and the global cooldown over');
assert.ok(s.log[s.log.length - 1].off, 'and it counts neither way'); assert.ok(!E.cancel(s).ok, 'nothing left to stop');
assert.ok(E.press(s, 'scorch').ok && s.cast, 'the next cast can go at once');
s = at('am'); E.press(s, 'am'); E.advance(s, s.t + 0.6); const g = s.gcdEnd; r = E.cancel(s); assert.ok(r.ok && r.channel && !s.cast && s.gcdEnd === g && r.cost > 0, 'a channel stops where it is, and the missiles lost have a price');
console.log('Esc ok\nall preview checks passed');
