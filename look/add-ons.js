// The add-ons, listed on the front page and under the sim charts. Change the words here and both follow. Each page's own stylesheet lays them out.
(function () {
  'use strict';
  var DISCORD = 'https://discord.gg/4pSBaJEktU', look = document.currentScript.getAttribute('src').split('add-ons.js')[0];
  var LIST = [      // class, name, where it stands, words, picture [file, width, height, what it shows], links [address, words]; the first link is the button
    ['cue', 'Blast Cue', 'Out now, free', 'For mages. One bar that names your next spell, and tells you when to stop building Arcane Blast.',
      ['blast-cue.png', 660, 230, 'The bar saying Arcane Blast, then Fireball, then Arcane Missiles.'], [['https://www.curseforge.com/wow/addons/blast-cue', 'Get it on CurseForge'], ['https://addons.wago.io/addons/blast-cue', 'or Wago']]],
    ['pocket', 'Pocket Tweaks', 'Out now, free', 'Small fixes in one window, for any class: trinket swaps, a low health warning, trade chat without the repeats. Each one is off until you tick it.',
      ['pocket-tweaks.webp', 460, 460, 'A patched pocket with a spanner sticking out.'], [['https://github.com/spectroux/PocketTweaks/releases/latest', 'Get it on GitHub']]],
    ['ui', 'spectroux UI', 'Coming soon, free', 'The whole interface I play with: bars, frames, cooldowns and meters in one dark, flat style. Built on EllesmereUI.',
      ['spectroux-ui.webp', 602, 252, 'A cast bar, Blast Cue, mana and a row of cooldowns in the middle of the screen.'], [[DISCORD, 'See pictures in the Discord']]]
  ];
  document.getElementById('add-ons').insertAdjacentHTML('beforeend', LIST.map(function (a) {
    var pic = a[4];
    return '<article class="' + a[0] + '"><img src="' + look + 'add-ons/' + pic[0] + '" width="' + pic[1] + '" height="' + pic[2] + '" loading="lazy" alt="' + pic[3] + '"><div><h3>' + a[1] + '</h3><p class="state">' + a[2] + '</p><p>' + a[3] + '</p><p class="get">' +
      a[5].map(function (l, i) { return '<a' + (i ? '' : ' class="do"') + ' href="' + l[0] + '" target="_blank" rel="noopener">' + l[1] + '</a>'; }).join(' ') + '</p></div></article>';
  }).join(''));
})();
