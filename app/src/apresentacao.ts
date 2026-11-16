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

/** A ideia principal de um item: o trecho em negrito do começo (e, se ele for curto, um pedaço do resto). */
function lead(el: Element, n = 150): string {
  const forte = el.firstElementChild?.tagName === "STRONG" && txt(el).startsWith(txt(el.firstElementChild)) ? el.firstElementChild : null;
  const todo = txt(el);
  if (!forte) return corta(todo, n);
  const t = txt(forte).replace(/[:.]$/, "");
  const resto = todo.slice(txt(forte).length).replace(/^[\s:.\-–—]+/, "");
  if (t.length >= 45 || !resto) return corta(t, n);
  const lim = Math.max(40, n - t.length);
  const frase = resto.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ"“(])/)[0];
  return `<b>${e(t)}</b>: ${e(frase.length <= lim ? frase : corta(resto, lim))}`;
}
const leadHtml = (el: Element, n?: number) => {
  const l = lead(el, n);
  return l.startsWith("<b>") ? l : e(l);
};

/** Itens de primeiro nível das listas de um conjunto de nós. */
function itens(nos: Element[]): Element[] {
  return nos.flatMap((n) => (n.tagName === "UL" || n.tagName === "OL" ? [...n.children] : []));
}
const lista = (els: Element[], max: number, n = 150, ordenada = false) =>
  els.length
    ? `<${ordenada ? "ol" : "ul"} class="ap-lista">${els
        .slice(0, max)
        .map((li) => `<li>${leadHtml(li, n)}</li>`)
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
  const add = (p: Parte | undefined, titulo: string, corpo: string, completo?: string) => {
    if (p && corpo.trim()) s.push({ titulo, rotulo: `Parte ${p.num} · ${p.titulo}`, corpo, completo: completo ?? p.html });
  };

  // 1. Informações básicas: o texto, o tema e o versículo-chave
  const p1 = por(1);
  if (p1) {
    const linhas = [...(p1.nos.find((n) => n.tagName === "TABLE")?.querySelectorAll("tr") ?? [])]
      .map((tr) => [txt(tr.children[0]), txt(tr.children[1])])
      .filter(([k, v]) => v && /^(livro|texto|tema|versículo-chave|autor|gênero|ocasião)/i.test(k));
    add(p1, "O texto e o tema", `<dl class="ap-dl">${linhas.map(([k, v]) => `<dt>${e(k)}</dt><dd>${e(corta(v, 190))}</dd>`).join("")}</dl>`);
  }
  // 2. Considerações iniciais: a abertura e as perguntas que guiam o estudo
  const p2 = por(2);
  if (p2) {
    const ps2 = paragrafos(p2.nos);
    const guia = p2.nos.filter((n) => n.tagName === "OL").pop();
    add(p2, "Para começar", `<p>${e(corta(txt(ps2[0]), 330))}</p>${guia ? `<p class="ap-sub">Perguntas que vamos responder</p>${lista([...guia.children], 4, 120, true)}` : ps2[1] ? `<p>${e(corta(txt(ps2[1]), 250))}</p>` : ""}`);
  }
  // 3. Panorama e contexto: os tópicos principais
  const p3 = por(3);
  if (p3) {
    const comNegrito = p3.nos.filter((n) => n.tagName === "P" && n.firstElementChild?.tagName === "STRONG" && txt(n).length > 60);
    const corpo = comNegrito.length >= 2
      ? `<ul class="ap-lista">${comNegrito.slice(0, 5).map((n) => `<li>${leadHtml(n, 170)}</li>`).join("")}</ul>`
      : paragrafos(p3.nos).slice(0, 2).map((n) => `<p>${e(corta(txt(n), 260))}</p>`).join("");
    add(p3, "O contexto", corpo);
  }
  // 4. Exposição: um slide por trecho (texto bíblico + os pontos principais)
  const p4 = por(4);
  const exposicao: Slide[] = [];
  if (p4) {
    for (const sub of p4.subs) {
      const bq = sub.nos.find((n) => n.tagName === "BLOCKQUOTE");
      const pts = itens(sub.nos);
      exposicao.push({
        titulo: sub.titulo,
        rotulo: `Parte 4 · ${p4.titulo}`,
        corpo: `${citacao(bq, 330)}${lista(pts, 5, 110)}`,
        completo: `<h3>${e(sub.titulo)}</h3>${sub.html}`,
      });
    }
  }
  // 5. Exegese: as palavras-chave do original
  const p5 = por(5);
  let slExegese: Slide | undefined;
  if (p5) {
    const tab = p5.nos.find((n) => n.tagName === "TABLE");
    if (tab) {
      const cab = [...tab.querySelectorAll("thead th")].map((th) => txt(th).toLowerCase());
      const col = (re: RegExp) => cab.findIndex((c) => re.test(c));
      const [cp, ct, cs] = [col(/palavra/), col(/translit/), col(/sentido/)];
      const linhas = [...tab.querySelectorAll("tbody tr")].slice(0, 7).map((tr) => {
        const c = (i: number) => (i >= 0 ? txt(tr.children[i]) : "");
        return `<tr><td class="ap-orig">${e(c(cp))}</td><td><i>${e(c(ct))}</i></td><td>${e(corta(c(cs), 60))}</td></tr>`;
      });
      slExegese = { titulo: "Palavras-chave no original", rotulo: `Parte 5 · ${p5.titulo}`, corpo: `<table class="ap-tab"><tbody>${linhas.join("")}</tbody></table>`, completo: p5.html };
    }
  }
  // 6. Hermenêutica: a leitura cristocêntrica
  const p6 = por(6);
  let slCristo: Slide | undefined;
  if (p6) {
    const ul = depoisDe(p6.nos, /cristoc[êe]ntrica/i, "UL");
    if (ul) slCristo = { titulo: "Cristo neste texto", rotulo: `Parte 6 · ${p6.titulo}`, corpo: lista([...ul.children], 5, 130), completo: p6.html };
  }
  // 7. Divisão homilética: o esboço da aula
  const p7 = por(7);
  const slEsboco: Slide[] = [];
  if (p7) {
    const tit = rotulado(p7.nos, /^título/i)?.resto ?? "";
    const prop = rotulado(p7.nos, /^proposição/i)?.resto ?? "";
    const pontos = p7.nos.filter((n) => n.tagName === "P" && /^[IVX]+\.\s/.test(txt(n.firstElementChild)));
    const bloco = (n: Element) => {
      const prox = n.nextElementSibling;
      const subs = prox && (prox.tagName === "OL" || prox.tagName === "UL") ? [...prox.children].slice(0, 4) : [];
      return `<li><b>${e(txt(n))}</b>${subs.length ? `<ul>${subs.map((x) => `<li>${e(corta(txt(x), 80))}</li>`).join("")}</ul>` : ""}</li>`;
    };
    const cab = `${tit ? `<p class="ap-sub">${e(corta(tit, 120))}</p>` : ""}${prop ? `<p class="ap-prop">${e(corta(prop, 230))}</p>` : ""}`;
    if (pontos.length <= 3) {
      slEsboco.push({ titulo: "O esboço", rotulo: `Parte 7 · ${p7.titulo}`, corpo: `${cab}<ol class="ap-esboco">${pontos.map(bloco).join("")}</ol>`, completo: p7.html });
    } else {
      const meio = Math.ceil(pontos.length / 2);
      slEsboco.push({ titulo: "O esboço", rotulo: `Parte 7 · ${p7.titulo}`, corpo: `${cab}<ol class="ap-esboco">${pontos.slice(0, meio).map(bloco).join("")}</ol>`, completo: p7.html });
      slEsboco.push({ titulo: "O esboço (continuação)", rotulo: `Parte 7 · ${p7.titulo}`, corpo: `<ol class="ap-esboco" start="${meio + 1}">${pontos.slice(meio).map(bloco).join("")}</ol>`, completo: p7.html });
    }
  }
  // 8. Perguntas
  const p8 = por(8);
  const slPerg = p8 ? { titulo: "Para conversar", rotulo: `Parte 8 · ${p8.titulo}`, corpo: lista(itens(p8.nos), 5, 150, true), completo: p8.html } : undefined;
  // 9. Ilustrações
  const p9 = por(9);
  const slIlus = p9 ? { titulo: "Ilustrações", rotulo: `Parte 9 · ${p9.titulo}`, corpo: lista(itens(p9.nos), 4, 120), completo: p9.html } : undefined;
  // 11. Aplicações
  const p11 = por(11);
  const slApl = p11 ? { titulo: "Para a vida", rotulo: `Parte 11 · ${p11.titulo}`, corpo: lista(itens(p11.nos).filter((li) => !/^pontes?\b/i.test(txt(li))), 6, 120), completo: p11.html } : undefined;
  // 12. O caminho para a cruz
  const p12 = por(12);
  let slCruz: Slide | undefined;
  if (p12) {
    const partida = rotulado(p12.nos, /^de onde partimos/i)?.resto ?? "";
    const passos = depoisDe(p12.nos, /^o caminho at[ée] a cruz/i, "OL");
    const pulpito = depoisDe(p12.nos, /^para o p[úu]lpito/i, "BLOCKQUOTE");
    slCruz = {
      titulo: "O caminho para a cruz",
      rotulo: `Parte 12 · ${p12.titulo}`,
      corpo: `${partida ? `<p>${e(corta(partida, 200))}</p>` : ""}${passos ? lista([...passos.children], 7, 90, true) : ""}${citacao(pulpito, 220)}`,
      completo: p12.html,
    };
  }
  // 13. Considerações finais: a frase-síntese e a oração
  const p13 = por(13);
  let slFim: Slide | undefined;
  if (p13) {
    const sintese = depoisDe(p13.nos, /^frase-s[íi]ntese/i, "BLOCKQUOTE");
    const oracao = rotulado(p13.nos, /^ora[çc][ãa]o/i)?.resto ?? "";
    slFim = { titulo: "Para guardar", rotulo: `Parte 13 · ${p13.titulo}`, corpo: `${citacao(sintese, 300)}${oracao ? `<p class="ap-sub">Oração</p><p class="ap-oracao">${e(corta(oracao, 420))}</p>` : ""}`, completo: p13.html };
  }

  // monta na ordem da aula e respeita o máximo de slides (a capa conta como 1)
  const opcionais = [slIlus, slExegese].filter(Boolean) as Slide[];
  let expo = exposicao;
  const fixos = () => s.length + slEsboco.length + [slCristo, slPerg, slApl, slCruz, slFim].filter(Boolean).length + opcionais.length;
  // junta os trechos da exposição dois a dois enquanto passar do limite
  while (1 + fixos() + expo.length > MAX && expo.length > 3) {
    const juntos: Slide[] = [];
    for (let i = 0; i < expo.length; i += 2) {
      const [a, b] = [expo[i], expo[i + 1]];
      juntos.push(
        b
          ? { titulo: `${a.titulo} · ${b.titulo}`, rotulo: a.rotulo, corpo: `<div class="ap-duplo"><div>${a.corpo}</div><div>${b.corpo}</div></div>`, completo: a.completo + b.completo }
          : a,
      );
    }
    expo = juntos;
  }
  while (1 + fixos() + expo.length > MAX && opcionais.length) opcionais.pop();
  return [
    ...s,
    ...expo,
    ...(slExegese && opcionais.includes(slExegese) ? [slExegese] : []),
    ...(slCristo ? [slCristo] : []),
    ...slEsboco,
    ...(slPerg ? [slPerg] : []),
    ...(slIlus && opcionais.includes(slIlus) ? [slIlus] : []),
    ...(slApl ? [slApl] : []),
    ...(slCruz ? [slCruz] : []),
    ...(slFim ? [slFim] : []),
  ].slice(0, MAX - 1);
}

/* ---------- textos que não seguem as 13 partes (livros, pregadores, sermões) ---------- */

function geral(ps: Parte[], rotulo: string): Slide[] {
  let sl: Slide[] = ps.map((p) => {
    const par = paragrafos(p.nos)[0];
    const subs = p.subs.map((x) => x.titulo);
    return {
      titulo: p.titulo,
      rotulo,
      corpo: `${par ? `<p>${e(corta(txt(par), 280))}</p>` : ""}${subs.length ? `<ul class="ap-lista">${subs.slice(0, 6).map((t) => `<li>${e(t)}</li>`).join("")}</ul>` : lista(itens(p.nos), 5, 120)}`,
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
      <p class="ap-dica">${total} slides · use → e ←, a barra de espaço ou deslize o dedo · Esc fecha</p>
    </div>`;

  /** Diminui a letra do slide até o conteúdo caber na tela. */
  const ajustar = () => {
    const corpo = palco.querySelector(".ap-corpo") as HTMLElement | null;
    if (!corpo) return;
    let escala = 1;
    corpo.style.setProperty("--ap-escala", "1");
    while (corpo.scrollHeight > corpo.clientHeight + 1 && escala > 0.62) {
      escala -= 0.04;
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

  ov.addEventListener("click", (ev) => {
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
