// Checks that hold for every page: credits, version lines, links between pages, old addresses, and no game files.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { stamp, sitemap, pages: list } = require('../tools/stamp.js');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const pages = list().filter((f) => f !== '404.html'), home = read('index.html'), readme = read('README.md');
assert.deepStrictEqual(fs.readdirSync(root).filter((f) => f.endsWith('.html')).sort(), ['404.html', 'index.html'], 'trainers go in trainers/, test pages in lab/');
for (const f of pages) {
  const html = read(f), at = (link) => path.join(root, path.dirname(f), link), unlisted = /<meta name="robots" content="noindex">/.test(html);
  assert.ok(html.includes('href="https://github.com/wowsims/forever"'), f + ' links to WoWSims');
  assert.ok(/unofficial fan project/i.test(html), f + ' says it is unofficial');
  assert.ok(!/data:(audio|image)/.test(html), f + ' holds no sound or picture files');
  for (const [, link] of html.matchAll(/<a[^>]* href="(?!https?:|#)([^"#]+)[^"]*"/g)) assert.ok(fs.existsSync(at(link)), f + ' links to ' + link);
  for (const [, src] of html.matchAll(/<(?:script src|link rel="(?:stylesheet|icon)" href)="([^"?]+)/g)) assert.ok(fs.existsSync(at(src)), f + ' loads ' + src);
  assert.ok(stamp(html, f) === html, f + ' links to the scripts and styles as they are now, and has its preview tags: run node tools/stamp.js');
  if (['index.html', 'charts/index.html'].includes(f)) continue;
  const built = html.match(/Built from WoWSims Forever versions? ([^<]*? \d{4})\./);
  assert.ok(built, f + ' says what it was built from');
  // A test page asks search engines to skip it, works at its own address, and nothing here points to it.
  assert.strictEqual(unlisted, f.startsWith('lab/'), f + ': unlisted pages, and only those, are in lab/');
  if (unlisted) {
    for (const g of ['README.md', ...pages.filter((p) => p !== f)]) assert.ok(!read(g).includes(path.basename(f)), g + ' does not mention ' + f);
    continue;
  }
  assert.ok(home.includes('href="' + f + '"'), 'the front page lists ' + f);
  for (const [name, text] of [['the front page', home], ['the README', readme]]) assert.ok(text.includes(built[1]), name + ' gives the same version as ' + f);
}
for (const [, link] of readme.matchAll(/\/\/spectroux\.com\/([^)]+)/g)) assert.ok(fs.existsSync(path.join(root, link)), 'the README links to ' + link);
// The picker: every build in it has a listed page.
const { BUILDS } = require('../look/look.js');
for (const b of BUILDS) {
  const f = 'trainers/' + b.id + '.html';
  assert.ok(pages.includes(f), f + ' is there');
  assert.ok(read(f).includes('data-trainer="' + b.id + '"'), b.id + ' uses the shared look');
}
// The sim charts: every trainer has a chart and every chart a trainer, but for the tanks, which only have charts.
const app = read('charts/app.js'), pair = new Function('return ' + app.match(/TRAINER = (\{.*?\})/)[1])(), charted = JSON.parse(read('charts/data.json')), drawn = charted.builds.filter((b) => !b.tank).map((b) => b.id);
for (const id of drawn) assert.ok(BUILDS.some((b) => b.id === (pair[id] || id)), 'the ' + id + ' charts have a trainer');
const two = new Function('return ' + read('look/look.js').match(/TWO = (\{.*?\})/)[1])();
for (const { id } of BUILDS) assert.ok(drawn.includes(two[id] || id), id + ' has charts');
for (const b of charted.builds.filter((x) => x.tank)) for (const v of Object.values(b.views)) assert.ok(v.t && v.t.trinkets.length && v.t.pairs.length && v.t.races.length, b.id + ' has threat charts');
for (const i of new Function('return ' + app.match(/GUARD = (\[.*?\])/)[1])()) assert.ok(charted.items[i] && charted.items[i].guard, i + ' says how it keeps a tank alive');
assert.deepStrictEqual(fs.readdirSync(path.join(root, 'charts')).sort(), ['app.js', 'data.json', 'index.html', 'style.css']);
// The game's icons live in look/icons, by the game's own names. Every one a page can ask for is there, and nothing is fetched from another site.
const kept = new Set(fs.readdirSync(path.join(root, 'look/icons')).map((f) => f.replace('.jpg', ''))), scripts = ['shared', 'look', 'lab/specs'].flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.js') && f !== 'engine.js').map((f) => d + '/' + f));
for (const f of [...pages, ...scripts, 'charts/app.js']) {
  const text = read(f); assert.ok(!text.includes('zamimg'), f + ' loads its icons from here');
  for (const [, name] of text.matchAll(/["'/]((?:spell|ability|inv|racial|race|classicon|hunter|warlock)_[a-z0-9_-]+)(?=["'.])/g)) assert.ok(kept.has(name), f + ' uses ' + name + ', which is not in look/icons');
}
for (const i of Object.values(JSON.parse(read('charts/data.json')).items)) assert.ok(kept.has(i.ic), i.n + ' needs ' + i.ic + ' in look/icons');
// Old addresses, from when every page was beside index.html: 404.html sends each one to its new place, with or without the .html.
const mod = { exports: {} }; new Function('module', read('404.html').match(/<script>([\s\S]*?)<\/script>/)[1])(mod);
const moved = mod.exports, OLD = '/forever-rotation-trainers/';
for (const was of ['/', OLD]) {      // at spectroux.com, and with the folder from the first address still on
  for (const { id } of BUILDS) for (const end of ['.html', '']) assert.strictEqual(moved(was + id + end), '/trainers/' + id + '.html');
  for (const f of pages.filter((p) => p.startsWith('lab/'))) for (const old of [path.basename(f), path.basename(f, '.html')]) assert.strictEqual(moved(was + old), '/' + f);
  assert.strictEqual(moved(was + 'arcane-fx.html'), '/trainers/arcane.html');
  assert.strictEqual(moved(was + 'sv-weave-walk.html'), '/trainers/sv-weave.html');
}
for (const was of ['/guides/', '/guides', '/guides/index.html', OLD + 'guides/']) assert.strictEqual(moved(was), '/#meadow');      // the guides are in the Discord
for (const none of ['nothing.html', 'trainers/nothing.html', 'trainers/fire', 'constructor', 'nothing-light.html', '']) assert.strictEqual(moved('/' + none), '', none + ' goes nowhere');
assert.strictEqual(moved(OLD), '/'); assert.strictEqual(moved(OLD + 'charts/'), '/charts/');
assert.strictEqual(moved(OLD + '/example.com/'), '/example.com/', 'never leaves the site');
assert.strictEqual(read('sitemap.xml'), sitemap(), 'the sitemap is current: run node tools/stamp.js');
console.log(pages.length + ' pages checked');
