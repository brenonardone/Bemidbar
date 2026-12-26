import type { Cenario, Dados, Estudo, Leitura, Livro, RefData, Termo } from "./types.ts";
import { NOME_LIVRO, ORDEM_LIVRO, refCasa, refDaBusca, refTexto } from "./refs.ts";
import { exportarPdf, exportarPdfCompleto } from "./pdf.ts";
import { apresentar, mensagemAlvo, temAlvo } from "./apresentacao.ts";
import { hidratar } from "./texto.ts";
import { $, destacarDom, escapeHtml, norm, ocorrencias, termosDe, trecho } from "./util.ts";

let dados = undefined as unknown as Dados;

/** Os dados vêm comprimidos (gzip + base64) para caber no limite do artifact. */
async function carregarDados(): Promise<Dados> {
  const el = document.getElementById("dados")!;
  const bruto = el.textContent!.trim();
  if (el.getAttribute("type") === "application/json") return JSON.parse(bruto);
  const bin = Uint8Array.from(atob(bruto), (c) => c.charCodeAt(0));
  const fluxo = new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(fluxo).text());
}
const app = document.getElementById("app")!;
const campoBusca = document.getElementById("busca") as HTMLInputElement;

const estado = {
  busca: "",
  destaque: [] as string[],
  destaqueAlt: [] as string[],
  alvo: "",
  filtro: { tipo: "", livro: "" },
  filtroEsb: { tipo: "", livro: "" },
  glossario: { idioma: "", filtro: "" },
};

/* ---------- componentes ---------- */

const secao = (titulo: string, extra = "") =>
  `<h2 class="sec"><span>${escapeHtml(titulo)}</span>${extra ? `<small>${escapeHtml(extra)}</small>` : ""}</h2>`;

const chip = (txt: string, cls = "") => `<span class="chip ${cls}">${escapeHtml(txt)}</span>`;

const botaoRef = (r: RefData) =>
  `<button type="button" class="chip ref" data-ref="${escapeHtml(refTexto(r))}">${escapeHtml(refTexto(r))}</button>`;

function refsUnicas(rs: RefData[]): RefData[] {
  const vistos = new Map<string, RefData>();
  for (const r of rs) vistos.set(refTexto(r), r);
  return [...vistos.values()].sort(
    (a, b) => (ORDEM_LIVRO[a.l] ?? 99) - (ORDEM_LIVRO[b.l] ?? 99) || (a.c ?? 0) - (b.c ?? 0) || (a.a ?? 0) - (b.a ?? 0),
  );
}

function cartaoEstudo(e: Estudo, corpo = "", rota = "estudo"): string {
  const refs = refsUnicas(e.refs);
  return `<a class="card res" href="#${rota}-${e.id}">
    <span class="rotulo">${escapeHtml([e.tipo, e.serie].filter(Boolean).join(" · "))}</span>
    <strong>${escapeHtml(e.titulo)}</strong>
    ${corpo || (refs.length ? `<span class="chips">${refs.slice(0, 6).map((r) => chip(refTexto(r), "ref")).join("")}${refs.length > 6 ? chip(`+${refs.length - 6}`) : ""}</span>` : "")}
  </a>`;
}

const vazioEstudos = `<div class="card vazio-card">
  <p><b>Nenhum estudo ainda.</b></p>
  <p>Os estudos vão aparecer aqui à medida que forem adicionados, todos no mesmo formato.</p>
</div>`;

/* ---------- navegação ---------- */

function ir(hash: string): void {
  if (location.hash === `#${hash}`) render();
  else location.hash = hash;
}

function buscar(q: string): void {
  campoBusca.value = q;
  estado.busca = q;
  render();
  window.scrollTo(0, 0);
}

function ligarRefs(raiz: ParentNode = app): void {
  raiz.querySelectorAll<HTMLButtonElement>("[data-ref]").forEach((b) => b.addEventListener("click", () => buscar(b.dataset.ref!)));
  raiz.querySelectorAll<HTMLButtonElement>("[data-busca]").forEach((b) => b.addEventListener("click", () => buscar(b.dataset.busca!)));
}

function abas(rota: string): void {
  const itens: Array<[string, string]> = [
    ["inicio", "Início"],
    ["estudos", "Estudos"],
    ["esbocos", "Esboços Homiléticos"],
    ["leituras", "Estudos de Livros"],
    ["glossario", "Glossário"],
    ["cenarios", "Cenários"],
    ["sermoes", "O Comum Extraordinário"],
    ["personagens", "Personagens"],
    ["anotacoes", "Anotações"],
    ["pregadores", "Pregadores"],
    ["encontro", "Encontro com a Palavra"],
    ["manuscritos", "Manuscritos"],
    ["paineis", "Outros painéis"],
  ];
  const tem: Record<string, number> = {
    estudos: dados.estudos.length,
    esbocos: dados.esbocos.length,
    leituras: dados.leituras.length,
    glossario: dados.glossario.length,
    cenarios: dados.cenarios.length,
    sermoes: dados.sermoes.length,
    pregadores: dados.pregadores.length,
    personagens: dados.personagens.length,
    anotacoes: dados.anotacoes.length,
    encontro: dados.encontro.length,
    manuscritos: dados.livros.length,
  };
  document.getElementById("abas")!.innerHTML = itens
    .filter(([h]) => tem[h] === undefined || tem[h] > 0)
    .map(([h, t]) => {
      const ativo =
        !estado.busca &&
        (rota === h ||
          (h === "estudos" && rota.startsWith("estudo-")) ||
          (h === "esbocos" && rota.startsWith("esboco-")) ||
          (h === "leituras" && rota.startsWith("leitura-")) ||
          (h === "cenarios" && rota.startsWith("cenario-")) ||
          (h === "sermoes" && rota.startsWith("sermao-")) ||
          (h === "pregadores" && rota.startsWith("pregador-")) ||
          (h === "personagens" && rota.startsWith("personagem-")) ||
          (h === "anotacoes" && rota.startsWith("anotacao-")) ||
          (h === "encontro" && rota.startsWith("encontro-")) ||
          (h === "manuscritos" && rota.startsWith("livro-")));
      return `<a href="#${h}" class="aba${ativo ? " ativa" : ""}"${ativo ? ' aria-current="page"' : ""}>${escapeHtml(t)}</a>`;
    })
    .join("");
  const ativa = document.querySelector<HTMLElement>("#abas .ativa");
  if (ativa) {
    const barra = ativa.parentElement!;
    barra.scrollLeft += ativa.getBoundingClientRect().left - barra.getBoundingClientRect().left - 12;
  }
}

/** Realça a frase buscada; se ela não aparecer, realça as palavras soltas. */
function realcar(raiz: HTMLElement): HTMLElement | null {
  const m = destacarDom(raiz, estado.destaque) ?? destacarDom(raiz, estado.destaqueAlt);
  estado.destaque = [];
  estado.destaqueAlt = [];
  return m;
}

/* ---------- telas ---------- */

/** Ícones de linha (16px, traço de 1.6), no lugar de emojis. */
const ICONE = {
  play: `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3.2v9.6L12.6 8z" fill="currentColor"/></svg>`,
  alvo: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="3.2"/><circle cx="8" cy="8" r=".6" fill="currentColor"/></svg>`,
  baixar: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.5v8M4.6 7.4 8 10.8l3.4-3.4M3 13.5h10"/></svg>`,
};

/** Fora do claude.ai (GitHub Pages ou o arquivo aberto no computador), os painéis estão lado a lado em dist/: o link é relativo. */
const foraDoClaude = /github\.io$/.test(location.hostname) || location.protocol === "file:";
const linkPainel = (p: { id: string; url: string }) => (foraDoClaude ? `${p.id}.html` : p.url);

/** Barra com os 7 painéis do Bemidbar (os outros abrem em nova aba). */
function barraPaineis(): string {
  return `<nav class="paineis" aria-label="Painéis do Bemidbar">${dados.painel.todos
    .map((p) =>
      p.id === dados.painel.id
        ? `<span class="painel atual" aria-current="page">${escapeHtml(p.nome)}</span>`
        : linkPainel(p)
          ? `<a class="painel" href="${escapeHtml(linkPainel(p))}"${foraDoClaude ? "" : ' target="_blank" rel="noopener"'}>${escapeHtml(p.nome)}${foraDoClaude ? "" : " ↗"}</a>`
          : `<span class="painel off">${escapeHtml(p.nome)}</span>`,
    )
    .join("")}</nav>`;
}

