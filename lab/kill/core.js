// A small fight model for the rotation trainers: plain tables and arithmetic, so that it ports to Lua 5.1 line by line.
// No browser calls, no closures kept in state, no integer maths past 2^53. A spec is a table of numbers and one list function.
// This copy is for reading real kills: see redue below for the one change from light/core.js.
// The full WoWSims sim stays the reference: tools/light-check.mjs compares the two.
var LIGHT = (function () {
  var QUEUE = 0.4;                       // the spell queue window, as in the sim
  var M31 = 2147483647;

  // The same luck on both sides of a comparison: the nth roll of a kind is the same number whatever else was pressed.
  // a * b mod M31 without leaving the range a Lua number holds exactly
  function mulmod(a, b) { var hi = Math.floor(b / 65536); return ((a * hi) % M31 * 65536 + a * (b - hi * 65536)) % M31; }
  // The nth roll of a kind, hashed so that one roll says nothing about the next. A spec asks for it with `fair: true`.
  // The older roll below steps by a fixed amount each time, so procs and crits came in runs.
  function fair(s, kind) {
    var n = (s.rolls[kind] || 0) + 1, x; s.rolls[kind] = n;
    x = (s.luck % M31 + kind * 7919 + 12345) % M31;
    x = (mulmod(x + 1, 48271) + (n * 104729) % M31) % M31;
    x = mulmod(x, x);
    x = (mulmod(x, 16807) + kind * 69621 + n) % M31;
    x = mulmod(x, x);
    return mulmod(x, 48271) / M31;
  }
  function roll(s, kind) {
    if (s.fair) return fair(s, kind);
    var n = (s.rolls[kind] || 0) + 1; s.rolls[kind] = n;
    var x = (s.luck % M31 + kind * 7919 + n * 104729 + 12345) % M31, i;
    for (i = 0; i < 3; i++) x = (x * 48271) % M31;
    return x / M31;
  }
  function copy(o) {
    if (o === null || typeof o !== 'object') return o;
    var r = o instanceof Array ? [] : {}, k;
    for (k in o) r[k] = copy(o[k]);
    return r;
  }

  function haste(M, s) {
    var h = 1, k;
    for (k in M.haste) if ((s.aura[k] || 0) > s.t) h = h * M.haste[k];
    return h;
  }
  function travel(M, s) { return M.far && s.t < M.far.until ? M.far.travel : (M.travel || 0); }      // the walk in at the pull is not played, only its longer flight time
  function overlap(a, b, c, d) { var lo = a > c ? a : c, hi = b < d ? b : d; return hi > lo ? hi - lo : 0; }
  // Damage that needs no presses between s.t and t: the pet, stronger while its boost is up, and whatever was summoned.
  function side(M, s, t) {
    var d = 0, i, st;
    if (M.pet) { d = M.pet.dps * (t - s.t); if (M.pet.boost) d = d + M.pet.dps * (M.pet.boost.mult - 1) * overlap(s.t, t, s.auraFrom[M.pet.boost.aura] || 0, s.aura[M.pet.boost.aura] || 0); }
    for (i = 0; i < s.streams.length; i++) { st = s.streams[i]; d = d + st.dps * overlap(s.t, t, st.from, st.to); }
    s.pet = s.pet + d; s.dmg = s.dmg + d;
  }
  function up(s, name) { return (s.aura[name] || 0) > s.t; }

  function begin(M, seed, dur) {
    var s = { t: 0, dur: dur || M.dur, luck: seed, fair: !!M.fair, rolls: {}, dmg: 0, mana: M.mana, gcd: 0, cast: null, queued: null,
      cd: {}, aura: {}, auraFrom: {}, dot: {}, pend: [], hist: [], ev: [], over: false, casts: {}, free: 0, pet: 0, streams: [], seq: 0, idle: 0, x: {}, auto: null, used: {} };
    var k;
    for (k in M.start.aura) { s.aura[k] = M.start.aura[k]; s.auraFrom[k] = 0; }
    if (M.start.mana) s.mana = M.start.mana;
    if (M.start.gcd) { s.gcd = M.start.gcd; s.free = M.start.gcd; }      // a cast from before the pull is still going
    for (k in (M.start.x || {})) s.x[k] = M.start.x[k];
    if (M.auto) s.auto = { last: 0, next: M.auto.first, dur: M.auto.speed };
    if (M.auto2) s.auto2 = { last: 0, next: M.auto2.first, dur: M.auto2.speed };      // the off hand
    for (k in (M.start.cd || {})) s.cd[k] = M.start.cd[k];
    if (M.start.land) for (k = 0; k < M.start.land.length; k++) { s.t = M.start.land[k].at; land(M, s, M.start.land[k].key); s.t = 0; }      // a cast from before the pull lands
    return s;
  }

  function hurt(M, s, d, key, at, tick) {
    var p = { at: at, key: key, id: d.id, n: 0, crit: false, miss: false, tick: tick }, c = d.critP;
    if (M.crit && !tick) c = c + M.crit(M, s, key);
    if (d.miss && roll(s, d.kind * 3 + 1) < d.miss) p.miss = true;
    else {
      p.crit = roll(s, d.kind * 3 + 2) < c;
      p.glance = !p.crit && d.glanceP ? roll(s, d.kind * 3 + 151) < d.glanceP / (1 - c) : false;      // a white swing can glance
      p.n = (p.crit ? d.crit : p.glance ? d.glance : d.hit) * (1 + (roll(s, d.kind * 3 + 3) - 0.5) * (d.spread || 0));
      if (M.mark) p.marked = M.mark(M, s, key);
      if (M.scale) p.n = p.n * M.scale(M, s, key, p, d);      // what the spec adds: stacks on the target, a bonus on crits
      if (M.burst && at >= M.burst.from && at < M.burst.to) p.n = p.n * M.burst.mult;      // the opening cooldowns that go by themselves: racial, trinkets, potion
    }
    s.pend[s.pend.length] = p;
  }

  // What a press does once its cast is over.
  function land(M, s, key) {
    var sp = M.spells[key], r = sp.pick ? sp.pick(s, true) : sp;      // true: the cast is landing, and s.paid is what it cost
    if (r.dmg) hurt(M, s, r.dmg, key, s.t + (r.travel !== undefined ? r.travel : travel(M, s)), false);
    if (r.mana) s.mana = Math.min(M.mana, s.mana + r.mana);
    if (r.dot) s.dot[key] = { end: s.t + travel(M, s) + r.dot.dur, last: s.t + travel(M, s), next: s.t + travel(M, s) + r.dot.every, r: r.dot };
    if (r.stream) { if (s.streams.length >= r.stream.max) s.streams.splice(0, 1); s.streams[s.streams.length] = { dps: r.stream.dps, from: s.t, to: s.t + r.stream.dur }; }      // a summons: the oldest leaves when there are too many
    if (sp.aura) { s.aura[sp.aura.name] = s.t + sp.aura.dur; s.auraFrom[sp.aura.name] = s.t; }
    if (M.landed) M.landed(M, s, key);      // the moment the cast is over, before its damage arrives
    if (sp.also && roll(s, 91) < sp.also.chance) hurt(M, s, sp.also, sp.also.key, s.t + travel(M, s), false);      // an extra hit some presses bring
  }

  function ready(M, s, key) {           // when the button can next go, cost aside
    var sp = M.spells[key], at = s.cd[key] || 0;
    if (sp.gcd > 0) { if (s.gcd > at) at = s.gcd; if (s.cast && s.cast.e > at) at = s.cast.e; }
    return at;
  }
  // The pool the buttons spend, a second: mana, or energy when the spec says so.
  function rate(M, s) { return M.regen ? M.regen(M, s) : M.manaRate; }
  // When the pool will hold enough for this button, for a list that waits on energy.
  function afford(M, s, key) { var c = cost(M, s, key), r = rate(M, s); return c <= s.mana ? s.t : r > 0 ? s.t + (c - s.mana) / r : s.t + 999; }
  function cost(M, s, key) { var sp = M.spells[key]; return sp.pick ? sp.pick(s).cost : sp.cost; }

  function fire(M, s, key, off) {
    var sp = M.spells[key], c = cost(M, s, key), h, r;
    if (c > s.mana) return 'cost';
    if (M.can && !M.can(M, s, key)) return 'cannot';
    if (M.autos) M.autos(M, s);          // trinkets, potions and runes go by themselves
    s.mana = s.mana - c;
    s.paid = c;
    s.hist[s.hist.length] = { At: Math.round(s.t * 1e9), Key: key, Ready: Math.round(Math.min(s.t, s.free) * 1e9), Off: sp.gcd === 0 };
    s.ev[s.ev.length] = { t: s.t, k: 'press', key: key, id: sp.id };
    s.casts[key] = (s.casts[key] || 0) + 1;
    if (sp.cd > 0) s.cd[key] = s.t + sp.cd;
    if (sp.shares) s.cd[sp.shares] = s.t + sp.cd;      // a cast with `cdAfter` starts its cooldown when it lands, below
    if (sp.gcd > 0) { s.gcd = s.t + (sp.gcdFor ? sp.gcdFor(s) : sp.gcd); s.free = s.gcd; }
    if (sp.cast > 0) {
      h = sp.hasted ? haste(M, s) : 1;
      s.cast = { key: key, id: sp.id, s: s.t, e: s.t + (sp.castFor ? sp.castFor(s) : sp.cast) / h };
      if (sp.cdAfter) s.cd[key] = s.cast.e + sp.cd;
      if (s.cast.e > s.gcd) s.free = s.cast.e;
      if (sp.channel) { r = sp.pick ? sp.pick(s) : sp; s.dot[key] = { end: s.cast.e, next: s.t + (s.cast.e - s.t) / r.waves, r: { every: (s.cast.e - s.t) / r.waves, dmg: r.wave, dur: s.cast.e - s.t } }; }      // a channel: its waves start now
    } else land(M, s, key);
    if (M.pressed) M.pressed(M, s, key);
    return 'cast';
  }

  function press(M, s, key) {
    var sp = M.spells[key], wait;
    if (s.over) return 'over';
    if (key === 'cancel') {
      s.queued = null;
      if (!s.cast) return 'nothing';
      s.hist[s.hist.length] = { At: Math.round(s.t * 1e9), Key: 'cancel', Ready: Math.round(s.t * 1e9), Off: true };
      if (M.spells[s.cast.key].channel) delete s.dot[s.cast.key];
      s.cast = null; s.free = s.gcd > s.t ? s.gcd : s.t;
      return 'cancelled';
    }
    if (!sp) return 'unknown';
    wait = ready(M, s, key) - s.t;
    if (wait > 1e-9) {
      if (wait <= QUEUE) { s.queued = key; return 'queued'; }
      return (s.cd[key] || 0) > s.t + QUEUE ? 'cooldown' : 'busy';
    }
    s.queued = null;
    return fire(M, s, key);
  }

  // When a bleed ticks next. In the game's log its last tick lands as it ends, whole, even when that is early; the trainer's own copy leaves that out.
  function redue(d) {
    var n = d.last + d.r.every;
    if (n > d.end + 1e-6) { if (d.end - d.last < 0.05) return false; n = d.end; }
    d.next = n; return true;
  }

  // Runs the clock to `to`, playing whatever falls due on the way. With `list` set the list presses too, and `seen` hears each press.
  function advance(M, s, to, list, seen) {
    var t, i, k, d, p, what, key, h, at, guard = 0;
    if (to > s.dur) to = s.dur;
    while (!s.over && guard < 100000) {
      guard = guard + 1;
      t = to; what = 0;
      if (s.cast && s.cast.e <= t) { t = s.cast.e; what = 1; }
      if (s.auto && s.auto.next < t) { t = s.auto.next; what = 2; }
      if (s.auto2 && s.auto2.next < t) { t = s.auto2.next; what = 7; }
      for (k in s.dot) if (s.dot[k].next < t || (what === 1 && s.dot[k].next <= t + 1e-9)) { t = s.dot[k].next; what = 3; key = k; }
      for (i = 0; i < s.pend.length; i++) if (s.pend[i].at < t) { t = s.pend[i].at; what = 4; d = i; }
      if (s.queued) { at = ready(M, s, s.queued); if (at < t) { t = at; what = 5; } }
      if (list) { at = M.list(M, s, true); if (at !== null && at < s.idle) at = s.idle; if (at !== null && at < t) { t = at < s.t ? s.t : at; what = 6; } }
      if (t > s.t) { s.mana = s.mana + rate(M, s) * (t - s.t); if (s.mana > M.mana) s.mana = M.mana; side(M, s, t); s.t = t; }
      if (what === 0) break;
      if (what === 1) { key = s.cast.key; s.cast = null; if (!M.spells[key].channel) land(M, s, key); }
      else if (what === 2) {
        if (!(M.swing && M.swing(M, s))) hurt(M, s, M.auto.dmg, 'auto', s.t + travel(M, s), false);      // a spec can turn the swing into something else, as Heroic Strike does
        if (M.auto.proc && roll(s, 90) < M.auto.proc.chance) { s.aura[M.auto.proc.name] = s.t + M.auto.proc.dur; s.auraFrom[M.auto.proc.name] = s.t; }
        h = haste(M, s); s.auto.last = s.t; s.auto.dur = M.auto.speed / h; s.auto.next = s.t + s.auto.dur;
      } else if (what === 7) {
        if (!(M.swing2 && M.swing2(M, s))) hurt(M, s, M.auto2.dmg, 'auto2', s.t, false);
        h = haste(M, s); s.auto2.last = s.t; s.auto2.dur = M.auto2.speed / h; s.auto2.next = s.t + s.auto2.dur;
      } else if (what === 3) {
        d = s.dot[key];
        hurt(M, s, d.r.dmg, key, s.t, true);
        d.last = s.t; if (!redue(d)) delete s.dot[key];
      } else if (what === 4) {
        p = s.pend[d]; s.pend.splice(d, 1);
        s.dmg = s.dmg + p.n;
        if (M.gain && !p.miss && !p.tick) s.mana = Math.min(M.mana, s.mana + M.gain);
        if (M.hit && !p.miss && !p.tick) M.hit(M, s, p);
        if (M.missed && p.miss) M.missed(M, s, p);      // a yellow attack that misses hands most of its energy back
        s.ev[s.ev.length] = { t: s.t, k: 'dmg', key: p.key, id: p.key === 'auto' || p.key === 'auto2' ? 0 : M.spells[p.key] ? M.spells[p.key].id : (p.id || 0), other: p.key === 'auto' ? (M.auto2 && !M.weave ? 3 : 4) : p.key === 'auto2' ? 3 : 0, tag: p.key === 'auto2' ? (M.weave ? 14 : 15) : 0,      /* weave: Auto Shot is `auto` and the melee swing is `auto2` */ n: p.n, c: p.crit, m: p.miss ? 'miss' : '', dot: p.tick };
      } else if (what === 5) { key = s.queued; s.queued = null; fire(M, s, key); }
      else if (what === 6) {
        key = M.list(M, s, false);
        if (key) { if (seen) seen(key, s.t, M.spells[key].gcd === 0); if (fire(M, s, key) !== 'cast') s.idle = s.t + 0.25; }
        else s.idle = s.t + 0.25;      // nothing it can press: look again shortly
      }
    }
    if (s.t >= s.dur - 1e-9) s.over = true;
    return s;
  }

  function replay(M, seed, dur, hist, n, to) {
    var s = begin(M, seed, dur), i, at;
    for (i = 0; i < n && i < hist.length; i++) {
      if (hist[i].At / 1e9 > to) break;
      advance(M, s, hist[i].At / 1e9);
      if (hist[i].Key !== 'cancel') { at = ready(M, s, hist[i].Key); if (at > s.t && at - s.t < 1e-6) advance(M, s, at); }      // a press queued behind a cast: its time is rounded, so let the cast land first
      if (hist[i].Key === 'cancel') press(M, s, 'cancel'); else fire(M, s, hist[i].Key);
    }
    advance(M, s, to);
    s.ev = [];
    return s;
  }

  // What press k cost: the list's damage from the moment the player was free, less the damage with the press and the list after it.
  function grade(M, seed, dur, hist, k, runs, horizon) {
    var p = hist[k], from = p.Off ? p.At : Math.min(p.At, p.Ready), i, a, b, d, sum = 0, sq = 0, wants = {}, wantAt = 0, same = 0, failed = 0, first, n, key, best = 0, g;
    while (k > 0 && hist[k - 1].At > from) from = hist[k - 1].At;
    from = from / 1e9;
    var end = from + horizon, base = replay(M, seed, dur, hist, k, from);
    for (i = 0; i < runs; i++) {
      a = copy(base); a.luck = seed * 7919 + k * 104729 + i; a.rolls = {};
      b = copy(a);
      first = true;
      advance(M, a, end, true, function (key, at) { if (first) { first = false; wants[key] = (wants[key] || 0) + 1; wantAt = wantAt + at; if (key === p.Key) same = same + 1; } });
      advance(M, b, p.At / 1e9);
      if (p.Key === 'cancel') press(M, b, 'cancel'); else if (fire(M, b, p.Key) !== 'cast') failed = failed + 1;
      advance(M, b, end, true);
      d = (a.dmg - base.dmg) - (b.dmg - base.dmg);
      sum = sum + d; sq = sq + d * d;
    }
    n = runs;
    g = { cost: sum / n, n: runs, share: same / n, from: from, wantAt: wantAt / n, failed: failed, want: '' };
    g.err = Math.sqrt(Math.max(0, sq / n - g.cost * g.cost) / n);
    for (key in wants) if (wants[key] > best || (wants[key] === best && key < g.want)) { best = wants[key]; g.want = key; }
    return g;
  }

  function next(M, seed, dur, hist, at, count, luck) {
    var s = replay(M, seed, dur, hist, hist.length, at), picks = [];
    s.luck = luck; s.rolls = {};
    var stop = at + 12, step = at;
    while (picks.length < count && !s.over && s.t < stop) {
      step = step + 0.5;
      advance(M, s, step, true, function (key, when, off) { if (picks.length < count) picks[picks.length] = { key: key, at: when, off: off }; });
    }
    return picks;
  }

  function par(M, seed, dur, runs) {
    var i, s, sum = 0, sq = 0, casts = {}, k, d;
    for (i = 0; i < runs; i++) {
      s = begin(M, seed + i, dur); advance(M, s, s.dur, true);
      d = s.dmg / s.dur; sum = sum + d; sq = sq + d * d;
      for (k in s.casts) casts[k] = (casts[k] || 0) + s.casts[k] / runs;
    }
    return { dps: sum / runs, sd: Math.sqrt(Math.max(0, sq / runs - (sum / runs) * (sum / runs))), casts: casts };
  }

  return { begin: begin, advance: advance, press: press, fire: fire, ready: ready, cost: cost, afford: afford, up: up, haste: haste, hurt: hurt, grade: grade, next: next, par: par, replay: replay, copy: copy, roll: roll, redue: redue };
})();
if (typeof module !== 'undefined') module.exports = LIGHT;
