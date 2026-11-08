// Modo Apresentação: mostra um estudo inteiro em slides do tamanho da tela.
// Cada parte (h2) e cada subparte (h3) começa um slide; o que não cabe continua no slide seguinte.
// A paginação é feita medindo o conteúdo de verdade, então se ajusta a qualquer tela.
import { escapeHtml } from "./util.ts";

type Atomo = {
  el: HTMLElement;
  /** Itens de lista e linhas de tabela: entram dentro de um "envoltório" (ul/ol/table) compartilhado. */
  grupo?: string;
  envoltorio?: () => HTMLElement;
};
type Bloco = { secao: string; sub: string; inicio: boolean; atomo: Atomo };
type Slide = { secao: string; sub: string; cont: boolean; corpo: HTMLElement; primeiro: number };

let aberto: HTMLElement | null = null;

/** Transforma o HTML do estudo em blocos: um por elemento (ou por item de lista/linha de tabela). */
function blocos(html: string): Bloco[] {
  const raiz = document.createElement("div");
  raiz.innerHTML = html;
  raiz.querySelector("h1")?.remove();
  const out: Bloco[] = [];
  let secao = "";
  let sub = "";
  let inicio = false;
  let g = 0;
  const empurrar = (atomo: Atomo) => {
    out.push({ secao, sub, inicio, atomo });
    inicio = false;
  };
  const atomizar = (el: HTMLElement) => {
    const tag = el.tagName;
    if (tag === "UL" || tag === "OL") {
      const id = `g${g++}`;
      let n = Number(el.getAttribute("start") || 1);
      for (const li of [...el.children] as HTMLElement[]) {
        const numero = n++;
        empurrar({
          el: li,
          grupo: id,
          envoltorio: () => {
            const w = document.createElement(tag.toLowerCase());
            if (tag === "OL") w.setAttribute("start", String(numero));
            return w;
          },
        });
      }
    } else if (tag === "TABLE") {
      const id = `g${g++}`;
      const thead = el.querySelector("thead");
      const linhas = [...el.querySelectorAll("tbody > tr, :scope > tr")] as HTMLElement[];
      for (const tr of linhas)
        empurrar({
          el: tr,
          grupo: id,
          envoltorio: () => {
            const t = document.createElement("table");
            if (thead) t.append(thead.cloneNode(true));
            t.append(document.createElement("tbody"));
            return t;
          },
        });
    } else if (tag === "DETAILS") {
      // na apresentação, os blocos recolhidos (inglês, hebraico e grego) aparecem abertos
      const sum = el.querySelector(":scope > summary");
      if (sum) {
        const p = document.createElement("p");
        p.className = "ap-sumario";
        p.textContent = sum.textContent ?? "";
        empurrar({ el: p });
        sum.remove();
      }
      for (const c of [...el.children] as HTMLElement[]) atomizar(c);
    } else if (tag === "HR") {
      // separadores não ocupam slide
    } else {
      empurrar({ el });
    }
  };
  for (const no of [...raiz.childNodes]) {
    if (no.nodeType === Node.TEXT_NODE) {
      if (no.textContent?.trim()) {
        const p = document.createElement("p");
        p.textContent = no.textContent;
        empurrar({ el: p });
      }
      continue;
    }
    if (!(no instanceof HTMLElement)) continue;
    if (no.tagName === "H2") {
      secao = no.textContent ?? "";
      sub = "";
      inicio = true;
    } else if (no.tagName === "H3") {
      sub = no.textContent ?? "";
      inicio = true;
    } else atomizar(no);
  }
  return out;
}

/** Monta o cabeçalho de um slide. */
function cabecalho(rotulo: string, secao: string, sub: string, cont: boolean): string {
  const titulo = sub || secao || rotulo;
  const sobre = sub ? secao : rotulo;
  return `<header class="ap-cab">
    <span class="ap-rotulo">${escapeHtml(sobre)}</span>
    <h2>${escapeHtml(titulo)}${cont ? ' <small>(continuação)</small>' : ""}</h2>
  </header>`;
}

