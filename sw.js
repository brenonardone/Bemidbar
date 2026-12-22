// Bemidbar: aplicativo que funciona sem internet.
// Páginas: primeiro a rede (sempre o conteúdo mais novo); sem conexão, a cópia guardada.
// Fontes: a cópia guardada na hora, atualizada por trás.
const CACHE = "bemidbar-v1";
const BASE = new URL("./", self.location).href;
const CASCA = ["./", "index.html", "manifest.webmanifest", "icones/icone-192.png", "icones/icone-512.png", "icones/apple-touch-icon.png"];
const PAINEIS = ["pentateuco", "historicos", "poeticos", "profetas", "evangelhos", "cartas", "personagens", "livros", "anotacoes"].map((p) => `app/dist/${p}.html`);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CASCA.map((u) => new URL(u, BASE).href))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("bemidbar-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function rede(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch {
    const guardada = (await c.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? await c.match(new URL("index.html", BASE).href) : undefined);
    return guardada || new Response("Sem conexão e esta página ainda não foi guardada no aparelho.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
async function guardadaPrimeiro(req) {
  const c = await caches.open(CACHE);
  const guardada = await c.match(req);
  const nova = fetch(req).then((r) => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }).catch(() => guardada);
  return guardada || nova;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.href.startsWith(BASE)) e.respondWith(rede(req));
  else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") e.respondWith(guardadaPrimeiro(req));
});

// "Guardar tudo para ler sem internet": baixa os 9 painéis e conta o progresso
self.addEventListener("message", async (e) => {
  if (e.data !== "guardar-tudo") return;
  const c = await caches.open(CACHE);
  let feitos = 0;
  for (const p of PAINEIS) {
    try {
      const u = new URL(p, BASE).href;
      const r = await fetch(u, { cache: "no-cache" });
      if (r.ok) await c.put(u, r);
    } catch {
      /* segue para o próximo */
    }
    feitos++;
    e.source?.postMessage({ tipo: "progresso", feitos, total: PAINEIS.length });
  }
});
