// Prices each press of a real kill with the cat trainer's light model: the list's damage from the moment the player was free, less the
// damage with their press and the list after it. The same method as the trainer, except that every moment starts from the log's own state.
var ANALYSE = (function () {
  var ID = { SHRED: '{SpellID: 9830}', RAKE: '{SpellID: 9904}', RIP: '{SpellID: 9896}', BITE: '{SpellID: 22829}', SP: '{SpellID: 1322605}', TEA: '{ItemID: 7676}' };
  var NAME = { SHRED: 'Shred', RAKE: 'Rake', RIP: 'Rip', BITE: 'Ferocious Bite', SP: 'Shifting Power', TEA: 'Thistle Tea', FF: 'Faerie Fire' };
  var KEYOF = {}, k; for (k in ID) KEYOF[ID[k]] = k;
  var AHEAD = 45, EDGE = 0.15;
  var RULE = { SMALL: 0.4, BIG: 1.0, LATE: 0.35, TAIL: 12, GAP: 2.2, SURE: 2.5 };      // SMALL and BIG in seconds of the list's damage

  function avg(c, least) { return c && c[0] >= least ? c[1] / c[0] : null; }
  // The trainer's cat with this player's bleed lengths, and their own average hits when `own` is set.
  function model(base, kill, own) {
    var M = LIGHT.copy(base), k, ratio = [], h = kill.hits, rip = kill.rip || 12, step = kill.rakeStep || 0, scale;
    for (k in base) if (typeof base[k] === 'function') M[k] = base[k];
    for (k in base.spells) if (base.spells[k].pick) M.spells[k].pick = base.spells[k].pick;
    M.burst = null; M.dur = kill.dur; M.start.land = null;
    function set(d, seen, from) {
      var a = avg(seen && seen.hit, 4), b = avg(seen && seen.crit, 4), r = a ? a / d.hit : b ? b / d.crit : null; if (r === null) return from || null;
      d.crit = b || d.crit * r; d.hit = a || d.hit * r; if (d.glance) d.glance = avg(seen.glance, 4) || d.glance * r; return r;
    }
    var tick = 1, bite = 1;
    if (own) {
      ratio.push(set(M.spells[ID.SHRED].dmg, h.SHRED), set(M.auto.dmg, h.auto)); ratio = ratio.filter(Boolean); scale = ratio.length ? ratio[0] : 1;
      if (!set(M.spells[ID.RAKE].dmg, h.RAKE)) { M.spells[ID.RAKE].dmg.hit *= scale; M.spells[ID.RAKE].dmg.crit *= scale; }
      if (!set(M.spells[ID.RAKE].dot.dmg, h['RAKE.tick'])) { M.spells[ID.RAKE].dot.dmg.hit *= scale; M.spells[ID.RAKE].dot.dmg.crit *= scale; }
      var t = h['RIP.tick'], five = 359 * 1.07, at = avg(t && t.hit, 4); tick = at ? at / five : scale;
      var b = h.BITE, n = b ? b.hit[0] + b.crit[0] : 0; bite = n >= 4 ? (b.hit[1] / 1370 + b.crit[1] / 3026) / n : scale;      // bites are few, so hits and crits are pooled against the model's
    }
    var ripWas = base.spells[ID.RIP].pick, biteWas = base.spells[ID.BITE].pick;
    M.spells[ID.RIP].pick = function (s) { var r = ripWas(s), d = LIGHT.copy(r.dot.dmg); d.hit *= tick; d.crit *= tick; return { cost: r.cost, dot: { dur: rip, every: r.dot.every, dmg: d } }; };
    M.spells[ID.BITE].pick = function (s) { var r = biteWas(s), d = LIGHT.copy(r.dmg); d.hit *= bite; d.crit *= bite; return { cost: r.cost, dmg: d }; };
    if (step) M.hit = function (M, s, p) { base.hit(M, s, p); if (p.key === ID.SHRED && s.dot[ID.RAKE]) { s.dot[ID.RAKE].end += step; LIGHT.redue(s.dot[ID.RAKE]); } };
    return M;
  }

  // When a bleed that was on the boss at time t would run out, or null
  function bleedEnd(M, kill, k, t) {
    var list = kill.bleeds[k], i, on = null, off = null, end;
    for (i = 0; i < list.length && list[i][0] < t - 0.003; i++) { if (list[i][1] === 'off') { on = null; } else on = list[i][0]; }
    if (on === null) return null;
    // with a Rake that Shred extends, the end seen in the log includes Shreds that had not landed yet
    if (i < list.length && list[i][1] === 'off' && !(k === 'RAKE' && kill.rakeStep)) return { on: on, end: list[i][0], seen: true };
    end = on + (k === 'RIP' ? kill.rip || 12 : 9);
    if (k === 'RAKE') end += (kill.rakeStep || 0) * kill.landed.filter(function (x) { return x > on + 0.01 && x < t; }).length;
    return { on: on, end: end, seen: false };
  }

  function moment(M, kill, i) {      // the state when the player could next press, for press i
    var p = kill.presses[i], j, q, free = p.t, tea = 0, prev = null, sp = 0, teaCd = 0, s, k, b, d, next, swing;
    for (j = i - 1; j >= 0; j--) { q = kill.presses[j]; if (q.k === 'TEA') { tea = Math.max(tea, q.t + 0.01); teaCd = teaCd || q.t + 300; continue; } if (offGcd(q)) continue; if (prev === null) prev = q.t; if (q.k === 'SP' && !sp) sp = q.t + 8; }
    if (prev !== null) free = Math.min(p.t, Math.max(prev + 1, tea));
    s = LIGHT.begin(M, 1, kill.dur);
    s.t = free; s.gcd = 0; s.free = free; s.pend = []; s.idle = 0; s.x = { cp: p.cp }; s.aura = { ff: 99999 }; s.auraFrom = { ff: 0 };
    s.mana = Math.max(0, Math.min(100, p.energy - 10 * (p.t - free)));
    if (p.clear) s.mana = Math.min(100, s.mana + 38);
    if (sp > free) s.cd[ID.SP] = sp;
    s.cd[ID.TEA] = teaCd || 0;
    if (!teaCd && !kill.presses.some(function (x) { return x.k === 'TEA'; })) s.cd[ID.TEA] = 99999;      // no tea all fight: they may not have had any
    swing = free; for (j = 0; j < kill.swings.length && kill.swings[j] < free; j++) swing = kill.swings[j];
    s.auto = { last: swing, next: Math.max(free + 0.01, swing + M.auto.speed), dur: M.auto.speed };
    for (k in kill.bleeds) {
      b = bleedEnd(M, kill, k, Math.min(free + 0.02, p.t)); if (!b || b.end <= free + EDGE) continue;      // in its last instant: its final tick counts as landed for both sides
      d = k === 'RIP' ? M.spells[ID.RIP].pick({ x: { cp: 5 } }).dot : M.spells[ID.RAKE].dot;
      next = b.on; while (next + d.every <= free + 1e-6) next += d.every;
      s.dot[ID[k]] = { end: b.end, last: next, next: 0, r: d }; LIGHT.redue(s.dot[ID[k]]); if (s.dot[ID[k]].next <= free) s.dot[ID[k]].next = free + 0.001;
    }
    return s;
  }
  function offGcd(q) { return q.id === '17528' || q.id === '1259799' || q.id === '9512' || /Potion|Healthstone|Rune|Restore|Sapper|Dynamite|Water|Breadth/.test(q.name || ''); }

  function price(M, kill, i, runs, salt) {
    var p = kill.presses[i], key = ID[p.k], s = moment(M, kill, i), free = s.t, end = Math.min(kill.dur, free + AHEAD), r, a, b, d, sum = 0, sq = 0, want = {}, at = {}, first, best = '', failed = 0, k, go, dot;
    function saw(key, t) { if (first) { first = false; want[key] = (want[key] || 0) + 1; at[key] = (at[key] || 0) + t; } }
    for (r = 0; r < runs; r++) {
      a = LIGHT.copy(s); a.luck = salt * 7919 + i * 104729 + r; a.rolls = {}; b = LIGHT.copy(a); first = true;
      LIGHT.advance(M, a, end, true, saw);
      go = p.t; dot = b.dot[key]; if (dot && dot.end - go < EDGE && dot.end > go - EDGE) go = dot.end + 0.001;      // a refresh in the same instant as the last tick: let the tick land, as it did in game
      LIGHT.advance(M, b, go);
      if (b.mana < M.spells[key].cost + 5) b.mana = M.spells[key].cost + 5;      // the log says this press happened, so the energy was there
      if (LIGHT.fire(M, b, key) !== 'cast') failed++;
      LIGHT.advance(M, b, end, true);
      d = a.dmg - b.dmg; sum += d; sq += d * d;
    }
    for (k in want) if (!best || want[k] > want[best]) best = k;
    return { cost: sum / runs, err: Math.sqrt(Math.max(0, sq / runs - (sum / runs) * (sum / runs)) / runs), want: KEYOF[best] || '', share: best ? want[best] / runs : 0, at: best ? at[best] / want[best] : p.t, free: free, failed: failed / runs };
  }

  // The longest stretch with no swing landing or missing between two times: a hint that the player was out of reach
  function noSwing(kill, a, b) {
    var last = a, most = 0, i; for (i = 0; i < kill.swings.length; i++) { if (kill.swings[i] <= a) { last = kill.swings[i]; continue; } if (kill.swings[i] > b) break; most = Math.max(most, kill.swings[i] - last); last = kill.swings[i]; }
    return Math.max(most, b - last);
  }

  function run(base, kill, tell) {
    var mine = model(base, kill, true), plain = model(base, kill, false), par = LIGHT.par(mine, 1, kill.dur, 120).dps, i, p, g, h, out = [], same, late, miss = [], sec, shown;
    for (i = 0; i < kill.presses.length; i++) {
      p = kill.presses[i]; if (tell) tell(i / kill.presses.length);
      if (!ID[p.k] || p.k === 'TEA' || p.energy === null || !p.main) continue;
      g = price(mine, kill, i, 60, 1); late = p.t - g.at; same = g.want === p.k && late <= RULE.LATE;
      if (!same && g.want === p.k && g.cost < RULE.SMALL * par) same = true;
      g.i = i; g.t = p.t; g.k = p.k; g.same = same; g.late = late; g.away = noSwing(kill, g.free, p.t) > RULE.GAP; out.push(g);
      if (same || p.clear || g.failed > 0.2 || g.away || p.t > kill.dur - RULE.TAIL || g.cost < RULE.SMALL * par) continue;
      miss.push(g);
    }
    // the dearest are measured again with more luck, and again with the trainer's own damage: only what survives both is shown
    miss.sort(function (a, b) { return b.cost - a.cost; }); shown = [];
    for (i = 0; i < miss.length && shown.length < 3 && i < 12; i++) {
      g = price(mine, kill, miss[i].i, 240, 2); h = price(plain, kill, miss[i].i, 240, 3); p = kill.presses[miss[i].i];
      sec = Math.min(g.cost, h.cost) / par;
      if (g.want !== h.want || g.share < 0.6 || h.share < 0.6 || g.cost - RULE.SURE * g.err < RULE.SMALL * par * 0.75 || sec < RULE.SMALL) continue;
      if (g.want === p.k && p.t - g.at <= RULE.LATE) continue;
      shown.push({ t: p.t, k: p.k, want: g.want, wantAt: g.at, late: p.t - g.at, size: sec >= RULE.BIG ? 'big' : 'small', energy: p.energy, cp: p.cp, i: miss[i].i, cost: Math.round(g.cost), rip: left(mine, kill, 'RIP', g.at), rake: left(mine, kill, 'RAKE', g.at) });
    }
    return { par: par, graded: out.length, same: out.filter(function (g) { return g.same; }).length, moving: out.filter(function (g) { return g.away && !g.same; }).length, misses: shown, all: out };
  }
  function left(M, kill, k, t) { var b = bleedEnd(M, kill, k, t); return b && b.end > t ? b.end - t : 0; }
  return { run: run, model: model, NAME: NAME, ID: ID, RULE: RULE };
})();
if (typeof module !== 'undefined') module.exports = ANALYSE;
