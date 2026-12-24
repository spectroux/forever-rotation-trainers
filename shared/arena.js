// The ground under a page where the player walks: position, facing, keys, mouse and the picture. The sim only hears how far
// away the player is, whether they are moving, and whether they face the target.
window.Arena = function (api) {
  'use strict';
  var BACK = 4.5 / 7, TURN = Math.PI;       // backing up against running, and turning by key in radians a second
  var RISE = 7.96, FALL = 19.29;            // a jump: 0.83 seconds in the air, the usual figures for the game
  var MELEE = 5, SHOOT = 5 + 8 - 4 / 3;     // the sim's own two lines, in yards
  var cv = document.getElementById('arena'), g = cv.getContext('2d'), scr = document.getElementById('screen');
  var me = { x: 0, y: -25, yaw: 0 }, look = 0, tilt = 0.36, held = {}, rmb = false, lmb = false, sent = null, last = 0, walking = false, fx = [], step = 0, up = 0, rise = 0, fly = null, leap = false;
  function art(id) { var n = document.getElementById(id).cloneNode(true), i = new Image(), b = n.viewBox.baseVal; n.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); n.setAttribute('width', b.width * 3); n.setAttribute('height', b.height * 3); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(n.outerHTML); return i; }
  var dummy = art('dummy'), body = art('me');

  function dist() { return Math.hypot(me.x, me.y); }
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function toTarget() { return Math.atan2(-me.x, -me.y); }
  function away() { return Math.abs(wrap(toTarget() - me.yaw)) > Math.PI / 2; }
  function zone(d) { return d <= MELEE ? 'melee' : d < SHOOT ? 'dead' : 'range'; }
  function place(d) { var k = dist() || 1; me.x *= d / k; me.y *= d / k; if (!me.x && !me.y) me.y = -d; }      // the same bearing, at this distance
  function reset() { me = { x: 0, y: -25, yaw: 0 }; look = 0; sent = null; walking = false; fx = []; up = rise = 0; fly = null; leap = false; }

  // one frame: move, then tell the sim if there is something to tell
  function tick(now, dt, speed) {
    dt = Math.min(dt, 0.1);
    var strafe = rmb || api.opt().adStrafe, turn = strafe ? 0 : (held.right ? 1 : 0) - (held.left ? 1 : 0);
    me.yaw = wrap(me.yaw + turn * TURN * dt);
    var f = ((held.fwd || (rmb && lmb)) ? 1 : 0) - (held.back ? 1 : 0), side = (held.sright ? 1 : 0) - (held.sleft ? 1 : 0) + (strafe ? (held.right ? 1 : 0) - (held.left ? 1 : 0) : 0);
    side = Math.max(-1, Math.min(1, side)); walking = !!(f || side);
    var led = api.led();
    if (led && (walking || leap)) { api.take(); led = null; }      // a movement key takes the walking over
    if (led) {      // the list walks: straight in and out, facing the target, at a run both ways as the sim has it
      leap = false; var was = dist(); place(Math.max(0.5, led.dist)); me.yaw = toTarget(); walking = led.moving; step += Math.abs(dist() - was); if (!lmb) look *= Math.pow(0.001, dt); return;
    }
    var vx = 0, vy = 0;
    if (walking) { var v = speed * (f < 0 ? BACK : 1) / Math.hypot(f, side), s = Math.sin(me.yaw), c = Math.cos(me.yaw); vx = (s * f + c * side) * v; vy = (c * f - s * side) * v; }
    if (leap && !fly) { fly = { x: vx, y: vy }; rise = RISE; } leap = false;
    if (fly) {      // in the air the way and the speed are those of the jump, whatever is held or faced
      vx = fly.x; vy = fly.y; walking = !!(vx || vy); up += rise * dt; rise -= FALL * dt; if (up <= 0) { up = rise = 0; fly = null; }
    }
    if (walking) {
      me.x += vx * dt; me.y += vy * dt; step += Math.hypot(vx, vy) * dt;
      var d = dist(); if (d < 1.5) { d = d || 0.001; me.x *= 1.5 / d; me.y *= 1.5 / d; } if (d > 38) { me.x *= 38 / d; me.y *= 38 / d; }
    }
    if (!lmb) look *= Math.pow(0.001, dt);
    var st = { d: dist(), m: walking, a: away(), z: zone(dist()) };
    if (!sent || st.m !== sent.m || st.a !== sent.a || st.z !== sent.z || (st.m && now - sent.t >= 0.05)) { st.t = now; sent = st; api.walk(st.d, st.m, st.a); }
  }

  // ---- keys and mouse
  function key(name, down) { if (name === 'jump' && down && !held.jump) leap = true; held[name] = down; }
  function drop() { held = {}; rmb = lmb = false; if (document.pointerLockElement === scr) document.exitPointerLock(); }
  scr.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  scr.addEventListener('mousedown', function (e) {
    if (e.button !== 0 && e.button !== 2) return; if (e.target.closest('.ic, button, #coach')) return;
    e.preventDefault(); if (document.activeElement) document.activeElement.blur();
    if (e.button === 2) { rmb = true; me.yaw = wrap(me.yaw + look); look = 0; } else lmb = true;
    try { var p = scr.requestPointerLock(); if (p && p.catch) p.catch(function () {}); } catch (x) {}
  });
  window.addEventListener('mouseup', function (e) { if (e.button === 2) rmb = false; if (e.button === 0) lmb = false; if (!rmb && !lmb && document.pointerLockElement === scr) document.exitPointerLock(); });
  window.addEventListener('mousemove', function (e) {
    if (!rmb && !lmb) return; var a = e.movementX * 0.0045 * api.opt().mouse;
    if (rmb) me.yaw = wrap(me.yaw + a); else look = wrap(look + a);
    tilt = Math.max(0.16, Math.min(0.9, tilt + e.movementY * 0.003));
  });
  window.addEventListener('blur', drop);

  // ---- the picture: a camera behind the player, looking down a little
  function draw() {
    var r = window.devicePixelRatio || 1, W = scr.clientWidth, H = scr.clientHeight; if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
    g.setTransform(r, 0, 0, r, 0, 0);
    var yaw = me.yaw + look, sy = Math.sin(yaw), cy = Math.cos(yaw), far = 11, cx = me.x - sy * far * Math.cos(tilt), cyy = me.y - cy * far * Math.cos(tilt), ch = 1.6 + far * Math.sin(tilt), f = H * 0.95, st = Math.sin(tilt), ct = Math.cos(tilt), midY = H * 0.44, feet = Math.min(api.floor() - 18, H * 0.86), c1 = (far * st - ch) * ct, c2 = far * ct * ct + ch * st; midY = Math.max(H * 0.16, Math.min(midY, feet + f * c1 / c2));      // the hunter's feet stay above the bars and the words
    function cam(x, y, z) { var dx = x - cx, dy = y - cyy, dz = z - ch, fw = dx * sy + dy * cy, rt = dx * cy - dy * sy; return [rt, dz * ct + fw * st, fw * ct - dz * st]; }
    function pt(x, y, z) { var c = cam(x, y, z || 0); return c[2] < 0.4 ? null : [W / 2 + f * c[0] / c[2], midY - f * c[1] / c[2], f / c[2]]; }
    var hor = midY - f * Math.tan(tilt) * -1; hor = midY - f * Math.tan(tilt);
    g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H); var gr = g.createLinearGradient(0, Math.max(0, hor), 0, H); gr.addColorStop(0, '#12151b'); gr.addColorStop(1, '#23282a'); g.fillStyle = gr; g.fillRect(0, Math.max(0, hor), W, H);
    function line(x1, y1, x2, y2, style) {      // cut where it goes behind the camera
      var a = cam(x1, y1, 0), b = cam(x2, y2, 0), n = 0.4; if (a[2] < n && b[2] < n) return;
      if (a[2] < n || b[2] < n) { var k = (n - a[2]) / (b[2] - a[2]), m = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, n]; if (a[2] < n) a = m; else b = m; }
      g.strokeStyle = style; g.beginPath(); g.moveTo(W / 2 + f * a[0] / a[2], midY - f * a[1] / a[2]); g.lineTo(W / 2 + f * b[0] / b[2], midY - f * b[1] / b[2]); g.stroke();
    }
    g.lineWidth = 1; for (var i = -40; i <= 40; i += 5) { line(i, -40, i, 40, 'rgba(255,255,255,.055)'); line(-40, i, 40, i, 'rgba(255,255,255,.055)'); }
    var z = zone(dist());
    function ring(rad, col, w) { g.lineWidth = w; for (var i = 0; i < 72; i++) { var a = i * Math.PI / 36, b = a + Math.PI / 36; line(Math.cos(a) * rad, Math.sin(a) * rad, Math.cos(b) * rad, Math.sin(b) * rad, col); } }
    if (api.opt().rings && api.opt().trap < MELEE) ring(api.opt().trap, dist() <= api.opt().trap ? 'rgba(240,170,60,.95)' : 'rgba(240,170,60,.5)', 2);      // where a trap springs, when that is closer than a swing
    if (api.opt().rings) { ring(MELEE, z === 'melee' ? 'rgba(88,201,139,.95)' : 'rgba(88,201,139,.45)', z === 'melee' ? 3 : 2); ring(SHOOT, z === 'range' ? 'rgba(96,165,250,.95)' : z === 'dead' ? 'rgba(239,106,106,.95)' : 'rgba(96,165,250,.4)', z === 'melee' ? 2 : 3); }
    function stand(img, x, y, tall, bright, z) {
      var p = pt(x, y, 0), q = pt(x, y, z || 0); if (!p || !q) return; var h = tall * p[2], w = h * img.width / img.height; g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(p[0], p[1], w * 0.5, w * 0.17, 0, 0, 7); g.fill();
      if (img.complete && img.width) { if (bright) g.filter = 'brightness(1.6)'; g.drawImage(img, q[0] - w / 2, q[1] - h, w, h); g.filter = 'none'; }
    }
    var t = performance.now() / 1000; fx = fx.filter(function (e) { return t - e.t < e.f; });
    var hit = fx.some(function (e) { return t - e.t > e.f * 0.6; }), bob = walking && !fly ? Math.abs(Math.sin(step * 1.6)) * 0.12 : 0;
    var mine = cam(me.x, me.y, 0)[2], his = cam(0, 0, 0)[2], both = [[his, function () { stand(dummy, 0, 0, 3.6, hit); }], [mine, function () { stand(body, me.x, me.y, 2.1 + bob, false, up); }]];
    both.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (o) { o[1](); });
    fx.forEach(function (e) {
      var k = (t - e.t) / e.f, a = pt(me.x, me.y, 1.4 + up), b = pt(0, 0, 2); if (!b) return;
      if (e.shot) { if (!a) return; g.strokeStyle = 'rgba(255,240,190,' + (1 - k) + ')'; g.lineWidth = 3; var k2 = Math.min(1, k * 1.7), k1 = Math.max(0, k2 - 0.25); g.beginPath(); g.moveTo(a[0] + (b[0] - a[0]) * k1, a[1] + (b[1] - a[1]) * k1); g.lineTo(a[0] + (b[0] - a[0]) * k2, a[1] + (b[1] - a[1]) * k2); g.stroke(); }
      else { g.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; g.lineWidth = 5; g.beginPath(); g.arc(b[0], b[1], b[2] * 1.5, 3.6 + k, 5.4 + k); g.stroke(); }
    });
  }
  return { redraw: function () { dummy = art('dummy'); }, place: place, tick: tick, draw: draw, key: key, drop: drop, reset: reset, zone: function () { return zone(dist()); }, dist: dist, away: away, turning: function () { return rmb || lmb; }, moving: function () { return walking; }, flying: function () { return !!fly; }, me: function () { return me; }, turn: function (a) { me.yaw = wrap(a); }, hit: function (shot) { fx.push({ t: performance.now() / 1000, f: 0.28, shot: shot }); } };
};
