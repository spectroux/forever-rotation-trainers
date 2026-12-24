// Runs beside the page so that a big log or a long fight never freezes it. No network calls: the file is read here and goes nowhere.
importScripts('core.js', 'cat.js', 'reader.js', 'analyse.js');
var kills = [];
function why(k) {
  if (!k.presses.filter(function (p) { return p.k === 'SHRED'; }).length || k.claw > 3) return 'claw';
  if (k.share < 0.95) return 'targets';
  if (k.energySeen < k.presses.length * 0.6) return 'energy';
  if (k.dur < 45) return 'short';
  return '';
}
function label(k, i) { return { i: i, boss: k.boss, date: k.date || '', start: k.start || 0, dur: k.dur, player: k.player, why: why(k) }; }
async function read(file) {
  var reader, chunk, decoder = new TextDecoder(), stream = file.stream().getReader(), done = 0, told = 0;
  kills = []; reader = new LOGREADER.Reader(function (k) { kills.push(k); });
  while (!(chunk = await stream.read()).done) {
    reader.push(decoder.decode(chunk.value, { stream: true })); done += chunk.value.length;
    if (done - told > 4e6) { told = done; postMessage({ kind: 'reading', part: done / file.size }); }
  }
  reader.push(decoder.decode()); reader.end();
  postMessage({ kind: 'read', kills: kills.map(label), lines: reader.lines, advanced: reader.advanced });
}
function check(kill) {
  var r = ANALYSE.run(LIGHT_SPECS.cat, kill, function (part) { postMessage({ kind: 'checking', part: part }); });
  postMessage({ kind: 'result', boss: kill.boss, dur: kill.dur, player: kill.player, graded: r.graded, same: r.same, moving: r.moving, misses: r.misses, rip: kill.rip, step: kill.rakeStep,
    presses: kill.presses.map(function (p, i) { var g = r.all.filter(function (x) { return x.i === i; })[0]; return { t: p.t, k: p.k, name: p.k ? ANALYSE.NAME[p.k] : p.name, same: g ? g.same : null }; }) });
}
onmessage = function (e) {
  var m = e.data;
  try {
    if (m.file) read(m.file).catch(function (x) { postMessage({ kind: 'error', text: String(x && x.message || x) }); });
    else if (m.kill) check(m.kill);
    else check(kills[m.check]);
  } catch (x) { postMessage({ kind: 'error', text: String(x && x.message || x) }); }
};
