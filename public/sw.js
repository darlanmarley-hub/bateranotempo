// Service Worker for Batera no Tempo PWA
const CACHE_NAME = 'batera-cache-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Let browser handle requests, fallback to network
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
