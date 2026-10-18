/**
 * Gera app/dist/index.html: lê os estudos (.md), os livros (.docx) e o histórico do git,
 * empacota o TypeScript com esbuild e embute tudo num único arquivo.
 *
 * Uso: npm run build   (dentro de app/)
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { unzipSync, strFromU8 } from "fflate";
import { marked } from "marked";
import { NOME_LIVRO, extrairRefs } from "../src/refs.ts";
import type { Bloco, Capitulo, Dados, Estudo, Livro } from "../src/types.ts";

const APP = path.resolve(import.meta.dirname, "..");
const RAIZ = path.resolve(APP, "..");
const PASTA_ESTUDOS = path.join(APP, "estudos");
const PASTA_ESBOCOS = path.join(APP, "esbocos");
const PASTA_LIVROS = path.join(RAIZ, "livros");
const TITULOS_LIVROS: Record<string, string> = {
  A_Majestade_de_Cristo: "A Majestade de Cristo",
  "Enchei-vos_do_Espirito": "Enchei-vos do Espírito",
};

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function arquivosMd(dir: string): string[] {
  let nomes: string[] = [];
  try {
    nomes = readdirSync(dir);
  } catch {
    return [];
  }
  return nomes.flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return arquivosMd(p);
    return n.toLowerCase().endsWith(".md") ? [p] : [];
  });
}

const LIVROS_BIBLIA = new Set(Object.values(NOME_LIVRO).map(slug));

/** Textual: pasta com nome de livro da Bíblia (ex.: "1 Pedro/"). Temático: qualquer outra (ex.: "Temas/"). */
function tipoDe(pasta: string): string {
  return LIVROS_BIBLIA.has(slug(pasta.split(path.sep)[0])) ? "Textual" : "Temático";
}

