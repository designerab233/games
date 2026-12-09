/* Prepares the Cloudflare deploy: copies the public site into dist/ and embeds the admin pages + seed data into .cf/ */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = __dirname, dist = path.join(root, 'dist'), cf = path.join(root, '.cf');
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist, { recursive: true }); fs.mkdirSync(cf, { recursive: true });

// robots.txt and sitemap.xml are generated live by the Worker, so they are not copied here
for (const f of ['index.html', 'games.js', 'styles.css', 'favicon.svg']) fs.copyFileSync(path.join(root, f), path.join(dist, f));
if (fs.existsSync(path.join(root, 'uploads'))) fs.cpSync(path.join(root, 'uploads'), path.join(dist, 'uploads'), { recursive: true });

const read = f => fs.readFileSync(path.join(root, f), 'utf8');
fs.writeFileSync(path.join(cf, 'pages.js'),
  `export const ADMIN_HTML = ${JSON.stringify(read('admin.html'))};\nexport const LOGIN_HTML = ${JSON.stringify(read('login.html'))};\n`);

// Seed (used until the first Publish): games-data.js as it is in the repo.
const seed = new vm.Script(`${read('games-data.js')}\n({config:GP_CONFIG,games:GP_GAMES})`).runInNewContext({}, { timeout: 1000 });
for (const g of seed.games) delete g.downloads; // never ship links in the public seed
fs.writeFileSync(path.join(cf, 'seed.js'), `export default ${JSON.stringify(seed)};\n`);
console.log(`Built dist/ (${fs.readdirSync(dist).length} entries) and .cf/ (${seed.games.length} games)`);
