// Modo Púlpito: o sermão inteiro em letra grande, alto contraste, cronômetro e a tela sempre acesa.
import { type Sermao, referencia } from "./modelo.ts";
import { documento, type No } from "./documento.ts";
import { esc, $, IC } from "./util.ts";

const pref = {
  ler: () => { try { return JSON.parse(localStorage.getItem("devarim-pulpito") || "{}"); } catch { return {}; } },
  gravar: (v: object) => { try { localStorage.setItem("devarim-pulpito", JSON.stringify(v)); } catch { /* */ } },
};

const html = (n: No) => {
  switch (n.t) {
    case "titulo": return `<h1>${esc(n.texto)}</h1>`;
    case "meta": return `<p class="pp-meta">${esc(n.texto)}</p>`;
    case "h2": return `<h2>${esc(n.texto)}</h2>`;
    case "h3": return `<h3>${esc(n.texto)}</h3>`;
    case "rotulo": return `<h4>${esc(n.texto)}</h4>`;
    case "verso": return `<p class="pp-verso"><b>${n.v}</b> ${esc(n.texto)}</p>`;
    case "li": return `<p class="pp-li"><b>${n.n}.</b> ${esc(n.texto)}</p>`;
    default: return `<p>${esc(n.texto)}</p>`;
  }
};

let tick = 0;
export function vPulpito(app: HTMLElement, s: Sermao) {
  const p = { tam: 28, tema: "escuro", meta: 40, anot: false, ...pref.ler() };
  let inicio = 0, acumulado = 0, rodando = false;
  let trava: { release: () => void } | null = null;
  const desenhar = () => {
    app.innerHTML = `<div class="pp pp-${p.tema}" style="--pp-tam:${p.tam}px">
      <header class="pp-hud">
        <a class="pp-bt" href="#s-${s.id}" aria-label="Voltar ao editor">${IC.voltar}<span>Editor</span></a>
        <span class="pp-ref">${esc(referencia(s))}</span>
        <span class="sp"></span>
        <span class="pp-relogio" id="pp-rel" aria-live="off">00:00</span>
        <button class="pp-bt" id="pp-play" aria-label="Iniciar o cronômetro">Iniciar</button>
        <button class="pp-bt" id="pp-zerar" aria-label="Zerar o cronômetro">Zerar</button>
        <label class="pp-meta-min"><span>Meta</span><input id="pp-metaval" type="number" min="5" max="120" value="${p.meta}" aria-label="Meta em minutos"><span>min</span></label>
        <button class="pp-bt" id="pp-menos" aria-label="Diminuir a letra">A−</button>
        <button class="pp-bt" id="pp-mais" aria-label="Aumentar a letra">A+</button>
        <button class="pp-bt" id="pp-tema">${p.tema === "escuro" ? "Claro" : "Escuro"}</button>
        <button class="pp-bt" id="pp-anot" aria-pressed="${p.anot}">${p.anot ? "Sem anotações" : "Com anotações"}</button>
      </header>
      <article class="pp-texto" id="conteudo">${documento(s, { anotacoes: p.anot }).map(html).join("")}</article>
    </div>`;
    const rel = $("#pp-rel")!;
    const play = $<HTMLButtonElement>("#pp-play")!;
    const atual = () => acumulado + (rodando ? Date.now() - inicio : 0);
    const mostrar = () => {
      const seg = Math.floor(atual() / 1000);
      rel.textContent = `${String(Math.floor(seg / 60)).padStart(2, "0")}:${String(seg % 60).padStart(2, "0")}`;
      rel.dataset.estado = seg >= p.meta * 60 ? "passou" : seg >= p.meta * 60 - 300 ? "perto" : "";
    };
    clearInterval(tick);
    tick = window.setInterval(() => (document.body.contains(rel) ? mostrar() : clearInterval(tick)), 500);
    mostrar();
    play.textContent = rodando ? "Pausar" : acumulado ? "Continuar" : "Iniciar";
    play.onclick = async () => {
      if (rodando) { acumulado += Date.now() - inicio; rodando = false; trava?.release(); trava = null; }
      else {
        inicio = Date.now(); rodando = true;
        try { trava = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => void }> } }).wakeLock?.request("screen") ?? null; } catch { /* sem suporte */ }
      }
      play.textContent = rodando ? "Pausar" : "Continuar";
      mostrar();
    };
    $("#pp-zerar")!.onclick = () => { acumulado = 0; inicio = Date.now(); if (!rodando) play.textContent = "Iniciar"; mostrar(); };
    $<HTMLInputElement>("#pp-metaval")!.onchange = (e) => { p.meta = Math.max(5, Number((e.target as HTMLInputElement).value) || 40); pref.gravar(p); mostrar(); };
    const salvarERedesenhar = () => { pref.gravar(p); const y = scrollY / Math.max(1, document.body.scrollHeight); desenhar(); scrollTo(0, y * document.body.scrollHeight); };
    $("#pp-menos")!.onclick = () => { p.tam = Math.max(18, p.tam - 2); salvarERedesenhar(); };
    $("#pp-mais")!.onclick = () => { p.tam = Math.min(48, p.tam + 2); salvarERedesenhar(); };
    $("#pp-tema")!.onclick = () => { p.tema = p.tema === "escuro" ? "claro" : "escuro"; salvarERedesenhar(); };
    $("#pp-anot")!.onclick = () => { p.anot = !p.anot; salvarERedesenhar(); };
  };
  desenhar();
  scrollTo(0, 0);
}
