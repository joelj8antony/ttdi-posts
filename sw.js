/* Things To Do: notifications only. No caching, so the app always loads fresh. */
const API = 'https://ttd-ask.thingstodottdi.workers.dev';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const areaOf = () => caches.open('ttd-prefs').then(c => c.match('area')).then(r => r ? r.text() : 'ttdi').catch(() => 'ttdi');
self.addEventListener('push', e => e.waitUntil(
  areaOf().then(a => fetch(API + '/latest?a=' + encodeURIComponent(a), {cache: 'no-store'})).then(r => r.json()).catch(() => ({})).then(m =>
    self.registration.showNotification(String(m.title || 'Things To Do').slice(0, 80), {
      body: String(m.body || 'Something new is in the guide.').slice(0, 180), icon: 'assets/icon-192.png', badge: 'assets/icon-192.png',
      tag: 'ttd', data: {url: typeof m.url === 'string' && m.url.startsWith('#/') ? m.url : '#/news'}}))));
self.addEventListener('notificationclick', e => { e.notification.close();
  const url = new URL('./' + e.notification.data.url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    const c = list.find(x => x.url.startsWith(self.registration.scope));
    return c ? c.navigate(url).then(x => x && x.focus()).catch(() => c.focus()) : self.clients.openWindow(url); })); });