/** O painel que guarda um livro da Bíblia (pela abreviação). */
function painelDoLivro(abrev: string) {
  return dados.painel.todos.find((p) => p.livros.includes(abrev));
}

function vPaineis(): void {
  app.innerHTML = `${secao("Painéis do Bemidbar")}
    <div class="card vazio-card"><p>O Bemidbar está dividido em ${dados.painel.todos.length} painéis. Este é o painel <b>${escapeHtml(dados.painel.nome)}</b>; os outros abrem em uma nova aba.</p></div>
    ${barraPaineis()}`;
}

function vInicio(): void {
  const p = dados.painel;
  const contar = (abrev: string) => dados.estudos.filter((e) => norm(e.serie) === norm(NOME_LIVRO[abrev])).length;
  const biblico = p.livros.length > 0;
  app.innerHTML = `
    <header class="hero">
      <p class="hero-he" lang="he" dir="rtl">בְּמִדְבַּר</p>
      <h1>Bemidbar</h1>
      <p class="hero-sub">${escapeHtml(p.nome)} · ${biblico ? "estudos, esboços e glossário destes livros." : p.id === "personagens" ? "as vidas da Bíblia: história, caráter, encontros com Deus e lições para o púlpito." : p.id === "anotacoes" ? "anotações das meditações, passagem por passagem." : "livros, sermões, pregadores e estudos temáticos."}</p>
    </header>
    ${barraPaineis()}
    ${
      biblico
        ? `${secao("Livros deste painel")}<div class="resultados livros-painel">${p.livros
            .map((a) => {
              const n = contar(a);
              return n
                ? `<button type="button" class="card res livro-biblia" data-livro="${a}"><span class="rotulo">${n} ${n === 1 ? "estudo" : "estudos"}</span><strong>${escapeHtml(NOME_LIVRO[a])}</strong></button>`
                : `<div class="card res livro-biblia vazio"><span class="rotulo">em breve</span><strong>${escapeHtml(NOME_LIVRO[a])}</strong></div>`;
            })
            .join("")}</div>`
        : p.id === "personagens"
        ? `${secao("Personagens")}${cartoesPersonagens()}`
        : p.id === "anotacoes"
        ? `${secao("Anotações")}${cartoesAnotacoes()}`
        : `${dados.livros.length ? `${secao("Manuscritos")}${cartoesLivros()}` : ""}
           ${secao("Estudos temáticos")}
           ${dados.estudos.length ? `<div class="resultados">${dados.estudos.map((e) => cartaoEstudo(e)).join("")}</div>` : vazioEstudos}`
    }`;
  app.querySelectorAll<HTMLButtonElement>("[data-livro]").forEach((b) =>
    b.addEventListener("click", () => {
      estado.filtro = { tipo: "", livro: b.dataset.livro! };
      location.hash = "#estudos";
    }),
  );
  ligarRefs();
}

function cartoesLivros(): string {
  return `<div class="resultados">${dados.livros
      .map(
        (l) => `<a class="card res livro-card" href="#livro-${l.id}">
          <span class="rotulo">Manuscrito</span>
          <strong>${escapeHtml(l.titulo)}</strong>
          <span class="res-trecho">${l.capitulos
            .filter((c) => /^cap[ií]tulo/i.test(c.titulo))
            .map((c) => escapeHtml(c.titulo.replace(/^Cap[ií]tulo\s+\d+\s*(\([^)]*\))?\s*[—–-]\s*/i, "")))
            .join(" · ")}</span>
        </a>`,
      )
      .join("")}</div>`;
}

function vManuscritos(): void {
  app.innerHTML = `${secao("Manuscritos")}${cartoesLivros()}`;
}

/** Lista com filtros de tipo e de livro da Bíblia (usada em Estudos e em Esboços). */
function vLista(
  titulo: string,
  itens: Estudo[],
  f: { tipo: string; livro: string },
  rota: string,
  vazio: string,
  refazer: () => void,
  exigeFiltro = false,
): void {
  if (!itens.length) {
    app.innerHTML = `${secao(titulo)}${vazio}`;
    return;
  }
  const tipos = ["Textual", "Temático"];
  // os 66 livros, em ordem canônica; o filtro mostra só os estudos daquele livro (pasta = nome do livro)
  const livros = (dados.painel.livros.length ? dados.painel.livros : []).slice().sort((a, b) => ORDEM_LIVRO[a] - ORDEM_LIVRO[b]);
  const doLivro = (e: Estudo) => norm(e.serie) === norm(NOME_LIVRO[f.livro] ?? "");
  // o capítulo vem do nome do arquivo ("02 - Efesios 2.md"); serve também para os esboços tirados dos estudos
  const capitulo = (e: Estudo) => Number(/(\d+)\.md$/.exec(e.caminho)?.[1] ?? /\s(\d+)/.exec(e.titulo)?.[1] ?? 0);
  const lista = itens
    .filter((e) => (!f.tipo || e.tipo === f.tipo) && (!f.livro || doLivro(e)))
    .sort((a, b) => (f.livro ? capitulo(a) - capitulo(b) : 0));
  app.innerHTML = `
    ${secao(titulo)}
    <div class="card filtros">
      <label><span>Tipo</span><select id="f-tipo"><option value="">Todos</option>${tipos
        .map((t) => `<option${t === f.tipo ? " selected" : ""}>${escapeHtml(t)}</option>`)
        .join("")}</select></label>
      <label><span>Livro da Bíblia</span><select id="f-livro"><option value="">Todos</option>${livros
        .map((l) => `<option value="${l}"${l === f.livro ? " selected" : ""}>${escapeHtml(NOME_LIVRO[l] ?? l)}</option>`)
        .join("")}</select></label>
    </div>
    ${
      exigeFiltro && !f.tipo && !f.livro
        ? indiceLivros(itens, livros, capitulo)
        : lista.length
          ? `<div class="resultados">${lista.map((e) => cartaoEstudo(e, "", rota)).join("")}</div>`
          : `<div class="card vazio-card"><p>${
              f.livro ? `Ainda não há ${escapeHtml(titulo.toLowerCase())} de ${escapeHtml(NOME_LIVRO[f.livro])}.` : "Nada com esses filtros."
            }</p></div>`
    }`;
  app.querySelectorAll<HTMLElement>("[data-livro-f]").forEach((tr) => {
    const ir = () => {
      f.livro = tr.dataset.livroF!;
      refazer();
      window.scrollTo(0, 0);
    };
    tr.addEventListener("click", ir);
    tr.addEventListener("keydown", (ev) => ev.key === "Enter" && ir());
  });
  for (const k of ["tipo", "livro"] as const) {
    ($(`#f-${k}`) as HTMLSelectElement).addEventListener("change", (ev) => {
      f[k] = (ev.target as HTMLSelectElement).value;
      refazer();
    });
  }
}

/** Sem filtro, os estudos aparecem como um índice: um livro por linha, com quantos estudos e quais capítulos. */
function indiceLivros(itens: Estudo[], livros: string[], capitulo: (e: Estudo) => number): string {
  const faixas = (ns: number[]) => {
    const v = [...new Set(ns.filter(Boolean))].sort((a, b) => a - b);
    const out: string[] = [];
    for (let i = 0; i < v.length; ) {
      let j = i;
      while (j + 1 < v.length && v[j + 1] === v[j] + 1) j++;
      out.push(i === j ? `${v[i]}` : `${v[i]}–${v[j]}`);
      i = j + 1;
    }
    return out.join(", ");
  };
  const linhas = livros
    .map((l) => ({ l, es: itens.filter((e) => norm(e.serie) === norm(NOME_LIVRO[l] ?? "")) }))
    .filter((x) => x.es.length);
  const temas = itens.filter((e) => e.tipo === "Temático").length;
  if (!linhas.length) return `<div class="resultados">${itens.map((e) => cartaoEstudo(e, "", "estudo")).join("")}</div>`;
  return `<div class="card tabela-pers"><table>
    <thead><tr><th>Livro</th><th>Estudos</th><th>Capítulos</th></tr></thead>
    <tbody>${linhas
      .map(
        ({ l, es }) => `<tr data-livro-f="${l}" tabindex="0" role="link">
        <td><a href="#estudos" onclick="return false">${escapeHtml(NOME_LIVRO[l])}</a></td>
        <td class="tp-n">${es.length}</td>
        <td>${escapeHtml(faixas(es.map(capitulo)))}</td>
      </tr>`,
      )
      .join("")}</tbody></table></div>${temas ? `<p class="nota-lista">${temas} estudos temáticos: escolha "Temático" no filtro.</p>` : ""}`;
}

