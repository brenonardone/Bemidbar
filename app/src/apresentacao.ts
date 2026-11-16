// Modo Apresentação: transforma um estudo numa aula enxuta (no máximo 20 slides),
// com o essencial de cada parte. O conteúdo completo de cada parte fica a um toque,
// no botão "Ver a parte completa".
import { escapeHtml } from "./util.ts";

type Slide = { titulo: string; rotulo: string; corpo: string; completo: string };

const MAX = 20;
let aberto: (HTMLElement & { _limpar?: () => void }) | null = null;

/* ---------- utilidades de texto ---------- */

const txt = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const corta = (s: string, n: number) => {
  if (s.length <= n) return s;
  const i = s.lastIndexOf(" ", n);
  return `${s.slice(0, i > n * 0.6 ? i : n).replace(/[,;:.\s]+$/, "")}…`;
};
const e = escapeHtml;

const FRASES = /(?<=[.!?;])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ"“(*])/;
/** Corta em frases inteiras até o limite (se a primeira frase já passa do limite, corta com reticências). */
function frases(s: string, n: number): string {
  if (s.length <= n) return s;
  let out = "";
  for (const f of s.split(FRASES)) {
    if ((out + " " + f).trim().length > n) break;
    out = (out + " " + f).trim();
  }
  return out || corta(s, n);
}

/** A ideia principal de um item: o trecho em negrito do começo e as primeiras frases da explicação. */
function lead(el: Element, n = 240): string {
  const forte = el.firstElementChild?.tagName === "STRONG" && txt(el).startsWith(txt(el.firstElementChild)) ? el.firstElementChild : null;
  const todo = txt(el);
  if (!forte) return e(frases(todo, n));
  const t = txt(forte).replace(/[:.]$/, "");
  const resto = todo.slice(txt(forte).length).replace(/^[\s:.\-–—]+/, "");
  if (!resto) return `<b>${e(t)}</b>`;
  return `<b>${e(t)}</b>: ${e(frases(resto, Math.max(60, n - t.length)))}`;
}
const leadHtml = (el: Element, n?: number) => lead(el, n);

/** Um item de lista: mostra o resumo; se o texto completo for maior, tocar nele abre a explicação inteira. */
function item(li: Element, n: number): string {
  const resumo = lead(li, n);
  const maior = txt(li).length > resumo.replace(/<[^>]+>/g, "").length + 12;
  return maior
    ? `<li class="ap-exp" tabindex="0" role="button" aria-expanded="false"><span class="ap-res">${resumo}</span><div class="ap-full">${li.innerHTML}</div></li>`
    : `<li>${resumo}</li>`;
}

/** Itens de primeiro nível das listas de um conjunto de nós. */
function itens(nos: Element[]): Element[] {
  return nos.flatMap((n) => (n.tagName === "UL" || n.tagName === "OL" ? [...n.children] : []));
}
const lista = (els: Element[], max: number, n = 240, ordenada = false) =>
  els.length
    ? `<${ordenada ? "ol" : "ul"} class="ap-lista">${els
        .slice(0, max)
        .map((li) => item(li, n))
        .join("")}</${ordenada ? "ol" : "ul"}>`
    : "";

/** O parágrafo que começa com um rótulo em negrito ("**Título:** ..."), e o texto depois do rótulo. */
function rotulado(nos: Element[], re: RegExp): { el: Element; resto: string } | undefined {
  for (const n of nos) {
    const f = n.tagName === "P" ? n.firstElementChild : null;
    if (f?.tagName === "STRONG" && re.test(txt(f))) {
      return { el: n, resto: txt(n).slice(txt(f).length).replace(/^[\s:]+/, "") };
    }
  }
  return undefined;
}
/** O primeiro nó depois de um parágrafo-rótulo (por exemplo, a lista depois de "**O caminho até a cruz:**"). */
function depoisDe(nos: Element[], re: RegExp, tag: string): Element | undefined {
  const r = rotulado(nos, re);
  if (!r) return undefined;
  for (let i = nos.indexOf(r.el) + 1; i < nos.length; i++) {
    if (nos[i].tagName === tag) return nos[i];
    if (nos[i].tagName === "P" && nos[i].firstElementChild?.tagName === "STRONG") return undefined;
  }
  return undefined;
}
const citacao = (bq: Element | undefined, n: number) =>
  bq ? `<blockquote class="ap-cit">${e(corta(txt(bq).replace(/^(ARA|ESV)\s*:\s*/i, ""), n))}</blockquote>` : "";
