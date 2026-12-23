// Devarim: desenvolver, editar e pregar sermões expositivos, sempre a partir de um texto-base.
import "./styles.css";
import { LIVROS, livroPorNome, ordemLivro } from "./livros.ts";
import {
  DEF, ORDEM_PADRAO, STATUS, type Bloco, type Sermao, type TipoBloco, assinatura, dataBR, novoBloco, novoId,
  novoSermao, nomeArquivo, referencia, separarVersos, vazio, faixa,
} from "./modelo.ts";
import * as db from "./db.ts";
import { garantir, exportarMd, importarMd } from "./md.ts";
import { documento } from "./documento.ts";
import { checklist } from "./checklist.ts";
import { guardar, escolherPasta, nomePasta, podeEscolherPasta, esquecerPasta } from "./arquivos.ts";
import { abrirSlides } from "./slides.ts";
import { gerarPdf } from "./pdf.ts";
import { gerarDocx } from "./docx.ts";
import { vPulpito } from "./pulpito.ts";
import { esc, $, $$, IC } from "./util.ts";
import * as sync from "./sync.ts";
import { montarBackup, normalizarBackup } from "./backup.ts";

declare global {
  interface Window { __ESTUDOS?: Record<string, { painel: string; id: string; titulo: string }> }
}

const app = $("#app")!;
let atual: Sermao | null = null;
let timerSalvar = 0;
let sujo = false; // há alteração ainda não gravada
const filtro = { q: "", status: "", livro: "" };

/* ---------------- rotas ---------------- */
async function rota() {
  const h = decodeURIComponent(location.hash.slice(1));
  fecharDialogo();
  if (h === "novo") return vNovo();
  if (h === "ajustes") return vAjustes();
  let m = /^s-([a-z0-9]+)-pulpito$/.exec(h);
  if (m) {
    const s = await carregar(m[1]);
    return s ? vPulpito(app, s) : irPara("");
  }
  m = /^s-([a-z0-9]+)$/.exec(h);
  if (m) {
    const s = await carregar(m[1]);
    return s ? vEditor(s) : irPara("");
  }
  return vLista();
}
const irPara = (h: string) => {
  if (location.hash.slice(1) === h) rota();
  else location.hash = h;
};
async function carregar(id: string) {
  if (atual?.id === id && sujo) return atual;
  await salvarAgora();
  const s = await db.obter(id);
  if (s) garantir(s);
  atual = s ?? null;
  return atual;
}

