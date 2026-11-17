// Painel do Encontro com a Palavra: as aulas do Dr. Dick Woodward com a transcrição completa
// (legenda automática), o fichamento de cada livro e a busca em todas as aulas.
import { jsPDF } from "jspdf";
import { mdParaHtml } from "./texto.ts";
import { $, escapeHtml, fmt, ocorrencias, termosDe, trecho, destacarDom } from "./util.ts";

type Livro = { titulo: string; ini: number; fich?: string };
type Parte = { n: string; titulo: string; video: string; livros: Livro[]; linhas: Array<[number, string]> };
type Dados = { partes: Parte[]; todas: Array<{ n: string; titulo: string }> };

async function carregarDados(): Promise<Dados> {
  const bruto = document.getElementById("dados")!.textContent!.trim();
  const bin = Uint8Array.from(atob(bruto), (c) => c.charCodeAt(0));
  const fluxo = new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(fluxo).text());
}

const app = document.getElementById("app")!;
const campo = document.getElementById("busca") as HTMLInputElement;
let dados: Dados;
let termosAtivos: string[] = [];

const hms = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, "0")).join(":");
const urlMin = (p: Parte, s: number) => `https://www.youtube.com/watch?v=${p.video}&t=${s}s`;
const parte = (n: string) => dados.partes.find((p) => p.n === n);

