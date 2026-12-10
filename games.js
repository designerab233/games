/* Game data lives in games-data.js (managed from admin.html) */
const games = GP_GAMES.filter(g => !g.hidden);

/* ---------- Helpers ---------- */
const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const siteUrl = 'https://getplay.one/';
/* Clean, crawlable URLs: /game/<title-slug>-<id>  (the Worker renders these on the server for Google) */
function slugify(text) {
  return String(text).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'game';
}
function gamePath(game) { return `/game/${slugify(game.title)}-${game.id}`; }
const pathMatch = /^\/game\/(?:.*-)?([\w]+)\/?$/.exec(location.pathname);
const gameId = params.get('game') || (pathMatch && pathMatch[1]);
function imgSrc(path) { return /^(https?:)?\/\//i.test(path) || String(path).startsWith('/') ? path : '/' + path; }
/* Titles and descriptions follow the same rules as the server-rendered HTML */
function trimAt(text, max) {
  const t = String(text).replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).replace(/[\s,;:.\-–]+$/, '') + '…';
}
function gameTitle(game) {
  const long = `${game.title} Download for Android & iOS | GetPlay.one`;
  return long.length <= 62 ? long : `${game.title} | GetPlay.one`;
}
function gameDescription(game) { return `${trimAt(game.description, 128)} Download ${game.title} on GetPlay.one.`.slice(0, 165); }
const homeTitle = 'Download Mobile & PC Games for Android & iOS | GetPlay.one';
const homeDescription = `Browse ${games.length} popular mobile and PC games on GetPlay.one. Compare ratings, read details and download for Android and iOS.`;

function setMeta(selector, value, attribute = 'content') {
  const element = document.querySelector(selector);
  if (element) element.setAttribute(attribute, value);
}
function updateSeo({ title, description, url = siteUrl, image = '' }) {
  document.title = title;
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[property="og:url"]', url);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);
  if (image) {
    const absoluteImage = new URL(image, siteUrl).href;
    setMeta('meta[property="og:image"]', absoluteImage);
    setMeta('meta[name="twitter:image"]', absoluteImage);
  }
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.href = url;
}
function setPageSchema(data) {
  const script = document.getElementById('site-schema');
  if (script) script.textContent = JSON.stringify(data);
}

const icon = {
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.94 6.07 6.56.92-4.78 4.6 1.17 6.53L12 17.5l-5.89 3.12 1.17-6.53L2.5 9.49l6.56-.92z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  fire: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2s1 3.5-1.5 6.5C8.6 10.8 7 12.4 7 15a5 5 0 0 0 10 0c0-1.6-.6-3-1.4-4 0 1.6-.9 2.6-2 2.6 0 0 1.6-3.3-1.6-11.6Z"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  android: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.66-.38l-1.86 3.22a11.4 11.4 0 0 0-9.84 0L5.22 5.92a.38.38 0 0 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52ZM7 15.25A1.25 1.25 0 1 1 8.25 14 1.25 1.25 0 0 1 7 15.25Zm10 0A1.25 1.25 0 1 1 18.25 14 1.25 1.25 0 0 1 17 15.25Z"/></svg>',
  apple: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46a4.22 4.22 0 0 0-3.32-1.8c-1.4-.14-2.75.83-3.46.83-.72 0-1.82-.81-3-.79a4.44 4.44 0 0 0-3.74 2.28c-1.6 2.77-.41 6.86 1.14 9.1.76 1.1 1.66 2.33 2.84 2.29 1.14-.05 1.57-.74 2.95-.74s1.76.74 2.97.71c1.23-.02 2-1.11 2.75-2.21a9.7 9.7 0 0 0 1.25-2.57 3.97 3.97 0 0 1-2.34-3.64ZM14.1 5.86A3.96 3.96 0 0 0 15.03 3a4.05 4.05 0 0 0-2.62 1.36 3.8 3.8 0 0 0-.96 2.76 3.35 3.35 0 0 0 2.65-1.26Z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function hueOf(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) % 360;
  return h;
}
function initials(title) {
  return title.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}
