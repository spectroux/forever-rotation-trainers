// Runs every check at once and shows the output of each.
const { execFile } = require('child_process'), path = require('path');
const root = path.join(__dirname, '..');
const jobs = ['arcane-fire', 'fire', 'frost', 'affliction', 'fury', 'arcane-fire-preview'].map((n) => [n, [path.join(__dirname, n + '.js'), path.join(root, n === 'arcane-fire-preview' ? 'lab' : 'trainers', n + '.html')]]);
jobs.push(['site', [path.join(__dirname, 'site.js')]]);
jobs.push(['esc', [path.join(__dirname, 'esc.js')]]);
Promise.all(jobs.map(([name, args]) => new Promise((done) => {
  execFile(process.execPath, args, (err, out, errOut) => {
    console.log(`== ${name}: ${err ? 'FAILED' : 'passed'}\n${err ? out + errOut : out.trim().split('\n').pop()}`);
    done(!err);
  });
}))).then((all) => { process.exitCode = all.every(Boolean) ? 0 : 1; });
