// Salmos: tabela dos 150 salmos, leitura do estudo de cada um, pregadores, apresentação e PDF.
// Os estudos chegam prontos (HTML) em window.__SALMOS, gerados pelo scripts/build.ts.
import "./styles.css";
import { apresentar } from "./apresentacao.ts";

type Estudo = {
  n: number; titulo: string; genero: string; livro: string; autores: string[];
  atualizado: string; videosLidos: number | null; videosUsados: number | null;
  html: string; secoes: { id: string; titulo: string }[]; texto: string;
};
declare global { interface Window { __SALMOS?: Estudo[] } }

const ESTUDOS: Estudo[] = (window.__SALMOS ?? []).slice().sort((a, b) => a.n - b.n);
const POR_N = new Map(ESTUDOS.map((e) => [e.n, e]));
const LIVROS = [
  { id: "I", de: 1, ate: 41 }, { id: "II", de: 42, ate: 72 }, { id: "III", de: 73, ate: 89 },
  { id: "IV", de: 90, ate: 106 }, { id: "V", de: 107, ate: 150 },
];
const livroDe = (n: number) => LIVROS.find((l) => n >= l.de && n <= l.ate)!.id;
const app = document.getElementById("app")!;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const data = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join("/") : iso);
const ICONE = {
  play: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 5v14l11-7z"/></svg>',
  pdf: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>',
  busca: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></svg>',
  voltar: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
};

// ---------------------------------------------------------------- moldura
function moldura(atual: "salmos" | "pregadores", conteudo: string): string {
  const item = (id: string, href: string, rotulo: string) =>
    `<a href="${href}"${atual === id ? ' aria-current="page"' : ""}>${rotulo}</a>`;
  return `
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <header class="topo"><div class="faixa">
    <a class="marca" href="#/"><span class="he" lang="he">תְּהִלִּים</span><b>Salmos</b></a>
    <nav aria-label="Seções">${item("salmos", "#/", "Os 150 salmos")}${item("pregadores", "#/pregadores", "Pregadores")}</nav>
    <span class="sp"></span>
    <a class="externo" href="../">Bemidbar ↗</a>
  </div></header>
  <main id="conteudo" tabindex="-1">${conteudo}</main>`;
}

// ---------------------------------------------------------------- início: os 150 salmos
const filtro = { busca: "", livro: "", genero: "", so: false };

