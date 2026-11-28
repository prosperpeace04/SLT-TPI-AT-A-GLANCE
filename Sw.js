// SLT.TPI At A Glance - Service Worker
const CACHE_NAME = 'slt-tpi-v4';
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

// FIX: if the network does not answer in this time and a saved copy exists,
// show the saved copy instead of waiting. This stops the app from hanging
// when data is on but the connection is weak or stalled.
const NET_TIMEOUT = 4000;

// Background refresh of saved pages runs at most once per this gap
const REFRESH_GAP = 10 * 60 * 1000;
const LAST_KEY = self.registration.scope + '__lastrefresh__';

// "This page was just updated" bar. Added to a page by this file,
// so no page has to be edited. It hides itself after a few seconds.
const BAR_HTML =
  '<style>@keyframes sltUpd{0%{opacity:0;transform:translate(-50%,12px)}10%{opacity:1;transform:translate(-50%,0)}85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0;transform:translate(-50%,0);visibility:hidden}}</style>' +
  '<div style="position:fixed;left:50%;bottom:18px;transform:translate(-50%,0);z-index:2147483647;background:#161616;color:#F0EDE6;border:1px solid #E8650A;border-radius:10px;padding:10px 16px;font:600 13px/1.3 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.5);pointer-events:none;animation:sltUpd 4.5s ease forwards;">This page was just updated</div>';

function inject(html) {
  var i = html.search(/<\/body>/i);
  return i < 0 ? html + BAR_HTML : html.slice(0, i) + BAR_HTML + html.slice(i);
}

// A small marker saved when a page changed in the background,
// so the bar can show the next time the student opens that page
function markKey(url) {
  return new Request(self.registration.scope + '__updated__?u=' + encodeURIComponent(url));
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

// A