/* ---------------- salvamento automático ---------------- */
function marcarAlterado() {
  if (!atual) return;
  atual.alteradoEm = new Date().toISOString();
  sujo = true;
  clearTimeout(timerSalvar);
  estadoSalvo("Salvando…");
  timerSalvar = window.setTimeout(salvarAgora, 450);
  atualizarPendencias();
}
async function salvarAgora() {
  clearTimeout(timerSalvar);
  timerSalvar = 0;
  if (!atual || !sujo) return;
  try {
    sujo = false;
    await db.salvar(atual);
    const d = new Date();
    estadoSalvo(`Salvo às ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
  } catch {
    sujo = true;
    estadoSalvo("Não foi possível salvar neste aparelho");
  }
}
function estadoSalvo(t: string) {
  const el = $("#salvo");
  if (el) el.textContent = t;
}
addEventListener("pagehide", () => void salvarAgora());
document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && void salvarAgora());

const pendente = (s: Sermao) => s.exportadoHash !== assinatura(s);

/* ---------------- cabeçalho do app ---------------- */
const topo = (miolo: string) => `
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <header class="topo"><div class="topo-in">
    <a class="marca" href="#" aria-label="Devarim, lista de sermões"><span class="mk" lang="he">ד</span><b>Devarim</b></a>
    ${miolo}
  </div></header>`;

/* ---------------- lista ---------------- */
async function vLista() {
  await salvarAgora();
  atual = null;
  const todos = (await db.listar()).sort((a, b) => (b.alteradoEm || "").localeCompare(a.alteradoEm || ""));
  const pasta = podeEscolherPasta() ? await nomePasta() : null;
  const livrosUsados = [...new Set(todos.map((s) => s.livro))].sort((a, b) => ordemLivro(a) - ordemLivro(b));
  app.innerHTML = `${topo(`
    <span class="sp"></span>
    <a class="bt sec" href="#ajustes" aria-label="Ajustes">${IC.ajustes}<span>Ajustes</span></a>
    <label class="bt sec" for="importar">${IC.subir}<span>Importar Markdown</span></label>
    <input type="file" id="importar" accept=".md,.markdown,text/markdown,text/plain" hidden>
    <a class="bt pri" href="#novo">${IC.mais}<span>Novo sermão</span></a>`)}
  <main id="conteudo" class="pagina">
    <div class="cab-pag">
      <div><h1>Sermões</h1><p class="sub">Todo sermão nasce de um texto. ${todos.length ? `${todos.length} no aparelho.` : ""}</p></div>
    </div>
    ${
      todos.length
        ? `<div class="filtros">
      <label class="campo-busca"><span class="vh">Buscar</span><input id="f-q" type="search" placeholder="Buscar por título, livro ou referência (ex.: Rm 8)" value="${esc(filtro.q)}"></label>
      <label><span class="vh">Livro</span><select id="f-livro"><option value="">Todos os livros</option>${livrosUsados.map((l) => `<option${l === filtro.livro ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      <label><span class="vh">Status</span><select id="f-status"><option value="">Todos os status</option>${STATUS.map((s) => `<option value="${s.id}"${s.id === filtro.status ? " selected" : ""}>${s.nome}</option>`).join("")}</select></label>
    </div>
    <div class="tabela-wrap"><table class="tabela" id="lista">
      <thead><tr><th>Referência</th><th>Título</th><th>Status</th><th>Data</th><th>Exportação</th></tr></thead>
      <tbody></tbody>
    </table></div>`
        : `<div class="vazio">
      <h2>Nenhum sermão ainda</h2>
      <p>Comece escolhendo o texto: livro, capítulo e versículos. A exposição se divide sozinha, um bloco por versículo, e cada bloco traz perguntas para guiar o estudo.</p>
      <a class="bt pri" href="#novo">${IC.mais}<span>Novo sermão</span></a>
    </div>`
    }
    <section class="nota-pasta">
      <h2>Onde ficam os sermões</h2>
      <p>No próprio aparelho, salvos a cada alteração, e funcionam sem internet. ${sync.estado().conectado ? `Sincronizados com o GitHub (<span data-sync-status>${esc(sync.textoStatus())}</span>).` : `Para não perder nada ao limpar o navegador ou trocar de aparelho, ligue a sincronização em <a href="#ajustes">Ajustes</a>.`}</p>
      ${
        podeEscolherPasta()
          ? `<p>Exportações: ${pasta ? `gravadas na pasta <b>${esc(pasta)}</b>.` : "vão para Downloads."} <button class="bt-link" id="pasta">${pasta ? "Trocar a pasta" : "Escolher a pasta devarim/sermoes"}</button>${pasta ? ` · <button class="bt-link" id="esquecer">Voltar a usar Downloads</button>` : ""}</p>`
          : `<p>Exportações vão para a pasta de downloads do aparelho.</p>`
      }
    </section>
  </main>`;
  const corpo = $("#lista tbody");
  const desenhar = () => {
    if (!corpo) return;
    const q = filtro.q.trim().toLowerCase();
    const n = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const lista = todos.filter((s) => {
      if (filtro.status && s.status !== filtro.status) return false;
      if (filtro.livro && s.livro !== filtro.livro) return false;
      if (!q) return true;
      const l = livroPorNome(s.livro);
      const alvo = n([s.titulo, referencia(s), l?.abrev ? `${l.abrev} ${s.capitulo}:${s.vIni}` : "", s.ocasiao].join(" "));
      return n(q).split(/\s+/).every((p) => alvo.includes(p));
    });
    corpo.innerHTML = lista.length
      ? lista
          .map(
            (s) => `<tr data-href="#s-${s.id}" tabindex="0">
        <td class="ref"><a href="#s-${s.id}">${esc(referencia(s))}</a></td>
        <td>${s.titulo ? esc(s.titulo) : '<span class="mudo">Sem título</span>'}</td>
        <td><span class="status st-${s.status}">${STATUS.find((x) => x.id === s.status)?.nome}</span></td>
        <td class="num">${esc(dataBR(s.data))}</td>
        <td>${pendente(s) ? '<span class="aviso">Não exportado</span>' : '<span class="ok">Em dia</span>'}</td>
      </tr>`,
          )
          .join("")
      : `<tr><td colspan="5" class="mudo">Nada encontrado com esses filtros.</td></tr>`;
  };
  desenhar();
  $("#f-q")?.addEventListener("input", (e) => ((filtro.q = (e.target as HTMLInputElement).value), desenhar()));
  $("#f-livro")?.addEventListener("change", (e) => ((filtro.livro = (e.target as HTMLSelectElement).value), desenhar()));
  $("#f-status")?.addEventListener("change", (e) => ((filtro.status = (e.target as HTMLSelectElement).value), desenhar()));
  corpo?.addEventListener("click", (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>("tr[data-href]");
    if (tr && !(e.target as HTMLElement).closest("a")) location.hash = tr.dataset.href!;
  });
  corpo?.addEventListener("keydown", (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>("tr[data-href]");
    if (tr && e.key === "Enter") location.hash = tr.dataset.href!;
  });
  $("#pasta")?.addEventListener("click", async () => ((await escolherPasta()) ? vLista() : undefined));
  $("#esquecer")?.addEventListener("click", async () => (await esquecerPasta(), vLista()));
  $<HTMLInputElement>("#importar")?.addEventListener("change", async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const s = importarMd(await f.text());
      const existe = await db.obter(s.id);
      if (existe && !(await confirmar(`Já existe um sermão com este código (${referencia(existe)}). Substituir pelo arquivo importado?`, "Substituir"))) s.id = novoId();
      s.exportadoHash = assinatura(s);
      s.exportadoEm = new Date().toISOString();
      await db.salvar(s);
      atual = s;
      irPara(`s-${s.id}`);
    } catch (err) {
      aviso((err as Error).message || "Não foi possível ler este arquivo.");
    }
  });
}

/* ---------------- novo sermão / alterar o texto-base ---------------- */
function formTexto(s?: Sermao) {
  const l = livroPorNome(s?.livro ?? "") ?? LIVROS[0];
  return `
  <div class="form-texto">
    <div class="linha-ref">
      <label><span>Livro</span><select id="n-livro" required>${LIVROS.map((x) => `<option${x === l ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></label>
      <label><span>Capítulo</span><input id="n-cap" type="number" inputmode="numeric" min="1" max="${l.caps}" value="${s?.capitulo ?? 1}" required></label>
      <label><span>Do versículo</span><input id="n-ini" type="number" inputmode="numeric" min="1" max="176" value="${s?.vIni ?? 1}" required></label>
      <label><span>Até o versículo</span><input id="n-fim" type="number" inputmode="numeric" min="1" max="176" value="${s?.vFim ?? 1}" required></label>
      <label><span>Tradução</span><input id="n-versao" type="text" maxlength="20" placeholder="ARA" value="${esc(s?.versao ?? "ARA")}"></label>
    </div>
    <p class="ref-preview" id="n-ref" aria-live="polite"></p>
    <label class="bloco-campo"><span>Texto-base</span>
      <textarea id="n-texto" rows="8" placeholder="Cole aqui o texto bíblico, com os números dos versículos (ex.: 28 Sabemos que todas as coisas…). O app separa um bloco por versículo.">${esc(s?.textoBase ?? "")}</textarea>
    </label>
    <p class="dica" id="n-dica">O projeto não traz texto bíblico de uso livre: cole o texto da sua Bíblia. Com os números, cada versículo vai para o seu bloco.</p>
  </div>`;
}
function ligarFormTexto() {
  const g = () => {
    const livro = LIVROS.find((l) => l.nome === $<HTMLSelectElement>("#n-livro")!.value)!;
    const cap = $<HTMLInputElement>("#n-cap")!;
    cap.max = String(livro.caps);
    let ini = Number($<HTMLInputElement>("#n-ini")!.value) || 1;
    let fim = Number($<HTMLInputElement>("#n-fim")!.value) || ini;
    if (fim < ini) fim = ini;
    const vs = separarVersos($<HTMLTextAreaElement>("#n-texto")!.value, ini, fim);
    const capN = Math.min(Math.max(1, Number(cap.value) || 1), livro.caps);
    $("#n-ref")!.textContent = `${livro.nome} ${capN}:${ini === fim ? ini : `${ini}-${fim}`} · ${fim - ini + 1} versículo(s) na exposição`;
    const txt = $<HTMLTextAreaElement>("#n-texto")!.value.trim();
    $("#n-dica")!.textContent = !txt
      ? "O projeto não traz texto bíblico de uso livre: cole o texto da sua Bíblia. Com os números, cada versículo vai para o seu bloco."
      : vs.size
        ? `Reconheci ${vs.size} de ${fim - ini + 1} versículo(s) pelos números. ${vs.size < fim - ini + 1 ? "Os que faltam ficam sem texto no bloco; confira os números." : ""}`
        : "Não encontrei os números dos versículos. O texto fica inteiro ao lado do editor.";
    return { livro, cap: capN, ini, fim, txt, versao: $<HTMLInputElement>("#n-versao")!.value.trim() };
  };
  for (const id of ["#n-livro", "#n-cap", "#n-ini", "#n-fim", "#n-texto", "#n-versao"]) $(id)!.addEventListener("input", g);
  g();
  return g;
}
function vNovo() {
  atual = null;
  app.innerHTML = `${topo(`<span class="sp"></span><a class="bt sec" href="#">${IC.voltar}<span>Sermões</span></a>`)}
  <main id="conteudo" class="pagina estreita">
    <h1>Novo sermão</h1>
    <p class="sub">Escolha o texto. Não existe sermão sem texto-base: ele fica ao lado de tudo o que você escrever.</p>
    <form id="form-novo" novalidate>
      ${formTexto()}
      <div class="acoes"><a class="bt sec" href="#">Cancelar</a><button class="bt pri" type="submit">${IC.check}<span>Criar sermão</span></button></div>
    </form>
  </main>`;
  const g = ligarFormTexto();
  $("#form-novo")!.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = g();
    const s = novoSermao(v.livro.nome, v.cap, v.ini, v.fim, v.txt, v.versao);
    await db.salvar(s);
    db.pedirPersistencia();
    atual = s;
    irPara(`s-${s.id}`);
  });
  $<HTMLSelectElement>("#n-livro")!.focus();
}

/* ---------------- editor ---------------- */
function linkBemidbar(s: Sermao) {
  const e = window.__ESTUDOS?.[`${s.livro} ${s.capitulo}`];
  if (!e) return "";
  const base = /github\.io$/.test(location.hostname) ? "../app/dist/" : "https://brenonardone.github.io/Bemidbar/app/dist/";
  return `<a class="bt sec" href="${base}${e.painel}.html#estudo-${e.id}" target="_blank" rel="noopener" title="${esc(e.titulo)}">${IC.livro}<span>Estudo no Bemidbar</span></a>`;
}

function painelTexto(s: Sermao) {
  const vs = separarVersos(s.textoBase, s.vIni, s.vFim);
  const corpo = vs.size
    ? faixa(s.vIni, s.vFim).map((v) => `<p class="tb-v" id="tb-${v}"><b>${v}</b> ${vs.has(v) ? esc(vs.get(v)) : '<span class="mudo">(sem texto)</span>'}</p>`).join("")
    : vazio(s.textoBase)
      ? `<p class="mudo">O texto-base ainda não foi colado.</p>`
      : s.textoBase.split(/\n\s*\n/).map((p) => `<p class="tb-v">${esc(p)}</p>`).join("");
  return `<div class="tb-cab"><div><span class="rotulo">Texto-base</span><h2>${esc(referencia(s))}${s.versao ? ` <small>${esc(s.versao)}</small>` : ""}</h2></div>
    <button class="bt-ic" data-acao="alterar-texto" title="Alterar o texto-base" aria-label="Alterar o texto-base">${IC.editar}</button>
    <button class="bt-ic so-cel" data-acao="fechar-texto" aria-label="Fechar o texto-base">${IC.x}</button></div>
    <div class="tb-corpo">${corpo}</div>`;
}

const campoTexto = (k: string, rotulo: string, valor: string, linhas: number, ph = "") =>
  `<label class="bloco-campo"><span>${esc(rotulo)}</span><textarea data-k="${k}" rows="${linhas}" placeholder="${esc(ph)}">${esc(valor)}</textarea></label>`;

function htmlBloco(s: Sermao, b: Bloco, i: number) {
  const d = DEF[b.tipo];
  const n = s.blocos.length;
  const perguntas = `<details class="guia"${b.tipo === "exposicao" ? "" : ""}><summary>Perguntas-guia</summary><ul>${d.perguntas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></details>`;
  let corpo = "";
  if (b.tipo === "exposicao") {
    const vs = separarVersos(s.textoBase, s.vIni, s.vFim);
    corpo = (b.versos ?? [])
      .map(
        (v) => `<section class="verso" id="ex-${v.v}">
        <div class="verso-cab"><h4>Versículo ${v.v}</h4>${vs.has(v.v) ? `<p class="verso-txt">${esc(vs.get(v.v))}</p>` : ""}</div>
        <div class="grade-2">
          ${campoTexto(`v:${b.id}:${v.v}:ponto`, "Ponto (a afirmação que nasce deste versículo)", v.ponto, 2)}
          ${campoTexto(`v:${b.id}:${v.v}:observacao`, "Observação", v.observacao, 3)}
          ${campoTexto(`v:${b.id}:${v.v}:palavras`, "Palavras-chave", v.palavras, 2)}
          ${campoTexto(`v:${b.id}:${v.v}:nuances`, "Nuances", v.nuances, 2)}
          ${campoTexto(`v:${b.id}:${v.v}:refs`, "Referências cruzadas (servem a este versículo)", v.refs, 2)}
          ${campoTexto(`v:${b.id}:${v.v}:aplicacao`, "Aplicação do ponto", v.aplicacao, 2)}
        </div>
      </section>`,
      )
      .join("");
  } else {
    corpo += d.campos.map((c) => campoTexto(`c:${b.id}:${c.chave}`, c.rotulo, b.campos[c.chave] ?? "", c.linhas)).join("");
    corpo += d.listas
      .map((l) => {
        const itens = b.listas[l.chave] ?? [];
        return `<div class="lista" data-lista="${b.id}:${l.chave}">
          <div class="lista-cab"><span>${esc(l.rotulo)}</span><small>${itens.length || ""}</small></div>
          ${itens.length ? "" : `<p class="mudo pequeno">${esc(l.vazio)}</p>`}
          <ol>${itens
            .map(
              (p, k) => `<li class="ponto">
              <textarea data-k="l:${b.id}:${l.chave}:${p.id}" rows="1" aria-label="${esc(l.rotulo)} ${k + 1}">${esc(p.texto)}</textarea>
              <span class="ponto-acoes">
                <button class="bt-ic" data-acao="p-cima" data-b="${b.id}" data-l="${l.chave}" data-p="${p.id}" aria-label="Subir"${k === 0 ? " disabled" : ""}>${IC.cima}</button>
                <button class="bt-ic" data-acao="p-baixo" data-b="${b.id}" data-l="${l.chave}" data-p="${p.id}" aria-label="Descer"${k === itens.length - 1 ? " disabled" : ""}>${IC.baixo}</button>
                <button class="bt-ic" data-acao="p-remover" data-b="${b.id}" data-l="${l.chave}" data-p="${p.id}" aria-label="Remover">${IC.x}</button>
              </span></li>`,
            )
            .join("")}</ol>
          <button class="bt-link" data-acao="p-add" data-b="${b.id}" data-l="${l.chave}">${IC.mais} Adicionar</button>
        </div>`;
      })
      .join("");
  }
  const titulo =
    b.tipo === "livre"
      ? `<input class="titulo-livre" data-k="t:${b.id}" value="${esc(b.titulo)}" aria-label="Título do bloco">`
      : `<h3>${esc(d.titulo)}</h3>`;
  return `<section class="bloco bl-${b.tipo}" id="bl-${b.id}" data-id="${b.id}">
    <header class="bloco-cab">
      <span class="bloco-n">${i + 2}</span>${titulo}
      <span class="sp"></span>
      <button class="bt-ic" data-acao="b-cima" data-b="${b.id}" aria-label="Subir o bloco"${i === 0 ? " disabled" : ""}>${IC.cima}</button>
      <button class="bt-ic" data-acao="b-baixo" data-b="${b.id}" aria-label="Descer o bloco"${i === n - 1 ? " disabled" : ""}>${IC.baixo}</button>
      ${d.removivel ? `<button class="bt-ic" data-acao="b-remover" data-b="${b.id}" aria-label="Remover o bloco">${IC.lixo}</button>` : ""}
    </header>
    ${perguntas}
    <div class="bloco-corpo">${corpo}</div>
  </section>`;
}

function htmlBlocos(s: Sermao) {
  const faltam = ORDEM_PADRAO.filter((t) => DEF[t].unico && !s.blocos.some((b) => b.tipo === t));
  return `${s.blocos.map((b, i) => htmlBloco(s, b, i)).join("")}
  <div class="add-bloco">
    <label><span>Adicionar bloco</span><select id="add-tipo">
      ${faltam.map((t) => `<option value="${t}">${esc(DEF[t].titulo)}</option>`).join("")}
      <option value="livre">Bloco livre</option>
    </select></label>
    <button class="bt sec" data-acao="b-add">${IC.mais}<span>Adicionar</span></button>
  </div>`;
}

function vEditor(s: Sermao) {
  app.innerHTML = `${topo(`
    <a class="bt-ic" href="#" aria-label="Voltar à lista de sermões">${IC.voltar}</a>
    <div class="ed-titulo"><span class="ed-ref">${esc(referencia(s))}</span><span class="ed-nome">${esc(s.titulo || "Sem título")}</span></div>
    <span class="sp"></span>
    <span id="salvo" class="salvo" aria-live="polite">Salvo</span>
    <span id="pend" class="aviso"></span>
    <button class="bt pri bt-exp" data-acao="exportar" aria-label="Exportar sermão completo">${IC.baixar}<span class="lg">Exportar sermão completo</span><span class="sm">Exportar</span></button>`)}
  <div class="barra-ed"><div class="barra-in">
    <label class="st-sel"><span class="vh">Status</span><select data-k="s:status">${STATUS.map((x) => `<option value="${x.id}"${x.id === s.status ? " selected" : ""}>${x.nome}</option>`).join("")}</select></label>
    <button class="bt sec so-cel" data-acao="abrir-texto">${IC.texto}<span>Texto-base</span></button>
    <button class="bt sec ic-cel" data-acao="checklist" id="bt-check" aria-label="Checklist">${IC.check}<span>Checklist</span></button>
    <a class="bt sec ic-cel" href="#s-${s.id}-pulpito" aria-label="Modo Púlpito">${IC.pulpito}<span>Púlpito</span></a>
    <button class="bt sec ic-cel" data-acao="slides" aria-label="Slides">${IC.play}<span>Slides</span></button>
    ${linkBemidbar(s)}
    <span class="sp"></span>
    <button class="bt-link perigo" data-acao="excluir">${IC.lixo} Excluir</button>
  </div></div>
  <div class="editor">
    <aside class="texto-base" id="texto-base" aria-label="Texto-base">${painelTexto(s)}</aside>
    <main id="conteudo" class="ed-main">
      <section class="bloco bl-cab">
        <header class="bloco-cab"><span class="bloco-n">1</span><h3>Título, referência, data, ocasião e público</h3></header>
        <div class="bloco-corpo grade-cab">
          <label class="bloco-campo largo"><span>Título</span><input data-k="s:titulo" value="${esc(s.titulo)}" placeholder="Um título que nasce do texto"></label>
          <label class="bloco-campo"><span>Referência</span><input value="${esc(referencia(s))}" readonly aria-readonly="true"></label>
          <label class="bloco-campo"><span>Data</span><input type="date" data-k="s:data" value="${esc(s.data)}"></label>
          <label class="bloco-campo"><span>Ocasião</span><input data-k="s:ocasiao" value="${esc(s.ocasiao)}" placeholder="Culto de domingo, Santa Ceia…"></label>
          <label class="bloco-campo"><span>Público</span><input data-k="s:publico" value="${esc(s.publico)}" placeholder="Igreja local, jovens, casais…"></label>
        </div>
      </section>
      <div id="blocos">${htmlBlocos(s)}</div>
    </main>
  </div>`;
  autoAltura();
  atualizarPendencias();
  estadoSalvo(s.alteradoEm ? `Salvo` : "");
}

function redesenharBlocos(focoId?: string) {
  if (!atual) return;
  const y = window.scrollY;
  $("#blocos")!.innerHTML = htmlBlocos(atual);
  autoAltura();
  window.scrollTo(0, y);
  if (focoId) $(`[data-k$=":${focoId}"]`)?.focus();
}
function autoAltura(raiz: ParentNode = document) {
  for (const t of $$<HTMLTextAreaElement>("textarea[data-k]", raiz)) ajustar(t);
}
function ajustar(t: HTMLTextAreaElement) {
  t.style.height = "auto";
  t.style.height = `${t.scrollHeight + 2}px`;
}
function atualizarPendencias() {
  if (!atual) return;
  const p = $("#pend");
  if (p) p.textContent = pendente(atual) ? "Alterações não exportadas" : "";
  const be = $(".bt-exp");
  if (be) be.dataset.pend = pendente(atual) ? "1" : "0";
  const c = checklist(atual);
  const bt = $("#bt-check");
  if (bt) bt.dataset.ok = c.every((x) => x.ok) ? "1" : "0";
  const nome = $(".ed-nome");
  if (nome) nome.textContent = atual.titulo || "Sem título";
}

/* edição: um só ouvinte para todos os campos */
document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  const k = el.dataset?.k;
  if (!k || !atual) return;
  const v = el.value;
  const [tipo, a, b2, c] = k.split(":");
  if (tipo === "s") (atual as unknown as Record<string, unknown>)[a] = v;
  else if (tipo === "t") bloco(a)!.titulo = v;
  else if (tipo === "c") bloco(a)!.campos[b2] = v;
  else if (tipo === "l") {
    const p = bloco(a)!.listas[b2].find((x) => x.id === c);
    if (p) p.texto = v;
  } else if (tipo === "v") {
    const vs = bloco(a)!.versos!.find((x) => x.v === Number(b2));
    if (vs) (vs as unknown as Record<string, string>)[c] = v;
  }
  if (el instanceof HTMLTextAreaElement) ajustar(el);
  marcarAlterado();
});
document.addEventListener("change", (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.dataset?.k === "s:status" && atual) {
    atual.status = el.value as Sermao["status"];
    marcarAlterado();
  }
});
const bloco = (id: string) => atual?.blocos.find((b) => b.id === id);

document.addEventListener("click", async (e) => {
  const bt = (e.target as HTMLElement).closest<HTMLElement>("[data-acao]");
  if (!bt || !atual) return;
  const s = atual;
  const { acao, b: bid, l, p } = bt.dataset;
  const blocos = s.blocos;
  const i = blocos.findIndex((x) => x.id === bid);
  const mover = <T,>(arr: T[], de: number, para: number) => {
    if (para < 0 || para >= arr.length) return;
    const [x] = arr.splice(de, 1);
    arr.splice(para, 0, x);
  };
  switch (acao) {
    case "b-cima": mover(blocos, i, i - 1); break;
    case "b-baixo": mover(blocos, i, i + 1); break;
    case "b-remover": {
      const b = blocos[i];
      const temConteudo = Object.values(b.campos).some((x) => !vazio(x)) || Object.values(b.listas).some((x) => x.some((y) => !vazio(y.texto)));
      if (temConteudo && !(await confirmar(`Remover o bloco "${b.tipo === "livre" ? b.titulo : DEF[b.tipo].titulo}" e o que está escrito nele?`, "Remover"))) return;
      blocos.splice(i, 1);
      break;
    }
    case "b-add": {
      const t = ($<HTMLSelectElement>("#add-tipo")?.value ?? "livre") as TipoBloco;
      const nb = novoBloco(t, s);
      const fim = blocos.findIndex((x) => x.tipo === "anotacoes");
      blocos.splice(fim >= 0 ? fim : blocos.length, 0, nb);
      marcarAlterado();
      redesenharBlocos();
      $(`#bl-${nb.id}`)?.scrollIntoView({ block: "start" });
      return;
    }
    case "p-add": {
      const nb = bloco(bid!)!;
      const np = { id: novoId(), texto: "" };
      nb.listas[l!].push(np);
      marcarAlterado();
      redesenharBlocos(np.id);
      return;
    }
    case "p-cima": case "p-baixo": case "p-remover": {
      const arr = bloco(bid!)!.listas[l!];
      const k = arr.findIndex((x) => x.id === p);
      if (acao === "p-cima") mover(arr, k, k - 1);
      else if (acao === "p-baixo") mover(arr, k, k + 1);
      else {
        if (!vazio(arr[k].texto) && !(await confirmar("Remover este ponto?", "Remover"))) return;
        arr.splice(k, 1);
      }
      break;
    }
    case "abrir-texto": $("#texto-base")?.classList.add("aberto"); document.body.classList.add("tb-aberto"); return;
    case "fechar-texto": $("#texto-base")?.classList.remove("aberto"); document.body.classList.remove("tb-aberto"); return;
    case "alterar-texto": return dialogoTexto(s);
    case "checklist": return dialogoChecklist(s);
    case "exportar": return dialogoExportar(s);
    case "slides": await salvarAgora(); return abrirSlides(s);
    case "excluir":
      if (await confirmar(`Excluir o sermão ${referencia(s)}${s.titulo ? ` ("${s.titulo}")` : ""} deste aparelho? Isso não pode ser desfeito. Se quiser guardar, exporte antes.`, "Excluir")) {
        clearTimeout(timerSalvar);
        await db.remover(s.id);
        atual = null;
        irPara("");
      }
      return;
    default: return;
  }
  marcarAlterado();
  redesenharBlocos();
});

/* ---------------- diálogos ---------------- */
let dialogoAberto: HTMLDialogElement | null = null;
function fecharDialogo() {
  dialogoAberto?.close();
  dialogoAberto?.remove();
  dialogoAberto = null;
}
function dialogo(html: string, classe = ""): HTMLDialogElement {
  fecharDialogo();
  const d = document.createElement("dialog");
  d.className = `dlg ${classe}`;
  d.innerHTML = html;
  document.body.append(d);
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("[data-fechar]")) d.close();
  });
  d.showModal();
  dialogoAberto = d;
  return d;
}
function confirmar(msg: string, sim: string): Promise<boolean> {
  return new Promise((ok) => {
    const d = dialogo(`<form method="dialog"><p class="dlg-msg">${esc(msg)}</p>
      <div class="acoes"><button class="bt sec" value="nao">Cancelar</button><button class="bt pri perigo-pri" value="sim">${esc(sim)}</button></div></form>`, "pequeno");
    d.addEventListener("close", () => ok(d.returnValue === "sim"));
  });
}
function aviso(msg: string) {
  dialogo(`<form method="dialog"><p class="dlg-msg">${esc(msg)}</p><div class="acoes"><button class="bt pri">Entendi</button></div></form>`, "pequeno");
}

