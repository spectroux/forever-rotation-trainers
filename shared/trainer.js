(function () {
  'use strict';
  // ---- the numbers to change if the grading feels too strict or too soft.
  // A press is graded by the damage it cost, measured in seconds of the list's own damage.
  var GRADE = {
    FINE: 0.2,        // under this many seconds of damage: as good as the list
    MISTAKE: 0.75,    // this many or more: a real mistake (half a global cooldown)
    LATE: 0.25,       // a press on the list goes ungraded if it was no later than this, in seconds
    LUCK: 2.5,        // how sure the measurement has to be, in standard errors
    RUNS: [80, 240, 600],
    HORIZON: 45,      // seconds of the fight played on after the press
    LONG: 60          // a button with a cooldown this long is played on to the end of the fight instead
  };
  var SPEC = window.SPEC, SIM = window.SIM, $ = function (id) { return document.getElementById(id); };
  var LOG = 'allspecs-' + SPEC.id, OPT = 'allspecs-options', KEYS = LOG + '-keys', AUTO = LOG + '-auto', RACE = 'allspecs-race-' + SPEC.cls;
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var opt = Object.assign({ dur: 180, hint: 'slip', coach: false, sound: true, hits: true, vol: 1, nums: true, shake: false, macro: true, theatre: false, adStrafe: true, boots: 8737, rings: true, trap: 5, dots: 'bars', cue: true, fx: true, snd: 'min', line: false, pull: 'own', stealth: false, mouse: 1, speeds: null, walker: 'auto' }, read(OPT, {}));

  // ---- the sim: one copy here for the fight on screen, one in a worker for the grading
  function call(name, args) { var r = JSON.parse(trainerCall(name, JSON.stringify(args || {}))); if (r && r.error) throw new Error(name + ': ' + r.error); return r; }
  var workers = [], busyW = [], waiting = {}, askId = 0;      // the graders: each its own copy of the sim. More than one, where the machine has the cores, so a fight's presses are measured before it ends
  function ask(name, args, then) {
    if (window.LIGHT_ENGINE) { var j = JSON.stringify(args || {}); setTimeout(function () { var r = JSON.parse(LIGHT_ENGINE.call(name, j)); if (r && r.error) console.error(r.error); else then(r); }, 0); return; }      // the light model grades on this side, it is quick enough
    var id = ++askId, a = JSON.stringify(args || {}), w = 0, i;
    if (name === 'loadGhost') for (i = 1; i < workers.length; i++) workers[i].postMessage({ id: 0, name: name, args: a });      // every grader gets the fight
    if (name === 'grade') for (i = 1; i < workers.length; i++) if (busyW[i] < busyW[w]) w = i;
    waiting[id] = { then: then, w: w }; busyW[w]++; workers[w].postMessage({ id: id, name: name, args: a }); }
  async function boot() {
    if (window.LIGHT_ENGINE) { window.trainerCall = LIGHT_ENGINE.call; return; }      // a page on the light model: no sim to unpack
    var raw = atob(SIM.gz), bytes = new Uint8Array(raw.length), i;
    for (i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    SIM.gz = raw = null;
    var wasm = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    var mod = await WebAssembly.compile(wasm);
    (0, eval)(SIM.exec);
    var up = new Promise(function (ok) { window.trainerReady = ok; }), go = new Go();
    go.run(await WebAssembly.instantiate(mod, go.importObject));
    await up;
    var src = URL.createObjectURL(new Blob([SIM.exec + '\n' + SIM.worker], { type: 'text/javascript' })), n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    if (navigator.deviceMemory && navigator.deviceMemory < 4 || /Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) n = 1;      // a phone keeps to one
    for (var k = 0; k < n; k++) {
      var w = new Worker(src); workers.push(w); busyW.push(0);
      w.onmessage = function (ev) { var f = waiting[ev.data.id]; if (!f) return; var r = JSON.parse(ev.data.out); delete waiting[ev.data.id]; busyW[f.w]--; if (r && r.error) console.error(r.error); else f.then(r); };
      try { w.postMessage({ module: mod }); } catch (e) { w.postMessage({ module: wasm }); }
    }
  }
  // the race picked on the page, and what the sim is asked for: the fight, who walks, and which racial and item are the player's own to press
  var pickd = Object.assign({ race: '', racial: 'button' }, read(RACE, {}));
  function race() { var f = SPEC.races.filter(function (x) { return x.id === (pickd.race || SPEC.race); }); return f[0] || SPEC.races.filter(function (x) { return x.id === SPEC.race; })[0]; }
  function racial() { return SPEC.races && race().racial && pickd.racial !== 'trinket' ? race().racial : 0; }
  function setup(req) { return { request: req, own: !!SPEC.walk, spells: racial() ? [racial()] : [], items: SPEC.tea ? [SPEC.tea] : [], pull: ownPull() ? SPEC.pull : [], trap: SPEC.walk ? opt.trap : 0 }; }
  function ownPull() { return !!SPEC.pull && opt.pull === 'own'; }      // the presses before the pull are the person's
  function request() {
    var r = JSON.parse(JSON.stringify(SPEC.request));
    r.encounter.duration = opt.dur; if (SPEC.races) r.raid.parties[0].players[0].race = race().id;
    if (SPEC.stealth) stealthy(r, opt.stealth);
    if (SPEC.walk) {
      var p = r.raid.parties[0].players[0]; p.hunter.options.classOptions.missedWeaves = 0;      // the list takes every weave, as something to aim at
      if (opt.trap < 5) p.rotation.valueVariables.forEach(function (v) { if (v.name === 'Walk-in range') v.value.const.val = String(opt.trap - 0.01); });      // a shorter trap reach: the list walks in that far too
      if (opt.boots) p.equipment.items[9].enchant = opt.boots; else delete p.equipment.items[9].enchant;
      ['melee', 'ranged'].forEach(function (k, i) { var it = weapon(p, i), v = opt.speeds && opt.speeds[k]; if (!it) return; if (v && v !== it.weaponSpeed) { var by = v / it.weaponSpeed; it.weaponSpeed = v; Object.keys(it.scalingOptions).forEach(function (q) { var o = it.scalingOptions[q]; o.weaponDamageMin *= by; o.weaponDamageMax *= by; }); } });
    }
    return r;
  }
  // The rogue lists have a switch for it. The cat's list prowls, then drops it to run in from 25 yards; from stealth it
  // starts behind the target instead, opens with Ravage and puts Faerie Fire on after that. Out of stealth it never prowls.
  function stealthy(r, on) {
    var rot = r.raid.parties[0].players[0].rotation, cat = SPEC.stealth.press, up = { auraIsActive: { auraId: { spellId: SPEC.stealth.buff, rank: 3 } } };
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      if (o.name === 'Start In Stealth' && o.value) o.value = { const: { val: String(on) } };
      if (cat && on && o.name === 'Ravage opener fits the approach' && o.value) o.value = { const: { val: 'true' } };
      if (cat && on && Array.isArray(o.priorityList)) o.priorityList = o.priorityList.filter(function (a) { return (a.notes || '').indexOf('Drop Prowl') !== 0; });
      if (cat && on && o.notes && o.notes.indexOf('Maintain Faerie Fire') === 0) o.action.condition.and.vals.push({ not: { val: up } });
      if (cat && !on && Array.isArray(o.prepullActions)) o.prepullActions = o.prepullActions.filter(function (a) { return !a.action.castSpell || a.action.castSpell.spellId.spellId !== SPEC.stealth.buff; });
      Object.keys(o).forEach(function (k) { walk(o[k]); });
    })(rot);
    if (cat && on) r.raid.parties[0].players[0].distanceFromTarget = 5;
  }
  function runSpeed() { return 7 * ({ 8737: 1.08, 911: 1.04 }[opt.boots] || 1) * (race().id === 'RaceNightElf' ? 1.02 : 1); }      // for the page between fights; in a fight the sim says
  // the player's own weapons: slot 14 is the main hand, 16 the ranged one. A new speed keeps the damage per second.
  function weapon(p, i) { var id = p.equipment.items[i ? 16 : 14].id; return p.database.items.filter(function (x) { return x.id === id; })[0]; }
  function preset(i) { return weapon(SPEC.request.raid.parties[0].players[0], i).weaponSpeed;
  }

  // ---- the buttons
  var B = {}, byId = {}, order = [], tile = {}, keys = {}, auto = {}, info = {}, par = null, ready = false, loaded = 0;
  function keyOf(id) { return byId[id]; }
  function pick(buttons) {
    buttons.forEach(function (b) { b.id = b.id || b.item; info[b.key] = b; if (!byId[b.id] || b.tag === 1) byId[b.id] = b.key; });
    if (ownPull()) SPEC.pull.forEach(function (id) { if (SPEC.main.concat(SPEC.second).indexOf(id) < 0) SPEC.second = SPEC.second.concat(id); });
    if (SPEC.stealth && opt.stealth) { if (SPEC.stealth.press) SPEC.second = SPEC.second.concat(SPEC.stealth.press); SPEC.track = SPEC.track.concat({ id: SPEC.stealth.buff, name: SPEC.names[SPEC.stealth.buff], icon: SPEC.icons[SPEC.stealth.buff], kind: 'buff', on: 'self' }); }
    if (SPEC.tea) SPEC.second = SPEC.second.concat(SPEC.tea); if (racial()) SPEC.second = SPEC.second.concat(racial());
    SPEC.main.concat(SPEC.second).forEach(function (id) {
      var k = byId[id]; if (!k || B[k]) return;
      B[k] = { key: k, id: id, name: SPEC.names[id], icon: SPEC.icons[id], row: SPEC.main.indexOf(id) >= 0 ? 'main' : 'second' }; order.push(k);
    });
  }
  // A lower rank, or anything else the page folds into one tile.
  function shown(key) { if (B[key]) return key; var a = info[key] && SPEC.alias && SPEC.alias[info[key].id]; return a ? byId[a] : null; }
  function nameOf(key) { if (B[key]) return B[key].name; var i = info[key]; return i ? (SPEC.names[i.id] || 'spell ' + i.id) : key; }
  var DEFAULT = { main: ['1', '2', '3', '4', '5', 'q', 'e', 'r', 'f'], second: ['shift+1', 'shift+2', 'shift+3', 'shift+4', 'shift+q', 'shift+e', 'shift+r', 'shift+f', 'z', 'x', 'c', 'v'] };
  if (SPEC.walk) DEFAULT.main = ['1', '2', '3', '4', '5', 'r', 'f', 'g'];      // Q and E are for strafing here
  function defaults() { var n = { main: 0, second: 0 }, out = {}; order.forEach(function (k) { out[k] = DEFAULT[B[k].row][n[B[k].row]++] || ''; }); for (var x in EXTRA) out[x] = EXTRA[x].key; return out; }

  // ---- small things
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clock(t) { if (t < 0) return t.toFixed(1); t = Math.floor(t); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }
  function num(n) { return Math.round(n).toLocaleString('en-GB'); }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function cdText(v) { return v >= 60 ? Math.ceil(v / 60) + 'm' : v >= 10 ? String(Math.ceil(v)) : v.toFixed(1); }
  var HOLD = 3, heldTo = -9;      // a mistake stays on screen this many seconds, whatever is pressed after it
  function good(t) { if (now < heldTo) return; say(t, 'ok'); slipHint = false; }
  function say(t, c) { $('verdict').className = c || ''; $('verdict').textContent = t; }
  function letters(n) { return (n || '?').replace(/[^A-Za-z ]/g, '').split(' ').filter(function (w) { return !/^(of|the|and)$/i.test(w); }).map(function (w, i, a) { return a.length === 1 ? w.slice(0, 5) : w.slice(0, 1); }).join(''); }

  // ---- sounds: every one is built here from oscillators and noise as it plays, there are no recordings
  var actx = null, out = null, noiseBuf = null;
  function audio() {
    if (!opt.sound) return null;
    try {
      if (!actx) {
        actx = new (window.AudioContext || window.webkitAudioContext)(); out = actx.createGain();
        var lim = actx.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.12; out.connect(lim); lim.connect(actx.destination);
        noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); var ch = noiseBuf.getChannelData(0); for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (actx.state === 'suspended') actx.resume();
      out.gain.value = 0.8 * opt.vol; return actx;
    } catch (e) { return null; }
  }
  function env(at, rise, dur, gain) { var g = actx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); g.connect(out); return g; }
  function tone(at, from, to, dur, gain, type, rise) { var o = actx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(from, at); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + dur); o.connect(env(at, rise || 0.003, dur, gain)); o.start(at); o.stop(at + dur + 0.02); }
  function hiss(at, from, to, dur, gain, q, type, rise) { var n = actx.createBufferSource(), f = actx.createBiquadFilter(); n.buffer = noiseBuf; f.type = type || 'bandpass'; f.Q.value = q || 0.9; f.frequency.setValueAtTime(from, at); if (to !== from) f.frequency.exponentialRampToValueAtTime(to, at + dur); n.connect(f); f.connect(env(at, rise || 0.003, dur, gain)); n.start(at, Math.random() * 0.4); n.stop(at + dur + 0.02); }
  function steel(at, base, dur, gain) { [1, 2.76, 5.4, 8.93].forEach(function (m, i) { var f = Math.min(9000, base * m); tone(at, f, f * 0.995, dur / (1 + i * 0.7), gain / (1 + i * 0.8)); }); }
  function thud(at, low, dur, gain) { tone(at, low * 2.4, low, dur, gain); hiss(at, 900, 220, dur * 0.7, gain * 0.9, 0.7, 'lowpass'); }
  function vary(f) { return f * (0.94 + Math.random() * 0.12); }
  // The small sound sets (a test, SPEC.sfx): 'min' is made here, 'rec' plays four ready-made sounds, 'off' is silent, 'full' is every
  // sound below as before. In the small sets only a hit, a critical hit and a real mistake make a sound: nothing for a press,
  // a proc, a tick or a refused key, and hits that land together sound once.
  function small() { return !!SPEC.sfx && opt.snd !== 'full'; }
  var recBuf = {}, recAsked = false, lastMini = -9999;
  function recLoad() {
    if (recAsked) return; recAsked = true; var sc = document.createElement('script'); sc.src = 'shared/sounds.js';
    sc.onload = function () { if (!audio()) { recAsked = false; return; } Object.keys(window.TRAINER_SOUNDS || {}).forEach(function (k) { var raw = atob(window.TRAINER_SOUNDS[k]), b = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); actx.decodeAudioData(b.buffer, function (buf) { recBuf[k] = buf; }, function () {}); }); };
    document.head.appendChild(sc);
  }
  function mini(kind, crit) {      // kind: 'spell', 'weapon' or 'slip'
    if (opt.snd === 'off' || (kind !== 'slip' && !opt.hits) || !audio()) return;
    var n = performance.now(); if (kind !== 'slip') { if (n - lastMini < 90) return; lastMini = n; }
    try {
      var t = actx.currentTime + 0.002;
      if (opt.snd === 'rec') {
        recLoad(); var buf = recBuf[kind === 'slip' ? 'slip' : crit ? 'crit' : kind]; if (!buf) return;
        var src = actx.createBufferSource(), g = actx.createGain(); src.buffer = buf; src.playbackRate.value = kind === 'slip' ? 1 : 0.96 + Math.random() * 0.08; g.gain.value = kind === 'slip' ? 0.7 : crit ? 0.9 : 0.6; src.connect(g); g.connect(out); src.start(t); return;
      }
      if (kind === 'slip') { tone(t, 196, 147, 0.2, 0.14, 'sine', 0.01); return; }
      if (kind === 'weapon') { tone(t, vary(118), 58, 0.1, 0.34); hiss(t, 1300, 420, 0.05, 0.16, 0.7, 'lowpass'); }
      else { tone(t, vary(150), 72, 0.13, 0.3); hiss(t, 620, 220, 0.1, 0.14, 0.7, 'lowpass', 0.01); }
      if (crit) { tone(t, 84, 40, 0.24, 0.42); hiss(t, 900, 260, 0.14, 0.12, 0.6, 'lowpass'); }
    } catch (e) { if (window.SOUND_DEBUG) console.error('sound', e); }
  }
  function play(fn, hit) { return function (a) { if (small()) return; if (hit && !opt.hits) return; if (!audio()) return; try { fn(actx.currentTime + 0.002, a); } catch (e) { if (window.SOUND_DEBUG) console.error('sound', e); } }; }
  var VOICE = { 2: 'holy', 4: 'fire', 8: 'nature', 16: 'frost', 32: 'shadow', 64: 'arcane' };
  var HIT = {
    mh: play(function (t) { thud(t, vary(62), 0.19, 0.9); hiss(t, 2600, 1500, 0.05, 0.45, 0.8); steel(t, vary(520), 0.18, 0.07); }, true),
    oh: play(function (t) { thud(t, vary(105), 0.12, 0.45); hiss(t, 3600, 2200, 0.04, 0.3, 0.9); steel(t, vary(840), 0.12, 0.04); }, true),
    strike: play(function (t) { thud(t, vary(56), 0.24, 1); hiss(t, 3200, 900, 0.1, 0.55, 0.7); steel(t, vary(430), 0.28, 0.07); }, true),
    shot: play(function (t) { tone(t, 420, 130, 0.09, 0.3, 'triangle'); hiss(t, 4200, 1400, 0.12, 0.3, 1.2); thud(t + 0.05, vary(90), 0.12, 0.35); }, true),
    spell: play(function (t) { tone(t, vary(210), 70, 0.24, 0.42, 'triangle'); hiss(t, 1800, 420, 0.24, 0.3, 0.8); }, true),
    crit: play(function (t) { thud(t, 42, 0.36, 0.9); hiss(t, 4200, 700, 0.16, 0.4, 0.6); steel(t, vary(350), 0.5, 0.09); }, true),
    miss: play(function (t) { hiss(t, 1500, 500, 0.19, 0.36, 0.8, 'bandpass', 0.04); }, true),
    // one voice for each school of magic (SPEC.sfx), all made here from tones and noise. c is true for a critical hit, which gets a longer tail and a low thump.
    fire: play(function (t, c) { hiss(t, vary(380), 2600, c ? 0.34 : 0.22, 0.5, 0.6, 'lowpass', 0.02); hiss(t + 0.03, vary(3200), 900, 0.12, 0.22, 2.2); hiss(t + 0.09, vary(4200), 1500, 0.07, 0.16, 3); tone(t, vary(120), 52, c ? 0.3 : 0.18, c ? 0.7 : 0.45); }, true),
    frost: play(function (t, c) { [1, 1.34, 1.78, 2.37].forEach(function (m, i) { var f = vary(1500) * m; tone(t + i * 0.012, f, f * 0.97, (c ? 0.34 : 0.2) / (1 + i * 0.4), 0.16 / (1 + i * 0.5)); }); hiss(t, vary(7000), 4200, c ? 0.2 : 0.11, 0.3, 1.2, 'highpass'); tone(t, 190, 120, 0.09, c ? 0.4 : 0.25); }, true),
    arcane: play(function (t, c) { tone(t, vary(620), 1480, c ? 0.24 : 0.15, 0.3, 'sine', 0.01); tone(t + 0.02, vary(930), 2200, c ? 0.22 : 0.13, 0.14, 'triangle', 0.01); hiss(t, 2400, 5200, 0.12, 0.14, 3, 'bandpass', 0.02); if (c) { tone(t + 0.1, 1480, 740, 0.3, 0.16); tone(t, 110, 60, 0.22, 0.5); } }, true),
    nature: play(function (t, c) { hiss(t, vary(5200), 600, c ? 0.2 : 0.12, 0.6, 0.5, 'lowpass', 0.001); tone(t, vary(1900), 160, 0.07, 0.3, 'sawtooth', 0.001); tone(t + 0.02, vary(84), 44, c ? 0.42 : 0.26, c ? 0.7 : 0.45); if (c) hiss(t + 0.08, 900, 200, 0.4, 0.3, 0.6, 'lowpass', 0.03); }, true),
    shadow: play(function (t, c) { tone(t, vary(210), 48, c ? 0.46 : 0.3, 0.5, 'sine', 0.02); tone(t, vary(318), 70, c ? 0.4 : 0.26, 0.2, 'triangle', 0.03); hiss(t, 520, 140, c ? 0.4 : 0.26, 0.4, 0.8, 'lowpass', 0.04); if (c) tone(t + 0.06, 96, 34, 0.5, 0.5); }, true),
    holy: play(function (t, c) { [1, 1.5, 2, 3].forEach(function (m, i) { var f = vary(660) * m; tone(t, f, f, (c ? 0.6 : 0.36) / (1 + i * 0.35), 0.17 / (1 + i * 0.6)); }); hiss(t, 6000, 9000, 0.08, 0.1, 1.5, 'highpass'); if (c) tone(t, 165, 110, 0.3, 0.4); }, true),
    // claws, for a build that fights in cat form: a swipe through the air, then the rake and a soft thump. No steel.
    claw: play(function (t) { hiss(t, vary(5200), 1700, 0.085, 0.34, 1.5, 'bandpass', 0.014); hiss(t + 0.035, vary(2300), 750, 0.075, 0.5, 0.9); tone(t + 0.035, vary(150), 68, 0.09, 0.5); }, true),
    clawStrike: play(function (t) { hiss(t, vary(6000), 1500, 0.11, 0.4, 1.3, 'bandpass', 0.016); hiss(t + 0.045, vary(2600), 600, 0.11, 0.62, 0.8); hiss(t + 0.075, vary(3100), 800, 0.08, 0.36, 1.1); tone(t + 0.045, vary(130), 56, 0.13, 0.7); }, true),
    clawCrit: play(function (t) { tone(t, 96, 40, 0.3, 0.8); hiss(t, 3600, 500, 0.2, 0.5, 0.6); hiss(t + 0.05, 5200, 1400, 0.12, 0.3, 1.4); }, true)
  };
  var SOUND = {
    cast: play(function (t) { hiss(t, 700, 2400, 0.16, 0.12, 1.4, 'bandpass', 0.08); tone(t, 330, 520, 0.12, 0.07, 'sine', 0.04); }),
    proc: play(function (t) { tone(t, 880, 880, 0.1, 0.18, 'triangle'); tone(t + 0.08, 1175, 1175, 0.24, 0.18, 'triangle'); }),
    big: play(function (t) { tone(t, 196, 294, 0.4, 0.24, 'triangle', 0.05); hiss(t, 500, 3000, 0.35, 0.16, 1.2, 'bandpass', 0.15); }),
    exec: play(function (t) { tone(t, 196, 194, 0.6, 0.3, 'triangle'); tone(t + 0.05, 147, 146, 0.8, 0.3, 'triangle'); steel(t, 310, 0.9, 0.05); }),
    refused: play(function (t) { tone(t, 230, 115, 0.17, 0.3, 'triangle'); }),
    slip: play(function (t) { tone(t, 330, 220, 0.22, 0.2, 'triangle'); })
  };

  // ---- settings
  function seg(el, items, get, set) {
    el.innerHTML = '';
    items.forEach(function (it) { var b = document.createElement('button'); b.textContent = it[1]; b.className = get() === it[0] ? 'on' : ''; b.onclick = function () { if (running) return; set(it[0]); write(OPT, opt); controls(); }; el.appendChild(b); });
  }
  function again_() { write(RACE, pickd); location.reload(); }      // another race has other buttons, so the page starts afresh
  // the cooldowns a racial can go off with
  function ties() { return order.filter(function (k) { return info[k].cd >= 60 && k !== byId[SPEC.tea] && k !== byId[race().racial] && [1857, 14185, 29166, 12051].indexOf(B[k].id) < 0; }); }
  function fresh() { if (opt.pull !== was0.pull || opt.stealth !== was0.stealth) location.reload(); }      // other buttons, and another start for the list
  var was0 = { pull: opt.pull, stealth: opt.stealth };
  function choose(el, items, get, set) {
    el.innerHTML = ''; items.forEach(function (it) { var o = document.createElement('option'); o.value = it[0]; o.textContent = it[1]; o.selected = String(get()) === String(it[0]); el.appendChild(o); });
    el.onchange = function () { var i = el.selectedIndex; el.blur(); if (running) { controls(); return; } set(items[i][0]); };
  }
  function simple(id, name, items) { seg($(id), items, function () { return opt[name]; }, function (v) { opt[name] = v; }); }
  var ONOFF = [[true, 'On'], [false, 'Off']];
  function controls() {
    seg($('optDur'), [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']], function () { return opt.dur; }, function (v) { if (v !== opt.dur) { opt.dur = v; setTimeout(reload, 20); } });
    $('dotGroup').style.display = SPEC.track.some(kept) ? '' : 'none'; simple('optDots', 'dots', [['bars', 'Bars'], ['icons', 'Icons'], ['off', 'Off']]); $('optDots').addEventListener('click', function () { dotsShown(); fit(); });
    if (SPEC.pull) { simple('optPull', 'pull', [['own', 'You press it'], ['auto', 'Done for you']]); $('optPull').addEventListener('click', fresh); }
    if (SPEC.stealth) { simple('optStealth', 'stealth', ONOFF); $('optStealth').addEventListener('click', fresh); }
    if (ownPull()) $('beforePull').textContent = 'Anything before the pull that has no button here goes off by itself, and so does any walking.';
    $('lineGroup').style.display = SPEC.line ? '' : 'none'; simple('optLine', 'line', ONOFF); $('optLine').addEventListener('click', function () { lineShown(); fit(); }); lineShown();
    simple('optHint', 'hint', [['never', 'Never'], ['slip', 'After a slip'], ['always', 'Always']]);
    $('cueGroup').style.display = SPEC.cue ? '' : 'none'; if (SPEC.cue) { $('cueGroup').firstElementChild.textContent = SPEC.cue.name + ' cue'; $('cueGroup').title = SPEC.cue.rule; } simple('optCue', 'cue', ONOFF);
    $('sndGroup').style.display = SPEC.sfx ? '' : 'none'; simple('optSnd', 'snd', [['min', 'Minimal'], ['rec', 'Minimal, second set'], ['off', 'Silent'], ['full', 'As before']]); $('optSnd').addEventListener('click', function () { if (opt.snd === 'rec') recLoad(); boardShown(); });
    $('fxGroup').style.display = SPEC.fx ? '' : 'none'; simple('optFx', 'fx', ONOFF); $('optFx').addEventListener('click', fxSet); fxSet();
    simple('optCoach', 'coach', ONOFF); simple('optSound', 'sound', ONOFF); simple('optHits', 'hits', ONOFF); simple('optNums', 'nums', ONOFF); simple('optShake', 'shake', ONOFF);
    if (SPEC.races) {
      choose($('optRace'), SPEC.races.map(function (x) { return [x.id, x.name]; }), function () { return race().id; }, function (v) { if (v !== race().id) { pickd.race = v; again_(); } });
      $('racialGroup').style.display = race().racial ? '' : 'none';
      if (race().racial) { $('racialName').textContent = SPEC.names[race().racial]; choose($('optRacial'), [['button', 'Own button'], ['trinket', 'With trinkets, by itself']].concat(ties().map(function (k) { return [B[k].id, 'With ' + B[k].name]; })), function () { return pickd.racial; }, function (v) { if (v !== pickd.racial) { var now_ = pickd.racial === 'trinket' || v === 'trinket'; pickd.racial = v; write(RACE, pickd); if (now_) again_(); } }); }
    }
    if (SPEC.tea) { var tk = byId[SPEC.tea]; seg($('optTea'), [[false, 'Own button'], [true, 'Drunk for you']], function () { return !!auto[tk]; }, function (v) { auto[tk] = v; write(AUTO, auto); }); }
    if (SPEC.walk) {
      [['optBoots', 'boots', [[8737, 'Speed, 8%'], [911, 'Minor Speed, 4%'], [1887, 'Agility, 7'], [0, 'None']]], ['optTrap', 'trap', [[5, '5 yd, as melee'], [3, '3 yd, a guess']]]].forEach(function (x) { seg($(x[0]), x[2], function () { return opt[x[1]]; }, function (v) { if (v !== opt[x[1]]) { opt[x[1]] = v; setTimeout(reload, 20); } }); });
      simple('optWalk', 'walker', [['auto', 'Done for you'], ['own', 'You walk']]);
      $('runSpeed').textContent = 'You run ' + runSpeed().toFixed(2) + ' yards a second.';
      simple('optAD', 'adStrafe', [[true, 'Strafe'], [false, 'Turn']]); simple('optRings', 'rings', ONOFF); simple('optMouse', 'mouse', [[0.6, 'Slow'], [1, 'Normal'], [1.6, 'Fast']]);
    }
    simple('optVol', 'vol', [[0.45, 'Quiet'], [1, 'Normal'], [1.6, 'Loud']]);
    $('macroGroup').style.display = SPEC.macro ? '' : 'none'; simple('optMacro', 'macro', [[true, 'Swap, then cast'], [false, 'Off']]);
    var host = $('optAuto'); host.innerHTML = '';
    order.forEach(function (k) {
      var b = document.createElement('button'); b.textContent = B[k].name; b.className = auto[k] ? 'on' : '';
      b.onclick = function () { if (running) return; auto[k] = !auto[k]; write(AUTO, auto); controls(); }; host.appendChild(b);
    });
    order.forEach(function (k) { tile[k].el.classList.toggle('mine', !!auto[k]); });
    paintKeys(); historyView();
  }

  // ---- theatre: the fight fills the window. Esc never leaves it, because Esc drops a cast; the browser's own full
  // screen (F11) goes on top of it and Esc does not end that one.
  function theatre(on) {
    if (on !== opt.theatre) { opt.theatre = on; write(OPT, opt); }
    document.body.classList.toggle('theatre', on); fit(); paintKeys();
  }
  var sceneH = 0;
  function fit() {
    var sc = $('scene'); sc.style.width = sc.style.transform = ''; petPlace();
    if (!opt.theatre) return;
    var w = (SPEC.pet ? 880 : 620); sc.style.width = w + 'px';
    sceneH = sc.offsetHeight; var h = sceneH + 6, box = $('screen'), k = Math.min(box.clientWidth / w, box.clientHeight / h);
    sc.style.transform = 'scale(' + k.toFixed(4) + ') translate(-50%, -50%)';
  }
  window.addEventListener('resize', fit);
  $('theatre').onclick = function () { if (rebinding) listen('#theatre'); else { theatre(true); this.blur(); } };
  $('tLeave').onclick = function () { theatre(false); this.blur(); };
  $('tStart').onclick = function () { this.blur(); start(); };
  $('tMore').onclick = function () { theatre(false); $('summary').scrollIntoView(); };

  // ---- tiles, buffs and the list
  function art(el, icon) { if (!icon) return; var img = new Image(), src = 'https://wow.zamimg.com/images/wow/icons/large/' + icon + '.jpg'; img.onload = function () { el.style.backgroundImage = 'url(' + src + ')'; el.classList.add('art'); }; img.src = src; }
  function tileFor(name, icon, cls) { var d = document.createElement('div'); d.className = 'ic ' + (cls || ''); d.title = name; d.innerHTML = '<span class="g"></span><span class="sw"></span><span class="t"></span><span class="k"></span><span class="n"></span>'; d.firstChild.textContent = letters(name); art(d, icon); return d; }
  function parts(d) { return { el: d, t: d.querySelector('.t'), k: d.querySelector('.k'), n: d.querySelector('.n'), sw: d.querySelector('.sw') }; }
  var track = [];
  // the things to keep up (DoTs, debuffs, Slice and Dice) once more by the bars: as bars that run down, or as icons
  function kept(x) { return x.on === 'target' || x.id === 6774; }
  function dotBuild(o, x) {
    var d = document.createElement('div'); d.className = 'dot none'; d.title = x.name;
    d.innerHTML = '<div class="dp"></div><div class="tr"><i></i><u></u><em class="l"></em><em class="r"></em></div>'; d.querySelector('.l').textContent = x.name; art(d.firstChild, x.icon); $('dots').appendChild(d);
    var c = parts(tileFor(x.name, x.icon, 'dic none')); $('dots').appendChild(c.el);
    o.bar = { el: d, fill: d.querySelector('i'), mark: d.querySelector('u'), n: d.querySelector('.l'), t: d.querySelector('.r') }; o.cd = c; o.span = 0; o.end = 0; o.seen = false;
  }
  function dotsShown() { $('dots').className = opt.dots; }
  function dotPaint(o, a, left, by) {
    var x = o.x, k = keyOf(x.id), b = k && by[k], low = !!a && x.kind === 'dot' && left > 0 && left < 3, gone = false, share = 0;
    if (a) { o.seen = true; if (Math.abs(a.e - o.end) > 0.05) { o.end = a.e; o.span = Math.max(left, 0.1); } share = left < 0 ? 1 : Math.min(1, left / o.span); }
    else {      // gone, and worth a red bar only when its button could bring it back now
      o.end = 0; gone = o.seen && !!b && info[k].usage > 0 && b.why !== 'cannot' && !(info[k].cd > 1.6 && b.r > s.t + 0.05) && !track.some(function (y) { return y !== o && y.was && x.name.indexOf('Bane') === 0 && y.x.name.indexOf('Bane') === 0; });
    }
    var state = a ? (low ? ' low' : '') : gone ? ' off' : ' none', time = !a ? (gone ? 'gone' : '') : left < 0 ? '' : left < 10 ? left.toFixed(1) : left >= 60 ? Math.floor(left / 60) + ':' + ('0' + Math.floor(left % 60)).slice(-2) : Math.ceil(left), stacks = a && a.n && !x.plain ? a.n : '';
    o.bar.el.className = 'dot' + state; o.bar.fill.style.width = 100 * share + '%'; o.bar.t.textContent = time; o.bar.n.textContent = x.name + (stacks ? '  ' + stacks : '');
    o.bar.mark.style.display = a && x.kind === 'dot' && o.span > 4 ? '' : 'none'; o.bar.mark.style.left = 300 / (o.span || 1) + '%';
    o.cd.el.className = 'ic dic' + state + (stacks ? ' two' : '') + (o.cd.el.classList.contains('art') ? ' art' : ''); o.cd.t.textContent = a ? (left < 0 ? '' : left >= 60 ? Math.ceil(left / 60) + 'm' : left < 3 ? left.toFixed(1) : Math.ceil(left)) : ''; o.cd.n.textContent = stacks; o.cd.sw.style.height = a ? 100 * (1 - share) + '%' : '0';
  }
  function build() {
    order.forEach(function (k) {
      var d = tileFor(B[k].name, B[k].icon); tile[k] = parts(d); $(B[k].row).appendChild(d);
      d.onmousedown = function (ev) { if (ev.button) return; ev.preventDefault(); if (rebinding) listen(k); else doPress(k); };
    });
    track = SPEC.track.map(function (x) {
      var o = parts(tileFor(x.name, x.icon, 'buff')); o.x = x; o.was = false; $(x.on === 'target' ? 'tdebuffs' : 'buffs').appendChild(o.el);
      if (kept(x)) dotBuild(o, x); return o;
    });
    dotsShown();
    SPEC.list.forEach(function (l) { var li = document.createElement('li'); li.innerHTML = l.text; l.el = li; l.keys = l.ids.map(keyOf); $('rules').appendChild(li); });
    if (SPEC.pet) SPEC.facts = SPEC.facts.concat('The pet frame is live from the sim: its swing or cast, its ' + (SPEC.pet.hawk || SPEC.id === 'mm' ? 'focus' : 'mana') + ', abilities, buffs and share of your damage. Its health stays full because nothing here attacks it.');
    if (SPEC.races && race().fact) SPEC.facts = [race().fact].concat(SPEC.facts);
    SPEC.facts.forEach(function (f) { var li = document.createElement('li'); li.innerHTML = f; $('facts').appendChild(li); });
    $('hands').classList.toggle('on', SPEC.style === 'melee');
    if (SPEC.pet) petBuild();
  }

  // ---- keys
  var rebinding = false, listenFor = null, EXTRA = { '#theatre': { name: 'Theatre mode', key: 't', run: function () { theatre(!opt.theatre); } } };
  if (SPEC.walk) [['fwd', 'Forward', 'w'], ['back', 'Back', 's'], ['left', 'Left', 'a'], ['right', 'Right', 'd'], ['sleft', 'Strafe left', 'q'], ['sright', 'Strafe right', 'e'], ['jump', 'Jump', 'space']].forEach(function (x) { EXTRA['#' + x[0]] = { name: x[1], key: x[2], hold: x[0], run: function () {} }; });
  function bound(c) { for (var k in EXTRA) if (keys[k] === c) return EXTRA[k]; return null; }
  function holding(b) { for (var k in EXTRA) if (EXTRA[k].hold && keys[k] === b) return EXTRA[k].hold; return ''; }
  function called(k) { return (EXTRA[k] || B[k]).name; }
  function keyLabel(k) { return (k || '').replace('wheelup', 'W↑').replace('wheeldown', 'W↓').replace('mouse', 'M').replace('shift+', 'S-').replace('ctrl+', 'C-').replace('alt+', 'A-').toUpperCase(); }
  function paintKeys() { order.forEach(function (k) { tile[k].k.textContent = keyLabel(keys[k]); tile[k].el.classList.toggle('listen', listenFor === k); }); var t = keys['#theatre'] ? ' (' + keyLabel(keys['#theatre']) + ')' : ''; $('theatre').textContent = 'Theatre' + t; $('tLeave').textContent = 'Leave theatre' + t; if (SPEC.walk) moveKeys(); }
  function listen(k) { listenFor = k; paintKeys(); say('Press the key, mouse button or wheel direction for ' + called(k) + ' (Esc to leave it).', 'note'); }
  $('rebind').onclick = function () { if (running) return; rebinding = !rebinding; listenFor = null; paintKeys(); $('rebind').textContent = rebinding ? 'Done' : 'Change keys'; say(rebinding ? 'Click a tile, then press what you use for it in game.' : '', 'note'); };
  function combo(ev, b) { return (ev.ctrlKey ? 'ctrl+' : '') + (ev.altKey ? 'alt+' : '') + (ev.shiftKey ? 'shift+' : '') + b; }
  function baseOf(ev) {
    var c = ev.code || '';
    if (/^Digit\d$/.test(c)) return c.slice(5); if (/^Numpad\d$/.test(c)) return 'n' + c.slice(6); if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase(); if (/^F\d+$/.test(c)) return c.toLowerCase();
    return { Space: 'space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Tab: 'tab', CapsLock: 'caps' }[c] || '';
  }
  var escAt = 0;
  function escape() {      // drops a cast, as it does in game, and never ends the fight: the Stop button does that
    if (!running || performance.now() - escAt < 250) return; escAt = performance.now();
    lastKey = now; if (s.cast || s.q) act('cancel'); else say('Nothing to cancel. The Stop button ends the fight.', 'note');
  }
  function fire(c) {
    if (listenFor) { Object.keys(keys).forEach(function (k) { if (keys[k] === c) keys[k] = ''; }); keys[listenFor] = c; say(called(listenFor) + ' is on ' + keyLabel(c) + '.', 'note'); listenFor = null; write(KEYS, keys); paintKeys(); return true; }
    for (var i = 0; i < order.length; i++) if (keys[order[i]] === c) { doPress(order[i]); return true; }
    var x = bound(c); if (x) { x.run(); return true; }
    return false;
  }
  window.addEventListener('keydown', function (ev) {
    if (ev.code === 'Escape') {
      if (listenFor) { listenFor = null; paintKeys(); say('', 'note'); }
      else if (paused) resume();
      else escape();
      return;
    }
    if (paused) { if (ev.code === 'Enter' || ev.code === 'Space') resume(); ev.preventDefault(); return; }
    if (ev.code === 'Enter' && !running && (!rebinding || !listenFor)) { ev.preventDefault(); start(); return; }      // while changing keys, Enter still starts unless a tile is waiting for its key
    var hold = SPEC.walk && !listenFor && holding(baseOf(ev)); if (hold && !(ev.shiftKey || ev.ctrlKey || ev.altKey) || hold && !order.some(function (k) { return keys[k] === combo(ev, baseOf(ev)); })) { ev.preventDefault(); arena.key(hold, true); lastKey = now; return; }
    if (ev.repeat) { if (running) ev.preventDefault(); return; }
    var b = baseOf(ev); if (!b) return;
    if (fire(combo(ev, b)) || running) ev.preventDefault();
  });
  window.addEventListener('keyup', function (ev) { var h = SPEC.walk && holding(baseOf(ev)); if (h) arena.key(h, false); });
  // The browser's own use of the wheel, the wheel button and the side buttons (scrolling, back and forward) is held off in a fight, for two
  // seconds after it, while keys are being changed and in theatre mode. The buttons are also held off wherever the cursor is on the fight.
  var endedAt = -1e9;
  function busy() { return running || rebinding || !!listenFor || opt.theatre || performance.now() - endedAt < 2000; }
  function ours(ev) { return (ev.button === 1 || ev.button >= 3) && (busy() || !!(ev.target.closest && ev.target.closest('#screen'))); }
  window.addEventListener('wheel', function (ev) { if (!busy()) return; if (running || listenFor) fire(combo(ev, ev.deltaY < 0 ? 'wheelup' : 'wheeldown')); if (running || listenFor || !rebinding) ev.preventDefault(); }, { passive: false });
  window.addEventListener('mousedown', function (ev) { if (!ours(ev)) return; ev.preventDefault(); fire(combo(ev, 'mouse' + (ev.button === 1 ? 3 : ev.button + 1))); });
  ['mouseup', 'auxclick'].forEach(function (n) { window.addEventListener(n, function (ev) { if (ours(ev)) ev.preventDefault(); }); });

  // ---- the fight
  var pullAt = 0, from0 = -3;
  var running = false, paused = false, s = null, seed = 0, t0 = 0, now = 0, fightNo = 0, judged = [], want = null, wantAt = -9, slipHint = false, lastKey = 0, wasExec = false, autoKeys = {}, casts = {};
  function start() {
    if (!ready || running) return;
    if (rebinding) $('rebind').onclick();      // Start while changing keys: leave that mode and begin, where it used to do nothing
    audio(); fightNo++; if (document.activeElement) document.activeElement.blur();
    seed = 1 + Math.floor(Math.random() * 2e9); idleFrom = null; judged = []; want = null; wantAt = -9; slipHint = false; lineReset(); wasExec = false; autoKeys = {}; casts = {}; lastKey = 0; heldTo = -9;
    weaves = []; weaveAt = 0; weaveOwn = walkMine = false; tookAt = null; lastDist = null; if (arena) { arena.reset(); $('weaveLine').textContent = ''; $('weaveLine').className = ''; $('stepHint').textContent = ''; }
    s = call('start', { seed: seed }); from0 = ownPull() ? Math.min(-3, pullAt - 3) : -3; s = call('advance', { to: from0 });
    now = from0; t0 = performance.now() - from0 * 1000; running = true; paused = false;
    $('summary').className = 'panel'; $('feed').innerHTML = ''; $('fct').innerHTML = ''; $('stop').classList.add('on'); $('start').disabled = $('tStart').disabled = true; document.body.classList.remove('fought'); $('coach').className = '';
    track.forEach(function (o) { o.was = o.seen = false; o.end = 0; });
    if (arena) { arena.place(s.dist); if (opt.walker === 'own') takeWalk(true); }
    say(arena ? (walkMine ? 'You start ' + Math.round(s.dist) + ' yards away. The walking is yours.' : 'The walking is done for you. Watch when it goes in and out, and press a movement key to take it over.') : ownPull() ? pullText() : SPEC.opener || '', 'note'); requestAnimationFrame(frame);
  }
  function pullText() {      // what to press in the countdown, in the list's order
    var n = {}, l = []; SPEC.pull.forEach(function (id) { var x = SPEC.names[id]; if (!n[x]) { n[x] = 0; l.push(x); } n[x]++; });
    return 'Before the pull: ' + l.map(function (x) { return x + (n[x] > 1 ? ' twice' : ''); }).join(', ') + '.';
  }
  function act(key) {      // a press, or Esc
    if (!running || paused) return null;
    s = merge(call('press', { key: key })); return s.res;
  }
  function merge(r) { var ev = s ? s.ev : []; r.state.ev = (ev || []).concat(r.state.ev || []); r.state.res = r.res; return r.state; }
  var TRAPS = { 14305: 1, 13813: 1, 13795: 1, 14317: 1, 14316: 1 };      // a hunter's traps lie where they are placed
  var WHY = { cooldown: "isn't ready yet", busy: '', cost: '', charges: 'has no charges', moving: "can't be cast on the move", range: 'is out of range', cannot: "can't be used yet", early: '' };
  function doPress(k) {
    if (!running) { tile[k].el.classList.add('flash'); setTimeout(function () { tile[k].el.classList.remove('flash'); }, 90); return; }
    if (paused) return;
    lastKey = now;
    if (arena && arena.away() && info[k].range > 0) { tile[k].el.classList.add('flash'); setTimeout(function () { tile[k].el.classList.remove('flash'); }, 90); refuse('You are facing the wrong way!'); return; }
    tile[k].el.classList.add('flash'); setTimeout(function () { tile[k].el.classList.remove('flash'); }, 90);
    now = Math.max(now, (performance.now() - t0) / 1000);
    s = step(now);
    if (racial() && pickd.racial === B[k].id) { var own = s.b.filter(function (x) { return x.key === k; })[0]; if (own && !own.why && own.r <= s.t + 0.4) act(byId[racial()]); }
    var res = act(k), id = B[k].id, stance = opt.macro && SPEC.macro && SPEC.macro[id];
    if (res === 'cannot' && stance && !has(s.self, stance)) { autoKeys[s.presses] = 1; if (act(keyOf(stance)) !== 'cast') delete autoKeys[s.presses]; else { after(); return; } }
    if (res === 'cast' || res === 'queued' || res === 'cancelled') {
      if (res === 'cast') { after(); if (arena && TRAPS[id] && s.dist > opt.trap + 1e-6) setTimeout(function () { say('That trap lies ' + s.dist.toFixed(1) + ' yards from the target and will not spring. It needs ' + opt.trap + '.', 'bad'); }, 0); }
      return;
    }
    var name = B[k].name, text = res === 'cost' ? (s.men ? 'Not enough energy' : s.mrage ? 'Not enough rage' : 'Not enough mana') : res === 'early' ? (ownPull() ? 'That would start the fight early' : 'Wait for the pull') : res === 'busy' ? 'Another action is in progress' : name + ' ' + (WHY[res] || "can't be used yet");
    if (res === 'range' && arena) text = arena.zone() === 'range' ? 'You are too far away' : 'Target is too close';
    refuse(text);
    if (res === 'cost') { $('res').classList.add('refused'); setTimeout(function () { $('res').classList.remove('refused'); }, 160); }
  }
  function refuse(text) {
    $('uierr').textContent = text; $('uierr').classList.add('on'); setTimeout(function () { $('uierr').classList.remove('on'); }, 60);
    var t = performance.now(); if (t - lastRefuse > 1200) SOUND.refused(); lastRefuse = t;      // a hammered key sounds once, then stays quiet until it has been left alone for a moment
  }
  var lastRefuse = -9999;
  function has(list, id) { return (list || []).some(function (a) { return a.id === id; }); }
  function step(to) { var ev = s.ev || [], n = call('advance', { to: to }); n.ev = ev.concat(n.ev || []); return n; }

  // every press since the last look, queued ones and automatic ones included
  function after() {
    if (s.presses <= judged.length) return;
    var h = call('history');
    for (var k = judged.length; k < h.length; k++) judge(h, k);
    want = null; wantAt = -9;
  }
  function judge(h, k) {
    var p = h[k], e = { k: k, key: shown(p.Key) || p.Key, raw: p.Key, at: p.At / 1e9, state: 'ok', cost: 0 }; judged.push(e);
    if (p.Key === 'cancel') { e.state = 'cancel'; feed(e); return; }
    casts[e.key] = (casts[e.key] || 0) + 1;
    if (autoKeys[k]) { e.state = 'auto'; return; }
    var from = p.Off ? p.At : Math.min(p.At, p.Ready), walks = SPEC.walk ? call('walks') : null, list = presses(call('next', { seed: seed, history: h.slice(0, k), walks: walks, to: from / 1e9, count: 4 + (walks ? 3 : 0), luck: k + 1 })), i, hit = false;
    e.want = list.length ? list[0].key : null; e.wantAt = list.length ? list[0].at : null; e.from = from / 1e9;
    for (i = 0; i < list.length; i++) {
      if (list[i].key === p.Key) { hit = p.Off || e.at - list[i].at <= GRADE.LATE; break; }
      if (list[i].at < e.at - 0.5 || !list[i].off) break;    // something else came first
    }
    for (i = 0; i < list.length; i++) if (!list[i].off) { e.want = list[i].key; e.wantAt = list[i].at; break; }
    if (p.Off && list.length) { e.want = list[0].key; e.wantAt = list[0].at; }
    if (hit) { e.want = p.Key; feed(e); return; }
    e.state = 'asking'; feed(e); e.walks = walks; measure(e, h.slice(0, k + 1), 0, fightNo);
  }
  function presses(l) { return (l || []).filter(function (x) { return x.key !== 'in' && x.key !== 'out'; }); }
  function measure(e, h, round, fight) {
    ask('grade', { seed: seed, history: h, walks: e.walks, k: e.k, runs: GRADE.RUNS[round], horizon: horizon(e) }, function (g) {
      if (fight !== fightNo) return;
      var fine = GRADE.FINE * par.dps, bad = GRADE.MISTAKE * par.dps, room = GRADE.LUCK * g.err;
      if (round + 1 < GRADE.RUNS.length && (Math.abs(g.cost - fine) < room || Math.abs(g.cost - bad) < room)) { measure(e, h, round + 1, fight); return; }
      e.net = g.cost;
      if (SPEC.fairLate && g.want === e.raw && g.share >= 0.5) {      // the list's own button, late: it cannot cost more than the damage of the time it was late by
        var cap = Math.max(0, e.at - g.wantAt) * par.dps; if (g.cost > cap) g.cost = cap; e.net = Math.min(e.net, cap);
      }
      var least = g.cost - g.err;      // a close one goes the player's way
      if (g.want === e.raw && g.share >= 0.5 && Math.abs(e.at - g.wantAt) < 0.25) g.cost = least = e.net = 0;      // the list's own press at the list's own moment: what differs is the walking done for the player
      e.cost = Math.max(0, g.cost); e.err = g.err; if (g.want) { e.want = g.want; e.wantAt = g.wantAt; }
      e.state = least < fine ? 'ok' : g.cost >= bad && least >= bad * 0.9 ? 'bad' : 'close'; e.graded = true;
      feed(e); verdictOf(e);
      if (summed) summary(); else if (!running) okLine();      // a fight stopped too early for a summary still finishes its measuring
    });
  }
  function horizon(e) { var i = info[e.raw]; return i && i.cd >= GRADE.LONG && !i.dot ? Math.max(GRADE.HORIZON, s.dur - e.at) : GRADE.HORIZON; }
  function late(e) { return e.want === e.raw || shown(e.want) === e.key; }
  function sentence(e) {
    var n = nameOf(e.key), w = shown(e.want) ? nameOf(shown(e.want)) : nameOf(e.want), gap = e.at - e.wantAt;
    if (late(e)) return gap > 0.05 ? n + ' was the right press, ' + gap.toFixed(1) + ' s late' : n + ' went before the list would have used it';
    if (!e.want) return n + ', where the list waits';
    if (e.wantAt - e.at > 0.6) return n + ' too soon: the list waits ' + (e.wantAt - e.at).toFixed(1) + ' s for ' + w;
    return n + ' where the list presses ' + w;
  }
  function price(c) { return num(c) + ' damage (' + (c / par.dps).toFixed(1) + ' s of the list\'s)'; }
  function verdictOf(e) {
    if (e.state === 'bad') {
      say('✗ ' + sentence(e) + ': about ' + price(e.cost) + ' lost.', 'bad'); slipHint = true; heldTo = now + HOLD; if (small()) mini('slip'); else SOUND.slip();
      if (opt.coach && running) pause(e);
    } else if (e.state === 'close') { if (now >= heldTo) say('Slightly behind: ' + sentence(e) + ', about ' + price(e.cost) + '.', 'note'); }
    else if (running) good('✓ ' + nameOf(e.key) + (late(e) ? '' : ': a different press, and as good as the list\'s'));
  }
  function feed(e) {
    var li = e.li; if (!li) { li = e.li = document.createElement('li'); $('feed').insertBefore(li, $('feed').firstChild); while ($('feed').children.length > 40) $('feed').removeChild($('feed').lastChild); }
    var mark = { ok: '✓', bad: '✗', close: '~', asking: '…', cancel: '·' }[e.state]; li.className = e.state;
    li.innerHTML = '<time>' + clock(e.at) + '</time><b>' + mark + '</b><span></span>';
    li.lastChild.textContent = e.state === 'cancel' ? arena ? 'Cast dropped' : 'Cast dropped with Esc' : e.state === 'asking' ? nameOf(e.key) + ', being measured' : e.state === 'ok' ? nameOf(e.key) + (e.graded && !late(e) ? ' (the list pressed ' + nameOf(shown(e.want) || e.want) + '; no real difference)' : '') : sentence(e) + ': ' + num(e.cost) + ' damage';
    if (e.state === 'ok' && !e.graded && running) good('✓ ' + nameOf(e.key));
  }
  function tipFor(key) { var k = shown(key), id = k && B[k] ? B[k].id : null, t = ''; if (id == null) return ''; SPEC.list.some(function (l) { if (l.ids.indexOf(id) >= 0) { t = l.text; return true; } }); return t; }
  function pause(e) {
    paused = true; pausedAt = performance.now();
    $('coachTitle').textContent = sentence(e); $('coachWhat').textContent = 'It cost about ' + price(e.cost) + ', played on from there.';
    $('coachTip').innerHTML = tipFor(e.want) ? 'From the list: ' + tipFor(e.want) : ''; $('coach').className = 'on';
  }
  var pausedAt = 0;
  function resume() { if (!paused) return; paused = false; t0 += performance.now() - pausedAt; $('coach').className = ''; requestAnimationFrame(frame); }
  $('coachGo').onclick = resume; $('start').onclick = start; $('stop').onclick = function () { finish(true); };

  function frame() {
    if (!running || paused) return;
    var real = (performance.now() - t0) / 1000;
    if (real - now > 1.5) { t0 += (real - now - 0.05) * 1000; real = now + 0.05; }      // the tab was hidden: carry on from where it was
    var dt = real - now; now = real; s = step(now); after(); if (arena) { arena.tick(now, dt, s.spd || 7); if (arena.moving()) lastKey = now; weaving(); arena.draw(); }
    idleWatch();
    if (now - wantAt > 0.12 && now > (ownPull() ? from0 : -0.4)) { wantAt = now; want = lined() ? lineAsk() : call('next', { seed: seed, to: askAt(), count: 4, luck: 1 + judged.length }); if (arena) { stepWant = want && want.length && (want[0].key === 'in' || want[0].key === 'out') ? want[0] : null; want = presses(want); } autos(); }
    events(); paint();
    if (!s.over && now - Math.max(0, lastKey) > 25) { finish(true, 'No key for 25 seconds, so the fight was stopped.'); return; }
    if (s.over) finish(false); else requestAnimationFrame(frame);
  }
  function askAt() { return ownPull() ? now : Math.max(0, now); }
  // buttons the person has handed over: pressed the moment the list wants them
  function autos() {
    if (!want || !want.length || now < 0 && !ownPull()) return;
    var w = want[0], k = shown(w.key); if (!k || !auto[k] || w.at > now + 0.13) return;
    autoKeys[s.presses] = 1; var r = act(w.key); if (r === 'cast') after(); else if (r !== 'queued') delete autoKeys[s.presses];
  }

  // ---- what happens on screen
  // The livelier look (a test, on pages whose spec asks for it, and on a switch): a straw dummy, a burst in the colour of the
  // spell's school where it lands, and a proc drawn the way the game shows one, as arcs beside the character and a lit button.
  // All drawn here; nothing is taken from the game. It only adds and removes a few small elements, never anything the keys wait on.
  var SCHOOL = { 1: '#f2f4fa', 2: '#ffe680', 4: '#ff8a3c', 8: '#7be06b', 16: '#8fd8ff', 32: '#b48cff', 64: '#e58cff' }, STILL = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STRAW = '<path d="M60 204 L85 190 L110 204" fill="none" stroke="#5a4028" stroke-width="9" stroke-linecap="round"/><rect x="79" y="150" width="12" height="52" fill="#6b4c30"/>'
    + '<g stroke="#d9b45a" stroke-width="3" stroke-linecap="round"><path d="M70 158 L62 176 M78 160 L74 180 M92 160 L96 180 M100 158 L109 175 M85 160 L85 182"/><path d="M22 70 L6 62 M22 76 L4 76 M22 82 L7 91 M148 70 L164 62 M148 76 L166 76 M148 82 L163 91"/></g>'
    + '<rect x="20" y="68" width="130" height="17" rx="8" fill="#c9a352" stroke="#4a3520" stroke-width="3"/>'
    + '<path d="M50 62 Q85 50 120 62 L128 146 Q85 166 42 146 Z" fill="#cfa955" stroke="#4a3520" stroke-width="3"/>'
    + '<g stroke="#a98339" stroke-width="2" fill="none" opacity=".8"><path d="M60 70 L56 144 M72 66 L70 152 M85 64 L85 156 M98 66 L100 152 M110 70 L114 144"/></g>'
    + '<path d="M44 132 Q85 150 126 132" fill="none" stroke="#7a5a2c" stroke-width="6" stroke-linecap="round"/><path d="M52 66 Q85 78 118 66" fill="none" stroke="#7a5a2c" stroke-width="5" stroke-linecap="round"/>'
    + '<rect x="74" y="96" width="24" height="24" rx="3" fill="#8b3f5c" stroke="#4a3520" stroke-width="2" transform="rotate(-6 86 108)"/><g stroke="#f0d9a8" stroke-width="2" stroke-linecap="round"><path d="M72 100 L78 98 M72 114 L78 116 M94 96 L100 98 M94 120 L100 118"/></g>'
    + '<circle cx="85" cy="32" r="26" fill="#d4b062" stroke="#4a3520" stroke-width="3"/><g stroke="#a98339" stroke-width="2" opacity=".7" fill="none"><path d="M68 16 Q85 26 102 16 M62 34 Q85 42 108 34"/></g>'
    + '<g stroke="#2b1f14" stroke-width="3.5" stroke-linecap="round"><path d="M70 24 L79 33 M79 24 L70 33 M91 24 L100 33 M100 24 L91 33"/><path d="M73 44 L97 44"/><path d="M77 41 L77 47 M85 41 L85 47 M93 41 L93 47" stroke-width="2"/></g>';
  var plainDummy = null, fxOn = false, lastImp = 0, ranged = false;      // ranged: a caster or a hunter stands back from the target, and what it casts flies there
  function fxSet() {
    fxOn = !!SPEC.fx && !!opt.fx; document.body.classList.toggle('fx', fxOn); ranged = fxOn && SPEC.style !== 'melee' && !SPEC.walk; document.body.classList.toggle('ranged', ranged);
    var d = $('dummy'); if (plainDummy === null) plainDummy = d.innerHTML; d.innerHTML = fxOn ? STRAW : plainDummy; if (arena && arena.redraw) arena.redraw();      // the walking pages draw the same dummy on their own ground
    if (!fxOn) track.forEach(function (o) { procShow(o, false); });
  }
  function impact(e, white) {
    if (!fxOn || STILL || document.hidden) return; var t = performance.now(); if (t - lastImp < 45 && !e.c) return; lastImp = t;
    var b = document.createElement('b'), col = SCHOOL[(SPEC.schools || {})[e.id]] || (white ? SCHOOL[1] : 'var(--glow)');
    b.className = 'imp' + (e.c ? ' crit' : ''); b.style.setProperty('--sc', col); b.style.left = 'calc(50% + ' + Math.round(-26 + Math.random() * 52) + 'px)'; b.style.bottom = Math.round(96 + Math.random() * 60) + 'px';
    if (ranged) { var sh = document.createElement('i'); sh.className = 'shot'; sh.style.setProperty('--sc', col); $('fx').appendChild(sh); setTimeout(function () { sh.remove(); }, 170); }
    var bits = e.c ? 5 : 2, h = '';
    for (var i = 0; i < bits; i++) { var a = Math.random() * 6.283, r = 34 + Math.random() * 44; h += '<u style="--dx:' + Math.round(Math.cos(a) * r) + 'px;--dy:' + Math.round(Math.sin(a) * r - 18) + 'px;--rot:' + Math.round(Math.random() * 360) + 'deg"></u>'; }
    b.innerHTML = h; setTimeout(function () { $('fx').appendChild(b); setTimeout(function () { b.remove(); }, 460); }, ranged ? 120 : 0);
  }
  // a proc, as the game shows one: a pair of arcs beside the character (or one over the head), and the button it is for lit up
  function procShow(o, on) {
    on = on && fxOn; if (!!o.arcOn === on) return; o.arcOn = on;
    var x = o.x, where = x.arc || 'sides';
    if (on) {
      var g = document.createElement('div'); g.className = 'procArc ' + where; g.style.setProperty('--pc', x.hue || 'var(--glow)');
      var arc = '<svg viewBox="0 0 40 120"><path d="M34 6 Q2 60 34 114" /><path class="in" d="M34 22 Q14 60 34 98" /></svg>';
      g.innerHTML = where === 'top' ? '<svg class="t" viewBox="0 0 120 40"><path d="M6 34 Q60 2 114 34" /><path class="in" d="M22 34 Q60 14 98 34" /></svg>' : arc + arc; $('world').appendChild(g); o.arc = g;
    } else if (o.arc) { o.arc.remove(); o.arc = null; }
    (x.lights || []).forEach(function (id) { var k = byId[id]; if (k && tile[k]) tile[k].el.classList.toggle('lit', on); });
  }
  function number(text, cls, crit) { if (!opt.nums) return; var e = document.createElement('span'); e.className = cls + (crit ? ' crit' : ''); e.textContent = text; e.style.left = (cls === 't' || cls === 'p' ? 70 + Math.random() * 60 : -45 + Math.random() * 90) + 'px'; e.style.top = Math.random() * 40 + 'px'; $('fct').appendChild(e); setTimeout(function () { e.remove(); }, 1150); }
  function again(el, c) { el.classList.remove(c); void el.getBoundingClientRect(); el.classList.add(c); }
  function cut(off, crit) { if (document.hidden) return; var g = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); g.setAttribute('viewBox', '0 0 180 120'); var y = Math.random() * 24; g.innerHTML = '<path d="' + (off ? 'M165 ' + (18 + y) + ' Q95 40 18 ' + (100 - y) : 'M15 ' + (18 + y) + ' Q85 40 162 ' + (100 - y)) + '" stroke="' + (crit ? '#ffd24a' : '#f2f4fa') + '" stroke-width="' + (crit ? 7 : 4) + '"/>'; $('fx').appendChild(g); setTimeout(function () { g.remove(); }, 260); }
  function bolt() { if (document.hidden) return; var i = document.createElement('i'); if (s.dist > 8 && SPEC.style === 'melee') i.className = 'far'; $('fx').appendChild(i); setTimeout(function () { i.remove(); }, 300); }
  function helped(ev) { if (!ev.item && byId[ev.id] && B[byId[ev.id]]) return; var n = ev.item ? SPEC.items[ev.item] : ev.other === 3 || ev.other === 4 || ev.other === 20 ? null : SPEC.names[ev.id]; if (!n) return; var d = document.createElement('div'); d.textContent = n + ' (used for you)'; $('helped').appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
  // energy that did not come from the steady refill, named on the energy bar
  function gained(e) {
    var d = document.createElement('span'), n = e.item ? SPEC.items[e.item] : SPEC.names[e.id] || (e.id ? '' : 'refund'), g = $('gain'); d.textContent = '+' + Math.round(e.n) + ' ' + (n || 'energy');
    while (g.children.length > 1) g.firstChild.remove(); g.appendChild(d); setTimeout(function () { d.remove(); }, e.item ? 4000 : 2400); again($('res'), 'gained');
  }
  function banner(t) { $('banner').textContent = t; $('banner').classList.add('on'); setTimeout(function () { $('banner').classList.remove('on'); }, 500); }
  function events() {
    var ev = s.ev || [], hitNow = false, voiced = null, i; s.ev = [];
    for (i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.k === 'press') { if (B[shown(e.key)]) { if (!ranged && (SPEC.style !== 'melee' || (info[e.key] && info[e.key].range > 10))) bolt(); if (info[e.key] && info[e.key].cd >= 60) SOUND.big(); else if (SPEC.style === 'caster') SOUND.cast(); } else if (e.t >= 0) helped(e); continue; }
      if (e.k === 'energy') { if (e.t >= 0 && e.n >= 0.5) gained(e); continue; }
      if (e.k !== 'dmg') continue;
      var white = e.other === 3 || e.other === 4, off = white && e.tag === 15;
      if (e.m) { number(e.m === 'miss' ? 'Miss' : e.m === 'dodge' ? 'Dodge' : 'Parry', 'no'); HIT.miss(); continue; }
      if (!e.n) continue;
      number(num(e.n), e.pet ? 'p' : e.dot ? 't' : white ? 'w' : 'y', e.c);
      if (e.pet && petTile[e.id]) { var pt = petTile[e.id].el; again(pt, 'flash'); setTimeout(function (x) { x.classList.remove('flash'); }, 150, pt); }
      if (e.pet || e.dot) continue;
      if (arena) arena.hit(e.other === 4 || (!white && info[e.key] !== undefined) || (!white && s.dist > 5));
      if (white && e.other === 3) { again($(off ? 'swOH' : 'swMH'), 'hit'); again($(off ? 'wOH' : 'wMH'), 'go'); cut(off, e.c); (SPEC.claws ? HIT.claw : off ? HIT.oh : HIT.mh)(); }
      else if (!hitNow) { hitNow = true; if (SPEC.style === 'melee' && !(s.dist > 8)) { again($('wMH'), 'go'); cut(false, e.c); (SPEC.claws ? HIT.clawStrike : HIT.strike)(); } else if (SPEC.style === 'shot') HIT.shot(); else { voiced = VOICE[(SPEC.schools || {})[e.id]]; if (SPEC.sfx && voiced) HIT[voiced](e.c); else HIT.spell(); } }
      if (small()) mini(white || SPEC.style !== 'caster' ? 'weapon' : 'spell', e.c);
      impact(e, white); again($('dummy'), e.c ? 'crit' : 'hit'); if (e.c && !white && !(SPEC.sfx && voiced)) { (SPEC.claws ? HIT.clawCrit : HIT.crit)(); if (opt.shake) again($('stage'), 'shake'); }
    }
  }
  function swing(el, txt, w, keep) {
    if (w) el.dataset.seen = 1;      // a weave takes one weapon away for a moment: its bar stays, empty
    el.style.display = w || (keep && el.dataset.seen) ? '' : 'none'; if (!w) { el.firstElementChild.style.width = '0'; txt.textContent = ''; return; }
    var share = s.t < 0 || w[1] < 0 ? 0 : Math.max(0, Math.min(1, 1 - (w[1] - s.t) / (w[2] || 1))); el.firstElementChild.style.width = 100 * share + '%'; txt.textContent = s.t < 0 || w[1] < 0 ? '' : Math.max(0, w[1] - s.t).toFixed(1);
  }
  // Standing idle: time when the list's next press is due, the player is free to make it, and nothing is pressed. A press that
  // comes late carries that wait in its own price, but the wait after the last press of a fight has no press to carry it, so it
  // is priced here at the list's damage a second. A fight stopped by hand is not charged for it.
  var idleFrom = null;
  function idleWatch() {
    var w = want && want.length ? want[0] : null, free = s && s.t >= 0 && !s.cast && !s.q && s.gcd - s.t <= 0;
    if (running && !paused && !arena && w && free && w.at <= now + 0.05 && !auto[shown(w.key)]) { if (idleFrom === null) idleFrom = now; } else if (running && (w || !free)) idleFrom = null;      // with nothing left on the list (the fight's last moments) the run stays open
  }
  function tail() { return running ? (idleFrom !== null && par ? Math.max(0, now - idleFrom - GRADE.LATE) * par.dps : 0) : summed ? summed.tail || 0 : 0; }
  function lost() {      // a weave the player walked is priced whole, presses and all; any other press by itself
    var c = 0, done = weaves.filter(function (w) { return w.cost !== null; }); done.forEach(function (w) { c += w.cost; });
    judged.forEach(function (e) { if (!done.some(function (w) { return e.at > w.from && e.at <= w.to; })) c += SPEC.fairLate && e.net !== undefined ? e.net : e.cost; }); return Math.max(0, c + tail());      // with fairLate, a measurement that came out below nothing counts as measured, so the noise of many presses cancels out
  }
  function scoreNow() { var t = Math.max(1, s.t); return Math.max(0, 1 - lost() / (par.dps * t)); }
  function okLine() {      // a press still being measured is neither good nor bad yet
    var c = counted(), ok = c.filter(function (e) { return e.state === 'ok'; }).length, left = c.filter(function (e) { return e.state === 'asking'; }).length;
    $('sOk').textContent = ok + ' / ' + (c.length - left); $('sOk').nextElementSibling.textContent = left ? 'good presses, ' + left + ' being measured' : 'good presses';
  }
  function counted() { return judged.filter(function (e) { return e.state !== 'auto' && e.state !== 'cancel'; }); }
  function paint() {
    var t = Math.max(0, s.t), dps = t > 0.5 ? s.dmg / t : 0, c = counted(), ok = c.filter(function (e) { return e.state === 'ok'; }).length;
    $('sTime').textContent = clock(t) + ' / ' + clock(s.dur); $('sDps').textContent = num(dps); $('sPar').textContent = t >= 5 ? (100 * scoreNow()).toFixed(1) + '%' : '–'; okLine();
    var hp = 100 * s.hp, ex = SPEC.exec && hp < SPEC.exec && s.t > 0; $('plateBar').firstElementChild.style.width = hp + '%'; $('plateHp').textContent = Math.ceil(hp) + '%'; $('plate').className = ex ? 'exec' : ''; if (ex && !wasExec) { wasExec = true; banner(SPEC.execText); SOUND.exec(); }
    $('pull').innerHTML = s.t < 0 ? Math.ceil(-s.t) + '<small>the pull</small>' : '';
    $('wOH').style.display = s.oh ? '' : 'none'; $('me').classList.toggle('far', SPEC.style === 'melee' && s.dist > 8);
    swing($('swMH'), $('swMHt'), SPEC.style === 'shot' ? s.rng : s.mh, SPEC.twoBars); swing($('swOH'), $('swOHt'), SPEC.twoBars ? s.rng : SPEC.style === 'shot' ? null : s.oh, SPEC.twoBars);
    if (arena) weaveBars();
    var q = null; s.b.forEach(function (b) { if (b.on) q = b.key; }); $('swMH').classList.toggle('hs', !!q); $('swMHn').textContent = q ? nameOf(q) : SPEC.style === 'shot' ? 'Auto Shot' : SPEC.twoBars ? 'Melee swing' : 'Main hand'; $('swOHn').textContent = SPEC.twoBars ? 'Auto Shot' : 'Off hand';
    var cb = $('cast'), ca = s.cast; cb.style.display = SPEC.castBar ? '' : 'none'; cb.classList.toggle('chan', !!(ca && ca.ch));
    if (ca) { var len = ca.e - ca.s, share = Math.max(0, Math.min(1, (s.t - ca.s) / (len || 1))); cb.firstElementChild.style.width = 100 * (ca.ch ? 1 - share : share) + '%'; $('castName').textContent = nameOf(shown(ca.key) || ca.key) || SPEC.names[ca.id] || ''; $('castLeft').textContent = Math.max(0, ca.e - s.t).toFixed(1); }
    else { cb.firstElementChild.style.width = '0'; $('castName').textContent = ''; $('castLeft').textContent = ''; }
    var r = s.men ? [s.en, s.men] : s.mrage ? [s.rage, s.mrage] : [s.mana, s.mmana]; $('res').firstElementChild.style.width = 100 * r[0] / (r[1] || 1) + '%'; $('resN').textContent = s.mmana && !s.men && !s.mrage ? num(r[0]) + '  (' + Math.round(100 * r[0] / r[1]) + '%)' : Math.floor(r[0]); $('res').classList.toggle('capped', !!(s.men || s.mrage) && r[0] >= r[1] && s.t > 0);
    if (s.men) { $('cps').style.display = ''; for (var i = 0; i < 5; i++) $('cps').children[i].className = i < s.cp ? 'on' : ''; $('cps').className = s.cp >= 5 ? 'full' : ''; }
    var byKey = {}; s.b.forEach(function (b) { byKey[b.key] = b; });
    track.forEach(function (o) {
      var x = o.x, a = null; (x.on === 'target' ? s.target : s.self).forEach(function (y) { if ((y.id === x.id || (x.ids && x.ids.indexOf(y.id) >= 0)) && (!x.like || y.l.indexOf(x.like) >= 0) && y.tag !== -1) { if (!a || y.e > a.e) a = y; } });
      var left = a ? (a.e < 0 ? -1 : a.e - s.t) : 0; if (a && left !== -1 && left <= 0) a = null;
      o.el.classList.toggle('on', !!a); if (a) { o.t.textContent = left < 0 ? '' : left >= 60 ? Math.ceil(left / 60) + 'm' : Math.ceil(left); o.n.textContent = a.n && !x.plain ? a.n : ''; o.el.classList.toggle('two', !!o.n.textContent && !!o.t.textContent); o.el.classList.toggle('warn', x.kind === 'dot' && left > 0 && left < 3); o.el.classList.toggle('proc', x.kind === 'proc'); }
      if (x.kind === 'proc') procShow(o, !!a);
      if (a && !o.was && x.kind === 'proc' && s.t > 0) SOUND.proc(); if (o.bar && opt.dots !== 'off') dotPaint(o, a, left, byKey); o.was = !!a;
    });
    tiles();
    if (lined()) linePaint();
    if (SPEC.pet) petPaint();
    if (opt.theatre && $('scene').offsetHeight !== sceneH) fit();
  }
  function tiles() {
    var gl = s.gcd - s.t, by = {}, first = want && want.length ? want[0] : null, showHint = opt.hint === 'always' || (opt.hint === 'slip' && (slipHint || (s.t < 0 && ownPull()))), hint = {}, w = null;
    s.b.forEach(function (b) { by[b.key] = b; });
    // The next press is lit while the last one is still going. With SPEC.early it shows softly ("up next") through the whole cast
    // or cooldown, and turns full once a press would be taken: inside the 0.4 s the game queues a press for.
    var soft = {}, castLeft = s.cast ? s.cast.e - s.t : 0;
    if (first && showHint) { for (var i = 0; i < want.length; i++) { var ahead = want[i].at - now; if (ahead < Math.max(0.4, gl > 0 ? gl + 0.05 : 0, SPEC.early ? castLeft + 0.05 : 0)) { hint[shown(want[i].key)] = 1; if (SPEC.early && ahead > 0.4) soft[shown(want[i].key)] = 1; } if (!want[i].off) break; } }
    order.forEach(function (k) {
      var b = by[k], o = tile[k], cd = s.t < 0 && b.r <= 0 ? 0 : b.r - s.t, g = info[k].gcd ? gl : 0, sw = 0;
      if (b.cd > 1.6 && cd > 0.05) sw = Math.min(1, cd / b.cd); else if (g > 0.02) sw = Math.min(1, g / 1.5);
      o.sw.style.height = 100 * sw + '%'; o.t.textContent = b.cd > 1.6 && cd > 0.05 ? cdText(cd) : ''; o.n.textContent = b.ch || '';
      o.el.classList.toggle('cool', b.cd > 1.6 && cd > 0.05); o.el.classList.toggle('poor', !!b.why && !(cd > 0.05) && s.t >= 0 && b.why !== 'busy' && !b.on); o.el.classList.toggle('gold', !!b.on); o.el.classList.toggle('queued', s.q === k); o.el.classList.toggle('hint', !!hint[k] && !soft[k] && !auto[k]); o.el.classList.toggle('soon', !!soft[k] && !auto[k]);
    });
    cuePaint();
    if (first) { for (var j = 0; j < want.length; j++) if (!want[j].off) { w = want[j]; break; } w = w || first; }
    var wk = w ? shown(w.key) : null; SPEC.list.forEach(function (l) { l.el.classList.toggle('now', showHint && l.keys.indexOf(wk) >= 0 && !!wk); });
    $('next').textContent = showHint && w ? (w.at - now > Math.max(1, gl + 0.5) ? 'Next: wait ' + (w.at - now).toFixed(1) + ' s, then ' : 'Next: ') + nameOf(wk || w.key) : '';
  }

  // ---- a finisher's window (the cat's Ferocious Bite). It reads only what a player can see in game: combo points, energy,
  // the bleed's time left and the free-cast proc, so the same rule can drive an indicator in a cooldown manager.
  //   go: enough points, the bleed has time left, and energy is at the mark   pool: points and bleed are right, energy is short   dot: the bleed comes first
  function cueNow() {
    var c = SPEC.cue; if (!c || !opt.cue || !s || s.t < 0 || s.over || s.cp < c.cp) return null;
    if (s.cp >= 5 && s.dur - s.t < c.end) return { st: 'go' };      // too little fight left for another bleed
    var d = (s.target || []).filter(function (a) { return a.id === c.dot; })[0], left = d ? d.e - s.t : 0; if (left < c.left) return { st: 'dot' };
    var free = (s.self || []).some(function (a) { return a.id === c.proc && (a.e < 0 || a.e > s.t); }), need = free ? c.procEnergy : s.cp >= 5 ? c.fullEnergy : c.energy;
    return s.en >= need ? { st: 'go', need: need } : { st: 'pool', need: need };
  }
  var cueEl = null, cueTick = null;
  function cuePaint() {
    if (!SPEC.cue) return; var k = byId[SPEC.cue.id], o = k && tile[k]; if (!o) return;
    if (!cueEl) { cueEl = document.createElement('span'); cueEl.className = 'cueN'; o.el.appendChild(cueEl); cueTick = document.createElement('u'); cueTick.id = 'cueTick'; $('res').appendChild(cueTick); }
    var c = cueNow(), st = c ? c.st : '';
    o.el.classList.toggle('cueGo', st === 'go'); o.el.classList.toggle('cueWait', st === 'pool' || st === 'dot');
    cueEl.textContent = st === 'go' ? SPEC.cue.go : st === 'pool' ? c.need : st === 'dot' ? SPEC.cue.dotName : '';
    cueTick.style.display = c && c.need ? '' : 'none'; if (c && c.need) { cueTick.style.left = 100 * c.need / (s.men || 100) + '%'; cueTick.className = st; }
  }
  window.TRAINER_CUE = cueNow;
  // a test page's sound board: a button for each sound, so they can be judged by ear
  function board() {
    var d = document.createElement('div'); d.id = 'board'; d.innerHTML = '<h2>Sound test</h2><p class="small">Each button plays one sound from the set picked under Sounds, above the fight. Pick As before to hear the older ones.</p>';
    function row(title, items) { var r = document.createElement('div'); r.className = 'boardRow' + (title === 'Small set' ? '' : ' full'); r.innerHTML = '<span>' + title + '</span>'; items.forEach(function (it) { var b = document.createElement('button'); b.className = 'btn'; b.textContent = it[0]; b.onclick = it[1]; r.appendChild(b); }); d.appendChild(r); }
    ['fire', 'frost', 'arcane', 'nature', 'shadow', 'holy'].forEach(function (k) { row(k.charAt(0).toUpperCase() + k.slice(1), [['Hit', function () { HIT[k](false); }], ['Crit', function () { HIT[k](true); }]]); });
    row('Melee', [['Main hand', HIT.mh], ['Off hand', HIT.oh], ['Strike', HIT.strike], ['Crit', HIT.crit], ['Miss', HIT.miss]]);
    row('Bow', [['Shot', HIT.shot]]); row('Claws', [['Swipe', HIT.claw], ['Strike', HIT.clawStrike], ['Crit', HIT.clawCrit]]);
    row('Old spell hit', [['Hit', HIT.spell]]);
    row('Small set', [['Spell', function () { mini('spell'); }], ['Weapon', function () { mini('weapon'); }], ['Spell crit', function () { mini('spell', true); }], ['Weapon crit', function () { mini('weapon', true); }], ['Mistake', function () { mini('slip'); }]]);
    row('Other', [['Cast', SOUND.cast], ['Proc', SOUND.proc], ['Big cooldown', SOUND.big], ['Refused', SOUND.refused], ['Slip', SOUND.slip], ['Execute', SOUND.exec]]);
    var at = document.querySelector('.wrap') || document.body; at.appendChild(d); boardShown();
  }
  // the older sounds only play under "As before", so their buttons only show there
  function boardShown() { document.querySelectorAll('#board .full').forEach(function (r) { r.style.display = opt.snd === 'full' ? '' : 'none'; }); }
  if (SPEC.board) window.addEventListener('load', board);

  // ---- the timeline. The list plays on from this moment several times, each with its own luck (never this fight's luck, so
  // it cannot show a proc before it happens). One run is drawn, and a press that few of the other runs agree with is faint.
  var LINE = { ahead: 6.5, behind: 1.2, now: 44, runs: 5, near: 0.4 };
  var runs = [], runsAt = -1, runTurn = 0, runMain = 0, tls = [], gaps = [];
  function lined() { return !!SPEC.line && opt.line; }
  function lineShown() { $('line').classList.toggle('on', lined()); lineReset(); }
  function lineReset() { runs = []; runsAt = -1; runTurn = runMain = 0; tls.concat(gaps).forEach(function (x) { x.el.remove(); }); tls = []; gaps = []; }
  function lineAsk() {      // the run that is drawn every time, and one of the others in turn
    function ask(n) { return call('next', { seed: seed, to: askAt(), count: 9, luck: 1 + s.presses * LINE.runs + n }) || []; }
    if (runsAt !== s.presses) { runs = []; runsAt = s.presses; runTurn = runMain = 0; }
    runs[runMain] = ask(runMain);
    if (runTurn < LINE.runs - 1 || runTurn % 2) { var n = runTurn % (LINE.runs - 1); runs[n + 1] = ask(n + 1); } runTurn++;
    return runs[runMain];
  }
  function agreed(p) {
    var yes = 0, all = 0; runs.forEach(function (l, n) { if (n === runMain) return; all++; if (l.some(function (x) { return x.key === p.key && Math.abs(x.at - p.at) < LINE.near; })) yes++; });
    return all ? yes / all : 1;
  }
  function takes(key) { var i = info[key]; return i && i.gcd ? Math.max(i.gcd, i.cast || 0) : 0; }
  function linePaint() {
    var W = $('line').clientWidth || 286, px = (W - LINE.now) / LINE.ahead, list = [], used = [], free = Math.max(s.gcd, s.cast ? s.cast.e : 0, now), g = 0;
    judged.forEach(function (e) { if (now - e.at < LINE.behind + 0.5 && B[e.key]) list.push({ id: 'd' + e.k, key: e.key, at: e.at, done: e.state, off: !(info[e.raw] && info[e.raw].gcd), sure: 1 }); });
    if (runsAt === s.presses) (runs[runMain] || []).forEach(function (p) {
      var key = shown(p.key), at = Math.max(p.at, now), sure = agreed(p); if (at - now > LINE.ahead + 0.5) return;
      if (!p.off) { if (free < 1e8 && at - free > 0.45 && sure > 0.3) gap(g++, free, at); free = info[p.key] && info[p.key].channel ? 1e9 : at + takes(p.key); }
      if (key) list.push({ key: key, at: at, off: p.off, sure: sure, due: at - now < 0.12 });
    });
    for (; g < gaps.length; g++) gaps[g].el.style.display = 'none';
    list.filter(function (p) { return p.off; }).sort(function (a, b) { return a.at - b.at; }).forEach(function (p, i, l) { p.low = i > 0 && !l[i - 1].low && (p.at - l[i - 1].at) * px < 23; });
    list.forEach(function (p) {      // the same press keeps its tile, and glides when the plan moves it
      var o = null, best = p.id ? 9 : 0.8; tls.forEach(function (x) { if (used.indexOf(x) >= 0 || x.key !== p.key || (x.id && x.id !== p.id)) return; var d = x.id && x.id === p.id ? -1 : Math.abs(x.at - p.at); if (d < best) { best = d; o = x; } });
      if (!o) { o = parts(tileFor(B[p.key].name, B[p.key].icon, 'tl')); o.key = p.key; o.lag = 0; o.sure = p.done ? 1 : 0; o.at = p.at; $('line').appendChild(o.el); tls.push(o); }
      used.push(o); o.id = p.id; o.lag = Math.max(-1, Math.min(1, o.lag + o.at - p.at)) * 0.8; if (Math.abs(o.lag) < 0.01) o.lag = 0; if (!p.done && p.due) o.lag = 0; o.at = p.at; o.sure += (p.sure - o.sure) * 0.15;
      o.k.textContent = p.done ? '' : keyLabel(keys[p.key]);
      o.el.className = 'ic tl' + (o.el.classList.contains('art') ? ' art' : '') + (p.off ? ' off' : '') + (p.low ? ' low' : '') + (p.due ? ' due' : '') + (p.done ? ' done ' + p.done : '');
      var far = Math.max(0, p.at - now) / LINE.ahead; o.el.style.opacity = p.done ? Math.max(0, 0.75 - 0.4 * (now - p.at)) : (0.18 + 0.82 * o.sure) * (1 - 0.45 * far);
      o.el.style.transform = 'translateX(' + (LINE.now + (p.at + o.lag - now) * px).toFixed(1) + 'px)';
    });
    tls = tls.filter(function (x) { if (used.indexOf(x) >= 0) return true; x.el.remove(); return false; });
    function gap(n, from, to) {
      var o = gaps[n]; if (!o) { o = gaps[n] = { el: document.createElement('div') }; o.el.className = 'gap'; $('line').appendChild(o.el); }
      var w = (to - from) * px - 4; o.el.style.display = ''; o.el.style.width = w.toFixed(1) + 'px'; o.el.style.transform = 'translateX(' + (LINE.now + (from - now) * px + 2).toFixed(1) + 'px)'; o.el.textContent = w > 28 ? 'wait' : '';
    }
  }

  // ---- the pet: everything here is read from the sim, down to its health, which nothing in this fight touches
  var petTile = {}, petAura = [], hawks = [];
  function petTiny(name, icon, aura) { var o = parts(tileFor(name, icon, aura ? 'aura' : '')); $('petBar').appendChild(o.el); return o; }
  function petBuild() {
    $('unit').classList.add('on');
    SPEC.pet.spells.forEach(function (x) { petTile[x.id] = petTiny(x.name, x.icon); });
    petAura = SPEC.pet.auras.map(function (x) { var o = petTiny(x.name, x.icon, true); o.id = x.id; return o; });
    if (SPEC.pet.hawk) hawks = [0, 1].map(function () { return petTiny('Hawk', SPEC.pet.hawk, true); });
    var first = petAura[0] || hawks[0]; if (first) first.el.classList.add('first');
  }
  function petPlace() {
    if (!SPEC.pet) return;
    var u = $('unit'), m = $('main'), mid = $('mid'), under = !opt.theatre && $('screen').clientWidth < 868; u.classList.toggle('under', under);
    u.style.bottom = under ? '' : mid.offsetHeight - m.offsetTop - m.offsetHeight + 1 + 'px';
  }
  function timed(o, until, stacks) { o.el.classList.toggle('on', until !== null); if (until !== null) { o.t.textContent = until < 0 ? '' : Math.ceil(until - s.t); o.n.textContent = stacks || ''; } }
  function petPaint() {
    var out = (s.pets || []).filter(function (p) { return !p.g; })[0], birds = (s.pets || []).filter(function (p) { return p.g; }), share = s.dmg > 0 ? Math.round(100 * s.petdmg / s.dmg) : 0;
    $('petLine').innerHTML = '<b>' + esc(out ? out.name : 'No pet out') + '</b>' + (s.t > 3 ? (SPEC.pet.hawk ? ' and hawks: ' : ': ') + share + '% of your damage' : '');
    hawks.forEach(function (o, i) { timed(o, birds[i] ? birds[i].e : null); });
    petAura.forEach(function (o) { var a = out && out.auras.filter(function (y) { return y.id === o.id; })[0]; timed(o, a ? a.e : null, a && a.n); });
    var d = $('petDo'), txt = d.lastElementChild.children, from = 0, to = 0; d.classList.toggle('cast', !!(out && out.cast)); txt[0].textContent = txt[1].textContent = '';
    if (out && s.t >= 0) {
      if (out.cast) { from = out.cast.s; to = out.cast.e; txt[0].textContent = SPEC.names[out.cast.id] || ''; }
      else if (out.mh && out.mh[1] >= 0) { to = out.mh[1]; from = to - out.mh[2]; txt[0].textContent = 'Pet swing'; }
      if (to > s.t) txt[1].textContent = (to - s.t).toFixed(1);
    }
    d.firstElementChild.style.width = to > from ? 100 * Math.max(0, Math.min(1, (s.t - from) / (to - from))) + '%' : '0';
    $('petHp').firstElementChild.style.width = out ? 100 * out.hp + '%' : '0'; $('petHp').lastElementChild.textContent = out ? Math.ceil(100 * out.hp) + '%' : '';
    $('petPow').classList.toggle('mana', !!out && out.kind === 'mana'); $('petPow').firstElementChild.style.width = out && out.mpow ? 100 * out.pow / out.mpow + '%' : '0';
    if (out) (out.b || []).forEach(function (b) { var o = petTile[+b.key.replace(/\D*(\d+).*/, '$1')], cd = b.r - s.t; if (!o) return; var cool = b.cd > 1.6 && cd > 0.05; o.t.textContent = cool ? cdText(cd) : ''; o.el.classList.toggle('cool', cool); });
  }

  // ---- weaving: the page where the player does the walking. One weave runs from an Auto Shot to the next, and is priced
  // whole: the presses inside it, the walking and the waiting.
  var arena = null, weaves = [], weaveAt = 0, weaveSwing = 0, stepWant = null, par2 = null, walkMine = false, weaveOwn = false, tookAt = null, lastDist = null, ledWay = '';
  // Until the player takes it, the walking is the list's own, played by the sim as on any other page: the ground only shows
  // it. A movement key during the fight hands it over from where the hunter stands, and from then on the sim is told.
  function takeWalk(atStart) {
    if (!running || paused || walkMine) return;
    s = mergeState(call('take')); walkMine = weaveOwn = true; tookAt = s.t; arena.place(s.dist); $('stepHint').textContent = '';
    if (!atStart) say('The walking is yours from here.', 'note');
  }
  // how far down the fight the hunter's feet may come: above the words and bars that lie over the ground
  function floorY() { var top = $('screen').getBoundingClientRect().top, y = 1e9; ['yard', 'mid', 'verdict'].forEach(function (id) { var el = $(id); if (el && $('screen').contains(el)) y = Math.min(y, el.getBoundingClientRect().top - top); }); return y; }
  function moveKeys() { $('moveKeys').innerHTML = ''; Object.keys(EXTRA).forEach(function (k) { if (!EXTRA[k].hold) return; var b = document.createElement('button'); b.textContent = EXTRA[k].name + ' ' + (keyLabel(keys[k]) || 'none'); b.className = listenFor === k ? 'on' : ''; b.onclick = function () { if (!running) listen(k); this.blur(); }; $('moveKeys').appendChild(b); }); }
  function walkSetup() {
    document.body.classList.add('walk');
    var yard = document.createElement('div'); yard.id = 'yard'; ['pull', 'stepHint', 'zone'].forEach(function (id) { yard.appendChild($(id)); }); $('mid').insertBefore(yard, $('mid').firstChild);      // off the two figures
    arena = window.Arena({ opt: function () { return opt; }, walk: function (d, m, a) { if (running && !paused && walkMine) s = mergeState(call('walk', { dist: d, moving: m, away: a })); },
      led: function () { return running && !walkMine ? { dist: s.dist, moving: !!s.mov } : null; }, take: function () { takeWalk(false); }, floor: floorY });
    document.addEventListener('pointerlockchange', function () { if (!document.pointerLockElement && arena.turning()) escape(); });
    var idleAt = performance.now(); (function idle() { var at = performance.now(), dt = (at - idleAt) / 1000; idleAt = at; if (!running && !paused) { arena.tick(0, dt, runSpeed()); arena.draw(); zoneLine(arena.dist()); } requestAnimationFrame(idle); })();
    ['melee', 'ranged'].forEach(function (k, i) { var el = $(k + 'Speed'); el.value = (opt.speeds && opt.speeds[k]) || preset(i); el.onchange = function () { if (running) return; var v = Math.max(1, Math.min(5, parseFloat(el.value.replace(',', '.')) || preset(i))); el.value = v; opt.speeds = Object.assign({}, opt.speeds); opt.speeds[k] = v; write(OPT, opt); reload(); }; });
    $('speedReset').onclick = function () { if (running) return; opt.speeds = null; write(OPT, opt); $('meleeSpeed').value = preset(0); $('rangedSpeed').value = preset(1); reload(); };
  }
  function mergeState(n) { n.ev = (s.ev || []).concat(n.ev || []); return n; }
  var ZONE = { melee: 'melee range', dead: 'dead zone: too close to shoot, too far to swing', range: 'shooting range' };
  function zoneLine(d) { var z = arena.zone(), el = $('zone'); el.className = z; el.textContent = d.toFixed(1) + ' yd, ' + ZONE[z] + (arena.away() ? ', facing away' : ''); }
  function weaveBars() {
    zoneLine(arena.dist());
    function bar(el, txt, w, ready) { if (!w) return; var left = w[0] - s.t, on = s.t >= 0; el.style.display = ''; el.firstElementChild.style.width = on ? 100 * Math.max(0, Math.min(1, 1 - left / (w[1] || 1))) + '%' : '0'; txt.textContent = !on ? '' : left > 0.05 ? left.toFixed(1) : ready; el.classList.toggle('due', on && left <= 0.05); }
    bar($('swMH'), $('swMHt'), s.mhn, 'ready'); bar($('swOH'), $('swOHt'), s.rngn, s.wind ? 'shooting' : arena.moving() ? 'ready: stand still' : arena.zone() === 'range' ? 'ready' : 'ready: get out');
    if (!walkMine) {      // say what the walking is doing, as it does it
      if (lastDist !== null && s.mov && Math.abs(s.dist - lastDist) > 0.001) ledWay = s.dist < lastDist ? 'in' : 'out'; if (!s.mov) ledWay = ''; lastDist = s.dist;
      $('stepHint').textContent = s.t < 0 ? '' : ledWay === 'in' ? 'In for the swing' : ledWay === 'out' ? 'Out for the shot' : arena.zone() === 'melee' ? 'Swinging' : 'Shooting'; return;
    }
    var show = opt.hint === 'always' || (opt.hint === 'slip' && slipHint); $('stepHint').textContent = show && stepWant && stepWant.at - now < 0.4 ? (stepWant.key === 'in' ? 'Walk in and swing' : 'Walk out and shoot') : '';
  }
  function weaving() {
    if (s.swing > weaveAt) weaveSwing = s.swing;
    if (s.t < 0) return;
    var cut = s.shot > weaveAt + 0.05 ? s.shot : s.t - weaveAt > 9 ? s.t : 0; if (!cut) return;
    var own = weaveOwn; weaveOwn = walkMine; if (!own) { weaveAt = cut + 0.001; return; }      // walked for the player: nothing of theirs to price
    var w = { from: weaveAt, to: cut + 0.001, swing: weaveSwing > weaveAt && weaveSwing <= cut ? weaveSwing : null, shot: cut === s.shot, cost: null }, fight = fightNo; weaveAt = cut + 0.001; weaves.push(w);
    ask('stretch', { seed: seed, history: call('history'), walks: call('walks'), from: w.from, to: w.to, runs: 120, horizon: 32 }, function (g) { if (fight !== fightNo) return; w.cost = g.cost; w.err = g.err; weaveSay(w); if (summed) summary(); });
  }
  function inside(w) { var c = 0; judged.forEach(function (e) { if (e.at > w.from && e.at <= w.to) c += e.cost; }); return c; }
  function weaveText(w) { var d = judged.some(function (e) { return e.state === 'cancel' && e.at > w.from && e.at <= w.to; }); return weaveTimes(w) + (d ? ', and a cast was dropped' : ''); }
  function weaveTimes(w) {
    if (w.swing === null) return w.shot ? 'No swing between these two shots' : 'Nine seconds without an Auto Shot';
    return (w.from > 0.01 ? 'Swing ' + (w.swing - w.from).toFixed(1) + ' s after the shot (the list: ' + par2.in.toFixed(1) + ')' : 'First swing at ' + w.swing.toFixed(1) + ' s') + (w.shot ? ', next shot ' + (w.to - w.swing).toFixed(1) + ' s after the swing (' + par2.out.toFixed(1) + ')' : ', and no shot after it');
  }
  function weaveSay(w) {
    var c = w.cost - inside(w), st = c - w.err < GRADE.FINE * par.dps ? 'ok' : c >= GRADE.MISTAKE * par.dps ? 'bad' : 'note'; w.step = Math.max(0, c); w.state = st;
    $('weaveLine').className = st; $('weaveLine').textContent = (st === 'ok' ? '✓ ' : st === 'bad' ? '✗ ' : '~ ') + weaveText(w) + (st === 'ok' ? '' : ': ' + num(c) + ' damage lost to the walking or the waiting'); if (st === 'bad') slipHint = true;
  }
  function weaveTable() {
    var d = weaves.filter(function (w) { return w.cost !== null; }); if (!d.length) return '';
    var full = d.filter(function (w) { return w.swing !== null && w.shot && w.from > 0.01; }), av = function (f) { return full.length ? (full.reduce(function (a, w) { return a + f(w); }, 0) / full.length).toFixed(2) + ' s' : '–'; }, shots = d.filter(function (w) { return w.shot; }), cost = 0; d.forEach(function (w) { cost += Math.max(0, w.cost - inside(w)); });
    return '<h2 style="margin-top:14px">Weaving</h2><table><tr><th></th><th class="num">You</th><th class="num">The list</th></tr><tr><td>From a shot to the swing after it</td><td class="num">' + av(function (w) { return w.swing - w.from; }) + '</td><td class="num">' + par2.in.toFixed(2) + ' s</td></tr><tr><td>From that swing to the next shot</td><td class="num">' + av(function (w) { return w.to - w.swing; }) + '</td><td class="num">' + par2.out.toFixed(2) + ' s</td></tr><tr><td>Shots followed by a swing</td><td class="num">' + (shots.length ? Math.round(100 * full.length / shots.length) : 0) + '%</td><td class="num">' + Math.round(100 * par2.share) + '%</td></tr></table><p class="small">About ' + num(cost) + ' damage went on walking and waiting, on top of the presses.</p>';
  }

  // ---- after the fight
  var summed = null;
  function finish(stopped, why) {
    if (!running) return;
    running = false; paused = false; endedAt = performance.now(); $('stop').classList.remove('on'); $('start').disabled = $('tStart').disabled = false; $('coach').className = ''; $('pull').innerHTML = ''; $('next').textContent = '';
    order.forEach(function (k) { tile[k].el.classList.remove('hint', 'soon'); });
    if (s.t < 10) { say(why || 'Stopped.', 'note'); return; }
    paint(); document.body.classList.add('fought'); var idle = stopped || idleFrom === null ? 0 : Math.max(0, now - idleFrom - GRADE.LATE) * par.dps; summed = { t: s.t, dur: s.dur, dmg: s.dmg, stopped: stopped, date: Date.now(), kept: false, tail: idle, idle: stopped && idleFrom !== null ? Math.max(0, now - idleFrom) : 0 }; say(why || (stopped ? 'Stopped at ' + clock(s.t) + '.' : 'The fight is over.'), 'note'); summary();
  }
  function groups() {
    var g = {};
    judged.forEach(function (e) {
      if (!(e.cost > 0) || (e.state !== 'bad' && e.state !== 'close')) return;
      var isLate = late(e), k = isLate ? 'late' + (e.at > e.wantAt + 0.05 ? '+' : '-') + e.key : e.key + '>' + (shown(e.want) || e.want), o = g[k] || (g[k] = { key: e.key, want: shown(e.want) || e.want, late: isLate, n: 0, cost: 0, wait: 0, at: [] });
      o.n++; o.cost += e.cost; o.wait += e.at - e.wantAt; o.at.push(clock(e.at));
    });
    return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.cost - a.cost; });
  }
  function fixRow(o) {
    var wait = o.wait / o.n, w = nameOf(o.want), n = nameOf(o.key), head = o.late ? (wait > 0 ? 'Press ' + n + ' sooner' : 'Hold ' + n + ' a little longer') : wait < -0.6 ? 'Wait for ' + w + ', then press it' : 'Press ' + w + ', leave ' + n + ' for later', sub = o.late ? 'It went ' + Math.abs(wait).toFixed(1) + ' s ' + (wait > 0 ? 'late' : 'early') + ' on average' : 'You pressed ' + n;
    var d = document.createElement('details'); d.className = 'row'; d.innerHTML = '<summary><span class="slot"></span><span class="do"></span><span class="cost"></span></summary><div class="why"></div>';
    d.querySelector('.slot').replaceWith(tileFor(w, B[o.want] && B[o.want].icon)); d.querySelector('.do').textContent = head; var sm = document.createElement('small'); sm.textContent = sub; d.querySelector('.do').appendChild(sm);
    d.querySelector('.cost').innerHTML = '−' + num(o.cost) + '<small>' + (o.n === 1 ? 'once' : o.n + ' times') + '</small>';
    d.querySelector('.why').innerHTML = (tipFor(o.want) ? tipFor(o.want) + '. ' : '') + 'At ' + o.at.slice(0, 8).join(', ') + (o.at.length > 8 ? ' and later' : '') + '.'; return d;
  }
  function summary() {
    var el = $('summary'), g = groups(), dps = summed.dmg / summed.t, score = Math.max(0, 1 - lost() / (par.dps * summed.t)), c = counted(), left = judged.filter(function (e) { return e.state === 'asking'; }).length, bad = c.filter(function (e) { return e.state === 'bad'; }).length;
    okLine(); $('sPar').textContent = (100 * score).toFixed(1) + '%';      // the strip on top follows the measuring after the fight too
    el.className = 'panel on'; el.innerHTML = '<h2>This fight</h2><p id="sumLine"></p><div class="cols"><div><h2>Fix first</h2><div class="fixes" id="fixes"></div></div><div><h2>You against the list</h2><table id="versus"></table><p class="small" id="versusNote"></p></div></div>';
    $('sumLine').textContent = (tookAt !== null ? 'Your presses and walking kept ' : 'Your presses kept ') + (100 * score).toFixed(1) + '% of the list\'s damage. ' + num(dps) + ' damage a second over ' + clock(summed.t) + ', luck included; the list averages ' + num(par.dps) + ' over a full fight. ' + (summed.tail ? 'Nothing was pressed for the last ' + Math.round(summed.tail / par.dps) + ' seconds, which is counted at the list\'s pace. ' : '') + (summed.idle >= 3 ? 'Nothing was pressed for the last ' + Math.round(summed.idle) + ' seconds before the stop; that time is left out of the score. ' : '') + (left ? pl(left, 'press') .replace('presss', 'presses') + ' still being measured.' : pl(bad, 'real mistake') + '.') + (!arena ? '' : tookAt === null ? ' The walking was done for you.' : tookAt > 0.5 ? ' The walking was done for you until ' + clock(tookAt) + ', and is counted from there.' : '');
    var f = $('fixes'); g.slice(0, 3).forEach(function (o) { f.appendChild(fixRow(o)); }); if (!g.length) f.innerHTML = '<p class="small">' + (left ? 'Measuring.' : 'Nothing cost enough to mention.') + '</p>';
    if (g.length > 3) { var r = document.createElement('details'); r.className = 'rest'; r.innerHTML = '<summary>' + pl(g.length - 3, 'smaller one') + '</summary>'; g.slice(3).forEach(function (o) { r.appendChild(fixRow(o)); }); f.appendChild(r); }
    var share = summed.t / summed.dur, rows = '<tr><th>Button</th><th class="num">You</th><th class="num">The list</th></tr>', sums = {};
    Object.keys(par.casts).forEach(function (k) { var x = shown(k); if (x) sums[x] = (sums[x] || 0) + par.casts[k]; });
    order.forEach(function (k) { var l = (sums[k] || 0) * share, y = casts[k] || 0; if (l < 0.3 && !y) return; rows += '<tr><td>' + esc(B[k].name) + (auto[k] ? ' (auto)' : '') + '</td><td class="num' + (y < l * 0.75 - 0.6 ? ' short' : '') + '">' + y + '</td><td class="num">' + (l < 10 ? l.toFixed(1) : Math.round(l)) + '</td></tr>'; });
    $('versus').innerHTML = rows; $('versusNote').textContent = (summed.stopped ? 'The list\'s counts are scaled to the time you played. ' : '') + 'A long cooldown you never pressed shows here and is not in the percentage above.';
    if (arena) $('versusNote').insertAdjacentHTML('afterend', weaveTable());
    if (!left && !summed.kept && !summed.stopped) { summed.kept = true; var a = read(LOG, []); a.unshift({ d: summed.date, dur: Math.round(summed.dur), dps: Math.round(dps), score: score, bad: bad }); write(LOG, a.slice(0, 30)); historyView(); }
  }
  function historyView() {
    var a = read(LOG, []), el = $('history'); el.className = 'panel' + (a.length ? ' on' : ''); if (!a.length) return;
    el.innerHTML = '<h2>Your attempts</h2><table><tr><th>When</th><th>Fight</th><th class="num">Kept</th><th class="num">Damage a second</th><th class="num">Mistakes</th></tr>' + a.slice(0, 10).map(function (x) { return '<tr><td>' + new Date(x.d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</td><td>' + clock(x.dur) + '</td><td class="num">' + (100 * x.score).toFixed(1) + '%</td><td class="num">' + num(x.dps) + '</td><td class="num">' + x.bad + '</td></tr>'; }).join('') + '</table><p class="small">Kept in this browser only. Full fights are listed. <button class="btn" id="wipe" style="padding:1px 8px;font-size:12px">Clear</button></p>';
    $('wipe').onclick = function () { write(LOG, []); historyView(); };
  }

  // ---- setting up
  function reload(first) {
    ready = false; $('start').disabled = $('tStart').disabled = true; $('start').textContent = $('tStart').textContent = 'Loading'; loaded++;
    var mine = loaded, req = request(), got = call('load', setup(req)); pullAt = got.pull || 0;
    if (first === true) { pick(got.buttons); keys = Object.assign(defaults(), read(KEYS, {})); if (SPEC.walk && order.some(function (k) { return keys[k] && holding(keys[k]); })) {      /* a button saved on a movement key, from before this page had walking */ var fresh_ = defaults(); order.forEach(function (k) { keys[k] = fresh_[k]; }); } auto = {}; (SPEC.auto || []).forEach(function (id) { if (byId[id]) auto[byId[id]] = true; }); auto = Object.assign(auto, read(AUTO, {})); build(); controls(); theatre(opt.theatre); }
    if (SPEC.walk) ask('loadGhost', setup(req), function () { ask('weaves', { seed: 9001, runs: 60 }, function (w) { par2 = w; }); });
    ask('loadGhost', setup(req), function () {
      ask('par', { seed: 4001, runs: 300 }, function (p) {
        if (mine !== loaded) return;
        par = p; ready = true; $('start').disabled = $('tStart').disabled = false; $('start').textContent = $('tStart').textContent = 'Start (Enter)'; $('parLine').textContent = 'The list averages ' + num(p.dps) + ' damage a second here, give or take ' + num(p.sd) + ' from fight to fight.'; document.body.dataset.ready = '1';
        if (!running && !summed) { s = call('start', { seed: 1 }); s = call('advance', { to: Math.min(-0.5, -3) }); s.ev = []; paint(); $('pull').innerHTML = ''; }
      });
    });
  }
  window.TRAINER = { state: function () { return s; }, judged: function () { return judged; }, press: doPress, want: function () { return want; }, order: order, info: info, byId: byId, start: start, finish: finish, opt: opt, par: function () { return par; }, now: function () { return now; }, running: function () { return running; }, call: call, shown: shown, auto: auto, arena: function () { return arena; }, weaves: function () { return weaves; }, weavePar: function () { return par2; } };
  if (SPEC.walk) walkSetup();
  boot().then(function () { reload(true); }).catch(function (e) { console.error(e); say('The sim could not start in this browser: ' + e.message + '. A recent Chrome, Edge or Firefox is needed.', 'bad'); $('start').textContent = 'Could not load'; });
})();