function vEstudos(): void {
  vLista("Estudos", dados.estudos, estado.filtro, "estudo", vazioEstudos, vEstudos, true);
}

const vazioEsbocos = `<div class="card vazio-card">
  <p><b>Nenhum esboço ainda.</b></p>
  <p>Os esboços homiléticos vão aparecer aqui à medida que forem adicionados.</p>
</div>`;

function vEsbocos(): void {
  vLista("Esboços Homiléticos", dados.esbocos, estado.filtroEsb, "esboco", vazioEsbocos, vEsbocos);
}

function vEsboco(id: string): void {
  const e = dados.esbocos.find((x) => x.id === id);
  if (!e) return vEsbocos();
  const origem = e.estudo ? dados.estudos.find((x) => x.id === e.estudo) : undefined;
  app.innerHTML = `
    <a href="#esbocos" class="voltar">← Esboços Homiléticos</a>
    <header class="leitor-cab card">
      <span class="rotulo">${escapeHtml(["Esboço", e.tipo, e.serie].filter(Boolean).join(" · "))}</span>
      <h1>${escapeHtml(e.titulo)}</h1>
      ${origem ? `<a class="do-estudo" href="#estudo-${origem.id}">Do estudo: ${escapeHtml(origem.titulo)} →</a>` : ""}
      ${e.origem ? `<a class="do-estudo" href="${e.origem.href}">Do estudo do livro: ${escapeHtml(e.origem.titulo)} →</a>` : ""}
    </header>
    <article class="card prose esboco" id="texto">${e.html}</article>`;
  const texto = $("#texto")!;
  texto.querySelector("h1")?.remove();
  const primeiro = realcar(texto);
  if (primeiro) primeiro.scrollIntoView({ block: "center" });
  else window.scrollTo(0, 0);
}

function vEstudo(id: string): void {
  const e = dados.estudos.find((x) => x.id === id);
  if (!e) return vEstudos();
  vLeitor(e, "#estudos", "Estudos", "Partes do estudo");
}

const vazioSermoes = `<div class="card vazio-card">
  <p><b>Nenhum sermão ainda.</b></p>
  <p>Os sermões pregados no canal O Comum Extraordinário vão aparecer aqui, na versão reescrita.</p>
</div>`;

function vSermoes(): void {
  app.innerHTML = `${secao("O Comum Extraordinário", "sermões pregados")}${
    dados.sermoes.length
      ? `<div class="resultados">${dados.sermoes
          .map((e) => {
            const texto = /\*\*Texto:\*\*\s*([^—<]+)/.exec(e.html.replace(/<\/?strong>/g, "**"))?.[1].trim();
            return `<a class="card res" href="#sermao-${e.id}">
              <span class="rotulo">${escapeHtml([e.serie, texto].filter(Boolean).join(" · "))}</span>
              <strong>${escapeHtml(e.titulo)}</strong>
            </a>`;
          })
          .join("")}</div>`
      : vazioSermoes
  }`;
}

function vSermao(id: string): void {
  const e = dados.sermoes.find((x) => x.id === id);
  if (!e) return vSermoes();
  vLeitor(e, "#sermoes", "O Comum Extraordinário", "Partes do sermão");
}

/** Leitor com índice de partes (cada h2 vira uma parte), usado em estudos e sermões. */
function vLeitor(e: Estudo, voltar: string, voltarTxt: string, partesTxt: string): void {
  const refs = refsUnicas(e.refs);
  app.innerHTML = `
    <a href="${voltar}" class="voltar">← ${escapeHtml(voltarTxt)}</a>
    <header class="leitor-cab card">
      <span class="rotulo">${escapeHtml([e.tipo, e.serie].filter(Boolean).join(" · "))}</span>
      <h1>${escapeHtml(e.titulo)}</h1>
      ${e.video ? `<a class="do-estudo" href="${escapeHtml(e.video)}" target="_blank" rel="noopener">Assistir à pregação no YouTube ↗</a>` : ""}
      <div class="acoes-leitor">
        <button type="button" class="exportar apresentar" id="apresentar">${ICONE.play}Apresentação</button>
        ${temAlvo(e.html) ? `<button type="button" class="exportar alvo" id="alvo">${ICONE.alvo}Mensagem Alvo</button>` : ""}
        <button type="button" class="exportar" id="exportar-pdf">${ICONE.baixar}Exportar PDF</button>
      </div>
      ${refs.length ? `<details class="refs"><summary>Passagens citadas (${refs.length})</summary><div class="chips">${refs.map(botaoRef).join("")}</div></details>` : ""}
    </header>
    <div class="livro-grade">
      <nav class="card indice indice-estudo" aria-label="${escapeHtml(partesTxt)}"><h3 class="rotulo">${escapeHtml(partesTxt)}</h3><ol></ol></nav>
      <article class="card prose" id="texto">${e.html}</article>
    </div>`;
  ligarRefs();
  const btPdf = $("#exportar-pdf") as HTMLButtonElement;
  btPdf.addEventListener("click", () => exportarPdf(btPdf, [e.tipo, e.serie].filter(Boolean).join(" · "), e.titulo, e.html));
  $("#apresentar")!.addEventListener("click", () => apresentar([e.tipo, e.serie].filter(Boolean).join(" · "), e.titulo, e.html));
  $("#alvo")?.addEventListener("click", () => mensagemAlvo([e.tipo, e.serie].filter(Boolean).join(" · "), e.titulo, e.html));
  const texto = $("#texto")!;
  texto.querySelector("h1")?.remove();
  const lista = app.querySelector(".indice-estudo ol")!;
  // agrupa cada parte (h2 + o que vem até o próximo h2) numa <section>
  const partes: HTMLElement[] = [];
  for (const h of [...texto.querySelectorAll(":scope > h2")]) {
    const sec = document.createElement("section");
    sec.className = "parte-estudo";
    h.before(sec);
    let n: ChildNode | null = h;
    while (n && !(n !== h && n.nodeName === "H2")) {
      const prox: ChildNode | null = n.nextSibling;
      sec.append(n);
      n = prox;
    }
    partes.push(sec);
  }
  const botoes: HTMLButtonElement[] = [];
  const mostrar = (i: number, rolar = true) => {
    partes.forEach((p, k) => (p.hidden = i >= 0 && k !== i));
    texto.classList.toggle("tudo", i < 0);
    botoes.forEach((b, k) => b.classList.toggle("atual", k === i || (i < 0 && k === partes.length)));
    botoes[i < 0 ? partes.length : i]?.scrollIntoView({ block: "nearest", inline: "center" });
    if (rolar) texto.scrollIntoView({ block: "start" });
  };
  const rotulos = [...partes.map((p) => p.querySelector("h2")?.textContent ?? ""), "Ver tudo"];
  rotulos.forEach((t, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t;
    b.addEventListener("click", () => mostrar(i === partes.length ? -1 : i));
    botoes.push(b);
    li.append(b);
    lista.append(li);
  });
  partes.forEach((p, i) => {
    if (i < partes.length - 1) {
      const prox = document.createElement("button");
      prox.type = "button";
      prox.className = "proxima";
      prox.textContent = `${rotulos[i + 1]} →`;
      prox.addEventListener("click", () => mostrar(i + 1));
      p.append(prox);
    }
  });
  if (!partes.length) app.querySelector(".indice-estudo")!.remove();
  const primeiro = realcar(texto);
  if (primeiro && partes.length) mostrar(Math.max(0, partes.findIndex((p) => p.contains(primeiro))), false);
  else if (partes.length) mostrar(0, false);
  if (primeiro) primeiro.scrollIntoView({ block: "center" });
  else window.scrollTo(0, 0);
}

