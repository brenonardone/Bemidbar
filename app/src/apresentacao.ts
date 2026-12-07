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

/* ---------- a tela: no estilo da Telemetria (papel claro, vermelho e bordô, vidro, trilha de capítulos) ---------- */

/** Ritmos de leitura: o tempo de cada slide sai do número de palavras que ele mostra. */
const RITMOS = [
  { nome: "calmo", base: 10, ppm: 120 },
  { nome: "normal", base: 7, ppm: 160 },
  { nome: "rápido", base: 5, ppm: 220 },
];
let ritmo = 0;
try {
  const r = Number(localStorage.getItem("bemidbar-ritmo"));
  if (Number.isInteger(r) && r >= 0 && r < RITMOS.length) ritmo = r;
} catch {
  /* sem armazenamento: fica no ritmo calmo */
}

/** Palavras visíveis num trecho de HTML (sem contar as explicações que só abrem ao toque). */
function palavras(html: string): number {
  const d = document.createElement("div");
  d.innerHTML = html;
  d.querySelectorAll(".ap-full, .ap-completo").forEach((x) => x.remove());
  return txt(d).split(" ").filter(Boolean).length;
}
const duracao = (html: string) => {
  const r = RITMOS[ritmo];
  return Math.round(Math.min(180, Math.max(16, r.base + palavras(html) / (r.ppm / 60))) * 1000);
};
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const EOUT = "cubic-bezier(.16,1,.3,1)";
const EIN = "cubic-bezier(.7,0,.84,0)";
const reduz = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** O céu do fundo: estrelas em três camadas que andam devagar e esticam (warp) na troca de slide. */
function ceu(canvas: HTMLCanvasElement) {
  const cx = canvas.getContext("2d");
  const parado = { warp: (_d: number) => {}, parar: () => {} };
  if (!cx) return parado;
  const CAM = [
    { r: 0.7, v: 5, a: 0.16, c: "122,20,20" },
    { r: 1.1, v: 11, a: 0.22, c: "34,26,22" },
    { r: 1.7, v: 22, a: 0.3, c: "230,0,0" },
  ];
  let est: Array<{ x: number; y: number; k: number }> = [];
  let w = 0;
  let h = 0;
  let raf = 0;
  let t0 = performance.now();
  let warpT = -1;
  let warpDir = 1;
  const semMov = reduz();
  const tamanho = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    est = Array.from({ length: Math.round((w * h) / 6500) }, () => ({ x: Math.random() * w, y: Math.random() * h, k: Math.floor(Math.random() * 3) }));
    if (semMov) quadro(performance.now());
  };
  const quadro = (t: number) => {
    const dt = Math.min(64, t - t0) / 1000;
    t0 = t;
    let wv = 0;
    if (warpT >= 0) {
      const k = (t - warpT) / 1100;
      if (k >= 1) warpT = -1;
      else wv = Math.sin(Math.PI * k);
    }
    cx.clearRect(0, 0, w, h);
    for (const e of est) {
      const L = CAM[e.k];
      if (!semMov) e.x -= L.v * (1 + wv * 28) * warpDir * dt;
      if (e.x < -200) e.x += w + 200;
      else if (e.x > w + 200) e.x -= w + 200;
      cx.strokeStyle = cx.fillStyle = `rgba(${L.c},${L.a})`;
      if (wv > 0.05) {
        cx.lineWidth = L.r;
        cx.beginPath();
        cx.moveTo(e.x, e.y);
        cx.lineTo(e.x + L.v * wv * 5 * warpDir, e.y);
        cx.stroke();
      } else {
        cx.beginPath();
        cx.arc(e.x, e.y, L.r, 0, Math.PI * 2);
        cx.fill();
      }
    }
    if (!semMov) raf = requestAnimationFrame(quadro);
  };
  tamanho();
  window.addEventListener("resize", tamanho);
  if (!semMov) raf = requestAnimationFrame(quadro);
  return {
    warp: (d: number) => {
      warpDir = d;
      warpT = performance.now();
    },
    parar: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", tamanho);
    },
  };
}

/** Onde fica o brilho do fundo em cada slide (ele passeia pela tela). */
const BRILHO = [
  [-35, -45], [25, -40], [40, 5], [-10, 20], [-45, -5], [30, 25], [-25, -25], [5, -50],
];

