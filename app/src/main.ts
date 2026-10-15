import type { Dados, Estudo, Livro, RefData } from "./types.ts";
import { NOME_LIVRO, ORDEM_LIVRO, refCasa, refDaBusca, refTexto } from "./refs.ts";
import { $, dataBR, destacarDom, escapeHtml, fmt, norm, ocorrencias, termosDe, trecho } from "./util.ts";
import { esconderTip, graficoBarras, graficoColunas } from "./charts.ts";

const dados: Dados = JSON.parse(document.getElementById("dados")!.textContent!);
const app = document.getElementById("app")!;
const campoBusca = document.getElementById("busca") as HTMLInputElement;

const estado = {
  busca: "",
  destaque: [] as string[],
  alvo: "",
  filtro: { colecao: "", serie: "", tipo: "", livro: "" },
};

/* ---------- componentes ---------- */

const secao = (titulo: string, extra = "") =>
  `<h2 class="sec"><span>${escapeHtml(titulo)}</span>${extra ? `<small>${extra}</small>` : ""}</h2>`;

const kpi = (rotulo: string, valor: number, sub = "") =>
  `<div class="card kpi"><span class="kpi-rot">${escapeHtml(rotulo)}</span><strong class="kpi-num">${fmt(valor)}</strong>${
    sub ? `<span class="kpi-sub">${escapeHtml(sub)}</span>` : ""
  }</div>`;

const cartao = (titulo: string, corpo: string, cls = "") =>
  `<div class="card painel ${cls}"><h3 class="card-tit">${escapeHtml(titulo)}</h3>${corpo}</div>`;

const chip = (txt: string, cls = "") => `<span class="chip ${cls}">${escapeHtml(txt)}</span>`;

/* ---------- dados derivados ---------- */

function contarLivrosBiblicos(): Map<string, number> {
  const m = new Map<string, number>();
  const somar = (rs: RefData[]) => rs.forEach((r) => m.set(r.l, (m.get(r.l) ?? 0) + 1));
  dados.estudos.forEach((e) => somar(e.refs));
  dados.livros.forEach((l) => somar(l.refs));
  return m;
}

function refsUnicas(rs: RefData[]): RefData[] {
  const vistos = new Map<string, RefData>();
  for (const r of rs) vistos.set(refTexto(r), r);
  return [...vistos.values()].sort(
    (a, b) => (ORDEM_LIVRO[a.l] ?? 99) - (ORDEM_LIVRO[b.l] ?? 99) || (a.c ?? 0) - (b.c ?? 0) || (a.a ?? 0) - (b.a ?? 0),
  );
}

const totalRefs = () => refsUnicas([...dados.estudos.flatMap((e) => e.refs), ...dados.livros.flatMap((l) => l.refs)]).length;

/* ---------- navegação ---------- */

function ir(hash: string): void {
  if (location.hash === `#${hash}`) render();
  else location.hash = hash;
}

function buscar(q: string): void {
  campoBusca.value = q;
  estado.busca = q;
  render();
  campoBusca.focus();
}

function abas(rota: string): void {
  const nav = document.getElementById("abas")!;
  const itens: Array<[string, string, string]> = [
    ["painel", "Painel", ""],
    ["estudos", "Estudos", String(dados.estudos.length)],
    ...dados.livros.map((l): [string, string, string] => [`livro-${l.id}`, l.titulo, ""]),
  ];
  nav.innerHTML = itens
    .map(([h, t, n]) => {
      const ativo = !estado.busca && (rota === h || rota.startsWith(`${h}-`) || (h === "estudos" && rota.startsWith("estudo-")));
      return `<a href="#${h}" class="aba${ativo ? " ativa" : ""}" ${ativo ? 'aria-current="page"' : ""}>${escapeHtml(t)}${
        n ? `<b>${n}</b>` : ""
      }</a>`;
    })
    .join("");
}

/* ---------- visões ---------- */