function vLivro(l: Livro, cap: number): void {
  const c = l.capitulos[cap] ?? l.capitulos[0];
  app.innerHTML = `
    <a href="#manuscritos" class="voltar">← Manuscritos</a>
    <header class="hero hero-livro">
      <span class="rotulo">Manuscrito</span>
      <h1>${escapeHtml(l.titulo)}</h1>
    </header>
    <div class="livro-grade">
      <nav class="card indice" aria-label="Seções do livro">
        <h3 class="rotulo">Seções</h3>
        <ol>${l.capitulos
          .map(
            (x, i) =>
              `<li><a href="#livro-${l.id}-c${i}"${i === cap ? ' class="atual" aria-current="true"' : ""}>${escapeHtml(x.titulo)}</a></li>`,
          )
          .join("")}</ol>
      </nav>
      <article class="card prose livro-texto" id="texto">
        <h2>${escapeHtml(c.titulo)}</h2>
        ${c.blocos
          .map((b, i) => (b.t === "h3" ? `<h3 id="p-${cap}-${i}">${escapeHtml(b.x)}</h3>` : `<p id="p-${cap}-${i}">${escapeHtml(b.x)}</p>`))
          .join("")}
        <nav class="paginacao">
          ${cap > 0 ? `<a href="#livro-${l.id}-c${cap - 1}">← ${escapeHtml(l.capitulos[cap - 1].titulo)}</a>` : "<span></span>"}
          ${cap < l.capitulos.length - 1 ? `<a href="#livro-${l.id}-c${cap + 1}">${escapeHtml(l.capitulos[cap + 1].titulo)} →</a>` : ""}
        </nav>
      </article>
    </div>`;
  const alvo = estado.alvo ? document.getElementById(estado.alvo) : null;
  estado.alvo = "";
  alvo?.classList.add("piscar");
  const marca = alvo ? (realcar(alvo), alvo) : realcar($("#texto")!);
  const foco: Element | null = marca;
  if (foco) foco.scrollIntoView({ block: "center" });
  else window.scrollTo(0, 0);
}

const tirarTags = (h: string) => h.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#39;/g, "'");
const textoTermo = (t: Termo) => `${t.termo} ${t.original} ${t.usos.map((u) => `${tirarTags(u.sentido)} ${tirarTags(u.obs)} ${u.ref}`).join(" ")}`;

function cartaoTermo(t: Termo): string {
  const sentidos = [...new Set(t.usos.map((u) => u.sentido).filter(Boolean))];
  return `<article class="card termo" id="t-${t.id}">
    <header>
      <span class="t-termo">${escapeHtml(t.termo)}</span>
      ${t.original ? `<span class="t-orig" lang="he" dir="rtl">${escapeHtml(t.original)}</span>` : ""}
      <span class="rotulo">${t.idioma}</span>
    </header>
    <p class="t-sentido">${sentidos.join(" · ")}</p>
    <ul class="usos">${t.usos
      .map(
        (u) => `<li>${u.estudo ? `<a href="#estudo-${u.estudo}">${escapeHtml(u.ref)}</a>` : `<span>${escapeHtml(u.ref)}</span>`}${
          u.obs ? ` <span class="t-obs">${u.obs}</span>` : ""
        }</li>`,
      )
      .join("")}</ul>
  </article>`;
}

function vGlossario(): void {
  const g = estado.glossario;
  const n = (i: string) => dados.glossario.filter((t) => !i || t.idioma === i).length;
  app.innerHTML = `
    ${secao("Glossário", "grego e hebraico")}
    <div class="card filtros">
      <div class="segmento" role="group" aria-label="Idioma">${[
        ["", "Todos"],
        ["Grego", "Grego"],
        ["Hebraico", "Hebraico"],
      ]
        .map(([v, t]) => `<button type="button" data-idioma="${v}" class="${g.idioma === v ? "ativo" : ""}" aria-pressed="${g.idioma === v}">${t} <b>${n(v)}</b></button>`)
        .join("")}</div>
      <label><span>Filtrar palavra ou sentido</span><input id="f-termo" type="search" autocomplete="off" placeholder="ex.: graça, logos, segullah" value="${escapeHtml(g.filtro)}"></label>
    </div>
    <div id="lista-termos"></div>`;
  const desenhar = () => {
    const termos = termosDe(g.filtro);
    const lista = dados.glossario.filter(
      (t) => (!g.idioma || t.idioma === g.idioma) && (!g.filtro.trim() || termos.every((q) => norm(textoTermo(t)).includes(q))),
    );
    let letra = "";
    let html = "";
    for (const t of lista) {
      const l = norm(t.termo.replace(/^[^\p{L}]+/u, "")).charAt(0).toUpperCase();
      if (l !== letra) {
        if (letra) html += "</div>";
        html += `<h3 class="grupo letra">${escapeHtml(l)}</h3><div class="termos">`;
        letra = l;
      }
      html += cartaoTermo(t);
    }
    if (letra) html += "</div>";
    $("#lista-termos")!.innerHTML = lista.length ? html : `<div class="card vazio-card"><p>Nenhuma palavra encontrada.</p></div>`;
  };
  app.querySelectorAll<HTMLButtonElement>("[data-idioma]").forEach((b) =>
    b.addEventListener("click", () => {
      g.idioma = b.dataset.idioma!;
      vGlossario();
    }),
  );
  ($("#f-termo") as HTMLInputElement).addEventListener("input", (ev) => {
    g.filtro = (ev.target as HTMLInputElement).value;
    desenhar();
  });
  desenhar();
  window.scrollTo(0, 0);
}

const vazioLeituras = `<div class="card vazio-card">
  <p><b>Nenhum livro ainda.</b></p>
  <p>Mande as fotos das páginas à medida que for lendo. Cada livro ganha uma visão geral e um estudo por capítulo, que vão aparecendo aqui.</p>
</div>`;

function vLeituras(): void {
  app.innerHTML = `${secao("Estudos de Livros")}${
    dados.leituras.length
      ? `<div class="resultados">${dados.leituras
          .map(
            (l) => `<a class="card res livro-card" href="#leitura-${l.id}">
              <span class="rotulo">${escapeHtml(l.autor || "Livro")}</span>
              <strong>${escapeHtml(l.titulo)}</strong>
              <span class="res-trecho">${l.partes.map((p) => escapeHtml(p.titulo)).join(" · ")}</span>
            </a>`,
          )
          .join("")}</div>`
      : vazioLeituras
  }`;
}

const vazioPregadores = `<div class="card vazio-card">
  <p><b>Nenhum pregador ainda.</b></p>
  <p>Cada pregador ganha uma pasta em <code>app/pregadores/</code>, com biografia, teologia, sermões marcantes e frases.</p>
</div>`;

function vEncontro(): void {
  app.innerHTML = `${secao("Encontro com a Palavra", "Dr. Dick Woodward · a Bíblia inteira em 360 lições")}
    <div class="card vazio-card">
      <p><b>O curso.</b> Versão em português do <i>Mini Bible College</i> do Dr. Dick Woodward (veja a aba Pregadores). Aqui ficam os fichamentos de cada livro bíblico, com o minuto do vídeo para conferir.</p>
      <p>Os fichamentos foram feitos a partir das legendas automáticas do YouTube, que podem conter erros. As frases entre aspas são trechos curtos: confira no vídeo antes de citar.</p>
    </div>${
    dados.encontro.length
      ? `<div class="resultados">${dados.encontro
          .map(
            (l) => `<a class="card res livro-card" href="#encontro-${l.id}">
              <span class="rotulo">${escapeHtml(l.titulo)}</span>
              <strong>${escapeHtml(l.autor || l.titulo)}</strong>
              <span class="res-trecho">${l.partes.map((p) => escapeHtml(p.titulo)).join(" · ")}</span>
            </a>`,
          )
          .join("")}</div>`
      : ""
  }`;
}

