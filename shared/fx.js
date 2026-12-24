// Hit effects for the five older trainers (Arcane Fire, Fire, Frost, Affliction, dual wield Fury): the straw dummy, a burst where a
// hit lands, damage numbers, and a caster who stands back while the spell flies over. The newer trainers have the same in trainer.js.
//   Fx.set(on)            the page's Effects setting
//   Fx.play(s, schools)   each frame on the caster pages: shows what the engine put in s.hits since the last one
//   Fx.hit(colour, crit)  one burst, for a page that shows its own numbers (Fury)
// An engine fills s.hits only once the page has made it, so the list's own fights and the scoring are as they were. How it looks: fx.css.
var Fx = (function () {
  'use strict';
  var world = document.getElementById('world'), dummy = document.getElementById('dummy'), caster = !dummy, plain = dummy && dummy.innerHTML, on = false, lastBurst = 0, n = 0, fx, fct;
  var STILL = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SCHOOL = { fire: '#ff8a3c', frost: '#8fd8ff', arcane: '#e58cff', shadow: '#b48cff' };
  var STRAW = '<path d="M60 204 L85 190 L110 204" fill="none" stroke="#5a4028" stroke-width="9" stroke-linecap="round"/><rect x="79" y="150" width="12" height="52" fill="#6b4c30"/>'
    + '<g stroke="#d9b45a" stroke-width="3" stroke-linecap="round"><path d="M70 158 L62 176 M78 160 L74 180 M92 160 L96 180 M100 158 L109 175 M85 160 L85 182"/><path d="M22 70 L6 62 M22 76 L4 76 M22 82 L7 91 M148 70 L164 62 M148 76 L166 76 M148 82 L163 91"/></g>'
    + '<rect x="20" y="68" width="130" height="17" rx="8" fill="#c9a352" stroke="#4a3520" stroke-width="3"/>'
    + '<path d="M50 62 Q85 50 120 62 L128 146 Q85 166 42 146 Z" fill="#cfa955" stroke="#4a3520" stroke-width="3"/>'
    + '<g stroke="#a98339" stroke-width="2" fill="none" opacity=".8"><path d="M60 70 L56 144 M72 66 L70 152 M85 64 L85 156 M98 66 L100 152 M110 70 L114 144"/></g>'
    + '<path d="M44 132 Q85 150 126 132" fill="none" stroke="#7a5a2c" stroke-width="6" stroke-linecap="round"/><path d="M52 66 Q85 78 118 66" fill="none" stroke="#7a5a2c" stroke-width="5" stroke-linecap="round"/>'
    + '<rect x="74" y="96" width="24" height="24" rx="3" fill="#8b3f5c" stroke="#4a3520" stroke-width="2" transform="rotate(-6 86 108)"/><g stroke="#f0d9a8" stroke-width="2" stroke-linecap="round"><path d="M72 100 L78 98 M72 114 L78 116 M94 96 L100 98 M94 120 L100 118"/></g>'
    + '<circle cx="85" cy="32" r="26" fill="#d4b062" stroke="#4a3520" stroke-width="3"/><g stroke="#a98339" stroke-width="2" opacity=".7" fill="none"><path d="M68 16 Q85 26 102 16 M62 34 Q85 42 108 34"/></g>'
    + '<g stroke="#2b1f14" stroke-width="3.5" stroke-linecap="round"><path d="M70 24 L79 33 M79 24 L70 33 M91 24 L100 33 M100 24 L91 33"/><path d="M73 44 L97 44"/><path d="M77 41 L77 47 M85 41 L85 47 M93 41 L93 47" stroke-width="2"/></g>';

  if (caster) {
    document.body.classList.add('caster');
    dummy = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); dummy.id = 'dummy'; dummy.setAttribute('viewBox', '0 0 170 204'); dummy.setAttribute('aria-hidden', 'true');
    dummy.innerHTML = STRAW; world.insertBefore(dummy, document.getElementById('shadow'));
    fct = layer('fct');
  }
  fx = layer('fx');
  function layer(id) { var d = document.createElement('div'); d.id = id; d.setAttribute('aria-hidden', 'true'); world.insertBefore(d, document.getElementById('pull')); return d; }

  function set(v) {
    on = !!v; document.body.classList.toggle('fx', on); document.body.classList.toggle('ranged', on && caster);
    if (!caster) dummy.innerHTML = on ? STRAW : plain;
    fx.textContent = ''; if (fct) fct.textContent = '';
  }
  function rock(crit) { dummy.classList.remove('hit', 'crit'); void dummy.getBoundingClientRect(); dummy.classList.add(crit ? 'crit' : 'hit'); }
  function number(d, cls) {
    var e = document.createElement('span'); e.className = cls; e.textContent = Math.round(d).toLocaleString('en-GB'); n = (n + 1) % 5;
    e.style.left = (/^t/.test(cls) ? [84, 112, 94, 124, 104][n] : [-14, 26, -38, 10, 44][n]) + 'px'; e.style.top = [10, 28, 0, 40, 18][n] + 'px';
    fct.appendChild(e); setTimeout(function () { e.remove(); }, 1300);
    while (fct.children.length > 14) fct.removeChild(fct.firstChild);
  }
  function hit(colour, crit, then) {
    if (!on || document.hidden) return;
    var t = performance.now(), late = caster && !STILL ? 120 : 0;
    if (!STILL && (crit || t - lastBurst > 45)) {
      lastBurst = t;
      var b = document.createElement('b'), h = '', bits = crit ? 5 : 2;
      b.className = 'imp' + (crit ? ' crit' : ''); b.style.setProperty('--sc', colour);
      b.style.left = 'calc(50% + ' + Math.round(-26 + Math.random() * 52) + 'px)'; b.style.bottom = Math.round(96 + Math.random() * 60) + 'px';
      for (var i = 0; i < bits; i++) {
        var a = Math.random() * 6.283, r = 34 + Math.random() * 44;
        h += '<u style="--dx:' + Math.round(Math.cos(a) * r) + 'px;--dy:' + Math.round(Math.sin(a) * r - 18) + 'px;--rot:' + Math.round(Math.random() * 360) + 'deg"></u>';
      }
      b.innerHTML = h;
      if (caster) { var shot = document.createElement('i'); shot.className = 'shot'; shot.style.setProperty('--sc', colour); fx.appendChild(shot); setTimeout(function () { shot.remove(); }, 170); }
      setTimeout(function () { fx.appendChild(b); setTimeout(function () { b.remove(); }, 460); }, late);
    }
    if (then) setTimeout(then, late);
  }
  function play(s, schools) {
    var list = s.hits; s.hits = [];
    if (!list || !on || document.hidden) return;
    list.forEach(function (h) {
      if (h.tick) { number(h.d, 't'); return; }
      hit(SCHOOL[schools[h.id].school], h.crit, function () { if (on) { number(h.d, 'y' + (h.crit ? ' crit' : '')); rock(h.crit); } });
    });
  }
  return { set: set, play: play, hit: hit };
})();
