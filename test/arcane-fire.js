// Checks for the Arcane Fire trainer's model. Run by npm test, or alone: node test/arcane-fire.js trainers/arcane-fire.html
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(process.argv[2], 'utf8');
const E = new Function(html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1] + '; return Engine;')();
const go = (s, dt) => E.advance(s, s.t + dt);
const fresh = (o) => E.create(Object.assign({ mode: 'raid', dur: 180, seed: 3, race: 'none' }, o || {}));
const pull = (s) => { go(s, E.PREPULL + 0.01); return s; };

// the pull: the list waits, then hard-casts Arcane Wrath to land on it
let s = fresh();
assert.strictEqual(E.advise(s).id, 'wait');
go(s, 2); assert.strictEqual(E.advise(s).id, 'aw');
assert.ok(E.press(s, 'aw').good); go(s, 3.01);
assert.ok(s.pulled && s.dmg.aw > 0, 'Arcane Wrath lands and starts the fight');
assert.strictEqual(E.advise(s).id, 'fb');
console.log('pull: Arcane Wrath, then Fire Blast');

// Arcane Blast: the cost climbs a stack at a time, and the window runs 18 seconds from the first
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999;
const costs = [];
for (let i = 0; i < 5; i++) { costs.push(E.costOf(s, 'ab')); s.ccEnd = -99; s.barEnd = -99; E.press(s, 'ab'); go(s, 1.5); s.ccEnd = -99; }
assert.deepStrictEqual(costs, [182, 364, 546, 728, 910]);
assert.strictEqual(E.charges(s), 4);
const first = s.chEnd; go(s, 3); assert.strictEqual(s.chEnd, first, 'more casts do not extend the window');
go(s, 12); assert.strictEqual(E.charges(s), 0);
console.log('arcane blast costs', costs.join(' '), 'and the stacks fall off together');

// Heating Up: Fire Blast gives one stack, two on a crit; Pyroblast at 3 is a 1.5 second cast and uses them
s = pull(fresh()); s.heatN = 3; s.heatEnd = s.t + 20;
assert.strictEqual(E.advise(s).id, 'pyro'); assert.strictEqual(E.castTime(s, 'pyro'), 1.5);
E.press(s, 'pyro'); go(s, 1.51); assert.strictEqual(E.heat(s), 0);
s = pull(fresh()); s.heatN = 1; s.heatEnd = s.t + 20; assert.strictEqual(E.castTime(s, 'pyro'), 4.5);
s = pull(fresh()); E.press(s, 'fb'); assert.ok(E.heat(s) === 1 || E.heat(s) === 2); assert.ok(!E.ready(s, 'fb'));
go(s, 6.01); assert.ok(E.ready(s, 'fb'));
console.log('heating up and fire blast ok');

// Missile Barrage: free, half as long, and it is the list's pick; a new spell mid-channel cuts it short
s = pull(fresh()); s.cd.fb = 999; s.barEnd = s.t + 15;
assert.strictEqual(E.advise(s).id, 'am'); assert.strictEqual(E.costOf(s, 'am'), 0); assert.strictEqual(E.castTime(s, 'am'), 2.5);
E.press(s, 'am'); assert.ok(!E.barrage(s)); go(s, 2.51); assert.ok(!s.cast && s.st.clips === 0);
s = pull(fresh()); s.cd.fb = 999; E.press(s, 'am'); go(s, 2); E.press(s, 'scorch');
assert.strictEqual(s.st.clips, 1); assert.strictEqual(s.cast.id, 'scorch');
console.log('missile barrage and channel clipping ok');

// the queue: a press in the last 0.4 seconds waits; an earlier one is refused
s = pull(fresh()); s.cd.fb = 999; E.press(s, 'ab');
assert.strictEqual(E.press(s, 'scorch').ok, false);
go(s, 1.2); const q = E.press(s, 'ab'); assert.ok(q.queued); go(s, 0.31);
assert.strictEqual(s.cast.id, 'ab'); assert.strictEqual(s.log.length, 2);
console.log('spell queue ok');

// Presence of Mind makes the next cast instant and keeps Heating Up on a Pyroblast; Arcane Power costs 30% more
s = pull(fresh()); s.cd.fb = 999; s.heatN = 3; s.heatEnd = s.t + 20;
E.press(s, 'pom'); assert.strictEqual(E.castTime(s, 'aw'), 0); E.press(s, 'pyro');
assert.ok(s.dmg.pyro > 0 && E.heat(s) === 3 && !s.pom && !E.ready(s, 'pom'));
s = pull(fresh()); E.press(s, 'ap'); assert.strictEqual(E.costOf(s, 'scorch'), 195);
console.log('presence of mind and arcane power ok');

// mana: a spell you cannot pay for is refused, the gem is off the global cooldown, Evocation is the list's pick at 10%
s = pull(fresh()); s.mana = 100; s.cd.fb = 999;
assert.strictEqual(E.press(s, 'ab').ok, false); assert.strictEqual(E.advise(s).id, 'evo');
E.press(s, 'gem'); assert.ok(s.mana > 1100); E.press(s, 'evo'); go(s, 8.01); assert.ok(s.mana > 0.5 * s.P.maxMana);
console.log('mana ok');

// which list: Arcane Wrath after 4 stacks (the sim's own) or after 2; either way a fresh build as the stacks run out
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; s.chN = 2; s.chEnd = s.t + 12;
assert.strictEqual(E.advise(s).id, 'ab'); assert.strictEqual(E.advise(s).rule, 'build');
s = pull(fresh({ build: 2 })); s.cd.fb = 999; s.cd.pom = 999; s.chN = 2; s.chEnd = s.t + 12;
assert.strictEqual(E.advise(s).id, 'aw');
s.cd.aw = 999; assert.strictEqual(E.advise(s).rule, 'finish');
s = pull(fresh()); s.cd.fb = 999; s.cd.aw = 999; s.chN = 4; s.chEnd = s.t + 12; assert.strictEqual(E.advise(s).id, 'scorch');
s.chEnd = s.t + 1; assert.strictEqual(E.advise(s).id, 'ab');
assert.strictEqual(E.rules(4).length, 9); assert.strictEqual(E.rules(2).length, 10);
console.log('both lists ok');

