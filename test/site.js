// Checks that hold for every page: credits, version lines, links between pages, and no game files.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { stamp } = require('../tools/stamp.js');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html')), home = read('index.html'), readme = read('README.md');
for (const f of pages) {
  const html = read(f), moved = html.match(/http-equiv="refresh" content="0; ?url=([^"]+)"/i);
  if (moved) { assert.ok(pages.includes(moved[1]), f + ' sends people to a page that exists'); continue; }
  assert.ok(html.includes('href="https://github.com/wowsims/forever"'), f + ' links to WoWSims');
  assert.ok(/unofficial fan project/i.test(html), f + ' says it is unofficial');
  assert.ok(!/data:(audio|image)/.test(html), f + ' holds no sound or picture files');
  for (const [, link] of html.matchAll(/<a[^>]* href="(?!https?:|#|\.\/")([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, link)), f + ' links to ' + link);
  for (const [, src] of html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"?]+)/g)) assert.ok(fs.existsSync(path.join(root, src)), f + ' loads ' + src);
  assert.ok(stamp(html) === html, f + ' links to the scripts and styles as they are now: run node tools/stamp.js');
  if (f === 'index.html') continue;
  const built = html.match(/Built from WoWSims Forever versions? ([^<]*? \d{4})\./);
  assert.ok(built, f + ' says what it was built from');
  // A page that asks search engines to skip it is unlisted: it works at its own address and nothing here points to it.
  if (/<meta name="robots" content="noindex">/.test(html)) {
    for (const g of ['README.md', ...pages.filter((p) => p !== f)]) assert.ok(!read(g).includes(f), g + ' does not mention ' + f);
    continue;
  }
  assert.ok(home.includes('href="' + f + '"'), 'the front page lists ' + f);
  for (const [name, text] of [['the front page', home], ['the README', readme]]) assert.ok(text.includes(built[1]), name + ' gives the same version as ' + f);
}
// The picker: every build in it has a listed page.
const { BUILDS } = require('../look/look.js');
for (const b of BUILDS) {
  assert.ok(home.includes('href="' + b.id + '.html"'), 'the front page lists ' + b.id);
  assert.ok(read(b.id + '.html').includes('data-trainer="' + b.id + '"'), b.id + ' uses the shared look');
  assert.ok(!read(b.id + '.html').includes('content="noindex"'), b.id + ' is listed');
}
console.log(pages.length + ' pages checked');
