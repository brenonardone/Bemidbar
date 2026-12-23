// Apresentação: transforma o estudo numa aula enxuta, um slide por seção (no design system:
// papel liso, um campo de acento por slide, sem fundo animado, trocas curtas).
const PULAR = /^(fontes|no material do pastor)$/i;
const MAX_ITENS = 5;

type Slide = { rotulo: string; titulo: string; itens: string[] };

const limpo = (t: string) => t.replace(/\s+/g, " ").trim();
function curto(t: string, max = 220): string {
  t = limpo(t);
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  const fim = Math.max(corte.lastIndexOf(". "), corte.lastIndexOf("; "));
  return (fim > max * 0.5 ? corte.slice(0, fim + 1) : corte.replace(/\s+\S*$/, "") + "…");
}

function montar(rotulo: string, titulo: string, html: string): Slide[] {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const raiz = doc.body.firstElementChild!;
  const slides: Slide[] = [{ rotulo, titulo, itens: [] }];
  let atual: Slide | null = null;
  for (const el of [...raiz.children]) {
    if (el.tagName === "H2") {
      const t = limpo(el.textContent ?? "").replace(/^\d+\.\s*/, "");
      atual = PULAR.test(t) ? null : { rotulo, titulo: t, itens: [] };
      if (atual) slides.push(atual);
      continue;
    }
    if (!atual || atual.itens.length >= MAX_ITENS) continue;
    if (el.tagName === "UL" || el.tagName === "OL") {
      for (const li of el.querySelectorAll(":scope > li")) {
        if (atual.itens.length >= MAX_ITENS) break;
        atual.itens.push(curto(li.textContent ?? ""));
      }
    } else if (el.tagName === "P" || el.tagName === "BLOCKQUOTE") {
      const t = limpo(el.textContent ?? "");
      if (t) atual.itens.push(curto(t));
    } else if (el.tagName === "H3") {
      atual.itens.push(curto(el.textContent ?? "", 120));
    }
  }
  return slides.filter((s, i) => i === 0 || s.itens.length);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function apresentar(rotulo: string, titulo: string, html: string): void {
  const slides = montar(rotulo, titulo, html);
  let i = 0;
  const voltarFoco = document.activeElement as HTMLElement | null;
  const ov = document.createElement("div");
  ov.className = "apres";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", `Apresentação: ${rotulo}`);
  document.body.appendChild(ov);
  document.body.style.overflow = "hidden";

  const desenhar = () => {
    const s = slides[i];
    const capa = i === 0;
    ov.innerHTML = `
      <div class="apres-slide${capa ? " capa" : ""}" aria-live="polite">
        <p class="apres-rot">${esc(capa ? s.rotulo : `${s.rotulo} · ${slides[0].titulo}`)}</p>
        <h2>${esc(s.titulo)}</h2>
        ${s.itens.length ? `<ul>${s.itens.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      </div>
      <div class="apres-barra">
        <button type="button" class="bt bt-2" data-a="fechar">Sair (Esc)</button>
        <span class="sp"></span>
        <span class="apres-cont">${i + 1} / ${slides.length}</span>
        <button type="button" class="bt bt-2" data-a="ant"${i === 0 ? " disabled" : ""} aria-label="Slide anterior">←</button>
        <button type="button" class="bt bt-1" data-a="prox"${i === slides.length - 1 ? " disabled" : ""} aria-label="Próximo slide">→</button>
      </div>`;
    (ov.querySelector('[data-a="prox"]:not([disabled])') as HTMLElement | null ?? ov.querySelector('[data-a="fechar"]') as HTMLElement).focus();
  };
  const fechar = () => {
    document.removeEventListener("keydown", tecla);
    ov.remove();
    document.body.style.overflow = "";
    voltarFoco?.focus();
  };
  const ir = (d: number) => { const n = Math.min(slides.length - 1, Math.max(0, i + d)); if (n !== i) { i = n; desenhar(); } };
  const tecla = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") fechar();
    else if (ev.key === "ArrowRight" || ev.key === "PageDown" || (ev.key === " " && !(ev.target as HTMLElement).closest("button"))) { ev.preventDefault(); ir(1); }
    else if (ev.key === "ArrowLeft" || ev.key === "PageUp") { ev.preventDefault(); ir(-1); }
  };
  ov.addEventListener("click", (ev) => {
    const a = (ev.target as HTMLElement).closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "fechar") fechar(); else if (a === "ant") ir(-1); else if (a === "prox") ir(1);
  });
  document.addEventListener("keydown", tecla);
  desenhar();
}
