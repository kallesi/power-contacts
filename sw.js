
const key='power-contacts-1798544777766'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(["./192.png","./512.png","./app.webmanifest","./index.html","./mark.svg","./assets/index-DCf170Ii.js","./assets/index-DL3gcQpM.css"].map(url=>new Request(url,{cache:'reload'})))))
self.onmessage=e=>{if(e.data==='APPLY_UPDATE')e.waitUntil(self.skipWaiting())}
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('power-contacts-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(key).then(async c=>await c.match(e.request.mode==='navigate'?'./index.html':e.request)||fetch(e.request)))
}