const paragrafos = (nos: Element[]) => nos.filter((n) => n.tagName === "P" && txt(n).length > 40);

/* ---------- divisão do estudo em partes ---------- */

type Parte = { titulo: string; num: number; nos: Element[]; html: string; subs: Array<{ titulo: string; nos: Element[]; html: string }> };

function partes(html: string): Parte[] {
  const raiz = document.createElement("div");
  raiz.innerHTML = html;
  raiz.querySelector("h1")?.remove();
  const out: Parte[] = [];
  let atual: Parte | null = null;
  for (const n of [...raiz.children]) {
    if (n.tagName === "H2") {
      const t = txt(n);
      atual = { titulo: t.replace(/^\d+\.\s*/, ""), num: Number(/^(\d+)\./.exec(t)?.[1] ?? 0), nos: [], html: "", subs: [] };
      out.push(atual);
      continue;
    }
    if (!atual) continue;
    atual.html += n.outerHTML;
    if (n.tagName === "H3") atual.subs.push({ titulo: txt(n).replace(/^\d+(\.\d+)*\s*/, ""), nos: [], html: "" });
    else if (atual.subs.length) {
      const s = atual.subs[atual.subs.length - 1];
      s.nos.push(n);
      s.html += n.outerHTML;
    }
    atual.nos.push(n);
  }
  return out;
}

/* ---------- a aula: os slides de um estudo de 13 partes ---------- */

