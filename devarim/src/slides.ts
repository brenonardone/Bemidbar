// Apresentação em slides, no mesmo visual da Apresentação do Bemidbar: papel liso, um campo vinho por slide.
import { type Sermao, referencia, separarVersos, vazio, DEF } from "./modelo.ts";
import { esc } from "./util.ts";

interface Slide { titulo: string; olho: string; html: string; campo?: boolean }

const primeiro = (t: string, n = 420) => {
  const p = (t || "").trim().split(/\n\s*\n/)[0] ?? "";
  return p.length > n ? p.slice(0, n).replace(/\s+\S*$/, "") + "…" : p;
};
const paras = (t: string, n = 700) => primeiro(t, n).split("\n").map((l) => esc(l)).join("<br>");

export function montarSlides(s: Sermao): Slide[] {
  const vs = separarVersos(s.textoBase, s.vIni, s.vFim);
  const ref = referencia(s);
  const out: Slide[] = [];
  const b = (t: string) => s.blocos.find((x) => x.tipo === t);
  out.push({ titulo: s.titulo || ref, olho: ref, campo: true, html: "" });
  // texto-base, em grupos de até 4 versículos
  const nums = [...vs.keys()];
  if (nums.length) {
    for (let i = 0; i < nums.length; i += 4) {
      const g = nums.slice(i, i + 4);
      out.push({ titulo: "O texto", olho: `${s.livro} ${s.capitulo}:${g[0]}${g.length > 1 ? `-${g[g.length - 1]}` : ""}`, html: `<div class="sl-texto">${g.map((v) => `<p><b>${v}</b> ${esc(vs.get(v))}</p>`).join("")}</div>` });
    }
  } else if (!vazio(s.textoBase)) out.push({ titulo: "O texto", olho: ref, html: `<div class="sl-texto"><p>${paras(s.textoBase, 900)}</p></div>` });
  for (const bl of s.blocos) {
    if (bl.tipo === "ideia" && !vazio(bl.campos.texto)) out.push({ titulo: "Ideia central", olho: ref, campo: true, html: `<p class="sl-grande">${esc(bl.campos.texto.trim())}</p>` });
    else if (bl.tipo === "introducao" && !vazio(bl.campos.texto)) out.push({ titulo: "Introdução", olho: ref, html: `<p class="sl-leitura">${paras(bl.campos.texto)}</p>` });
    else if (bl.tipo === "exposicao") {
      for (const v of bl.versos ?? []) {
        if (vazio(v.ponto) && vazio(v.observacao)) continue;
        out.push({
          titulo: v.ponto.trim() || `Versículo ${v.v}`,
          olho: `${s.livro} ${s.capitulo}:${v.v}`,
          html: `${vs.has(v.v) ? `<blockquote class="sl-verso"><b>${v.v}</b> ${esc(vs.get(v.v))}</blockquote>` : ""}
            ${vazio(v.observacao) ? "" : `<p class="sl-leitura">${paras(v.observacao, 380)}</p>`}
            ${vazio(v.aplicacao) ? "" : `<p class="sl-aplic"><span>Para a vida</span>${paras(v.aplicacao, 260)}</p>`}`,
        });
      }
    } else if (bl.tipo === "cristo" && !vazio(bl.campos.texto)) out.push({ titulo: "Cristo no texto", olho: ref, html: `<p class="sl-leitura">${paras(bl.campos.texto)}</p>` });
    else if (bl.tipo === "aplicacoes") {
      const gs = DEF.aplicacoes.listas.map((l) => ({ l, it: (bl.listas[l.chave] ?? []).filter((p) => !vazio(p.texto)) })).filter((g) => g.it.length);
      if (gs.length) out.push({ titulo: "Aplicações", olho: ref, html: `<div class="sl-grupos">${gs.map((g) => `<div><h4>${esc(g.l.rotulo)}</h4><ul>${g.it.slice(0, 3).map((p) => `<li>${esc(primeiro(p.texto, 160))}</li>`).join("")}</ul></div>`).join("")}</div>` });
    } else if (bl.tipo === "conclusao" && (!vazio(bl.campos.conclusao) || !vazio(bl.campos.apelo))) {
      out.push({ titulo: "Conclusão", olho: ref, campo: !vazio(bl.campos.apelo), html: `${vazio(bl.campos.conclusao) ? "" : `<p class="sl-leitura">${paras(bl.campos.conclusao, 420)}</p>`}${vazio(bl.campos.apelo) ? "" : `<p class="sl-grande">${paras(bl.campos.apelo, 300)}</p>`}` });
    }
  }
  void b;
  return out;
}

export function abrirSlides(s: Sermao) {
  const sl = montarSlides(s);
  let i = 0;
  const ov = document.createElement("div");
  ov.className = "sl";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-label", "Apresentação do sermão");
  document.body.append(ov);
  document.body.classList.add("sl-aberta");
  const desenhar = () => {
    const x = sl[i];
    ov.innerHTML = `
      <header class="sl-hud"><span class="mk" lang="he">ד</span><b>${esc(referencia(s))}</b><span class="sp"></span><span class="sl-n">${i + 1} / ${sl.length}</span>
        <button class="sl-bt" data-sl="sair" aria-label="Fechar a apresentação">Fechar</button></header>
      <section class="sl-palco"><div class="sl-slide${x.campo ? " sl-campo" : ""}${i === 0 ? " sl-capa" : ""}">
        <span class="sl-olho">${esc(x.olho)}</span><h2>${esc(x.titulo)}</h2>${x.html}
      </div></section>
      <footer class="sl-nav">
        <button class="sl-bt" data-sl="ant" aria-label="Slide anterior"${i === 0 ? " disabled" : ""}>Anterior</button>
        <div class="sl-trilha">${sl.map((_, k) => `<button data-n="${k}" class="${k < i ? "feito" : k === i ? "atual" : ""}" aria-label="Slide ${k + 1}"></button>`).join("")}</div>
        <button class="sl-bt pri" data-sl="prox" aria-label="Próximo slide"${i === sl.length - 1 ? " disabled" : ""}>Próximo</button>
      </footer>`;
    const el = ov.querySelector<HTMLElement>(".sl-slide")!;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) el.animate([{ opacity: 0, transform: "translateX(10px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "ease-out" });
  };
  const ir = (n: number) => {
    i = Math.max(0, Math.min(sl.length - 1, n));
    desenhar();
  };
  const fechar = () => {
    removeEventListener("keydown", tecla);
    ov.remove();
    document.body.classList.remove("sl-aberta");
  };
  const tecla = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") (e.preventDefault(), ir(i + 1));
    else if (e.key === "ArrowLeft" || e.key === "PageUp") (e.preventDefault(), ir(i - 1));
    else if (e.key === "Escape") fechar();
  };
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const a = t.closest<HTMLElement>("[data-sl]")?.dataset.sl;
    if (a === "sair") fechar();
    else if (a === "ant") ir(i - 1);
    else if (a === "prox") ir(i + 1);
    const n = t.closest<HTMLElement>("[data-n]")?.dataset.n;
    if (n) ir(Number(n));
  });
  addEventListener("keydown", tecla);
  desenhar();
}
