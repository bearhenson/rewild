const CACHE = 'rewild-v5';
const ASSETS = ['./', './index.html', './style.css', './app.js', './engine.js', './art.js', './audio.js', './icon.svg', './assets/wordmark.svg', './assets/creek.svg', './assets/audio/creek.wav', './assets/audio/match.wav', './chapters.js', './levels.js', './progress.js', './assets/alpine.svg', './assets/forest.svg', './assets/river.svg', './assets/coast.svg', './assets/audio/alpine-music.wav', './assets/audio/forest-music.wav', './assets/audio/river-music.wav', './assets/audio/coast-music.wav', './assets/audio/alpine.wav', './assets/audio/forest.wav', './assets/audio/coast.wav'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('rewild-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
