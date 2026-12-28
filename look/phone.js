// Phone mode: the fight drawn sideways, with the page's own cooldown icons as the buttons: attacks on the right, cooldowns on the left. The page's script still plays
// the fight; this only moves its icons and puts them back. It is offered on phones, and ?phone=1 opens it anywhere.
(function () {
  var doc = document, body = doc.body, $ = function (s) { return doc.querySelector(s); }, all = function (s) { return [].slice.call(doc.querySelectorAll(s)); };
  var stage = $('.stage'), screenBox = $('#screen'), sim = !!$('#tbar'), here = (doc.querySelector('script[data-trainer]') || { dataset: {} }).dataset.trainer;
  if (!stage || !screenBox || !here) return;
  var SEEN = 'trainers-phone-tip', PAIRS = 'trainers-phone-joint', PACE = 'trainers-phone-pace';
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // Which presses share a button. ride: a cooldown that goes off with the big spell. follow: the first opens the way for the second.
  // swap: one button for two that take turns. cycle: one button for a set, showing the next one due. near: two buttons, side by side.
  // Each pair was played by the sim against its list first: none costs more than a third of a percent.
  var BURST = { ride: [['Presence of Mind', 'Arcane Wrath'], ['Arcane Power', 'Fire Blast']] }, COLD = ['Cold Blood', 'Eviscerate'], SNEAK = ['Vanish', 'Garrote'];
  var SHARED = {
    'arcane-fire': BURST, arcane: BURST,
    shadow: { ride: [['Inner Focus', 'Mind Blast']] },
    combat: { ride: [COLD], follow: [SNEAK], near: [['Adrenaline Rush', 'Blade Flurry']] },
    'combat-venom': { ride: [COLD], follow: [SNEAK] },
    'combat-daggers': { follow: [SNEAK], near: [['Adrenaline Rush', 'Blade Flurry']] },
    mutilate: { ride: [COLD], follow: [SNEAK] },
    hemo: { ride: [COLD], near: [['Vanish', 'Garrote']] },
    'hemo-deathmark': { near: [['Vanish', 'Garrote']] },
    affliction: { ride: [['Amplify Curse', 'Bane of Agony']] },
    destruction: { ride: [['Amplify Curse', 'Bane of Agony']], near: [['Bane of Agony', 'Bane of Doom']] },
    'ret-shock': { ride: [['Divine Favor', 'Holy Shock']], near: [['Seal of Righteousness', 'Seal of Command']] },
    'ret-wrath': { swap: [['Seal of Command', 'Seal of Righteousness']] },
    bm: { ride: [['Rapid Fire', 'Bestial Wrath']] },
    fury: { near: [['Swap stance', 'Overpower']] },
    'fury-2h': { swap: [['Battle Stance', 'Berserker Stance']], near: [['Battle Stance', 'Overpower'], ['Bloodrage', 'Whirlwind'], ['Berserker Rage', 'Whirlwind']] },
    elemental: { cycle: [['Searing Totem', 'Strength of Earth Totem', 'Mana Spring Totem', 'Windfury Totem']] },
    enhancement: { cycle: [['Magma Totem', 'Windfury Totem', 'Strength of Earth Totem', 'Mana Spring Totem']] },
    'sv-melee': { near: [['Arcane Shot', 'Serpent Sting']] }
  }, rules = SHARED[here] || {}, BIG = { 'arcane-fire': 6, fire: 7, frost: 4, affliction: 5 };      // the pages with a key row: how many of its keys are main spells
  var sharing = !!(rules.ride || rules.follow || rules.swap || rules.cycle), joint = read(PAIRS) !== 'off';
  var on = false, units = [], main = [], second = [], homes = [], timer = 0, faces = 0, waiting = 0, tall = 0, scene = null, wrapped = null, wasDots = '';

  // ---- the page's own state, through window.TRAINER on the pages that run the sim, and by what the icons show on the older ones
  function T() { return window.TRAINER; }
  function state() { return sim && T() && T().state(); }
  function button(e) { var k = T().order.filter(function (k) { return SPEC.names[T().info[k].id] === e.spell; })[0], s = state(); return s && s.b.filter(function (b) { return b.key === k; })[0]; }
  function cooling(e, by) { var t = e.querySelector('.t').textContent; return e.classList.contains('cool') && (/m/.test(t) || !(parseFloat(t) <= by)); }
  function fighting() { return body.classList.contains('fighting'); }
  function pulled() { return sim ? state().t >= 0 : !$('#pull').textContent.trim(); }
  function unit(name) { return units.filter(function (u) { return u.els.some(function (e) { return e.spell === name; }); })[0]; }

  // ---- presses
  // A cooldown can't go off during a cast, so a press in the last moments of one waits for its end. It goes only when the big spell can.
  function ride(big, small) {
    if (!fighting() || !pulled()) { big.press(); return; }
    if (!sim) {
      if (cooling(big, .4) || small.classList.contains('cool')) { big.press(); return; }
      small.press(); if (!/same press/.test(small.title)) big.press(); return;      // Arcane Power's key may already press Fire Blast
    }
    var id = ++waiting; (function look() {
      if (id !== waiting || !on || !fighting()) return;
      var s = state(), b = button(big), r = button(small), now = T().now(), left = s.cast ? s.cast.e - now : 0;
      if (!b || b.why && b.why !== 'busy' || b.r > now + .4 || !r || r.why && r.why !== 'busy' || r.on || r.r > now + .05 || left > .4) { big.press(); return; }
      if (left > 0) { requestAnimationFrame(look); return; }
      small.press(); big.press();
    })();
  }
  function follow(open, then) {      // Vanish, then Garrote straight away. In stealth already, only the Garrote
    var g = fighting() && button(then), v = g && button(open);
    if (g && v && g.why && g.why !== 'busy' && g.why !== 'cost' && !(v.r > T().now())) open.press();
    then.press();
  }
  // which of a shared button's spells is on top: the stance or seal you are not in, or the totem with the least time left
  function mine(name) { return (state().self || []).filter(function (a) { return a.l.indexOf(name) === 0 && !/External|Trigger/.test(a.l); })[0]; }
  function face(u) {
    if (!state()) return; var pick = u.top || u.els[0];
    if (u.kind === 'swap') u.els.forEach(function (e, i) { if (mine(e.spell)) pick = u.els[1 - i]; });
    else {
      var ends = u.els.map(function (e) { var a = mine(e.spell); return a ? a.e : -1; }), low = Math.min.apply(null, ends); pick = u.els[ends.indexOf(low)];
      u.els.forEach(function (e) { e.classList.toggle('rest', low > T().now() + 3); });
    }
    if (pick !== u.top) { u.top = pick; u.els.forEach(function (e) { e.classList.toggle('under', e !== pick); }); }
  }

  // ---- the pace. The page tells the time by performance.now() and by the time each frame is given. A slower pace slows both, so the whole
  // fight slows together, the list's play included, and the score compares as before. Nothing is replaced until a slower pace is picked.
  var PACES = [1, .9, .8], pace = PACES.indexOf(+read(PACE)) < 0 ? 1 : +read(PACE), rate = 1, clock = null, real = 0, shownAt = 0;
  function told(t) { return shownAt + (t - real) * rate; }
  function setRate(v) {
    if (v === rate) return;
    if (!clock) {
      clock = performance.now.bind(performance); real = shownAt = clock(); var raf = window.requestAnimationFrame.bind(window);
      performance.now = function () { return told(clock()); }; window.requestAnimationFrame = function (fn) { return raf(function (t) { fn(told(t)); }); };
    }
    var t = clock(); shownAt = told(t); real = t; rate = v;
  }

  // ---- taking the icons, and putting them back
  function shown(e) { return getComputedStyle(e).display !== 'none'; }
  function fits(e) { return shown(e) && !e.classList.contains('combo') && (!/^Robe/.test(e.title) || alone()); }
  function alone() { var b = doc.querySelector('#optGemRobe .on'); return !!b && /alone/.test(b.textContent); }      // the robe has its own button only when the gem's key doesn't use it too
  function take() {
    var a, b, n = BIG[here];
    if (n) { b = all('#keys .ic'); a = b.splice(0, n).filter(fits); b = b.filter(fits); }
    else { a = all('#main .ic').filter(shown); b = all('#second .ic, #utility .ic, #third .ic, #consum .ic').filter(shown); }
    units = [];
    a.concat(b).forEach(function (e) {
      var home = doc.createComment(''); e.parentNode.insertBefore(home, e); homes.push([e, home, e.onmousedown]); stage.appendChild(e);
      e.classList.add('mb'); e.spell = e.title.replace(/(,| \().*/, ''); e.press = (function (press) { return function () { if (press) press.call(e, { button: 0, preventDefault: function () {} }); }; })(e.onmousedown); e.onmousedown = null; e.tap = e.press;
      if (!e.wired) {
        e.wired = true;
        e.addEventListener('pointerdown', function (ev) { if (!on) return; ev.preventDefault(); if (ev.timeStamp - e.last < 60) return; e.last = ev.timeStamp; waiting++; e.tap(); });      // no finger taps twice in 60 ms
        e.addEventListener('touchstart', function (ev) { if (on) ev.preventDefault(); }, { passive: false });
      }
      units.push({ els: [e], main: a.indexOf(e) >= 0 });
    });
    function drop(u) { units.splice(units.indexOf(u), 1); }
    function pair(r, then) {
      var s = unit(r[0]), g = unit(r[1]); if (!s || !g) return;
      if (!joint) { s.near = g; return; }
      drop(s); (g.riders = g.riders || []).push(s.els[0]); s.els[0].classList.add('badge'); g.els[0].tap = function () { then(s.els[0], g.els[0]); };
    }
    (rules.ride || []).forEach(function (r) { pair(r, function (small, big) { ride(big, small); }); }); (rules.follow || []).forEach(function (r) { pair(r, follow); });
    ['swap', 'cycle'].forEach(function (kind) { (rules[kind] || []).forEach(function (names) {
      var l = names.map(unit); if (l.some(function (u) { return !u; })) return; var f = l[0];
      l.slice(1).forEach(function (u) { if (joint) { f.els.push(u.els[0]); drop(u); } else if (!u.main) u.near = f; });
      if (joint) { f.kind = kind; f.top = f.els[0]; f.els.forEach(function (e, i) { e.classList.toggle('under', i > 0); }); }
    }); });
    (rules.near || []).forEach(function (r) { var u = unit(r[0]), v = unit(r[1]); if (u && v && u !== v) u.near = v; });
    main = units.filter(function (u) { return u.main; }); second = units.filter(function (u) { return !u.main; });
  }
  function give() {
    homes.forEach(function (h) {
      var e = h[0]; h[1].parentNode.replaceChild(e, h[1]); e.onmousedown = h[2]; e.classList.remove('mb', 'badge', 'under', 'rest');
      e.style.left = e.style.top = ''; e.style.removeProperty('--s');
    });
    homes = []; units = [];
  }

  // the list's most pressed spells, most first, counted from its own fights: the first few get the places a thumb rests on
  var USE = {
    'affliction': ['Wrack', 'Corruption', 'Shadow Bolt', 'Bane of Agony', 'Siphon Life'],
    'arcane': ['Arcane Blast', 'Arcane Wrath', 'Fire Blast', 'Arcane Missiles', 'Arcane Power'],
    'arcane-fire': ['Arcane Blast', 'Fire Blast', 'Arcane Missiles', 'Pyroblast', 'Arcane Wrath', 'Rank 1 Fireball'],
    'arms': ['Hamstring', 'Mortal Strike', 'Heroic Strike', 'Slam', 'Overpower', 'Execute', 'Spearing Strike', 'Rend', 'Bloodrage', 'Reckless Swings'],
    'balance': ['Starfire', 'Wrath', 'Moonfire', 'Insect Swarm', 'Innervate'],
    'bm': ['Aimed Shot', 'Summon Hawk', 'Serpent Sting', 'Arcane Shot', 'Bestial Wrath', 'Hunter\'s Mark', 'Blood Fury'],
    'cat': ['Shred', 'Shifting Power', 'Rake', 'Rip', 'Ferocious Bite', 'Faerie Fire'],
    'combat': ['Sinister Strike', 'Shank', 'Eviscerate', 'Slice and Dice', 'Adrenaline Rush'],
    'combat-daggers': ['Backstab', 'Shank', 'Eviscerate', 'Slice and Dice', 'Adrenaline Rush'],
    'combat-venom': ['Sinister Strike', 'Shank', 'Eviscerate', 'Slice and Dice', 'Blade Flurry'],
    'demo-fire': ['Searing Pain', 'Immolate', 'Life Tap', 'Corruption', 'Soul Fire', 'Bane of Doom', 'Bane of Agony'],
    'demo-shadow': ['Shadow Bolt', 'Searing Pain', 'Life Tap', 'Corruption', 'Bane of Doom', 'Bane of Agony'],
    'destruction': ['Incinerate', 'Conflagrate', 'Life Tap', 'Immolate', 'Shadowburn', 'Corruption'],
    'elemental': ['Lightning Bolt', 'Chain Lightning', 'Flame Shock', 'Searing Totem', 'Lightning Mastery'],
    'enhancement': ['Stormstrike', 'Fire Nova', 'Earth Shock', 'Lightning Bolt', 'Flame Shock', 'Magma Totem'],
    'fire': ['Fire Blast', 'Fireball', 'Scorch', 'Pyroblast', 'Arcane Blast', 'Arcane Missiles'],
    'frost': ['Frostbolt', 'Cone of Cold', 'Ice Lance', 'Ice Barrier'],
    'frostfire': ['Frostfire Bolt', 'Fire Blast', 'Pyroblast', 'Scorch'],
    'fury': ['Heroic Strike', 'Bloodthirst', 'Swap stance', 'Hamstring', 'Whirlwind', 'Execute', 'Overpower', 'Reckless Swings', 'Spearing Strike', 'Rend', 'Bloodrage'],
    'fury-2h': ['Hamstring', 'Bloodthirst', 'Whirlwind', 'Execute', 'Heroic Strike', 'Battle Stance', 'Berserker Stance', 'Rend', 'Overpower', 'Reckless Swings', 'Bloodrage'],
    'hemo': ['Hemorrhage', 'Shank', 'Eviscerate', 'Rupture', 'Slice and Dice', 'Garrote', 'Ghostly Strike', 'Premeditation'],
    'hemo-deathmark': ['Hemorrhage', 'Shank', 'Death Mark', 'Rupture', 'Ghostly Strike', 'Garrote', 'Premeditation'],
    'mm': ['Arcane Shot', 'Aimed Shot', 'Serpent Sting', 'Sniper Shot', 'Rapid Fire'],
    'mutilate': ['Mutilate', 'Eviscerate', 'Shank', 'Slice and Dice', 'Cold Blood'],
    'ret-shock': ['Judgement', 'Consecration', 'Holy Strike', 'Holy Shock', 'Seal of Command', 'Hammer of Wrath'],
    'ret-wrath': ['Judgement', 'Consecration', 'Holy Strike', 'Seal of Command', 'Seal of Righteousness', 'Hammer of Wrath'],
    'shadow': ['Mind Flay', 'Mind Blast', 'Shadow Word: Pain', 'Devouring Plague', 'Shadow Word: Death'],
    'sv': ['Arcane Shot', 'Aimed Shot', 'Serpent Sting', 'Hunter\'s Mark', 'Blood Fury', 'Rapid Fire'],
    'sv-melee': ['Wing Clip', 'Raptor Strike', 'Summon Hawk', 'Mongoose Bite', 'Strider Kick', 'Immolation Trap', 'Serpent Sting', 'Hunter\'s Mark', 'Blood Fury'],
    'sv-weave': ['Arcane Shot', 'Raptor Strike', 'Wing Clip', 'Aimed Shot', 'Mongoose Bite', 'Serpent Sting', 'Immolation Trap', 'Multi-Shot', 'Hunter\'s Mark', 'Blood Fury']
  }[here] || [];

  // ---- where everything goes. A place is [side, distance in from that edge, height above the bottom, size], best first; side 0 is the left
  function put(e, x, y, s) { e.style.setProperty('--s', Math.round(s) + 'px'); e.style.left = Math.round(x - s / 2) + 'px'; e.style.top = Math.round(y - s / 2) + 'px'; }
  function place(u, x, y, s) {
    u.x = x; u.y = y; u.s = s; u.els.forEach(function (e) { put(e, x, y, s); });
    (u.riders || []).forEach(function (e, i) { var k = Math.max(26, s * .4); put(e, x - s / 2 + k / 2 - 3, y - s / 2 + k / 2 - 3 + i * k, k); });
  }
  var P = 10, G = 8, EASY = [1, 0, 2, 3, 4, 5, 6];      // the gaps; and the rows of a column, easiest for a thumb first
  function column(side, x, s, rows) { return rows.map(function (r) { return [side, x, P + s / 2 + r * (s + G), s]; }); }
  function size(H, rows, most) { return Math.min(most, (H - 2 * P - (rows - 1) * G) / rows); }
  // Attacks under the right thumb and cooldowns under the left: two columns each, or one for a couple of cooldowns
  function block(side, H, n, most) {
    var two = n > 2, rows = Math.max(2, Math.ceil(n / (two ? 2 : 1))), s = size(H, rows, most), l = EASY.filter(function (r) { return r < rows; }), a = column(side, P + s / 2, s, l), b = two ? column(side, P + s * 1.5 + G, s, l) : [], places = [];
    a.forEach(function (p, i) { places.push(p); if (b[i]) places.push(b[i]); });
    return { places: places, zone: n ? P + s + (two ? s + G : 0) : P };
  }
  function rank(u) { return Math.min.apply(null, u.els.map(function (e) { var i = USE.indexOf(e.spell); return i < 0 ? 99 : i; })); }
  function byUse(l) { return l.map(function (u, i) { return [rank(u), i, u]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }); }
  // ?sides=1 or 2 tries what is off the global cooldown under the left thumb: 1 has nothing else there, 2 keeps the slower cooldowns too. A trial
  var sides = +(/[?&]sides=([012])/.exec(location.search) || [0, 0])[1], SIDES = ['as now', 'off the global', 'mixed'];
  function quick(u) { var k = T() && T().order.filter(function (k) { return SPEC.names[T().info[k].id] === u.els[0].spell; })[0]; return !!k && !T().info[k].gcd; }
  function layout() {
    if (!on) return;
    var W = innerWidth, H = innerHeight, turn = H > W; if (turn) { W = innerHeight; H = innerWidth; }      // held upright, or with the rotation locked: the page turns itself
    stage.style.width = W + 'px'; stage.style.height = H + 'px'; stage.style.transformOrigin = '0 0'; stage.style.transform = turn ? 'translateX(' + H + 'px) rotate(90deg)' : 'none';
    units.forEach(function (u) { u.right = sides === 1 ? !quick(u) : u.main && !(sides === 2 && quick(u)); });
    var hits = units.filter(function (u) { return u.right; }), rest = units.filter(function (u) { return !u.right; });
    var att = block(1, H, hits.length, 100), cd = block(0, H, rest.length, 76), free = cd.places.slice();
    function sit(u, p) { place(u, p[0] ? W - p[1] : p[1], H - p[2], p[3]); }
    byUse(hits).forEach(function (u, i) { sit(u, att.places[i]); });
    var left = byUse(rest); if (sides === 2) left = left.filter(quick).concat(left.filter(function (u) { return !quick(u); }));
    left.forEach(function (u) { u.y = null; });
    function far(p, v) { return Math.abs(p[1] - v.x) + Math.abs(H - p[2] - v.y); }
    while (left.length) {      // a cooldown with a partner among them goes in the free place nearest to it
      var u = left.shift(), v = u.near, i = 0; if (v && !v.right && v.y != null) free.forEach(function (p, j) { if (far(p, v) < far(free[i], v)) i = j; });
      sit(u, free.splice(i, 1)[0]);
    }
    // the fight goes between them
    var l = cd.zone + 14, r = att.zone + 14, room = W - l - r, walk = body.classList.contains('walk'), low = walk ? 190 : 194, k;
    scene.style.transform = 'none'; scene.style.setProperty('--wh', low + 'px'); tall = scene.offsetHeight;
    k = Math.min(room / 300, (H - 2 * P) / Math.max(tall, 1), 1.25);
    if (!walk) { scene.style.setProperty('--wh', low + Math.max(0, Math.min(70, Math.floor((H - 2 * P) / k - tall))) + 'px'); tall = scene.offsetHeight; }      // spare height goes above the dummy, where the countdown and the numbers are
    var top = Math.round(P + Math.max(0, H - 2 * P - tall * k) / 2); scene.style.transform = 'translate(' + Math.round(l + (room - 300 * k) / 2) + 'px,' + top + 'px) scale(' + k.toFixed(3) + ')';
    // the way out sits at the top of the right-hand buttons, or beside the target when there is one in its place
    var x = W - att.zone + 31, full = units.some(function (u) { return Math.abs(u.x - x) < u.s / 2 + 26 && u.y - u.s / 2 < P + 48; });
    body.classList.toggle('tight', full); out.style.left = Math.round(full ? W - r - 44 : x - 22) + 'px'; out.style.top = P + 'px';
    go.style.left = l + 'px'; go.style.width = room + 'px'; go.style.top = Math.round(top + $('#plate').offsetHeight * k + P) + 'px';
  }

  // ---- the few controls phone mode has of its own
  function make(tag, id, html) { var e = doc.createElement(tag); if (id) e.id = id; e.innerHTML = html; return e; }
  var out = make('button', 'phoneX', '✕'), go = make('div', 'phoneGo', '<button class="go">Start</button><button class="see">Watch a fight</button><button class="small pairs"></button><button class="small pace"></button><button class="small phone-sides" hidden></button><button class="small how" hidden>See how it went</button>');
  out.setAttribute('aria-label', 'Stop the fight, or leave phone mode');
  var bGo = go.querySelector('.go'), bSee = go.querySelector('.see'), bPairs = go.querySelector('.pairs'), bHow = go.querySelector('.how'), bPace = go.querySelector('.pace');
  function pairsText() { bPairs.hidden = !sharing; bPairs.textContent = 'Joint buttons: ' + (joint ? 'on' : 'off'); bPairs.setAttribute('aria-pressed', joint); }
  bGo.onclick = function () { $('#start').click(); }; bSee.onclick = function () { if (window.WATCH && WATCH.begin) WATCH.begin(); };
  bPairs.onclick = function () { joint = !joint; write(PAIRS, joint ? 'on' : 'off'); give(); take(); pairsText(); layout(); };
  function paceText() { bPace.textContent = 'Pace: ' + (pace === 1 ? 'full' : Math.round(pace * 100) + '%'); }
  bPace.onclick = function () { pace = PACES[(PACES.indexOf(pace) + 1) % PACES.length]; write(PACE, pace); paceText(); setRate(pace); };
  var bSides = go.querySelector('.phone-sides'); function sidesText() { bSides.textContent = 'Left: ' + SIDES[sides]; } sidesText(); bSides.hidden = !/[?&]sides=/.test(location.search);
  bSides.onclick = function () { sides = (sides + 1) % 3; sidesText(); layout(); };
  bHow.onclick = function () { leave(); ($('#summary') || stage).scrollIntoView(); };
  out.onclick = function () {
    if (!fighting()) { leave(); return; }
    var stop = $('#stop'); (sim || stop && !body.classList.contains('watching') ? stop : $('#start')).click();
  };
  function tick() {
    var start = $('#start'), wait = start.disabled && !fighting(), text = wait ? (/^Could/.test(start.textContent) ? 'Could not load' : 'Loading') : body.classList.contains('played') ? 'Go again' : 'Start';
    bGo.disabled = bSee.disabled = wait; if (bGo.textContent !== text) bGo.textContent = text; bHow.hidden = !body.classList.contains('played') || !$('#summary').textContent.trim();
    if (sim && $('#dots').className !== 'icons') $('#dots').className = 'icons';      // there is no room for the bars
    if (scene.offsetHeight !== tall) layout();
  }

  function enter() {
    if (on || fighting()) return;
    if (body.classList.contains('binding')) $('#rebind').click();
    if (body.classList.contains('theatre')) $('#tLeave').click();
    if (sim && !(T() && T().order.length)) { setTimeout(enter, 200); return; }      // the icons come with the sim
    scene = $('#scene');
    if (!scene) { wrapped = [].slice.call(screenBox.childNodes); scene = make('div', 'scene', ''); wrapped.forEach(function (n) { if (!/^(stop|coach|helped|start)$/.test(n.id || '') && !(n.classList && n.classList.contains('watch-bar'))) scene.appendChild(n); }); screenBox.appendChild(scene); }
    on = true; wasDots = sim ? $('#dots').className : ''; take(); body.classList.add('phone'); stage.appendChild(out); stage.appendChild(go); pairsText(); paceText(); setRate(pace); tick(); layout();
    timer = setInterval(tick, 200); faces = setInterval(function () { units.forEach(function (u) { if (u.kind) face(u); }); }, 60);
  }
  function leave() {
    if (!on || fighting()) return;
    on = false; waiting++; setRate(1); clearInterval(timer); clearInterval(faces); give(); out.remove(); go.remove(); body.classList.remove('phone', 'tight');
    scene.style.transform = scene.style.width = ''; scene.style.removeProperty('--wh'); stage.style.width = stage.style.height = stage.style.transform = stage.style.transformOrigin = '';
    if (wrapped) { wrapped.forEach(function (n) { screenBox.appendChild(n); }); scene.remove(); wrapped = null; }
    if (sim) $('#dots').className = wasDots;
    dispatchEvent(new Event('resize')); stage.scrollIntoView();
  }
  addEventListener('resize', layout);

  // ---- the way in. A phone is a touch screen with no mouse and a short side under 500 pixels, so a tablet isn't asked.
  var phone = matchMedia('(hover: none) and (pointer: coarse)').matches && Math.min(screen.width, screen.height) < 500, asked = /[?&](phone=1|sides=\d)\b/.test(location.search);
  if (!phone && !asked) return;
  var open = make('button', '', 'Phone mode'), gos = $('.gos'), tip = null; open.className = 'btn'; open.type = 'button'; open.onclick = enter; gos.appendChild(open);
  if (phone && read(SEEN) !== 'done') {
    tip = make('div', '', '<p>on a phone? there\'s a mode made for it: sideways, with big buttons under your thumbs.</p><button class="btn go">Try phone mode</button><button class="btn">No thanks</button>'); tip.className = 'phone-tip in';
    var b = tip.querySelectorAll('button'), done = function () { write(SEEN, 'done'); tip.remove(); };
    b[0].onclick = function () { done(); enter(); }; b[1].onclick = done;
    $('.setup').parentNode.insertBefore(tip, $('.setup'));
  }
  if (asked) enter();
})();
