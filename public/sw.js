const version = 'divanexus-offline-1';
const offline = '/offline.html';
self.addEventListener('install', event => {
    event.waitUntil(caches.open(version).then(cache => cache.addAll([offline, '/divanexus.svg'])));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith('divanexus-offline-') && key !== version)
        .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
    if (request.mode === 'navigate' || new URL(request.url).pathname === '/divanexus.svg') {
        event.respondWith(fetch(request).catch(async () => {
            const cache = await caches.open(version);
            return await cache.match(request.mode === 'navigate' ? offline : '/divanexus.svg') || Response.error();
        }));
    }
});
self.addEventListener('push', event => {
    const data = event.data?.json()?.data;
    if (!data?.key || !data?.body) return;
    event.waitUntil(self.registration.showNotification('divanexus · Università', {
        body: data.body, tag: data.key, icon: '/icon-192.png'
    }));
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow('/university'));
});
