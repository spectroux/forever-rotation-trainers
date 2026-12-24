// Reads a World of Warcraft: Forever combat log line by line and keeps, for each kill, what a cat druid's fight needs.
// Feed it text with push(chunk), then end(). Nothing leaves the machine: this has no network calls.
var LOGREADER = (function () {
  // the buttons the list knows, by spell ID in the log. Thistle Tea is logged as the energy it gives.
  var KEY = { 9830: 'SHRED', 9904: 'RAKE', 9896: 'RIP', 22829: 'BITE', 1322605: 'SP', 9512: 'TEA', 9907: 'FF' };
  var CLEAR = '16870', CLAW = '9850';
  var OFFGCD = { 17528: 1, 1259799: 1, 22812: 0 };      // a potion and the night elf racial

  function split(line, at) {      // commas inside quotes belong to a name
    var out = [], q = false, from = at, i, c;
    for (i = at; i < line.length; i++) {
      c = line.charCodeAt(i);
      if (c === 34) q = !q;
      else if (c === 44 && !q) { out.push(line.slice(from, i)); from = i + 1; }
    }
    out.push(line.slice(from)); return out;
  }
  function bare(s) { return s ? s.replace(/^"|"$/g, '') : ''; }
  function clock(line) {          // "12/23/2026 19:41:31.7350" to seconds of the day
    var a = line.indexOf(' ') + 1; return +line.slice(a, a + 2) * 3600 + +line.slice(a + 3, a + 5) * 60 + parseFloat(line.slice(a + 6, a + 13));
  }

  function Reader(onKill) {
    this.rest = ''; this.fight = null; this.onKill = onKill; this.lines = 0; this.advanced = null; this.wipes = 0;
  }
  Reader.prototype.push = function (text) {
    var s = this.rest + text, from = 0, to;
    while ((to = s.indexOf('\n', from)) >= 0) { this.line(s.charCodeAt(to - 1) === 13 ? s.slice(from, to - 1) : s.slice(from, to)); from = to + 1; }
    this.rest = s.slice(from);
  };
  Reader.prototype.end = function () { if (this.rest) this.line(this.rest); this.rest = ''; };

  Reader.prototype.line = function (line) {
    this.lines++;
    var at = line.indexOf('  ') + 2, comma = line.indexOf(',', at), ev = line.slice(at, comma), f = this.fight, r, t, p;
    if (at < 3) return;
    if (ev === 'COMBAT_LOG_VERSION') { this.advanced = /ADVANCED_LOG_ENABLED,1/.test(line); return; }
    if (ev === 'ENCOUNTER_START') { r = split(line, at); this.fight = { boss: bare(r[2]), start: clock(line), date: line.slice(0, line.indexOf(' ')), who: {} }; return; }
    if (!f) return;
    if (ev === 'ENCOUNTER_END') {
      r = split(line, at); this.fight = null;
      if (r[5] !== '1') { this.wipes++; return; }
      t = clock(line) - f.start; if (t < 0) t += 86400;
      for (p in f.who) if (f.who[p].cat >= 8) this.onKill(finish(f, f.who[p], t));
      return;
    }
    if (line.substr(comma + 1, 7) !== 'Player-') return;
    if (ev !== 'SPELL_CAST_SUCCESS' && ev !== 'SPELL_DAMAGE' && ev !== 'SPELL_PERIODIC_DAMAGE' && ev !== 'SPELL_MISSED' && ev !== 'SPELL_ENERGIZE' && ev !== 'SWING_DAMAGE' && ev !== 'SWING_MISSED' &&
      ev !== 'SPELL_AURA_APPLIED' && ev !== 'SPELL_AURA_REFRESH' && ev !== 'SPELL_AURA_REMOVED') return;
    r = split(line, at);
    t = clock(line) - f.start; if (t < -1) t += 86400;
    p = f.who[r[1]] || (f.who[r[1]] = { id: r[1], name: bare(r[2]), cat: 0, claw: 0, ev: [], hits: {}, targets: {} });
    this.event(p, ev, t, r);
  };

  Reader.prototype.event = function (p, ev, t, r) {
    var k, swing = ev === 'SWING_DAMAGE', id, crit, n;
    if (swing || ev === 'SWING_MISSED') { p.ev.push({ t: t, e: 'swing', to: r[5] }); if (swing) hit(p, 'auto', +r[28], r[35] === '1', r[36] === '1'); p.targets[r[5]] = (p.targets[r[5]] || 0) + 1; return; }
    id = r[9]; k = KEY[id];
    if (ev === 'SPELL_CAST_SUCCESS') {
      if (k === 'SHRED' || k === 'RAKE' || k === 'RIP' || k === 'BITE') p.cat++;
      if (id === CLAW) p.claw++;
      p.ev.push({ t: t, e: 'cast', k: k || '', id: id, name: bare(r[10]), to: r[5], pow: power(r) });
    } else if (ev === 'SPELL_ENERGIZE') {
      n = r.length; p.ev.push({ t: t, e: 'gain', k: k || '', type: r[n - 2], amt: +r[n - 4], pow: power(r) });
    } else if (ev === 'SPELL_DAMAGE' || ev === 'SPELL_PERIODIC_DAMAGE') {
      crit = r[38] === '1'; if (r[5].slice(0, 8) === 'Creature') p.targets[r[5]] = (p.targets[r[5]] || 0) + (ev === 'SPELL_DAMAGE' ? 1 : 0);
      if (k) { hit(p, k + (ev === 'SPELL_DAMAGE' ? '' : '.tick'), +r[31], crit, false); if (ev === 'SPELL_DAMAGE') p.ev.push({ t: t, e: 'land', k: k, to: r[5] }); }
    } else if (ev === 'SPELL_MISSED') { if (k) p.ev.push({ t: t, e: 'miss', k: k, to: r[5] }); }
    else if (k === 'RAKE' || k === 'RIP' || id === CLEAR) p.ev.push({ t: t, e: ev === 'SPELL_AURA_REMOVED' ? 'off' : ev === 'SPELL_AURA_REFRESH' ? 'again' : 'on', k: k || 'CLEAR', to: r[5] });
  };
  function hit(p, k, n, crit, glance) { var h = p.hits[k] || (p.hits[k] = { hit: [0, 0], crit: [0, 0], glance: [0, 0] }), c = crit ? h.crit : glance ? h.glance : h.hit; if (n > 0) { c[0]++; c[1] += n; } }
  // energy and combo points as the log gives them: "3|4" and "43|5" when a press spends both
  function power(r) {
    if (r[12] !== r[1]) return null;
    var types = String(r[22]).split('|'), now = String(r[23]).split('|'), out = {}, i;
    for (i = 0; i < types.length; i++) { if (types[i] === '3') out.energy = +now[i]; if (types[i] === '4') out.cp = +now[i]; }
    return out.energy === undefined && out.cp === undefined ? null : out;
  }

  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length ? a[a.length >> 1] : null; }

  // One player's kill as plain data: presses with the state before each, the bleeds, the swings, and what the bleeds do for this player.
  function finish(f, p, dur) {
    var main = '', all = 0, k, i, j, e, x, presses = [], swings = [], bleeds = { RAKE: [], RIP: [] }, cp = 0, clear = false, own, spans = [], ext = [];
    for (k in p.targets) { all += p.targets[k]; if (!main || p.targets[k] > p.targets[main]) main = k; }
    for (i = 0; i < p.ev.length; i++) {
      e = p.ev[i];
      if (e.e === 'swing') swings.push(e.t);
      else if (e.e === 'gain' && e.type === '4') cp = Math.min(5, cp + e.amt);
      else if (e.k === 'CLEAR') clear = e.e !== 'off';
      else if (e.e === 'on' || e.e === 'again' || e.e === 'off') { if (e.to === main && bleeds[e.k]) bleeds[e.k].push([e.t, e.e]); }
      else if (e.e === 'cast') {
        x = { t: e.t, k: e.k, id: e.id, name: e.name, energy: e.pow && e.pow.energy !== undefined ? e.pow.energy : null, cp: cp, clear: clear, missed: false, main: e.to === main || e.k === 'SP' || e.k === 'TEA' };
        own = 0; for (j = i - 1; j >= 0 && j >= i - 4 && p.ev[j].t === e.t; j--) if (p.ev[j].e === 'gain' && p.ev[j].k === e.k) {
          if (p.ev[j].type === '4') own += p.ev[j].amt;                                             // its own point is logged just before the press
          else if (p.ev[j].type === '3' && p.ev[j].pow) x.energy = Math.max(0, p.ev[j].pow.energy - p.ev[j].amt);      // Shifting Power and Thistle Tea: the energy after, less what they gave
        }
        x.cp = cp - own; if (e.pow && e.pow.cp !== undefined) { x.cp = cp = e.pow.cp; }
        for (j = i + 1; j < p.ev.length && p.ev[j].t < e.t + 0.05; j++) if (p.ev[j].e === 'miss' && p.ev[j].k === e.k) x.missed = true;
        // Clearcasting can fall off in the log just before the press that used it
        if (!x.clear) for (j = i - 1; j >= 0 && p.ev[j].t > e.t - 0.03; j--) if (p.ev[j].k === 'CLEAR' && p.ev[j].e === 'off') x.clear = true;
        if ((e.k === 'RIP' || e.k === 'BITE') && !x.missed) cp = 0;
        presses.push(x);
      }
    }
    var landed = p.ev.filter(function (e) { return e.e === 'land' && e.k === 'SHRED' && e.to === main; }).map(function (e) { return e.t; });
    function lengths(list, fn) { for (var i = 1; i < list.length; i++) if (list[i][1] === 'off' && list[i - 1][1] !== 'off') fn(list[i - 1][0], list[i][0]); }
    lengths(bleeds.RIP, function (a, b) { if (b < dur - 0.5) spans.push(b - a); });
    lengths(bleeds.RAKE, function (a, b) { var n = landed.filter(function (t) { return t > a + 0.01 && t < b; }).length; if (n && b < dur - 0.5 && b - a > 8.9) ext.push((b - a - 9) / n); });
    var rip = median(spans), step = median(ext);
    return { boss: f.boss, date: f.date, start: f.start, dur: dur, player: p.name, share: all ? p.targets[main] / all : 0, claw: p.claw, presses: presses, bleeds: bleeds, landed: landed, swings: swings, hits: p.hits,
      rip: rip === null ? null : Math.round(rip), rakeStep: step === null ? 0 : Math.round(step * 2) / 2, energySeen: presses.filter(function (x) { return x.energy !== null; }).length };
  }
  return { Reader: Reader };
})();
if (typeof module !== 'undefined') module.exports = LOGREADER;