/** Linhas de cada livro da parte (cada livro vai do seu minuto inicial até o início do seguinte). */
function linhasDoLivro(p: Parte, i: number): Array<[number, string]> {
  const ini = i === 0 ? -1 : p.livros[i].ini;
  const fim = p.livros[i + 1]?.ini ?? Infinity;
  return p.linhas.filter(([s]) => s >= ini && s < fim);
}
function livroDoMinuto(p: Parte, s: number): number {
  let k = 0;
  p.livros.forEach((l, i) => {
    if (i > 0 && l.ini <= s) k = i;
  });
  return k;
}
const duracao = (p: Parte) => (p.linhas.length ? p.linhas[p.linhas.length - 1][0] + 60 : 0);
const horas = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, "0")}` : `${Math.round(s / 60)} min`);

function abas(atual: string) {
  const itens: Array<[string, string]> = [["inicio", "Início"], ...dados.partes.map((p): [string, string] => [`p${p.n}`, `${p.n} · ${p.titulo}`])];
  $("#abas")!.innerHTML = itens
    .map(([id, nome]) => `<a class="aba${id === atual ? " ativa" : ""}" href="#${id}">${escapeHtml(nome)}</a>`)
    .join("");
  $("#abas .ativa")?.scrollIntoView({ block: "nearest", inline: "center" });
}

function vInicio() {
  abas("inicio");
  const total = dados.partes.reduce((a, p) => a + duracao(p), 0);
  app.innerHTML = `
    <section class="card prose enc-intro">
      <p class="rotulo">Dr. Dick Woodward · Mini Bible College em português</p>
      <h1>Encontro com a Palavra</h1>
      <p>As aulas do curso com a <b>transcrição completa</b>, minuto a minuto, para ler como um livro. Cada minuto tem o link para o mesmo ponto do vídeo, e cada livro bíblico traz o fichamento do Bemidbar ao lado.</p>
      <p class="enc-aviso">A transcrição vem da legenda automática do YouTube e pode trocar palavras e nomes. Na dúvida, confira no vídeo. Painel de uso pessoal: não compartilhe.</p>
      <p class="enc-num"><b>${dados.partes.length}</b> partes · <b>${horas(total)}</b> de aula · <b>${fmt(dados.partes.reduce((a, p) => a + p.livros.length, 0))}</b> livros e seções</p>
    </section>
    <section class="enc-partes">${dados.todas
      .map((t) => {
        const p = parte(t.n);
        if (!p) return `<div class="card enc-parte falta"><span class="enc-n">${t.n}</span><b>${escapeHtml(t.titulo)}</b><small>aguardando o arquivo</small></div>`;
        return `<a class="card enc-parte" href="#p${p.n}"><span class="enc-n">${p.n}</span><b>${escapeHtml(p.titulo)}</b><small>${horas(duracao(p))} · ${p.livros.map((l) => escapeHtml(l.titulo)).join(" · ")}</small></a>`;
      })
      .join("")}</section>`;
}

function htmlLinhas(p: Parte, linhas: Array<[number, string]>): string {
  return linhas
    .map(([s, t]) => `<p class="enc-min" id="m${s}"><a class="enc-t" href="${urlMin(p, s)}" target="_blank" rel="noopener" title="Abrir o vídeo neste minuto">${hms(s)}</a> ${escapeHtml(t)}</p>`)
    .join("");
}

function vParte(p: Parte, alvo?: number) {
  abas(`p${p.n}`);
  const unico = p.livros.length === 1 && !p.livros[0].fich;
  app.innerHTML = `
    <header class="card cab-leitura">
      <p class="rotulo">Encontro com a Palavra · Parte ${p.n}</p>
      <h1>${escapeHtml(p.titulo)}</h1>
      <p class="enc-meta">${horas(duracao(p))} de aula · <a href="https://www.youtube.com/watch?v=${p.video}" target="_blank" rel="noopener">assistir no YouTube</a></p>
      <div class="acoes-leitor">
        <button type="button" class="exportar" data-pdf="parte">⤓ PDF da parte inteira</button>
      </div>
    </header>
    <div class="livro-grade">
      <nav class="card indice" aria-label="Livros">
        <h3 class="rotulo">${unico ? "Aula" : "Livros"}</h3>
        <ol>${p.livros.map((l, i) => `<li><a href="#p${p.n}-l${i}" data-livro="${i}">${escapeHtml(l.titulo)} <small>${hms(i === 0 ? 0 : l.ini)}</small></a></li>`).join("")}</ol>
      </nav>
      <article class="card prose enc-texto">${p.livros
        .map(
          (l, i) => `<section class="enc-livro" id="l${i}">
            <h2>${escapeHtml(l.titulo)}</h2>
            <div class="enc-acoes">
              ${l.fich ? `<details class="enc-fich"><summary>Fichamento do Bemidbar</summary><div class="enc-fich-corpo"></div></details>` : ""}
              ${unico ? "" : `<button type="button" class="exportar" data-pdf="${i}">⤓ PDF deste livro</button>`}
            </div>
            ${htmlLinhas(p, linhasDoLivro(p, i))}
          </section>`,
        )
        .join("")}</article>
    </div>`;
  // o fichamento só é montado quando aberto
  app.querySelectorAll<HTMLDetailsElement>(".enc-fich").forEach((d, k) => {
    const livros = p.livros.filter((l) => l.fich);
    d.addEventListener("toggle", () => {
      const corpo = d.querySelector(".enc-fich-corpo")!;
      if (d.open && !corpo.innerHTML) corpo.innerHTML = mdParaHtml(livros[k].fich!.replace(/^#\s+.+\n/, ""));
    });
  });
  app.querySelectorAll<HTMLButtonElement>("[data-pdf]").forEach((b) =>
    b.addEventListener("click", () => {
      const q = b.dataset.pdf!;
      const secoes = q === "parte" ? p.livros.map((l, i) => ({ titulo: l.titulo, linhas: linhasDoLivro(p, i) })) : [{ titulo: p.livros[+q].titulo, linhas: linhasDoLivro(p, +q) }];
      const titulo = q === "parte" ? `Parte ${p.n} · ${p.titulo}` : p.livros[+q].titulo;
      gerarPdf(b, titulo, q === "parte" ? "" : `Parte ${p.n} · ${p.titulo}`, secoes);
    }),
  );
  // índice: marca o livro visível
  const links = [...app.querySelectorAll<HTMLAnchorElement>(".indice a")];
  links.forEach((a) =>
    a.addEventListener("click", (ev) => {
      ev.preventDefault();
      document.getElementById(`l${a.dataset.livro}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      history.replaceState(null, "", a.getAttribute("href"));
    }),
  );
  const obs = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const i = (e.target as HTMLElement).id.slice(1);
        links.forEach((a) => a.classList.toggle("atual", a.dataset.livro === i));
      }
    },
    { rootMargin: "-140px 0px -60% 0px" },
  );
  app.querySelectorAll(".enc-livro").forEach((s) => obs.observe(s));
  if (alvo !== undefined) {
    const el = document.getElementById(`m${alvo}`);
    if (el) {
      el.classList.add("alvo");
      if (termosAtivos.length) destacarDom(el, termosAtivos);
      requestAnimationFrame(() => el.scrollIntoView({ block: "center" }));
    }
  } else window.scrollTo(0, 0);
}

