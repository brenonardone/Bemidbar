// Devarim: abre sem internet. Rede primeiro (sempre a versão nova); sem conexão, a cópia guardada.
// Os sermões não passam por aqui: ficam no IndexedDB do aparelho.
const CACHE = "devarim-v2";
const BASE = new URL("./", self.location).href;
const CASCA = ["./", "index.html", "manifest.webmanifest", "icones/icone-192.png", "icones/icone-512.png", "icones/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CASCA.map((u) => new URL(u, BASE).href))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("devarim-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
async function rede(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch {
    return (await c.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? await c.match(new URL("index.html", BASE).href) : undefined) ||
      new Response("Sem conexão.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
async function guardadaPrimeiro(req) {
  const c = await caches.open(CACHE);
  const g = await c.match(req);
  const nova = fetch(req).then((r) => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }).catch(() => g);
  return g || nova;
}
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "api.github.com") return; // a sincronização fala direto com o GitHub, sem cópia
  if (url.href.startsWith(BASE)) e.respondWith(rede(req));
  else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") e.respondWith(guardadaPrimeiro(req));
});
