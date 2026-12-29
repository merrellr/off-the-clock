// Off the Clock offline support. Keeps the games, fonts and sign-in code on the device, so the site opens
// and plays with no connection. The page itself is always fetched fresh when there is a connection, so
// updates arrive straight away; the copy kept here is only for when there isn't one. Scores, boards and
// accounts (Firestore, sign-in) are never touched here: Firebase keeps its own offline copy and sends
// what was played offline when the connection comes back.
const CACHE = "otc-v1";
const FB = "https://www.gstatic.com/firebasejs/10.13.0/";
const FONTS = "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Figtree:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap";
const CORE = ["./", "manifest.webmanifest", "images/icons/favicon.svg", "images/icons/favicon-32.png", "images/icons/apple-touch-icon.png", "images/icons/icon-192.png", "images/icons/icon-512.png", "images/icons/icon-512-maskable.png"];
const EXTRA = ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map(f => FB + f);

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    // best effort: the sign-in code, the font stylesheet and the font files it names
    await Promise.all(EXTRA.map(u => c.add(new Request(u, {mode:"cors"})).catch(() => {})));
    try {
      const css = await fetch(FONTS, {mode:"cors"});
      if (css.ok){
        const text = await css.clone().text(); await c.put(FONTS, css);
        const files = [...text.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]);
        await Promise.all(files.map(u => c.add(new Request(u, {mode:"cors"})).catch(() => {})));
      }
    } catch(err){}
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// the page: from the network when it answers within a few seconds, otherwise the copy kept here
async function page(req){
  const c = await caches.open(CACHE);
  const net = fetch(req).then(res => { if (res.ok) c.put("./", res.clone()); return res; });
  net.catch(() => {});
  const slow = new Promise(r => setTimeout(r, 4000));
  try {
    const res = await Promise.race([net, slow.then(() => { throw new Error("slow"); })]);
    return res;
  } catch(err){
    const kept = await c.match("./");
    if (kept) return kept;
    return net;
  }
}

// files that never change at their address (the sign-in code is versioned, fonts are fixed): kept copy first
async function kept(req){
  const c = await caches.open(CACHE), hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") c.put(req, res.clone());
  return res;
}

// the site's own small files: the kept copy straight away, refreshed in the background
async function fresh(req){
  const c = await caches.open(CACHE), hit = await c.match(req, {ignoreSearch:true});
  const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}

self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate" && url.origin === location.origin) return e.respondWith(page(req));
  if (url.href.startsWith(FB) || url.hostname === "fonts.gstatic.com" || url.href.startsWith("https://fonts.googleapis.com/css2")) return e.respondWith(kept(req));
  if (url.origin === location.origin && /\.(png|svg|webmanifest|ico)$/.test(url.pathname)) return e.respondWith(fresh(req));
  // versioned scripts (chess.js?v=1): a new version has a new address, so the kept copy is always right
  if (url.origin === location.origin && /\.js$/.test(url.pathname) && url.search) return e.respondWith(kept(req));
});
