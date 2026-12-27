// The add-ons, listed on the front page and under the sim charts. Change the words here and both follow. Each page's own stylesheet lays them out.
(function () {
  'use strict';
  var DISCORD = 'https://discord.gg/4pSBaJEktU', look = document.currentScript.getAttribute('src').split('add-ons.js')[0];
  var LIST = [      // class, name, where it stands, words, picture [file, width, height, what it shows], links [address, words]; the first link is the button,
                   // then the bigger pictures [tab, file, width, height, what it shows], which open over the page, and last
                   // a label on the card's picture, for something that isn't in the download yet
    ['cue', 'Blast Cue', 'Out now, free', 'For mages. One bar that names your next spell, and tells you when to stop building Arcane Blast.',
      ['blast-cue.png', 660, 230, 'The bar saying Arcane Blast, then Fireball, then Arcane Missiles.'], [['https://www.curseforge.com/wow/addons/blast-cue', 'Get it on CurseForge'], ['https://addons.wago.io/addons/blast-cue', 'or Wago']],
      [['arcane', 'cue-bar.webp', 760, 660, 'Arcane Fire: the bar names the spell, and fills up as your Arcane Blast stacks do.'],
       ['fire and frost', 'cue-fire-frost.webp', 760, 560, 'Fire gets the six seconds between Fire Blasts. Frost gets Winter\'s Chill as five pips.'],
       ['settings', 'cue-window.webp', 920, 1200, 'Pick your stack number for each boss, and which spells it names.']]],
    ['pocket', 'Pocket Tweaks', 'Out now, free', 'Small fixes in one window, for any class: trinket swaps, a low health warning, trade chat without the repeats. Each one is off until you tick it.</p><p>Coming in the next version: pick your two trinkets for every boss in one window, and they go on by themselves before the pull.',
      ['pocket-trinkets.webp', 1920, 1232, 'A window with every boss of a raid in order, and the two trinkets picked for each one.'], [['https://github.com/spectroux/PocketTweaks/releases/latest', 'Get it on GitHub'], ['https://addons.wago.io/addons/pocket-tweaks', 'or Wago']],
      [['trinkets (next version)', 'pocket-trinkets.webp', 1920, 1232, 'Coming in the next version: your two trinkets for every boss, picked in one window.'],
       ['on screen (next version)', 'pocket-trinkets-screen.webp', 1034, 868, 'Coming in the next version: a pop-up as a pair goes on, and two buttons you can keep on screen.'],
       ['the tweaks', 'pocket-window.webp', 692, 930, 'Every tweak in one window, with a search box. This is with most of them ticked.'],
       ['character window', 'pocket-character.webp', 1560, 874, 'The character window, with enchants and item levels beside your gear.'],
       ['graphics presets', 'pocket-graphics.webp', 690, 918, 'Graphics presets: it shows what will change first, and one click puts your own settings back.']], 'coming in the next version'],
    ['ui', 'spectroux UI', 'Coming soon, free', 'The whole interface I play with: bars, frames, cooldowns and meters in one dark, flat style. Built on EllesmereUI.',
      ['spectroux-ui.webp', 1200, 675, 'A mage throwing a fireball at a pirate on a beach, with the whole interface on screen.'], [[DISCORD, 'Follow along in the Discord']],
      [['the whole screen', 'ui-full.webp', 3840, 2160, 'My screen in the dark look. Zoom in for a closer look at any corner.'],
       ['two looks', 'ui-looks.webp', 1600, 900, 'Dark or class colour: you pick one when you set it up.'],
       ['bosses', 'ui-bosses.webp', 1600, 900, 'Boss frames, with the debuffs on both sides.'],
       ['shields', 'ui-shields.webp', 1600, 900, 'Shields are striped in the colour of their element.']]]
  ];
  var box = document.getElementById('add-ons'); box.insertAdjacentHTML('beforeend', LIST.map(function (a, n) {
    var pic = a[4];
    return '<article class="' + a[0] + '"><button type="button" class="look" data-n="' + n + '" aria-label="' + a[1] + ': see bigger pictures"><img src="' + look + 'add-ons/' + pic[0] + '" width="' + pic[1] + '" height="' + pic[2] + '" loading="lazy" alt="' + pic[3] + '">' + (a[7] ? '<em>' + a[7] + '</em>' : '') + '<span>see ' + a[6].length + ' bigger pictures</span></button><div><h3>' + a[1] + '</h3><p class="state">' + a[2] + '</p><p>' + a[3] + '</p><p class="get">' +
      a[5].map(function (l, i) { return '<a' + (i ? '' : ' class="do"') + ' href="' + l[0] + '" target="_blank" rel="noopener">' + l[1] + '</a>'; }).join(' ') + '</p></div></article>';
  }).join(''));

  // ---- the bigger pictures: one add-on at a time, over the whole window. A click or a tap goes closer to that spot; dragging or scrolling moves about.
  var dlg, stage, img, shown, at, k = 1, from;
  function el(q) { return dlg.querySelector(q); }
  function build() {
    dlg = document.createElement('dialog'); dlg.className = 'closer';
    dlg.innerHTML = '<div class="closer-top"><h2></h2><div class="closer-tabs"></div><button type="button" class="closer-x">Close</button></div><div class="closer-stage" tabindex="0" aria-label="The picture. Arrow keys move it when it is zoomed in."><img alt="" draggable="false"></div>' +
      '<div class="closer-foot"><p></p><div><button type="button" data-z="-1" aria-label="Zoom out">&minus;</button><button type="button" data-z="1" aria-label="Zoom in">+</button></div></div>';
    document.body.appendChild(dlg); stage = el('.closer-stage'); img = el('img');
    el('.closer-x').onclick = function () { dlg.close(); };
    el('.closer-tabs').onclick = function (e) { var b = e.target.closest('button'); if (b) show(+b.dataset.i); };
    el('.closer-foot div').onclick = function (e) { var b = e.target.closest('button'); if (b) zoom(k * (b.dataset.z > 0 ? 1.6 : 1 / 1.6)); };
    // other keys on the page, such as Enter to start a fight, stay out of it while this is open
    dlg.addEventListener('keydown', function (e) {
      e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') zoom(k * 1.6); else if (e.key === '-') zoom(k / 1.6);
      else if (k === 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) show((at + (e.key === 'ArrowRight' ? 1 : shown.length - 1)) % shown.length); else return;
      e.preventDefault();
    });
    dlg.addEventListener('close', function () { document.documentElement.classList.remove('closer-on'); img.removeAttribute('src'); if (from) from.focus({ preventScroll: true }); });
    // the wheel zooms at the cursor; a mouse drags the picture. Fingers scroll and pinch as they do on any page.
    stage.addEventListener('wheel', function (e) { e.preventDefault(); zoom(k * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 240), e.clientX, e.clientY); }, { passive: false });
    var hold = null, moved = false;
    stage.addEventListener('pointerdown', function (e) { moved = false; if (e.pointerType !== 'mouse' || e.button) return; hold = [e.clientX, e.clientY, stage.scrollLeft, stage.scrollTop]; });
    window.addEventListener('pointermove', function (e) { if (!hold) return; var x = e.clientX - hold[0], y = e.clientY - hold[1]; if (Math.abs(x) + Math.abs(y) > 4) moved = true; stage.scrollLeft = hold[2] - x; stage.scrollTop = hold[3] - y; });
    window.addEventListener('pointerup', function () { hold = null; });
    stage.addEventListener('click', function (e) { if (moved) return; if (e.target !== img) { dlg.close(); return; } zoom(k > 1.05 ? 1 : 2.5, e.clientX, e.clientY); });
    window.addEventListener('resize', function () { if (dlg.open) zoom(k); });
  }
  function most() { return Math.max(2.5, shown[at][2] / fit()); }
  function fit() { var p = shown[at]; return Math.min(stage.clientWidth || 1, (stage.clientHeight || 1) * p[2] / p[3], p[2] * 1.25); }      // how wide the picture is when all of it is in view
  // k is how many times bigger than that it is drawn; x and y are the spot in the window that stays put
  function zoom(to, x, y) {
    var s = stage.getBoundingClientRect(), b = img.getBoundingClientRect(); if (x == null) { x = s.left + s.width / 2; y = s.top + s.height / 2; }
    var u = b.width ? (x - b.left) / b.width : .5, v = b.height ? (y - b.top) / b.height : .5;
    k = Math.max(1, Math.min(most(), to)); if (k < 1.05) k = 1;
    var w = fit() * k; img.style.width = w + 'px'; img.style.height = w * shown[at][3] / shown[at][2] + 'px'; dlg.classList.toggle('near', k > 1);
    b = img.getBoundingClientRect(); stage.scrollLeft += b.left + u * b.width - x; stage.scrollTop += b.top + v * b.height - y;
    el('[data-z="-1"]').disabled = k <= 1; el('[data-z="1"]').disabled = k >= most() - .01;
  }
  function show(i) {
    at = i; var p = shown[i]; k = 1; img.src = look + 'add-ons/' + p[1]; img.alt = p[4]; el('.closer-foot p').textContent = p[4];
    [].forEach.call(el('.closer-tabs').children, function (b, n) { b.setAttribute('aria-pressed', n === i); if (n === i) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }); zoom(1);
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('.look'); if (!b) return; if (!dlg) build();
    var a = LIST[b.dataset.n]; from = b; shown = a[6]; el('h2').textContent = a[1];
    el('.closer-tabs').innerHTML = shown.map(function (p, i) { return '<button type="button" data-i="' + i + '">' + p[0] + '</button>'; }).join('');
    document.documentElement.classList.add('closer-on'); dlg.showModal(); show(0); stage.focus({ preventScroll: true });
  });
})();