// races. Skyborne: 2% cast speed on casts, Arcane Missiles and the global cooldown; Read Leyline is a half second cast
// that lifts mana regeneration by half for 15 seconds, Evocation's with it, and the list reads it just before Evocation
s = pull(fresh({ race: 'skyborne' })); s.cd.fb = 999;
assert.strictEqual(E.castTime(s, 'scorch'), 1.471); assert.strictEqual(E.gcdOf(s), 1.471); assert.strictEqual(E.castTime(s, 'evo'), 8);
s.mana = 300; assert.strictEqual(E.advise(s).id, 'race');
assert.ok(E.press(s, 'race').good); go(s, 0.5); assert.ok(E.raceUp(s, 'regen') && !E.ready(s, 'race'));
go(s, 1); assert.strictEqual(E.advise(s).id, 'evo');
let m0 = s.mana; E.press(s, 'evo'); go(s, 4.05);
const withLey = s.mana - m0; go(s, 4); assert.strictEqual(s.mana, s.P.maxMana, 'from the line, the two fill the bar');
s = pull(fresh({ race: 'none' })); s.cd.fb = 999; s.mana = 300; go(s, 1.5); m0 = s.mana; assert.strictEqual(E.advise(s).id, 'evo'); E.press(s, 'evo'); go(s, 4.05);
const bare = s.mana - m0; go(s, 4); const bare8 = s.mana - m0;
assert.ok(withLey > bare * 1.4 && withLey < bare * 1.6, 'Read Leyline adds half to Evocation: ' + withLey + ' against ' + bare);
s = pull(fresh({ race: 'skyborne', attuned: true })); s.cd.fb = 999; s.mana = 300; E.press(s, 'race'); go(s, 1.5); m0 = s.mana; E.press(s, 'evo'); go(s, 4.05);
assert.ok(s.mana - m0 > bare8 * 0.95, 'attuned, half the channel gives as much as a whole one');
s = fresh({ race: 'skyborne' }); go(s, 1); assert.ok(E.press(s, 'race').good, 'read before the pull is no slip'); assert.ok(!s.pulled);
// Evocation with the leyline unread is counted
s = pull(fresh({ race: 'skyborne' })); s.cd.fb = 999; s.mana = 300; E.press(s, 'evo'); assert.strictEqual(s.st.evoBare, 1);
// a Gnome's Eureka!: off the global cooldown, 8 seconds of a tenth off costs; a Troll's Berserking a tenth off cast times
s = pull(fresh({ race: 'gnome' })); assert.strictEqual(s.P.maxMana, 7665); s.ccEnd = -99;
assert.strictEqual(E.costOf(s, 'scorch'), 150); assert.ok(E.press(s, 'race').off); assert.strictEqual(E.costOf(s, 'scorch'), 135);
go(s, 8.1); assert.strictEqual(E.costOf(s, 'scorch'), 150); assert.ok(!E.ready(s, 'race'));
s = pull(fresh({ race: 'troll' })); E.press(s, 'race'); assert.strictEqual(E.castTime(s, 'scorch'), 1.364); go(s, 15.1); assert.strictEqual(E.castTime(s, 'scorch'), 1.5);
// a Human's crit and Spirit; an Undead's Touch of the Grave; a race with nothing to press
assert.ok(Math.abs(fresh({ race: 'human' }).P.crit - 0.22) < 1e-9 && fresh({ race: 'human' }).P.regen > E.GROUP.full.regen * 1.04);
s = E.bot({ mode: 'raid', dur: 180, race: 'undead', seed: 5 }); assert.ok(s.dmg.grave > 208 * 5 && s.dmg.grave <= 208 * 13);
s = pull(fresh({ race: 'human' })); assert.ok(!E.press(s, 'race').ok && !E.racial(s));
const evoRule = r => E.rules(4, r).find(x => x[0] === 'evo')[1];
assert.strictEqual(evoRule('skyborne').indexOf('Read Leyline') > 0, true); assert.strictEqual(evoRule('human'), 'Evocation at 8% mana or less');
assert.strictEqual(E.rules(4, 'human').findIndex(x => x[0] === 'am') < E.rules(4, 'human').findIndex(x => x[0] === 'evo'), true, 'Missile Barrage before Evocation');
console.log('races ok');
for (const r of Object.keys(E.RACES)) console.log(' ', r, 'raid 180s', Math.round(E.par({ mode: 'raid', dur: 180, race: r }, 200).mean / 10) * 10, 'dungeon 120s', Math.round(E.par({ mode: 'dungeon', dur: 120, race: r }, 200).mean / 10) * 10);

