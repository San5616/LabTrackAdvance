// LabTrack Pro — Service Worker (Offline PWA + Always-Fresh Network Sync)
const CACHE_NAME = 'labtrack-pro-v6.0';
const STATIC_ASSETS = [
  './',
  './index.html',
  './config.js',
  './data.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  // Never intercept Firebase, Cloudinary, Google Apps Script, or non-GET requests
  if (
    event.request.method !== 'GET' ||
    url.includes('firebaseio.com') ||
    url.includes('firebaseapp.com') ||
    url.includes('googleapis.com') ||
    url.includes('cloudinary.com') ||
    url.includes('script.google.com') ||
    url.includes('qrserver.com')
  ) {
    return;
  }

  // Network-first for app shell so GitHub updates load immediately; fallback to cache offline
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});
