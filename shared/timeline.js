// The fight timeline: a look back over the fight you just played, and an optional strip of your last presses during one.
// It is a file of its own. It reads window.TRAINER and window.SPEC, changes nothing in trainer.js, and a page works without it.
//   <script src="shared/timeline.js"></script>   after trainer.js. The stylesheet beside it is loaded from here.
// FightTimeline.draw(element, fight) draws any fight handed to it as plain data, so a trainer with its own engine can use it too.
(function () {
  'use strict';
  var LATE = 0.3;      // a wait shorter than this, in seconds, is not drawn as one
  var ZOOM = [6, 11, 22, 36, 60];      // pixels a second, besides the whole fight
  var src = document.currentScript && document.currentScript.src;
  if (src) { var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = src.replace(/\.js(\?.*)?$/, '.css'); document.head.appendChild(css); }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function clock(t) { t = Math.max(0, t); var m = Math.floor(t / 60); return m + ':' + ('0' + Math.floor(t - m * 60)).slice(-2); }
  function fine(t) { var d = Math.round(Math.abs(t) * 10); return (t < -0.04 ? '-' : '') + Math.floor(d / 600) + ':' + ('0' + Math.floor(d % 600 / 10)).slice(-2) + '.' + d % 10; }
  function num(n) { return Math.round(n).toLocaleString('en-GB'); }
  function letters(n) { var w = n.replace(/[^A-Za-z ]/g, '').split(' ').filter(function (x) { return x && !/^(of|the|and)$/i.test(x); }); return w.length === 1 ? w[0].slice(0, 2) : w.map(function (x) { return x[0]; }).join('').slice(0, 3); }
  function plain(html) { var d = new DOMParser().parseFromString(html, 'text/html'); return d.body.textContent; }
  function icon(box, name) { if (name) box.style.backgroundImage = 'url(https://wow.zamimg.com/images/wow/icons/large/' + name + '.jpg)'; }
  function at(list, t) { var lo = 0, hi = list.length - 1, m; while (lo < hi) { m = (lo + hi + 1) >> 1; if (list[m][0] <= t) lo = m; else hi = m - 1; } return list[lo]; }
  function marked(p) { return p.state === 'bad' || p.state === 'close'; }

  // ---------------------------------------------------------------- drawing
  // fight: { name, t, dps, res: { name, max, pool }, rows: [{ key, name, icon, off }], presses: [{ key, at, len, off, state, cost, want, wantAt, tip }],
  //          cds: { key: [[from, to]] }, auras: [{ name, icon, kind, segs: [[from, to]], ends: [[t, when it was due to run out]] }], power: [[t, amount, combo points]], cut: [t], from: where it starts, below 0 when
  //          presses before the pull are the player's, list: { presses, cds, auras, power } from the list's own fight, or null }
  function draw(host, fight, keep) {
    host.innerHTML = ''; host.classList.add('ftl');
    var phone = host.clientWidth < 700, view = keep || { zoom: 2, left: 0, sel: null, both: false, touched: false }, from = fight.from || 0, span = fight.t - from, both = view.both && !!fight.list;
    var name = {}; fight.rows.forEach(function (r) { name[r.key] = r.name; });
    var slips = fight.presses.filter(marked), waiting = fight.presses.filter(function (p) { return p.state === 'asking'; }).length;
    var bad = slips.filter(function (p) { return p.state === 'bad'; }).length;

    host.appendChild(el('h2', '', 'Fight timeline'));
    var flat = fight.priced === false;      // the page says only whether a press was on the list
    host.appendChild(el('p', 'ftl-sum', flat ? (slips.length ? slips.length + (slips.length === 1 ? ' press' : ' presses') + ' off the list. Tap a mark to see why.' : 'Every press was on the list.') : waiting ? 'Still measuring ' + waiting + (waiting === 1 ? ' press.' : ' presses.') : !slips.length ? 'Nothing here cost enough to mark.' :
      (bad ? bad + (bad === 1 ? ' real mistake' : ' real mistakes') : 'No real mistakes') + (slips.length > bad ? ' and ' + (slips.length - bad) + ' slightly behind' : '') + '. Tap a mark to see why.'));

    // ---- the whole fight in one strip, with the part on screen framed
    var over = el('div', 'ftl-over'); over.setAttribute('aria-hidden', 'true');
    fight.presses.forEach(function (p) { var i = el('i', marked(p) ? p.state : ''); i.style.left = 100 * (p.at - from) / span + '%'; over.appendChild(i); });
    var frame = el('b'); over.appendChild(frame); host.appendChild(over);

    var bar = el('div', 'ftl-bar');
    function button(text, label, run) { var b = el('button', 'btn', text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = run; bar.appendChild(b); return b; }
    var prev = button('Previous mark', '', function () { hop(-1); }), next = button('Next mark', '', function () { hop(1); });
    var out = button('−', 'Zoom out', function () { zoom(view.zoom - 1); }), into = button('+', 'Zoom in', function () { zoom(view.zoom + 1); });
    out.classList.add('sq'); into.classList.add('sq');
    host.classList.toggle('both', both);
    if (fight.list) {
      var modes = el('div', 'ftl-modes'); modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', 'What to show');
      [['Your fight', false], ['Compare with the list', true]].forEach(function (m) { var b = el('button', '', m[0]); b.type = 'button'; b.setAttribute('aria-pressed', both === m[1]); b.onclick = function () { if (both === m[1]) return; view.both = m[1]; view.touched = true; view.focus = true; if (view.sel && fight.list.presses.indexOf(view.sel) >= 0 && !m[1]) view.sel = null; draw(host, fight, view); }; modes.appendChild(b); });
      host.insertBefore(modes, over); if (view.focus) { view.focus = false; modes.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }
    }
    if (both) host.insertBefore(differences(fight), over);
    prev.disabled = next.disabled = !slips.length; host.appendChild(bar);

    var why = el('div', 'ftl-why'); why.setAttribute('aria-live', 'polite'); host.appendChild(why);

    // ---- rows: names on the left, the fight scrolling on the right
    var grid = el('div', 'ftl-grid'), names = el('div', 'ftl-names'), scroll = el('div', 'ftl-scroll'), field = el('div', 'ftl-field');
    scroll.tabIndex = 0; scroll.setAttribute('role', 'group'); scroll.setAttribute('aria-label', 'Your fight over time. Left and right arrows step through your presses.');
    scroll.appendChild(field); grid.appendChild(names); grid.appendChild(scroll); host.appendChild(grid);
    var placed = [], marks = [], charts = [], pps = 1;
    function row(cls, title, note, pic) {
      var n = el('div', 'ftl-name ' + cls), r = el('div', 'ftl-row ' + cls), tx = el('span');
      if (pic) { var t = el('i', 'ftl-pic', letters(title)); var im = el('s'); icon(im, pic); t.appendChild(im); n.appendChild(t); }
      tx.appendChild(el('span', '', phone ? title.replace('Shadow Word:', 'SW:') : title)); if (note) tx.appendChild(el('small', '', note)); n.appendChild(tx); names.appendChild(n); field.appendChild(r); return r;
    }
    function put(r, cls, from, to, least) { var d = el('div', cls); r.appendChild(d); placed.push([d, from, to, least || 0]); return d; }

    var axis = row('axis', ''), lp = fight.list ? fight.list.presses : [];
    if (both) [['You', fight.presses, ''], ['The list', lp, ' them']].forEach(function (x) { var r = row('lane' + x[2], x[0], x[1].filter(function (p) { return !p.off; }).length + ' presses'); x[1].forEach(function (p) { block(r, p, x[2]); }); });
    var waits = slips.filter(function (p) { return p.wantAt != null && p.at - p.wantAt > LATE; }).concat(fight.presses.filter(function (p) { return p.gap; }));
    if (waits.length) {
      var wr = row('waits', flat ? 'Nothing going' : 'Waited too long');
      waits.forEach(function (p) { var d = put(wr, 'ftl-wait', p.gap ? p.at - p.gap : p.wantAt, p.at, 4); d.appendChild(el('span', '', (p.gap || p.at - p.wantAt).toFixed(1) + ' s')); d.onclick = function () { pick(p, false); }; });
    }
    fight.rows.forEach(function (q) {
      var mine = fight.presses.filter(function (p) { return p.key === q.key; }), theirs = lp.filter(function (p) { return p.key === q.key; });
      if (!mine.length && !theirs.length) return;
      var r = row('press', q.name, fight.list ? 'you ' + mine.length + ', list ' + theirs.length : (mine.length === 1 ? 'once' : mine.length + ' times'), q.icon);
      (fight.cds[q.key] || []).forEach(function (c) { put(r, 'ftl-cd', c[0], c[1]); });
      if (both) { (fight.list.cds[q.key] || []).forEach(function (c) { put(r, 'ftl-cd them', c[0], c[1]); }); theirs.forEach(function (p) { block(r, p, ' them'); }); }
      else theirs.forEach(function (p) { put(r, 'ftl-list', p.at, p.at, 3); });
      mine.forEach(function (p) { block(r, p, ''); });
    });
    // one press, drawn as long as it kept its player busy
    function block(r, p, whose) {
      var q = fight.rows.filter(function (x) { return x.key === p.key; })[0] || { name: '?' }, d = put(r, 'ftl-press ' + p.state + (p.off ? ' off' : '') + whose, p.at, p.at + p.len, p.off ? 5 : 3), s = el('s');
      d.appendChild(el('span', '', letters(q.name))); icon(s, q.icon); d.appendChild(s);
      if (marked(p)) d.appendChild(el('em', '', p.state === 'bad' ? '✗' : '~'));
      d.onclick = function () { pick(p, false); }; marks.push([p, d]);
    }
    fight.auras.forEach(function (a, i) {
      var theirs = fight.list && fight.list.auras[i], up = share(a.segs, fight.t), r;
      if (!a.segs.length && !(theirs && theirs.segs.length)) return;
      r = row('aura', a.name, 'up ' + up + '%' + (theirs ? ', list ' + share(theirs.segs, fight.t) + '%' : ''), a.icon);
      a.segs.forEach(function (c) { put(r, 'ftl-up', c[0], c[1], 2); });
      if (theirs) theirs.segs.forEach(function (c) { put(r, 'ftl-lup', c[0], c[1], 2); });
    });
    if (fight.res && fight.power.length) {
      var full = fight.res.pool ? capped(fight.power, fight.res.max, fight.t) : [], lost = full.reduce(function (n, c) { return n + c[1] - c[0]; }, 0);
      var pr = row('power', fight.res.name, !fight.res.pool ? '' : lost ? 'full for ' + lost.toFixed(1) + ' s' : 'never full');
      charts.push([pr, 1, fight.res.max, fight.power]); if (both) charts.push([pr, 1, fight.res.max, fight.list.power, true]); full.forEach(function (c) { put(pr, 'ftl-full', c[0], c[1], 2); });
      if (fight.res.points) { var cr = row('points', 'Combo points'); charts.push([cr, 2, 5, fight.power]); if (both) charts.push([cr, 2, 5, fight.list.power, true]); }
    }
    if (both && slips.length && !flat) { var sum = 0, steps = [[from, 0]]; slips.forEach(function (p) { sum += p.cost; steps.push([p.at, sum]); }); charts.push([row('lost', 'Damage lost', num(sum) + ' in all'), 1, sum, steps, false, true]); }
    if (from < 0) put(field, 'ftl-pull', 0, 0, 2);
    var line = el('div', 'ftl-line'); field.appendChild(line);

    function lay() {
      var room = Math.max(200, scroll.clientWidth), whole = room / span; pps = view.zoom < 0 ? whole : Math.max(whole, ZOOM[view.zoom]);
      var wide = Math.floor(span * pps); field.style.width = wide + 'px'; field.classList.toggle('far', pps < 16);
      placed.forEach(function (x) { var a = (Math.max(from, x[1]) - from) * pps, w = (Math.min(fight.t, x[2]) - Math.max(from, x[1])) * pps, tile = x[0].classList.contains('off') && pps >= 16; x[0].style.left = a.toFixed(1) + 'px'; x[0].style.width = Math.max(x[3], tile ? 22 : w - (x[3] ? 1.5 : 0)).toFixed(1) + 'px'; x[0].classList.toggle('thin', w < 34); });
      axis.innerHTML = ''; var step = [1, 2, 5, 10, 15, 30, 60, 120].filter(function (s) { return s * pps >= 54; })[0] || 120;
      for (var t = 0; t <= fight.t; t += step) { var k = el('span', '', clock(t)); if ((t - from) * pps > wide - 32) break; k.style.left = (t - from) * pps + 'px'; axis.appendChild(k); }
      field.style.setProperty('--step', step * pps + 'px'); field.style.setProperty('--pull', -from * pps + 'px');
      charts.forEach(function (c) { plot(c[0], c[1], c[2], wide, c[3], c[4], c[5]); });
      out.disabled = view.zoom < 0; into.disabled = view.zoom >= ZOOM.length - 1; if (view.sel) mark(); framed();
    }
    function plot(r, col, max, wide, data, theirs, stepped) {
      var h = r.clientHeight, d = '', last = null, flat = null, jump = col === 2 || stepped;
      data.forEach(function (p) {
        var y = (h - (h - 2) * Math.min(1, p[col] / max)).toFixed(1), x = (Math.max(0, p[0] - from) * pps).toFixed(1); if (y === last) { flat = x; return; }
        d += last === null ? 'V' + y + 'H' + x : jump ? 'H' + x + 'V' + y : (flat ? 'H' + flat : '') + 'L' + x + ' ' + y; last = y; flat = null;
      });
      var cls = theirs ? 'them' : 'you', was = r.querySelector('svg.' + cls); if (was) was.remove();
      var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('class', cls); s.setAttribute('width', wide); s.setAttribute('height', h);
      path.setAttribute('d', theirs ? 'M0 ' + d.slice(1) + 'H' + wide : 'M0 ' + h + d + 'H' + wide + 'V' + h + 'Z'); s.appendChild(path); r.insertBefore(s, theirs ? null : r.firstChild);
    }
    function zoom(z) {
      var mid = view.sel && onScreen(view.sel.at) ? view.sel.at - from : (scroll.scrollLeft + scroll.clientWidth / 2) / pps, whole = scroll.clientWidth / span;
      z = Math.max(-1, Math.min(ZOOM.length - 1, z)); while (z >= 0 && z < ZOOM.length - 1 && ZOOM[z] <= whole) z += z < view.zoom ? -1 : 1;      // steps that would show the same as the whole fight are passed over
      view.zoom = z; view.touched = true; lay(); scroll.scrollLeft = mid * pps - scroll.clientWidth / 2; framed();
    }
    function onScreen(t) { var x = (t - from) * pps - scroll.scrollLeft; return x >= 0 && x <= scroll.clientWidth; }
    function framed() { var w = field.offsetWidth || 1; view.left = scroll.scrollLeft / w; frame.style.left = 100 * scroll.scrollLeft / w + '%'; frame.style.width = Math.min(100, 100 * scroll.clientWidth / w) + '%'; }
    scroll.addEventListener('scroll', framed, { passive: true });
    function drag(ev) { var b = over.getBoundingClientRect(); view.touched = true; scroll.scrollLeft = (ev.clientX - b.left) / b.width * field.offsetWidth - scroll.clientWidth / 2; }
    over.addEventListener('pointerdown', function (ev) { over.setPointerCapture(ev.pointerId); drag(ev); });
    over.addEventListener('pointermove', function (ev) { if (over.hasPointerCapture(ev.pointerId)) drag(ev); });

    // ---- one press, explained
    function hop(by) { var now = view.sel ? view.sel.at : by > 0 ? from - 1 : fight.t + 1, l = by > 0 ? slips : slips.slice().reverse(), hit = l.filter(function (p) { return by > 0 ? p.at > now : p.at < now; })[0] || l[0]; if (hit) pick(hit, true); }
    function pick(p, go) {
      view.sel = p; if (go !== null) view.touched = true; mark(); tell(p);
      if (go) { var x = (p.at - from) * pps - scroll.clientWidth / 2, still = go === 'now' || matchMedia('(prefers-reduced-motion: reduce)').matches; scroll.scrollTo({ left: x, behavior: still ? 'auto' : 'smooth' }); }
    }
    function mark() { marks.forEach(function (m) { m[1].classList.toggle('sel', m[0] === view.sel); }); line.style.left = (view.sel.at - from) * pps + 'px'; line.style.display = 'block'; }
    function tell(p) {
      why.innerHTML = ''; var theirs = lp.indexOf(p) >= 0, head = el('p', 'ftl-head ' + (theirs ? 'them' : p.state)), n = name[p.key], w = name[p.want] || 'something else', gap = p.wantAt == null ? 0 : p.at - p.wantAt, same = p.want === p.key;
      head.appendChild(el('time', '', fine(p.at))); head.appendChild(el('b', '', n));
      head.appendChild(el('span', '', theirs ? 'the list, in its own fight' : { ok: 'good', bad: flat ? '✗ off the list' : '✗ real mistake', close: '~ slightly behind', asking: 'being measured', auto: 'pressed for you' }[p.state])); why.appendChild(head);
      if (marked(p)) {
        var text = p.want === 'wait' ? 'The list waits here.' : same ? (flat ? 'The right spell, at the wrong moment.' : gap > 0.05 ? 'The right press, ' + gap.toFixed(1) + ' s late.' : 'Pressed before the list would have used it.') : !p.want ? 'The list waits here.' : gap < -0.6 ? 'Too soon. The list waits ' + (-gap).toFixed(1) + ' s, then presses ' + w + '.' :
          'The list presses ' + w + ' here' + (gap > LATE ? ', ' + gap.toFixed(1) + ' s earlier.' : '.');
        why.appendChild(el('p', '', flat ? text + (p.why ? ' Why: ' + p.why.replace(/\.$/, '') + '.' : '') : text + ' It cost about ' + num(p.cost) + ' damage, or ' + (p.cost / fight.dps).toFixed(1) + ' s of the list\'s.'));
        if (p.tip) why.appendChild(el('p', '', 'From the list: ' + p.tip + '.'));
      } else if (p.state === 'ok' && p.want && !same) why.appendChild(el('p', '', 'The list presses ' + w + ' here, with no real difference.'));
      why.appendChild(el('p', 'ftl-then', then(p.at, theirs)));
    }
    function then(t, theirs) {
      var f = theirs ? fight.list : fight, bits = [], up = [], down = [], s = f.power.length ? at(f.power, t - 0.01) : null;
      if (s && fight.res) bits.push((theirs || fight.watched ? 'It' : 'You') + ' had ' + (fight.res.pool ? Math.floor(s[1]) + ' ' + fight.res.name.toLowerCase() : Math.round(100 * s[1] / fight.res.max) + '% ' + fight.res.name.toLowerCase()) + (fight.res.points ? ' and ' + s[2] + (s[2] === 1 ? ' combo point' : ' combo points') : '') + '.');
      f.auras.forEach(function (a, i) { var on = a.segs.filter(function (c) { return c[0] < t - 0.01 && c[1] > t - 0.01; })[0], left = on && a.ends && a.ends.length ? at(a.ends, t - 0.01)[1] - t : 0; if (on) up.push(a.name + (left > 0.05 ? ' (' + left.toFixed(1) + ' s left)' : '')); else if (a.kind !== 'proc' && share(a.segs, fight.t) >= 40) down.push(a.name); });
      if (up.length) bits.push('Up: ' + up.join(', ') + '.'); if (down.length) bits.push('Not up: ' + down.join(', ') + '.'); return bits.join(' ');
    }
    if (!view.sel && !slips.length) why.appendChild(el('p', '', 'Tap any press to see what ' + (fight.watched ? 'the list' : 'you') + ' had at the time.'));
    // The trainer starts a fight on Enter, so keys used in here stay in here.
    host.onkeydown = function (ev) {
      if (/^(Enter|Space|Arrow)/.test(ev.code)) ev.stopPropagation(); if (document.activeElement !== scroll || !/^Arrow(Left|Right)$/.test(ev.code)) return;
      ev.preventDefault(); var l = lp.indexOf(view.sel) >= 0 ? lp : fight.presses, i = l.indexOf(view.sel), j = i < 0 ? 0 : Math.max(0, Math.min(l.length - 1, i + (ev.code === 'ArrowRight' ? 1 : -1))); if (l[j]) pick(l[j], true);
    };

    // ---- a mouse gets a reading under it
    var tip = el('div', 'ftl-tip'); grid.appendChild(tip);
    scroll.addEventListener('pointermove', function (ev) {
      if (ev.pointerType !== 'mouse') return; var b = scroll.getBoundingClientRect(), t = (ev.clientX - b.left + scroll.scrollLeft) / pps + from, hit = marks.filter(function (m) { return m[1] === ev.target; })[0], g = grid.getBoundingClientRect();
      if (t > fight.t) { tip.style.display = 'none'; return; }
      var s = fight.power.length ? at(fight.power, t) : null; tip.textContent = hit ? fine(hit[0].at) + ' ' + name[hit[0].key] + (lp.indexOf(hit[0]) >= 0 ? ', the list' : '') + ({ bad: flat ? ', off the list' : ', real mistake', close: ', slightly behind' }[hit[0].state] || '') : fine(t) + (s && fight.res ? ', ' + num(s[1]) + ' ' + fight.res.name.toLowerCase() : '');
      tip.style.display = 'block'; tip.style.left = Math.min(ev.clientX - g.left + 12, g.width - tip.offsetWidth - 4) + 'px'; tip.style.top = ev.clientY - g.top + 16 + 'px';
    });
    scroll.addEventListener('pointerleave', function () { tip.style.display = 'none'; });

    var key = el('ul', 'ftl-key');
    [['ftl-press ok', 'your press, as long as it kept you busy'], ['ftl-press bad', flat ? 'off the list' : 'real mistake']].concat(flat ? [] : [['ftl-press close', 'slightly behind']], [['ftl-cd', 'on cooldown']],fight.list ? [[both ? 'ftl-press them' : 'ftl-list', 'the list, in a fight of its own']] : []).forEach(function (x) { var li = el('li'); li.appendChild(el('i', x[0])); li.appendChild(document.createTextNode(x[1])); key.appendChild(li); });
    host.appendChild(key);
    if (fight.list) host.appendChild(el('p', 'small', 'The list plays a separate fight, so its procs and crits fall differently. ' + (both ? 'Tap one of its presses to see what it had when it chose that. ' : '') + 'The marks on your presses come from your own fight.'));

    var left = view.left; lay(); scroll.scrollLeft = left * field.offsetWidth; framed();
    if (view.sel) pick(view.sel, null);
    if (!view.touched && !waiting && slips.length) pick(flat ? slips[0] : slips.slice().sort(function (a, b) { return b.cost - a.cost; })[0], 'now'), view.touched = false;      // opens on the one that cost most
    if (host.ftlSize) host.ftlSize.disconnect();
    var wide = scroll.clientWidth; host.ftlSize = new ResizeObserver(function () { if (scroll.clientWidth === wide || !scroll.clientWidth) return; wide = scroll.clientWidth; var l = view.left; lay(); scroll.scrollLeft = l * field.offsetWidth; framed(); }); host.ftlSize.observe(scroll);
    return view;
  }

  function share(segs, t) { var n = 100 * Math.min(1, segs.reduce(function (n, c) { return n + Math.max(0, Math.min(t, c[1]) - Math.max(0, c[0])); }, 0) / t); return n > 99 && n < 99.95 ? 99 : Math.round(n); }
  function capped(power, max, end) { var res = [], from = null; power.forEach(function (p) { if (p[1] >= max - 0.01) { if (from === null) from = Math.max(0, p[0]); } else if (from !== null) { res.push([from, p[0]]); from = null; } }); if (from !== null) res.push([from, end]); return res.filter(function (c) { return c[1] - c[0] > 0.15; }); }
  function seconds(segs) { return segs.reduce(function (n, c) { return n + c[1] - c[0]; }, 0); }
  function idle(presses, end) { var free = 0, n = 0; presses.forEach(function (p) { if (p.off || p.at < 0) return; if (p.at - free > 0.15) n += p.at - free; free = Math.max(free, p.at + p.len); }); return n + Math.max(0, end - free); }

  // Where the two fights differ most, each difference put in seconds so that unlike things can be set in order.
  function differences(fight) {
    var l = fight.list, t = fight.t, all = [], box = el('div', 'ftl-diff');
    function add(what, a, b, weight, unit, least) { if (Math.abs(a - b) >= least) all.push({ what: what, a: a, b: b, w: Math.abs(a - b) * weight, unit: unit }); }
    fight.auras.forEach(function (x, i) { if (x.kind !== 'proc' && l.auras[i] && (x.main || fight.rows.some(function (q) { return q.name === x.name; }))) add(x.name + ' up', share(x.segs, t), share(l.auras[i].segs, t), t / 100, '%', 5); });
    fight.rows.forEach(function (q) { var n = function (f) { return f.presses.filter(function (p) { return p.key === q.key; }).length; }, a = n(fight), b = n(l); add(q.name + ' pressed', a, b, 1.5, '', Math.min(a, b) <= 3 ? 1 : 2); });
    if (!(fight.res && fight.res.pool)) add('Time with nothing going', idle(fight.presses, t), idle(l.presses, t), 1, ' s', 2);
    if (fight.res && fight.res.pool) add(fight.res.name + ' full', seconds(capped(fight.power, fight.res.max, t)), seconds(capped(l.power, fight.res.max, t)), 1, ' s', 1);
    all.sort(function (a, b) { return b.w - a.w; }); box.appendChild(el('h3', '', all.length ? 'Biggest differences' : 'No big differences: you pressed much as the list does.'));
    if (!all.length) return box;
    var table = el('table'), head = el('tr'); ['', 'You', 'The list'].forEach(function (x) { head.appendChild(el('th', x ? 'num' : '', x)); }); table.appendChild(head);
    all.slice(0, 5).forEach(function (d) {
      var tr = el('tr'), top = Math.max(d.a, d.b) || 1; tr.appendChild(el('td', '', d.what));
      [[d.a, 'you'], [d.b, 'them']].forEach(function (x) { var td = el('td', 'num ' + x[1], (d.unit === ' s' ? x[0].toFixed(1) : x[0]) + d.unit), i = el('i'); i.style.width = 100 * x[0] / top + '%'; td.appendChild(i); tr.appendChild(td); }); table.appendChild(tr);
    });
    box.appendChild(table); return box;
  }

  // ---------------------------------------------------------------- recording: fed the sim's state again and again, keeps only what changes
  function Recorder(T, SPEC) {
    var r = { cds: {}, power: [], casts: [], auras: SPEC.track.map(function (x) { return { name: x.name.replace(/ [IVX]+$/, ''), icon: x.icon, kind: x.kind, main: x.main, segs: [], ends: [] }; }) }, cd = {}, on = [], cast = null, ending = [];
    r.feed = function (s) {
      var t = s.t, pool = s.men || s.mrage; if (r.start == null) r.start = t;
      var last = r.power[r.power.length - 1], have = s.men ? s.en : s.mrage ? s.rage : s.mana;
      if (!last || t - last[0] >= 0.1 || (s.men ? s.cp : 0) !== last[2]) r.power.push([+t.toFixed(2), pool ? +have.toFixed(1) : Math.round(have), s.men ? s.cp : 0]);
      r.max = s.men || s.mrage || s.mmana; r.res = s.men ? 'Energy' : s.mrage ? 'Rage' : 'Mana'; r.pool = !!pool; r.points = !!s.men;
      s.b.forEach(function (b) {
        var c = cd[b.key]; if (b.cd <= 1.6) return;
        if (c && Math.abs(b.r - c[1]) > 0.01) { if (b.r <= t) { c[1] = Math.min(c[1], t); c = cd[b.key] = null; } else if (t < c[1] - 0.05) c[1] = b.r; else c = null; }
        if (!c && b.r > t + 0.05) { c = cd[b.key] = [Math.max(t - 0.3, Math.min(t, b.r - b.cd)), b.r]; (r.cds[b.key] = r.cds[b.key] || []).push(c); }
      });
      SPEC.track.forEach(function (x, i) {
        var a = null, seg = on[i]; (x.on === 'target' ? s.target : s.self).forEach(function (y) { if ((y.id === x.id || (x.ids && x.ids.indexOf(y.id) >= 0)) && (!x.like || y.l.indexOf(x.like) >= 0) && y.tag !== -1 && (y.e < 0 || y.e > t) && (!a || y.e > a.e)) a = y; });
        if (seg && !a) { seg[1] = Math.min(seg[1], t); on[i] = null; } else if (a && !seg) r.auras[i].segs.push(on[i] = [a.s, a.e < 0 ? 1e4 : a.e]); else if (a) seg[1] = a.e < 0 ? 1e4 : a.e;
        if (a && Math.abs(a.e - ending[i]) > 0.01 || a && ending[i] == null) r.auras[i].ends.push([+t.toFixed(2), +a.e.toFixed(2)]);      // when it was due to run out, before and after each refresh
        ending[i] = a ? a.e : null;
      });
      if (s.cast) { if (!cast || cast.s !== s.cast.s) r.casts.push(cast = { key: T.shown(s.cast.key) || s.cast.key, s: s.cast.s, e: s.cast.e, seen: t }); cast.seen = t; cast.e = s.cast.e; } else if (cast) { if (t < cast.e - 0.05) cast.e = t; cast = null; }
    };
    r.length = function (key, from, gcd) { var c = r.casts.filter(function (x) { return x.key === key && Math.abs(x.s - from) < 0.12; })[0]; return c ? Math.max(c.e - c.s, 0.1) : gcd; };
    return r;
  }

  window.FightTimeline = { draw: draw, last: function () { return null; } };
  var T = window.TRAINER, SPEC = window.SPEC; if (!T || !SPEC || !document.getElementById('summary')) return;

  function nameOf(k) { var i = T.info[k]; return i && (SPEC.names[i.id] || (SPEC.items && SPEC.items[i.item])) || 'Something else'; }
  function iconOf(k) { var i = T.info[k]; return i && SPEC.icons[i.id]; }
  function tipFor(k) { var i = T.info[k], l = i && SPEC.list.filter(function (x) { return x.ids.indexOf(i.id) >= 0; })[0]; return l ? plain(l.text).replace(/\.$/, '') : ''; }
  function gcdOf(k) { return T.info[k] ? T.info[k].gcd : 1.5; }
  function shift(rec, z) { if (!z) return rec; rec.start -= z; rec.power.forEach(function (p) { p[0] -= z; }); rec.casts.forEach(function (c) { c.s -= z; c.e -= z; }); rec.auras.forEach(function (a) { a.segs.concat(a.ends).forEach(function (c) { c[0] -= z; if (c[1] < 1e4) c[1] -= z; }); }); Object.keys(rec.cds).forEach(function (k) { rec.cds[k].forEach(function (c) { c[0] -= z; c[1] -= z; }); }); return rec; }
  function press(rec, k, t, state) { return { key: k, at: +t.toFixed(3), len: +(gcdOf(k) ? rec.length(k, t, gcdOf(k)) : 0).toFixed(2), off: !gcdOf(k), state: state }; }
  function trim(rec, t) {
    Object.keys(rec.cds).forEach(function (k) { rec.cds[k] = rec.cds[k].filter(function (c) { return c[1] > 0.1; }); });      // what only waits for the pull is not on cooldown
    [].concat.apply([], rec.auras.map(function (a) { return a.segs; }).concat(Object.keys(rec.cds).map(function (k) { return rec.cds[k]; }))).forEach(function (c) { c[0] = +c[0].toFixed(2); c[1] = +Math.min(t, c[1]).toFixed(2); }); return rec; }
  // a cast that is cut short by the next one is only as long as the time it had
  function tidy(list) { var g = list.filter(function (p) { return !p.off; }); g.forEach(function (p, i) { if (g[i + 1]) p.len = +Math.min(p.len, g[i + 1].at - p.at).toFixed(2); }); return list; }
  function fightOf(rec, t, list) {
    var j = T.judged().filter(function (e) { return e.state !== 'cancel'; }).sort(function (a, b) { return a.at - b.at; }), rows = T.order.slice(); j.forEach(function (e) { if (rows.indexOf(e.key) < 0) rows.push(e.key); });
    var own = SPEC.pull && T.opt.pull === 'own' ? j.concat(list ? list.presses : []).reduce(function (n, e) { return Math.min(n, e.at); }, 0) : 0;
    return { name: SPEC.id, priced: !T.unpriced, t: t, from: own < 0 ? Math.floor(own * 2 - 0.4) / 2 : 0, dps: T.unpriced ? 0 : T.par().dps, res: { name: rec.res, max: rec.max, pool: rec.pool, points: rec.points }, rows: rows.map(function (k) { return { key: k, name: nameOf(k), icon: iconOf(k) }; }), cds: rec.cds, auras: rec.auras, power: rec.power, list: list,
      presses: tidy(j.map(function (e) { var p = press(rec, e.key, e.at, e.state), w = e.want && (T.shown(e.want) || e.want); if (marked(e) || w && w !== e.key) { p.want = w; p.wantAt = e.wantAt == null ? null : +e.wantAt.toFixed(2); } if (marked(e)) { p.cost = Math.round(e.cost); p.tip = T.rule ? T.rule(e.rule) : tipFor(w); p.why = e.why; } if (e.gap) p.gap = +e.gap.toFixed(2); return p; })) };
  }

  // The list's own fight, played on the page's sim once yours is over, a few milliseconds at a time so the page stays quick.
  // It asks for each press at the moment it is due, as you had to. A new fight of yours ends it.
  function listFight(from, to, then) {
    if (T.listFight) {      // an older page plays it itself, at once
      var turn = ++run; setTimeout(function () { if (turn !== run || T.running()) return; var g = T.listFight(to, Recorder, { shift: shift }); if (!g) return; trim(g.rec, to); then({ presses: tidy(g.presses.map(function (j) { return press(g.rec, j.key, j.at, 'ok'); })), auras: g.rec.auras, cds: g.rec.cds, power: g.rec.power.filter(function (p) { return p[0] <= to; }) }); }, 30); return;
    }
    var seed = 1 + Math.floor(Math.random() * 2e9), rec = Recorder(T, SPEC), done = [], s = T.call('start', { seed: seed }), t = SPEC.pull && T.opt.pull === 'own' ? from : 0, due = null, mine = ++run, steps = 0;      // it has the same time before the pull as you had
    s = T.call('advance', { to: t }); rec.feed(s);
    (function go() {
      if (mine !== run || T.running()) return;
      var stop = performance.now() + 8;
      try {
        while (performance.now() < stop) {
          if (t >= to || s.over || ++steps > 6000) { trim(rec, to); then({ presses: tidy(done.filter(function (p) { return p.at < to; }).map(function (p) { return press(rec, p.key, p.at, 'ok'); })), auras: rec.auras, cds: rec.cds, power: rec.power }); return; }
          if (!due) { due = (T.call('next', { seed: seed, to: t, count: 4, luck: 1 + steps }) || []).filter(function (x) { return x.key !== 'in' && x.key !== 'out'; })[0] || { at: t + 0.5 }; due.asked = t; }
          var left = due.at - t;
          if (!due.key || left > 0.02) { t += Math.min(0.25, Math.max(0.001, left)); s = T.call('advance', { to: t }); rec.feed(s); if (t - due.asked > (SPEC.walk ? 0.2 : 0.6) && left > (SPEC.walk ? 0.05 : 0.3) || !due.key) due = null; continue; }
          t = Math.max(t, due.at + 0.000001); s = T.call('advance', { to: t }); var r = T.call('press', { key: due.key }), k = T.shown(due.key) || due.key; s = r.state; due = null;
          if (r.res === 'cast') { done.push({ key: k, at: s.t }); rec.feed(s); t += 0.001; } else { t += 0.05; s = T.call('advance', { to: t }); if (r.res === 'queued') done.push({ key: k, at: s.t }); }
        }
      } catch (e) { console.error(e); return; }
      setTimeout(go, 0);
    })();
  }

  // ---------------------------------------------------------------- the page
  var panel = el('div', 'panel'), run = 0, rec = null, was = false, shown = null, view = null, look = '';
  panel.id = 'timeline'; panel.hidden = true; document.getElementById('summary').insertAdjacentElement('afterend', panel);
  function states() { return T.judged().map(function (e) { return e.state; }).join(); }
  // A redraw replaces everything in the panel, so it waits while the panel is being pressed, scrolled or stepped through, and gives the focus back.
  var held = false, touched = -1e9, due = false;
  function busy() { return held || performance.now() - touched < 500; }
  panel.addEventListener('pointerdown', function () { held = true; }, true);
  ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { window.addEventListener(n, function () { if (held) { held = false; touched = performance.now(); } }, true); });
  ['scroll', 'keydown', 'click'].forEach(function (n) { panel.addEventListener(n, function () { touched = performance.now(); }, true); });
  function label(e) { return e.getAttribute('aria-label') || e.textContent; }
  function show() {
    var was = panel.contains(document.activeElement) ? label(document.activeElement) : null; due = false;
    var sel = view && view.sel && view.sel.at; shown.fight = fightOf(shown.rec, shown.t, shown.list); shown.fight.watched = shown.watched; look = states(); panel.hidden = false;
    if (view) view.sel = sel == null ? null : shown.fight.presses.filter(function (p) { return p.at === sel; })[0] || null; view = draw(panel, shown.fight, view);
    if (was !== null) { var to = [].filter.call(panel.querySelectorAll('button, .ftl-scroll'), function (e) { return label(e) === was; })[0]; if (to) to.focus({ preventScroll: true }); }
  }
  setInterval(function () { if (shown && !T.running() && !busy() && (due || states() !== look)) show(); }, 300);
  window.FightTimeline.last = function () { return shown && shown.fight; };

  // ---- the strip of recent presses
  var KEEP = 'trainers-recent', strip = el('div', 'ftl-recent'), tiles = [], SPAN = 10, recent = true;
  try { recent = localStorage.getItem(KEEP) !== 'off'; } catch (e) {}
  strip.setAttribute('aria-hidden', 'true'); (document.getElementById('cluster') || document.getElementById('mid')).appendChild(strip);
  var group = el('div', 'group'), seg = el('div', 'seg'); group.appendChild(el('span', '', 'Your last presses')); group.appendChild(seg);
  [['On', true], ['Off', false]].forEach(function (x) { var b = el('button', '', x[0]); b.type = 'button'; b.onclick = function () { recent = x[1]; try { localStorage.setItem(KEEP, recent ? 'on' : 'off'); } catch (e) {} paint(); this.blur(); }; seg.appendChild(b); });
  var home = document.getElementById('optHint') || document.getElementById('optNums'); if (home) home.closest('.controls').appendChild(group);
  function paint() { seg.children[0].className = recent ? 'on' : ''; seg.children[1].className = recent ? '' : 'on'; strip.classList.toggle('on', recent); window.dispatchEvent(new Event('resize')); }
  function slide() {
    var j = T.judged(), now = T.now(), wide = strip.clientWidth, px = wide / SPAN; if (tiles.length > j.length) { strip.innerHTML = ''; tiles = []; }
    for (var i = Math.max(0, j.length - 24); i < j.length; i++) {
      var e = j[i], d = tiles[i], x = wide - 13 - (now - e.at) * px;
      if (e.state === 'cancel') { tiles[i] = tiles[i] || null; continue; }
      if (!d && x > -30) { d = tiles[i] = el('div', '', letters(nameOf(e.key))); var im = el('s'); icon(im, iconOf(e.key)); d.appendChild(im); d.appendChild(el('em')); strip.appendChild(d); }
      if (!d) continue; if (x < -30) { d.remove(); continue; }
      d.style.transform = 'translateX(' + x.toFixed(1) + 'px)'; if (d.dataset.s !== e.state) { d.dataset.s = e.state; d.className = e.state; d.lastChild.textContent = { bad: '✗', close: '~' }[e.state] || ''; }
    }
    tiles.length = Math.max(tiles.length, j.length);
  }
  paint();

  (function watch() {
    requestAnimationFrame(watch); var on = T.running(), s = T.state();
    if (on && !was) { run++; rec = Recorder(T, SPEC); shown = null; view = null; panel.hidden = true; strip.innerHTML = ''; tiles = []; }
    if (on && s) { rec.feed(s); if (recent) slide(); }
    if (!on && was && s && s.t >= 10 && T.judged().length) { if (T.zero) shift(rec, T.zero()); rec.feed(s); var t = +Math.min(s.t, s.dur).toFixed(2); shown = { rec: trim(rec, t), t: t, list: null, watched: !!(window.WATCH && window.WATCH.was) }; var mine = shown; show(); if (!mine.watched) listFight(Math.min(0, rec.start), t, function (l) { if (shown === mine) { mine.list = l; due = true; if (!busy()) show(); } }); }
    was = on;
  })();
})();