function dialogoTexto(s: Sermao) {
  const d = dialogo(`<form id="form-texto" novalidate>
    <header class="dlg-cab"><h2>Texto-base</h2><button type="button" class="bt-ic" data-fechar aria-label="Fechar">${IC.x}</button></header>
    ${formTexto(s)}
    <div class="acoes"><button type="button" class="bt sec" data-fechar>Cancelar</button><button class="bt pri" type="submit">Aplicar</button></div>
  </form>`, "largo");
  const g = ligarFormTexto();
  d.querySelector("form")!.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = g();
    const ex = s.blocos.find((b) => b.tipo === "exposicao");
    const perdidos = (ex?.versos ?? []).filter((x) => (x.v < v.ini || x.v > v.fim) && Object.entries(x).some(([k, y]) => k !== "v" && !vazio(y as string)));
    const mudouCapitulo = v.livro.nome !== s.livro || v.cap !== s.capitulo;
    if (perdidos.length && !(await confirmar(`Os versículos ${perdidos.map((x) => x.v).join(", ")} saem da faixa e o que foi escrito neles será removido. Continuar?`, "Continuar"))) return;
    if (mudouCapitulo && (ex?.versos ?? []).some((x) => !vazio(x.observacao) || !vazio(x.ponto)) && !(await confirmar("Você trocou o livro ou o capítulo. A exposição já escrita continua ligada aos números dos versículos. Continuar?", "Continuar"))) return;
    Object.assign(s, { livro: v.livro.nome, capitulo: v.cap, vIni: v.ini, vFim: v.fim, textoBase: v.txt, versao: v.versao });
    garantir(s);
    marcarAlterado();
    fecharDialogo();
    vEditor(s);
  });
}