function vBusca(q: string) {
  abas("");
  const termos = termosDe(q);
  termosAtivos = termos;
  type Achado = { p: Parte; s: number; t: string; n: number };
  const achados: Achado[] = [];
  let total = 0;
  for (const p of dados.partes)
    for (const [s, t] of p.linhas) {
      const occ = ocorrencias(t, termos);
      if (!occ.length) continue;
      total += occ.length;
      achados.push({ p, s, t, n: occ.length });
    }
  const porParte = new Map<string, Achado[]>();
  for (const a of achados) porParte.set(a.p.n, [...(porParte.get(a.p.n) ?? []), a]);
  app.innerHTML = `
    <section class="card enc-res-cab"><p class="rotulo">Busca nas aulas</p><h1>“${escapeHtml(q)}”</h1>
      <p>${achados.length ? `${fmt(total)} ocorrências em ${fmt(achados.length)} minutos de aula, em ${porParte.size} partes.` : "Nada encontrado. A legenda automática às vezes escreve nomes de outro jeito: tente uma palavra próxima."}</p></section>
    ${[...porParte.values()]
      .map(
        (lista) => `<section class="card enc-res">
        <h2>Parte ${lista[0].p.n} · ${escapeHtml(lista[0].p.titulo)} <small>${lista.length}</small></h2>
        <ol>${lista
          .slice(0, 80)
          .map((a) => `<li><a href="#p${a.p.n}-m${a.s}"><span class="enc-t">${hms(a.s)}</span> <i>${escapeHtml(a.p.livros[livroDoMinuto(a.p, a.s)].titulo)}</i><br>${trecho(a.t, termos, 140)}</a></li>`)
          .join("")}${lista.length > 80 ? `<li class="enc-mais">… e mais ${lista.length - 80} nesta parte. Refine a busca com mais uma palavra.</li>` : ""}</ol>
      </section>`,
      )
      .join("")}`;
  window.scrollTo(0, 0);
}

/** PDF em texto (não em imagem): leve, pesquisável e rápido mesmo para aulas de várias horas. */
function latin1(s: string): string {
  return s
    .replace(/[“”«»„]/g, '"')
    .replace(/[‘’‚]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x00-\xff]/g, "");
}