// Arcane Wrath before the stacks: seen, and refused when locked; Presence of Mind and built stacks let it through
s = pull(fresh({ lock: true })); s.cd.fb = 999; s.cd.pom = 999;
assert.ok(E.wrathEarly(s)); let held = E.press(s, 'aw'); assert.ok(!held.ok && held.held && s.st.held === 1 && !s.cast);
s.chN = 4; s.chEnd = s.t + 12; assert.ok(!E.wrathEarly(s)); assert.ok(E.press(s, 'aw').ok);
s = pull(fresh({ lock: true })); s.cd.fb = 999; assert.ok(!E.wrathEarly(s), 'Presence of Mind is ready: the list wants Arcane Wrath');
s = pull(fresh({ lock: true, build: 2 })); s.cd.fb = 999; s.cd.pom = 999; s.chN = 2; s.chEnd = s.t + 12; assert.ok(!E.wrathEarly(s));
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; assert.ok(E.wrathEarly(s) && E.press(s, 'aw').ok, 'unlocked, it is only a slip');
// a macro's guard: nothing pressed during Arcane Missiles lands, cuts it or is queued
s = pull(fresh({ guard: true })); s.barEnd = s.t + 15; E.press(s, 'am'); go(s, 2.3);
held = E.press(s, 'fb'); assert.ok(!held.ok && held.held && s.cast && s.cast.id === 'am' && !s.queue);
go(s, 0.3); assert.ok(!s.cast && s.st.clips === 0 && s.st.guarded === 1); assert.ok(E.press(s, 'fb').ok);
console.log('wrath lock and macro guard ok');
// a double tap of Arcane Missiles: the second press while they channel does nothing, guard or not, and says nothing
for (const guard of [false, true]) {
  s = pull(fresh({ guard })); s.barEnd = s.t + 15; E.press(s, 'am'); go(s, 0.4);
  held = E.press(s, 'am'); assert.ok(!held.ok && held.quiet && s.cast && s.cast.id === 'am' && s.st.clips === 0 && s.st.amTwice === 1);
  go(s, 2.2); assert.ok(!s.cast && s.st.clips === 0, 'the missiles run their full length');
}
// and a second press of a spell already queued keeps its place and the time of the first press
s = pull(fresh()); s.cd.fb = 999; E.press(s, 'ab'); go(s, s.cast.end - s.t - 0.15);
E.press(s, 'scorch'); const firstAt = s.queue.pressAt; go(s, 0.05); const q2 = E.press(s, 'scorch');
assert.ok(q2.ok && q2.queued && s.queue.id === 'scorch' && s.queue.pressAt === firstAt);
console.log('double taps ok');
// Arcane Power during a cast: refused early, queued in the last of the window, out as the cast lands and before the queued spell
s = pull(fresh()); s.cd.fb = 999; E.press(s, 'ab'); go(s, 0.3);
let early = E.press(s, 'ap'); assert.ok(!early.ok && early.why === 'still casting' && !(s.apEnd > s.t));
go(s, s.cast.end - s.t - 0.1); s.cd.fb = 0; assert.ok(E.press(s, 'ap').queued && !(s.apEnd > s.t), 'queued, not yet up');
assert.ok(E.press(s, 'fb').queued); const landAt = s.cast.end; go(s, 0.2);
assert.ok(Math.abs(s.st.apAt[0] - (landAt - s.t0)) < 0.01 && s.apEnd > s.t, 'Arcane Power went as the cast landed');
assert.strictEqual(s.log[s.log.length - 1].id, 'fb');
// the opener: Arcane Power and Fire Blast queued at the end of the opening Arcane Wrath both go as it lands
s = fresh(); go(s, 2); E.press(s, 'aw'); go(s, s.cast.end - s.t - 0.1);
assert.ok(E.press(s, 'ap').queued && E.press(s, 'fb').queued); go(s, 0.2);
assert.ok(s.pulled && s.apEnd > s.t && s.log[s.log.length - 1].id === 'fb', 'opener: Arcane Power up and Fire Blast cast');
console.log('arcane power queued at the end of a cast ok');
// judged as it stood at the press: Arcane Wrath back while a queued Scorch waited is no slip, but ready before the press it is
s = pull(fresh({ race: 'skyborne' })); s.cd.fb = 999; s.cd.pom = 999; s.chN = 4; s.chEnd = s.t + 15; E.press(s, 'scorch');
let castEnd = s.cast.end; s.cd.aw = castEnd - 0.05; go(s, castEnd - s.t - 0.15); E.press(s, 'scorch'); go(s, 0.2);
let e = s.log[s.log.length - 1]; assert.ok(e.id === 'scorch' && e.ok, 'Wrath came back after the press: ' + JSON.stringify(e));
s.cd.aw = s.t - 1; go(s, s.gcdEnd - s.t + 0.01); E.press(s, 'scorch'); e = s.log[s.log.length - 1];
assert.ok(e.id === 'scorch' && !e.ok && e.want === 'aw', 'Wrath ready before the press: a slip');
// Evocation a little above 10%, or Read Leyline before it, is no slip; after Read Leyline the list wants Evocation
s = pull(fresh({ race: 'skyborne' })); s.cd.fb = 999; s.mana = 0.13 * s.P.maxMana; E.press(s, 'race'); e = s.log[s.log.length - 1];
assert.ok(e.id === 'race' && e.ok, 'Read Leyline at 13%');
go(s, s.gcdEnd - s.t + 0.01); s.mana = 0.12 * s.P.maxMana; assert.strictEqual(E.advise(s).id, 'evo', 'Read Leyline is up: Evocation');
s = pull(fresh({ race: 'skyborne' })); s.cd.fb = 999; s.mana = 0.2 * s.P.maxMana; E.press(s, 'race'); assert.ok(!s.log[s.log.length - 1].ok, 'at 20% it is early');
// the raid's mana: less from the group, less mana a second
assert.ok(fresh({ group: 'some' }).P.regen < fresh().P.regen && fresh({ group: 'little' }).P.regen < fresh({ group: 'some' }).P.regen);
assert.strictEqual(fresh({ mode: 'dungeon', group: 'little' }).P.regen, fresh({ mode: 'dungeon' }).P.regen, 'a dungeon ignores it');
console.log('judging at the press, Evocation near 10% and raid mana ok');
// Robe of the Archmage: an item, so used at once even mid-cast; 500 mana on a 5 minute cooldown; the list uses it
s = pull(fresh()); s.cd.fb = 999; E.press(s, 'ab'); s.mana = 1000; let robe = E.press(s, 'robe');
assert.ok(robe.ok && s.mana === 1500 && s.cd.robe - s.t === 300, 'robe mid-cast: ' + JSON.stringify(robe));
assert.ok(!E.press(s, 'robe').ok, 'and not again for 5 minutes');
assert.ok(E.bot({ mode: 'raid', dur: 180, seed: 5 }).st.robeAt.length === 1, 'the list uses it once in 3 minutes');
console.log('robe ok');
// the bar's word, the next spell by name
s = pull(fresh({ build: 2 })); s.cd.fb = 999; s.cd.pom = 999;
assert.strictEqual(E.barWord(s), 'blast', 'no stacks: build');
s.chN = 2; s.chEnd = s.t + 15;
assert.strictEqual(E.barWord(s), 'wrath', 'built to 2 with Arcane Wrath ready');
s.cd.aw = s.t + 5;
assert.strictEqual(E.barWord(s), 'blast', 'Arcane Wrath on cooldown: on to 4');
s.chN = 4;
assert.strictEqual(E.barWord(s), 'scorch', 'at 4 with Arcane Wrath on cooldown');
s.cd.aw = s.t + 0.1;
assert.strictEqual(E.barWord(s), 'wrath', 'Arcane Wrath back: over Scorch');
s.chEnd = s.t + 1;
assert.strictEqual(E.barWord(s), 'blast', 'the stacks about to run out: start the next');
assert.strictEqual(E.barWord(s, false), null, 'ARCANE BLAST left out: nothing');
s.barEnd = s.t + 10;
assert.strictEqual(E.barWord(s), 'am', 'Missile Barrage up');
s.heatN = 3; s.heatEnd = s.t + 10;
assert.strictEqual(E.barWord(s), 'pyro', 'Heating Up at 3 over Missile Barrage');
assert.strictEqual(E.barWord(fresh()), null, 'nothing before the pull');
console.log('bar words ok');