function dialogoChecklist(s: Sermao) {
  const c = checklist(s);
  dialogo(`<header class="dlg-cab"><h2>Checklist do sermão</h2><button class="bt-ic" data-fechar aria-label="Fechar">${IC.x}</button></header>
    <ul class="check">${c
      .map((x) => `<li class="${x.ok ? "ok" : "falta"}"><span class="check-ic">${x.ok ? IC.check : IC.alerta}</span><div><b>${esc(x.pergunta)}</b><p>${esc(x.detalhe)}</p></div></li>`)
      .join("")}</ul>
    <p class="dica">A verificação olha a estrutura (pontos dentro dos versículos, uma frase na ideia central, aplicação em cada ponto). Se o ponto é fiel ao texto, só o estudo honesto diante de Deus responde.</p>`);
}

async function dialogoExportar(s: Sermao) {
  await salvarAgora();
  const temAnot = s.blocos.some((b) => b.tipo === "anotacoes" && !vazio(b.campos.texto));
  const pasta = podeEscolherPasta() ? await nomePasta() : null;
  const pref = (() => { try { return JSON.parse(localStorage.getItem("devarim-export") || "{}"); } catch { return {}; } })();
  const d = dialogo(`<form id="form-exp">
    <header class="dlg-cab"><h2>Exportar sermão completo</h2><button type="button" class="bt-ic" data-fechar aria-label="Fechar">${IC.x}</button></header>
    <p class="sub">${esc(referencia(s))}${s.titulo ? ` · ${esc(s.titulo)}` : ""}. Referência, texto-base e todos os blocos preenchidos, na ordem do editor.</p>
    <fieldset><legend>Formatos</legend>
      <label class="op"><input type="checkbox" name="pdf" ${pref.pdf !== false ? "checked" : ""}> <span><b>PDF</b> para imprimir e levar ao púlpito</span></label>
      <label class="op"><input type="checkbox" name="docx" ${pref.docx ? "checked" : ""}> <span><b>Word (.docx)</b> para continuar editando</span></label>
      <label class="op"><input type="checkbox" name="md" ${pref.md !== false ? "checked" : ""}> <span><b>Markdown</b> para guardar em devarim/sermoes/ e reimportar</span></label>
    </fieldset>
    <label class="op"><input type="checkbox" name="anot" ${pref.anot ? "checked" : ""}> <span>Incluir as anotações livres${temAnot ? "" : " (vazias neste sermão)"}</span></label>
    <p class="dica">Arquivos: <code>${esc(nomeArquivo(s))}.pdf / .docx / .md</code> · ${
      pasta ? `gravados na pasta <b>${esc(pasta)}</b>` : podeEscolherPasta() ? `vão para Downloads (<button type="button" class="bt-link" id="exp-pasta">escolher a pasta devarim/sermoes</button>)` : "vão para Downloads"
    }</p>
    <p id="exp-estado" class="estado" aria-live="polite"></p>
    <div class="acoes"><button type="button" class="bt sec" data-fechar>Fechar</button><button class="bt pri" type="submit" id="exp-ir">${IC.baixar}<span>Exportar</span></button></div>
  </form>`);
  d.querySelector("#exp-pasta")?.addEventListener("click", async () => ((await escolherPasta()) ? dialogoExportar(s) : undefined));
  d.querySelector("form")!.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    const op = { pdf: f.has("pdf"), docx: f.has("docx"), md: f.has("md"), anot: f.has("anot") };
    try { localStorage.setItem("devarim-export", JSON.stringify(op)); } catch { /* */ }
    const est = $("#exp-estado", d)!;
    if (!op.pdf && !op.docx && !op.md) return void (est.textContent = "Escolha pelo menos um formato.");
    const ir = $<HTMLButtonElement>("#exp-ir", d)!;
    ir.disabled = true;
    const feitos: string[] = [];
    try {
      const r = await exportar(s, op, (t) => (est.textContent = t));
      feitos.push(...r);
      s.exportadoHash = assinatura(s);
      s.exportadoEm = new Date().toISOString();
      await db.salvar(s);
      atualizarPendencias();
      est.textContent = `Pronto: ${feitos.join(", ")}.`;
    } catch (err) {
      est.textContent = `Não foi possível exportar: ${(err as Error).message}`;
    } finally {
      ir.disabled = false;
    }
  });
}