/** Cenários em 3D (Blender): galeria de cartões com a primeira imagem como capa. */
function vCenarios(): void {
  app.innerHTML = `${secao("Cenários", "maquetes em 3D, nas medidas do texto")}
    <div class="resultados cenarios">${dados.cenarios
      .map(
        (c) => `<a class="card res cenario-card" href="#cenario-${c.id}">
          ${c.imagens[0] ? `<img src="${c.imagens[0].src}" alt="" loading="lazy">` : ""}
          <span class="rotulo">${escapeHtml([NOME_LIVRO[c.livro], `${c.imagens.length} vistas`].filter(Boolean).join(" · "))}</span>
          <strong>${escapeHtml(c.titulo)}</strong>
          ${c.textos ? `<span class="res-trecho">${escapeHtml(c.textos)}</span>` : ""}
        </a>`,
      )
      .join("")}</div>`;
}

function vCenario(id: string): void {
  const c: Cenario | undefined = dados.cenarios.find((x) => x.id === id);
  if (!c) return vCenarios();
  const refs = refsUnicas(c.refs);
  app.innerHTML = `
    <a href="#cenarios" class="voltar">← Cenários</a>
    <header class="leitor-cab card">
      <span class="rotulo">${escapeHtml(["Cenário", NOME_LIVRO[c.livro]].filter(Boolean).join(" · "))}</span>
      <h1>${escapeHtml(c.titulo)}</h1>
      ${c.textos ? `<p class="hero-sub">${escapeHtml(c.textos)}</p>` : ""}
      ${refs.length ? `<details class="refs"><summary>Passagens citadas (${refs.length})</summary><div class="chips">${refs.map(botaoRef).join("")}</div></details>` : ""}
    </header>
    <div class="galeria">${c.imagens
      .map(
        (im, n) => `<figure class="card vista">
          <button type="button" class="vista-img" data-vista="${n}" aria-label="Ampliar a vista ${n + 1}"><img src="${im.src}" alt="${escapeHtml(im.legenda)}" loading="lazy"></button>
          <figcaption>${escapeHtml(im.legenda)}</figcaption>
        </figure>`,
      )
      .join("")}</div>
    <article class="card prose">${c.html}</article>`;
  ligarRefs();
  app.querySelectorAll<HTMLButtonElement>("[data-vista]").forEach((b) =>
    b.addEventListener("click", () => ampliar(c, Number(b.dataset.vista))),
  );
}

/** Mostra uma vista em tela cheia; setas trocam de vista, Esc ou clique fecham. */
function ampliar(c: Cenario, n: number): void {
  const caixa = document.createElement("div");
  caixa.className = "lupa";
  caixa.setAttribute("role", "dialog");
  caixa.setAttribute("aria-modal", "true");
  const mostrar = () => {
    const im = c.imagens[n];
    caixa.innerHTML = `<img src="${im.src}" alt="${escapeHtml(im.legenda)}"><p>${escapeHtml(im.legenda)} <small>(${n + 1}/${c.imagens.length})</small></p>`;
  };
  const fechar = () => {
    caixa.remove();
    document.removeEventListener("keydown", teclas);
  };
  const teclas = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") fechar();
    else if (ev.key === "ArrowRight") (n = (n + 1) % c.imagens.length), mostrar();
    else if (ev.key === "ArrowLeft") (n = (n - 1 + c.imagens.length) % c.imagens.length), mostrar();
  };
  caixa.addEventListener("click", fechar);
  document.addEventListener("keydown", teclas);
  mostrar();
  document.body.appendChild(caixa);
}

function cartoesPersonagens(): string {
  // a lista dos personagens em tabela, na ordem da Bíblia (o pastor escolhe por ela)
  return `<div class="card tabela-pers"><table>
    <thead><tr><th>#</th><th>Personagem</th><th>Textos</th><th>Capítulos</th></tr></thead>
    <tbody>${dados.personagens
      .map(
        (l, i) => `<tr data-href="#personagem-${l.id}" tabindex="0" role="link">
        <td class="tp-n">${i + 1}</td>
        <td><a href="#personagem-${l.id}">${escapeHtml(l.titulo)}</a></td>
        <td>${escapeHtml(l.autor)}</td>
        <td class="tp-n">${l.partes.length}</td>
      </tr>`,
      )
      .join("")}</tbody></table></div>`;
}

function cartoesAnotacoes(): string {
  return dados.anotacoes.length
    ? `<div class="resultados">${dados.anotacoes
        .map(
          (l) => `<a class="card res livro-card" href="#anotacao-${l.id}">
        <span class="rotulo">${l.partes.length} ${l.partes.length === 1 ? "passagem" : "passagens"}</span>
        <strong>${escapeHtml(l.titulo)}</strong>
        <span class="res-trecho">${l.partes.map((p) => escapeHtml(p.titulo)).join(" · ")}</span>
      </a>`,
        )
        .join("")}</div>`
    : `<div class="card vazio-card"><p>Nenhuma anotação ainda.</p></div>`;
}

function vAnotacoes(): void {
  app.innerHTML = `${secao("Anotações", "as meditações, passagem por passagem")}${cartoesAnotacoes()}`;
}

function vPersonagens(): void {
  app.innerHTML = `${secao("Personagens", "vidas da Bíblia, do começo ao fim")}${cartoesPersonagens()}`;
}

function vPregadores(): void {
  app.innerHTML = `${secao("Pregadores", "vida, teologia e pregação")}${
    dados.pregadores.length
      ? `<div class="resultados">${dados.pregadores
          .map(
            (l) => `<a class="card res livro-card" href="#pregador-${l.id}">
              <span class="rotulo">${escapeHtml(l.autor || "Pregador")}</span>
              <strong>${escapeHtml(l.titulo)}</strong>
              <span class="res-trecho">${l.partes.map((p) => escapeHtml(p.titulo)).join(" · ")}</span>
            </a>`,
          )
          .join("")}</div>`
      : vazioPregadores
  }`;
}

/* ---------- filtro de sermões por livro (pregadores com partes de sermões "### Livro c:v — título") ---------- */

type Sermao = { livro: string; ordem: number; cap: number; vers: number; ref: string; titulo: string; html: string; parte: number };
const cacheSermoes = new Map<string, Sermao[]>();
const NOMES_ORDEM: [string, number][] = Object.entries(NOME_LIVRO).map(([a, nome]) => [nome, ORDEM_LIVRO[a]]);

/** Todas as fichas de sermão do pregador, de todas as partes, em ordem bíblica. */
function sermoesDe(l: Leitura): Sermao[] {
  const pronto = cacheSermoes.get(l.id);
  if (pronto) return pronto;
  const lista: Sermao[] = [];
  const nomes = [...NOMES_ORDEM].sort((a, b) => b[0].length - a[0].length);
  l.partes.forEach((pt, parte) => {
    if (!pt.html.includes("<h3")) return;
    const doc = new DOMParser().parseFromString(`<div>${pt.html}</div>`, "text/html");
    for (const h of Array.from(doc.querySelectorAll("h3"))) {
      const t = (h.textContent || "").trim();
      const tt = t.replace(/^Salmo\s/, "Salmos ");
      const achado = nomes.find(([nome]) => tt.startsWith(nome + " "));
      if (!achado) continue;
      const resto = tt.slice(achado[0].length + 1);
      const m = /^(\d+)(?::(\d+))?/.exec(resto);
      if (!m) continue;
      const sep = t.indexOf(" — ");
      let html = h.outerHTML;
      for (let el = h.nextElementSibling; el && !/^H[1-3]$/.test(el.tagName); el = el.nextElementSibling) html += el.outerHTML;
      lista.push({
        livro: achado[0], ordem: achado[1], cap: Number(m[1]), vers: Number(m[2] || 0),
        ref: sep > 0 ? t.slice(0, sep) : t, titulo: sep > 0 ? t.slice(sep + 3) : "", html, parte,
      });
    }
  });
  lista.sort((a, b) => a.ordem - b.ordem || a.cap - b.cap || a.vers - b.vers);
  cacheSermoes.set(l.id, lista);
  return lista;
}

function filtroSermoes(l: Leitura): string {
  const lista = sermoesDe(l);
  const livros = new Map<string, number>();
  for (const x of lista) livros.set(x.livro, (livros.get(x.livro) || 0) + 1);
  return `<div class="filtros filtro-sermoes">
      <label><span>Sermões por livro da Bíblia</span><select id="fs-livro"><option value="">Todos os livros (${lista.length})</option>${[...livros]
        .map(([nome, q]) => `<option value="${escapeHtml(nome)}">${escapeHtml(nome)} (${q})</option>`)
        .join("")}</select></label>
      <label><span>Buscar sermão</span><input type="search" id="fs-busca" placeholder="Título ou versículo, ex.: 8:28, oração" autocomplete="off"></label>
    </div>
    <div id="fs-res" hidden></div>`;
}