function aula(ps: Parte[]): Slide[] {
  const por = (num: number) => ps.find((p) => p.num === num);
  const s: Slide[] = [];
  const mk = (p: Parte, titulo: string, corpo: string, completo?: string): Slide => ({ titulo, rotulo: `Parte ${p.num} · ${p.titulo}`, corpo, completo: completo ?? p.html });
  const col = (titulo: string, corpo: string) => (corpo ? `<div><p class="ap-sub">${e(titulo)}</p>${corpo}</div>` : "");
  const cols = (...c: string[]) => {
    const v = c.filter(Boolean);
    return v.length > 1 ? `<div class="ap-cols ap-cols-${v.length}">${v.join("")}</div>` : (v[0] ?? "");
  };

  // 1. Informações básicas
  const p1 = por(1);
  if (p1) {
    const linhas = [...(p1.nos.find((n) => n.tagName === "TABLE")?.querySelectorAll("tr") ?? [])]
      .map((tr) => [txt(tr.children[0]), txt(tr.children[1])])
      .filter(([k, v]) => v && /^(livro|texto|tema|versículo-chave|autor|gênero|ocasião)/i.test(k));
    const div = p1.nos.filter((n) => n.tagName === "TABLE")[1];
    const divisao = div
      ? `<p class="ap-sub">Divisão do capítulo</p><ol class="ap-lista">${[...div.querySelectorAll("tbody tr")]
          .slice(0, 8)
          .map((tr) => `<li><b>${e(txt(tr.children[1]))}</b>: ${e(txt(tr.children[2]))}</li>`)
          .join("")}</ol>`
      : "";
    s.push(mk(p1, "O texto e o tema", cols(`<div><dl class="ap-dl">${linhas.map(([k, v]) => `<dt>${e(k)}</dt><dd>${e(frases(v, 200))}</dd>`).join("")}</dl></div>`, divisao ? `<div>${divisao}</div>` : "")));
  }
  // 2. Considerações iniciais
  const p2 = por(2);
  if (p2) {
    const ps2 = paragrafos(p2.nos);
    const guia = p2.nos.filter((n) => n.tagName === "OL").pop();
    const abertura = ps2.slice(0, guia ? 2 : 3).map((n) => `<p>${e(frases(txt(n), 420))}</p>`).join("");
    s.push(mk(p2, "Para começar", cols(`<div>${abertura}</div>`, guia ? col("Perguntas que vamos responder", lista([...guia.children], 5, 200, true)) : "")));
  }
  // 3. Panorama e contexto
  const p3 = por(3);
  if (p3) {
    const comNegrito = p3.nos.filter((n) => n.tagName === "P" && n.firstElementChild?.tagName === "STRONG" && txt(n).length > 60);
    const corpo = comNegrito.length >= 2
      ? `<ul class="ap-lista">${comNegrito.slice(0, 6).map((n) => item(n, 300)).join("")}</ul>`
      : paragrafos(p3.nos).slice(0, 3).map((n) => `<p>${e(frases(txt(n), 380))}</p>`).join("");
    if (corpo) s.push(mk(p3, "O contexto", corpo));
  }
  // 4. Exposição: um slide por trecho, em duas colunas (o texto bíblico e a explicação)
  const p4 = por(4);
  type Trecho = { titulo: string; bq?: Element; pts: Element[]; html: string };
  const trechos: Trecho[] = p4 ? p4.subs.map((x) => ({ titulo: x.titulo, bq: x.nos.find((n) => n.tagName === "BLOCKQUOTE"), pts: itens(x.nos), html: `<h3>${e(x.titulo)}</h3>${x.html}` })) : [];
  const slideTrecho = (t: Trecho): Slide => ({
    titulo: t.titulo,
    rotulo: `Parte 4 · ${p4!.titulo}`,
    corpo: `<div class="ap-cols ap-expo"><div>${citacao(t.bq, 900)}</div><div>${lista(t.pts, 7, 230)}</div></div>`,
    completo: t.html,
  });
  const slidePar = (a: Trecho, b?: Trecho): Slide =>
    b
      ? {
          titulo: `${a.titulo} · ${b.titulo}`,
          rotulo: `Parte 4 · ${p4!.titulo}`,
          corpo: `<div class="ap-cols ap-cols-2">${[a, b].map((t) => `<div>${citacao(t.bq, 260)}${lista(t.pts, 4, 170)}</div>`).join("")}</div>`,
          completo: a.html + b.html,
        }
      : slideTrecho(a);
  // 5. Exegese
  const p5 = por(5);
  let slExegese: Slide | undefined;
  if (p5) {
    const tab = p5.nos.find((n) => n.tagName === "TABLE");
    if (tab) {
      const cab = [...tab.querySelectorAll("thead th")].map((th) => txt(th).toLowerCase());
      const c = (re: RegExp) => cab.findIndex((x) => re.test(x));
      const [cv, cp, ct, cs, co] = [c(/verso|refer/), c(/palavra/), c(/translit/), c(/sentido/), c(/observ/)];
      const linhas = [...tab.querySelectorAll("tbody tr")].slice(0, 9).map((tr) => {
        const g = (i: number) => (i >= 0 ? txt(tr.children[i]) : "");
        return `<tr><td class="ap-v">${e(g(cv))}</td><td class="ap-orig">${e(g(cp))}</td><td><i>${e(g(ct))}</i></td><td>${e(corta(g(cs), 80))}${g(co) ? ` <span class="ap-obs">${e(corta(g(co), 70))}</span>` : ""}</td></tr>`;
      });
      const obs = depoisDe(p5.nos, /observa[çc][õo]es exeg/i, "UL");
      slExegese = mk(p5, "Palavras-chave no original", `<table class="ap-tab"><tbody>${linhas.join("")}</tbody></table>${obs ? `<p class="ap-sub">Observações</p>${lista([...obs.children], 3, 200)}` : ""}`);
    }
  }
  // 6. Hermenêutica: os cuidados de leitura e Cristo neste texto
  const p6 = por(6);
  let slHerm: Slide | undefined;
  if (p6) {
    const cuidados = depoisDe(p6.nos, /cuidados de leitura/i, "UL");
    const cristo = depoisDe(p6.nos, /cristoc[êe]ntrica/i, "UL");
    const corpo = cols(cuidados ? col("Cuidados de leitura", lista([...cuidados.children], 5, 190)) : "", cristo ? col("Cristo neste texto", lista([...cristo.children], 6, 190)) : "");
    if (corpo) slHerm = mk(p6, "Como ler este texto", corpo);
  }
  // 7. Divisão homilética
  const p7 = por(7);
  const slEsboco: Slide[] = [];
  if (p7) {
    const tit = rotulado(p7.nos, /^título/i)?.resto ?? "";
    const prop = rotulado(p7.nos, /^proposição/i)?.resto ?? "";
    const intro = rotulado(p7.nos, /^introdução/i)?.resto ?? "";
    const concl = rotulado(p7.nos, /^conclusão/i)?.resto ?? "";
    const apelo = rotulado(p7.nos, /^apelo/i)?.resto ?? "";
    const pontos = p7.nos.filter((n) => n.tagName === "P" && /^[IVX]+\.\s/.test(txt(n.firstElementChild)));
    const bloco = (n: Element) => {
      const prox = n.nextElementSibling;
      const subs = prox && (prox.tagName === "OL" || prox.tagName === "UL") ? [...prox.children].slice(0, 5) : [];
      return `<li><b>${e(txt(n))}</b>${subs.length ? `<ul>${subs.map((x) => `<li>${e(corta(txt(x), 110))}</li>`).join("")}</ul>` : ""}</li>`;
    };
    const cab = `${tit ? `<p class="ap-sub">${e(tit)}</p>` : ""}${prop ? `<p class="ap-prop">${e(frases(prop, 320))}</p>` : ""}${intro ? `<p class="ap-sub">Introdução</p><p>${e(frases(intro, 320))}</p>` : ""}`;
    const fim = `${concl ? `<p class="ap-sub">Conclusão</p><p>${e(frases(concl, 320))}</p>` : ""}${apelo ? `<p class="ap-sub">Apelo</p><p>${e(frases(apelo, 260))}</p>` : ""}`;
    const ol = (ns: Element[]) => `<ol class="ap-esboco">${ns.map(bloco).join("")}</ol>`;
    if (pontos.length <= 3) slEsboco.push(mk(p7, "O esboço da aula", `<div class="ap-cols ap-expo"><div>${cab}${fim}</div><div>${ol(pontos)}</div></div>`));
    else {
      const meio = Math.ceil(pontos.length / 2);
      slEsboco.push(mk(p7, "O esboço da aula", `<div class="ap-cols ap-expo"><div>${cab}</div><div>${ol(pontos.slice(0, meio))}</div></div>`));
      slEsboco.push(mk(p7, "O esboço da aula (continuação)", `<div class="ap-cols ap-expo"><div>${fim}</div><div>${ol(pontos.slice(meio))}</div></div>`));
    }
  }
  // 8. Perguntas
  const p8 = por(8);
  const slPerg = p8 ? mk(p8, "Para conversar", lista(itens(p8.nos), 7, 240, true)) : undefined;
  // 9 e 10. Ilustrações e comentários de outros autores
  const p9 = por(9);
  const p10 = por(10);
  const slIlus = p9 || p10
    ? {
        titulo: "Ilustrações e vozes da igreja",
        rotulo: `Partes 9 e 10 · ${[p9?.titulo, p10?.titulo].filter(Boolean).join(" e ")}`,
        corpo: cols(p9 ? col("Ilustrações", lista(itens(p9.nos), 5, 200)) : "", p10 ? col("O que disseram", lista(itens(p10.nos), 5, 200)) : ""),
        completo: `${p9 ? `<h3>${e(p9.titulo)}</h3>${p9.html}` : ""}${p10 ? `<h3>${e(p10.titulo)}</h3>${p10.html}` : ""}`,
      }
    : undefined;
  // 11. Aplicações, por grupo (vida pessoal, família, igreja...)
  const p11 = por(11);
  let slApl: Slide | undefined;
  if (p11) {
    const grupos: Array<{ t: string; li: Element[] }> = [];
    for (const n of p11.nos) {
      const soNegrito = n.tagName === "P" && n.children.length === 1 && n.firstElementChild?.tagName === "STRONG" && txt(n) === txt(n.firstElementChild);
      if (soNegrito) grupos.push({ t: txt(n).replace(/:$/, ""), li: [] });
      else if ((n.tagName === "UL" || n.tagName === "OL") && grupos.length) grupos[grupos.length - 1].li.push(...n.children);
    }
    const uteis = grupos.filter((g) => g.li.length && !/^pontes?\b/i.test(g.t)).slice(0, 3);
    const corpo = uteis.length >= 2 ? cols(...uteis.map((g) => col(g.t, lista(g.li, 4, 170)))) : lista(itens(p11.nos), 7, 220);
    if (corpo) slApl = mk(p11, "Para a vida", corpo);
  }
  // 12. O caminho para a cruz
  const p12 = por(12);
  let slCruz: Slide | undefined;
  if (p12) {
    const partida = rotulado(p12.nos, /^de onde partimos/i)?.resto ?? "";
    const passos = depoisDe(p12.nos, /^o caminho at[ée] a cruz/i, "OL");
    const vida = rotulado(p12.nos, /^da cruz para a vida/i)?.resto ?? "";
    const pulpito = depoisDe(p12.nos, /^para o p[úu]lpito/i, "BLOCKQUOTE");
    slCruz = mk(
      p12,
      "O caminho para a cruz",
      `<div class="ap-cols ap-expo"><div>${partida ? `<p class="ap-sub">De onde partimos</p><p>${e(frases(partida, 340))}</p>` : ""}${vida ? `<p class="ap-sub">Da cruz para a vida</p><p>${e(frases(vida, 340))}</p>` : ""}${citacao(pulpito, 300)}</div><div>${passos ? `<p class="ap-sub">O caminho</p>${lista([...passos.children], 8, 190, true)}` : ""}</div></div>`,
    );
  }
  // 13. Considerações finais
  const p13 = por(13);
  let slFim: Slide | undefined;
  if (p13) {
    const resumo = paragrafos(p13.nos).filter((n) => n.firstElementChild?.tagName !== "STRONG" || !/^(frase|ora)/i.test(txt(n.firstElementChild)));
    const sintese = depoisDe(p13.nos, /^frase-s[íi]ntese/i, "BLOCKQUOTE");
    const oracao = rotulado(p13.nos, /^ora[çc][ãa]o/i)?.resto ?? "";
    slFim = mk(p13, "Para guardar", cols(`<div>${resumo.slice(0, 2).map((n) => `<p>${e(frases(txt(n), 380))}</p>`).join("")}${citacao(sintese, 400)}</div>`, oracao ? col("Oração", `<p class="ap-oracao">${e(oracao)}</p>`) : ""));
  }

  // monta na ordem da aula e respeita o máximo de slides (a capa conta como 1)
  const outros = [slExegese, slHerm, ...slEsboco, slPerg, slIlus, slApl, slCruz, slFim].filter(Boolean).length;
  const vagas = MAX - 1 - s.length - outros;
  let expo: Slide[];
  if (trechos.length <= vagas) expo = trechos.map(slideTrecho);
  else {
    // junta os trechos de dois em dois, só o quanto for preciso para caber
    expo = [];
    let sobra = trechos.length - vagas; // quantas junções são necessárias
    for (let i = 0; i < trechos.length; i++) {
      if (sobra > 0 && trechos[i + 1]) {
        expo.push(slidePar(trechos[i], trechos[i + 1]));
        i++;
        sobra--;
      } else expo.push(slideTrecho(trechos[i]));
    }
  }
  return [
    ...s,
    ...expo,
    ...(slExegese ? [slExegese] : []),
    ...(slHerm ? [slHerm] : []),
    ...slEsboco,
    ...(slPerg ? [slPerg] : []),
    ...(slIlus ? [slIlus] : []),
    ...(slApl ? [slApl] : []),
    ...(slCruz ? [slCruz] : []),
    ...(slFim ? [slFim] : []),
  ].slice(0, MAX - 1);
}