// Evocation's key as a /castsequence of Read Leyline then Evocation; it waits on Read Leyline while that is not ready
s = pull(fresh({ race: 'skyborne', seq: true })); s.cd.fb = 999; s.mana = 500;
let r = E.press(s, 'evo'); assert.ok(r.ok && r.good && s.cast && s.cast.id === 'race'); go(s, 1.5);
r = E.press(s, 'evo'); assert.ok(r.ok && s.cast && s.cast.id === 'evo', 'the second press is Evocation');
go(s, 8.1); assert.strictEqual(s.seqStep, 0);
s = pull(fresh({ race: 'skyborne', seq: true })); s.cd.race = s.t + 60; r = E.press(s, 'evo');
assert.ok(!r.ok && /waits on Read Leyline/.test(r.why) && !s.cast, 'stuck on Read Leyline, as a sequence is');
s = pull(fresh({ race: 'human', seq: true })); s.cd.fb = 999; assert.ok(E.press(s, 'evo').ok && s.cast.id === 'evo', 'a race with no leyline has plain Evocation');
// the queue window: 0.4 seconds unless set; 0.2 takes a press only in the last fifth of a second
s = pull(fresh()); s.cd.fb = 999; E.press(s, 'scorch'); go(s, 1.15); assert.ok(E.press(s, 'scorch').queued);
s = pull(fresh({ queue: 0.2 })); s.cd.fb = 999; E.press(s, 'scorch'); go(s, 1.15); assert.ok(!E.press(s, 'scorch').ok);
go(s, 0.2); assert.ok(E.press(s, 'scorch').queued);
console.log('leyline sequence and queue window ok');

// a Missile Barrage that comes while one is unused is an event of its own, and each cast notes what it went out on
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; s.r = () => 0; s.barEnd = s.t + 15; s.chN = 2; s.chEnd = s.t + 12;
E.press(s, 'ab'); go(s, 1.6);
assert.ok(s.events.some(e => e.kind === 'barlost') && s.st.barLost === 1);
const entry = s.log[s.log.length - 1]; assert.ok(entry.n === 2 && entry.h === 0 && entry.bar === true && entry.ok === false);
console.log('lost barrage noted');

// reaction time: a press queued before Missile Barrage came is judged by what was up when it was pressed, and the
// list waits 0.35 seconds before it wants the missiles
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999; s.r = () => 0.3; s.chN = 1; s.chEnd = s.t + 12;
E.press(s, 'ab'); go(s, 1.3); assert.ok(E.press(s, 'ab').queued); go(s, 0.25);
assert.ok(E.barrage(s), 'the first Arcane Blast landed and brought Missile Barrage');
let last = s.log[s.log.length - 1]; assert.ok(last.id === 'ab' && last.ok === true && last.bar === false, 'the queued Arcane Blast is no slip');
s.st.barLost = 0; go(s, 1.6); assert.ok(s.events.some(e => e.kind === 'barlost' && e.fair === false) && s.st.barLostFair === 0, 'a Barrage overwritten before it could be used is not held against you');
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999; s.r = () => 0.3; s.chN = 1; s.chEnd = s.t + 12;
E.press(s, 'ab'); go(s, 1.51); assert.ok(E.barrage(s) && E.advise(s).id === 'ab', 'just come: not yet on the list');
go(s, 0.35); assert.strictEqual(E.advise(s).id, 'am');
// the same for Heating Up reaching 3 as a cast lands
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999; s.chN = 4; s.chEnd = s.t + 15; s.heatN = 2; s.heatEnd = s.t + 20; s.r = () => 0;
E.press(s, 'scorch'); go(s, 1.51); assert.ok(E.heat(s) === 3 && E.advise(s).id !== 'pyro'); go(s, 0.35); assert.strictEqual(E.advise(s).id, 'pyro');
console.log('reaction time ok');