/* ---------- Mensagem Alvo: um devocional rápido, direto ao ponto do texto ---------- */

type Alvo = { slides: Slide[]; frase: string; verso: string };

/** Tira as referências soltas entre parênteses ("(v. 137; Dt 32:4)") e os restos de pontuação. */
const limpa = (s: string) =>
  s
    .replace(/\s*\((?:vv?\.|cf\.|[1-3]?\s?[A-ZÁÉÍÓÚ][a-zçé]{0,4}\.?\s?\d)[^)]*\)/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/:\s*\./g, ".")
    .replace(/[:;,]\s*$/, "")
    .trim();

/** Monta a Mensagem Alvo a partir do estudo (13 partes) ou do capítulo de personagem (16 seções): o texto, a verdade, Cristo, a vida e a resposta. */
function montarAlvo(html: string): Alvo | undefined {
  const ps = partes(html);
  const nos = ps.flatMap((p) => p.nos);
  const secao = (re: RegExp) => ps.find((p) => re.test(p.titulo));
  // um campo "**Rótulo:** texto" (as linhas seguidas do esboço viram um só parágrafo, separadas por <br>)
  const rot = (re: RegExp): string => {
    for (const n of nos) {
      if (n.tagName !== "P") continue;
      for (const pedaco of n.innerHTML.split(/<br\s*\/?>/i)) {
        const d = document.createElement("div");
        d.innerHTML = pedaco.trim();
        const f = d.firstElementChild;
        if (f?.tagName === "STRONG" && txt(d).startsWith(txt(f)) && re.test(txt(f))) return txt(d).slice(txt(f).length).replace(/^[\s:]+/, "");
      }
    }
    return "";
  };
  // o versículo central (tabela da parte 1 ou da ficha)
  let verso = "";
  for (const tr of nos.filter((n) => n.tagName === "TABLE").flatMap((t) => [...t.querySelectorAll("tr")])) {
    if (tr.children.length > 1 && /vers[íi]culo[- ]?(chave|central)/i.test(txt(tr.children[0]))) {
      verso = txt(tr.children[1]);
      break;
    }
  }
  // a frase-síntese (na mesma linha ou na citação logo abaixo)
  let frase = rot(/^frase-s[íi]ntese/i);
  if (!frase) frase = txt(depoisDe(nos, /^frase-s[íi]ntese/i, "BLOCKQUOTE"));
  frase = frase.replace(/^["“]|["”]$/g, "");
  const prop = rot(/^proposi[çc][ãa]o/i);
  const tituloEsb = rot(/^t[íi]tulo/i);
  // os pontos do esboço, cada um com uma linha de explicação
  type Ponto = { t: string; x: string };
  const explica = (n: Element, rotulo: string): string => {
    const resto = limpa(txt(n).slice(rotulo.length).replace(/^[\s:.\-–—]*(\([^)]*\))?[\s:.\-–—]*/, ""));
    if (resto.length > 25) return frases(resto, 170);
    const prox = n.nextElementSibling;
    if (prox && (prox.tagName === "UL" || prox.tagName === "OL") && prox.children[0]) return frases(limpa(txt(prox.children[0])), 170);
    if (prox?.tagName === "P" && !(prox.firstElementChild?.tagName === "STRONG" && /^([IVX]+|\d+)\.\s/.test(txt(prox.firstElementChild)))) return frases(limpa(txt(prox)), 170);
    return "";
  };
  const pontos: Ponto[] = nos
    .filter((n) => n.tagName === "P" && n.firstElementChild?.tagName === "STRONG" && /^[IVX]+\.\s/.test(txt(n.firstElementChild)))
    .map((n) => ({ t: limpa(txt(n.firstElementChild).replace(/^[IVX]+\.\s*/, "")), x: explica(n, txt(n.firstElementChild)) }))
    .slice(0, 5);
  if (pontos.length < 2) {
    // esboços numerados com algarismos ("**1. ...**" ou lista "1. **...**"), na seção que tem a proposição
    const temProp = (n: Element) => n.tagName === "P" && [...n.querySelectorAll("strong")].some((b) => /^proposi[çc][ãa]o/i.test(txt(b)));
    const sEsb = ps.find((p) => p.nos.some(temProp));
    if (sEsb) {
      const depois = sEsb.nos.slice(sEsb.nos.findIndex(temProp) + 1);
      const ps1 = depois.filter((n) => n.tagName === "P" && n.firstElementChild?.tagName === "STRONG" && /^\d+\.\s/.test(txt(n.firstElementChild)));
      const ol = depois.find((n) => n.tagName === "OL" && n.children[0]?.firstElementChild?.tagName === "STRONG");
      const achados: Ponto[] =
        ps1.length >= 2
          ? ps1.map((n) => ({ t: limpa(txt(n.firstElementChild).replace(/^\d+\.\s*/, "")), x: explica(n, txt(n.firstElementChild)) }))
          : ol
            ? [...ol.children].map((li) => {
                const b = li.querySelector("strong");
                return { t: limpa(txt(b)), x: frases(limpa(txt(li).slice(txt(b).length).replace(/^[\s:.\-–—]*(\([^)]*\))?[\s:.\-–—]*/, "")), 170) };
              })
            : [];
      pontos.push(...achados.slice(0, 5));
    }
  }
  if (!(frase || prop) || pontos.length < 2) return undefined;

  // Cristo neste texto
  const cristo = rot(/^da cruz para a vida/i) || rot(/^conclus[ãa]o e cruz/i);
  const cristoLista = depoisDe(nos, /^cristo no trecho/i, "UL");
  // a vida: até dois pontos de cada grupo de aplicações (pessoal, família, igreja)
  const sApl = secao(/aplica[çc]/i) ?? secao(/para a vida hoje/i);
  const grupos: Array<{ g: string; li: Element[] }> = [];
  if (sApl) {
    for (const n of sApl.nos) {
      const soNegrito = n.tagName === "P" && n.children.length === 1 && n.firstElementChild?.tagName === "STRONG" && txt(n) === txt(n.firstElementChild);
      if (soNegrito) grupos.push({ g: txt(n).replace(/[:.]$/, ""), li: [] });
      else if (n.tagName === "UL" || n.tagName === "OL") {
        if (!grupos.length) grupos.push({ g: "", li: [] });
        grupos[grupos.length - 1].li.push(...n.children);
      }
    }
  }
  const uteis = grupos.filter((g) => g.li.length && !/^pontes?\b/i.test(g.g)).slice(0, 3);
  const aplic = (li: Element) => {
    const b = li.firstElementChild?.tagName === "STRONG" && txt(li).startsWith(txt(li.firstElementChild)) ? txt(li.firstElementChild).replace(/[:.]$/, "") : "";
    const resto = limpa(txt(li).slice(b ? txt(li.firstElementChild).length : 0).replace(/^[\s:.\-–—]+/, "")).replace(/^[\s.;,]+$/, "");
    return b ? `<b>${e(limpa(b))}${resto ? ":" : ""}</b>${resto ? ` ${e(frases(resto, 150))}` : ""}` : e(frases(resto, 190));
  };
  // o passo da semana: a primeira aplicação pessoal
  const passoLi = uteis[0]?.li[0];
  // perguntas para refletir
  const sPerg = secao(/perguntas/i);
  const sGrande = secao(/grande pergunta/i);
  const perguntas = (sPerg ? itens(sPerg.nos).map((li) => limpa(txt(li))) : []).filter((q) => q.length > 10).slice(0, 4);
  if (!perguntas.length && sGrande) {
    const q = txt(sGrande.nos.find((n) => n.tagName === "P"));
    if (q) perguntas.push(limpa(q));
  }

  const R = "Mensagem Alvo";
  const sl: Slide[] = [];
  if (prop) {
    sl.push({
      titulo: "A verdade central",
      rotulo: `${R} · a mensagem`,
      corpo: `<p class="ap-sub">${e(tituloEsb ? frases(limpa(tituloEsb), 120) : "O que este texto quer dizer")}</p><p class="ap-grande ap-enorme">${e(frases(limpa(prop), 420))}</p>`,
      completo: "",
    });
  }
  sl.push({
    titulo: "O que o texto ensina",
    rotulo: `${R} · a mensagem`,
    corpo: `<ol class="ap-lista ap-alvo-pontos">${pontos.map((p) => `<li><span>${e(p.t)}</span>${p.x ? `<small>${e(p.x)}</small>` : ""}</li>`).join("")}</ol>`,
    completo: "",
  });
  if (cristo || cristoLista) {
    sl.push({
      titulo: "Cristo aqui",
      rotulo: `${R} · a mensagem`,
      corpo: cristo
        ? `<p class="ap-grande">${e(frases(limpa(cristo), 380))}</p>`
        : `<ul class="ap-lista">${[...cristoLista!.children].slice(0, 3).map((li) => `<li>${aplic(li)}</li>`).join("")}</ul>`,
      completo: "",
    });
  }
  if (uteis.length) {
    sl.push({
      titulo: "Para a vida",
      rotulo: `${R} · aplicação`,
      corpo: `<div class="ap-cols ap-cols-${Math.min(3, uteis.length)}">${uteis
        .map((g) => `<div>${g.g ? `<p class="ap-sub">${e(g.g)}</p>` : ""}<ul class="ap-lista">${g.li.slice(0, 2).map((li) => `<li>${aplic(li)}</li>`).join("")}</ul></div>`)
        .join("")}</div>`,
      completo: "",
    });
  }
  if (perguntas.length) {
    sl.push({
      titulo: "Para refletir",
      rotulo: `${R} · reflexão`,
      corpo: `<ol class="ap-lista ap-alvo-perg">${perguntas.map((q) => `<li>${e(frases(q, 220))}</li>`).join("")}</ol>`,
      completo: "",
    });
  }
  if (passoLi) {
    sl.push({
      titulo: "Leve para a semana",
      rotulo: `${R} · aplicação`,
      corpo: `<div class="ap-cols ap-passo"><div><p class="ap-sub">Um passo nesta semana</p><p class="ap-grande ap-enorme">${aplic(passoLi)}</p></div></div>`,
      completo: "",
    });
  }
  return { slides: sl, frase: frase || prop, verso };
}

