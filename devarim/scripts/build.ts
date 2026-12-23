// Gera devarim/dist/: index.html (com o JS e o CSS embutidos), manifest, service worker e ícones.
// Também lê, sem alterar, os estudos do Bemidbar (app/estudos) para o link "Estudo no Bemidbar".
import { build } from "esbuild";
import { mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LIVROS, slug } from "../src/livros.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(RAIZ, "dist");
const ESTUDOS = path.resolve(RAIZ, "..", "app", "estudos");

function estudosBemidbar() {
  const mapa: Record<string, { painel: string; id: string; titulo: string }> = {};
  for (const l of LIVROS) {
    const dir = path.join(ESTUDOS, l.nome);
    if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".md"))) {
      const cap = /(\d+)\.md$/.exec(f)?.[1];
      if (!cap) continue;
      const rel = path.join(l.nome, f);
      const id = slug(rel.replace(/\.md$/i, "")).slice(-80); // o mesmo id do Bemidbar
      const titulo = (/^# (.+)$/m.exec(readFileSync(path.join(dir, f), "utf8"))?.[1] ?? `${l.nome} ${cap}`).trim();
      mapa[`${l.nome} ${Number(cap)}`] = { painel: l.painel, id, titulo };
    }
  }
  return mapa;
}

const r = await build({
  entryPoints: [path.join(RAIZ, "src", "main.ts")],
  bundle: true, minify: true, format: "iife", target: "es2020", write: false,
  outdir: DIST, loader: { ".ttf": "base64" }, legalComments: "none",
  define: { "process.env.NODE_ENV": '"production"' },
});
const js = r.outputFiles.find((f) => f.path.endsWith(".js"))!.text;
const css = r.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
const estudos = estudosBemidbar();

const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Devarim · sermões expositivos</title>
<meta name="description" content="Devarim: desenvolver, editar e pregar sermões expositivos, sempre a partir de um texto-base.">
<meta name="theme-color" content="#8a1c2c">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icones/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="icones/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Devarim">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<div id="app"><p style="padding:24px;font-family:sans-serif">Carregando o Devarim…</p></div>
<noscript><p style="padding:24px">O Devarim precisa de JavaScript.</p></noscript>
<script>window.__ESTUDOS=${JSON.stringify(estudos)};</script>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;
mkdirSync(path.join(DIST, "icones"), { recursive: true });
writeFileSync(path.join(DIST, "index.html"), html);
for (const f of ["manifest.webmanifest", "sw.js"]) copyFileSync(path.join(RAIZ, f), path.join(DIST, f));
for (const f of readdirSync(path.join(RAIZ, "icones"))) copyFileSync(path.join(RAIZ, "icones", f), path.join(DIST, "icones", f));
console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} KB · ${Object.keys(estudos).length} estudos do Bemidbar ligados`);