// Fire Blast almost back: the list waits for it (the sim's 200 ms rule), and a press inside the window is queued until it is back
s = pull(fresh()); s.cd.pom = 999; s.cd.aw = 999; s.chN = 4; s.chEnd = s.t + 15; s.cd.fb = Math.max(s.gcdEnd, s.t) + 0.15;
go(s, Math.max(0, s.gcdEnd - s.t) + 0.01);
let w = E.advise(s); assert.ok(w.id === 'fb' && w.rule === 'fb' && /wait for it/.test(w.why), JSON.stringify(w));
let fbAt = s.cd.fb; assert.ok(E.press(s, 'fb').queued); go(s, 0.2);
let fbCast = s.log[s.log.length - 1]; assert.ok(fbCast.id === 'fb' && fbCast.ok && Math.abs((fbCast.t + s.t0) - fbAt) < 0.03, 'Fire Blast went out as it came back');
s = pull(fresh()); s.cd.pom = 999; s.cd.aw = 999; s.chN = 4; s.chEnd = s.t + 15; s.cd.fb = s.t + 0.45;
assert.strictEqual(E.advise(s).id === 'fb', false, 'over 0.2 seconds away the list goes on');
const tooSoon = E.press(s, 'fb'); assert.ok(!tooSoon.ok && tooSoon.why === 'not ready yet', JSON.stringify(tooSoon));
s = pull(fresh()); s.cd.pom = 999; s.cd.aw = 999; s.chN = 4; s.chEnd = s.t + 15; E.press(s, 'scorch'); go(s, 1.3); s.cd.fb = s.t + 0.35;
assert.ok(E.press(s, 'fb').queued, 'pressed 0.35 seconds before Fire Blast is back, inside a 0.4 second window');
s.queue = null; s.queueWin = 0.2; assert.ok(!E.press(s, 'fb').queued, 'outside a 0.2 second window'); s.queueWin = 0.4; E.press(s, 'fb');
go(s, 0.5); assert.strictEqual(s.log[s.log.length - 1].id, 'fb');
console.log('fire blast wait ok');

// a hard cast pays as it lands: an Arcane Blast begun on 4 stacks that run out during it costs the first stack's price
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999; s.chN = 4; s.chEnd = s.t + 1.2; s.mana = 5000;
assert.strictEqual(E.advise(s).id, 'ab', 'the stacks end within a cast, so start the next ones');
E.press(s, 'ab'); assert.strictEqual(s.mana, 5000, 'nothing taken as it begins'); go(s, 1.4); let mLand = s.mana; go(s, 0.15);
assert.ok(Math.abs((mLand - s.mana) - 182) < 30 && E.charges(s) === 1, 'paid 182 as it landed: ' + (mLand - s.mana));
s = pull(fresh()); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999; s.chN = 3; s.chEnd = s.t + 10; s.mana = 5000;
E.press(s, 'ab'); go(s, 1.4); mLand = s.mana; go(s, 0.15); assert.ok(Math.abs((mLand - s.mana) - 728) < 30 && E.charges(s) === 4, 'the fourth stack at four times: ' + (mLand - s.mana));
console.log('mana as a cast lands ok');

// the third list: Arcane Wrath from 2 stacks, and never the fourth Arcane Blast
s = pull(fresh({ build: 3 })); s.cd.fb = 999; s.cd.pom = 999; s.chN = 2; s.chEnd = s.t + 15; s.cd.aw = s.t - 1;
assert.strictEqual(E.advise(s).id, 'aw'); s.cd.aw = s.t + 99;
let w3 = E.advise(s); assert.ok(w3.id === 'ab' && w3.rule === 'finish' && /3 stacks/.test(w3.why), JSON.stringify(w3));
s.chN = 3; assert.strictEqual(E.advise(s).id, 'scorch', 'at 3 stacks the filler, never the fourth');
assert.ok(E.rules(3, 'none').some(r => /never the fourth/.test(r[1])));
const p4 = E.par({ mode: 'raid', dur: 480, build: 4, race: 'none' }, 20).mean, p3 = E.par({ mode: 'raid', dur: 480, build: 3, race: 'none' }, 20).mean;
console.log('stop at 3 ok: over 8 minutes the list scores ' + Math.round(p4 / 10) * 10 + ', stopping at 3 ' + Math.round(p3 / 10) * 10);