function vPainel(): void {
  const palavrasEstudos = dados.estudos.reduce((s, e) => s + e.palavras, 0);
  const palavrasLivros = dados.livros.reduce((s, l) => s + l.palavras, 0);
  const recentes = [...dados.estudos].sort((a, b) => b.atualizado.localeCompare(a.atualizado)).slice(0, 6);
  const melhorDia = dados.atividade.reduce((m, a) => (a.n > m.n ? a : m), { d: "", n: 0 });

  app.innerHTML = `
    <header class="hero">
      <p class="hero-he" lang="he" dir="rtl">בְּמִדְבַּר</p>
      <h1>Bemidbar</h1>
      <p class="hero-sub">No deserto: estudos, sermões e livros em escrita.</p>
    </header>
    ${secao("Visão geral", `atualizado em ${dataBR(dados.gerado)}`)}
    <div class="kpis">
      ${kpi("Estudos", dados.estudos.length, `${new Set(dados.estudos.map((e) => e.serie)).size} séries`)}
      ${kpi("Palavras nos estudos", palavrasEstudos)}
      ${kpi("Referências bíblicas", totalRefs(), "passagens diferentes")}
      ${kpi("Palavras nos livros", palavrasLivros, `${dados.livros.length} livros em escrita`)}
    </div>
    ${secao("Evolução")}
    <div class="grade-2">
      ${cartao("Registros por dia", `<div id="g-evol"></div><p class="nota">Melhor dia: <b>${dataBR(melhorDia.d)}</b>, com ${fmt(melhorDia.n)} registros.</p>`, "largo")}
      ${cartao("Livros bíblicos mais citados", `<div id="g-livros"></div>`)}
    </div>
    ${secao("Estudos")}
    <div class="grade-2">
      ${cartao("Atualizados recentemente", tabelaEstudos(recentes, true), "largo")}
      ${cartao("Estudos por tipo", `<div id="g-tipos"></div>`)}
    </div>`;

  graficoColunas(
    $("#g-evol")!,
    dados.atividade.map((a) => ({
      rotulo: dataBR(a.d).slice(0, 5),
      valor: a.n,
      dica: `<span class="tip-rot">${dataBR(a.d)}</span><span class="tip-val">${fmt(a.n)} registros</span>`,
    })),
    "registros",
  );
  const contagem = [...contarLivrosBiblicos()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  graficoBarras(
    $("#g-livros")!,
    contagem.map(([l, n]) => ({ rotulo: NOME_LIVRO[l] ?? l, valor: n, acao: () => buscar(NOME_LIVRO[l] ?? l) })),
    "citações",
  );
  const tipos = new Map<string, number>();
  dados.estudos.forEach((e) => tipos.set(e.tipo, (tipos.get(e.tipo) ?? 0) + 1));
  graficoBarras(
    $("#g-tipos")!,
    [...tipos].sort((a, b) => b[1] - a[1]).map(([t, n]) => ({
      rotulo: t,
      valor: n,
      acao: () => {
        estado.filtro = { colecao: "", serie: "", tipo: t, livro: "" };
        ir("estudos");
      },
    })),
    "estudos",
  );
  ligarTabela();
}

function tabelaEstudos(lista: Estudo[], compacta = false): string {
  if (!lista.length) return `<p class="vazio">Nenhum estudo com esses filtros.</p>`;
  return `<div class="tabela-wrap"><table class="tabela">
    <thead><tr><th>Título</th>${compacta ? "" : "<th>Série</th>"}<th>Tipo</th><th>Atualizado</th>${
      compacta ? "" : '<th class="num">Palavras</th>'
    }</tr></thead>
    <tbody>${lista
      .map(
        (e) => `<tr data-id="${e.id}">
        <td><a href="#estudo-${e.id}">${escapeHtml(e.titulo)}</a>${compacta ? `<small class="sub">${escapeHtml(e.serie)}</small>` : ""}</td>
        ${compacta ? "" : `<td class="serie">${escapeHtml(e.serie)}</td>`}<td>${chip(e.tipo)}</td>
        <td class="mono">${dataBR(e.atualizado)}</td>${compacta ? "" : `<td class="num">${fmt(e.palavras)}</td>`}</tr>`,
      )
      .join("")}</tbody></table></div>`;
}

function ligarTabela(): void {
  app.querySelectorAll<HTMLTableRowElement>(".tabela tbody tr").forEach((tr) =>
    tr.addEventListener("click", (ev) => {
      if ((ev.target as HTMLElement).closest("a")) return;
      ir(`estudo-${tr.dataset.id}`);
    }),
  );
}

function vEstudos(): void {
  const f = estado.filtro;
  const opcoes = (vals: string[], atual: string, todos: string) =>
    `<option value="">${todos}</option>` +
    [...new Set(vals)].sort((a, b) => a.localeCompare(b, "pt")).map((v) => `<option${v === atual ? " selected" : ""}>${escapeHtml(v)}</option>`).join("");
  const livrosCitados = [...new Set(dados.estudos.flatMap((e) => e.refs.map((r) => r.l)))].sort(
    (a, b) => (ORDEM_LIVRO[a] ?? 99) - (ORDEM_LIVRO[b] ?? 99),
  );
  const lista = dados.estudos
    .filter(
      (e) =>
        (!f.colecao || e.colecao === f.colecao) &&
        (!f.serie || e.serie === f.serie) &&
        (!f.tipo || e.tipo === f.tipo) &&
        (!f.livro || e.refs.some((r) => r.l === f.livro)),
    )
    .sort((a, b) => b.atualizado.localeCompare(a.atualizado) || a.titulo.localeCompare(b.titulo, "pt"));

  app.innerHTML = `
    ${secao("Estudos", `${lista.length} de ${dados.estudos.length}`)}
    <div class="card filtros">
      <label><span>Coleção</span><select id="f-colecao">${opcoes(dados.estudos.map((e) => e.colecao), f.colecao, "Todas")}</select></label>
      <label><span>Série</span><select id="f-serie">${opcoes(dados.estudos.map((e) => e.serie), f.serie, "Todas")}</select></label>
      <label><span>Tipo</span><select id="f-tipo">${opcoes(dados.estudos.map((e) => e.tipo), f.tipo, "Todos")}</select></label>
      <label><span>Livro bíblico</span><select id="f-livro"><option value="">Todos</option>${livrosCitados
        .map((l) => `<option value="${l}"${l === f.livro ? " selected" : ""}>${escapeHtml(NOME_LIVRO[l] ?? l)}</option>`)
        .join("")}</select></label>
      <button type="button" class="btn-ghost" id="f-limpar">Limpar filtros</button>
    </div>
    <div class="card painel">${tabelaEstudos(lista)}</div>`;

  for (const k of ["colecao", "serie", "tipo", "livro"] as const) {
    ($(`#f-${k}`) as HTMLSelectElement).addEventListener("change", (ev) => {
      estado.filtro[k] = (ev.target as HTMLSelectElement).value;
      vEstudos();
    });
  }
  $("#f-limpar")!.addEventListener("click", () => {
    estado.filtro = { colecao: "", serie: "", tipo: "", livro: "" };
    vEstudos();
  });
  ligarTabela();
}

function vEstudo(id: string): void {
  const e = dados.estudos.find((x) => x.id === id);
  if (!e) return vEstudos();
  const refs = refsUnicas(e.refs);
  app.innerHTML = `
    <a href="#estudos" class="voltar">← Estudos</a>
    <article class="leitor">
      <header class="leitor-cab card">
        <p class="kpi-rot">${escapeHtml(e.colecao)} · ${escapeHtml(e.serie)}</p>
        <h1>${escapeHtml(e.titulo)}</h1>
        <div class="chips">${chip(e.tipo, "forte")}${chip(`${fmt(e.palavras)} palavras`)}${chip(`atualizado ${dataBR(e.atualizado)}`)}</div>
        ${
          refs.length
            ? `<details class="refs"><summary>${refs.length} referências bíblicas</summary><div class="chips">${refs
                .map((r) => `<button type="button" class="chip ref" data-ref="${escapeHtml(refTexto(r))}">${escapeHtml(refTexto(r))}</button>`)
                .join("")}</div></details>`
            : ""
        }
      </header>
      <div class="card prose" id="texto">${e.html}</div>
      <p class="caminho mono">${escapeHtml(e.caminho)}</p>
    </article>`;
  app.querySelectorAll<HTMLButtonElement>("[data-ref]").forEach((b) => b.addEventListener("click", () => buscar(b.dataset.ref!)));
  const primeiro = destacarDom($("#texto")!, estado.destaque);
  estado.destaque = [];
  if (primeiro) primeiro.scrollIntoView({ block: "center" });
  else window.scrollTo(0, 0);
}

function vLivro(l: Livro, cap: number): void {
  const c = l.capitulos[cap] ?? l.capitulos[0];
  const paragrafos = l.capitulos.reduce((s, x) => s + x.blocos.filter((b) => b.t === "p").length, 0);
  app.innerHTML = `
    <header class="hero hero-livro">
      <p class="kpi-rot">Livro em escrita</p>
      <h1>${escapeHtml(l.titulo)}</h1>
    </header>
    <div class="kpis">
      ${kpi("Seções", l.capitulos.length)}
      ${kpi("Parágrafos", paragrafos)}
      ${kpi("Palavras", l.palavras)}
      ${kpi("Referências bíblicas", refsUnicas(l.refs).length)}
    </div>
    ${secao("Leitura", escapeHtml(l.arquivo))}
    <div class="livro-grade">
      ${cartao("Seções por tamanho (palavras)", `<div id="g-caps"></div>`, "indice")}
      <article class="card prose livro-texto" id="texto">
        <p class="kpi-rot">Seção ${cap + 1} de ${l.capitulos.length}</p>
        <h2>${escapeHtml(c.titulo)}</h2>
        ${c.blocos
          .map((b, i) =>
            b.t === "h3" ? `<h3 id="p-${cap}-${i}">${escapeHtml(b.x)}</h3>` : `<p id="p-${cap}-${i}">${escapeHtml(b.x)}</p>`,
          )
          .join("")}
        <nav class="paginacao">
          ${cap > 0 ? `<a href="#livro-${l.id}-c${cap - 1}">← ${escapeHtml(l.capitulos[cap - 1].titulo)}</a>` : "<span></span>"}
          ${cap < l.capitulos.length - 1 ? `<a href="#livro-${l.id}-c${cap + 1}">${escapeHtml(l.capitulos[cap + 1].titulo)} →</a>` : ""}
        </nav>
      </article>
    </div>`;
  graficoBarras(
    $("#g-caps")!,
    l.capitulos.map((x, i) => ({ rotulo: x.titulo, valor: x.palavras, acao: () => ir(`livro-${l.id}-c${i}`) })),
    "palavras",
  );
  $("#g-caps")!.children[cap]?.classList.add("atual");
  const texto = $("#texto")!;
  let foco: Element | null = estado.alvo ? document.getElementById(estado.alvo) : null;
  if (foco) foco.classList.add("piscar");
  foco = destacarDom(texto, estado.destaque) ?? foco;
  estado.alvo = "";
  estado.destaque = [];
  if (foco) foco.scrollIntoView({ block: "center" });
  else window.scrollTo(0, 0);
}

function vBusca(q: string): void {
  const ref = refDaBusca(q);
  const termos = ref ? [] : termosDe(q);
  type ResE = { e: Estudo; n: number; html: string; p?: number };
  type ResL = { l: Livro; c: number; i: number; html: string; p?: number };
  const rE: ResE[] = [];
  const rL: ResL[] = [];

  if (ref) {
    for (const e of dados.estudos) {
      const n = e.refs.filter((r) => refCasa(ref, r)).length;
      if (n) rE.push({ e, n, html: refsUnicas(e.refs.filter((r) => refCasa(ref, r))).map((r) => chip(refTexto(r), "ref")).join(" ") });
    }
    for (const l of dados.livros)
      l.capitulos.forEach((c, ci) =>
        c.blocos.forEach((b, bi) => {
          if (b.refs?.some((r) => refCasa(ref, r))) rL.push({ l, c: ci, i: bi, html: escapeHtml(b.x.length > 260 ? b.x.slice(0, 260) + " …" : b.x) });
        }),
      );
  } else if (termos.length) {
    const frase = norm(q).trim().replace(/\s+/g, " ");
    const temFrase = termos.length > 1 || frase !== termos[0];
    const temTodos = (txt: string) => termos.every((t) => ocorrencias(txt, [t]).length > 0);
    const pontos = (txt: string) => (temFrase ? ocorrencias(txt, [frase]).length * 20 : 0) + ocorrencias(txt, termos).length;
    const realce = (txt: string) => (temFrase && ocorrencias(txt, [frase]).length ? [frase] : termos);
    for (const e of dados.estudos) {
      const alvo = `${e.titulo}\n${e.texto}`;
      if (!temTodos(alvo)) continue;
      const n = temFrase ? ocorrencias(alvo, [frase]).length : ocorrencias(alvo, termos).length;
      rE.push({ e, n, html: trecho(e.texto, realce(e.texto)), p: pontos(alvo) });
    }
    for (const l of dados.livros)
      l.capitulos.forEach((c, ci) =>
        c.blocos.forEach((b, bi) => {
          if (temTodos(b.x)) rL.push({ l, c: ci, i: bi, html: trecho(b.x, realce(b.x), 140), p: pontos(b.x) });
        }),
      );
    rL.sort((a, b) => (b.p ?? 0) - (a.p ?? 0));
    if (temFrase) termos.unshift(frase);
  }
  rE.sort((a, b) => (b.p ?? b.n) - (a.p ?? a.n));

  const titulo = ref ? `Passagem: ${refTexto(ref, true)}` : `Busca: “${q}”`;
  app.innerHTML = `
    ${secao(titulo, `${rE.length} estudos · ${rL.length} trechos nos livros`)}
    ${
      !rE.length && !rL.length
        ? `<div class="card painel vazio-grande"><p>Nada encontrado para <b>${escapeHtml(q)}</b>.</p><p class="nota">Tente um tema (“sal”, “makarios”) ou uma passagem (“Mt 5:13”, “Efésios 1”, “2 Reis 2”).</p></div>`
        : ""
    }
    ${
      rE.length
        ? `<h3 class="grupo">Estudos</h3><div class="resultados">${rE
            .map(
              (r, k) => `<button type="button" class="card res" data-k="e${k}">
              <span class="kpi-rot">${escapeHtml(r.e.serie)} · ${escapeHtml(r.e.tipo)}</span>
              <strong>${escapeHtml(r.e.titulo)}</strong>
              <span class="res-trecho">${r.html}</span>
              <span class="res-n mono">${fmt(r.n)} ${ref ? (r.n === 1 ? "citação" : "citações") : r.n === 1 ? "ocorrência exata" : "ocorrências exatas"}</span></button>`,
            )
            .join("")}</div>`
        : ""
    }
    ${
      rL.length
        ? `<h3 class="grupo">Nos livros</h3><div class="resultados">${rL
            .slice(0, 80)
            .map(
              (r, k) => `<button type="button" class="card res" data-k="l${k}">
              <span class="kpi-rot">${escapeHtml(r.l.titulo)} · ${escapeHtml(r.l.capitulos[r.c].titulo)}</span>
              <span class="res-trecho">${r.html}</span></button>`,
            )
            .join("")}</div>${rL.length > 80 ? `<p class="nota">Mostrando 80 de ${fmt(rL.length)} trechos. Refine a busca.</p>` : ""}`
        : ""
    }`;

  app.querySelectorAll<HTMLButtonElement>(".res").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.k!;
      const sair = () => {
        estado.busca = "";
        campoBusca.value = "";
      };
      if (k[0] === "e") {
        const r = rE[Number(k.slice(1))];
        sair();
        estado.destaque = termos;
        ir(`estudo-${r.e.id}`);
      } else {
        const r = rL[Number(k.slice(1))];
        sair();
        estado.destaque = termos;
        estado.alvo = `p-${r.c}-${r.i}`;
        ir(`livro-${r.l.id}-c${r.c}`);
      }
    }),
  );
}

/* ---------- roteador ---------- */

function render(): void {
  esconderTip();
  const rota = decodeURIComponent(location.hash.slice(1)) || "painel";
  abas(rota);
  document.body.classList.toggle("buscando", !!estado.busca.trim());
  if (estado.busca.trim()) return vBusca(estado.busca.trim());
  if (rota === "estudos") return vEstudos();
  if (rota.startsWith("estudo-")) return vEstudo(rota.slice(7));
  for (const l of dados.livros) {
    if (rota === `livro-${l.id}`) return vLivro(l, 0);
    const m = new RegExp(`^livro-${l.id}-c(\\d+)$`).exec(rota);
    if (m) return vLivro(l, Number(m[1]));
  }
  vPainel();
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
  if (ev.key === "/" && document.activeElement !== campoBusca && !(ev.target as HTMLElement).closest("input,select,textarea")) {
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
window.addEventListener("scroll", esconderTip, { passive: true });
render();
