// The look of the site: the hat that picks a class, the search, and how each trainer's page is laid out.
// A trainer's own scripts run first and know nothing about this file, so a page still plays without it.
(function () {
  'use strict';
  var TRIED = ['arcane-fire', 'fire', 'frost', 'affliction', 'fury'];      // every other build is marked "new", with a line asking for feedback
  var DISCORD = 'https://discord.gg/4pSBaJEktU';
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
  ].map(function (b) { return { id: b[0], cls: b[1], name: b[2], build: b[3], full: b[2] + (b[3] ? ', ' + b[3] : ''), fresh: TRIED.indexOf(b[0]) < 0, words: b.slice(1).join(' ').split(' ') }; });
  if (typeof document === 'undefined') { module.exports = { BUILDS: BUILDS, CLASSES: CLASSES }; return; }

  var tag = document.currentScript, here = tag.dataset.trainer || '', root = tag.getAttribute('src').split('look/look.js')[0], TRAINERS = root + 'trainers/',      // root is '' on the front page and '../' in a folder
    KEEP = 'trainers-class', fighting = false;
  function $(q, r) { return (r || document).querySelector(q); }
  function all(q, r) { return [].slice.call((r || document).querySelectorAll(q)); }
  function make(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function of(c) { return BUILDS.filter(function (b) { return b.cls === c; }); }
  var mine = BUILDS.filter(function (b) { return b.id === here; })[0], cls = mine ? mine.cls : 'mage';
  var names = Object.keys(CLASSES), step = 360 / names.length;
  try { if (!mine && names.indexOf(localStorage.getItem(KEEP)) >= 0) cls = localStorage.getItem(KEEP); } catch (e) {}
  function keep(c) { try { localStorage.setItem(KEEP, c); } catch (e) {} }

  // ---- the hat, seen from above, with a class on each panel
  function at(r, deg) { var a = deg * Math.PI / 180; return [(220 + r * Math.sin(a)).toFixed(1), (220 - r * Math.cos(a)).toFixed(1)]; }
  function hat() {
    return '<svg class="hat" viewBox="-16 -16 472 472" role="radiogroup" aria-label="Class">' + names.map(function (c, i) {
      var a = i * step, t = at(150, a), out = a * Math.PI / 180;
      return '<g role="radio" aria-label="' + c + '" data-c="' + c + '" style="--dx:' + (20 * Math.sin(out)).toFixed(1) + 'px;--dy:' + (-20 * Math.cos(out)).toFixed(1) + 'px"><path d="M220 220L' + at(212, a - step / 2).join(' ') + 'A212 212 0 0 1 ' + at(212, a + step / 2).join(' ') + 'Z" fill="' + CLASSES[c] + '"/><text x="' + t[0] + '" y="' + t[1] + '">' + c + '</text></g>';
    }).join('') + '<g class="prop"><path d="M220 220C196 190 190 150 204 122Q220 108 236 122C250 150 244 190 220 220Z" fill="#d9402f"/><path d="M220 220C196 250 190 290 204 318Q220 332 236 318C250 290 244 250 220 220Z" fill="#fff0cf"/><circle cx="220" cy="220" r="17" fill="#f6bd45"/></g></svg>';
  }
  var search = '<div class="find"><label><input id="find" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="or type it: ret, bm, destro" aria-label="Find a class or spec"></label></div>';
  function away(url, text) { return '<a href="' + url + '" target="_blank" rel="noopener">' + text + '</a>'; }
  var NOTE = '<p class="fresh">the new ones could use a second pair of eyes. if something\'s off, ' + away(DISCORD, 'tell me on discord') + '.</p>';
  function row(b, withClass) {
    var small = [b.build, withClass ? b.cls : ''].filter(Boolean).join(', '), inner = '<b>' + b.name + '</b>' + (small ? '<span>' + small + '</span>' : '');
    return '<li><a href="' + TRAINERS + b.id + '.html"' + (b.id === here ? ' aria-current="page"' : '') + '>' + inner + (b.fresh ? '<em>new</em>' : '') + '</a></li>';
  }

  function paint() {
    var f = $('#find'), q = f ? f.value.trim().toLowerCase() : '', list = $('.specs'), title = $('.cname'), note = $('.fresh');
    document.body.style.setProperty('--k', CLASSES[mine && !open() ? mine.cls : cls]);
    all('.hat [role=radio]').forEach(function (g) { var on = g.dataset.c === cls; g.setAttribute('aria-checked', on); g.setAttribute('tabindex', on ? 0 : -1); });
    all('.prop').forEach(function (p) { var a = names.indexOf(cls) * step, was = +p.dataset.a || 0; a += 360 * Math.round((was - a) / 360); p.dataset.a = a; p.style.transform = 'rotate(' + a + 'deg)'; });
    document.body.classList.toggle('finding', !!q);
    if (!q) {
      list.innerHTML = of(cls).map(function (b) { return row(b); }).join(''); title.textContent = cls;
      note.hidden = !of(cls).some(function (b) { return b.fresh; }); return;
    }
    var words = q.split(/\s+/), hits = BUILDS.filter(function (b) { return words.every(function (w) { return b.words.some(function (x) { return x.indexOf(w) === 0; }); }); });
    note.hidden = !hits.some(function (b) { return b.fresh; });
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

  var KOFI = 'https://ko-fi.com/spectroux', MUG = '<svg viewBox="0 0 24 22" width="19" height="17" aria-hidden="true"><path d="M2 5H17V14Q17 20 11 20H8Q2 20 2 14ZM17 8H19Q22 8 22 11T19 14H17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>';
  // ---- the strip along the top of every page: the parts of the site, where to send feedback, then spectroux's other places
  var hasGuide = !!$('.guide'), charts = tag.dataset.page === 'charts', guides = tag.dataset.page === 'guides', TWO = { frost: 'frost-med' };      // the charts have two frost builds, and this is the trainer's
  function side(url, text, on) { return '<a href="' + url + '"' + (on ? ' aria-current="' + (mine ? 'true' : 'page') + '"' : '') + '>' + text + '</a>'; }
  var links = make('nav', 'links', '<div class="in"><p class="sides">' + side(root || './', 'rotation trainers', !charts && !guides) + side(root + 'charts/' + (mine ? '#' + (TWO[here] || here) : ''), 'sim charts', charts) + side(root + 'guides/' + (document.getElementById('meadow') || !hasGuide ? '' : '#' + here), 'guides', guides) + '</p>' +
    '<p class="ask"><span class="long">' + (hasGuide ? 'raid guide, feedback or reports?' : charts ? 'questions, or numbers that look wrong?' : 'any feedback or reports?') + '</span><span class="short">' + (hasGuide ? 'raid guide?' : 'feedback?') + '</span> ' + away(DISCORD, 'join the discord') + '</p><p class="places">' +
    away('https://www.twitch.tv/spectroux', 'twitch') + away('https://www.youtube.com/@spectroux', 'youtube') + away('https://github.com/spectroux', 'github') + '<a class="tip" href="' + KOFI + '" target="_blank" rel="noopener">' + MUG + 'ko-fi</a></p></div>');
  links.setAttribute('aria-label', 'Site'); document.body.insertBefore(links, document.body.firstChild);
  links.addEventListener('keydown', function (e) { e.stopPropagation(); });      // Enter opens the link here, and doesn't start a fight

  if (charts || guides) return;      // these draw the rest of their page themselves

  // ---- the front page
  if (!mine) {
    var top = $('#picker');
    top.innerHTML = '<div class="lead"><p class="brand"><img src="' + root + 'look/mage.png" alt="" width="240" height="230">spectroux\'s rotation trainers</p>' + search + '</div><div class="hatbox">' + hat() + '</div>' +
      '<div class="choice"><h1 class="say">i want to practice <span class="cname"></span></h1><ul class="specs" aria-live="polite"></ul>' + NOTE + '</div>';
    wire(top); paint(); return;
  }

  // A cat druid fights as a cat. The page's own script swings #wMH, so the raised paw takes that name.
  if (here === 'cat') $('#me').innerHTML = '<path d="M70 116Q100 112 94 88Q90 72 100 62" fill="none" stroke="#3b3b45" stroke-width="9" stroke-linecap="round"/><path d="M97 70Q97 65 100 62" fill="none" stroke="var(--k)" stroke-width="9" stroke-linecap="round"/>' +
    '<path d="M52 46C28 48 18 92 21 122Q52 132 83 122C86 92 76 48 52 46Z" fill="#3b3b45"/><path d="M33 31L30 6L48 20ZM71 31L74 6L56 20Z" fill="#3b3b45"/><ellipse cx="52" cy="34" rx="22" ry="18" fill="#474752"/><path d="M52 18V29M44 20L46 29M60 20L58 29M36 74Q52 66 68 74M32 90Q52 81 72 90M30 106Q52 97 74 106" fill="none" stroke="var(--k)" stroke-width="4" stroke-linecap="round"/>' +
    '<g id="hands"><g id="wMH"><path d="M76 72L90 46" stroke="#474752" stroke-width="12" stroke-linecap="round"/><path d="M85 38L83 28M91 37L92 26M97 41L101 32" stroke="#e8e8ee" stroke-width="3" stroke-linecap="round"/></g><g id="wOH"></g></g>';

  // ---- a trainer: the sentence, the fight, then everything else in one column
  keep(mine.cls);
  var arrow = '<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5L6 6.5L11 1.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
  var head = make('header', 'top-bar', '<div class="in headline"><a class="home" href="' + (root || './') + '"><img src="' + root + 'look/mage.png" alt="All the trainers" width="240" height="230"></a><div><h1 class="say">i want to practice <span class="pickw"><span>' + mine.full + '</span>' + arrow +
    '<select id="wspec" aria-label="Spec">' + of(mine.cls).map(function (b) { return '<option value="' + b.id + '"' + (b.id === here ? ' selected' : '') + '>' + b.full + '</option>'; }).join('') +
    '</select></span> <button class="pickw clsw" aria-expanded="false" aria-controls="drawer" aria-label="' + mine.cls + ', change class">' + mine.cls + arrow + '</button></h1></div><a class="tocharts" href="' + root + 'charts/#' + (TWO[here] || here) + '">best trinkets and races</a></div>' +
    '<div id="drawer" hidden><div class="in picker"><div class="lead">' + search + '</div><div class="hatbox">' + hat() + '</div><div class="choice"><h2 class="cname"></h2><ul class="specs" aria-live="polite"></ul>' + NOTE + '</div></div></div>');
  var wrap = $('.wrap'), screen = $('#screen'), sim = !!$('#tbar'), play = screen.closest('.panel'), sub = $('.sub'), madeBy = $('.made');
  if (sub) $('.headline > div', head).appendChild(sub);
  document.body.insertBefore(head, wrap); wire(head);
  var spec = $('#wspec');
  spec.addEventListener('change', function () { if (spec.value !== here) location.href = TRAINERS + spec.value + '.html'; });
  spec.addEventListener('keydown', function (e) { if (/^Arrow/.test(e.key) && spec.showPicker) { e.preventDefault(); try { spec.showPicker(); } catch (x) {} } });      // arrows on a closed menu would change page at once
  window.addEventListener('pageshow', function () { spec.value = here; });

  // the settings and the start button go first, then the fight. The line about your last press sits just above the bars.
  var stage = make('section', 'stage'), slot = make('div', 'slot'), go = make('div', 'gos'), setup = make('section', 'in setup'), again = make('button', 'btn again', 'Go again'), under = make('div', 'in under'), rest = make('div', 'in below');
  // Watching a fight: the page plays the list's presses itself (WATCH.begin, in its own script) and reads the pause and the speed from here.
  var WATCH = window.WATCH = window.WATCH || {}, show = make('button', 'btn watch', 'Watch a fight'), watchBar = make('div', 'watch-bar'), hold = make('button', 'btn', 'Pause<span> (Space)</span>'), slow = make('button', 'btn', 'Half speed');
  show.title = 'The list plays a fight by itself, at real speed, with a word on each press'; WATCH.rate = 1; watchBar.appendChild(hold); watchBar.appendChild(slow); screen.appendChild(watchBar);
  function begin() { this.blur(); if (WATCH.begin) WATCH.begin(); }
  function holdOrGo() { WATCH.paused = !WATCH.paused; hold.firstChild.data = WATCH.paused ? 'Carry on' : 'Pause'; }
  show.onclick = begin; hold.onclick = function () { this.blur(); holdOrGo(); };
  slow.onclick = function () { this.blur(); WATCH.rate = WATCH.rate === 1 ? 0.5 : 1; slow.textContent = WATCH.rate === 1 ? 'Half speed' : 'Full speed'; };
  // Enter and Space work the button or link you reached with Tab; the rest of the time they belong to the trainer.
  var tabbed = false; window.addEventListener('pointerdown', function () { tabbed = false; }, true);
  window.addEventListener('keydown', function (ev) {
    if (ev.code === 'Tab') { tabbed = true; return; }
    if (!tabbed || fighting || !/^(Enter|NumpadEnter|Space)$/.test(ev.code) || document.body.classList.contains('binding') && document.activeElement !== rebind) return;
    if (document.activeElement && document.activeElement.matches('button, a[href], summary, select, input')) ev.stopImmediatePropagation();
  }, true);
  window.addEventListener('keydown', function (ev) { if (!WATCH.on || ev.code !== 'Space' || ev.ctrlKey || ev.altKey || ev.metaKey) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) holdOrGo(); }, true);
  if (sim) { var showBig = make('button', 'btn watch', 'Watch a fight'); showBig.onclick = begin; $('#tStart').insertAdjacentElement('afterend', showBig); }
  // The pages that run the sim keep their first panel round the fight, because theatre mode pins that panel over the window.
  var settings = all('.controls, details.more', play).filter(function (n) { return !n.parentElement.closest('details'); }), bars = $(sim ? '#mid' : '#cluster');
  stage.setAttribute('aria-label', 'The fight'); document.body.insertBefore(stage, wrap); stage.appendChild(sim ? play : screen);
  setup.setAttribute('aria-label', 'Settings'); settings.concat(go).forEach(function (n) { setup.appendChild(n); }); document.body.insertBefore(setup, stage);
  go.appendChild($('#start')); go.appendChild(show); go.appendChild($('#rebind')); if (sim) go.appendChild($('#theatre'));
  slot.appendChild($('#verdict')); slot.appendChild(again); again.onclick = function () { this.blur(); $('#start').click(); }; bars.parentElement.insertBefore(slot, bars);
  if (sim) { document.body.classList.add('sim'); play.appendChild($('.stats', play)); $('.head', play).remove(); } else { stage.appendChild($('#next')); under.appendChild($('.stats', play)); }
  document.body.insertBefore(under, wrap);
  var feed = make('details', 'more presses', '<summary>every press</summary>'); feed.appendChild($('#feed')); under.appendChild(feed);
  under.appendChild($('#summary')); under.appendChild($('#history'));

  // your frame and your target's, off the ends of the main row as in spectroux UI. Health follows the bars the page already keeps.
  var ends = make('div', 'uirow'), me = make('div', 'ufs me', '<div class="uf"><i></i><span>You</span><em>100%</em></div>'), foe = make('div', 'ufs foe', '<div class="uf"><i></i><span><b>63</b>Training target</span><em>100%</em></div><div class="uf of"><i></i><span>Tank</span></div>'), rowMain = $('#main');
  rowMain.parentElement.insertBefore(ends, rowMain); ends.appendChild(me); ends.appendChild(rowMain); ends.appendChild(foe);
  if ($('.stanceRow')) me.insertBefore($('.stanceRow'), me.firstChild);
  if ($('#consum')) me.appendChild($('#consum'));
  if ($('#tNote')) $('.of', foe).appendChild($('#tNote'));      // Fury's EXECUTE
  if ($('#unit')) ends.appendChild($('#unit'));      // a pet's bars stand on top of your frame
  function follow(from, to) {
    if (!from) return; var fill = $('i', to), text = $('em', to);
    function copy() { var w = parseFloat(from.style.width); if (isNaN(w)) return; fill.style.width = w + '%'; text.textContent = Math.ceil(w) + '%'; }
    new MutationObserver(copy).observe(from, { attributes: true, attributeFilter: ['style'] }); copy();
  }
  // the cast bar opens with the spell's picture, taken from that spell's own button
  var castBar = $('#castbar') || $('#cast'), castName = $('#castName');
  if (castName) new MutationObserver(function () {
    var name = castName.textContent.replace(/ \d+ of \d+$/, ''), tile = name && all('.ic.art[title]').filter(function (n) { return n.title === name; })[0], pic = tile ? tile.style.backgroundImage : '';
    castBar.style.backgroundImage = pic; castBar.classList.toggle('pic', !!pic);
  }).observe(castName, { childList: true, characterData: true, subtree: true });
  // spectroux UI's two looks: class colour, and dark
  var FRAMES = 'trainers-frames', looks = make('div', 'group', '<span>Frames</span><div class="seg"><button>Class colour</button><button>Dark</button></div>'), dark = false;
  try { dark = localStorage.getItem(FRAMES) === 'dark'; } catch (x) {}
  function frames() { document.body.classList.toggle('classy', !dark); all('button', looks).forEach(function (b, i) { b.classList.toggle('on', dark === !!i); }); }
  all('button', looks).forEach(function (b, i) { b.onclick = function () { this.blur(); dark = !!i; frames(); try { localStorage.setItem(FRAMES, dark ? 'dark' : 'class'); } catch (x) {} }; });
  $('.controls', $('details.more[data-sec="look"]') || $('details.more')).appendChild(looks); frames();
  follow($('#pBar > i'), $('.uf', me)); follow($('#plateBar > i'), $('.uf', foe));
  rest.appendChild(make('p', 'plug fades', '<img src="' + root + 'look/add-ons/ui-bars.webp" width="670" height="205" alt="The same bars in the game."><span>like this UI? this is mine in game, in its dark look. it\'s free, and coming soon. ' + away(DISCORD, 'see more in the discord') + '</span>'));
  rest.appendChild(make('p', 'tipline', 'was that useful? it\'s all free, and any support on ' + away(KOFI, 'ko-fi') + ' goes a long way.'));

  function section(title, cls2, nodes) { var s = make('section', cls2, title ? '<h2>' + title + '</h2>' : ''); nodes.forEach(function (n) { s.appendChild(n); }); rest.appendChild(s); return s; }
  var notes = all('aside .panel');
  var guide = $('.guide'); if (guide) { guide.classList.add('fades'); rest.appendChild(guide); }      // the mage pages: the list and opener at a glance, and where the full guide is
  $('h2', notes[0]).textContent = guide ? 'the list, in full' : 'the list'; section('', 'order', [notes.shift()]);
  section('', 'notes fades', notes);
  document.body.insertBefore(rest, wrap);
  var foot = make('footer', 'foot'), footIn = make('div', 'in'); footIn.appendChild(madeBy); foot.appendChild(footIn); document.body.insertBefore(foot, wrap); wrap.remove();
  all('.controls').forEach(function (c) { if (!c.children.length || !c.textContent.trim() && !$('button, .seg', c)) c.remove(); });

  // a touch screen has no Enter key, so the words about it go
  if (matchMedia('(hover: none) and (pointer: coarse)').matches) ['#start', '#tStart', '#pull', '#coachGo', '#verdict'].forEach(function (q) {
    var el = $(q); if (!el) return;
    function plain() {
      var walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
      while (n = walk.nextNode()) if (/ \(Enter\)|, or Enter\b/.test(n.data)) n.data = n.data.replace(/ \(Enter\)|, or Enter\b/, '');
    }
    new MutationObserver(plain).observe(el, { childList: true, characterData: true, subtree: true }); plain();
  });

  // while you fight, the picker is locked and the rest of the page fades back
  var start = $('#start'), rebind = $('#rebind'), stop = $('#stop');
  function watch() {
    var on = /^Stop/.test(start.textContent) || sim && stop.classList.contains('on'); document.body.classList.toggle('binding', rebind.textContent === 'Done');
    all('.watch').forEach(function (b) { b.disabled = start.disabled || /^(Loading|Could)/.test(start.textContent); });
    if (on === fighting) return;
    document.body.classList.toggle('watching', on && !!WATCH.on); again.textContent = WATCH.was ? 'Your turn' : 'Go again'; hold.firstChild.data = 'Pause';
    fighting = on; if (on && document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); document.body.classList.toggle('fighting', on); if (on && open()) drawer(false); head.inert = links.inert = on;
    if (!sim) (on ? screen : go).insertBefore(start, on ? null : go.firstChild);      // this button is also how you stop
    if (!on) { document.body.classList.add('played'); return; }
    var box = stage.getBoundingClientRect(); if (!document.body.classList.contains('theatre') && (box.top < 0 || box.bottom > innerHeight)) stage.scrollIntoView();
  }
  // the chosen setting is told to screen readers as well as shown by colour
  function pressed() { all('.seg button').forEach(function (b) { var v = String(b.classList.contains('on')); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); }); }
  all('.controls, details.more').forEach(function (c) { new MutationObserver(pressed).observe(c, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true }); }); pressed();
  new MutationObserver(watch).observe(start, { attributes: true, attributeFilter: ['disabled'], childList: true, characterData: true, subtree: true });
  new MutationObserver(watch).observe(rebind, { childList: true, characterData: true, subtree: true });
  if (sim) new MutationObserver(watch).observe(stop, { attributes: true, attributeFilter: ['class'] });
  paint(); watch();
})();