// the list played by the model: every cast agrees with itself, and the scores sit where the sim's do
for (const [mode, dur, lo, hi] of [['raid', 180, 850, 1000], ['dungeon', 120, 450, 650]]) {
  let ok = 0, n = 0; for (let i = 0; i < 20; i++) { const b = E.bot({ mode, dur, seed: 11 + i }); n += b.log.length; ok += b.log.filter(e => e.ok).length; assert.ok(b.over); }
  assert.strictEqual(ok, n);
  const par = E.par({ mode, dur }, 40);
  assert.ok(par.mean > lo && par.mean < hi, mode + ' ' + par.mean);
  console.log(mode, dur + 's', 'the list scores', Math.round(par.mean / 10) * 10);
}
// 16 Dec: Heating Up counts against you only once a Pyroblast could have begun: the third stack seen and the Fire Blast's
// global cooldown over. A Fire Blast while Pyroblast is up is no slip (the sim scores the two orders the same).
s = pull(fresh()); s.cd.aw = 999; s.cd.pom = 999; s.heatN = 2; s.heatEnd = s.t + 20; s.cd.fb = s.t;
const r1 = s.r; s.r = () => 0.99; E.press(s, 'fb'); s.r = r1;
assert.strictEqual(E.heat(s), 3, 'Fire Blast brings the third stack');
const h0 = s.st.heatIdle; go(s, 1.4);
assert.ok(s.st.heatIdle - h0 < 1e-9, 'nothing counts during the Fire Blast\'s global cooldown');
go(s, 1.0);
assert.ok(Math.abs(s.st.heatIdle - h0 - (1.0 - (s.heatFrom - (s.t - 1.0)))) < 0.05 && s.st.heatIdle - h0 > 0.85, 'once free to cast it, waiting counts');
assert.ok(E.press(s, 'pyro').good);
s = pull(fresh()); s.cd.aw = 999; s.cd.pom = 999; s.heatN = 3; s.heatEnd = s.t + 20; s.heatAt = s.t - 1; s.cd.fb = s.t;
assert.strictEqual(E.advise(s).id, 'pyro');
assert.ok(E.press(s, 'fb').good, 'Fire Blast with Pyroblast up is no slip');
const pp = E.par({ mode: 'raid', dur: 180 }, 6);
assert.ok(pp.idle >= 0 && pp.idle < 6, 'the list\'s own idle time comes with its score');
assert.ok(pp.heatIdle < 3, 'the list itself barely waits on Heating Up once the global cooldown is left out');
console.log('heating up from when you were free, Fire Blast first allowed, the list idles', pp.idle.toFixed(1) + 's');
// 16 Dec: the plans with Arcane Wrath after 3 stacks, Scorch from 4 (34) or from 3 (33)
for (const [plan, at3cd] of [[34, 'ab'], [33, 'scorch']]) {
  s = pull(fresh({ build: plan })); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 0; s.barEnd = -99;
  for (let i = 0; i < 2; i++) { s.ccEnd = -99; s.barEnd = -99; E.press(s, 'ab'); go(s, 1.5); }
  s.barEnd = -99;
  assert.strictEqual(E.advise(s).id, 'ab', plan + ': still building at 2 stacks');
  assert.strictEqual(E.barWord(s), 'blast');
  s.ccEnd = -99; E.press(s, 'ab'); go(s, 1.5); s.barEnd = -99;
  assert.strictEqual(E.charges(s), 3);
  assert.strictEqual(E.advise(s).id, 'aw', plan + ': Arcane Wrath at 3 stacks');
  assert.strictEqual(E.barWord(s), 'wrath');
  s.cd.aw = s.t + 30;
  assert.strictEqual(E.advise(s).id, at3cd, plan + ': with Arcane Wrath on cooldown at 3 stacks');
  assert.strictEqual(E.barWord(s), at3cd === 'scorch' ? 'scorch' : 'blast');
  assert.ok(E.rules(plan).some(r => r[0] === 'build' && / 3 stacks/.test(r[1])));
}
assert.deepStrictEqual([E.planOf(4), E.planOf(34), E.planOf(33), E.planOf(2), E.planOf(3), E.planOf(99)], [[4, 4], [3, 4], [3, 3], [2, 4], [2, 3], [4, 4]]);
for (const plan of [34, 33]) assert.ok(E.par({ mode: 'raid', dur: 180, build: plan }, 4).mean > 800, plan + ' plays its fight');
console.log('Arcane Wrath after 3, Scorch from 4 or from 3');
// 16 Dec: with Arcane Wrath ready, an Arcane Blast from the plan's stacks up to the cap is no slip; before them Arcane Wrath is
for (const [plan, n, okAb] of [[2, 2, true], [2, 3, true], [2, 4, false], [34, 3, true], [3, 2, true], [3, 3, false], [4, 3, true]]) {
  s = pull(fresh({ build: plan })); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999;
  for (let i = 0; i < n; i++) { s.ccEnd = -99; s.barEnd = -99; E.press(s, 'ab'); go(s, 1.5); }
  s.ccEnd = -99; s.barEnd = -99; s.cd.aw = 0;
  assert.strictEqual(E.charges(s), n);
  const w = E.advise(s).id, r = E.press(s, 'ab');
  assert.strictEqual(r.good, okAb, 'plan ' + plan + ', ' + n + ' stacks, the list wants ' + w + ': an Arcane Blast ' + (okAb ? 'is fine' : 'is a slip'));
}
s = pull(fresh({ build: 2 })); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999;
s.ccEnd = -99; s.barEnd = -99; E.press(s, 'ab'); go(s, 1.5); s.ccEnd = -99; s.barEnd = -99; s.cd.aw = 0;
assert.strictEqual(E.press(s, 'aw').good, false, 'Arcane Wrath at 1 stack is still a slip with After 2');
console.log('Arcane Wrath anywhere from the plan\'s stacks to the cap');
// 25 Dec: on the default list too, Arcane Wrath from 2 stacks or as they run out is no slip, unless Fire Blast is under a second away
if (E.wrathTooEarly) {      // not on the old preview page
const wrathAt = (n, o = {}) => { const s = pull(fresh({ lock: !!o.lock })); s.cd.fb = s.t + (o.fb || 5); s.cd.pom = 999; s.cd.aw = 0; s.chN = n; s.chEnd = s.t + (o.end || 12); s.barEnd = s.heatEnd = -99; if (o.bar) { s.barEnd = s.t + 9; s.barAt = s.t - 2; } return s; };
for (const [n, o, ok] of [[0, {}, false], [1, {}, false], [2, {}, true], [3, {}, true], [4, {}, true], [2, { fb: 0.8 }, false], [3, { fb: 0.8 }, false], [4, { fb: 0.8 }, true], [2, { end: 1 }, true], [4, { end: 1 }, true], [1, { end: 1 }, false], [3, { bar: 1 }, false], [4, { bar: 1 }, false]]) {
  const s = wrathAt(n, o), r = E.press(s, 'aw'); assert.strictEqual(r.good, ok, 'Arcane Wrath at ' + n + ' ' + JSON.stringify(o));
  assert.strictEqual(E.advise(wrathAt(n, o)).id, o.bar ? 'am' : n < 4 || o.end ? 'ab' : 'aw', 'what the list recommends is unchanged');
}
assert.ok(E.press(wrathAt(2, { lock: true }), 'aw').ok && E.press(wrathAt(1, { lock: true }), 'aw').held && E.press(wrathAt(2, { lock: true, fb: 0.8 }), 'aw').held);
console.log('Arcane Wrath from 2 stacks');
}
// 16 Dec: each wait for Fire Blast, from free to cast until it went, against what pays: a third of a second while building, a
// second in place of a Scorch
s = pull(fresh()); s.cd.aw = 999; s.cd.pom = 999; s.barEnd = -99; s.cd.fb = s.t + 2.1;
s.ccEnd = -99; E.press(s, 'ab'); go(s, 1.5); s.barEnd = -99;       // free at the cast's end; Fire Blast back 0.6 s later
go(s, 0.6); assert.ok(E.press(s, 'fb').good !== undefined);
assert.strictEqual(s.st.holds.length, 1);
assert.ok(s.st.holds[0].h > 0.55 && s.st.holds[0].h < 0.7 && s.st.holds[0].lim === E.HOLD_AB, 'a 0.6 s wait while building, against a third of a second');
assert.ok(s.events.some(e => e.kind === 'holdlong'), 'and said to be too long');
s = pull(fresh()); s.cd.aw = 999; s.cd.pom = 999;
for (let i = 0; i < 4; i++) { s.ccEnd = -99; s.barEnd = -99; s.cd.fb = 999; E.press(s, 'ab'); go(s, 1.5); }
s.barEnd = -99; s.cd.fb = s.t + 0.7; go(s, 0.8); E.press(s, 'fb');
assert.strictEqual(E.charges(s), 4);
assert.ok(s.st.holds.length === 1 && s.st.holds[0].lim === E.HOLD_SCORCH && !s.events.some(e => e.kind === 'holdlong'), 'a 0.7 s wait at 4 stacks, in place of a Scorch, is fine');
s = pull(fresh()); s.cd.aw = 999; s.cd.pom = 999; s.cd.fb = s.t; go(s, 0.5); E.press(s, 'fb');
assert.ok(s.st.fbIdle > 0.4, 'a slow press after it came back is Fire Blast sitting ready');
assert.strictEqual(s.st.holds.length, 0, 'Fire Blast already back when free is no wait for it');
const bh = E.bot({ mode: 'raid', dur: 180, seed: 5 });
assert.ok(bh.st.holds.length > 0 && bh.st.holds.every(x => x.h <= x.lim + 1e-9), 'the list itself waits, never too long');
console.log('waits for Fire Blast measured: the list waits', bh.st.holds.length, 'times, the longest', Math.max(...bh.st.holds.map(x => x.h)).toFixed(2) + 's');
// 23 Dec: a Fire Blast pressed early into the spell queue is judged by the wait it cost. Pressed 0.35 s out during a cast that ends
// after it is back, there is no wait at all, and it used to be a slip
if (E.FILLERS) {
  for (const [back, ok] of [[1.45, true], [1.75, true], [1.85, false]]) {
    s = pull(fresh()); s.cd.aw = 999; s.cd.pom = 999; s.ccEnd = -99; s.barEnd = -99;
    const t0 = s.t; s.cd.fb = t0 + back; E.press(s, 'ab');
    const end = s.cast.end;
    go(s, Math.max(back, end - t0) - 0.39); assert.ok(E.press(s, 'fb').queued, 'queued');
    s.r = () => 0.99; go(s, 0.5);
    const e = s.log[s.log.length - 1];
    assert.strictEqual(e.id, 'fb'); assert.strictEqual(e.ok, ok, 'Fire Blast back ' + (t0 + back - end).toFixed(2) + ' s after the cast: ' + (ok ? 'fine' : 'a slip'));
    if (!ok) assert.ok(/^you waited 0\.\d+ seconds for Fire Blast/.test(e.why), e.why);
  }
  console.log('a Fire Blast queued early is judged by the wait it cost');
}
// 16 Dec: Arcane Wrath back inside the spell queue counts as ready, as the sim queues it: at 4 stacks, Arcane Wrath, not Scorch
for (const [awBack, want] of [[0.15, 'aw'], [0.5, 'scorch']]) {
  s = pull(fresh({ build: 2, queue: 0.2 })); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999;
  for (let i = 0; i < 4; i++) { s.ccEnd = -99; s.barEnd = -99; E.press(s, 'ab'); go(s, 1.5); }
  s.ccEnd = -99; s.barEnd = -99; s.cd.aw = s.t + awBack;
  assert.strictEqual(E.charges(s), 4);
  assert.strictEqual(E.advise(s).id, want, 'Arcane Wrath back in ' + awBack + ' s at 4 stacks');
  if (want === 'aw') {
    const r = E.press(s, 'aw');
    assert.ok(r.queued, 'it queues');
    go(s, 0.3);
    assert.strictEqual(s.log[s.log.length - 1].id, 'aw');
    assert.ok(s.log[s.log.length - 1].ok, 'and is no slip when it goes');
    s = pull(fresh({ build: 2, queue: 0.2 })); s.cd.fb = 999; s.cd.pom = 999; s.cd.aw = 999;
    for (let i = 0; i < 4; i++) { s.ccEnd = -99; s.barEnd = -99; E.press(s, 'ab'); go(s, 1.5); }
    s.ccEnd = -99; s.barEnd = -99; s.cd.aw = s.t + awBack;
    assert.ok(E.press(s, 'scorch').good, 'a Scorch there is no slip either');
    assert.strictEqual(E.press(s, 'ab').ok, false);
  }
}
console.log('Arcane Wrath inside the spell queue counts as ready');
// 16 Dec: Evocation at 8% with a Missile Barrage spent first; the low band (20% and under with Evocation ready) takes Arcane
// Blast or a cheaper cast alike and lets Fire Blast be waited for up to a second; a press refused for mana is told
assert.strictEqual(E.EVO_AT, 0.08); assert.strictEqual(E.MANA_WARN, 0.2);
s = pull(fresh({ race: 'none' })); s.cd.fb = 999; s.cd.aw = 999; s.cd.pom = 999; s.mana = 0.09 * s.P.maxMana;
assert.notStrictEqual(E.advise(s).id, 'evo', 'at 9% not yet');
s.mana = 0.07 * s.P.maxMana; assert.strictEqual(E.advise(s).id, 'evo', 'at 7% Evocation');
s.barEnd = s.t + 15; s.barAt = s.t - 1; assert.strictEqual(E.advise(s).id, 'am', 'a Missile Barrage first');
assert.ok(/then Evocation/.test(E.advise(s).why));
s = pull(fresh({ race: 'none' })); s.cd.fb = 999; s.cd.aw = 999; s.cd.pom = 999; s.mana = 0.15 * s.P.maxMana;
assert.strictEqual(E.advise(s).id, 'ab');
assert.ok(E.press(s, 'scorch').good, 'at 15% with Evocation ready a Scorch in place of Arcane Blast is fine');
s = pull(fresh({ race: 'none' })); s.cd.fb = 999; s.cd.aw = 999; s.cd.pom = 999; s.mana = 0.4 * s.P.maxMana;
assert.ok(!E.press(s, 'scorch').good, 'at 40% it is a slip');
s = pull(fresh({ race: 'none' })); s.cd.fb = 999; s.cd.aw = 999; s.cd.pom = 999; s.mana = 0.15 * s.P.maxMana; s.cd.evo = s.t + 60;
assert.ok(!E.press(s, 'scorch').good, 'with Evocation on cooldown the band does not apply');
s = pull(fresh({ race: 'none' })); s.cd.aw = 999; s.cd.pom = 999; s.mana = 0.15 * s.P.maxMana; s.cd.fb = s.t + 0.7; s.barEnd = -99;
go(s, 0.75); E.press(s, 'fb');
assert.strictEqual(s.st.holds.length, 1); assert.strictEqual(s.st.holds[0].lim, E.HOLD_SCORCH, 'in the band a wait for Fire Blast is judged against a second');
s = pull(fresh({ race: 'none' })); s.cd.fb = 999; s.mana = 100; const r0 = E.press(s, 'ab');
assert.ok(!r0.ok && r0.why === 'not enough mana' && s.events.some(e => e.kind === 'nomana' && e.id === 'ab'), 'a refused press is an event');
s = pull(fresh({ race: 'none' })); s.cd.fb = 999; s.cd.aw = 999; s.cd.pom = 999; s.ccEnd = -99; s.r = () => 0.99; s.mana = costOfAb2(s);   // no Clearcasting to make it free
function costOfAb2(st) { return E.costOf(st, 'ab') + 150; }
E.press(s, 'ab'); go(s, s.cast.end - s.t - 0.1); assert.ok(E.press(s, 'ab').queued, 'queued with mana for it at the press');
go(s, 0.3); assert.ok(s.events.some(e => e.kind === 'nomana'), 'refused as it begins, once the first has paid, and told');
console.log('Evocation at 8% with Missile Barrage first, the low band, and refusals told');
// 23 Dec: Rank 1 Fireball or Scorch as the filler. Asked for nothing, the model keeps Scorch; the page starts on Rank 1 Fireball (the preview page has Scorch alone)
if (E.FILLERS) {
  s = pull(fresh({ filler: 'fball', race: 'windshaper' })); s.cd.fb = 999; s.cd.aw = 999; s.chN = 4; s.chEnd = s.t + 12;
  assert.strictEqual(E.advise(s).id, 'fball'); assert.strictEqual(E.advise(s).rule, 'scorch'); assert.strictEqual(E.barWord(s), 'fball');
  assert.strictEqual(E.costOf(s, 'fball'), 30); assert.ok(E.castTime(s, 'fball') < E.gcdOf(s), 'the global cooldown outlasts the cast');
  assert.ok(E.press(s, 'fball').good); assert.strictEqual(E.press(s, 'fball').ok, false, 'no second one until the global cooldown is nearly over');
  assert.strictEqual(E.rules(4, 'gnome', 'fball').pop()[1], 'Rank 1 Fireball as the filler'); assert.strictEqual(E.rules(4, 'gnome').pop()[1], 'Scorch as the filler');
  // a crit gives one Heating Up, and about one cast in five brings Missile Barrage; Scorch brings none
  {
    const seen = { fball: [0, 0], scorch: [0, 0] };
    for (const id of ['fball', 'scorch']) for (let i = 0; i < 1500; i++) {
      s = pull(fresh({ filler: id, seed: i + 1 })); s.cd.fb = 999; s.barEnd = -99; s.heatN = 0; s.heatEnd = -99; E.press(s, id); go(s, 1.6);
      if (E.barrage(s)) seen[id][0]++; if (E.heat(s) === 1) seen[id][1]++;
    }
    assert.ok(Math.abs(seen.fball[0] / 1500 - 0.2) < 0.04 && seen.scorch[0] === 0, 'Missile Barrage: ' + JSON.stringify(seen));
    assert.ok(seen.fball[1] > 200 && seen.scorch[1] > 200, 'Heating Up from crits: ' + JSON.stringify(seen));
  }
  // against the sim: level over 2 minutes with every mana buff, well ahead over 8, and further ahead with little mana
  {
    const P = (filler, dur, group) => E.par({ mode: 'raid', group, dur, build: 33, race: 'windshaper', filler }, 120).mean;
    assert.ok(Math.abs(P('fball', 126, 'full') / P('scorch', 126, 'full') - 1) < 0.03);
    assert.ok(P('fball', 480, 'full') > 1.02 * P('scorch', 480, 'full')); assert.ok(P('fball', 300, 'little') > 1.1 * P('scorch', 300, 'little'));
  }
  console.log('Rank 1 Fireball or Scorch as the filler');
}
const b = E.bot({ mode: 'raid', dur: 180, seed: 5 });
console.log('opener:', b.log.slice(0, 6).map(e => e.id).join(' '));
console.log('all trainer checks passed');
