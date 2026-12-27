// Puts a short hash of each script's and stylesheet's contents on its link, as in ../shared/trainer.js?v=1a2b3c4d, and on the charts' data file. A browser keeps files for
// a while, and after an update it could pair a new page with an old script, which then failed to load. A changed file now has a new address.
// It also writes the tags that chat apps and search engines read (the page's address, title, description and picture) from the page's own title and description, and sitemap.xml.
// Run it after changing any .js or .css file, a title or description, or charts/data.json: node tools/stamp.js. With --off it takes the hashes away. npm test checks they are current.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), LINK = /((?:<(?:script src|link rel="stylesheet" href)| data-file)=")((?!https?:)[^"?]+)(?:\?v=\w+)?(")/g, seen = {};
const hash = (f) => seen[f] = seen[f] || crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 8);
// every page, as its path from the top of the repository
const pages = () => ['.', 'trainers', 'charts', 'guides', 'lab'].flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.html')).map((f) => path.posix.join(d, f)));
const SITE = 'https://spectroux.com/', address = (page) => SITE + page.replace(/(^|\/)index\.html$/, '$1'), listed = (page) => page !== '404.html' && !page.startsWith('lab/');
function tags(html, page) {
  const title = html.match(/<title>([^<]*)/)[1], about = html.match(/<meta name="description" content="([^"]*)"/)[1], og = (k, v) => '<meta property="og:' + k + '" content="' + v.replace(/"/g, '&quot;') + '">';
  return ['<!-- preview tags, written by tools/stamp.js -->', '<link rel="canonical" href="' + address(page) + '">', og('type', 'website'), og('site_name', 'spectroux'), og('url', address(page)), og('title', title), og('description', about),
    og('image', SITE + 'docs/' + (page === 'index.html' ? 'hat-in-four' : (/^(charts|guides)\//.exec(page) || [0, 'front-page'])[1]) + '.png'), '<meta name="twitter:card" content="summary_large_image">', '<!-- end of preview tags -->'].join('\n') + '\n';
}
const stamp = (html, page, off) => {
  const out = html.replace(LINK, (all, a, f, b) => a + f + (off ? '' : '?v=' + hash(path.posix.join(path.posix.dirname(page), f))) + b).replace(/<!-- preview tags[\s\S]*?end of preview tags -->\n/, '');
  return off || !listed(page) ? out : out.replace('</head>', () => tags(out, page) + '</head>');
};
const sitemap = () => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + pages().filter(listed).map((p) => '<url><loc>' + address(p) + '</loc></url>\n').join('') + '</urlset>\n';
module.exports = { stamp, sitemap, pages };
if (require.main === module) {
  let n = 0;
  for (const f of pages()) {
    const was = fs.readFileSync(path.join(root, f), 'utf8'), now = stamp(was, f, process.argv.includes('--off'));
    if (now !== was) { fs.writeFileSync(path.join(root, f), now); n++; }
  }
  fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemap());
  console.log(n + ' pages changed');
}