/** Distribui os blocos em slides, medindo num slide invisível do mesmo tamanho dos reais. */
function paginar(lista: Bloco[], rotulo: string, medidor: HTMLElement): Slide[] {
  const slides: Slide[] = [];
  let atual: Slide | null = null;
  let corpo: HTMLElement | null = null;
  let qtd = 0; // blocos já colocados no slide atual
  const guardar = () => {
    if (atual && corpo) atual.corpo = corpo.cloneNode(true) as HTMLElement;
  };
  const abrir = (b: Bloco, i: number, cont: boolean) => {
    guardar();
    medidor.innerHTML = `${cabecalho(rotulo, b.secao, b.sub, cont)}<div class="ap-corpo prose"></div>`;
    corpo = medidor.querySelector(".ap-corpo") as HTMLElement;
    atual = { secao: b.secao, sub: b.sub, cont, corpo, primeiro: i };
    slides.push(atual);
    qtd = 0;
  };
  const transborda = () => corpo!.scrollHeight > corpo!.clientHeight + 1;
  /** Coloca o bloco no slide e devolve a função que o retira. */
  const colocar = (a: Atomo): (() => void) => {
    const el = a.el.cloneNode(true) as HTMLElement;
    if (!a.grupo) {
      corpo!.append(el);
      return () => el.remove();
    }
    let w = corpo!.lastElementChild as HTMLElement | null;
    const novoW = !w || w.dataset.grupo !== a.grupo;
    if (novoW) {
      w = a.envoltorio!();
      w.dataset.grupo = a.grupo;
      corpo!.append(w);
    }
    (w!.tagName === "TABLE" ? w!.querySelector("tbody")! : w!).append(el);
    const ww = w!;
    return () => (novoW ? ww.remove() : el.remove());
  };
  lista.forEach((b, i) => {
    if (!atual || b.inicio) abrir(b, i, false);
    const desfazer = colocar(b.atomo);
    if (qtd > 0 && transborda()) {
      desfazer();
      abrir(b, i, true);
      colocar(b.atomo);
    }
    // um bloco sozinho maior que o slide: letra um pouco menor (se ainda assim não couber, o slide rola)
    if (transborda()) corpo!.classList.add("ap-denso");
    qtd++;
  });
  guardar();
  return slides;
}