/* Cover image with a colourful fallback if the file is missing */
function cover(game, { eager = false, cls = 'cover' } = {}) {
  return `<div class="${cls}" style="--h:${hueOf(game.title)}" data-initials="${escapeHtml(initials(game.title))}">
    <img src="${escapeHtml(imgSrc(game.image))}" alt="${cls === 'cover' ? escapeHtml(game.title) + ' cover art' : ''}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="this.parentElement.classList.add('no-img');this.remove()">
  </div>`;
}
function ratingChip(rating) {
  return `<span class="rating-chip" aria-label="Rated ${escapeHtml(rating)} out of 5">${icon.star}${escapeHtml(rating)}</span>`;
}
function stars(rating) {
  const pct = Math.max(0, Math.min(100, (parseFloat(rating) / 5) * 100));
  const row = icon.star.repeat(5);
  return `<span class="stars" aria-hidden="true"><span class="stars-base">${row}</span><span class="stars-fill" style="width:${pct}%">${row}</span></span>`;
}

/* ---------- Theme ---------- */
function setTheme(isLight) {
  document.documentElement.classList.toggle('light', isLight);
  document.documentElement.classList.toggle('dark', !isLight);
  document.getElementById('theme-icon').innerHTML = isLight ? icon.moon : icon.sun;
  document.querySelector('meta[name="theme-color"]').content = isLight ? '#f6f7fb' : '#0b1020';
  try { localStorage.setItem('color-theme', isLight ? 'light' : 'dark'); } catch {}
}
let savedTheme = null;
try { savedTheme = localStorage.getItem('color-theme'); } catch {}
setTheme(savedTheme === 'light');
document.getElementById('theme-toggle').addEventListener('click', () => setTheme(!document.documentElement.classList.contains('light')));

/* ---------- Cards ---------- */
function gameCard(game) {
  const title = escapeHtml(game.title);
  return `<a class="game-card" href="${gamePath(game)}" aria-label="${title}, rated ${escapeHtml(game.rating)}">
    <div class="card-media">${cover(game)}${ratingChip(game.rating)}</div>
    <div class="card-body">
      <h3>${title}</h3>
      <p>${escapeHtml(game.description)}</p>
      <span class="card-cta">View game ${icon.arrowRight}</span>
    </div>
  </a>`;
}
function featuredCard(game, index) {
  const title = escapeHtml(game.title);
  return `<a class="spotlight${index === 0 ? ' spotlight-main' : ''}" href="${gamePath(game)}">
    ${cover(game, { eager: true, cls: 'spotlight-bg' })}
    <div class="spotlight-shade"></div>
    <div class="spotlight-content">
      <span class="badge badge-hot">${icon.fire} Featured</span>
      <h3>${title}</h3>
      <p>${escapeHtml(game.description)}</p>
      <div class="spotlight-meta">
        <span class="spotlight-rating">${icon.star} ${escapeHtml(game.rating)}<small>/5</small></span>
        <span class="button button-light">View details ${icon.arrowRight}</span>
      </div>
    </div>
  </a>`;
}

