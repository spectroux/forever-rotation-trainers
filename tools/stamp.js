// Puts a short hash of each script's and stylesheet's contents on its link, as in shared/trainer.js?v=1a2b3c4d. A browser keeps files for
// a while, and after an update it could pair a new page with an old script, which then failed to load. A changed file now has a new address.
// Run it after changing any .js or .css file: node tools/stamp.js. With --off it takes the hashes away. npm test checks they are current.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), LINK = /(<(?:script src|link rel="stylesheet" href)=")((?!https?:)[^"?]+)(?:\?v=\w+)?(")/g, seen = {};
const hash = (f) => seen[f] = seen[f] || crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 8);
const stamp = (html, off) => html.replace(LINK, (all, a, f, b) => a + f + (off ? '' : '?v=' + hash(f)) + b);
module.exports = { stamp };
if (require.main === module) {
  let n = 0;
  for (const f of fs.readdirSync(root).filter((x) => x.endsWith('.html'))) {
    const was = fs.readFileSync(path.join(root, f), 'utf8'), now = stamp(was, process.argv.includes('--off'));
    if (now !== was) { fs.writeFileSync(path.join(root, f), now); n++; }
  }
  console.log(n + ' pages changed');
}