/** O texto tem o que a Mensagem Alvo precisa (esboço com proposição ou frase-síntese e pontos)? */
export const temAlvo = (html: string) => !!montarAlvo(html);

export function mensagemAlvo(rotulo: string, titulo: string, html: string): void {
  const a = montarAlvo(html);
  if (a) abrir(rotulo, titulo, a.slides, a.verso, a.frase);
}

export function apresentar(rotulo: string, titulo: string, html: string): void {
  const ps = partes(html);
  // estudo de 13 partes: tem "Informações básicas" e "Exposição" (os capítulos de personagens, com 16 seções, vão pelo modo geral)
  const estudo = ps.filter((p) => p.num >= 1 && p.num <= 13).length >= 8 && ps.some((p) => p.num === 1 && /informa/i.test(p.titulo)) && ps.some((p) => p.num === 4 && /exposi/i.test(p.titulo));
  const slides = estudo ? aula(ps) : geral(ps, rotulo);
  const p1 = ps.find((p) => p.num === 1);
  const chave = p1
    ? [...(p1.nos.find((n) => n.tagName === "TABLE")?.querySelectorAll("tr") ?? [])].find((tr) => /versículo-chave/i.test(txt(tr.children[0])))
    : undefined;
  abrir(rotulo, titulo, slides, chave ? txt(chave.children[1]) : "");
}