function ligarFiltroSermoes(l: Leitura): void {
  const sel = $("#fs-livro") as HTMLSelectElement | null;
  const busca = $("#fs-busca") as HTMLInputElement | null;
  const res = $("#fs-res") as HTMLElement | null;
  const parte = $("#texto-parte") as HTMLElement | null;
  if (!sel || !busca || !res || !parte) return;
  const chave = `fs-${l.id}`;
  const salvo = JSON.parse(sessionStorage.getItem(chave) || "{}") as { livro?: string; q?: string };
  if (salvo.livro && [...sel.options].some((o) => o.value === salvo.livro)) sel.value = salvo.livro;
  if (salvo.q) busca.value = salvo.q;
  const aplicar = () => {
    const livro = sel.value;
    const q = norm(busca.value.trim());
    sessionStorage.setItem(chave, JSON.stringify({ livro, q: busca.value }));
    if (!livro && !q) {
      res.hidden = true;
      res.innerHTML = "";
      parte.hidden = false;
      return;
    }
    const achados = sermoesDe(l).filter((x) => (!livro || x.livro === livro) && (!q || norm(`${x.ref} ${x.titulo}`).includes(q)));
    const onde = [livro, busca.value.trim() && `“${busca.value.trim()}”`].filter(Boolean).join(" · ");
    res.innerHTML = `<p class="fs-conta"><b>${achados.length} ${achados.length === 1 ? "sermão" : "sermões"}</b> · ${escapeHtml(onde)} <button type="button" class="fs-limpar">Limpar filtro</button></p>
      ${achados.length ? `<ul class="fs-indice">${achados.map((x, i) => `<li><a href="#fs-${i}" data-fs="${i}">${escapeHtml(x.ref)}</a>${x.titulo ? ` — ${escapeHtml(x.titulo)}` : ""}</li>`).join("")}</ul>` : "<p>Nenhum sermão encontrado.</p>"}
      ${achados.map((x, i) => `<section class="fs-sermao" id="fs-${i}">${x.html}</section>`).join("")}`;
    res.hidden = false;
    parte.hidden = true;
    res.querySelector(".fs-limpar")!.addEventListener("click", () => {
      sel.value = "";
      busca.value = "";
      aplicar();
      sel.focus();
    });
    for (const a of Array.from(res.querySelectorAll<HTMLAnchorElement>("a[data-fs]")))
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        document.getElementById(`fs-${a.dataset.fs}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
      });
  };
  sel.addEventListener("change", aplicar);
  let t = 0;
  busca.addEventListener("input", () => {
    clearTimeout(t);
    t = window.setTimeout(aplicar, 200);
  });
  if (sel.value || busca.value) aplicar();
}

function vLeitura(l: Leitura, n: number, base = "leitura", voltar = "#leituras", voltarTxt = "Estudos de Livros", rotuloPadrao = "Livro"): void {
  const p = l.partes[n] ?? l.partes[0];
  n = l.partes.indexOf(p);
  app.innerHTML = `
    <a href="${voltar}" class="voltar">← ${escapeHtml(voltarTxt)}</a>
    <header class="hero hero-livro">
      <span class="rotulo">${escapeHtml(l.autor || rotuloPadrao)}</span>
      <h1>${escapeHtml(l.titulo)}</h1>
      <div class="acoes-leitor">
        <button type="button" class="exportar apresentar" id="apresentar">${ICONE.play}Apresentação</button>
        ${temAlvo(p.html) ? `<button type="button" class="exportar alvo" id="alvo">${ICONE.alvo}Mensagem Alvo</button>` : ""}
        <button type="button" class="exportar" id="exportar-pdf">${ICONE.baixar}${base === "personagem" ? `Exportar PDF completo (${l.partes.length} capítulos)` : "Exportar PDF desta parte"}</button>
      </div>
    </header>
    <div class="livro-grade">
      <nav class="card indice" aria-label="Partes">
        <h3 class="rotulo">Partes</h3>
        <ol>${l.partes
          .map((x, i) => `<li><a href="#${base}-${l.id}-p${i}"${i === n ? ' class="atual" aria-current="true"' : ""}>${escapeHtml(x.titulo)}</a></li>`)
          .join("")}</ol>
      </nav>
      <article class="card prose livro-texto" id="texto">
        ${base === "pregador" && sermoesDe(l).length >= 20 && sermoesDe(l).some((x) => x.parte === n) ? filtroSermoes(l) : ""}
        <div id="texto-parte">${p.html}</div>
        <nav class="paginacao">
          ${n > 0 ? `<a href="#${base}-${l.id}-p${n - 1}">← ${escapeHtml(l.partes[n - 1].titulo)}</a>` : "<span></span>"}
          ${n < l.partes.length - 1 ? `<a href="#${base}-${l.id}-p${n + 1}">${escapeHtml(l.partes[n + 1].titulo)} →</a>` : ""}
        </nav>
      </article>
    </div>`;
  ligarFiltroSermoes(l);
  ligarRefs();
  const btPdf = $("#exportar-pdf") as HTMLButtonElement;
  btPdf.addEventListener("click", () =>
    base === "personagem"
      ? exportarPdfCompleto(btPdf, "Personagem · " + [l.titulo, l.autor].filter(Boolean).join(" · "), l.titulo, l.partes.map((x) => ({ titulo: x.titulo, html: x.html })))
      : exportarPdf(btPdf, [l.titulo, l.autor].filter(Boolean).join(" · "), p.titulo, p.html),
  );
  $("#apresentar")!.addEventListener("click", () => apresentar([l.titulo, l.autor].filter(Boolean).join(" · "), p.titulo, p.html));
  $("#alvo")?.addEventListener("click", () => mensagemAlvo([l.titulo, l.autor].filter(Boolean).join(" · "), p.titulo, p.html));
  const primeiro = realcar($("#texto")!);
  if (primeiro) primeiro.scrollIntoView({ block: "center" });
  else window.scrollTo(0, 0);
}

/* ---------- busca ---------- */

/** Nome da parte do estudo ("4. Exposição fiel") onde está a posição dada. */
function parteDe(texto: string, pos: number): string {
  let achou = "";
  for (const m of texto.slice(0, pos).matchAll(/^(\d{1,2})\.\s+([^\n]{3,60})$/gm)) achou = `${m[1]}. ${m[2]}`;
  return achou;
}

type ResL = { l: Livro; c: number; i: number; html: string; p: number };

function vBusca(q: string): void {
  const ref = refDaBusca(q);
  const termos = ref ? [] : termosDe(q);
  const frase = norm(q).trim().replace(/\s+/g, " ");
  const comFrase = !ref && (termos.length > 1 || frase !== termos[0]);
  const termosRef = ref
    ? ref.c === undefined
      ? [norm(NOME_LIVRO[ref.l] ?? ref.l), norm(`${ref.l} `)]
      : [norm(`${NOME_LIVRO[ref.l] ?? ref.l} ${ref.c}`), norm(`${ref.l} ${ref.c}`)]
    : [];
  const temTodos = (txt: string) => termos.every((t) => ocorrencias(txt, [t]).length > 0);
  const realce = (txt: string) => (comFrase && ocorrencias(txt, [frase]).length ? [frase] : termos);
  const pontos = (txt: string) => (comFrase ? ocorrencias(txt, [frase]).length * 20 : 0) + ocorrencias(txt, termos).length;

  const rE: Array<{ e: Estudo; html: string; p: number }> = [];
  const rS: Array<{ e: Estudo; html: string; p: number }> = [];
  const rSe: Array<{ e: Estudo; html: string; p: number }> = [];
  for (const e of dados.sermoes) {
    if (ref) {
      if (e.refs.some((r) => refCasa(ref, r))) rSe.push({ e, p: 1, html: `<span class="res-trecho">${trecho(e.texto, termosRef)}</span>` });
    } else if (termos.length && temTodos(`${e.titulo}\n${e.texto}`))
      rSe.push({ e, p: pontos(e.texto), html: `<span class="res-trecho">${trecho(e.texto, realce(e.texto))}</span>` });
  }
  rSe.sort((a, b) => b.p - a.p);
  const rLe: Array<{ l: Leitura; n: number; html: string; p: number }> = [];
  const rPr: Array<{ l: Leitura; n: number; html: string; p: number; base: string }> = [];
  for (const [l, base] of [...dados.pregadores.map((x) => [x, "pregador"] as const), ...dados.personagens.map((x) => [x, "personagem"] as const), ...dados.anotacoes.map((x) => [x, "anotacao"] as const), ...dados.encontro.map((x) => [x, "encontro"] as const)])
    l.partes.forEach((pt, n) => {
      if (ref) {
        if (pt.refs.some((r) => refCasa(ref, r))) rPr.push({ l, n, base, p: 1, html: `<span class="res-trecho">${trecho(pt.texto, termosRef)}</span>` });
      } else if (termos.length && temTodos(`${l.titulo}\n${pt.titulo}\n${pt.texto}`))
        rPr.push({ l, n, base, p: pontos(pt.texto), html: `<span class="res-trecho">${trecho(pt.texto, realce(pt.texto))}</span>` });
    });
  rPr.sort((a, b) => b.p - a.p);
  for (const l of dados.leituras)
    l.partes.forEach((pt, n) => {
      if (ref) {
        if (pt.refs.some((r) => refCasa(ref, r))) rLe.push({ l, n, p: 1, html: `<span class="res-trecho">${trecho(pt.texto, termosRef)}</span>` });
      } else if (termos.length && temTodos(`${pt.titulo}\n${pt.texto}`))
        rLe.push({ l, n, p: pontos(pt.texto), html: `<span class="res-trecho">${trecho(pt.texto, realce(pt.texto))}</span>` });
    });
  rLe.sort((a, b) => b.p - a.p);
  const rG = ref || !termos.length ? [] : dados.glossario.filter((t) => temTodos(textoTermo(t)));
  const rL: ResL[] = [];
  const secoes: Array<{ l: Livro; c: number }> = [];

  for (const e of dados.esbocos) {
    if (ref) {
      const achadas = refsUnicas(e.refs.filter((r) => refCasa(ref, r)));
      if (achadas.length) rS.push({ e, p: achadas.length, html: `<span class="chips">${achadas.map((r) => chip(refTexto(r), "ref")).join("")}</span>` });
    } else if (termos.length && temTodos(`${e.titulo}\n${e.texto}`)) {
      rS.push({ e, p: pontos(`${e.titulo}\n${e.texto}`), html: `<span class="res-trecho">${trecho(e.texto, realce(e.texto))}</span>` });
    }
  }
  for (const e of dados.estudos) {
    if (ref) {
      const achadas = refsUnicas(e.refs.filter((r) => refCasa(ref, r)));
      if (achadas.length)
        rE.push({
          e,
          p: achadas.length,
          html: `<span class="chips">${achadas.map((r) => chip(refTexto(r), "ref")).join("")}</span><span class="res-trecho">${trecho(e.texto, termosRef)}</span>`,
        });
    } else if (termos.length && temTodos(`${e.titulo}\n${e.texto}`)) {
      const occ = ocorrencias(e.texto, realce(e.texto));
      const parte = occ.length ? parteDe(e.texto, occ[0][0]) : "";
      rE.push({
        e,
        p: pontos(`${e.titulo}\n${e.texto}`),
        html: `${parte ? `<span class="parte">${escapeHtml(parte)}</span>` : ""}<span class="res-trecho">${trecho(e.texto, realce(e.texto))}</span>`,
      });
    }
  }
  for (const l of dados.livros)
    l.capitulos.forEach((c, ci) => {
      if (!ref && termos.length && temTodos(c.titulo)) secoes.push({ l, c: ci });
      c.blocos.forEach((b, bi) => {
        if (ref) {
          if (b.refs?.some((r) => refCasa(ref, r))) rL.push({ l, c: ci, i: bi, p: 0, html: escapeHtml(b.x.length > 320 ? b.x.slice(0, 320) + " …" : b.x) });
        } else if (termos.length && temTodos(b.x)) rL.push({ l, c: ci, i: bi, p: pontos(b.x), html: trecho(b.x, realce(b.x), 150) });
      });
    });
  rE.sort((a, b) => b.p - a.p);
  rS.sort((a, b) => b.p - a.p);
  rL.sort((a, b) => b.p - a.p);
  const destaque = ref ? [] : comFrase ? [frase] : termos;
  const destaqueAlt = comFrase ? termos : [];

  const nada = !rE.length && !rPr.length && !rS.length && !rG.length && !rLe.length && !rSe.length && !rL.length && !secoes.length;
  const outro = ref && !dados.painel.livros.includes(ref.l) ? painelDoLivro(ref.l) : undefined;
  const avisoOutro = outro
    ? `<div class="card vazio-card"><p><b>${escapeHtml(NOME_LIVRO[ref!.l] ?? ref!.l)}</b> fica no painel <b>${escapeHtml(outro.nome)}</b>.${
        linkPainel(outro) ? ` <a href="${escapeHtml(linkPainel(outro))}"${foraDoClaude ? "" : ' target="_blank" rel="noopener"'}>Abrir o painel ${escapeHtml(outro.nome)}${foraDoClaude ? "" : " ↗"}</a>` : ""
      }</p><p>Abaixo, o que este painel tem sobre a passagem.</p></div>`
    : "";
  app.innerHTML = `
    ${secao(ref ? refTexto(ref, true) : `“${q}”`, ref ? "passagem" : "tema")}
    ${avisoOutro}
    ${
      nada
        ? `<div class="card vazio-card"><p>Nada encontrado para <b>${escapeHtml(q)}</b>.</p>
           <p>A busca procura só neste painel (${escapeHtml(dados.painel.nome)}). Para outros livros, abra o painel correspondente.</p></div>${barraPaineis()}`
        : ""
    }
    ${
      secoes.length
        ? `<h3 class="grupo">Seções dos livros</h3><div class="lista-secoes">${secoes
            .map((s) => `<a class="card secao-link" href="#livro-${s.l.id}-c${s.c}"><span class="rotulo">${escapeHtml(s.l.titulo)}</span>${escapeHtml(s.l.capitulos[s.c].titulo)}</a>`)
            .join("")}</div>`
        : ""
    }
    ${
      rE.length
        ? `<h3 class="grupo">Estudos</h3><div class="resultados">${rE
            .map(
              (r) => `<a class="card res" href="#estudo-${r.e.id}" data-destaque="1">
                <span class="rotulo">${escapeHtml([r.e.tipo, r.e.serie].filter(Boolean).join(" · "))}</span>
                <strong>${escapeHtml(r.e.titulo)}</strong>${r.html}</a>`,
            )
            .join("")}</div>`
        : ""
    }
    ${
      rSe.length
        ? `<h3 class="grupo">Sermões pregados</h3><div class="resultados">${rSe
            .map(
              (r) => `<a class="card res" href="#sermao-${r.e.id}" data-destaque="1">
                <span class="rotulo">${escapeHtml(["O Comum Extraordinário", r.e.serie].join(" · "))}</span>
                <strong>${escapeHtml(r.e.titulo)}</strong>${r.html}</a>`,
            )
            .join("")}</div>`
        : ""
    }
    ${
      rLe.length
        ? `<h3 class="grupo">Estudos de livros</h3><div class="resultados">${rLe
            .map(
              (r) => `<a class="card res" href="#leitura-${r.l.id}-p${r.n}" data-destaque="1">
                <span class="rotulo">${escapeHtml([r.l.titulo, r.l.autor].filter(Boolean).join(" · "))}</span>
                <strong>${escapeHtml(r.l.partes[r.n].titulo)}</strong>${r.html}</a>`,
            )
            .join("")}</div>`
        : ""
    }
    ${
      rPr.length
        ? `<h3 class="grupo">${dados.anotacoes.length ? "Anotações" : dados.personagens.length ? "Personagens" : "Pregadores e Encontro com a Palavra"}</h3><div class="resultados">${rPr
            .map(
              (r) => `<a class="card res" href="#${r.base}-${r.l.id}-p${r.n}" data-destaque="1">
                <span class="rotulo">${escapeHtml(r.l.titulo)}</span>
                <strong>${escapeHtml(r.l.partes[r.n].titulo)}</strong>${r.html}</a>`,
            )
            .join("")}</div>`
        : ""
    }
    ${rG.length ? `<h3 class="grupo">Glossário</h3><div class="termos">${rG.slice(0, 12).map(cartaoTermo).join("")}</div>` : ""}
    ${
      rS.length
        ? `<h3 class="grupo">Esboços homiléticos</h3><div class="resultados">${rS
            .map(
              (r) => `<a class="card res" href="#esboco-${r.e.id}" data-destaque="1">
                <span class="rotulo">${escapeHtml(["Esboço", r.e.tipo, r.e.serie].filter(Boolean).join(" · "))}</span>
                <strong>${escapeHtml(r.e.titulo)}</strong>${r.html}</a>`,
            )
            .join("")}</div>`
        : ""
    }
    ${
      rL.length
        ? `<h3 class="grupo">Nos livros</h3><div class="resultados">${rL
            .slice(0, 60)
            .map(
              (r, k) => `<button type="button" class="card res" data-k="${k}">
                <span class="rotulo">${escapeHtml(r.l.titulo)} · ${escapeHtml(r.l.capitulos[r.c].titulo)}</span>
                <span class="res-trecho">${r.html}</span></button>`,
            )
            .join("")}</div>${rL.length > 60 ? `<p class="nota">Mostrando os 60 trechos mais relevantes. Refine a busca para ver outros.</p>` : ""}`
        : ""
    }`;

  const sair = () => {
    estado.busca = "";
    campoBusca.value = "";
  };
  app.querySelectorAll<HTMLAnchorElement>("a.res, a.secao-link").forEach((a) =>
    a.addEventListener("click", () => {
      estado.destaque = a.dataset.destaque ? destaque : [];
      estado.destaqueAlt = a.dataset.destaque ? destaqueAlt : [];
      sair();
    }),
  );
  app.querySelectorAll<HTMLButtonElement>("button.res").forEach((b) =>
    b.addEventListener("click", () => {
      const r = rL[Number(b.dataset.k)];
      sair();
      estado.destaque = destaque;
      estado.destaqueAlt = destaqueAlt;
      estado.alvo = `p-${r.c}-${r.i}`;
      ir(`livro-${r.l.id}-c${r.c}`);
    }),
  );
}

/* ---------- roteador ---------- */

function render(): void {
  if (!dados) return;
  const rota = decodeURIComponent(location.hash.slice(1)) || "inicio";
  abas(rota);
  if (estado.busca.trim()) return vBusca(estado.busca.trim());
  if (rota === "estudos") return vEstudos();
  if (rota === "esbocos") return vEsbocos();
  if (rota === "glossario") return vGlossario();
  if (rota === "leituras") return vLeituras();
  if (rota === "sermoes") return vSermoes();
  if (rota === "pregadores") return vPregadores();
  if (rota === "personagens") return vPersonagens();
  if (rota === "anotacoes") return vAnotacoes();
  if (rota === "cenarios") return vCenarios();
  if (rota.startsWith("cenario-")) return vCenario(rota.slice(8));
  if (rota === "encontro") return vEncontro();
  for (const l of dados.encontro) {
    const nome = [l.titulo, l.autor].filter(Boolean).join(" · ");
    if (rota === `encontro-${l.id}`) return vLeitura({ ...l, titulo: l.autor || l.titulo, autor: l.titulo }, 0, "encontro", "#encontro", "Encontro com a Palavra", nome);
    const m = new RegExp(`^encontro-${l.id}-p(\\d+)$`).exec(rota);
    if (m) return vLeitura({ ...l, titulo: l.autor || l.titulo, autor: l.titulo }, Number(m[1]), "encontro", "#encontro", "Encontro com a Palavra", nome);
  }
  for (const l of dados.anotacoes) {
    if (rota === `anotacao-${l.id}`) return vLeitura(l, 0, "anotacao", "#anotacoes", "Anotações", "Anotação");
    const m = new RegExp(`^anotacao-${l.id}-p(\\d+)$`).exec(rota);
    if (m) return vLeitura(l, Number(m[1]), "anotacao", "#anotacoes", "Anotações", "Anotação");
  }
  for (const l of dados.personagens) {
    if (rota === `personagem-${l.id}`) return vLeitura(l, 0, "personagem", "#personagens", "Personagens", "Personagem");
    const m = new RegExp(`^personagem-${l.id}-p(\\d+)$`).exec(rota);
    if (m) return vLeitura(l, Number(m[1]), "personagem", "#personagens", "Personagens", "Personagem");
  }
  for (const l of dados.pregadores) {
    if (rota === `pregador-${l.id}`) return vLeitura(l, 0, "pregador", "#pregadores", "Pregadores", "Pregador");
    const m = new RegExp(`^pregador-${l.id}-p(\\d+)$`).exec(rota);
    if (m) return vLeitura(l, Number(m[1]), "pregador", "#pregadores", "Pregadores", "Pregador");
  }
  if (rota.startsWith("sermao-")) return vSermao(rota.slice(7));
  for (const l of dados.leituras) {
    if (rota === `leitura-${l.id}`) return vLeitura(l, 0);
    const m = new RegExp(`^leitura-${l.id}-p(\\d+)$`).exec(rota);
    if (m) return vLeitura(l, Number(m[1]));
  }
  if (rota.startsWith("esboco-")) return vEsboco(rota.slice(7));
  if (rota === "manuscritos") return vManuscritos();
  if (rota === "paineis") return vPaineis();
  if (rota.startsWith("estudo-")) return vEstudo(rota.slice(7));
  for (const l of dados.livros) {
    if (rota === `livro-${l.id}`) return vLivro(l, 0);
    const m = new RegExp(`^livro-${l.id}-c(\\d+)$`).exec(rota);
    if (m) return vLivro(l, Number(m[1]));
  }
  vInicio();
}

let espera = 0;
campoBusca.addEventListener("input", () => {
  clearTimeout(espera);
  espera = window.setTimeout(() => {
    estado.busca = campoBusca.value;
    render();
  }, 160);
});
campoBusca.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") buscar("");
});
document.getElementById("form-busca")!.addEventListener("submit", (ev) => ev.preventDefault());
document.addEventListener("keydown", (ev) => {
  if (ev.key === "/" && !(ev.target as HTMLElement).closest("input,select,textarea")) {
    ev.preventDefault();
    campoBusca.focus();
  }
});
window.addEventListener("hashchange", () => {
  if (estado.busca) {
    estado.busca = "";
    campoBusca.value = "";
  }
  render();
});
carregarDados()
  .then((d) => {
    hidratar(d.estudos);
    hidratar(d.esbocos);
    dados = d;
    render();
  })
  .catch((e) => {
    app.innerHTML = `<div class="card vazio-card"><p>Não foi possível carregar os dados: ${escapeHtml(String(e))}</p></div>`;
  });

// a linha inteira da tabela de personagens abre o personagem (clique ou Enter)
document.addEventListener("click", (ev) => {
  const alvo = ev.target as HTMLElement;
  const tr = alvo.closest<HTMLElement>(".tabela-pers tr[data-href]");
  if (tr && !alvo.closest("a")) location.hash = tr.dataset.href!;
});
document.addEventListener("keydown", (ev) => {
  const tr = (ev.target as HTMLElement).closest?.<HTMLElement>(".tabela-pers tr[data-href]");
  if (tr && ev.key === "Enter") location.hash = tr.dataset.href!;
});

// aplicativo (GitHub Pages): o service worker guarda os painéis abertos para ler sem internet
if (/github\.io$/.test(location.hostname) && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("../../sw.js").catch(() => {});
}

// atalho de teclado: "/" leva à busca (como nas ferramentas de produtividade)
document.addEventListener("keydown", (ev) => {
  const alvo = ev.target as HTMLElement;
  if (ev.key !== "/" || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) || alvo.isContentEditable || document.body.classList.contains("ap-aberta")) return;
  const b = document.getElementById("busca") as HTMLInputElement | null;
  if (b) {
    ev.preventDefault();
    b.focus();
    b.select();
  }
});
