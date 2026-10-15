import { escapeHtml, fmt } from "./util.ts";

let tip: HTMLDivElement | null = null;

function tooltip(): HTMLDivElement {
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "tip";
    tip.setAttribute("role", "tooltip");
    tip.hidden = true;
    document.body.append(tip);
  }
  return tip;
}

export function mostrarTip(alvo: Element, html: string): void {
  const t = tooltip();
  t.innerHTML = html;
  t.hidden = false;
  const r = alvo.getBoundingClientRect();
  const w = t.offsetWidth, h = t.offsetHeight;
  let x = r.left + r.width / 2 - w / 2;
  x = Math.max(8, Math.min(x, window.innerWidth - w - 8));
  let y = r.top - h - 10;
  if (y < 8) y = r.bottom + 10;
  t.style.left = `${x}px`;
  t.style.top = `${y}px`;
}

export function esconderTip(): void {
  if (tip) tip.hidden = true;
}

function ligarTip(el: HTMLElement, html: string): void {
  el.addEventListener("mouseenter", () => mostrarTip(el, html));
  el.addEventListener("mouseleave", esconderTip);
  el.addEventListener("focus", () => mostrarTip(el, html));
  el.addEventListener("blur", esconderTip);
}

export interface Coluna {
  rotulo: string;
  valor: number;
  dica: string;
}

/** Colunas em degradê bordô; o maior valor fica em vermelho vivo com brilho. */
export function graficoColunas(el: HTMLElement, cols: Coluna[], unidade: string): void {
  const max = Math.max(1, ...cols.map((c) => c.valor));
  const melhor = cols.reduce((bi, c, i, a) => (c.valor > a[bi].valor ? i : bi), 0);
  const passo = Math.max(1, Math.ceil(cols.length / 8));
  const linhas = [max, Math.round(max / 2), 0];
  el.innerHTML = `
    <div class="cols">
      <div class="cols-eixo">${linhas.map((v) => `<span>${fmt(v)}</span>`).join("")}</div>
      <div class="cols-area">
        <div class="cols-grade">${linhas.map(() => "<i></i>").join("")}</div>
        <div class="cols-barras"></div>
      </div>
    </div>`;
  const area = el.querySelector(".cols-barras") as HTMLElement;
  cols.forEach((c, i) => {
    const alvo = document.createElement("div");
    alvo.className = "col" + (i === melhor && c.valor > 0 ? " melhor" : "");
    alvo.tabIndex = 0;
    alvo.setAttribute("aria-label", `${c.rotulo}: ${c.valor} ${unidade}`);
    const h = (c.valor / max) * 100;
    alvo.innerHTML =
      (i === melhor && c.valor > 0 ? `<b class="col-topo" style="bottom:calc(${h}% + 6px)">${fmt(c.valor)}</b>` : "") +
      `<span class="col-barra" style="height:${c.valor ? Math.max(h, 2) : 0}%"></span>` +
      `<em class="col-rot">${i % passo === 0 ? escapeHtml(c.rotulo) : ""}</em>`;
    ligarTip(alvo, c.dica);
    area.append(alvo);
  });
}

export interface Barra {
  rotulo: string;
  valor: number;
  dica?: string;
  acao?: () => void;
}

/** Barras horizontais arredondadas, com brilho. */
export function graficoBarras(el: HTMLElement, barras: Barra[], unidade: string): void {
  const max = Math.max(1, ...barras.map((b) => b.valor));
  el.innerHTML = "";
  el.classList.add("hbars");
  if (!barras.length) {
    el.innerHTML = `<p class="vazio">Nada para mostrar ainda.</p>`;
    return;
  }
  for (const b of barras) {
    const linha = document.createElement(b.acao ? "button" : "div");
    linha.className = "hbar";
    if (b.acao) {
      (linha as HTMLButtonElement).type = "button";
      linha.addEventListener("click", b.acao);
    } else linha.tabIndex = 0;
    linha.innerHTML = `
      <span class="hbar-rot">${escapeHtml(b.rotulo)}</span>
      <span class="hbar-trilho"><span class="hbar-fill" style="width:${Math.max((b.valor / max) * 100, 1.5)}%"></span></span>
      <span class="hbar-val">${fmt(b.valor)}</span>`;
    ligarTip(linha, b.dica ?? `<span class="tip-rot">${escapeHtml(b.rotulo)}</span><span class="tip-val">${fmt(b.valor)} ${unidade}</span>`);
    el.append(linha);
  }
}
