// SLT.TPI At A Glance - Service Worker
const CACHE_NAME = 'slt-tpi-v6';
const ASSETS = [
  '/SLT-TPI-AT-A-GLANCE/',
  '/SLT-TPI-AT-A-GLANCE/index.html',
  '/SLT-TPI-AT-A-GLANCE/pages/notes.html',
  '/SLT-TPI-AT-A-GLANCE/pages/past-questions.html',
  '/SLT-TPI-AT-A-GLANCE/pages/report-books.html',
  '/SLT-TPI-AT-A-GLANCE/pages/course-outline.html',
  '/SLT-TPI-AT-A-GLANCE/pages/gp-calculator.html',
  '/SLT-TPI-AT-A-GLANCE/pages/prosper-ai.html',
  '/SLT-TPI-AT-A-GLANCE/pages/admin.html',
  '/SLT-TPI-AT-A-GLANCE/pages/about.html',
  '/SLT-TPI-AT-A-GLANCE/pages/brochure.html',
  '/SLT-TPI-AT-A-GLANCE/pages/timetable.html',
  '/SLT-TPI-AT-A-GLANCE/pages/advertise.html',
  '/SLT-TPI-AT-A-GLANCE/pages/study-zone.html',
  '/SLT-TPI-AT-A-GLANCE/Icon/icon-192.png',
  '/SLT-TPI-AT-A-GLANCE/Icon/icon-512.png',
  '/SLT-TPI-AT-A-GLANCE/manifest.json',
  '/SLT-TPI-AT-A-GLANCE/ad-player.js'
];

const FALLBACK = '/SLT-TPI-AT-A-GLANCE/index.html';
const HOME_PATHS = ['/SLT-TPI-AT-A-GLANCE/', '/SLT-TPI-AT-A-GLANCE/index.html'];

// Non-page files (scripts, images): wait this long, then use the saved copy
const NET_TIMEOUT = 4000;

// Google Fonts must never block the app from opening
const FONT_TIMEOUT = 800;

// Background refresh of saved pages runs at most once per this gap
const REFRESH_GAP = 10 * 60 * 1000;
const LAST_KEY = self.registration.scope + '__lastrefresh__';

// "This page was just updated" bar. Added to a page by this file,
// so no page has to be edited. It hides itself after a few seconds.
const BAR_HTML =
  '<style>@keyframes sltUpd{0%{opacity:0;transform:translate(-50%,12px)}10%{opacity:1;transform:translate(-50%,0)}85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0;transform:translate(-50%,0);visibility:hidden}}</style>' +
  '<div style="position:fixed;left:50%;bottom:18px;transform:translate(-50%,0);z-index:2147483647;background:#161616;color:#F0EDE6;border:1px solid #E8650A;border-radius:10px;padding:10px 16px;font:600 13px/1.3 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.5);pointer-events:none;animation:sltUpd 4.5s ease forwards;">This page was just updated</div>';

// Loading skeleton for the home page. Added by this file, so index.html
// does not need editing. It fades out when the page is ready.
const SKELETON =
  '<style id="slt-sk-css">#slt-sk{position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483646;background:#080808;overflow:hidden;transition:opacity .3s ease}' +
  '#slt-sk .b{background:linear-gradient(90deg,#161616 25%,#242424 40%,#161616 60%);background-size:300% 100%;animation:sltSh 1.3s ease-in-out infinite;border-radius:10px}' +
  '@keyframes sltSh{0%{background-position:100% 0}100%{background-position:0 0}}</style>' +
  '<div id="slt-sk" aria-hidden="true">' +
  '<div style="height:56px;display:flex;align-items:center;gap:12px;padding:0 16px;border-bottom:1px solid #222"><div class="b" style="width:36px;height:36px"></div><div class="b" style="width:140px;height:18px"></div></div>' +
  '<div style="padding:16px">' +
  '<div class="b" style="height:190px;border-radius:14px"></div>' +
  '<div class="b" style="height:22px;width:70%;margin-top:20px"></div>' +
  '<div class="b" style="height:14px;width:92%;margin-top:12px"></div>' +
  '<div class="b" style="height:14px;width:60%;margin-top:8px"></div>' +
  '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:22px">' +
  '<div class="b" style="height:100px"></div><div class="b" style="height:100px"></div><div class="b" style="height:100px"></div><div class="b" style="height:100px"></div></div>' +
  '<div style="text-align:center;margin-top:22px;font:600 12px/1 system-ui,sans-serif;color:#E8650A;letter-spacing:.08em">LOADING SLT.TPI...</div>' +
  '</div></div>' +
  '<script>(function(){var s=document.getElementById("slt-sk");function h(){if(!s)return;var x=s;s=null;x.style.opacity="0";setTimeout(function(){x.remove()},350)}document.addEventListener("DOMContentLoaded",h);setTimeout(h,6000)})();</script>';

