/* GetPlay.one server: static site + secure admin API. No dependencies.
   Run:  node server.js     (PORT env var optional, default 8123)
   Login credentials live in .env (created on first run). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const ENV_FILE = path.join(ROOT, '.env');
const DATA_FILE = path.join(ROOT, 'games-data.js');
const PRIV_DIR = path.join(ROOT, 'data');
const PRIV_FILE = path.join(PRIV_DIR, 'private.json');
const STATS_FILE = path.join(PRIV_DIR, 'stats.json');
fs.mkdirSync(PRIV_DIR, { recursive: true });
const PORT = +process.env.PORT || 8123;
const TRUST_PROXY = process.env.TRUST_PROXY === '1'; // set behind Render/Railway/Caddy/nginx
const clientIp = req => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;

/* ---------- credentials (.env) ---------- */
function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
}
function loadEnv() {
  const env = {};
  if (fs.existsSync(ENV_FILE)) {
    for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2];
    }
  }
  return env;
}
let env = loadEnv();
// Hosting platforms: real environment variables win over the .env file.
for (const k of ['ADMIN_USER', 'ADMIN_PASSWORD', 'ADMIN_PASSWORD_HASH', 'SESSION_SECRET', 'POSTBACK_SECRET']) if (process.env[k]) env[k] = process.env[k];
if (!env.ADMIN_USER || (!env.ADMIN_PASSWORD_HASH && !env.ADMIN_PASSWORD) || !env.SESSION_SECRET) {
  const pw = crypto.randomBytes(9).toString('base64url');
  env = {
    ADMIN_USER: env.ADMIN_USER || 'admin',
    ADMIN_PASSWORD: env.ADMIN_PASSWORD || (env.ADMIN_PASSWORD_HASH ? '' : pw),
    ADMIN_PASSWORD_HASH: env.ADMIN_PASSWORD_HASH || '',
    SESSION_SECRET: env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')
  };
  fs.writeFileSync(ENV_FILE,
    `# Admin login for /admin.html. Change the values, keep this file private.\n` +
    `ADMIN_USER=${env.ADMIN_USER}\nADMIN_PASSWORD=${env.ADMIN_PASSWORD}\nSESSION_SECRET=${env.SESSION_SECRET}\n`);
  console.log('Created .env with a generated admin login. Open .env to see it.');
}
// Hash a plain ADMIN_PASSWORD in memory so it is never compared directly.
if (!env.POSTBACK_SECRET) {
  env.POSTBACK_SECRET = crypto.randomBytes(18).toString('base64url');
  try { fs.appendFileSync(ENV_FILE, 'POSTBACK_SECRET=' + env.POSTBACK_SECRET + '\n'); }
  catch { console.warn('Set POSTBACK_SECRET as an environment variable so it survives restarts.'); }
}
const PASS_HASH = env.ADMIN_PASSWORD_HASH || hashPassword(env.ADMIN_PASSWORD);
function checkLogin(user, pass) {
  const [salt, hash] = PASS_HASH.split(':');
  const given = crypto.scryptSync(String(pass), salt, 64);
  const okPass = crypto.timingSafeEqual(given, Buffer.from(hash, 'hex'));
  const a = crypto.createHash('sha256').update(String(user)).digest();
  const b = crypto.createHash('sha256').update(env.ADMIN_USER).digest();
  return crypto.timingSafeEqual(a, b) && okPass;
}

/* ---------- sessions: signed, HttpOnly cookie ---------- */
const SESSION_MS = 8 * 3600 * 1000;
const sign = v => crypto.createHmac('sha256', env.SESSION_SECRET).update(v).digest('base64url');
function makeToken() { const exp = Date.now() + SESSION_MS; return `${exp}.${sign(String(exp))}`; }
function validSession(req) {
  const m = /(?:^|;\s*)gp_session=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  const good = Buffer.from(sign(exp)), got = Buffer.from(sig);
  return good.length === got.length && crypto.timingSafeEqual(good, got);
}
const cookie = (value, maxAge) =>
  `gp_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}` + (process.env.COOKIE_SECURE === '1' ? '; Secure' : '');

/* ---------- login rate limit ---------- */
const attempts = new Map();
function limited(ip) {
  const now = Date.now(), rec = (attempts.get(ip) || []).filter(t => now - t < 15 * 60000);
  attempts.set(ip, rec);
  return rec.length >= 5;
}

