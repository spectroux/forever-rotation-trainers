// The way into the Discord, on the front page and under the guides: the gang, a button, and what each channel is for. Change the channels here and both pages follow.
// Only channels that every member can see go in, and the one that catches spam bots stays out.
(function () {
  'use strict';
  var look = document.currentScript.getAttribute('src').split('meadow.js')[0], ROOMS = [      // category, then its channels: picture, name, what it's for
    ['on the grass', [['🍄', 'general', 'anything at all'], ['🗳️', 'straw-poll', 'anonymous polls'], ['🎬', 'clips', 'your best pulls and your worst pulls'], ['🐾', 'animals', "pets, and any other animals you've met"], ['🍳', 'kitchen', "what's for tea"]]],
    ['the workbench', [['🎯', 'trainers', 'logs, bugs, questions and ideas'], ['🖼️', 'spectroux-ui', 'a look at my whole interface'], ['🔥', 'blast-cue', "the add-on, and what's new in it"], ['👖', 'pocket-tweaks', '30 small tweaks, with the download'], ['🛟', 'support', 'help with any of the add-ons']]],
    ['the gate', [['📣', 'whats-new', 'new things to try'], ['🕯️', 'going-live', "when I'm live on Twitch"], ['📺', 'new-videos', 'guides, boss kills and shorts'], ['🗺️', 'infographics-and-guides', 'how to play a spec in pictures, with the why underneath']]],
    ['by candlelight', [['🌾', 'the long grass', 'a voice room'], ['🐕', 'on the nose', 'another voice room'], ['📚', 'the library', 'where you wake up if you go quiet']]]
  ];
  document.getElementById('meadow').innerHTML = '<div class="sky in"><h2>come hang out in the meadow</h2><p>My Discord: one mage, some homemade WoW Forever tools and several animals. Find a toadstool and get comfy.</p>' +
    '<p class="get"><a class="do" href="https://discord.gg/4pSBaJEktU" target="_blank" rel="noopener">join the meadow</a></p></div>' +
    '<div class="gang"><img src="' + look + 'meadow.webp" width="1920" height="1080" loading="lazy" alt="A painted meadow at night. A borzoi balances a candle and a cat in a propeller hat on its long nose. Round it are a fawn, a small dragon, a kobold, a puppy, a seal, a raccoon, an otter, a mole with a lantern, an imp, a big bear waving, a warlock, and an elf mage holding a burning, frosty sabre in the air."></div>' +
    '<div class="rooms"><div class="in">' + ROOMS.map(function (r) {
      return '<section><h3>' + r[0] + '</h3><ul>' + r[1].map(function (c) { return '<li><i aria-hidden="true">' + c[0] + '</i><b>' + c[1] + '</b> <span>' + c[2] + '</span></li>'; }).join('') + '</ul></section>';
    }).join('') + '</div></div>' +
    '<div class="tipjar"><div class="in"><img src="' + look + 'bear-asleep.webp" width="760" height="357" loading="lazy" alt="A big painted bear, fast asleep."><div><h2>keep the bear in honey</h2><p>Everything here is free. If it helped, any support on Ko-fi goes a long way. Thank you, gamers.</p></div><a href="https://ko-fi.com/spectroux" target="_blank" rel="noopener">support me on ko-fi</a></div></div>';
})();
