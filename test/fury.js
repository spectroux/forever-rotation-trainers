// Checks for the Fury warrior trainer's model. Run by npm test, or alone: node test/fury.js trainers/fury.html
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(process.argv[2], 'utf8'), src = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1], mod = { exports: {} };
new Function('module', src)(mod);
const E = mod.exports, S = E.SPELLS;
assert.ok(!/\b(document|window)\.|localStorage/.test(src), 'the engine has no page code in it');
for (const c of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new Function('module', 'window', 'document', c[1]);
assert.ok(/href="https:\/\/github\.com\/wowsims\/forever"/.test(html), 'the page links to WoWSims');
const go = (s, d) => E.advance(s, s.t + d), near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
// A fight a second in, free to cast. Rolls are luck unless a list is given: 0.5 is a glance for a white swing and a plain hit for a
// strike, with no Unbridled Wrath and no Windfury; 0.95 is a crit for a white swing.
function fight(o = {}) {
  const s = E.create({ level: o.level || 'core', wf: o.wf, dur: o.dur || 400, seed: 3, macro: o.macro, queue: o.queue });
  let rolls = (o.rolls || []).slice();
  s.r = () => rolls.length ? rolls.shift() : (o.luck == null ? 0.5 : o.luck);
  s.rolls = list => { rolls = list.slice(); };
  E.advance(s, 1);
  s.gcdEnd = s.t; s.rsN = 0; s.brLeft = 0; s.flurry = 0; s.hs = false;
  s.sw.mh = s.t + (o.mh == null ? 2 : o.mh); s.sw.oh = s.t + (o.oh == null ? 1.2 : o.oh);
  const cd = (id, v, d) => { s.cd[id] = s.t + (v == null ? d : v); };
  cd('bt', o.bt, 0); cd('ww', o.ww, 0); cd('dw', o.dw, 100); cd('rs', o.rs, 10); cd('zr', o.zr, 20); cd('br', o.br, 30); cd('pot', o.pot, 60); cd('ss', o.ss, 10); cd('op', o.op, 0);
  s.rage = o.rage == null ? 60 : o.rage;
  if (o.stance) s.stance = o.stance;
  if (o.window) { s.opOpen = true; s.opEnd = s.t + o.window; s.opAt = s.t - 1; }
  if (o.rend) { s.rendEnd = s.t + o.rend; s.rendNext = s.t + 1; }
  if (o.left != null) s.dur = s.t - s.t0 + o.left;
  if (o.exec) s.dur = (s.t - s.t0) / 0.9;
  if (o.shout != null) s.shoutEnd = s.t + o.shout;
  s.log.length = 0; s.events.length = 0;
  return s;
}
const lastLog = s => s.log[s.log.length - 1], want = o => E.advise(fight(o)).gcd;
const pressed = (o, id) => { const s = fight(o); const r = E.press(s, id); assert.ok(r.ok, id + ': ' + r.why); return lastLog(s); };
let s, e;

// the list, in order
assert.deepStrictEqual(E.rules('core').map(r => r[0]), ['dw', 'ww', 'ex', 'bt', 'hs', 'pot', 'rs', 'br', 'zr', 'shout']);
assert.deepStrictEqual(E.rules('ham').map(r => r[0]), ['dw', 'ww', 'ex', 'bt', 'hs', 'ham', 'pot', 'rs', 'br', 'zr', 'shout']);
assert.deepStrictEqual(E.rules('ham', false).map(r => r[0]), E.rules('core').map(r => r[0]), 'no totem, no Hamstring');
assert.deepStrictEqual(E.rules('full').map(r => r[0]), ['dw', 'op', 'ss', 'ww', 'ex', 'bt', 'hs', 'rend', 'zs', 'ham', 'pot', 'rs', 'br', 'zr', 'shout']);
assert.strictEqual(want({}), 'ww', 'Whirlwind first');
assert.strictEqual(want({ ww: 5 }), 'bt');
assert.strictEqual(want({ ww: 5, bt: 3, rs: 0 }), 'rs', 'Reckless Swings in a gap');
assert.strictEqual(want({ ww: 5, bt: 3, zr: 0 }), 'zr', 'Berserker Rage in a gap');
assert.strictEqual(want({ ww: 5, bt: 1, zr: 0 }), 'wait', 'no Berserker Rage with Bloodthirst under a global cooldown away');
assert.strictEqual(want({ rage: 20 }), 'wait', 'under 25 rage there is nothing to cast');
assert.strictEqual(want({ rage: 27, bt: 0, ww: 0 }), 'ww');
assert.strictEqual(want({ dw: 0, left: 29 }), 'dw', 'Death Wish for the last 30 seconds');
assert.strictEqual(want({ dw: 0, left: 100 }), 'ww', 'and held until then');
assert.strictEqual(want({ dw: 0, left: 211 }), 'dw', 'a long fight has room for one 3 minutes before');
assert.strictEqual(want({ exec: true, ww: 4, rage: 30 }), 'ex');
assert.strictEqual(want({ exec: true, rage: 40 }), 'ww', 'Whirlwind is still above Execute');
assert.strictEqual(want({ ww: 5, bt: 3, shout: 8 }), 'shout');
assert.strictEqual(want({ ww: 5, bt: 3, shout: 40 }), 'wait');
assert.strictEqual(want({ level: 'ham', ww: 5, bt: 3 }), 'ham');
assert.strictEqual(want({ level: 'ham', wf: false, ww: 5, bt: 3 }), 'wait', 'no totem, no Hamstring');
assert.strictEqual(want({ level: 'ham', ww: 5, bt: 1 }), 'wait', 'Hamstring only with both strikes a global cooldown away');
assert.strictEqual(want({ level: 'ham', ww: 5, bt: 3, exec: true, rage: 5 }), 'wait', 'no Hamstring under 20%');
console.log('the list ok');

// rage: by weapon speed, doubled on a crit; Heroic Strike takes the swing's place; the cap; a stance swap
s = fight({ rage: 0, mh: 0.5, oh: 9 }); go(s, 0.6);
assert.ok(near(s.rage, 3.46 * 2.8), 'a main-hand glance: ' + s.rage);
s = fight({ rage: 0, mh: 0.5, oh: 9, luck: 0.95 }); go(s, 0.6);
assert.ok(near(s.rage, 2 * 3.46 * 2.8), 'a main-hand crit doubles it: ' + s.rage);
assert.strictEqual(s.flurry, 3, 'and starts Flurry');
s = fight({ rage: 0, mh: 9, oh: 0.5 }); go(s, 0.6);
assert.ok(near(s.rage, 3.46 * 1.5 * 0.75), 'an off-hand swing: ' + s.rage);
s = fight({ rage: 0, mh: 0.5, oh: 9, luck: 0.1 }); go(s, 0.6);
assert.strictEqual(s.rage, 0, 'a miss gives nothing');
s = fight({ rage: 50, mh: 0.5, oh: 9 }); assert.ok(E.press(s, 'hs').ok); assert.ok(s.hs); go(s, 0.6);
assert.ok(near(s.rage, 38) && !s.hs && s.st.hsSwings === 1, 'Heroic Strike: 12 spent at the swing and no rage from it: ' + s.rage);
s = fight({ rage: 50, mh: 0.5, oh: 9 }); E.press(s, 'hs'); s.rage = 8; go(s, 0.6);
assert.ok(!s.hs && s.st.hsDrop === 1 && near(s.rage, 8 + 3.46 * 2.8), 'under 12 rage at the swing the queue drops and the swing is a plain one');
s = fight({ rage: 5 }); assert.ok(!E.press(s, 'hs').ok && !s.hs, 'no queue without the rage');
s = fight({ rage: 95, mh: 0.5, oh: 9, luck: 0.95 }); go(s, 0.6);
assert.ok(s.rage === 100 && near(s.st.cap, 95 + 2 * 3.46 * 2.8 - 100), 'the bar stops at 100 and the rest is counted as spilt');
s = fight({ level: 'full', rage: 60, window: 4 }); assert.ok(E.press(s, 'bs').ok);
assert.ok(s.stance === 'battle' && s.rage === 25 && s.st.stanceLost === 35, 'a stance swap keeps 25');
assert.ok(!E.press(s, 'zs').ok, 'and stances share a second of cooldown');
s = fight({ rage: 0, mh: 9, oh: 9 }); go(s, 4.1); assert.ok(near(s.rage, 1.5), 'Anger Management: ' + s.rage);
s = fight({ rage: 0, br: 0, mh: 20, oh: 20 }); E.press(s, 'br'); go(s, 10.5); assert.ok(near(s.rage, 10 + 10 + 1.5 * 2), 'Bloodrage: 10 now and 10 over 10 seconds: ' + s.rage);
s = fight({ rage: 0, rs: 0, mh: 0.5, oh: 0.7 }); E.press(s, 'rs'); go(s, 1);
assert.ok(s.rsN === 2 && near(s.rage, 3.46 * 2.8 + 3.46 * 1.5 * 0.75 + 10), 'Reckless Swings: 5 more from each swing: ' + s.rage);
console.log('rage ok');

// swings, Flurry and Windfury
s = fight({ mh: 1, oh: 9, luck: 0.95, rage: 0 }); go(s, 1.01);
assert.ok(near(s.sw.mh - s.t, 2.8 / 1.3 - 0.01, 0.02), 'after a crit the next swing comes 30% sooner');
s = fight({ mh: 2, oh: 9, rage: 40, bt: 0, ww: 9 }); s.rolls([0.2]); E.press(s, 'bt');
assert.ok(s.flurry === 3 && near(s.sw.mh - s.t, 2 / 1.3), 'a Bloodthirst crit speeds the swing under way');
s = fight({ mh: 0.5, oh: 9, rage: 0, rolls: [] }); s.rolls([0.5, 0.5, 0.5, 0.1, 0.5, 0.5]); go(s, 0.6);   // glance, spread, no UW, Windfury, its roll (a hit), its spread
assert.ok(s.st.wfProcs === 1 && near(s.rage, 2 * 3.46 * 2.8) && s.dmg.wf > 0, 'Windfury: one more main-hand swing, with its rage: ' + s.rage);
s = fight({ wf: false, mh: 0.5, oh: 9, rage: 0 }); s.rolls([0.5, 0.5, 0.5, 0.1, 0.5, 0.5]); go(s, 0.6);
assert.ok(s.st.wfProcs === 0 && !s.dmg.wf, 'no totem, no Windfury');
s = fight({ mh: 9, oh: 0.5, rage: 0 }); s.rolls([0.5, 0.5, 0.5, 0.1]); go(s, 0.6); assert.strictEqual(s.st.wfProcs, 0, 'never from the off hand');
let wf = 0, land = 0;
for (let i = 0; i < 20; i++) { const b = E.bot({ level: 'core', dur: 180, seed: 40 + i }); wf += b.st.wfProcs; land += b.events.filter(x => (x.kind === 'swing' && x.id === 'mh' && x.n !== 'miss' && x.n !== 'dodge') || (x.kind === 'hsland' && x.id !== 'dodge')).length + b.log.filter(x => x.id === 'bt' || x.id === 'ww' || x.id === 'ex').length * 0.945; }
assert.ok(Math.abs(wf / land - 0.2) < 0.02, 'one main-hand hit in five: ' + (wf / land).toFixed(3));
console.log('swings, Flurry and Windfury ok');

// strikes
s = fight({ rage: 70, exec: true, ww: 5 }); s.rolls([0.5]); E.press(s, 'ex');
assert.ok(s.rage === 0 && near(s.dmg.ex, (600 + 15 * 60) * 0.856 * 1.1, 1), 'Execute burns the bar: ' + s.dmg.ex);
s = fight({ rage: 70, ww: 5 }); assert.ok(!E.press(s, 'ex').ok && s.st.refused === 1, 'and only under 20%');
s = fight({ rage: 20, ww: 5 }); assert.ok(!E.press(s, 'bt').ok && s.events.some(x => x.kind === 'refused'), 'not enough rage is refused and told');
s = fight({ rage: 60, ww: 5 }); s.rolls([0.02]); E.press(s, 'bt');
assert.ok(near(s.rage, 60 - 30 + 24) && E.opUp(s), 'a dodged strike gives 80% back and opens an Overpower window');
s = fight({ rage: 60 }); E.press(s, 'ww'); assert.ok(near(E.cdLeft(s, 'ww'), 8) && near(E.gcdLeft(s, 'ww'), 1.5) && s.rage === 35);
s = fight({ rage: 60, queue: 0.4 }); E.press(s, 'ww'); go(s, 1.2); let r = E.press(s, 'bt');
assert.ok(r.queued && s.log.length === 1, 'a press in the last 0.4 seconds of the global cooldown is queued'); go(s, 0.31);
assert.ok(s.log.length === 2 && lastLog(s).id === 'bt' && near(E.cdLeft(s, 'bt'), 6, 0.05), 'and goes as it ends');
s = fight({ rage: 60 }); E.press(s, 'ww'); go(s, 0.5); assert.ok(!E.press(s, 'bt').ok, 'earlier than that it is not ready');
s = fight({ rage: 60, dw: 0 }); E.press(s, 'dw'); const d0 = s.total; s.rolls([0.5, 0.5]); s.cd.bt = s.t; s.gcdEnd = s.t; E.press(s, 'bt');
assert.ok(near(s.total - d0, 655 * 1.1 * 1.2, 1), 'Death Wish: a fifth more');
console.log('strikes ok');

// ties and slips
assert.ok(pressed({}, 'bt').ok, 'Bloodthirst or Whirlwind first: the same');
assert.ok(pressed({ exec: true, rage: 40 }, 'ex').ok, 'Execute or Whirlwind first: the same');
e = pressed({ exec: true, rage: 40, ww: 5 }, 'bt'); assert.ok(!e.ok && e.slip === 'btexec');
assert.ok(pressed({ rage: 45 }, 'hs').ok && pressed({ rage: 32 }, 'hs').ok, 'Heroic Strike from 30 rage is fine');
e = pressed({ rage: 22 }, 'hs'); assert.ok(!e.ok && e.slip === 'hslow');
e = pressed({ rage: 80, exec: true }, 'hs'); assert.ok(!e.ok && e.slip === 'hsexec');
e = pressed({ rage: 50, rs: 0 }, 'rs'); assert.ok(!e.ok && e.slip === 'filler' && e.want === 'ww', 'a filler with a strike ready');
assert.ok(pressed({ rage: 20, rs: 0 }, 'rs').ok, 'Reckless Swings while short of rage');
e = pressed({ level: 'ham', ww: 5, bt: 1 }, 'ham'); assert.ok(!e.ok && e.slip === 'hamdelay');
assert.ok(pressed({ level: 'ham', ww: 5, bt: 3 }, 'ham').ok);
e = pressed({ level: 'ham', wf: false, ww: 5, bt: 3 }, 'ham'); assert.ok(!e.ok && e.slip === 'hamnowf');
assert.ok(!E.press(fight({ level: 'core', ww: 5, bt: 3 }), 'ham').ok, 'Hamstring is not in the core rotation');
assert.ok(pressed({ rage: 25, pot: 0 }, 'pot').ok); e = pressed({ rage: 70, pot: 0 }, 'pot'); assert.ok(!e.ok && e.slip === 'potcap');
assert.ok(pressed({ rage: 50, br: 0 }, 'br').ok); e = pressed({ rage: 95, br: 0 }, 'br'); assert.ok(!e.ok && e.slip === 'brcap');
e = pressed({ ww: 5, bt: 3, shout: 90 }, 'shout'); assert.ok(!e.ok && e.slip === 'shoutearly');
assert.ok(pressed({ ww: 5, bt: 3, shout: 8 }, 'shout').ok);
assert.ok(pressed({ dw: 0, left: 29 }, 'ww').ok && pressed({ dw: 0, left: 29 }, 'dw').ok, 'Death Wish or the strike first');
assert.ok(pressed({ dw: 0, left: 300 }, 'dw').ok, 'early is fine where it will be back for the end');
e = pressed({ dw: 0, left: 120 }, 'dw'); assert.ok(!e.ok && e.slip === 'dwearly', 'Death Wish that cannot be back for the last 30 seconds');
console.log('ties and slips ok');

// the stance dance
assert.strictEqual(want({ level: 'full', window: 4, rage: 35 }), 'bs', 'an Overpower window at 40 rage or less: Battle Stance');
assert.strictEqual(E.advise(fight({ level: 'full', window: 4, rage: 35 })).rule, 'op');
assert.strictEqual(want({ level: 'full', window: 4, rage: 60 }), 'ww', 'above 40 the rage is spent first');
assert.strictEqual(want({ level: 'full', window: 4, rage: 35, stance: 'battle' }), 'op');
assert.strictEqual(want({ level: 'full', rage: 30, ww: 5, bt: 3, rend: 15 }), 'ham', 'nothing to dance for');
assert.strictEqual(want({ level: 'full', rage: 30, ww: 5, bt: 3 }), 'bs', 'Rend is off: Battle Stance');
assert.strictEqual(E.advise(fight({ level: 'full', rage: 30, ww: 5, bt: 3 })).rule, 'rend');
assert.strictEqual(want({ level: 'full', rage: 30, ww: 5, bt: 3, rend: 15, ss: 0 }), 'bs');
assert.strictEqual(E.advise(fight({ level: 'full', rage: 30, ww: 5, bt: 3, rend: 15, ss: 0 })).rule, 'ss');
assert.strictEqual(want({ level: 'full', rage: 30, ww: 5, bt: 1, rend: 15, ss: 0 }), 'wait', 'no Spearing Strike with Bloodthirst a second away');
assert.strictEqual(want({ level: 'full', rage: 20, ww: 5, bt: 3, rend: 15, stance: 'battle' }), 'zs', 'and back');
// with a macro the key swaps first and casts on the next press
s = fight({ level: 'full', window: 4, rage: 35, rend: 15 }); assert.ok(E.press(s, 'op').ok);
assert.ok(s.stance === 'battle' && s.rage === 25 && lastLog(s).id === 'bs' && lastLog(s).ok && !s.dmg.op, 'the first press is the swap');
s.rolls([0.5, 0.5]); assert.ok(E.press(s, 'op').ok); assert.ok(s.dmg.op > 0 && s.rage === 20 && !E.opUp(s) && lastLog(s).ok && s.st.opUsed === 1, 'the second is Overpower');
go(s, 1.1); assert.strictEqual(E.advise(s).gcd, 'zs'); assert.ok(E.press(s, 'ww').ok && s.stance === 'zerk' && lastLog(s).id === 'zs' && lastLog(s).ok, 'Whirlwind\'s key swaps back');
s = fight({ level: 'full', window: 4, rage: 35, macro: false }); assert.ok(!E.press(s, 'op').ok && s.st.refused === 1 && s.stance === 'zerk', 'without the macro Overpower in Berserker Stance is refused');
e = pressed({ level: 'full', window: 4, rage: 70 }, 'bs'); assert.ok(!e.ok && e.slip === 'bsrage', 'a swap at 70 rage throws 45 away');
assert.ok(pressed({ level: 'full', window: 4, rage: 48 }, 'bs').ok, 'up to 50 is let through');
e = pressed({ level: 'full', rage: 30, ww: 5, bt: 3, rend: 15 }, 'bs'); assert.ok(!e.ok && e.slip === 'bsnothing');
assert.ok(pressed({ level: 'full', rage: 25, ww: 5, bt: 3, rend: 15 }, 'bs').ok && pressed({ level: 'full', rage: 25, ww: 5, bt: 3, rend: 15 }, 'op').ok, 'with no rage to lose, a swap for nothing is let go');
e = pressed({ level: 'full', window: 4, rage: 20, stance: 'battle' }, 'zs'); assert.ok(!e.ok && e.slip === 'zsearly');
s = fight({ level: 'full', rage: 30, ww: 5, bt: 3 }); E.press(s, 'rend'); s.rolls([0.5]); E.press(s, 'rend');
assert.ok(E.rendUp(s) && s.rage === 15, 'Rend'); const before = s.total; s.sw.mh = s.sw.oh = s.t + 99; go(s, 21.5);
assert.ok(near(s.total - before, 7 * 97 * 1.1, 1) && !E.rendUp(s), 'seven ticks over 21 seconds');
s = fight({ level: 'full', rage: 10, ww: 5, bt: 3, rend: 15, ss: 0 }); E.press(s, 'ss'); s.rolls([0.5, 0.5]); E.press(s, 'ss');
assert.ok(near(s.rage, 25) && s.dmg.ss > 0 && near(E.cdLeft(s, 'ss'), 15), 'Spearing Strike gives 15 rage');
s = fight({ level: 'full', window: 1, rage: 35, ww: 5, bt: 5, rend: 15 }); go(s, 1.1);
assert.ok(!E.opUp(s) && s.st.opLost === 1, 'a window that runs out is counted');
// one key swaps stance, whichever way
s = fight({ level: 'full', window: 4, rage: 35, rend: 15 }); assert.ok(E.press(s, 'st').ok && s.stance === 'battle' && lastLog(s).id === 'bs' && lastLog(s).ok, 'the swap key goes to Battle Stance');
go(s, 1.1); s.opOpen = false; assert.ok(E.press(s, 'st').ok && s.stance === 'zerk' && lastLog(s).id === 'zs', 'and back');
assert.ok(E.ORDER.includes('st') && !E.ORDER.includes('bs') && !E.ORDER.includes('zs') && !E.press(fight({ level: 'core' }), 'st').ok, 'one stance key on the page, and none without the dance');
// a macro that swaps and casts in the same press
s = fight({ level: 'full', window: 4, rage: 35, rend: 15, macro: 'one' }); s.rolls([0.5, 0.5]); assert.ok(E.press(s, 'op').ok);
assert.ok(s.stance === 'battle' && s.dmg.op > 0 && s.rage === 20 && s.log.length === 2 && s.log[0].id === 'bs' && s.log[1].id === 'op' && s.log.every(x => x.ok), 'one press: Battle Stance and Overpower');
go(s, 1.6); s.cd.ww = s.t; s.rage = 40; assert.ok(E.press(s, 'ww').ok && s.stance === 'zerk' && s.dmg.ww > 0, 'and Whirlwind\'s key swaps back and casts');
console.log('the stance dance ok');

// the page as it opens: another warrior keeps Battle Shout up, and the macros do the swapping
assert.deepStrictEqual(E.rules('full', true, false).map(r => r[0]), E.rules('full').map(r => r[0]).filter(id => id !== 'shout'));
s = E.create({ level: 'full', dur: 480, seed: 4, shout: false }); assert.ok(!E.press(s, 'shout').ok); E.advance(s, 400); assert.ok(s.shoutEnd > s.t && s.st.shoutGap === 0, 'Battle Shout never runs out');
for (let i = 0; i < 6; i++) { const b = E.bot({ level: 'full', dur: 480, seed: 60 + i, shout: false }); assert.ok(b.log.every(x => x.ok && x.id !== 'shout'), 'and the list never asks for it'); }
assert.ok(Math.abs(E.par({ level: 'full', dur: 180, shout: false }, 60).dps / 1026 - 1) < 0.05, 'the sim: 1,026 with another warrior\'s');
// from Battle Stance, Whirlwind's key always leads back, on cooldown, in a global cooldown or short of rage, and is no slip when there is nothing to stay for
for (const macro of ['two', 'one']) for (const o of [{ ww: 6 }, { rage: 5 }, { ww: 6, bt: 3, rage: 0 }]) for (const gcd of [0, 1.4]) {
  s = fight(Object.assign({ level: 'full', stance: 'battle', rend: 15, macro }, o)); s.gcdEnd = s.t + gcd; E.press(s, 'ww');
  assert.ok(s.stance === 'zerk' && s.log[0].id === 'zs' && s.log[0].by === 'ww' && s.log[0].ok, 'Whirlwind\'s key leads back: ' + JSON.stringify([macro, o, gcd]));
}
assert.ok(pressed({ level: 'full', stance: 'battle', rage: 40, bt: 3 }, 'ww').ok, 'Whirlwind ready: swapping back for it before Rend is no slip');
s = fight({ level: 'full', rage: 60, ww: 5, bt: 3, rend: 15 }); E.press(s, 'op'); assert.ok(lastLog(s).id === 'bs' && lastLog(s).by === 'op' && lastLog(s).slip === 'bsnothing', 'a swap knows whose macro made it');
console.log('the page\'s own setup ok');

// the list played by itself never slips by its own judging, and lands near the sim
const SIM = { core: [939, 931], ham: [966, 946], full: [1026, 1007] }, got = {};      // client 1.0.125, 22 Dec 2026, Reckless Swings on a 1.5 s global cooldown
for (const level of ['core', 'ham', 'full']) {
  for (let i = 0; i < 12; i++) { const b = E.bot({ level, dur: 180, seed: 900 + i }); const bad = b.log.filter(x => !x.ok); assert.strictEqual(bad.length, 0, level + ': ' + JSON.stringify(bad[0])); assert.ok(b.over); }
  got[level] = [180, 300].map(dur => E.par({ level, dur }, 60).dps);
  got[level].forEach((v, i) => assert.ok(Math.abs(v / SIM[level][i] - 1) < 0.05, level + ' ' + v.toFixed(0) + ' against the sim\'s ' + SIM[level][i]));
}
const r10 = v => Math.round(v / 10) * 10;
console.log('the list scores, 3 and 5 minutes: core ' + got.core.map(r10).join(' and ') + ' (the sim: 939, 931), with Hamstring ' + got.ham.map(r10).join(' and ') + ' (966, 946), with the stance dance ' + got.full.map(r10).join(' and ') + ' (1026, 1007)');
const cost = (level, o) => 100 * (E.par(Object.assign({ level, dur: 180 }, o), 60).dps / got[level][0] - 1), f1 = v => (v < 0 ? '' : '+') + v.toFixed(0) + '%';
const C = { hs: cost('core', { without: { hs: 1 } }), ex: cost('core', { without: { ex: 1 } }), ww: cost('core', { without: { ww: 1 } }), bt: cost('core', { without: { bt: 1 } }), rs: cost('core', { without: { rs: 1 } }),
            hs15: cost('core', { without: { hsAt: 15 } }), wf: cost('core', { wf: false }), op: cost('full', { without: { op: 1 } }), rend: cost('full', { without: { rend: 1 } }), ham: cost('full', { without: { ham: 1 } }) };
const band = (v, lo, hi, what) => assert.ok(v >= lo && v <= hi, what + ' ' + v.toFixed(1));
band(C.hs, -11, -6, 'no Heroic Strike'); band(C.ex, -11, -6, 'no Execute'); band(C.ww, -12, -7, 'no Whirlwind'); band(C.bt, -14, -8, 'no Bloodthirst'); band(C.rs, -4, -1, 'no Reckless Swings');
band(C.hs15, -5, -0.5, 'Heroic Strike from 15'); band(C.wf, -19, -11, 'no totem'); band(C.op, -9, -3, 'no Overpower'); band(C.rend, -4, -0.5, 'no Rend'); band(C.ham, -3, 0.5, 'no Hamstring');
console.log('No Bloodthirst ' + f1(C.bt) + ' (sim -11), no Whirlwind ' + f1(C.ww) + ' (sim -9), no Execute ' + f1(C.ex) + ' (sim -9), no Heroic Strike ' + f1(C.hs) + ' (sim -9), no Windfury Totem ' + f1(C.wf) + ' (sim -17), no Overpower ' + f1(C.op) + ' (sim -4)');
const dwNow = cost('core', { without: { dwNow: 1 } });
band(dwNow, -3, 0.3, 'Death Wish at the pull');
console.log('Death Wish at the pull and not for the last 30 seconds: ' + dwNow.toFixed(1) + '% in this model');
// the dungeon setting: the same gear with your own buffs alone. Half the damage, fewer crits, and Heroic Strike matters less
const DSIM = { core: 485, full: 534, corewf: 586, fullwf: 647 }, dg = (level, wf, without) => E.par({ mode: 'dungeon', level, wf, dur: 180, without }, 60).dps;
const D = { core: dg('core', false), full: dg('full', false), corewf: dg('core', true), fullwf: dg('full', true) };
for (const k of Object.keys(DSIM)) assert.ok(Math.abs(D[k] / DSIM[k] - 1) < 0.05, 'dungeon ' + k + ' ' + D[k].toFixed(0) + ' against the sim\'s ' + DSIM[k]);
s = E.create({ mode: 'dungeon', level: 'core', dur: 180, seed: 5 }); assert.ok(s.mode === 'dungeon' && s.M.table.mh.crit < 0.3 && E.create({ mode: 'nonsense' }).mode === 'raid');
for (let i = 0; i < 8; i++) { const b = E.bot({ mode: 'dungeon', level: 'full', wf: false, dur: 180, seed: 300 + i }); assert.strictEqual(b.log.filter(x => !x.ok).length, 0, 'the list judges itself clean in a dungeon'); }
const dHs = 100 * (dg('core', false, { hs: 1 }) / D.core - 1), dHs15 = 100 * (dg('core', false, { hsAt: 15 }) / D.core - 1), dEx = 100 * (dg('core', false, { ex: 1 }) / D.core - 1);
band(dHs, -6, -1, 'no Heroic Strike in a dungeon'); band(dHs15, -7, -2, 'Heroic Strike from 15 in a dungeon'); band(dEx, -14, -8, 'no Execute in a dungeon');
assert.ok(dHs > C.hs + 2, 'Heroic Strike is worth less when rage is short');
console.log('dungeon, 3 minutes: core ' + r10(D.core) + ' (the sim: 485), with the stance dance ' + r10(D.full) + ' (534), and with a totem ' + r10(D.corewf) + ' (586) and ' + r10(D.fullwf) + ' (647)');
console.log('In a dungeon: no Heroic Strike ' + f1(dHs) + ' (sim -3.8), Heroic Strike from 15 rage ' + f1(dHs15) + ' (sim -4.1), no Execute ' + f1(dEx) + ' (sim -10)');
// what a slip cost: the state is kept at the press, pricing leaves the fight alone, and the prices land where they should
const priced = (o, id, runs = 120) => { s = fight(o); s.snaps = true; const t = s.total; E.press(s, id); const x = lastLog(s); assert.ok(x.snap && !x.ok, id); const before = JSON.stringify([x.snap.rage, x.snap.cd, x.snap.sw]), p = E.price(x.snap, x.id, runs); assert.strictEqual(JSON.stringify([x.snap.rage, x.snap.cd, x.snap.sw]), before); assert.deepStrictEqual(E.price(x.snap, x.id, runs), p, 'the same price twice'); return p; };
const P1 = priced({ level: 'full', rage: 95, ww: 5, bt: 3, rend: 15 }, 'op'), P2 = priced({ level: 'full', rage: 30, ww: 5, bt: 3, rend: 15 }, 'op');
assert.ok(P1.cost > 400 && P1.cost > P2.cost + 300, 'a swap for nothing costs by the rage it throws away: ' + P1.cost.toFixed(0) + ' at 95 rage, ' + P2.cost.toFixed(0) + ' at 30');
assert.ok(!E.bot({ level: 'full', dur: 180, seed: 2, snaps: true }).log.some(x => x.snap), 'only slips are kept');
// the worth of a habit, measured again in fewer fights
for (const mode of ['raid', 'dungeon']) {
  const o = { mode, level: 'full', wf: mode === 'raid', dur: 180, shout: false }, many = w => E.par(Object.assign({ without: w }, o), 150), B0 = many({}), W = E.WORTH[mode], idle = p => p.st.btIdle + p.st.wwIdle + p.st.exIdle;
  const L = many({ lag: 1 }), H = many({ hs: 1 }), O = many({ op: 1 }), lost = p => (B0.dps - p.dps) * 180 / B0.dps;
  const seen = { idle: lost(L) / (idle(L) - idle(B0)), hs: lost(H) / B0.st.hsSwings, op: lost(O) / B0.st.opUsed };
  for (const k in seen) assert.ok(Math.abs(seen[k] / W[k] - 1) < 0.35, mode + ' ' + k + ' ' + seen[k].toFixed(3) + ' against ' + W[k]);
}
console.log('what a slip costs ok');
console.log('all fury trainer checks passed');