/* ---------- data validation / writing ---------- */
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const url = v => { const s = str(v, 2000); if (!s) return ''; if (!/^https?:\/\//i.test(s)) throw new Error('Links must start with http:// or https://'); return s; };
function cleanData(body) {
  const c = body.config || {};
  const config = {
    lockerEnabled: c.lockerEnabled !== false,
    lockerScriptUrl: url(c.lockerScriptUrl),
    lockerVar: /^[A-Za-z_$][\w$]*$/.test(str(c.lockerVar, 60)) ? str(c.lockerVar, 60) : 'CnLll_DXR_vjHUlc',
    lockerFn: /^[A-Za-z_$][\w$]*$/.test(str(c.lockerFn, 60)) ? str(c.lockerFn, 60) : '_CJ',
    lockerIt: str(c.lockerIt, 40),
    lockerKey: str(c.lockerKey, 80),
    lockerSubField: /^[\w.\-]{0,40}$/.test(str(c.lockerSubField, 40)) ? str(c.lockerSubField, 40) : '',
    postbackEnabled: !!c.postbackEnabled,
    fallbackUrl: url(c.fallbackUrl)
  };
  if (!Array.isArray(body.games) || body.games.length > 2000) throw new Error('Invalid games list');
  const ids = new Set();
  const games = body.games.map(g => {
    const id = str(g.id, 40).replace(/[^\w-]/g, '');
    if (!id || ids.has(id)) throw new Error('Duplicate or missing game id');
    ids.add(id);
    const title = str(g.title, 200);
    if (!title) throw new Error('Every game needs a title');
    const rating = Math.min(5, Math.max(0, parseFloat(g.rating) || 0)).toFixed(1);
    const image = str(g.image, 300);
    if (image && !/^uploads\/[\w.\- ]+$/.test(image) && !/^https?:\/\//i.test(image)) throw new Error('Image must be in uploads/ or a full URL');
    const o = { id, title, description: str(g.description, 1500), rating, image, href: `index.php?game=${id}`, featured: !!g.featured };
    if (g.hidden) o.hidden = true;
    const android = url(g.downloads && g.downloads.android), ios = url(g.downloads && g.downloads.ios);
    if (android || ios) o.downloads = { android, ios };
    return o;
  });
  return { config, games };
}
function renderPublic(config, games) {
  return `/* GetPlay.one data file. Managed from admin.html (saved by server.js). Download links are NOT stored here. */\n` +
    `const GP_CONFIG = ${JSON.stringify(config, null, 2)};\n\nconst GP_GAMES = ${JSON.stringify(games, null, 2)};\n`;
}
function readPublic() {
  const src = fs.readFileSync(DATA_FILE, 'utf8');
  return new (require('vm').Script)(`${src}\n({config:GP_CONFIG,games:GP_GAMES})`).runInNewContext({}, { timeout: 1000 });
}
function readPrivate() {
  try { return JSON.parse(fs.readFileSync(PRIV_FILE, 'utf8')); } catch { return { fallbackUrl: '', downloads: {} }; }
}
/* Admin view: public data + private links */
function readFull() {
  const pub = readPublic(), priv = readPrivate();
  const downloads = { ...(priv.downloads || {}) };
  for (const g of pub.games) if (g.downloads && !downloads[g.id]) downloads[g.id] = g.downloads; // migrate old files
  return {
    config: { ...pub.config, fallbackUrl: priv.fallbackUrl || pub.config.fallbackUrl || '' },
    games: pub.games.map(({ dl, downloads: _old, ...g }) => ({ ...g, downloads: downloads[g.id] || { android: '', ios: '' } })),
    stats: readStats(), postbackKey: env.POSTBACK_SECRET
  };
}
function persist({ config, games }) {
  const priv = { fallbackUrl: config.fallbackUrl, downloads: {} };
  const pubGames = games.map(({ downloads, ...g }) => {
    if (downloads) priv.downloads[g.id] = downloads;
    return { ...g, dl: { android: !!(downloads && downloads.android), ios: !!(downloads && downloads.ios) } };
  });
  const { fallbackUrl, ...pubConfig } = config;
  pubConfig.hasFallback = !!fallbackUrl;
  fs.copyFileSync(DATA_FILE, DATA_FILE + '.bak');
  fs.writeFileSync(PRIV_FILE, JSON.stringify(priv, null, 2));
  fs.writeFileSync(DATA_FILE + '.tmp', renderPublic(pubConfig, pubGames));
  fs.renameSync(DATA_FILE + '.tmp', DATA_FILE);
}

/* ---------- stats + unlock sessions ---------- */
function readStats() { try { return JSON.parse(fs.readFileSync(STATS_FILE, 'utf8')); } catch { return {}; } }
function bump(gameId, field) {
  const st = readStats(); const r = st[gameId] || (st[gameId] = { starts: 0, unlocks: 0, downloads: 0 });
  r[field]++; fs.writeFileSync(STATS_FILE, JSON.stringify(st));
}
const sessions = new Map(); // sid -> { gameId, platform, created, unlockedAt, used }
setInterval(() => { const cut = Date.now() - 2 * 3600e3; for (const [k, v] of sessions) if (v.created < cut) sessions.delete(k); }, 600e3).unref();
const SID_RE = /^[\w-]{16,40}$/;
const startLog = new Map();
function startLimited(ip) {
  const now = Date.now(), rec = (startLog.get(ip) || []).filter(t => now - t < 600e3);
  rec.push(now); startLog.set(ip, rec); return rec.length > 40;
}
function markUnlocked(sid) {
  const s = sessions.get(sid);
  if (!s || s.unlockedAt) return !!s;
  s.unlockedAt = Date.now(); bump(s.gameId, 'unlocks'); return true;
}
function linkFor(gameId, platform) {
  const priv = readPrivate(), d = (priv.downloads || {})[gameId] || {};
  return d[platform] || priv.fallbackUrl || '';
}

/* ---------- http helpers ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
const PUBLIC_FILES = new Set(['index.html', 'games.js', 'games-data.js', 'styles.css', 'robots.txt', 'sitemap.xml']);
const json = (res, code, obj, headers = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers }); res.end(JSON.stringify(obj)); };
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('Too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function api(req, res, pathname) {
  if (pathname === '/api/login' && req.method === 'POST') {
    const ip = clientIp(req);
    if (limited(ip)) return json(res, 429, { error: 'Too many attempts. Try again in 15 minutes.' });
    let b; try { b = JSON.parse((await readBody(req, 4096)).toString()); } catch { return json(res, 400, { error: 'Bad request' }); }
    if (!checkLogin(b.username || '', b.password || '')) {
      attempts.get(ip).push(Date.now());
      await new Promise(r => setTimeout(r, 600));
      return json(res, 401, { error: 'Wrong username or password' });
    }
    return json(res, 200, { ok: true }, { 'Set-Cookie': cookie(makeToken(), SESSION_MS / 1000) });
  }
  if (pathname === '/api/unlock/start' && req.method === 'POST') {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Unsupported' });
    if (startLimited(clientIp(req))) return json(res, 429, { error: 'Too many requests' });
    let b; try { b = JSON.parse((await readBody(req, 2048)).toString()); } catch { return json(res, 400, { error: 'Bad request' }); }
    const platform = b.platform === 'ios' ? 'ios' : 'android';
    const game = readPublic().games.find(g => g.id === String(b.gameId));
    if (!game || game.hidden || !linkFor(game.id, platform)) return json(res, 404, { error: 'no-link' });
    const sid = crypto.randomBytes(18).toString('base64url');
    sessions.set(sid, { gameId: game.id, platform, created: Date.now(), unlockedAt: 0, used: false });
    bump(game.id, 'starts');
    if (readPublic().config.lockerEnabled === false) markUnlocked(sid);
    return json(res, 200, { sid, url: '/d/' + sid });
  }
  if (pathname === '/api/rank' && req.method === 'GET') return json(res, 200, { order: [] }); // ranking/A-B stats are Cloudflare-only
  if (pathname === '/api/ab/view' && req.method === 'POST') return json(res, 200, { ok: true });
  if (pathname === '/api/unlock/status' && req.method === 'GET') {
    const s = sessions.get(new URL(req.url, 'http://x').searchParams.get('sid') || '');
    return json(res, 200, { unlocked: !!(s && s.unlockedAt) });
  }
  if (pathname === '/api/logout' && req.method === 'POST') return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
  if (!validSession(req)) return json(res, 401, { error: 'Not signed in' });
  if (req.method !== 'GET' && !/^application\/(json|octet-stream)/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Unsupported' });

  if (pathname === '/api/me') return json(res, 200, { user: env.ADMIN_USER });
  if (pathname === '/api/data' && req.method === 'GET') return json(res, 200, readFull());
  if (pathname === '/api/data' && req.method === 'PUT') {
    try {
      const data = cleanData(JSON.parse((await readBody(req, 2e6)).toString()));
      persist(data);
      return json(res, 200, { ok: true, games: data.games.length });
    } catch (e) { return json(res, 400, { error: e.message }); }
  }
  if (pathname === '/api/upload' && req.method === 'POST') {
    const name = path.basename(decodeURIComponent(req.headers['x-filename'] || '')).replace(/[^\w.\- ]/g, '_');
    if (!/\.(png|jpe?g|webp|gif)$/i.test(name)) return json(res, 400, { error: 'Only png, jpg, webp, gif' });
    try {
      const buf = await readBody(req, 6e6);
      fs.writeFileSync(path.join(ROOT, 'uploads', name), buf);
      return json(res, 200, { path: `uploads/${name}` });
    } catch { return json(res, 413, { error: 'File too large (max 6 MB)' }); }
  }
  return json(res, 404, { error: 'Not found' });
}

function download(res, sid) {
  const s = sessions.get(sid);
  const page = body => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }); res.end(body); };
  if (!s) return page(msgPage('Link expired', 'This download link is no longer valid.', false, ''));
  if (!s.unlockedAt && readPublic().config.postbackEnabled === false) markUnlocked(sid); // redirect-only mode
  if (!s.unlockedAt) return page(msgPage('Verifying your offer…', 'Waiting for the offer to be confirmed. This can take up to a minute.', true, sid));
  if (s.used && Date.now() - s.used > 600e3) return page(msgPage('Link expired', 'Go back to the game page to start again.', false, ''));
  const link = linkFor(s.gameId, s.platform);
  if (!link) return page(msgPage('Not available', 'This download is not available yet.', false, ''));
  if (!s.used) { s.used = Date.now(); bump(s.gameId, 'downloads'); }
  res.writeHead(302, { Location: link, 'Cache-Control': 'no-store' }); res.end();
}
function msgPage(title, text, poll, sid) {
  return `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content=noindex><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#eef1fb;font-family:system-ui,sans-serif;text-align:center}
.c{max-width:380px;padding:28px}.s{width:54px;height:54px;border:5px solid #252f50;border-top-color:#8b7cff;border-radius:50%;margin:0 auto 18px;animation:r 1s linear infinite}
@keyframes r{to{transform:rotate(360deg)}}p{color:#c3c9de}a{color:#b4a9ff}</style>
<div class=c>${poll ? '<div class=s></div>' : ''}<h1>${title}</h1><p id=t>${text}</p><p><a href="/">Back to GetPlay.one</a></p></div>
${poll ? `<script>let n=0;const iv=setInterval(async()=>{n++;try{const r=await fetch('/api/unlock/status?sid=${sid}');const d=await r.json();if(d.unlocked){clearInterval(iv);location.reload()}}catch(e){}
if(n>40){clearInterval(iv);document.getElementById('t').textContent='We could not confirm the offer. Complete an offer on the game page and try again.'}},2500)</script>` : ''}`;
}

http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (pathname.startsWith('/api/')) return await api(req, res, pathname);
    if (pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    if (pathname === '/postback') {
      const q = new URL(req.url, 'http://x').searchParams;
      const key = Buffer.from(String(q.get('key') || '')), good = Buffer.from(env.POSTBACK_SECRET);
      if (key.length !== good.length || !crypto.timingSafeEqual(key, good)) { res.writeHead(403); return res.end('Forbidden'); }
      const sid = q.get('sid') || '';
      if (!SID_RE.test(sid) || !markUnlocked(sid)) { res.writeHead(404); return res.end('Unknown session'); }
      res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('OK');
    }
    if (pathname === '/admin' || pathname === '/admin.html') {
      // Nothing of the admin app is sent until the session is valid.
      const signedIn = validSession(req);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY',
        'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
      return res.end(fs.readFileSync(path.join(ROOT, signedIn ? 'admin.html' : 'login.html')));
    }
    const dm = /^\/d\/([\w-]{16,40})$/.exec(pathname);
    if (dm) return download(res, dm[1]);
    if (pathname.startsWith('/game/')) { res.writeHead(200, { 'Content-Type': MIME['.html'] }); return fs.createReadStream(path.join(ROOT, 'index.html')).pipe(res); } // client-rendered fallback (the Worker does the SEO rendering)
    let rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    if (!(PUBLIC_FILES.has(rel) || /^uploads\/[^/]+$/.test(rel))) { res.writeHead(404); return res.end('Not found'); }
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
    const headers = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
    if (rel === 'admin.html') { headers['Cache-Control'] = 'no-store'; headers['X-Frame-Options'] = 'DENY'; }
    else if (rel === 'games-data.js') headers['Cache-Control'] = 'no-cache';
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(500); res.end('Server error'); }
}).listen(PORT, () => console.log(`GetPlay.one running: http://localhost:${PORT}  |  admin: http://localhost:${PORT}/admin.html`));
