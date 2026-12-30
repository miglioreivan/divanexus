const base = new URL(self.registration.scope).pathname;
const prefix = 'divanexus-offline-' + base + '-';
const version = prefix + '2';
const offline = base + 'offline.html';
self.addEventListener('install', event => {
    event.waitUntil(caches.open(version).then(cache => cache.addAll([offline, base + 'divanexus.svg'])));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith(prefix) && key !== version)
        .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
    if (request.mode === 'navigate' || new URL(request.url).pathname === base + 'divanexus.svg') {
        event.respondWith(fetch(request).catch(async () => {
            const cache = await caches.open(version);
            return await cache.match(request.mode === 'navigate' ? offline : base + 'divanexus.svg') || Response.error();
        }));
    }
});
self.addEventListener('push', event => {
    const data = event.data?.json()?.data;
    if (!data?.key || !data?.body) return;
    event.waitUntil(self.registration.showNotification('divanexus · Università', {
        body: data.body, tag: data.key, icon: base + 'icon-192.png'
    }));
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow(base + 'university/'));
});