function inject(html) {
  var i = html.search(/<\/body>/i);
  return i < 0 ? html + BAR_HTML : html.slice(0, i) + BAR_HTML + html.slice(i);
}

// Put the skeleton right after the apple-touch-icon line near the top of
// the page, so it shows before the big styles and images are processed
function addSkeleton(html) {
  var m = html.match(/<link rel="apple-touch-icon"[^>]*>/i);
  if (!m) return html;
  var i = m.index + m[0].length;
  return html.slice(0, i) + SKELETON + html.slice(i);
}

// Same page without the ?level=nd1 part, so there is one saved copy per page
function normUrl(url) {
  var u = new URL(url);
  u.search = '';
  u.hash = '';
  return u.href;
}

function isHome(url) {
  return HOME_PATHS.indexOf(new URL(url).pathname) >= 0;
}

// A small marker saved when a page changed in the background,
// so the bar can show the next time the student opens that page
function markKey(url) {
  return new Request(self.registration.scope + '__updated__?u=' + encodeURIComponent(normUrl(url)));
}

// Install: cache all assets
self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting(); // activate immediately
});

// Activate: delete old caches
self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k){ return k !== CACHE_NAME; })
            .map(function(k){ return caches.delete(k); })
      );
    }).then(registerPeriodic)
  );
  self.clients.claim(); // take control of all open tabs immediately
});

// Android bonus: lets Chrome refresh saved pages now and then while the app is closed
function registerPeriodic() {
  try {
    if (self.registration.periodicSync) {
      return self.registration.periodicSync.register('slt-refresh', { minInterval: 12 * 60 * 60 * 1000 }).catch(function(){});
    }
  } catch (err) {}
}

self.addEventListener('periodicsync', function(e) {
  if (e.tag === 'slt-refresh') e.waitUntil(refreshAll());
});

// A fetch that gives up after a while, used for background work
function fetchWithTimeout(url, ms) {
  var ctrl = new AbortController();
  var t = setTimeout(function(){ ctrl.abort(); }, ms);
  return fetch(url, { cache: 'no-cache', signal: ctrl.signal }).then(
    function(r){ clearTimeout(t); return r; },
    function(err){ clearTimeout(t); throw err; }
  );
}

// Re-download every saved page in the background so offline copies stay current.
// If a saved page changed, leave a marker so the "updated" bar shows once.
async function refreshAll() {
  var cache = await caches.open(CACHE_NAME);
  await cache.put(LAST_KEY, new Response(String(Date.now())));
  registerPeriodic();
  var origin = self.location.origin;
  var urls = new Set(ASSETS.map(function(a){ return new URL(a, origin).href; }));
  (await cache.keys()).forEach(function(r) {
    if (r.url.indexOf(origin) === 0 && r.url.indexOf('/__') < 0) urls.add(r.url);
  });
  await Promise.all(Array.from(urls).map(async function(u) {
    try {
      var res = await fetchWithTimeout(u, 20000);
      if (!res.ok) return;
      var ct = res.headers.get('content-type') || '';
      if (ct.indexOf('text/html') >= 0) {
        var old = await cache.match(u);
        if (old) {
          var texts = await Promise.all([old.text(), res.clone().text()]);
          if (texts[0] !== texts[1]) await cache.put(markKey(u), new Response('1'));
        }
      }
      await cache.put(u, res);
    } catch (err) {}
  }));
}

async function maybeRefresh() {
  var cache = await caches.open(CACHE_NAME);
  var last = await cache.match(LAST_KEY);
  if (last) {
    var t = parseInt(await last.text(), 10);
    if (Date.now() - t < REFRESH_GAP) return;
  }
  await refreshAll();
}

// ---------- Opening a page (navigation) ----------

// Give the saved page straight away. Adds the loading skeleton on the home
// page and the "updated" bar when an earlier visit found a change.
async function serveCached(cached, req, cache) {
  var home = isHome(req.url);
  var key = markKey(req.url);
  var marked = await cache.match(key);
  if (!home && !marked) return cached;

  var text = await cached.text();
  if (marked) {
    await cache.delete(key);
    text = inject(text);
  }
  if (home) text = addSkeleton(text);

  var h = new Headers(cached.headers);
  h.delete('content-encoding');
  h.delete('content-length');
  h.set('content-type', 'text/html; charset=utf-8');
  return new Response(text, { status: 200, headers: h });
}

// After the page is already showing, quietly get the newest version.
// If it changed, leave a marker so the bar shows on the next open.
async function updatePage(req) {
  try {
    var cache = await caches.open(CACHE_NAME);
    var url = normUrl(req.url);
    var old = await cache.match(url);
    var res = await fetchWithTimeout(url, 20000);
    if (!res.ok) return;
    var ct = res.headers.get('content-type') || '';
    if (ct.indexOf('text/html') < 0) return;
    if (old) {
      var texts = await Promise.all([old.text(), res.clone().text()]);
      if (texts[0] !== texts[1]) await cache.put(markKey(url), new Response('1'));
    }
    await cache.put(url, res);
  } catch (err) {}
}