/** A tela: abre os slides (aula completa ou Mensagem Alvo, quando vem a frase do alvo). */
function abrir(rotulo: string, titulo: string, slides: Slide[], chave: string, alvo?: string): void {
  fechar();
  const total = slides.length + 1;
  const durs = [16000, ...slides.map((s) => duracao(s.corpo))];
  const tempoTotal = () => durs.reduce((a, b) => a + b, 0);

  const ov = document.createElement("div") as HTMLElement & { _limpar?: () => void };
  ov.className = "ap";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", `${alvo ? "Mensagem Alvo" : "Apresentação"}: ${titulo}`);
  if (alvo) ov.classList.add("ap-modo-alvo");
  ov.innerHTML = `
    <div class="ap-brilho" aria-hidden="true"></div>
    <canvas class="ap-ceu" aria-hidden="true"></canvas>
    <div class="ap-grade" aria-hidden="true"></div>
    <header class="ap-hud">
      <div class="ap-marca"><span class="ap-mk" lang="he">ב</span><b>${alvo ? "Mensagem Alvo" : "Bemidbar"}</b></div>
      <div class="ap-missao">${e(rotulo)} · <em>${e(titulo)}</em></div>
      <div class="ap-sp"></div>
      <div class="ap-relogio" id="ap-relogio" data-estado="play" aria-hidden="true"><i></i><b id="ap-rel">0:00</b></div>
      <button type="button" class="ap-bt ap-fechar" data-ap="fechar" aria-label="Fechar apresentação">✕</button>
      <div class="ap-mprog" aria-hidden="true"><i id="ap-mprog"></i></div>
    </header>
    <main class="ap-palco" id="ap-palco"></main>
    <nav class="ap-nav" aria-label="Controles da apresentação">
      <div class="ap-ctl">
        <button type="button" class="ap-bt" data-ap="ant" aria-label="Slide anterior">◀</button>
        <button type="button" class="ap-bt ap-play" data-ap="play" aria-label="Pausar">❚❚</button>
        <button type="button" class="ap-bt" data-ap="prox" aria-label="Próximo slide">▶</button>
      </div>
      <div class="ap-trilha">
        <div class="ap-linha" aria-hidden="true"><i id="ap-feito"></i></div>
        <div class="ap-marcas" id="ap-marcas"></div>
        <div class="ap-onde" id="ap-onde" aria-live="polite"></div>
      </div>
      <div class="ap-extra">
        <button type="button" class="ap-bt ap-txt" data-ap="ritmo" title="Tempo de cada slide">⏱ <span id="ap-ritmo"></span></button>
        <button type="button" class="ap-bt ap-txt" data-ap="indice" aria-expanded="false">Slides</button>
        <button type="button" class="ap-bt ap-txt" data-ap="tela" aria-label="Tela cheia">⛶</button>
      </div>
    </nav>
    <div class="ap-indice" id="ap-indice" hidden></div>`;
  document.body.append(ov);
  document.body.classList.add("ap-aberta");
  aberto = ov;

  const $ = <T extends HTMLElement>(s: string) => ov.querySelector(s) as T;
  const palco = $<HTMLElement>("#ap-palco");
  const indice = $<HTMLElement>("#ap-indice");
  const btIndice = $<HTMLButtonElement>('[data-ap="indice"]');
  const btPlay = $<HTMLButtonElement>('[data-ap="play"]');
  const relogio = $<HTMLElement>("#ap-relogio");
  const rel = $<HTMLElement>("#ap-rel");
  const mprog = $<HTMLElement>("#ap-mprog");
  const feito = $<HTMLElement>("#ap-feito");
  const onde = $<HTMLElement>("#ap-onde");
  const marcas = $<HTMLElement>("#ap-marcas");
  const brilho = $<HTMLElement>(".ap-brilho");
  const estrelas = ceu($<HTMLCanvasElement>(".ap-ceu"));
  let i = 0;
  let tocando = !reduz();
  let decorrido = 0;
  let atual: HTMLElement | null = null;

  const titulos = ["Capa", ...slides.map((s) => s.titulo)];
  marcas.innerHTML = titulos
    .map((t, k) => `<button type="button" class="ap-mk-pt" data-n="${k}" aria-label="${k + 1}. ${e(t)}" title="${k + 1}. ${e(t)}"></button>`)
    .join("");
  indice.innerHTML = titulos.map((t, k) => `<button type="button" data-n="${k}"><b>${String(k + 1).padStart(2, "0")}</b> ${e(t)}</button>`).join("");

  const capa = () => {
    const min = Math.max(1, Math.round(tempoTotal() / 60000));
    if (alvo)
      return `<div class="ap-capa ap-capa-alvo">
      <section class="ap-card ap-heroi">
        <span class="ap-olho"><i></i>🎯 Mensagem Alvo · ${e(rotulo)}</span>
        <h1>${e(titulo)}</h1>
        <p class="ap-chave ap-chave-alvo">${e(frases(alvo, 300))}</p>
      </section>
      <div class="ap-kpis">
        <div class="ap-card ap-kpi"><span class="ap-lbl">Direto ao ponto</span><b>${total}<em>slides</em></b><small>mensagem, aplicação e reflexão</small></div>
        <div class="ap-card ap-kpi"><span class="ap-lbl">Tempo</span><b>~${min}<em>min</em></b><small>ritmo ${RITMOS[ritmo].nome}</small></div>
        ${chave ? `<div class="ap-card ap-kpi ap-como"><span class="ap-lbl">O texto</span><p>${e(corta(chave, 240))}</p></div>` : ""}
      </div>
    </div>`;
    return `<div class="ap-capa">
      <section class="ap-card ap-heroi">
        <span class="ap-olho"><i></i>${e(rotulo)}</span>
        <h1>${e(titulo)}</h1>
        ${chave ? `<p class="ap-chave">${e(corta(chave, 220))}</p>` : ""}
      </section>
      <div class="ap-kpis">
        <div class="ap-card ap-kpi"><span class="ap-lbl">Slides</span><b>${total}</b><small>do texto à cruz</small></div>
        <div class="ap-card ap-kpi"><span class="ap-lbl">Tempo da aula</span><b>~${min}<em>min</em></b><small>ritmo ${RITMOS[ritmo].nome}</small></div>
        <div class="ap-card ap-kpi ap-como"><span class="ap-lbl">Como usar</span><p><b>Espaço</b> pausa ou continua · <b>← →</b> trocam de slide · toque num ponto com <b>＋</b> para abrir a explicação · <b>Esc</b> fecha</p></div>
      </div>
    </div>`;
  };
  const slideHtml = (n: number) => {
    if (n === 0) return capa();
    const s = slides[n - 1];
    return `<header class="ap-cab">
        <span class="ap-olho"><i></i>${e(s.rotulo)}</span>
        <h2>${e(s.titulo)}</h2>
        <span class="ap-num" aria-hidden="true">${String(n + 1).padStart(2, "0")}</span>
      </header>
      <div class="ap-corpo">${s.corpo}</div>
      ${alvo ? "" : `<div class="ap-pe"><button type="button" class="ap-mais" data-ap="completo">📖 Ver a parte completa</button></div>`}
      <div class="ap-completo prose" hidden>${s.completo}</div>`;
  };

  /** Cada coluna do slide vira um card de vidro; a primeira coluna da exposição (o texto bíblico) é o card vermelho. */
  const vestir = (el: HTMLElement) => {
    const corpo = el.querySelector(".ap-corpo") as HTMLElement | null;
    if (!corpo) return;
    const grade = corpo.querySelector(":scope > .ap-cols, :scope > .ap-duplo");
    if (grade) [...grade.children].forEach((c) => c.classList.add("ap-card"));
    else corpo.innerHTML = `<div class="ap-card">${corpo.innerHTML}</div>`;
  };

  /** Diminui a letra do slide até o conteúdo caber (no celular diminui pouco: o slide rola). */
  const ajustar = () => {
    const corpo = atual?.querySelector(".ap-corpo") as HTMLElement | null;
    if (!corpo) return;
    const min = window.innerWidth < 700 ? 0.86 : 0.56;
    let escala = 1;
    corpo.style.setProperty("--ap-escala", "1");
    while (corpo.scrollHeight > corpo.clientHeight + 1 && escala > min) {
      escala -= 0.03;
      corpo.style.setProperty("--ap-escala", String(escala));
    }
  };

  /** A entrada: cabeçalho, cards e pontos aparecem em sequência. */
  const entrar = (el: HTMLElement) => {
    if (reduz()) return;
    const an = (x: Element, k: number, base: number, passo: number, kf?: Keyframe[]) =>
      (x as HTMLElement).animate(kf ?? [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 650, easing: EOUT, delay: base + Math.min(k, 14) * passo, fill: "backwards" });
    el.querySelectorAll(".ap-cab > *, .ap-heroi > *").forEach((x, k) => an(x, k, 120, 90, [{ opacity: 0, transform: "translateX(-24px)" }, { opacity: 1, transform: "none" }]));
    el.querySelectorAll(".ap-card").forEach((x, k) => an(x, k, 260, 120, [{ opacity: 0, transform: "translateY(26px) scale(.98)" }, { opacity: 1, transform: "none" }]));
    el.querySelectorAll(".ap-lista > li, .ap-esboco > li, .ap-dl > dt, .ap-tab tr, .ap-cit, .ap-card > p").forEach((x, k) => an(x, k, 520, 110));
  };

  /** As trocas de slide variam: deslizar, aproximar, cortina vermelha, círculo. */
  const trocar = (sai: HTMLElement | null, entra: HTMLElement, d: number, n: number) => {
    if (!sai || reduz()) {
      sai?.remove();
      return;
    }
    const fim = () => sai.remove();
    const tipo = n % 4;
    if (tipo === 0) {
      sai.animate([{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: `translateX(${-70 * d}px)`, filter: "blur(6px)" }], { duration: 420, easing: EIN, fill: "forwards" }).finished.then(fim, fim);
      entra.animate([{ opacity: 0, transform: `translateX(${90 * d}px)` }, { opacity: 1, transform: "none" }], { duration: 700, delay: 160, easing: EOUT, fill: "backwards" });
    } else if (tipo === 1) {
      sai.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.05)" }], { duration: 380, easing: EIN, fill: "forwards" }).finished.then(fim, fim);
      entra.animate([{ opacity: 0, transform: "scale(.93)" }, { opacity: 1, transform: "none" }], { duration: 760, delay: 140, easing: EOUT, fill: "backwards" });
    } else if (tipo === 2) {
      const c = document.createElement("div");
      c.className = "ap-cortina";
      palco.append(c);
      c.animate([{ transform: `translateX(${d > 0 ? "-100%" : "100%"})` }, { transform: "translateX(0)" }, { transform: `translateX(${d > 0 ? "100%" : "-100%"})` }], { duration: 900, easing: "cubic-bezier(.65,0,.35,1)" }).finished.then(() => c.remove(), () => c.remove());
      sai.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 250, fill: "forwards" }).finished.then(fim, fim);
      entra.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 430, fill: "backwards" });
    } else {
      sai.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "forwards" }).finished.then(fim, fim);
      entra.animate([{ clipPath: "circle(0% at 50% 45%)" }, { clipPath: "circle(150% at 50% 45%)" }], { duration: 900, easing: "cubic-bezier(.65,0,.35,1)", fill: "backwards" });
    }
  };

  const atualizarRelogio = () => {
    const dur = durs[i];
    const frac = Math.min(1, decorrido / dur);
    mprog.style.transform = `scaleX(${frac})`;
    feito.style.width = `${total > 1 ? ((i + (tocando ? frac : 0)) / (total - 1)) * 100 : 100}%`;
    const ultimo = i === total - 1;
    relogio.dataset.estado = !tocando ? (ultimo && decorrido >= dur ? "fim" : "pausa") : "play";
    rel.textContent = relogio.dataset.estado === "fim" ? "FIM" : relogio.dataset.estado === "pausa" ? `❚❚ ${mmss(dur - decorrido)}` : mmss(dur - decorrido);
  };

  const definirPlay = (p: boolean) => {
    tocando = p;
    btPlay.textContent = p ? "❚❚" : "▶";
    btPlay.setAttribute("aria-label", p ? "Pausar" : "Continuar");
    ov.classList.toggle("ap-pausado", !p);
    atualizarRelogio();
  };

  const mostrar = (n: number) => {
    n = Math.max(0, Math.min(total - 1, n));
    const d = n >= i ? 1 : -1;
    const primeira = !atual;
    const mudou = n !== i || primeira;
    i = n;
    decorrido = 0;
    palco.querySelectorAll(".ap-slide.saindo").forEach((x) => x.remove());
    const el = document.createElement("div");
    el.className = `ap-slide${n === 0 ? " ap-eh-capa" : ""}`;
    el.innerHTML = slideHtml(n);
    vestir(el);
    const velho = atual;
    if (velho) velho.classList.add("saindo");
    palco.append(el);
    atual = el;
    ajustar();
    if (mudou && !primeira) {
      trocar(velho, el, d, n);
      estrelas.warp(d);
    } else velho?.remove();
    entrar(el);
    const [bx, by] = BRILHO[n % BRILHO.length];
    brilho.style.transform = `translate(calc(${bx}vmax), calc(${by}vmax))`;
    marcas.querySelectorAll("button").forEach((b) => {
      const k = Number(b.dataset.n);
      b.classList.toggle("feito", k < i);
      b.classList.toggle("atual", k === i);
    });
    indice.querySelectorAll("button").forEach((b) => b.classList.toggle("atual", Number(b.dataset.n) === i));
    onde.innerHTML = `<b>${String(i + 1).padStart(2, "0")}</b><span>/ ${String(total).padStart(2, "0")}</span> ${e(titulos[i])}`;
    $<HTMLElement>("#ap-ritmo").textContent = RITMOS[ritmo].nome;
    atualizarRelogio();
  };

  // o relógio: conta o tempo do slide e passa sozinho para o próximo
  let ult = performance.now();
  const tique = window.setInterval(() => {
    const agora = performance.now();
    const dt = Math.min(1000, agora - ult);
    ult = agora;
    if (!tocando || lendo()) return atualizarRelogio();
    decorrido += dt;
    if (decorrido >= durs[i]) {
      if (i < total - 1) mostrar(i + 1);
      else {
        decorrido = durs[i];
        definirPlay(false);
      }
    } else atualizarRelogio();
  }, 200);

  const alternarIndice = (abrir = indice.hidden) => {
    indice.hidden = !abrir;
    btIndice.setAttribute("aria-expanded", String(abrir));
  };
  const lendo = () => !!atual?.querySelector(".ap-completo:not([hidden])");
  const alternarCompleto = (abrir?: boolean) => {
    const c = atual?.querySelector(".ap-completo") as HTMLElement | null;
    const b = atual?.querySelector(".ap-mais") as HTMLButtonElement | null;
    if (!c || !b || !atual) return;
    const ab = abrir ?? c.hidden;
    c.hidden = !ab;
    atual.classList.toggle("ap-lendo", ab);
    b.textContent = ab ? "✕ Voltar ao slide" : "📖 Ver a parte completa";
    if (ab) {
      c.scrollTop = 0;
      definirPlay(false);
    }
  };
  const alternarPonto = (li: HTMLElement) => {
    const ab = !li.classList.contains("aberto");
    li.classList.toggle("aberto", ab);
    li.setAttribute("aria-expanded", String(ab));
    if (ab) definirPlay(false);
  };
  const mudarRitmo = () => {
    ritmo = (ritmo + 1) % RITMOS.length;
    try {
      localStorage.setItem("bemidbar-ritmo", String(ritmo));
    } catch {
      /* sem armazenamento */
    }
    for (let k = 1; k < total; k++) durs[k] = duracao(slides[k - 1].corpo);
    $<HTMLElement>("#ap-ritmo").textContent = RITMOS[ritmo].nome;
    if (decorrido > durs[i]) decorrido = durs[i] - 3000;
    atualizarRelogio();
  };

  ov.addEventListener("click", (ev) => {
    const alvoEl = ev.target as HTMLElement;
    const ponto = alvoEl.closest(".ap-exp") as HTMLElement | null;
    if (ponto && !alvoEl.closest("a")) return alternarPonto(ponto);
    const alvo = alvoEl.closest("button") as HTMLButtonElement | null;
    if (!alvo) return;
    const acao = alvo.dataset.ap;
    if (acao === "ant") mostrar(i - 1);
    else if (acao === "prox") mostrar(i + 1);
    else if (acao === "play") {
      if (!tocando && i === total - 1 && decorrido >= durs[i]) mostrar(0);
      definirPlay(!tocando);
    } else if (acao === "fechar") fechar();
    else if (acao === "indice") alternarIndice();
    else if (acao === "ritmo") mudarRitmo();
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
    if (lendo() && k !== "Escape") return; // lendo a parte completa: as setas rolam o texto
    if (["ArrowRight", "PageDown", "Enter"].includes(k)) mostrar(i + 1);
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(k)) mostrar(i - 1);
    else if (k === " " || k === "k" || k === "K") btPlay.click();
    else if (k === "Home") mostrar(0);
    else if (k === "End") mostrar(total - 1);
    else if (k === "Escape") {
      if (lendo()) alternarCompleto(false);
      else if (!indice.hidden) alternarIndice(false);
      else if (!document.fullscreenElement) fechar();
      else return;
    } else if (k === "f" || k === "F") $<HTMLButtonElement>('[data-ap="tela"]').click();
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
    if (lendo()) return;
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
    clearInterval(tique);
    estrelas.parar();
    document.removeEventListener("keydown", teclas, true);
    window.removeEventListener("resize", redimensionar);
    window.removeEventListener("hashchange", aoMudarRota);
  };

  mostrar(0);
  definirPlay(tocando);
  void (document as Document & { fonts?: FontFaceSet }).fonts?.ready.then(() => aberto === ov && ajustar());
  btPlay.focus();
}

export function fechar(): void {
  if (!aberto) return;
  aberto._limpar?.();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  aberto.remove();
  aberto = null;
  document.body.classList.remove("ap-aberta");
}
