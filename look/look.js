// The look of the site: the hat that picks a class, the search, and how each trainer's page is laid out.
// A trainer's own scripts run first and know nothing about this file, so a page still plays without it.
(function () {
  'use strict';
  var READY = ['arcane-fire', 'fire', 'frost', 'affliction', 'fury'];      // these have a page; every other build says "work in progress"
  var BY_LINK = ['rogue'];      // left off the hat and the search. From one of its own pages, all of its builds can be opened
  var CLASSES = { druid: '#ff9a4d', hunter: '#aad372', mage: '#5fd3f0', paladin: '#f7a3c8', priest: '#ffffff', rogue: '#fff468', shaman: '#6fb4ff', warlock: '#a9aaf5', warrior: '#d3aa7c' };
  var BUILDS = [      // id, class, spec, build, other things people type
    ['balance', 'druid', 'balance', '', 'boomkin moonkin'], ['cat', 'druid', 'feral cat', '', 'kitty'],
    ['bm', 'hunter', 'beast mastery', '', 'bm pet'], ['mm', 'hunter', 'marksmanship', '', 'mm marks'], ['sv', 'hunter', 'survival', 'ranged', 'sv surv'], ['sv-weave', 'hunter', 'survival', 'weaving', 'sv surv weave'], ['sv-melee', 'hunter', 'survival', 'melee', 'sv surv'],
    ['arcane-fire', 'mage', 'arcane fire', '', 'arcfire'], ['fire', 'mage', 'fire', '', ''], ['frost', 'mage', 'frost', '', ''], ['arcane', 'mage', 'arcane', '', ''], ['frostfire', 'mage', 'frostfire bolt', '', 'ffb'],
    ['ret-wrath', 'paladin', 'retribution', 'unsealed wrath', 'ret'], ['ret-shock', 'paladin', 'retribution', 'holy shock', 'ret'],
    ['shadow', 'priest', 'shadow', '', 'sp spriest'],
    ['mutilate', 'rogue', 'assassination', 'mutilate', 'sin mut'], ['combat-venom', 'rogue', 'combat', 'venom', 'sinister strike'], ['combat', 'rogue', 'combat', 'adrenaline rush', 'ar sinister strike'], ['combat-daggers', 'rogue', 'combat', 'backstab', 'daggers'], ['hemo-deathmark', 'rogue', 'subtlety', 'death mark', 'sub hemo'], ['hemo', 'rogue', 'subtlety', 'slice and dice', 'sub hemo snd'],
    ['elemental', 'shaman', 'elemental', '', 'ele'], ['enhancement', 'shaman', 'enhancement', '', 'enh'],
    ['affliction', 'warlock', 'affliction', '', 'aff wrack lock'], ['demo-fire', 'warlock', 'demonology', 'fire brand', 'demo lock'], ['demo-shadow', 'warlock', 'demonology', 'shadow brand', 'demo lock'], ['destruction', 'warlock', 'destruction', '', 'destro lock'],
    ['fury', 'warrior', 'fury', 'dual wield', 'warr dw'], ['arms', 'warrior', 'arms', '', 'warr'], ['fury-2h', 'warrior', 'fury', 'two-hander', 'warr 2h']
  ].map(function (b) { return { id: b[0], cls: b[1], name: b[2], build: b[3], full: b[2] + (b[3] ? ', ' + b[3] : ''), ready: READY.indexOf(b[0]) >= 0, words: b.slice(1).join(' ').split(' ') }; });
  if (typeof document === 'undefined') { module.exports = { BUILDS: BUILDS, CLASSES: CLASSES }; return; }

  var tag = document.currentScript.dataset, here = tag.trainer || '', KEEP = 'trainers-class', fighting = false;
  function $(q, r) { return (r || document).querySelector(q); }
  function all(q, r) { return [].slice.call((r || document).querySelectorAll(q)); }
  function make(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function of(c) { return BUILDS.filter(function (b) { return b.cls === c; }); }
  var mine = BUILDS.filter(function (b) { return b.id === here; })[0] || (tag.name ? { id: here, cls: tag.class, full: tag.name, ready: false } : null), cls = mine ? mine.cls : 'mage';
  function hidden(c) { return BY_LINK.indexOf(c) >= 0 && !(mine && mine.cls === c); }
  function opens(b) { return b.ready || !!mine && b.cls === mine.cls && BY_LINK.indexOf(b.cls) >= 0; }
  var names = Object.keys(CLASSES).filter(function (c) { return !hidden(c); }), step = 360 / names.length;
  try { if (!mine && names.indexOf(localStorage.getItem(KEEP)) >= 0) cls = localStorage.getItem(KEEP); } catch (e) {}
  function keep(c) { if (BY_LINK.indexOf(c) < 0) try { localStorage.setItem(KEEP, c); } catch (e) {} }

  // ---- the hat, seen from above, with a class on each panel
  function at(r, deg) { var a = deg * Math.PI / 180; return [(220 + r * Math.sin(a)).toFixed(1), (220 - r * Math.cos(a)).toFixed(1)]; }
  function hat() {
    return '<svg class="hat" viewBox="-16 -16 472 472" role="radiogroup" aria-label="Class">' + names.map(function (c, i) {
      var a = i * step, t = at(150, a), out = a * Math.PI / 180;
      return '<g role="radio" aria-label="' + c + '" data-c="' + c + '" style="--dx:' + (20 * Math.sin(out)).toFixed(1) + 'px;--dy:' + (-20 * Math.cos(out)).toFixed(1) + 'px"><path d="M220 220L' + at(212, a - step / 2).join(' ') + 'A212 212 0 0 1 ' + at(212, a + step / 2).join(' ') + 'Z" fill="' + CLASSES[c] + '"/><text x="' + t[0] + '" y="' + t[1] + '">' + c + '</text></g>';
    }).join('') + '<g class="prop"><path d="M220 220C196 190 190 150 204 122Q220 108 236 122C250 150 244 190 220 220Z" fill="#d9402f"/><path d="M220 220C196 250 190 290 204 318Q220 332 236 318C250 290 244 250 220 220Z" fill="#fff0cf"/><circle cx="220" cy="220" r="17" fill="#f6bd45"/></g></svg>';
  }
  var search = '<div class="find"><label><input id="find" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="or type it: ret, bm, destro" aria-label="Find a class or spec"></label></div>';
  function row(b, withClass) {
    var small = [b.build, withClass ? b.cls : ''].filter(Boolean).join(', '), inner = '<b>' + b.name + '</b>' + (small ? '<span>' + small + '</span>' : '');
    return opens(b) ? '<li><a href="' + b.id + '.html"' + (b.id === here ? ' aria-current="page"' : '') + '>' + inner + '</a></li>' : '<li class="wip">' + inner + '<em>work in progress</em></li>';
  }

  function paint() {
    var f = $('#find'), q = f ? f.value.trim().toLowerCase() : '', list = $('.specs'), title = $('.cname'), soon = $('.soon');
    document.body.style.setProperty('--k', CLASSES[mine && !open() ? mine.cls : cls]);
    all('.hat [role=radio]').forEach(function (g) { var on = g.dataset.c === cls; g.setAttribute('aria-checked', on); g.setAttribute('tabindex', on ? 0 : -1); });
    all('.prop').forEach(function (p) { var a = names.indexOf(cls) * step, was = +p.dataset.a || 0; a += 360 * Math.round((was - a) / 360); p.dataset.a = a; p.style.transform = 'rotate(' + a + 'deg)'; });
    document.body.classList.toggle('finding', !!q);
    if (!q) {
      list.innerHTML = of(cls).map(function (b) { return row(b); }).join(''); title.textContent = cls;
      soon.hidden = of(cls).some(opens); return;
    }
    soon.hidden = true;
    var words = q.split(/\s+/), hits = BUILDS.filter(function (b) { return !hidden(b.cls) && words.every(function (w) { return b.words.some(function (x) { return x.indexOf(w) === 0; }); }); });
    hits.sort(function (a, b) { return opens(b) - opens(a); });
    list.innerHTML = hits.length ? hits.map(function (b) { return row(b, true); }).join('') : '<li class="none">nothing by that name. try the class instead.</li>';
    title.textContent = hits.length === 1 ? 'just the one' : hits.length + ' found';
  }
  function choose(c, focus) { cls = c; if (!mine) keep(c); $('#find').value = ''; paint(); if (focus) $('.hat [data-c=' + c + ']').focus(); }
  function open() { var d = $('#drawer'); return !!d && !d.hidden; }
  function drawer(on) {
    if (fighting && on) return;
    $('#drawer').hidden = !on; $('.clsw').setAttribute('aria-expanded', on); cls = mine.cls; $('#find').value = ''; paint();
    if (on) $('.hat [aria-checked=true]').focus({ preventScroll: true });
  }

  function onKey(e) {
    var a = document.activeElement, k = e.key; if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'Escape') { if (open()) { drawer(false); $('.clsw').focus(); } else if (a.id === 'find') { a.value = ''; paint(); } return; }
    if (a.id === 'find') {
      if (k === 'Enter') { e.preventDefault(); if (a.value.trim() && $('.specs a')) $('.specs a').click(); }
      else if (k === 'ArrowDown') { e.preventDefault(); if ($('.specs a')) $('.specs a').focus(); }
    } else if (a.matches('.hat [role=radio]')) {
      var i = names.indexOf(a.dataset.c);
      if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); choose(names[(i + (k === 'ArrowRight' ? 1 : names.length - 1)) % names.length], true); }
      else if (k === 'ArrowDown' || k === 'Enter' || k === ' ') { e.preventDefault(); if ($('.specs a')) $('.specs a').focus(); }
    } else if (a.matches('.specs a') && (k === 'ArrowDown' || k === 'ArrowUp')) {
      e.preventDefault(); var l = all('.specs a'), n = l.indexOf(a) + (k === 'ArrowDown' ? 1 : -1);
      (n < 0 ? $('.hat [aria-checked=true]') : l[Math.min(n, l.length - 1)]).focus();
    }
  }
  function wire(box) {
    box.addEventListener('click', function (e) {
      var g = e.target.closest('[data-c]'); if (g) choose(g.dataset.c);
      if (e.target.closest('.clsw')) drawer(!open());
    });
    box.addEventListener('input', function (e) { if (e.target.id === 'find') paint(); });
    // The trainers listen for keys on the window. A key pressed up here belongs to the picker and stops here.
    box.addEventListener('keydown', function (e) { onKey(e); e.stopPropagation(); });
  }
  // "/" goes to the search, unless a fight or a key change is on
  window.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || fighting || document.body.classList.contains('binding') || /^(INPUT|SELECT)$/.test(document.activeElement.tagName)) return;
    e.preventDefault(); e.stopPropagation(); if (mine && !open()) drawer(true); $('#find').focus();
  }, true);

  // ---- the strip along the top of every page: where to send feedback, then spectroux's other places
  function away(url, text) { return '<a href="' + url + '" target="_blank" rel="noopener">' + text + '</a>'; }
  var links = make('nav', 'links', '<div class="in"><p><span class="long">any feedback or reports?</span><span class="short">feedback?</span> ' + away('https://discord.gg/5vVY5JHUvr', 'join the discord') + '</p><p class="places">' +
    away('https://www.twitch.tv/spectroux', 'twitch') + away('https://www.youtube.com/@spectroux', 'youtube') + away('https://github.com/spectroux/forever-rotation-trainers', 'github') + '</p></div>');
  links.setAttribute('aria-label', 'Feedback and links'); document.body.insertBefore(links, document.body.firstChild);
  links.addEventListener('keydown', function (e) { e.stopPropagation(); });      // Enter opens the link here, and doesn't start a fight

  // ---- the front page
  if (!mine) {
    var top = $('#picker');
    top.innerHTML = '<div class="lead"><p class="brand"><img src="look/mage.png" alt="" width="200" height="189">spectroux\'s rotation trainers</p>' + search + '</div><div class="hatbox">' + hat() + '</div>' +
      '<div class="choice"><h1 class="say">i want to practice <span class="cname"></span></h1><ul class="specs" aria-live="polite"></ul><p class="soon">nothing to play here yet. mage, warlock and warrior have trainers that are ready.</p></div>';
    wire(top); paint(); return;
  }

  // A cat druid fights as a cat. The page's own script swings #wMH, so the raised paw takes that name.
  if (here === 'cat') $('#me').innerHTML = '<path d="M70 116Q100 112 94 88Q90 72 100 62" fill="none" stroke="#3b3b45" stroke-width="9" stroke-linecap="round"/><path d="M97 70Q97 65 100 62" fill="none" stroke="var(--k)" stroke-width="9" stroke-linecap="round"/>' +
    '<path d="M52 46C28 48 18 92 21 122Q52 132 83 122C86 92 76 48 52 46Z" fill="#3b3b45"/><path d="M33 31L30 6L48 20ZM71 31L74 6L56 20Z" fill="#3b3b45"/><ellipse cx="52" cy="34" rx="22" ry="18" fill="#474752"/><path d="M52 18V29M44 20L46 29M60 20L58 29M36 74Q52 66 68 74M32 90Q52 81 72 90M30 106Q52 97 74 106" fill="none" stroke="var(--k)" stroke-width="4" stroke-linecap="round"/>' +
    '<g id="hands"><g id="wMH"><path d="M76 72L90 46" stroke="#474752" stroke-width="12" stroke-linecap="round"/><path d="M85 38L83 28M91 37L92 26M97 41L101 32" stroke="#e8e8ee" stroke-width="3" stroke-linecap="round"/></g><g id="wOH"></g></g>';

  // ---- a trainer: the sentence, the fight, then everything else in one column
  keep(mine.cls);
  var arrow = '<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5L6 6.5L11 1.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
  var head = make('header', 'top-bar', '<div class="in headline"><a class="home" href="./"><img src="look/mage.png" alt="All the trainers" width="200" height="189"></a><div><h1 class="say">i want to practice <span class="pickw"><span>' + mine.full + '</span>' + arrow +
    '<select id="wspec" aria-label="Spec">' + of(mine.cls).concat(BUILDS.indexOf(mine) < 0 ? mine : []).map(function (b) { return '<option value="' + b.id + '"' + (b.id === here ? ' selected' : opens(b) ? '' : ' disabled') + '>' + b.full + (opens(b) ? '' : ' (work in progress)') + '</option>'; }).join('') +
    '</select></span> <button class="pickw clsw" aria-expanded="false" aria-controls="drawer" aria-label="' + mine.cls + ', change class">' + mine.cls + arrow + '</button></h1></div></div>' +
    '<div id="drawer" hidden><div class="in picker"><div class="lead">' + search + '</div><div class="hatbox">' + hat() + '</div><div class="choice"><h2 class="cname"></h2><ul class="specs" aria-live="polite"></ul><p class="soon">nothing to play here yet. mage, warlock and warrior have trainers that are ready.</p></div></div></div>');
  var wrap = $('.wrap'), screen = $('#screen'), sim = !!$('#tbar'), play = screen.closest('.panel'), sub = $('.sub'), madeBy = $('.made');
  if (sub) $('.headline > div', head).appendChild(sub);
  document.body.insertBefore(head, wrap); wire(head);
  var spec = $('#wspec');
  spec.addEventListener('change', function () { if (spec.value !== here) location.href = spec.value + '.html'; });
  spec.addEventListener('keydown', function (e) { if (/^Arrow/.test(e.key) && spec.showPicker) { e.preventDefault(); try { spec.showPicker(); } catch (x) {} } });      // arrows on a closed menu would change page at once
  window.addEventListener('pageshow', function () { spec.value = here; });

  // the settings and the start button go first, then the fight. The line about your last press sits just above the bars.
  var stage = make('section', 'stage'), slot = make('div', 'slot'), go = make('div', 'gos'), setup = make('section', 'in setup'), again = make('button', 'btn again', 'Go again'), under = make('div', 'in under'), rest = make('div', 'in below');
  // The pages that run the sim keep their first panel round the fight, because theatre mode pins that panel over the window.
  var settings = all('.controls, details.more', play).filter(function (n) { return !n.parentElement.closest('details'); }), bars = $(sim ? '#mid' : '#cluster');
  stage.setAttribute('aria-label', 'The fight'); document.body.insertBefore(stage, wrap); stage.appendChild(sim ? play : screen);
  setup.setAttribute('aria-label', 'Settings'); settings.concat(go).forEach(function (n) { setup.appendChild(n); }); document.body.insertBefore(setup, stage);
  go.appendChild($('#start')); go.appendChild($('#rebind')); if (sim) go.appendChild($('#theatre'));
  slot.appendChild($('#verdict')); slot.appendChild(again); again.onclick = function () { this.blur(); $('#start').click(); }; bars.parentElement.insertBefore(slot, bars);
  if (sim) { document.body.classList.add('sim'); play.appendChild($('.stats', play)); $('.head', play).remove(); } else { stage.appendChild($('#next')); under.appendChild($('.stats', play)); }
  document.body.insertBefore(under, wrap);
  var feed = make('details', 'more presses', '<summary>every press</summary>'); feed.appendChild($('#feed')); under.appendChild(feed);
  under.appendChild($('#summary')); under.appendChild($('#history'));

  function section(title, cls2, nodes) { var s = make('section', cls2, title ? '<h2>' + title + '</h2>' : ''); nodes.forEach(function (n) { s.appendChild(n); }); rest.appendChild(s); return s; }
  var notes = all('aside .panel');
  $('h2', notes[0]).textContent = 'the list'; section('', 'order', [notes.shift()]);
  section('', 'notes fades', notes);
  document.body.insertBefore(rest, wrap);
  var foot = make('footer', 'foot'), footIn = make('div', 'in'); footIn.appendChild(madeBy); foot.appendChild(footIn); document.body.insertBefore(foot, wrap); wrap.remove();
  all('.controls').forEach(function (c) { if (!c.children.length || !c.textContent.trim() && !$('button, .seg', c)) c.remove(); });

  // while you fight, the picker is locked and the rest of the page fades back
  var start = $('#start'), rebind = $('#rebind'), stop = $('#stop');
  function watch() {
    var on = /^Stop/.test(start.textContent) || sim && stop.classList.contains('on'); document.body.classList.toggle('binding', rebind.textContent === 'Done');
    if (on === fighting) return;
    fighting = on; document.body.classList.toggle('fighting', on); if (on && open()) drawer(false); head.inert = links.inert = on;
    if (!sim) (on ? screen : go).insertBefore(start, on ? null : go.firstChild);      // this button is also how you stop
    if (!on) { document.body.classList.add('played'); return; }
    var box = stage.getBoundingClientRect(); if (!document.body.classList.contains('theatre') && (box.top < 0 || box.bottom > innerHeight)) stage.scrollIntoView();
  }
  new MutationObserver(watch).observe(start, { childList: true, characterData: true, subtree: true });
  new MutationObserver(watch).observe(rebind, { childList: true, characterData: true, subtree: true });
  if (sim) new MutationObserver(watch).observe(stop, { attributes: true, attributeFilter: ['class'] });
  paint(); watch();
})();
