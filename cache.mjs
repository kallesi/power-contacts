import { readdirSync, writeFileSync } from "node:fs";
const assets = readdirSync("dist", { recursive: true })
  .filter((x) => x.includes(".") && x !== "sw.js")
  .map((x) => "./" + x);
writeFileSync(
  "dist/sw.js",
  `
const key='power-contacts-${Date.now()}'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(${JSON.stringify(assets)}.map(url=>new Request(url,{cache:'reload'})))))
self.onmessage=e=>{if(e.data==='APPLY_UPDATE')e.waitUntil(self.skipWaiting())}
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('power-contacts-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(key).then(async c=>await c.match(e.request.mode==='navigate'?'./index.html':e.request)||fetch(e.request)))
}
`,
);
writeFileSync("dist/.nojekyll", "");