async function handleNav(e) {
  var req = e.request;
  var cache = await caches.open(CACHE_NAME);
  var cached = await cache.match(req, { ignoreSearch: true });
  if (cached) {
    e.waitUntil(updatePage(req));
    return serveCached(cached, req, cache);
  }
  // Not saved yet: use the network, and fall back to the home page
  return handle(e);
}

// ---------- Everything else (scripts, images, data) ----------

// Get a file from the network. The response is handed back right away and
// the saved copy is updated in the background.
async function fromNetwork(e) {
  var req = e.request;
  var net = await fetch(req);
  if (!(net.ok || net.type === 'opaque')) return net;

  var sameOrigin = req.url.indexOf(self.location.origin) === 0;
  var isPage = sameOrigin && net.ok && req.destination === 'document' &&
    (net.headers.get('content-type') || '').indexOf('text/html') >= 0;

  var forCache = net.clone();
  var forCompare = isPage ? net.clone() : null;

  var bg = (async function() {
    try {
      var cache = await caches.open(CACHE_NAME);
      var changed = false;
      if (isPage) {
        var old = await cache.match(req);
        if (old) {
          var texts = await Promise.all([old.text(), forCompare.text()]);
          changed = texts[0] !== texts[1];
        }
      }
      await cache.put(req, forCache);
      if (changed) await cache.put(markKey(req.url), new Response('1'));
    } catch (err) {}
  })();
  try { e.waitUntil(bg); } catch (err) {}

  return net;
}

// Network first, but never wait longer than NET_TIMEOUT when a saved copy exists
async function handle(e) {
  var req = e.request;
  var cache = await caches.open(CACHE_NAME);
  var cached = await cache.match(req);
  var netP = fromNetwork(e);

  if (!cached) {
    try {
      return await netP;
    } catch (err) {
      // Offline and nothing saved for this one
      return (await cache.match(FALLBACK)) || Response.error();
    }
  }

  var timer;
  var timeout = new Promise(function(resolve) {
    timer = setTimeout(function(){ resolve(cached); }, NET_TIMEOUT);
  });
  var safeNet = netP.catch(function(){ return cached; });
  var res = await Promise.race([safeNet, timeout]);
  clearTimeout(timer);
  return res;
}

// ---------- Google Fonts ----------
// The page has an @import for Google Fonts that blocks the page from showing
// until it loads. Use the saved font if we have it. Otherwise give the network
// a short time, then send an empty stylesheet so the page opens right away.
// The real fonts keep downloading and are saved for next time.
function fontFallback(req) {
  if (req.url.indexOf('fonts.googleapis.com') >= 0) {
    return new Response('/* fonts not available yet */', {
      status: 200,
      headers: { 'Content-Type': 'text/css' }
    });
  }
  return Response.error();
}

async function handleFont(req) {
  var cache = await caches.open(CACHE_NAME);
  var cached = await cache.match(req);
  if (cached) return cached;

  var netP = fetch(req).then(function(res) {
    if (res.ok || res.type === 'opaque') {
      cache.put(req, res.clone()).catch(function(){});
    }
    return res;
  });

  // Font files do not block the page, so no waiting limit needed
  if (req.url.indexOf('fonts.googleapis.com') < 0) return netP;

  var netSafe = netP.catch(function(){ return fontFallback(req); });
  var timer;
  var timeout = new Promise(function(resolve) {
    timer = setTimeout(function(){ resolve(fontFallback(req)); }, FONT_TIMEOUT);
  });
  var res = await Promise.race([netSafe, timeout]);
  clearTimeout(timer);
  return res;
}

// ---------- Fetch ----------
self.addEventListener('fetch', function(e) {
  // Only handle GET requests
  if (e.request.method !== 'GET') return;

  // Google Fonts get their own safe handling
  var host = '';
  try { host = new URL(e.request.url).hostname; } catch (err) {}
  if (host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com') {
    e.respondWith(handleFont(e.request));
    return;
  }

  // Leave audio/video range requests alone
  if (e.request.headers.has('range')) return;

  if (e.request.mode === 'navigate') {
    var p = handleNav(e);
    e.respondWith(p);
    // Quietly refresh the other saved pages a few seconds after opening,
    // so it does not compete with the page that is loading
    e.waitUntil(
      p.then(function(){ return new Promise(function(r){ setTimeout(r, 6000); }); })
       .then(maybeRefresh)
       .catch(function(){})
    );
    return;
  }

  e.respondWith(handle(e));
});
