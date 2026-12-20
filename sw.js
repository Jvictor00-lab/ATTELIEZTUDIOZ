/**
 * Ateliê Service Worker
 * Caches app shell for offline use
 */

const CACHE_PREFIX = 'atelie-shell:' + self.registration.scope + ':';
const CACHE_NAME = CACHE_PREFIX + '7.0.4';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './js/appearance.js',
  './css/style.css',
  './css/cloud.css',
  './css/refinement.css',
  './css/connections.css',
  './css/welcome.css',
  './js/welcome.js',
  './js/profile.js',
  './js/profileCore.js',
  './css/profile.css',
  './js/release.js',
  './js/connections.js',
  './js/connectionCore.js',
  './js/cloud.js',
  './js/cloudCore.js',
  './css/studio.css',
  './css/appearance-studio.css',
  './css/studio-gallery.css',
  './js/app.js',
  './js/pagedGallery.js',
  './js/characters.js',
  './css/characters.css',
  './css/inspirations.css',
  './js/inspirations.js',
  './js/ideas.js',
  './js/planner.js',
  './js/fileManager.js',
  './js/resources.js',
  './css/resources.css',
  './css/file-manager.css',
  './css/planner.css',
  './css/ideas.css',
  './js/dashboard.js',
  './js/artistAssistant.js',
  './js/organizationAssistant.js',
  './js/assistantHistory.js',
  './js/artistAnalysis.js',
  './js/projectCenter.js',
  './js/ui.js',
  './js/store.js',
  './js/db.js',
  './js/backup.js',
  './js/backupCore.js',
  './js/library.js',
  './js/smartLibrary.js',
  './js/lightingView.js',
  './js/views/listView.js',
  './js/board.js',
  './js/colorLab.js',
  './js/paletteStudio.js',
  './js/colors.js',
  './js/comparator.js',
  './js/lighting.js',
  './js/quickCapture.js'
];

// Optional assets (icons) - cached if available
const OPTIONAL_ASSETS = [
  './icons/icon-72.png',
  './icons/icon-96.png',
  './icons/icon-128.png',
  './icons/icon-144.png',
  './icons/icon-152.png',
  './icons/icon-maskable.png',
  './icons/icon-384.png',
  './icons/icon-512.png'
];

// Install - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        console.log('[SW] Caching static assets');
        // Cache required assets (fail if any missing)
        await cache.addAll(STATIC_ASSETS.map(url => new Request(url, { credentials: 'same-origin', cache: 'reload' })));
        
        // Cache optional assets (ignore failures)
        const optionalPromises = OPTIONAL_ASSETS.map(async (url) => {
          try {
            await cache.add(new Request(url, { credentials: 'same-origin', cache: 'reload' }));
          } catch (e) {
            console.log('[SW] Optional asset not cached:', url);
          }
        });
        await Promise.allSettled(optionalPromises);
      })

  );
});

// Activate - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => {
              console.log('[SW] Deleting old cache:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Only serve known shell assets from this version's cache. Never cache API traffic.
const shellUrls = new Set([...STATIC_ASSETS, ...OPTIONAL_ASSETS].map(path => new URL(path, self.registration.scope).href));
const entryUrls = new Set(['./', './index.html'].map(path => new URL(path, self.registration.scope).href));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  // Navigation to the entry point with a query still belongs to this app shell.
  const entry = new URL(url.href); entry.search = ''; entry.hash = '';
  const isEntry = request.mode === 'navigate' && entryUrls.has(entry.href);
  if (!isEntry && !shellUrls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const key = isEntry ? new URL('./index.html', self.registration.scope).href : request;
    const cached = await cache.match(key);
    if (cached) return cached;
    // Optional assets may not have been available at installation; don't mix versions in cache.
    return fetch(request);
  })());
});

// Handle messages from clients
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
  
  if (event.data === 'getVersion') {
    event.ports[0]?.postMessage({ version: CACHE_NAME });
  }
});

// Background sync for offline actions (if supported)
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-backup') {
    event.waitUntil(syncBackup());
  }
});

async function syncBackup() {
  // Placeholder for background sync of user data
  console.log('[SW] Background sync triggered');
}

console.log('[SW] Service Worker loaded:', CACHE_NAME);