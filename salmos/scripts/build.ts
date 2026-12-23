// Gera salmos/dist/: index.html (com o JS, o CSS e os estudos embutidos), manifest, service worker e ícones.
// Os estudos vêm de salmos/estudos/Salmo NNN.md (frontmatter + Markdown, no modelo do salmos/PROMPT.md).
// Para testar com outra pasta: SALMOS_ESTUDOS=<pasta> SALMOS_DIST=<pasta> node scripts/build.ts
import { build } from "esbuild";
import { marked } from "marked";
import { mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ESTUDOS = process.env.SALMOS_ESTUDOS ? path.resolve(process.env.SALMOS_ESTUDOS) : path.join(RAIZ, "estudos");
const DIST = process.env.SALMOS_DIST ? path.resolve(process.env.SALMOS_DIST) : path.join(RAIZ, "dist");

type Estudo = {
  n: number; titulo: string; genero: string; livro: string; autores: string[];
  atualizado: string; videosLidos: number | null; videosUsados: number | null;
  html: string; secoes: { id: string; titulo: string }[]; texto: string;
};

function frontmatter(src: string): { meta: Record<string, string | string[]>; corpo: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(src);
  if (!m) return { meta: {}, corpo: src };
  const meta: Record<string, string | string[]> = {};
  for (const linha of m[1].split(/\r?\n/)) {
    const kv = /^([\wÀ-ú_]+)\s*:\s*(.*)$/.exec(linha.trim());
    if (!kv) continue;
    const v = kv[2].trim();
    meta[kv[1]] = v.startsWith("[")
      ? v.replace(/^\[|\]$/g, "").split(",").map((x) => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean)
      : v.replace(/^["']|["']$/g, "");
  }
  return { meta, corpo: src.slice(m[0].length) };
}

const tirarTags = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const num = (v: unknown) => (v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

function lerEstudos(): Estudo[] {
  if (!existsSync(ESTUDOS)) return [];
  const lista: Estudo[] = [];
  for (const f of readdirSync(ESTUDOS).sort()) {
    const n = Number(/^Salmo\s+0*(\d{1,3})\.md$/i.exec(f)?.[1]);
    if (!n || n < 1 || n > 150) continue;
    const { meta, corpo } = frontmatter(readFileSync(path.join(ESTUDOS, f), "utf8"));
    // o título do app vem do frontmatter; o "# Salmo N: ..." do arquivo não se repete na tela
    const semH1 = corpo.replace(/^\s*# .+\r?\n/, "");
    const h1 = /^\s*# (.+)$/m.exec(corpo)?.[1]?.replace(/^Salmo\s+\d+\s*[:·-]\s*/i, "").trim();
    const secoes: Estudo["secoes"] = [];
    let i = 0;
    const html = (marked.parse(semH1, { async: false, gfm: true }) as string)
      .replace(/<h2>([\s\S]*?)<\/h2>/g, (_m, t: string) => {
        const id = `s${++i}`;
        secoes.push({ id, titulo: tirarTags(t) });
        return `<h2 id="${id}">${t}</h2>`;
      })
      .replace(/<table>/g, '<div class="tabela"><table>').replace(/<\/table>/g, "</table></div>")
      .replace(/<a href="http/g, '<a target="_blank" rel="noopener" href="http');
    const autores = meta.autores;
    lista.push({
      n,
      titulo: String(meta.titulo || h1 || `Salmo ${n}`),
      genero: String(meta.genero || ""),
      livro: String(meta["livro_do_saltério"] || meta.livro_do_salterio || ""),
      autores: Array.isArray(autores) ? autores : autores ? String(autores).split(",").map((a) => a.trim()) : [],
      atualizado: String(meta.atualizado_em || ""),
      videosLidos: num(meta.videos_lidos),
      videosUsados: num(meta.videos_usados),
      html, secoes, texto: tirarTags(html),
    });
  }
  return lista;
}

const r = await build({
  entryPoints: [path.join(RAIZ, "src", "main.ts")],
  bundle: true, minify: true, format: "iife", target: "es2020", write: false,
  outdir: DIST, legalComments: "none",
});
const js = r.outputFiles.find((f) => f.path.endsWith(".js"))!.text;
const css = r.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
const estudos = lerEstudos();
const dados = JSON.stringify(estudos).replace(/</g, "\\u003c");

const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Salmos · estudo completo de cada salmo</title>
<meta name="description" content="Salmos: o estudo completo de cada salmo, compilado de sermões e estudos de autores reformados.">
<meta name="theme-color" content="#8a1c2c">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icones/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="icones/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Salmos">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<div id="app"><p style="padding:24px;font-family:sans-serif">Carregando os Salmos…</p></div>
<noscript><p style="padding:24px">O app Salmos precisa de JavaScript.</p></noscript>
<script>window.__SALMOS=${dados};</script>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
mkdirSync(path.join(DIST, "icones"), { recursive: true });
writeFileSync(path.join(DIST, "index.html"), html);
for (const f of ["manifest.webmanifest", "sw.js"]) copyFileSync(path.join(RAIZ, f), path.join(DIST, f));
for (const f of readdirSync(path.join(RAIZ, "icones"))) copyFileSync(path.join(RAIZ, "icones", f), path.join(DIST, "icones", f));
console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} KB · ${estudos.length} salmo(s) com estudo`);