function textoPlano(md: string): string {
  return md
    .replace(/```[^\n]*\n/g, "")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]+/g, "")
    .replace(/^\s*\|?[-:| ]+\|?\s*$/gm, "")
    .replace(/\|/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/[═─━]{3,}/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function lerEstudos(): Estudo[] {
  const lista: Estudo[] = [];
  for (const arq of arquivosMd(PASTA_ESTUDOS)) {
    const rel = path.relative(PASTA_ESTUDOS, arq);
    const md = readFileSync(arq, "utf8");
    const nome = path.basename(arq, ".md");
    const titulo = /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? nome;
    const texto = textoPlano(md);
    const pasta = path.dirname(rel);
    lista.push({
      id: slug(rel.replace(/\.md$/i, "")).slice(-80),
      titulo,
      caminho: path.join("app/estudos", rel),
      serie: pasta === "." ? "" : pasta,
      tipo: tipoDe(pasta),
      refs: extrairRefs(texto),
      html: marked.parse(md, { async: false, gfm: true, breaks: true }),
      texto,
    });
  }
  return lista.sort((a, b) => a.caminho.localeCompare(b.caminho, "pt"));
}

const campo = (md: string, nome: string) => new RegExp(`^\\*\\*${nome}:\\*\\*\\s*(.+)$`, "m").exec(md)?.[1].trim();

/** Esboços: os arquivos de app/esbocos/ e a parte "Divisão homilética" de cada estudo. */
function lerEsbocos(estudos: Estudo[]): Estudo[] {
  const lista: Estudo[] = [];
  for (const arq of arquivosMd(PASTA_ESBOCOS)) {
    const rel = path.relative(PASTA_ESBOCOS, arq);
    const md = readFileSync(arq, "utf8");
    const texto = textoPlano(md);
    const pasta = path.dirname(rel);
    lista.push({
      id: slug(rel.replace(/\.md$/i, "")).slice(-80),
      titulo: /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? path.basename(arq, ".md"),
      caminho: path.join("app/esbocos", rel),
      serie: pasta === "." ? "" : pasta,
      tipo: tipoDe(pasta),
      refs: extrairRefs(texto),
      html: marked.parse(md, { async: false, gfm: true, breaks: true }),
      texto,
    });
  }
  for (const e of estudos) {
    const md = readFileSync(path.join(RAIZ, e.caminho), "utf8");
    const m = /^##\s+\d+\.\s*Divis[ãa]o homil[ée]tica[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(md);
    if (!m) continue;
    const corpo = m[1].replace(/\n-{3,}\s*$/, "").trim();
    const titulo = campo(corpo, "Título");
    const texto = textoPlano(corpo);
    lista.push({
      id: `${e.id}-esboco`,
      titulo: titulo ?? e.titulo,
      caminho: e.caminho,
      serie: e.serie,
      tipo: e.tipo,
      refs: extrairRefs(texto),
      html: marked.parse(corpo.replace(/^\*\*Título:\*\*.*\n?/m, ""), { async: false, gfm: true, breaks: true }),
      texto,
      estudo: e.id,
    });
  }
  return lista.sort((a, b) => a.serie.localeCompare(b.serie, "pt") || a.titulo.localeCompare(b.titulo, "pt"));
}

const decodificar = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

function lerLivros(): Livro[] {
  let arquivos: string[] = [];
  try {
    arquivos = readdirSync(PASTA_LIVROS).filter((n) => n.toLowerCase().endsWith(".docx"));
  } catch {
    return [];
  }
  return arquivos.map((arq) => {
    const base = path.basename(arq, ".docx");
    const zip = unzipSync(readFileSync(path.join(PASTA_LIVROS, arq)));
    const xml = strFromU8(zip["word/document.xml"]).replace(/<w:sdt\b[\s\S]*?<\/w:sdt>/g, "");
    const capitulos: Capitulo[] = [];
    let atual: Capitulo | null = null;
    for (const m of xml.matchAll(/<w:p(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/w:p>)/g)) {
      const corpo = m[1] ?? "";
      const estilo = /<w:pStyle w:val="([^"]+)"/.exec(corpo)?.[1] ?? "";
      const texto = decodificar(
        [...corpo.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>/g)].map((t) => t[1] ?? " ").join(""),
      ).replace(/\s+/g, " ").trim();
      if (!texto) continue;
      if (/^Heading2$/i.test(estilo)) {
        atual = /^sum[aá]rio$/i.test(texto) ? null : { titulo: texto, blocos: [] };
        if (atual) capitulos.push(atual);
        continue;
      }
      if (!atual) continue;
      const bloco: Bloco = { t: /^Heading[3-6]$/i.test(estilo) ? "h3" : "p", x: texto };
      const refs = extrairRefs(texto);
      if (refs.length) bloco.refs = refs;
      atual.blocos.push(bloco);
    }
    return {
      id: slug(base),
      titulo: TITULOS_LIVROS[base] ?? base.replace(/_/g, " "),
      arquivo: path.join("livros", arq),
      capitulos,
    };
  });
}

async function main(): Promise<void> {
  const dados: Dados = {
    gerado: new Date().toISOString().slice(0, 10),
    estudos: lerEstudos(),
    esbocos: [],
    livros: lerLivros(),
  };
  dados.esbocos = lerEsbocos(dados.estudos);
  const js = await build({
    entryPoints: [path.join(APP, "src/main.ts")],
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2020",
    write: false,
  });
  const css = readFileSync(path.join(APP, "src/styles.css"), "utf8");
  const json = JSON.stringify(dados).replace(/</g, "\\u003c");
  const html = `<title>Bemidbar</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Estudos bíblicos, sermões e livros em escrita">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<style>${css}</style>
<div class="fundo-brilho" aria-hidden="true"></div>
<div class="fundo-grade" aria-hidden="true"></div>
<header class="topo">
  <div class="topo-in">
    <a class="marca" href="#painel"><b>Bemidbar</b><i>estudos &amp; livros</i></a>
    <form id="form-busca" role="search"><input id="busca" type="search" autocomplete="off" placeholder="Pesquise um livro, tema ou passagem: Efésios, sal da terra, Mt 5:13…" aria-label="Pesquisar livro, tema ou passagem bíblica"></form>
    <nav id="abas" aria-label="Seções"></nav>
  </div>
</header>
<main id="app"></main>
<script id="dados" type="application/json">${json}</script>
<script>${js.outputFiles[0].text}</script>
`;
  mkdirSync(path.join(APP, "dist"), { recursive: true });
  writeFileSync(path.join(APP, "dist/index.html"), html);
  const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
  console.log(
    `dist/index.html  ${kb} KB · ${dados.estudos.length} estudos · ${dados.esbocos.length} esboços · ${dados.livros.length} livros`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