/** Gera os arquivos pedidos e devolve o que foi feito (usada também nos testes). */
export async function exportar(s: Sermao, op: { pdf: boolean; docx: boolean; md: boolean; anot: boolean }, progresso: (t: string) => void = () => {}) {
  const nome = nomeArquivo(s);
  const nos = documento(s, { anotacoes: op.anot });
  const rodape = `${referencia(s)}${s.titulo ? ` · ${s.titulo}` : ""}`;
  const feitos: string[] = [];
  const onde = (r: string) => (r === "pasta" ? "na pasta" : "em Downloads");
  if (op.pdf) {
    progresso("Gerando o PDF…");
    feitos.push(`PDF ${onde(await guardar(gerarPdf(nos, rodape), `${nome}.pdf`))}`);
  }
  if (op.docx) {
    progresso("Gerando o Word…");
    feitos.push(`Word ${onde(await guardar(await gerarDocx(nos, rodape, s.titulo || referencia(s)), `${nome}.docx`))}`);
  }
  if (op.md) {
    progresso("Gerando o Markdown…");
    feitos.push(`Markdown ${onde(await guardar(new Blob([exportarMd(s, { anotacoes: op.anot })], { type: "text/markdown;charset=utf-8" }), `${nome}.md`))}`);
  }
  return feitos;
}