/** Abre a apresentação de um estudo. */
export function apresentar(rotulo: string, titulo: string, html: string): void {
  fechar();
  const lista = blocos(html);
  const ov = document.createElement("div");
  ov.className = "ap";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", `Apresentação: ${titulo}`);
  ov.innerHTML = `
    <div class="ap-palco"><div class="ap-slide" id="ap-slide" aria-live="polite"></div><div class="ap-slide ap-medidor" aria-hidden="true"></div></div>
    <nav class="ap-barra" aria-label="Controles da apresentação">
      <button type="button" class="ap-bt" data-ap="ant" aria-label="Slide anterior">←</button>
      <span class="ap-conta" id="ap-conta"></span>
      <button type="button" class="ap-bt" data-ap="prox" aria-label="Próximo slide">→</button>
      <div class="ap-progresso"><i id="ap-prog"></i></div>
      <button type="button" class="ap-bt ap-txt" data-ap="indice" aria-expanded="false">Partes</button>
      <button type="button" class="ap-bt ap-txt" data-ap="tela" aria-label="Tela cheia">⛶</button>
      <button type="button" class="ap-bt ap-txt" data-ap="fechar" aria-label="Fechar apresentação">✕</button>
    </nav>
    <div class="ap-indice" id="ap-indice" hidden></div>`;
  document.body.append(ov);
  document.body.classList.add("ap-aberta");
  aberto = ov;

  const palcoSlide = ov.querySelector("#ap-slide") as HTMLElement;
  const medidor = ov.querySelector(".ap-medidor") as HTMLElement;
  const conta = ov.querySelector("#ap-conta") as HTMLElement;
  const prog = ov.querySelector("#ap-prog") as HTMLElement;
  const indice = ov.querySelector("#ap-indice") as HTMLElement;
  const btIndice = ov.querySelector('[data-ap="indice"]') as HTMLButtonElement;

  let slides: Slide[] = [];
  let i = 0;

  const capa = (): string => `<div class="ap-capa">
      <span class="ap-rotulo">${escapeHtml(rotulo)}</span>
      <h1>${escapeHtml(titulo)}</h1>
      <p class="ap-dica">Use → e ←, a barra de espaço, ou deslize o dedo. Esc fecha.</p>
    </div>`;

  const mostrar = (n: number) => {
    i = Math.max(0, Math.min(slides.length, n)); // 0 = capa; 1..N = slides
    if (i === 0) palcoSlide.innerHTML = capa();
    else {
      const s = slides[i - 1];
      palcoSlide.innerHTML = cabecalho(rotulo, s.secao, s.sub, s.cont);
      palcoSlide.append(s.corpo.cloneNode(true));
    }
    palcoSlide.classList.toggle("ap-eh-capa", i === 0);
    palcoSlide.querySelector(".ap-corpo")?.scrollTo(0, 0);
    conta.textContent = `${i} / ${slides.length}`;
    prog.style.width = `${slides.length ? (i / slides.length) * 100 : 0}%`;
    indice.querySelectorAll("button").forEach((b) => b.classList.toggle("atual", Number(b.dataset.n) <= i && i < Number(b.dataset.fim)));
  };

  const montarIndice = () => {
    const secoes: { titulo: string; n: number }[] = [];
    slides.forEach((s, k) => {
      if (!s.cont && !s.sub && s.secao) secoes.push({ titulo: s.secao, n: k + 1 });
      else if (!s.cont && s.sub && !secoes.some((x) => x.titulo === s.secao)) secoes.push({ titulo: s.secao, n: k + 1 });
    });
    indice.innerHTML = `<button type="button" data-n="0" data-fim="1">Capa</button>${secoes
      .map((x, k) => `<button type="button" data-n="${x.n}" data-fim="${secoes[k + 1]?.n ?? slides.length + 1}">${escapeHtml(x.titulo)}</button>`)
      .join("")}`;
  };

  const repaginar = () => {
    const bloco = i > 0 ? slides[i - 1]?.primeiro ?? 0 : -1;
    slides = paginar(lista, rotulo, medidor);
    medidor.innerHTML = "";
    montarIndice();
    if (bloco < 0) mostrar(0);
    else {
      let k = slides.findIndex((s, j) => s.primeiro <= bloco && (slides[j + 1]?.primeiro ?? Infinity) > bloco);
      if (k < 0) k = 0;
      mostrar(k + 1);
    }
  };

  const alternarIndice = (abrir = indice.hidden) => {
    indice.hidden = !abrir;
    btIndice.setAttribute("aria-expanded", String(abrir));
  };

  ov.addEventListener("click", (ev) => {
    const alvo = (ev.target as HTMLElement).closest("button") as HTMLButtonElement | null;
    if (!alvo) return;
    const acao = alvo.dataset.ap;
    if (acao === "ant") mostrar(i - 1);
    else if (acao === "prox") mostrar(i + 1);
    else if (acao === "fechar") fechar();
    else if (acao === "indice") alternarIndice();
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
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(k)) mostrar(i + 1);
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(k)) mostrar(i - 1);
    else if (k === "Home") mostrar(0);
    else if (k === "End") mostrar(slides.length);
    else if (k === "Escape") {
      if (!indice.hidden) alternarIndice(false);
      else if (!document.fullscreenElement) fechar();
      else return;
    } else if (k === "f" || k === "F") (ov.querySelector('[data-ap="tela"]') as HTMLButtonElement).click();
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  };
  document.addEventListener("keydown", teclas, true);

  // deslizar o dedo para os lados troca de slide
  let x0 = 0;
  let y0 = 0;
  palcoSlide.addEventListener("touchstart", (ev) => {
    x0 = ev.touches[0].clientX;
    y0 = ev.touches[0].clientY;
  }, { passive: true });
  palcoSlide.addEventListener("touchend", (ev) => {
    const dx = ev.changedTouches[0].clientX - x0;
    const dy = ev.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mostrar(i + (dx < 0 ? 1 : -1));
  }, { passive: true });

  let espera = 0;
  const redimensionar = () => {
    clearTimeout(espera);
    espera = window.setTimeout(repaginar, 150);
  };
  window.addEventListener("resize", redimensionar);
  const aoMudarRota = () => fechar();
  window.addEventListener("hashchange", aoMudarRota);

  (ov as HTMLElement & { _limpar?: () => void })._limpar = () => {
    document.removeEventListener("keydown", teclas, true);
    window.removeEventListener("resize", redimensionar);
    window.removeEventListener("hashchange", aoMudarRota);
  };

  // espera as fontes para medir certo
  const pronto = (document as Document & { fonts?: FontFaceSet }).fonts?.ready ?? Promise.resolve();
  slides = [];
  mostrar(0);
  void pronto.then(() => {
    if (aberto === ov) repaginar();
  });
  (ov.querySelector('[data-ap="prox"]') as HTMLButtonElement).focus();
}

export function fechar(): void {
  if (!aberto) return;
  const ov = aberto as HTMLElement & { _limpar?: () => void };
  ov._limpar?.();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  ov.remove();
  aberto = null;
  document.body.classList.remove("ap-aberta");
}