function inicio(): void {
  const generos = [...new Set(ESTUDOS.map((e) => e.genero).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt"));
  const autores = new Set(ESTUDOS.flatMap((e) => e.autores));
  app.innerHTML = moldura("salmos", `
  <div class="faixa">
    <section class="cabeca">
      <h1>Salmos</h1>
      <p class="lead">O estudo completo de cada salmo, compilado de sermões e estudos de autores reformados.</p>
      <dl class="numeros">
        <div><dt>Salmos estudados</dt><dd>${ESTUDOS.length} <span>de 150</span></dd></div>
        <div><dt>Pregadores</dt><dd>${autores.size}</dd></div>
        <div><dt>Vídeos lidos</dt><dd>${ESTUDOS.reduce((s, e) => s + (e.videosLidos ?? 0), 0)}</dd></div>
      </dl>
    </section>
    <div class="controles" role="search">
      <label class="busca">${ICONE.busca}<span class="vh">Buscar</span>
        <input id="busca" type="search" placeholder="Buscar salmo, tema, pregador…  ( / )" value="${esc(filtro.busca)}" autocomplete="off"></label>
      <label><span class="vh">Livro do Saltério</span><select id="livro">
        <option value="">Todos os livros</option>
        ${LIVROS.map((l) => `<option value="${l.id}"${filtro.livro === l.id ? " selected" : ""}>Livro ${l.id} (${l.de}–${l.ate})</option>`).join("")}
      </select></label>
      <label><span class="vh">Gênero</span><select id="genero"${generos.length ? "" : " disabled"}>
        <option value="">Todos os gêneros</option>
        ${generos.map((g) => `<option${filtro.genero === g ? " selected" : ""}>${esc(g)}</option>`).join("")}
      </select></label>
      <label class="check"><input id="so" type="checkbox"${filtro.so ? " checked" : ""}> Só com estudo</label>
    </div>
    <p class="mudo pequeno" id="contagem" aria-live="polite"></p>
    <div class="tabela-wrap"><table class="lista">
      <thead><tr><th class="num">#</th><th>Estudo</th><th>Gênero</th><th>Livro</th><th>Pregadores</th><th>Atualizado</th></tr></thead>
      <tbody id="linhas"></tbody>
    </table></div>
    ${ESTUDOS.length ? "" : `<p class="vazio">Ainda não há estudos. Mande um <code>salmo_NNN.json</code> na conversa com o Claude Code e o estudo aparece aqui.</p>`}
  </div>`);

  const desenhar = () => {
    const q = simples(filtro.busca.trim());
    const linhas: string[] = [];
    let mostrados = 0;
    for (let n = 1; n <= 150; n++) {
      const e = POR_N.get(n);
      if (filtro.so && !e) continue;
      if (filtro.livro && livroDe(n) !== filtro.livro) continue;
      if (filtro.genero && e?.genero !== filtro.genero) continue;
      if (q) {
        const alvo = e ? simples(`salmo ${n} ${e.titulo} ${e.genero} ${e.autores.join(" ")} ${e.texto}`) : `salmo ${n}`;
        if (!(alvo.includes(q) || String(n) === q)) continue;
      }
      mostrados++;
      linhas.push(e
        ? `<tr class="tem"><td class="num"><a href="#/salmo/${n}" tabindex="-1" aria-hidden="true">${n}</a></td>
            <td><a class="tit" href="#/salmo/${n}">Salmo ${n}: ${esc(e.titulo)}</a></td>
            <td>${esc(e.genero)}</td><td>${esc(e.livro || livroDe(n))}</td>
            <td class="autores">${e.autores.length ? esc(e.autores.slice(0, 3).join(", ")) + (e.autores.length > 3 ? ` <span class="mudo">+${e.autores.length - 3}</span>` : "") : ""}</td>
            <td class="data">${esc(data(e.atualizado))}</td></tr>`
        : `<tr class="falta"><td class="num">${n}</td><td>Salmo ${n}</td><td></td><td>${livroDe(n)}</td><td></td><td class="data">sem estudo</td></tr>`);
    }
    document.getElementById("linhas")!.innerHTML = linhas.join("") ||
      `<tr><td colspan="6" class="mudo">Nada encontrado.</td></tr>`;
    document.getElementById("contagem")!.textContent =
      `${mostrados} ${mostrados === 1 ? "salmo" : "salmos"}${q || filtro.livro || filtro.genero || filtro.so ? " no filtro" : ""}`;
  };
  const busca = document.getElementById("busca") as HTMLInputElement;
  busca.addEventListener("input", () => { filtro.busca = busca.value; desenhar(); });
  (document.getElementById("livro") as HTMLSelectElement).addEventListener("change", (ev) => { filtro.livro = (ev.target as HTMLSelectElement).value; desenhar(); });
  (document.getElementById("genero") as HTMLSelectElement).addEventListener("change", (ev) => { filtro.genero = (ev.target as HTMLSelectElement).value; desenhar(); });
  (document.getElementById("so") as HTMLInputElement).addEventListener("change", (ev) => { filtro.so = (ev.target as HTMLInputElement).checked; desenhar(); });
  desenhar();
}

// ---------------------------------------------------------------- estudo de um salmo
function estudo(n: number): void {
  const e = POR_N.get(n);
  if (!e) {
    app.innerHTML = moldura("salmos", `<div class="faixa"><nav class="trilha" aria-label="Trilha"><a href="#/">${ICONE.voltar}Os 150 salmos</a></nav>
      <h1>Salmo ${n}</h1><p class="vazio">Este salmo ainda não tem estudo. Rode <code>python salmos.py ${n}</code> e mande o <code>salmo_${String(n).padStart(3, "0")}.json</code> na conversa com o Claude Code.</p></div>`);
    return;
  }
  const i = ESTUDOS.indexOf(e);
  const ant = ESTUDOS[i - 1], prox = ESTUDOS[i + 1];
  const meta = [
    `Livro ${esc(e.livro || livroDe(n))}`, e.genero && esc(e.genero),
    e.autores.length && `${e.autores.length} ${e.autores.length === 1 ? "pregador" : "pregadores"}`,
    e.videosUsados != null && `${e.videosUsados} vídeos usados${e.videosLidos != null ? ` de ${e.videosLidos} lidos` : ""}`,
    e.atualizado && `atualizado em ${esc(data(e.atualizado))}`,
  ].filter(Boolean).join(" · ");
  app.innerHTML = moldura("salmos", `
  <div class="faixa">
    <nav class="trilha" aria-label="Trilha"><a href="#/">${ICONE.voltar}Os 150 salmos</a></nav>
    <header class="titulo-estudo">
      <p class="sobre">Salmo ${n}</p>
      <h1>${esc(e.titulo)}</h1>
      <p class="mudo pequeno">${meta}</p>
      <div class="acoes">
        <button type="button" class="bt bt-1" id="apresentar">${ICONE.play}Apresentação</button>
        <button type="button" class="bt bt-2" id="pdf">${ICONE.pdf}Exportar PDF</button>
      </div>
    </header>
    <div class="leitura">
      <aside class="sumario" aria-label="Sumário"><p class="rot">Neste estudo</p><ol>
        ${e.secoes.map((s) => {
          const m = /^(\d+)\.\s*(.*)$/.exec(s.titulo);
          return `<li><a href="#/salmo/${n}/${s.id}" data-sec="${s.id}">${m ? `<span class="n">${m[1]}.</span> ${esc(m[2])}` : esc(s.titulo)}</a></li>`;
        }).join("")}
      </ol></aside>
      <article class="texto" id="texto">${e.html}</article>
    </div>
    <nav class="vizinhos" aria-label="Outros estudos">
      ${ant ? `<a href="#/salmo/${ant.n}"><span class="mudo pequeno">Anterior</span>Salmo ${ant.n}: ${esc(ant.titulo)}</a>` : "<span></span>"}
      ${prox ? `<a class="dir" href="#/salmo/${prox.n}"><span class="mudo pequeno">Próximo</span>Salmo ${prox.n}: ${esc(prox.titulo)}</a>` : "<span></span>"}
    </nav>
  </div>`);
  document.title = `Salmo ${n}: ${e.titulo} · Salmos`;
  document.getElementById("apresentar")!.addEventListener("click", () => apresentar(`Salmo ${n}`, e.titulo, e.html));
  document.getElementById("pdf")!.addEventListener("click", () => window.print());

  // destaca no sumário a seção que está na tela
  const links = [...app.querySelectorAll<HTMLAnchorElement>(".sumario a")];
  const obs = new IntersectionObserver((ents) => {
    for (const en of ents) if (en.isIntersecting) {
      links.forEach((a) => a.toggleAttribute("aria-current", a.dataset.sec === en.target.id));
    }
  }, { rootMargin: "-20% 0px -70% 0px" });
  app.querySelectorAll("#texto h2[id]").forEach((h) => obs.observe(h));
}

// ---------------------------------------------------------------- pregadores
function pregadores(): void {
  const mapa = new Map<string, number[]>();
  for (const e of ESTUDOS) for (const a of e.autores) mapa.set(a, [...(mapa.get(a) ?? []), e.n]);
  const lista = [...mapa.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "pt"));
  app.innerHTML = moldura("pregadores", `
  <div class="faixa">
    <section class="cabeca"><h1>Pregadores</h1>
      <p class="lead">Os autores reformados cujos sermões e estudos entraram nos estudos, e em quais salmos cada um aparece.</p></section>
    ${lista.length ? `<div class="tabela-wrap"><table class="lista">
      <thead><tr><th>Pregador</th><th class="num">Salmos</th><th>Onde aparece</th></tr></thead>
      <tbody>${lista.map(([a, ns]) => `<tr><td><b>${esc(a)}</b></td><td class="num">${ns.length}</td>
        <td>${ns.map((n) => `<a href="#/salmo/${n}">Salmo ${n}</a>`).join(", ")}</td></tr>`).join("")}</tbody>
    </table></div>` : `<p class="vazio">Os pregadores aparecem aqui quando o primeiro estudo for publicado.</p>`}
  </div>`);
  document.title = "Pregadores · Salmos";
}

// ---------------------------------------------------------------- rotas
function rota(): void {
  const h = location.hash.replace(/^#\/?/, "");
  const m = /^salmo\/(\d{1,3})(?:\/(s\d+))?$/.exec(h);
  const atual = app.dataset.rota;
  if (m) {
    const chave = `salmo/${m[1]}`;
    if (atual !== chave) { estudo(Number(m[1])); app.dataset.rota = chave; if (!m[2]) window.scrollTo(0, 0); }
    if (m[2]) document.getElementById(m[2])?.scrollIntoView({ block: "start" });
    return;
  }
  document.title = "Salmos · estudo completo de cada salmo";
  if (h === "pregadores") { pregadores(); app.dataset.rota = "pregadores"; }
  else { inicio(); app.dataset.rota = "inicio"; }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", rota);
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const alvo = ev.target as HTMLElement;
  if (alvo.closest("input, textarea, select, [contenteditable]") || document.querySelector(".apres")) return;
  ev.preventDefault();
  if (app.dataset.rota !== "inicio") location.hash = "#/";
  requestAnimationFrame(() => (document.getElementById("busca") as HTMLInputElement | null)?.focus());
});
rota();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
