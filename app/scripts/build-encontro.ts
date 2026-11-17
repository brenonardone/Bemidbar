/**
 * Gera dist/encontro.html: o painel do Encontro com a Palavra com as transcrições completas.
 *
 * As transcrições ficam só em app/encontro-transcricoes/ (pasta ignorada pelo git), e o
 * dist/encontro.html também é ignorado: o texto das aulas nunca vai para o repositório.
 * Os fichamentos (app/encontro/) entram como apoio, e os minutos deles marcam onde começa
 * cada livro dentro da aula.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const APP = path.resolve(import.meta.dirname, "..");
const PASTA_TXT = path.join(APP, "encontro-transcricoes");
const PASTA_FICH = path.join(APP, "encontro");

/** Títulos de todas as partes do curso (as que ainda não chegaram aparecem como "aguardando"). */
const TITULOS: Record<string, string> = {
  "01": "Gênesis a Deuteronômio", "02": "Josué a Rute", "03": "1 Samuel a Crônicas", "04": "Esdras a Ester",
  "05": "Jó a Cantares", "06": "Isaías a Daniel", "07": "Oseias a Malaquias", "08": "Evangelho de Mateus",
  "09": "Evangelho de Lucas", "10": "Evangelho de João", "11": "Atos dos Apóstolos", "12": "Romanos",
  "13": "1 Coríntios", "14": "2 Coríntios", "15": "Gálatas", "16": "Efésios", "17": "Tessalonicenses",
  "18": "Timóteo", "19": "Hebreus", "20": "Tiago", "21": "Pedro", "22": "Cartas de João", "23": "Apocalipse",
};

type Livro = { titulo: string; ini: number; fich?: string };
type Parte = { n: string; titulo: string; video: string; livros: Livro[]; linhas: Array<[number, string]> };

const seg = (hms: string) => hms.split(":").reduce((a, x) => a * 60 + Number(x), 0);

function lerTranscricao(arq: string): { video: string; linhas: Array<[number, string]> } {
  const txt = readFileSync(arq, "utf8").replace(/\r/g, "");
  const video = txt.match(/watch\?v=([\w-]+)/)?.[1] ?? "";
  const linhas: Array<[number, string]> = [];
  for (const l of txt.split("\n")) {
    const m = l.match(/^\[(\d{1,2}:\d{2}:\d{2})\]\s*(.*)$/);
    if (m) linhas.push([seg(m[1]), m[2].trim()]);
    else if (linhas.length && l.trim()) linhas[linhas.length - 1][1] += " " + l.trim();
  }
  return { video, linhas };
}

function lerFichamentos(n: string): Livro[] {
  if (!existsSync(PASTA_FICH)) return [];
  const pasta = readdirSync(PASTA_FICH).find((p) => p.startsWith(`Parte ${n} `));
  if (!pasta) return [];
  const livros: Livro[] = [];
  for (const f of readdirSync(path.join(PASTA_FICH, pasta)).filter((f) => f.endsWith(".md")).sort()) {
    const md = readFileSync(path.join(PASTA_FICH, pasta, f), "utf8");
    const tempos = [...md.matchAll(/[?&]t=(\d+)s/g)].map((m) => Number(m[1]));
    const titulo = (md.match(/^#\s+(.+)$/m)?.[1] ?? f.replace(/^\d+ - |\.md$/g, "")).trim();
    livros.push({ titulo, ini: tempos.length ? Math.min(...tempos) : 0, fich: md });
  }
  // um livro que comece antes do anterior (fichamentos que se sobrepõem) fica na ordem dos arquivos
  for (let i = 1; i < livros.length; i++) livros[i].ini = Math.max(livros[i].ini, livros[i - 1].ini);
  return livros;
}

async function main() {
  if (!existsSync(PASTA_TXT)) {
    console.error("Sem a pasta app/encontro-transcricoes/: mande os arquivos de novo para gerar este painel.");
    process.exit(1);
  }
  const partes: Parte[] = [];
  for (const f of readdirSync(PASTA_TXT).filter((f) => /^Parte \d+\.txt$/.test(f)).sort()) {
    const n = f.match(/\d+/)![0].padStart(2, "0");
    const { video, linhas } = lerTranscricao(path.join(PASTA_TXT, f));
    let livros = lerFichamentos(n);
    if (!livros.length) livros = [{ titulo: TITULOS[n] ?? `Parte ${n}`, ini: 0 }];
    livros[0].ini = Math.min(livros[0].ini, linhas[0]?.[0] ?? 0);
    partes.push({ n, titulo: TITULOS[n] ?? `Parte ${n}`, video, livros, linhas });
  }
  const todas = Object.keys(TITULOS).sort().map((n) => ({ n, titulo: TITULOS[n] }));
  const dados = { partes, todas };
  const json = gzipSync(Buffer.from(JSON.stringify(dados)), { level: 9 }).toString("base64");
  const js = await build({
    entryPoints: [path.join(APP, "src/encontro.ts")],
    bundle: true, minify: true, format: "iife", target: "es2020", write: false,
  });
  const css = readFileSync(path.join(APP, "src/styles.css"), "utf8") + readFileSync(path.join(APP, "src/encontro.css"), "utf8");
  const html = `<title>Bemidbar · Encontro com a Palavra</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Bemidbar · Encontro com a Palavra: as aulas do Dr. Dick Woodward, com transcrição e fichamento">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<style>${css}</style>
<div class="fundo-brilho" aria-hidden="true"></div>
<div class="fundo-grade" aria-hidden="true"></div>
<header class="topo">
  <div class="topo-in">
    <a class="marca" href="#inicio"><b>Bemidbar</b><i>Encontro com a Palavra</i></a>
    <form id="form-busca" role="search"><input id="busca" type="search" autocomplete="off" placeholder="Pesquise nas aulas: uma palavra, nome ou frase…" aria-label="Pesquisar nas transcrições"></form>
    <nav id="abas" aria-label="Seções"></nav>
  </div>
</header>
<main id="app"></main>
<script id="dados" type="application/gzip-base64">${json}</script>
<script>${js.outputFiles[0].text}</script>
`;
  mkdirSync(path.join(APP, "dist"), { recursive: true });
  writeFileSync(path.join(APP, "dist/encontro.html"), html);
  const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
  const min = partes.reduce((a, p) => a + p.linhas.length, 0);
  console.log(`dist/encontro.html ${kb} KB · ${partes.length} partes · ${min} minutos de aula · faltam: ${todas.filter((t) => !partes.some((p) => p.n === t.n)).map((t) => t.n).join(", ") || "nenhuma"}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
