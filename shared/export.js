// Report a finished fight. The page writes the whole report as text the player can read, copies it, and opens the Discord forum to paste it in.
// Nothing is sent from here. The full log can also be saved as a file.
// It is a file of its own. It reads window.TRAINER and window.SPEC and changes nothing in trainer.js.
//   <script src="shared/export.js"></script>   after trainer.js
// The code at the end of a report holds the seed, the settings and when each button was pressed, so the same fight can be played again
// and any press graded again. FightExport.read(code) takes it apart. To play it again, start the seed, then advance to each press and press it.
(function () {
  'use strict';
  var T = window.TRAINER, SPEC = window.SPEC, after = document.getElementById('summary');
  if (!T || !SPEC || !after) return;
  var FORUM = 'https://discord.com/channels/1584780402483134609/1585606983078248488', INVITE = 'https://discord.gg/4pSBaJEktU', ROOM = 1990;      // Discord takes 2,000 characters
  var LONGEST = 20000;      // how long the buttons wait for the last presses to be measured
  var MARK = { ok: 'good', bad: 'MISTAKE', close: 'slightly behind', asking: 'not measured', auto: 'pressed for you', cancel: 'cast dropped' };

  var seed = null, fight = null, done = null, was = false, before = null, endedAt = 0;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fine(t) { var d = Math.round(Math.abs(t) * 10); return (t < 0 ? '-' : '') + Math.floor(d / 600) + ':' + ('0' + Math.floor(d % 600 / 10)).slice(-2) + '.' + d % 10; }
  function clock(t) { t = Math.floor(t + 0.05); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function pad(x, n) { x = String(x); while (x.length < n) x += ' '; return x; }
  function nameOf(k) { var i = T.info[k]; return !k ? 'wait' : i && (SPEC.names[i.id] || (SPEC.items && SPEC.items[i.item])) || k; }
  function named(k) { return nameOf(k && T.shown(k) || k); }
  function text(id) { var e = document.getElementById(id); return e ? e.textContent.trim() : ''; }
  function chosen(id) {      // what a setting on the page says, a list or a row of buttons, if it is there to be set
    var e = document.getElementById(id); if (!e || T.older || !e.offsetParent && !e.closest('details')) return '';
    if (e.tagName === 'SELECT') return e.selectedIndex >= 0 ? e.options[e.selectedIndex].textContent : '';
    var on = e.querySelector('.on'); return on ? on.textContent : '';
  }

  function value(id) { var e = document.getElementById(id); return e && e.tagName === 'SELECT' ? e.value : ''; }

  // ---- what you had just before a press
  function had(s) {
    if (!s) return '';
    var bits = [s.men ? Math.floor(s.en) + ' energy, ' + s.cp + ' cp' : s.mrage ? Math.floor(s.rage) + ' rage' : Math.round(100 * s.mana / s.mmana) + '% mana'];
    SPEC.track.forEach(function (x) {
      var a = null;
      (x.on === 'target' ? s.target : s.self).forEach(function (y) { if ((y.id === x.id || (x.ids && x.ids.indexOf(y.id) >= 0)) && (!x.like || y.l.indexOf(x.like) >= 0) && y.tag !== -1 && (y.e < 0 || y.e > s.t) && (!a || y.e > a.e)) a = y; });
      if (a) bits.push(x.name + (a.n > 1 ? ' x' + a.n : '') + (a.e < 0 ? '' : ' ' + (a.e - s.t).toFixed(1)));
    });
    return bits.join(', ');
  }

  // The sim answers through one function. This notes the seed of each fight, and takes the history before another fight wipes it.
  function listen() {
    var real = window.trainerCall; if (!real || real.heard) return;
    window.trainerCall = function (name, args) { if (name === 'start') { if (fight && !fight.history && !T.running()) close(); seed = JSON.parse(args).seed; } return real.apply(this, arguments); };
    window.trainerCall.heard = true;
  }
  function open() {
    var o = T.opt, keep = {}; ['dur', 'hint', 'coach', 'macro', 'pull', 'stealth', 'trap', 'boots', 'speeds', 'walker', 'line', 'dots'].forEach(function (k) { if (o[k] !== undefined) keep[k] = o[k]; });
    fight = { seed: T.seed ? T.seed() : seed, opt: keep, race: chosen('optRace'), racial: chosen('optRacial'), raceId: value('optRace'), racialId: value('optRacial'), auto: Object.keys(T.auto).filter(function (k) { return T.auto[k]; }), had: [], par: T.par(), watched: !!(window.WATCH && window.WATCH.was) };
    done = null; panel.hidden = true;
  }
  function close() {
    var s = T.state(); fight.history = T.call('history'); if (SPEC.walk) { fight.walks = T.call('walks'); fight.weaves = T.weaves(); } fight.judged = T.judged(); fight.t = s.t; fight.dur = s.dur; fight.dmg = s.dmg;
    if (s.t >= 10) { done = fight; endedAt = performance.now(); panel.hidden = false; form.hidden = true; ask.textContent = done.watched ? 'Did the list press something that looks wrong to you?' : ASK; openIt.setAttribute('aria-expanded', 'false'); note.textContent = words.value = ''; pick.innerHTML = ''; } fight = null;
  }

  // ---- the code: presses as numbers in base 64, five bits a letter, each one the time since the last press in tenths of a millisecond and which button
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function digits(n) { var o = ''; do { var d = n % 32; n = Math.floor(n / 32); o += ABC[d + (n ? 32 : 0)]; } while (n); return o; }
  function pack(h, keys) { var last = -600000, out = ''; h.forEach(function (p) { var t = Math.max(last, Math.round(p.At / 1e5)); out += digits((t - last) * keys.length + keys.indexOf(p.Key)); last = t; }); return out; }      // from a minute before the pull, so that no time is below nothing
  function unpack(text, keys) { var t = -600000, n = 0, by = 1, h = []; text.split('').forEach(function (c) { var d = ABC.indexOf(c); n += (d % 32) * by; by *= 32; if (d < 32) { t += Math.floor(n / keys.length); h.push({ At: t * 1e5, Key: keys[n % keys.length] }); n = 0; by = 1; } }); return h; }
  function code(f) {
    if (T.code) return T.code();
    if (f.walks && f.walks.length) return '';      // walking of the player's own does not fit
    var keys = [];
    f.history.forEach(function (p) { if (keys.indexOf(p.Key) < 0) keys.push(p.Key); });
    var o = f.opt, set = [o.dur, SPEC.pull ? o.pull : '', SPEC.stealth && o.stealth ? 1 : '', SPEC.walk ? [o.trap, o.boots, o.speeds ? JSON.stringify(o.speeds) : ''].join('/') : ''].join(',');
    return ['1', SPEC.id + (window.LIGHT_ENGINE && !/-light$/.test(SPEC.id) ? '-light' : ''), f.seed, f.raceId, f.racialId, set, keys.map(function (k) { return k.replace(/[{} ]/g, '').replace('SpellID:', 's').replace('ItemID:', 'i').replace('Tag:', 't'); }).join('+'), pack(f.history, keys)].join(' ');
  }
  function read(text) {
    var a = text.trim().split(' '), set = a[5].split(','), keys = a[6].split('+').map(function (k) { return k === 'cancel' ? k : '{' + k.replace(/^s/, 'SpellID: ').replace(/^i/, 'ItemID: ').replace(/,t/, ', Tag: ') + '}'; });
    return { spec: a[1], seed: +a[2], race: a[3], racial: a[4], dur: +set[0], pull: set[1], stealth: !!set[2], walk: set[3], history: unpack(a[7], keys) };
  }

  function sums(f) {
    var j = f.judged, dps = f.par.dps, mine = j.filter(function (e) { return e.state !== 'cancel' && e.state !== 'auto'; }), lost = 0;
    var walked = (f.weaves || []).filter(function (w) { return w.cost !== null; });      // as the page adds it up: a weave the player walked is priced whole
    walked.forEach(function (w) { lost += w.cost; }); j.forEach(function (e) { if (!walked.some(function (w) { return e.at > w.from && e.at <= w.to; })) lost += e.cost; });
    return { all: mine.length, count: function (st) { return mine.filter(function (e) { return e.state === st; }).length; }, kept: T.unpriced ? Math.round(100 * f.dmg / f.t / dps) + '% of the list\'s average, luck included' : (100 * Math.max(0, 1 - Math.max(0, lost) / (dps * f.t))).toFixed(1) + '% kept' };
  }
  function settings(f) { return (f.watched ? 'watched, the list played it, ' : '') + choices(f); }
  function choices(f) {
    if (T.settings) return T.settings();
    var o = f.opt; return [f.race, f.racial && 'racial ' + f.racial.toLowerCase(), SPEC.pull && 'pull presses ' + (o.pull === 'own' ? 'your own' : 'done for you'), SPEC.stealth && (o.stealth ? 'from stealth' : 'not from stealth'),
      SPEC.walk && 'walking ' + (o.walker === 'own' ? 'your own' : 'done for you') + ', trap reach ' + o.trap + ' yd', 'next press shown ' + ({ slip: 'after a mistake', always: 'always' }[o.hint] || 'never'), f.auto.length && 'pressed for you: ' + f.auto.map(nameOf).join(', ')].filter(Boolean).join(', ');
  }
  function version() { var made = document.querySelector('.made'); var d = new Date(document.lastModified); return 'page of ' + (isNaN(d) ? '?' : d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC') + (made ? ', sim ' + (made.textContent.match(/versions? ([\w.]*\w)/) || ['', '?'])[1] : ''); }
  function wanted(e) { return named(e.want) + (e.wantAt == null ? '' : ' at ' + fine(e.wantAt)); }
  function damage(e) { return Math.round(e.cost) + (e.err ? ' +/-' + Math.round(e.err) : ''); }

  // The whole log, for the file. Nothing in it says who or where you are.
  function write() {
    var f = done, j = f.judged, c = sums(f), n = c.count('bad'), L = [];
    L.push('Fight log: ' + document.title, '');
    L.push('Page: ' + SPEC.id + (window.LIGHT_ENGINE ? ' (light)' : '') + ', ' + version(), 'Settings: ' + clock(f.dur) + ' fight, ' + settings(f));
    L.push('Result: ' + clock(f.t) + ' played, ' + Math.round(f.dmg / f.t) + ' damage a second (the list averages ' + Math.round(f.par.dps) + '), ' + c.kept);
    L.push('Presses: ' + c.all + ', ' + c.count('ok') + ' good, ' + c.count('close') + ' slightly behind, ' + n + (T.unpriced ? ' off the list' : n === 1 ? ' mistake' : ' mistakes') + (c.count('asking') ? ', ' + c.count('asking') + ' not measured' : ''), '');
    L.push(pad('Time', 8) + pad('You pressed', 24) + pad('Verdict', 17) + pad('Cost', 11) + pad('The list wanted', 34) + 'You had');
    j.forEach(function (e, i) { L.push(pad(fine(e.at), 8) + pad(nameOf(e.key), 24) + pad(T.unpriced ? mark(e) : MARK[e.state] || e.state, 17) + pad((e.cost > 0 || e.graded) && e.state !== 'asking' ? damage(e) : '', 11) + pad(e.state === 'auto' || e.state === 'cancel' ? '' : wanted(e), 34) + (f.had[i] || '')); });
    L.push('', 'Cost is damage lost against the list, played on from that moment. +/- is how sure the measuring is.', 'The line below lets the fight be played again. Leave it in.');
    L.push(JSON.stringify({ v: 1, spec: SPEC.id, light: !!window.LIGHT_ENGINE, code: code(f), walks: f.walks, history: f.history, judged: j.map(function (e) { var r = {}; Object.keys(e).forEach(function (k) { if (k !== 'li' && k !== 'walks' && typeof e[k] !== 'object') r[k] = typeof e[k] === 'number' ? +e[k].toFixed(3) : e[k]; }); return r; }) }));
    return L.join('\r\n') + '\r\n';
  }

  // The report, for pasting. It holds the player's own words first, then as many of the marked presses as fit.
  function mark(e) { return e.state === 'bad' && T.unpriced ? 'off the list' : MARK[e.state].toLowerCase(); }
  function line(i) { var f = done, e = f.judged[i]; return fine(e.at) + ' ' + nameOf(e.key) + (e.state === 'bad' || e.state === 'close' ? ', ' + mark(e) + (T.unpriced ? '' : ', cost ' + damage(e)) : ', ' + MARK[e.state]) + '. List: ' + wanted(e) + (e.why ? ' (' + e.why + ')' : '') + (f.had[i] ? '. Had: ' + f.had[i] : ''); }
  function browser() {
    var u = navigator.userAgent, m = u.match(/(Edg|OPR|Firefox|FxiOS|CriOS|Chrome)\/(\d+)/) || u.match(/(Version)\/(\d+)/), os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : '';
    return (m ? ({ Edg: 'Edge', OPR: 'Opera', FxiOS: 'Firefox', CriOS: 'Chrome', Version: 'Safari' }[m[1]] || m[1]) + ' ' + m[2] : 'unknown') + (os ? ', ' + os : '');
  }
  function report() {
    var f = done, c = sums(f), which = pick.value, own = code(f), marked = [], out;
    f.judged.forEach(function (e, i) { if (String(i) !== which && (e.state === 'bad' || e.state === 'close')) marked.push(i); }); marked.sort(function (a, b) { return f.judged[b].cost - f.judged[a].cost; });
    function build(n, withCode) {
      var some = marked.slice(0, n).sort(function (a, b) { return a - b; });
      return ['**Spec:** ' + document.title.replace(/ trainer.*$/, '') + (window.LIGHT_ENGINE ? ' (light)' : ''),
        '**Your log:** ' + clock(f.t) + ' of ' + clock(f.dur) + ', ' + Math.round(f.dmg / f.t) + ' damage a second, ' + c.kept + ', ' + c.count('ok') + ' of ' + c.all + ' good. ' + settings(f),
        '**Which press looks wrong:** ' + (which === '' ? 'not sure' : line(+which)), '**What you\'d have pressed and why:** ' + (words.value.trim() || '(not said)'), '**Browser:** ' + browser() + ', ' + version()]
        .concat(some.length ? ['**' + (n < marked.length ? 'Costliest others marked:' : 'Others marked:') + '**'].concat(some.map(line)) : [], withCode ? ['**The fight, to play again:** `' + own + '`'] : ['The fight is in the file attached.']).join('\n');
    }
    var fits = !!own && build(0, true).length <= ROOM, n = marked.length; while (n > 0 && build(n, fits).length > ROOM) n--;
    out = build(n, fits); return { text: out, whole: fits };
  }

  // ---------------------------------------------------------------- the page
  var css = el('style', '', '#export[hidden],#export [hidden]{display:none!important}#export p{margin:0 0 8px;max-width:70ch}#export .btn{min-height:44px}#export .btn.go{background:var(--k,#fff);border-color:var(--k,#fff);color:#000}#export .acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '#export label{display:block;margin:14px 0 4px;font-weight:600}#export select,#export textarea{width:100%;max-width:70ch;box-sizing:border-box;display:block;background:#000;color:#fff;border:1px solid #777;border-radius:0;font:inherit;font-size:16px;padding:9px 10px}#export select{min-height:44px}#export textarea[readonly]{color:#d0d0d0;font-size:14px;line-height:1.45}#export form{margin-top:4px}#export form p{margin-top:12px}#export a{color:inherit}');
  document.head.appendChild(css);
  function button(cls, text, run) { var b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; }
  function field(text, box, id) { var l = el('label', '', text); box.id = id; l.htmlFor = id; form.appendChild(l); form.appendChild(box); return box; }
  function link(text, url) { var a = el('a', '', text); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; }
  var panel = el('div', 'panel'), form = el('form'), note = el('p'), openIt = button('btn', 'Report this fight', function () { form.hidden = !form.hidden; openIt.setAttribute('aria-expanded', !form.hidden); if (!form.hidden) { list(); fill(); pick.focus(); } });
  panel.id = 'export'; panel.hidden = form.hidden = true; form.onsubmit = function () { return false; }; openIt.setAttribute('aria-expanded', 'false');
  var ASK = 'Was a press marked wrong that looks right to you?', ask = el('p', '', ASK); panel.appendChild(ask); panel.appendChild(openIt); panel.appendChild(form);
  var pick = field('Which press looks wrong?', el('select'), 'exPick'), words = field('What would you have pressed, and why?', el('textarea'), 'exWords'), view = field('The whole report', el('textarea'), 'exView');
  words.rows = 2; words.maxLength = 400; view.rows = 9; view.readOnly = true;
  form.appendChild(el('p', '', 'This is all of it, and it stays on your computer until you paste it. The code in it, or the file for a long fight, says when you pressed what, so I can play your fight again.'));
  var acts = el('div', 'acts'), copy = button('btn go', 'Copy and open Discord', send), save = button('btn', 'Save the full log as a file', keepFile); acts.appendChild(copy); acts.appendChild(save); form.appendChild(acts);
  note.setAttribute('role', 'status'); form.appendChild(note);
  var where = el('p', 'small'); where.appendChild(document.createTextNode('It goes in the ')); where.appendChild(link('trainers forum', FORUM)); where.appendChild(document.createTextNode(' as a new post. Not in the server yet? ')); where.appendChild(link('Join it first', INVITE)); where.appendChild(document.createTextNode('.')); form.appendChild(where);
  after.insertAdjacentElement('beforebegin', panel);
  panel.addEventListener('keydown', function (ev) { ev.stopPropagation(); }); panel.addEventListener('keyup', function (ev) { ev.stopPropagation(); });      // Enter starts a fight on this page, and T is theatre
  pick.onchange = words.oninput = function () { note.textContent = ''; fill(); };

  function list() {
    var was = pick.value, f = done, groups = [['Marked', function (e) { return e.state === 'bad' || e.state === 'close'; }], ['The rest', function (e) { return e.state === 'ok' || e.state === 'asking'; }]];
    pick.innerHTML = ''; var none = el('option', '', 'Not sure, or something else'); none.value = ''; pick.appendChild(none);
    groups.forEach(function (g) { var o = el('optgroup'); o.label = g[0]; f.judged.forEach(function (e, i) { if (!g[1](e)) return; var x = el('option', '', fine(e.at) + ' ' + nameOf(e.key) + (e.state === 'ok' ? '' : ', ' + mark(e))); x.value = i; o.appendChild(x); }); if (o.children.length) pick.appendChild(o); });
    pick.value = was; if (pick.selectedIndex < 0) pick.value = '';
  }
  function fill() { if (!done || form.hidden) return; var r = report(); view.value = r.text; copy.textContent = r.whole ? 'Copy and open Discord' : 'Copy, save the file and open Discord'; }
  function keepFile() {
    var a = el('a'), url = URL.createObjectURL(new Blob([write()], { type: 'text/plain' })); a.href = url; a.download = 'fight-' + SPEC.id + '-' + done.seed + '.txt'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000); note.textContent = 'Saved as ' + a.download + '.';
  }
  function send() {
    var r = report(), old = function () { view.focus(); view.select(); return document.execCommand('copy'); };
    function then(ok) {
      if (!r.whole) keepFile();
      note.textContent = ok ? 'Copied. Paste it as a new post in the trainers forum' + (r.whole ? '.' : ', and attach the file that was just saved.') : 'The browser did not allow copying. Select the report above and copy it yourself.';
      if (ok) window.open(FORUM, '_blank', 'noopener');
    }
    if (navigator.clipboard) navigator.clipboard.writeText(r.text).then(function () { then(true); }, function () { then(old()); }); else then(old());
  }

  (function watch() {
    requestAnimationFrame(watch); listen(); var on = T.running(), s = T.state();
    if (on && !was) open();
    if (fight) { var j = T.judged(), h; for (var i = fight.had.length; i < j.length; i++) fight.had.push(h = h || had(before || s)); }
    if (fight && was && !on) close();
    if (done) { var left = done.judged.filter(function (e) { return e.state === 'asking'; }).length, hold = left > 0 && performance.now() - endedAt < LONGEST; if (openIt.disabled !== hold) { openIt.disabled = hold; openIt.textContent = hold ? 'Measuring the last presses' : 'Report this fight'; } }
    before = on ? s : null; was = on;
  })();
  window.FightExport = { text: function () { return done && write(); }, report: function () { return done && report(); }, read: read, pack: pack, unpack: unpack };
})();