async function gerarPdf(botao: HTMLButtonElement, titulo: string, sub: string, secoes: Array<{ titulo: string; linhas: Array<[number, string]> }>) {
  const original = botao.textContent;
  botao.disabled = true;
  botao.textContent = "Gerando PDF…";
  await new Promise((r) => setTimeout(r, 30));
  try {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const L = 20, R = 190, W = R - L, TOPO = 22, BASE = 280;
    let y = TOPO;
    const novaPagina = () => {
      doc.addPage();
      y = TOPO;
    };
    // capa
    doc.setFont("times", "normal");
    doc.setTextColor(107, 31, 42);
    doc.setFontSize(10);
    doc.text(latin1("ENCONTRO COM A PALAVRA · DR. DICK WOODWARD"), L, 60);
    doc.setTextColor(29, 26, 23);
    doc.setFont("times", "bold");
    doc.setFontSize(26);
    doc.text(doc.splitTextToSize(latin1(titulo), W), L, 74);
    doc.setFont("times", "normal");
    doc.setFontSize(12);
    if (sub) doc.text(latin1(sub), L, 96);
    doc.setFontSize(10);
    doc.setTextColor(110, 100, 95);
    doc.text(
      doc.splitTextToSize(latin1("Transcrição da legenda automática do YouTube (canal DBS Melodias), sem revisão: pode trocar palavras e nomes. O horário de cada parágrafo indica o minuto do vídeo. Uso pessoal."), W),
      L,
      110,
    );
    for (const sec of secoes) {
      novaPagina();
      doc.setFont("times", "bold");
      doc.setFontSize(18);
      doc.setTextColor(107, 31, 42);
      const t = doc.splitTextToSize(latin1(sec.titulo), W);
      doc.text(t, L, y);
      y += t.length * 8 + 4;
      for (const [s, texto] of sec.linhas) {
        doc.setFont("times", "normal");
        doc.setFontSize(11.5);
        const linhas = doc.splitTextToSize(latin1(texto), W) as string[];
        if (y + 9 > BASE) novaPagina();
        doc.setFont("courier", "bold");
        doc.setFontSize(8);
        doc.setTextColor(155, 27, 48);
        doc.text(hms(s), L, y);
        y += 4.6;
        doc.setFont("times", "normal");
        doc.setFontSize(11.5);
        doc.setTextColor(29, 26, 23);
        for (const ln of linhas) {
          if (y > BASE) novaPagina();
          doc.text(ln, L, y);
          y += 5.4;
        }
        y += 2.6;
      }
    }
    const n = doc.getNumberOfPages();
    for (let i = 2; i <= n; i++) {
      doc.setPage(i);
      doc.setFont("times", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(140, 130, 125);
      doc.text(latin1(`Encontro com a Palavra · ${titulo}`), L, 290);
      doc.text(`${i - 1}`, R, 290, { align: "right" });
    }
    const blob = doc.output("blob");
    const nome = `${titulo.replace(/[\\/:*?"<>|·]+/g, "").replace(/\s+/g, " ").trim()}.pdf`;
    const r = await entregar(nome, blob);
    botao.textContent = r === "ok" ? `PDF pronto ✓ (${n} páginas)` : "Exportação cancelada";
  } catch {
    botao.textContent = "Não foi possível gerar o PDF";
  } finally {
    botao.disabled = false;
    setTimeout(() => (botao.textContent = original), 4000);
  }
}

type Downloads = { save(r: { filename: string; data: Blob }): Promise<unknown> };
type Claude = { use(nome: string): Promise<unknown> };
async function entregar(nome: string, blob: Blob): Promise<"ok" | "recusado"> {
  const claude = (window as unknown as { claude?: Claude }).claude;
  const downloads = claude ? ((await claude.use("downloads").catch(() => null)) as Downloads | null) : null;
  if (downloads) {
    try {
      await downloads.save({ filename: nome, data: blob });
      return "ok";
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "declined" || code === "rate_limited") return "recusado";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "ok";
}

function rota() {
  const h = decodeURIComponent(location.hash.slice(1));
  let m: RegExpMatchArray | null;
  if (h.startsWith("busca=")) {
    const q = h.slice(6);
    campo.value = q;
    return vBusca(q);
  }
  if ((m = h.match(/^p(\d+)(?:-(m|l)(\d+))?$/))) {
    const p = parte(m[1]);
    if (p) {
      if (m[2] === "m") return vParte(p, +m[3]);
      vParte(p);
      if (m[2] === "l") document.getElementById(`l${m[3]}`)?.scrollIntoView({ block: "start" });
      return;
    }
  }
  termosAtivos = [];
  vInicio();
}

$("#form-busca")!.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const q = campo.value.trim();
  if (q.length >= 2) location.hash = `busca=${encodeURIComponent(q)}`;
});
campo.addEventListener("search", () => {
  if (!campo.value.trim()) location.hash = "inicio";
});

carregarDados().then((d) => {
  dados = d;
  window.addEventListener("hashchange", rota);
  rota();
});