/* ---------------- ajustes: sincronização e cópias ---------------- */
const quando = (iso: string) => {
  const d = new Date(iso);
  return isNaN(+d) ? "" : `${dataBR(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)} às ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

async function vAjustes() {
  await salvarAgora();
  atual = null;
  const e = sync.estado();
  const copias = await db.listarCopias();
  const pasta = podeEscolherPasta() ? await nomePasta() : null;
  app.innerHTML = `${topo(`<span class="sp"></span><a class="bt sec" href="#">${IC.voltar}<span>Sermões</span></a>`)}
  <main id="conteudo" class="pagina estreita ajustes">
    <h1>Ajustes</h1>
    <section class="secao" aria-labelledby="t-sync">
      <h2 id="t-sync">Sincronização</h2>
      <p class="sub">Guarda uma cópia de todos os sermões num arquivo <code>dados.json</code> de um repositório seu no GitHub. Assim nada se perde ao limpar o navegador ou trocar de aparelho: basta conectar de novo e tudo volta.</p>
      ${
        e.conectado
          ? `<div class="sync-on">
        <p class="sync-linha"><span class="sync-ponto" data-sync-ponto></span><b data-sync-status>${esc(sync.textoStatus())}</b></p>
        <p class="mudo">Repositório <b>${esc(e.repo)}</b> · branch <b>${esc(e.branch)}</b> · arquivo <code>dados.json</code></p>
        ${e.privado === false ? `<p class="alerta" role="alert"><b>Atenção: este repositório é público.</b> Qualquer pessoa pode ler os seus sermões em github.com/${esc(e.repo)}. Para manter os sermões só seus, desconecte e use um repositório privado.</p>` : ""}
        <div class="acoes-l"><button class="bt pri" id="sync-agora">Sincronizar agora</button><button class="bt sec" id="sync-sair">Desconectar</button></div>
        <p class="dica">Ao desconectar, o token é apagado deste aparelho. Os sermões continuam aqui e no GitHub.</p>
      </div>`
          : `<form id="form-sync" class="form-sync" autocomplete="off">
        <label class="bloco-campo"><span>Repositório</span><input id="s-repo" name="repo" placeholder="usuario/repositorio" value="${esc(e.repo || sync.repoDaUrl())}" spellcheck="false" autocapitalize="off"></label>
        <label class="bloco-campo"><span>Branch</span><input id="s-branch" name="branch" value="${esc(e.branch || "dados")}" spellcheck="false" autocapitalize="off"></label>
        <label class="bloco-campo"><span>Token de acesso</span><input id="s-token" name="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></label>
        <details class="ajuda"><summary>Como criar o token</summary>
          <ol>
            <li>No GitHub, abra <b>Settings › Developer settings › Personal access tokens › Fine-grained tokens</b> e clique em <b>Generate new token</b>.</li>
            <li>Em <b>Repository access</b>, escolha <b>Only select repositories</b> e marque só o repositório dos dados.</li>
            <li>Em <b>Permissions › Repository permissions</b>, dê <b>Contents: Read and write</b>.</li>
            <li>Gere, copie o token e cole aqui. Ele fica só neste aparelho e nunca vai para os dados.</li>
          </ol>
        </details>
        <p class="alerta">Use de preferência um <b>repositório privado</b> só para os dados (por exemplo, <code>usuario/devarim-dados</code>). Num repositório público, qualquer pessoa pode ler os sermões. Os dados nunca são gravados na branch principal, a que publica o site.</p>
        <p id="sync-erro" class="erro" role="alert" aria-live="assertive"></p>
        <div class="acoes-l"><button class="bt pri" type="submit" id="sync-conectar">Conectar</button></div>
      </form>`
      }
    </section>
    <section class="secao" aria-labelledby="t-copias">
      <h2 id="t-copias">Cópias de segurança</h2>
      <p class="sub">Sempre que uma versão substitui outra (na sincronização ou ao restaurar), a que saiu fica guardada aqui. As últimas 8.</p>
      ${
        copias.length
          ? `<ul class="copias">${copias
              .map((c) => `<li><div><b>${esc(quando(c.em))}</b><span>${c.origem === "github" ? "Versão do GitHub" : "Versão deste aparelho"} · ${c.total} sermão(ões)${c.motivo ? ` · ${esc(c.motivo)}` : ""}</span></div><button class="bt sec" data-restaurar="${esc(c.id)}">Restaurar</button></li>`)
              .join("")}</ul>`
          : `<p class="mudo">Nenhuma cópia ainda.</p>`
      }
    </section>
    <section class="secao" aria-labelledby="t-backup">
      <h2 id="t-backup">Cópia completa em arquivo</h2>
      <p class="sub">Um arquivo JSON com todos os sermões, no mesmo formato da sincronização.</p>
      <div class="acoes-l">
        <button class="bt sec" id="bk-baixar">${IC.baixar}<span>Baixar cópia completa</span></button>
        <label class="bt sec" for="bk-arquivo">${IC.subir}<span>Restaurar de um arquivo</span></label>
        <input type="file" id="bk-arquivo" accept=".json,application/json" hidden>
      </div>
      <p id="bk-estado" class="estado" aria-live="polite"></p>
    </section>
    ${
      podeEscolherPasta()
        ? `<section class="secao"><h2>Pasta das exportações</h2><p class="sub">${pasta ? `PDF, Word e Markdown são gravados na pasta <b>${esc(pasta)}</b>.` : "PDF, Word e Markdown vão para Downloads."}</p>
      <div class="acoes-l"><button class="bt sec" id="aj-pasta">${pasta ? "Trocar a pasta" : "Escolher a pasta devarim/sermoes"}</button>${pasta ? `<button class="bt sec" id="aj-esquecer">Voltar a usar Downloads</button>` : ""}</div></section>`
        : ""
    }
  </main>`;
  $("#form-sync")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const bt = $<HTMLButtonElement>("#sync-conectar")!;
    const erro = $("#sync-erro")!;
    erro.textContent = "";
    bt.disabled = true;
    bt.textContent = "Conectando…";
    try {
      await sync.conectar($<HTMLInputElement>("#s-repo")!.value, $<HTMLInputElement>("#s-branch")!.value, $<HTMLInputElement>("#s-token")!.value);
      vAjustes();
    } catch (err) {
      bt.disabled = false;
      bt.textContent = "Conectar";
      if (sync.estado().conectado) vAjustes();
      else if ($("#sync-erro")) $("#sync-erro")!.textContent = (err as Error).message;
    }
  });
  $("#sync-agora")?.addEventListener("click", () => void sync.sincronizar());
  $("#sync-sair")?.addEventListener("click", async () => {
    if (await confirmar("Desconectar a sincronização? O token será apagado deste aparelho; os sermões continuam aqui e no GitHub.", "Desconectar")) {
      sync.desconectar();
      vAjustes();
    }
  });
  app.querySelectorAll<HTMLElement>("[data-restaurar]").forEach((b) =>
    b.addEventListener("click", async () => {
      const c = copias.find((x) => x.id === b.dataset.restaurar);
      if (!c) return;
      if (!(await confirmar(`Restaurar a cópia de ${quando(c.em)} (${c.total} sermão(ões))? A versão atual deste aparelho vira uma cópia de segurança.`, "Restaurar"))) return;
      try {
        const n = await sync.restaurarCopia(c.dados);
        aviso(`Cópia restaurada: ${n} sermão(ões).`);
      } catch (err) {
        aviso((err as Error).message);
      }
    }),
  );
  $("#bk-baixar")?.addEventListener("click", async () => {
    const b = montarBackup(await db.listar(), new Date().toISOString());
    const r = await guardar(new Blob([JSON.stringify(b, null, 1)], { type: "application/json" }), `devarim-copia-${new Date().toISOString().slice(0, 10)}.json`);
    $("#bk-estado")!.textContent = r === "pasta" ? "Cópia gravada na pasta." : "Cópia baixada.";
  });
  $<HTMLInputElement>("#bk-arquivo")?.addEventListener("change", async (ev) => {
    const f = (ev.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const dados = normalizarBackup(JSON.parse(await f.text()));
      if (!(await confirmar(`Restaurar ${dados.sermoes.length} sermão(ões) deste arquivo? A versão atual deste aparelho vira uma cópia de segurança.`, "Restaurar"))) return;
      await sync.restaurarCopia(dados);
      aviso(`Restaurado: ${dados.sermoes.length} sermão(ões).`);
    } catch (err) {
      aviso(err instanceof SyntaxError ? "O arquivo não é um JSON válido." : (err as Error).message);
    }
  });
  $("#aj-pasta")?.addEventListener("click", async () => ((await escolherPasta()) ? vAjustes() : undefined));
  $("#aj-esquecer")?.addEventListener("click", async () => (await esquecerPasta(), vAjustes()));
}

/* faixa discreta quando a sincronização falha, e o status ao vivo */
const faixaSync = document.createElement("div");
faixaSync.className = "faixa-sync";
faixaSync.setAttribute("role", "status");
faixaSync.hidden = true;
document.body.prepend(faixaSync);
function mostrarSync(e: sync.Estado, oc: boolean) {
  const t = sync.textoStatus(e, oc);
  for (const el of $$("[data-sync-status]")) el.textContent = t;
  for (const el of $$("[data-sync-ponto]")) el.dataset.estado = oc ? "ocupado" : e.erro ? "erro" : e.pendente ? "pendente" : "ok";
  const falhou = e.conectado && !!e.erro && !oc;
  faixaSync.hidden = !falhou || location.hash === "#ajustes";
  if (falhou) faixaSync.innerHTML = `<span>${IC.alerta} Sincronização: ${esc(e.erro)}</span> <a href="#ajustes">Ajustes</a>`;
}
sync.aoMudar(mostrarSync);
addEventListener("hashchange", () => mostrarSync(sync.estado(), sync.ocupado()));

sync.iniciar({
  antesDeLer: salvarAgora,
  aplicado: () => {
    // a versão do GitHub entrou: recarrega a tela a partir do banco
    sujo = false;
    clearTimeout(timerSalvar);
    atual = null;
    void rota();
  },
  perguntar: (info) =>
    new Promise((ok) => {
      const d = dialogo(`<form method="dialog">
        <header class="dlg-cab"><h2>Os dois lados têm sermões diferentes</h2></header>
        <p class="dlg-msg">Neste aparelho há <b>${info.local}</b> sermão(ões); no GitHub, <b>${info.remoto}</b>${info.remotoEm ? ` (atualizados em ${esc(quando(info.remotoEm))})` : ""}. Qual versão manter? A outra fica guardada em Cópias de segurança.</p>
        <div class="acoes"><button class="bt sec" value="cancelar">Cancelar</button><button class="bt sec" value="aparelho">Enviar os deste aparelho</button><button class="bt pri" value="github">Usar os do GitHub</button></div>
      </form>`, "pequeno");
      d.addEventListener("close", () => ok(d.returnValue === "github" ? "github" : d.returnValue === "aparelho" ? "aparelho" : null));
    }),
});
mostrarSync(sync.estado(), sync.ocupado());

/* atalhos e início */
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && atual) {
    e.preventDefault();
    void salvarAgora();
  }
});
addEventListener("hashchange", rota);
// as alturas dos campos dependem da fonte: recalcula quando as fontes chegam e quando a janela muda
document.fonts?.ready.then(() => autoAltura());
let timerResize = 0;
addEventListener("resize", () => { clearTimeout(timerResize); timerResize = window.setTimeout(() => autoAltura(), 150); });
rota();

// aplicativo: guarda o Devarim para abrir sem internet
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// para os testes automáticos
(window as unknown as Record<string, unknown>).__devarim = { db, exportar, importarMd, exportarMd, documento, novoSermao, garantir, sync };