/* ---------- Home ---------- */
function renderHome() {
  const featured = games.filter(g => g.featured);
  const library = games.filter(g => !g.featured);
  const avg = (games.reduce((s, g) => s + parseFloat(g.rating), 0) / games.length).toFixed(1);

  root.innerHTML = `
  <section class="hero">
    <div class="hero-glow" aria-hidden="true"></div>
    <div class="hero-content">
      <span class="eyebrow"><span class="dot"></span>${games.length} games in the library</span>
      <h1>Unlimited <span class="gradient-text">Full Games</span></h1>
      <p>Unlock and download your favorite mobile games in high speed.</p>
      <label class="search-box">
        <span class="search-icon">${icon.search}</span>
        <input id="searchInput" type="search" placeholder="Search by title or keyword…" autocomplete="off" aria-label="Search games">
        <kbd class="search-kbd" aria-hidden="true">/</kbd>
      </label>
      <div class="hero-stats">
        <div><strong>${games.length}</strong><span>Games</span></div>
        <div><strong>${avg}<em>★</em></strong><span>Avg. rating</span></div>
        <div><strong>2</strong><span>Platforms</span></div>
      </div>
    </div>
  </section>
  <main class="home-main">
    ${featured.length ? `<section id="featured" class="section">
      <div class="section-head"><h2 class="section-title"><span class="section-icon icon-fire">${icon.fire}</span>Featured</h2></div>
      <div class="spotlight-grid">${featured.map(featuredCard).join('')}</div>
    </section>` : ''}
    <section id="library" class="section">
      <div class="section-head">
        <h2 class="section-title"><span class="section-icon">${icon.grid}</span>All Library <span class="count-pill" id="countPill">${library.length}</span></h2>
        <div class="segmented" role="group" aria-label="Sort games">
          <button type="button" data-sort="popular" class="active" aria-pressed="true">Popular</button>
          <button type="button" data-sort="default" aria-pressed="false">Newest</button>
          <button type="button" data-sort="rating" aria-pressed="false">Top rated</button>
          <button type="button" data-sort="az" aria-pressed="false">A–Z</button>
        </div>
      </div>
      <div class="games-grid" id="gamesGrid"></div>
      <div class="empty-state hidden" id="emptyState">
        <div class="empty-icon">${icon.search}</div>
        <h3>No games found</h3>
        <p>Try another title or keyword.</p>
        <button type="button" class="button button-ghost" id="clearSearch">Clear search</button>
      </div>
    </section>
  </main>`;

  const grid = document.getElementById('gamesGrid');
  const search = document.getElementById('searchInput');
  const pill = document.getElementById('countPill');
  const empty = document.getElementById('emptyState');
  let sort = 'popular', rank = [];
  fetch('/api/rank').then(r => r.ok ? r.json() : null).then(d => { if (d && Array.isArray(d.order) && d.order.length) { rank = d.order; if (sort === 'popular') update(); } }).catch(() => {});
  search.value = params.get('q') || '';
  setPageSchema({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Mobile and PC games on GetPlay.one',
    itemListElement: games.map((game, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: game.title,
      url: `${siteUrl.slice(0, -1)}${gamePath(game)}`
    }))
  });

  function update() {
    const rawQuery = search.value.trim();
    const q = rawQuery.toLowerCase();
    let list = library.filter(g => !q || g.title.toLowerCase().includes(q) || g.description.toLowerCase().includes(q));
    if (sort === 'popular' && rank.length) {
      const pos = id => { const i = rank.indexOf(id); return i < 0 ? 1e6 : i; };
      list = [...list].sort((a, b) => pos(a.id) - pos(b.id));
    }
    if (sort === 'rating') list = [...list].sort((a, b) => b.rating - a.rating);
    if (sort === 'az') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    grid.innerHTML = list.map(gameCard).join('');
    pill.textContent = list.length;
    empty.classList.toggle('hidden', list.length > 0);
    const nextUrl = new URL(location.href);
    nextUrl.searchParams.delete('game');
    if (rawQuery) nextUrl.searchParams.set('q', rawQuery);
    else nextUrl.searchParams.delete('q');
    try { history.replaceState(null, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`); } catch {}
    updateSeo({
      title: rawQuery ? `Search results for ${rawQuery} | GetPlay.one` : homeTitle,
      description: rawQuery ? `Search GetPlay.one for ${rawQuery}. Explore game listings, ratings, and details in the mobile and PC games library.` : homeDescription
    });
  }
  search.addEventListener('input', update);
  document.querySelectorAll('.segmented button').forEach(btn => btn.addEventListener('click', () => {
    sort = btn.dataset.sort;
    document.querySelectorAll('.segmented button').forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', b === btn); });
    update();
  }));
  document.getElementById('clearSearch').addEventListener('click', () => { search.value = ''; update(); search.focus(); });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== search) { e.preventDefault(); search.focus(); }
    if (e.key === 'Escape' && document.activeElement === search) { search.value = ''; update(); }
  });
  search.addEventListener('focus', () => {
    if (search.getBoundingClientRect().top < 70) document.getElementById('library').scrollIntoView({ behavior: 'smooth' });
  }, { once: true });
  update();
}

/* ---------- Download / CPA locker ---------- */
function hasLink(game, platform) {
  return !!((game.dl && game.dl[platform]) || GP_CONFIG.hasFallback);
}
/* A/B test of the main button text: A = "Download for Android", B = "Get <game> free" */
function abVariant() {
  let v = '';
  try { v = localStorage.getItem('gp_v') || ''; } catch {}
  if (v !== 'A' && v !== 'B') {
    v = Math.random() < 0.5 ? 'A' : 'B';
    try { localStorage.setItem('gp_v', v); } catch {}
  }
  return v;
}
function detectOs() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return null;
}
function preloadLocker() {
  const c = GP_CONFIG;
  if (c.lockerEnabled === false || !c.lockerScriptUrl || document.querySelector('link[data-locker-preload]')) return;
  const l = document.createElement('link');
  l.rel = 'preload'; l.as = 'script'; l.href = c.lockerScriptUrl; l.dataset.lockerPreload = '1';
  document.head.appendChild(l);
}
/* Sends the visitor to the real file: through the CPA offer wall when enabled
   (the locker redirects to the game's link once the offer is completed). */
async function startUnlock(game, platform, retried) {
  if (!hasLink(game, platform)) throw new Error('no-link');
  // The server creates a one-time session; real download links never reach the browser.
  const r = await fetch('/api/unlock/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gameId: game.id, platform, v: abVariant() }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Could not start the download');
  const target = location.origin + d.url;
  const c = GP_CONFIG;
  if (c.lockerEnabled === false) { location.href = target; return; }
  if (!c.lockerScriptUrl) throw new Error('Offer locker is not configured');
  const name = c.lockerVar || 'CnLll_DXR_vjHUlc';
  const cfg = { it: Number(c.lockerIt) || c.lockerIt, key: c.lockerKey, redirect: target };
  let src = c.lockerScriptUrl;
  if (c.lockerSubField) { cfg[c.lockerSubField] = d.sid; src += (src.includes('?') ? '&' : '?') + encodeURIComponent(c.lockerSubField) + '=' + encodeURIComponent(d.sid); }
  window[name] = cfg;
  const fn = c.lockerFn || '_CJ';
  delete window[fn];
  document.querySelectorAll('script[data-locker]').forEach(s => s.remove());
  const s = document.createElement('script');
  s.src = src; s.dataset.locker = '1';
  s.onload = () => { try { window[fn](); } catch { lockerFailed(); } };
  s.onerror = () => { if (!retried) setTimeout(() => startUnlock(game, platform, true).catch(lockerFailed), 700); else lockerFailed(); };
  document.head.appendChild(s);
}
function lockerFailed() {
  const status = document.getElementById('offer-status');
  if (!status) return;
  status.textContent = 'The offer could not be opened. Turn off your ad blocker (or open this page in another browser), then tap "Unlock my download" again.';
  status.classList.remove('hidden');
}

/* ---------- Detail ---------- */
function renderDetail(game) {
  const title = escapeHtml(game.title);
  const related = games.filter(g => g.id !== game.id).sort((a, b) => b.rating - a.rating).slice(0, 4);

  root.innerHTML = `
  <section class="detail-hero" style="--h:${hueOf(game.title)}">
    <div class="detail-backdrop">${cover(game, { eager: true, cls: 'backdrop-img' })}</div>
    <div class="detail-hero-inner">
      <a class="back-link" href="/">${icon.arrowLeft} Back to library</a>
      <div class="detail-head">
        <div class="detail-thumb">${cover(game, { eager: true })}</div>
        <div class="detail-titles">
          ${game.featured ? `<span class="badge badge-hot">${icon.fire} Featured</span>` : ''}
          <h1>${title}</h1>
          <div class="detail-rating">${stars(game.rating)}<strong>${escapeHtml(game.rating)}</strong><span class="out-of">/ 5.0</span></div>
          <div class="chips"><span class="chip">${icon.android} Android</span><span class="chip">${icon.apple} iOS</span></div>
        </div>
      </div>
    </div>
  </section>

  <main class="detail-main">
    <div class="detail-layout">
      <aside class="download-panel card" aria-label="Download options">
        <div id="step-platform">
          <h2>Download options</h2>
          <p class="sub">Choose your device (we preselect it when we can detect it).</p>
          <div class="platforms">
            <button class="platform" data-os="android" type="button" aria-pressed="false"><span class="os-icon">${icon.android}</span><span>Android</span><span class="tick">${icon.check}</span></button>
            <button class="platform" data-os="ios" type="button" aria-pressed="false"><span class="os-icon">${icon.apple}</span><span>iOS</span><span class="tick">${icon.check}</span></button>
          </div>
          <button id="start-download" class="button button-primary button-block" disabled type="button">${icon.download} <span id="dl-label">Start download</span></button>
          <p class="hint" id="platform-hint">Select a platform to continue</p>
          <p class="trust">Free · No account needed · Android &amp; iOS</p>
        </div>
        <div id="step-loading" class="download-progress hidden" aria-live="polite">
          <div class="ring"><span id="loading-percent">0%</span></div>
          <h3 id="loading-status">Connecting…</h3>
          <div class="progress-track"><div id="progress-bar" class="progress-bar"></div></div>
        </div>
        <div id="step-ready" class="hidden unlock-card">
          <div class="unlock-head">
            <div class="unlock-thumb">${cover(game, { eager: true })}</div>
            <div><small>Your download is ready</small><strong>${title}</strong><span class="chip" id="unlock-os"></span></div>
          </div>
          <ol class="unlock-steps">
            <li class="done"><span>${icon.check}</span>Platform selected</li>
            <li class="active"><span>2</span>Complete one quick free offer to verify you are human</li>
            <li><span>3</span>Your download starts automatically</li>
          </ol>
          <button id="open-offer" class="button button-primary button-block pulse" type="button">${icon.download} Unlock my download</button>
          <p id="offer-status" class="offer-status hidden" role="status"></p>
          <p class="unlock-note">Offers are provided by our partners and may ask for details or include extra terms. Read them before you start.</p>
          <button id="try-again" class="button button-ghost button-block" type="button">${icon.arrowLeft} Back to options</button>
        </div>
      </aside>
    </div>

    <div id="sticky-cta" class="sticky-cta"><button class="button button-primary button-block" type="button">${icon.download} Download free</button></div>

    <section class="section related">
      <div class="section-head"><h2 class="section-title"><span class="section-icon">${icon.star}</span>You may also like</h2></div>
      <div class="games-grid related-grid">${related.map(gameCard).join('')}</div>
    </section>
  </main>`;

  let platform = null;
  const downloadButton = document.getElementById('start-download');
  const hint = document.getElementById('platform-hint');
  const dlLabel = document.getElementById('dl-label');
  const sticky = document.getElementById('sticky-cta');
  function choose(os) {
    platform = os;
    document.querySelectorAll('.platform').forEach(item => { const on = item.dataset.os === os; item.classList.toggle('selected', on); item.setAttribute('aria-pressed', on); });
    const name = os === 'ios' ? 'iOS' : 'Android';
    if (hasLink(game, os)) {
      downloadButton.disabled = false;
      sticky.classList.remove('unavail');
      dlLabel.textContent = abVariant() === 'B' ? 'Get ' + game.title + ' free' : 'Download for ' + name;
      hint.textContent = 'Selected: ' + name;
    } else {
      downloadButton.disabled = true;
      sticky.classList.add('unavail');
      dlLabel.textContent = 'Not available yet';
      hint.textContent = name + ' version is coming soon. Try the other platform or another game below.';
    }
  }
  document.querySelectorAll('.platform').forEach(button => button.addEventListener('click', () => choose(button.dataset.os)));
  const autoOs = detectOs();
  if (autoOs) choose(autoOs);
  preloadLocker();
  try { fetch('/api/ab/view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v: abVariant() }), keepalive: true }).catch(() => {}); } catch {}
  sticky.classList.toggle('unavail', downloadButton.disabled);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => sticky.classList.toggle('off', e.isIntersecting))).observe(downloadButton);
  sticky.querySelector('button').addEventListener('click', () => {
    if (!downloadButton.disabled) downloadButton.click();
    else document.querySelector('.download-panel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  downloadButton.addEventListener('click', () => {
    if (!platform) return;
    document.getElementById('step-platform').classList.add('hidden');
    sticky.classList.add('hidden');
    const loading = document.getElementById('step-loading');
    loading.classList.remove('hidden');
    const status = document.getElementById('loading-status');
    const bar = document.getElementById('progress-bar');
    const percent = document.getElementById('loading-percent');
    const ring = loading.querySelector('.ring');
    const duration = 2000;
    const startedAt = performance.now();
    const statusSteps = [
      [0, 'Connecting…'],
      [600, 'Preparing your download…'],
      [1200, 'Loading verification…'],
      [1700, 'Almost ready…']
    ];
    let lastStatus = -1;
    function animateProgress(now) {
      const elapsed = Math.min(now - startedAt, duration);
      const linear = elapsed / duration;
      const eased = 1 - Math.pow(1 - linear, 2.2);
      const value = Math.round(eased * 100);
      percent.textContent = `${value}%`;
      ring.style.setProperty('--p', value);
      bar.style.width = `${value}%`;
      let nextStatus = 0;
      for (let i = 1; i < statusSteps.length; i++) {
        if (elapsed >= statusSteps[i][0]) nextStatus = i;
      }
      if (nextStatus !== lastStatus && nextStatus >= 0) {
        status.textContent = statusSteps[nextStatus][1];
        lastStatus = nextStatus;
      }
      if (elapsed < duration) {
        requestAnimationFrame(animateProgress);
        return;
      }
      setTimeout(() => {
        loading.classList.add('hidden');
        showReady('');
        document.getElementById('unlock-os').innerHTML = platform === 'ios' ? icon.apple + ' iOS' : icon.android + ' Android';
        startUnlock(game, platform).catch(error => showReady(error.message === 'no-link' ? 'This download is not available yet. Please check back soon.' : error.message));
      }, 250);
    }
    status.textContent = statusSteps[0][1];
    requestAnimationFrame(animateProgress);
  });
  function showReady(message) {
    document.getElementById('step-ready').classList.remove('hidden');
    if (message) {
      const status = document.getElementById('offer-status');
      status.textContent = message;
      status.classList.remove('hidden');
    }
  }
  document.getElementById('open-offer').addEventListener('click', () => {
    const status = document.getElementById('offer-status');
    status.classList.add('hidden');
    startUnlock(game, platform).catch(error => {
      status.textContent = error.message === 'no-link' ? 'This download is not available yet. Please check back soon.' : (error.message || 'The offer could not be opened. Please try again.');
      status.classList.remove('hidden');
    });
  });
  document.getElementById('try-again').addEventListener('click', () => {
    document.getElementById('step-ready').classList.add('hidden');
    document.getElementById('step-platform').classList.remove('hidden');
    sticky.classList.remove('hidden');
    document.querySelectorAll('.platform').forEach(item => { item.classList.remove('selected'); item.setAttribute('aria-pressed', 'false'); });
    document.getElementById('progress-bar').style.width = '0';
    platform = null;
    downloadButton.disabled = true;
    dlLabel.textContent = 'Start download';
    hint.textContent = 'Select a platform to continue';
    if (autoOs) choose(autoOs);
  });
}

/* ---------- Router ---------- */
if (gameId) {
  const game = games.find(item => item.id === gameId);
  if (game) {
    const gameUrl = `${siteUrl.slice(0, -1)}${gamePath(game)}`;
    updateSeo({
      title: gameTitle(game),
      description: gameDescription(game),
      url: gameUrl,
      image: imgSrc(game.image)
    });
    setPageSchema({
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: game.title,
      description: game.description,
      image: new URL(imgSrc(game.image), siteUrl).href,
      url: gameUrl,
      gamePlatform: ['Android', 'iOS'],
      applicationCategory: 'Game',
      operatingSystem: 'Android, iOS'
    });
    renderDetail(game);
  }
  else {
    updateSeo({ title: 'Game not found | GetPlay.one', description: 'This game could not be found in the GetPlay.one library.' });
    root.innerHTML = `<main class="not-found"><div class="empty-icon">${icon.search}</div><h1>Game not found</h1><p>This game may have been removed from the library.</p><a class="button button-primary" href="/">${icon.arrowLeft} Back to library</a></main>`;
  }
} else {
  updateSeo({ title: homeTitle, description: homeDescription, image: games.length ? imgSrc((games.find(g => g.featured) || games[0]).image) : '' });
  renderHome();
}