/* ---------- textos que não seguem as 13 partes (livros, pregadores, sermões) ---------- */

function geral(ps: Parte[], rotulo: string): Slide[] {
  let sl: Slide[] = ps.map((p) => {
    const subs = p.subs.map((x) => x.titulo);
    return {
      titulo: p.titulo,
      rotulo,
      corpo: `${paragrafos(p.nos).slice(0, 2).map((n) => `<p>${e(frases(txt(n), 380))}</p>`).join("")}${subs.length ? `<ul class="ap-lista">${subs.slice(0, 7).map((t) => `<li>${e(t)}</li>`).join("")}</ul>` : lista(itens(p.nos), 6, 220)}`,
      completo: p.html,
    };
  });
  while (sl.length > MAX - 1) {
    const j: Slide[] = [];
    for (let i = 0; i < sl.length; i += 2) {
      const [a, b] = [sl[i], sl[i + 1]];
      j.push(b ? { titulo: `${a.titulo} · ${b.titulo}`, rotulo, corpo: `<div class="ap-duplo"><div>${a.corpo}</div><div>${b.corpo}</div></div>`, completo: a.completo + b.completo } : a);
    }
    sl = j;
  }
  return sl;
}

/* ---------- a tela ---------- */

export function apresentar(rotulo: string, titulo: string, html: string): void {
  fechar();
  const ps = partes(html);
  const estudo = ps.filter((p) => p.num >= 1 && p.num <= 13).length >= 8;
  const slides = estudo ? aula(ps) : geral(ps, rotulo);
  const p1 = ps.find((p) => p.num === 1);
  const chave = p1
    ? [...(p1.nos.find((n) => n.tagName === "TABLE")?.querySelectorAll("tr") ?? [])].find((tr) => /versículo-chave/i.test(txt(tr.children[0])))
    : undefined;

  const ov = document.createElement("div") as HTMLElement & { _limpar?: () => void };
  ov.className = "ap";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", `Apresentação: ${titulo}`);
  ov.innerHTML = `
    <div class="ap-palco"><div class="ap-slide" id="ap-slide" aria-live="polite"></div></div>
    <nav class="ap-barra" aria-label="Controles da apresentação">
      <button type="button" class="ap-bt" data-ap="ant" aria-label="Slide anterior">←</button>
      <span class="ap-conta" id="ap-conta"></span>
      <button type="button" class="ap-bt" data-ap="prox" aria-label="Próximo slide">→</button>
      <div class="ap-progresso"><i id="ap-prog"></i></div>
      <button type="button" class="ap-bt ap-txt" data-ap="indice" aria-expanded="false">Slides</button>
      <button type="button" class="ap-bt ap-txt" data-ap="tela" aria-label="Tela cheia">⛶</button>
      <button type="button" class="ap-bt ap-txt" data-ap="fechar" aria-label="Fechar apresentação">✕</button>
    </nav>
    <div class="ap-indice" id="ap-indice" hidden></div>`;
  document.body.append(ov);
  document.body.classList.add("ap-aberta");
  aberto = ov;

  const palco = ov.querySelector("#ap-slide") as HTMLElement;
  const conta = ov.querySelector("#ap-conta") as HTMLElement;
  const prog = ov.querySelector("#ap-prog") as HTMLElement;
  const indice = ov.querySelector("#ap-indice") as HTMLElement;
  const btIndice = ov.querySelector('[data-ap="indice"]') as HTMLButtonElement;
  const total = slides.length + 1;
  let i = 0;

  const capa = `<div class="ap-capa">
      <span class="ap-rotulo">${e(rotulo)}</span>
      <h1>${e(titulo)}</h1>
      ${chave ? `<p class="ap-chave">${e(corta(txt(chave.children[1]), 200))}</p>` : ""}
      <p class="ap-dica">${total} slides · use → e ←, a barra de espaço ou deslize o dedo · toque num ponto para abrir a explicação completa · Esc fecha</p>
    </div>`;

  /** Diminui a letra do slide até o conteúdo caber (no celular diminui pouco: o slide rola). */
  const ajustar = () => {
    const corpo = palco.querySelector(".ap-corpo") as HTMLElement | null;
    if (!corpo) return;
    const min = window.innerWidth < 700 ? 0.86 : 0.58;
    let escala = 1;
    corpo.style.setProperty("--ap-escala", "1");
    while (corpo.scrollHeight > corpo.clientHeight + 1 && escala > min) {
      escala -= 0.03;
      corpo.style.setProperty("--ap-escala", String(escala));
    }
  };

  const mostrar = (n: number) => {
    i = Math.max(0, Math.min(total - 1, n));
    if (i === 0) palco.innerHTML = capa;
    else {
      const s = slides[i - 1];
      palco.innerHTML = `<header class="ap-cab">
          <span class="ap-rotulo">${e(s.rotulo)}</span>
          <h2>${e(s.titulo)}</h2>
        </header>
        <div class="ap-corpo">${s.corpo}</div>
        <button type="button" class="ap-mais" data-ap="completo">📖 Ver a parte completa</button>
        <div class="ap-completo prose" hidden>${s.completo}</div>`;
    }
    palco.classList.toggle("ap-eh-capa", i === 0);
    conta.textContent = `${i + 1} / ${total}`;
    prog.style.width = `${((i + 1) / total) * 100}%`;
    indice.querySelectorAll("button").forEach((b) => b.classList.toggle("atual", Number(b.dataset.n) === i));
    ajustar();
  };

  indice.innerHTML = [`<button type="button" data-n="0">Capa</button>`, ...slides.map((s, k) => `<button type="button" data-n="${k + 1}">${k + 2}. ${e(s.titulo)}</button>`)].join("");

  const alternarIndice = (abrir = indice.hidden) => {
    indice.hidden = !abrir;
    btIndice.setAttribute("aria-expanded", String(abrir));
  };
  const completoAberto = () => !!palco.querySelector(".ap-completo:not([hidden])");
  const alternarCompleto = (abrir?: boolean) => {
    const c = palco.querySelector(".ap-completo") as HTMLElement | null;
    const b = palco.querySelector(".ap-mais") as HTMLButtonElement | null;
    if (!c || !b) return;
    const ab = abrir ?? c.hidden;
    c.hidden = !ab;
    palco.classList.toggle("ap-lendo", ab);
    b.textContent = ab ? "✕ Voltar ao slide" : "📖 Ver a parte completa";
    if (ab) c.scrollTop = 0;
  };

  const alternarPonto = (li: HTMLElement) => {
    const ab = !li.classList.contains("aberto");
    li.classList.toggle("aberto", ab);
    li.setAttribute("aria-expanded", String(ab));
  };
  ov.addEventListener("click", (ev) => {
    const ponto = (ev.target as HTMLElement).closest(".ap-exp") as HTMLElement | null;
    if (ponto && !(ev.target as HTMLElement).closest("a")) return alternarPonto(ponto);
    const alvo = (ev.target as HTMLElement).closest("button") as HTMLButtonElement | null;
    if (!alvo) return;
    const acao = alvo.dataset.ap;
    if (acao === "ant") mostrar(i - 1);
    else if (acao === "prox") mostrar(i + 1);
    else if (acao === "fechar") fechar();
    else if (acao === "indice") alternarIndice();
    else if (acao === "completo") alternarCompleto();
    else if (acao === "tela") {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      else ov.requestFullscreen?.().catch(() => {});
    } else if (alvo.dataset.n !== undefined) {
      mostrar(Number(alvo.dataset.n));
      alternarIndice(false);
    }
  });

  const teclas = (ev: KeyboardEvent) => {
    if (!aberto) return;
    const k = ev.key;
    const foco = document.activeElement as HTMLElement | null;
    if ((k === "Enter" || k === " ") && foco?.classList.contains("ap-exp")) {
      alternarPonto(foco);
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    if (completoAberto() && !["Escape"].includes(k)) return; // lendo a parte completa: as setas rolam o texto
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(k)) mostrar(i + 1);
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(k)) mostrar(i - 1);
    else if (k === "Home") mostrar(0);
    else if (k === "End") mostrar(total - 1);
    else if (k === "Escape") {
      if (completoAberto()) alternarCompleto(false);
      else if (!indice.hidden) alternarIndice(false);
      else if (!document.fullscreenElement) fechar();
      else return;
    } else if (k === "f" || k === "F") (ov.querySelector('[data-ap="tela"]') as HTMLButtonElement).click();
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  };
  document.addEventListener("keydown", teclas, true);

  let x0 = 0;
  let y0 = 0;
  palco.addEventListener("touchstart", (ev) => {
    x0 = ev.touches[0].clientX;
    y0 = ev.touches[0].clientY;
  }, { passive: true });
  palco.addEventListener("touchend", (ev) => {
    if (completoAberto()) return;
    const dx = ev.changedTouches[0].clientX - x0;
    const dy = ev.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mostrar(i + (dx < 0 ? 1 : -1));
  }, { passive: true });

  let espera = 0;
  const redimensionar = () => {
    clearTimeout(espera);
    espera = window.setTimeout(ajustar, 120);
  };
  window.addEventListener("resize", redimensionar);
  const aoMudarRota = () => fechar();
  window.addEventListener("hashchange", aoMudarRota);
  ov._limpar = () => {
    document.removeEventListener("keydown", teclas, true);
    window.removeEventListener("resize", redimensionar);
    window.removeEventListener("hashchange", aoMudarRota);
  };

  mostrar(0);
  void (document as Document & { fonts?: FontFaceSet }).fonts?.ready.then(() => aberto === ov && ajustar());
  (ov.querySelector('[data-ap="prox"]') as HTMLButtonElement).focus();
}

export function fechar(): void {
  if (!aberto) return;
  aberto._limpar?.();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  aberto.remove();
  aberto = null;
  document.body.classList.remove("ap-aberta");
}
