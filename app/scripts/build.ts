/**
 * Gera app/dist/index.html: lê os estudos (.md), os livros (.docx) e o histórico do git,
 * empacota o TypeScript com esbuild e embute tudo num único arquivo.
 *
 * Uso: npm run build   (dentro de app/)
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { unzipSync, strFromU8 } from "fflate";
import { marked } from "marked";
import { extrairRefs } from "../src/refs.ts";
import type { Atividade, Bloco, Capitulo, Dados, Estudo, Livro } from "../src/types.ts";

const APP = path.resolve(import.meta.dirname, "..");
const RAIZ = path.resolve(APP, "..");
const PASTAS_ESTUDOS = readdirSync(RAIZ).filter((d) => /^Estudos/i.test(d) && statSync(path.join(RAIZ, d)).isDirectory());
const PASTA_LIVROS = path.join(RAIZ, "livros");
const TITULOS_LIVROS: Record<string, string> = {
  A_Majestade_de_Cristo: "A Majestade de Cristo",
  "Enchei-vos_do_Espirito": "Enchei-vos do Espírito",
};

const git = (...args: string[]) => {
  try {
    return execFileSync("git", ["-C", RAIZ, ...args], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
};
const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const contarPalavras = (s: string) => (s.match(/[\p{L}\p{N}]+/gu) ?? []).length;

function arquivosMd(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return arquivosMd(p);
    return n.toLowerCase().endsWith(".md") ? [p] : [];
  });
}

function tipoDe(nome: string): string {
  const n = slug(nome);
  if (/ilustrac/.test(n)) return "Ilustrações";
  if (/reflexao/.test(n)) return "Reflexão";
  if (/compilado|completo/.test(n)) return "Compilado";
  if (/sermao|roteiro/.test(n)) return "Sermão";
  if (/esboc|estrutura/.test(n)) return "Esboço";
  if (/introduc|notas/.test(n)) return "Introdução";
  return "Estudo";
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
  for (const pasta of PASTAS_ESTUDOS) {
    for (const arq of arquivosMd(path.join(RAIZ, pasta))) {
      const rel = path.relative(RAIZ, arq);
      const md = readFileSync(arq, "utf8");
      const nome = path.basename(arq, ".md");
      const titulo = /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? nome;
      const datas = git("log", "--format=%as", "--", rel).split("\n").filter(Boolean);
      const texto = textoPlano(md);
      lista.push({
        id: slug(rel.replace(/\.md$/i, "")).slice(-80),
        titulo,
        caminho: rel,
        colecao: pasta,
        serie: path.basename(path.dirname(arq)),
        tipo: tipoDe(nome),
        criado: datas.at(-1) ?? "",
        atualizado: datas[0] ?? "",
        palavras: contarPalavras(texto),
        refs: extrairRefs(texto),
        html: marked.parse(md, { async: false, gfm: true }),
        texto,
      });
    }
  }
  return lista;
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
        atual = /^sum[aá]rio$/i.test(texto) ? null : { titulo: texto, blocos: [], palavras: 0 };
        if (atual) capitulos.push(atual);
        continue;
      }
      if (!atual) continue;
      const bloco: Bloco = { t: /^Heading[3-6]$/i.test(estilo) ? "h3" : "p", x: texto };
      const refs = extrairRefs(texto);
      if (refs.length) bloco.refs = refs;
      atual.blocos.push(bloco);
      atual.palavras += contarPalavras(texto);
    }
    return {
      id: slug(base),
      titulo: TITULOS_LIVROS[base] ?? base.replace(/_/g, " "),
      arquivo: path.join("livros", arq),
      capitulos,
      palavras: capitulos.reduce((s, c) => s + c.palavras, 0),
      refs: capitulos.flatMap((c) => c.blocos.flatMap((b) => b.refs ?? [])),
    };
  });
}

function lerAtividade(): Atividade[] {
  const dias = git("log", "--format=%as").split("\n").filter(Boolean);
  if (!dias.length) return [];
  const conta = new Map<string, number>();
  dias.forEach((d) => conta.set(d, (conta.get(d) ?? 0) + 1));
  const ordenados = [...conta.keys()].sort();
  const out: Atividade[] = [];
  const fim = new Date(`${ordenados.at(-1)}T00:00:00Z`);
  for (let d = new Date(`${ordenados[0]}T00:00:00Z`); d <= fim; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    out.push({ d: iso, n: conta.get(iso) ?? 0 });
  }
  return out.slice(-45);
}

async function main(): Promise<void> {
  const dados: Dados = {
    gerado: new Date().toISOString().slice(0, 10),
    estudos: lerEstudos(),
    livros: lerLivros(),
    atividade: lerAtividade(),
  };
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
    <form id="form-busca" role="search"><input id="busca" type="search" autocomplete="off" placeholder="Buscar tema ou passagem: sal, makarios, Mt 5:13, Efésios 1…" aria-label="Buscar tema ou passagem bíblica"></form>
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
    `dist/index.html  ${kb} KB · ${dados.estudos.length} estudos · ${dados.livros.length} livros · ${dados.atividade.length} dias de atividade`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
