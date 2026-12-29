
const key='power-contacts-1798539324995'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(["./192.png","./512.png","./app.webmanifest","./coast.svg","./index.html","./assets/index-CPjhyhFO.js","./assets/index-hz6WL5Da.css"])))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('power-contacts-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(key).then(async c=>await c.match(e.request.mode==='navigate'?'./index.html':e.request)||fetch(e.request)))
}
