
const key='power-contacts-1798630320060'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(["./192.png","./512.png","./Geist-LICENSE.txt","./app.webmanifest","./index.html","./mark.svg","./assets/geist-cyrillic-ext-wght-normal-BOzIcAHo.woff2","./assets/geist-cyrillic-wght-normal-zH2VbvRe.woff2","./assets/geist-extra-wght-normal-sR1lNtJs.woff2","./assets/geist-latin-ext-wght-normal-uV_q8Aq_.woff2","./assets/geist-latin-wght-normal-vyGq5Bj8.woff2","./assets/geist-vietnamese-wght-normal-B4mEViZ6.woff2","./assets/index-8IcYYlAz.js","./assets/index-BAMcL8z9.css"].map(url=>new Request(url,{cache:'reload'})))))
self.onmessage=e=>{if(e.data==='APPLY_UPDATE')e.waitUntil(self.skipWaiting())}
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('power-contacts-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(key).then(async c=>await c.match(e.request.mode==='navigate'?'./index.html':e.request)||fetch(e.request)))
}
