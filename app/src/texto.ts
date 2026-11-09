// Funções de texto usadas no build e no navegador.
import { marked } from "marked";

/** Markdown → texto puro (para busca e trechos). */
export function textoPlano(md: string): string {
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

/** Markdown → HTML, com as mesmas opções em todo o painel. */
export function mdParaHtml(md: string): string {
  return marked.parse(md, { async: false, gfm: true, breaks: true }) as string;
}

/** Itens enviados só com o markdown: o HTML é montado na primeira vez que for pedido, e o texto puro na hora. */
export function hidratar<T extends { md?: string; html: string; texto: string }>(lista: T[]): void {
  for (const e of lista) {
    const md = e.md;
    if (md === undefined) continue;
    let cache: string | undefined;
    Object.defineProperty(e, "html", { get: () => (cache ??= mdParaHtml(md)), enumerable: true, configurable: true });
    e.texto = textoPlano(md);
    delete e.md;
  }
}
