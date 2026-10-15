export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector(sel) as T | null;

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export const fmt = (n: number) => n.toLocaleString("pt-BR");

export function dataBR(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Texto sem acentos e minúsculo, com o mapa de cada caractere para a posição original. */
export function normalizar(s: string): { n: string; mapa: number[] } {
  let n = "";
  const mapa: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    for (const ch of c) {
      n += ch;
      mapa.push(i);
    }
  }
  return { n, mapa };
}

export const norm = (s: string) => normalizar(s).n;

const VAZIAS = new Set("a o as os e de da do das dos em no na nos nas um uma que para por com ao aos se".split(" "));

/** Termos significativos da busca (sem artigos e preposições). */
export function termosDe(q: string): string[] {
  const todos = norm(q).split(/\s+/).filter(Boolean);
  const uteis = todos.filter((t) => !VAZIAS.has(t) && t.length > 1);
  return uteis.length ? uteis : todos;
}

const LETRA = /[\p{L}\p{N}]/u;

/** Intervalos [início, fim) no texto original onde aparecem os termos. */
export function ocorrencias(texto: string, termos: string[]): Array<[number, number]> {
  if (!termos.length) return [];
  const { n, mapa } = normalizar(texto);
  const out: Array<[number, number]> = [];
  for (const t of termos) {
    for (let i = n.indexOf(t); i >= 0; i = n.indexOf(t, i + t.length)) {
      if (i > 0 && LETRA.test(n[i - 1])) continue;
      let fim = i + t.length;
      if (fim < n.length && LETRA.test(n[fim])) {
        const plural = /^(es|s)(?![\p{L}\p{N}])/u.exec(n.slice(fim, fim + 3));
        if (!plural) continue;
        fim += plural[0].length;
      }
      out.push([mapa[i], mapa[fim - 1] + 1]);
    }
  }
  return out.sort((a, b) => a[0] - b[0]);
}

export function trecho(texto: string, termos: string[], raio = 110): string {
  const occ = ocorrencias(texto, termos);
  const centro = occ.length ? occ[0][0] : 0;
  const ini = Math.max(0, centro - raio);
  const fim = Math.min(texto.length, centro + raio * 1.6);
  let html = "";
  let pos = ini;
  for (const [a, b] of occ) {
    if (a < pos || b > fim) continue;
    html += escapeHtml(texto.slice(pos, a)) + "<mark>" + escapeHtml(texto.slice(a, b)) + "</mark>";
    pos = b;
  }
  html += escapeHtml(texto.slice(pos, fim));
  return (ini > 0 ? "… " : "") + html + (fim < texto.length ? " …" : "");
}

/** Marca os termos dentro de um trecho de DOM já renderizado. */
export function destacarDom(raiz: HTMLElement, termos: string[]): HTMLElement | null {
  if (!termos.length) return null;
  const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const nos: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nos.push(n as Text);
  let primeiro: HTMLElement | null = null;
  for (const no of nos) {
    const occ = ocorrencias(no.data, termos);
    if (!occ.length) continue;
    const frag = document.createDocumentFragment();
    let pos = 0;
    for (const [a, b] of occ) {
      if (a < pos) continue;
      frag.append(no.data.slice(pos, a));
      const m = document.createElement("mark");
      m.textContent = no.data.slice(a, b);
      frag.append(m);
      primeiro ??= m;
      pos = b;
    }
    frag.append(no.data.slice(pos));
    no.replaceWith(frag);
  }
  return primeiro;
}
