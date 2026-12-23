// PDF do sermão com texto de verdade (jsPDF): letra serifada grande para o púlpito, numeração de páginas
// e títulos que nunca ficam sozinhos no pé da página (cada título leva junto as primeiras linhas do que vem depois).
import { jsPDF } from "jspdf";
import serif from "../fontes/FreeSerif.ttf";
import serifBold from "../fontes/FreeSerifBold.ttf";
import serifItalic from "../fontes/FreeSerifItalic.ttf";
import type { No } from "./documento.ts";

const PT = 0.3528; // mm por ponto
const A4 = { w: 210, h: 297 };
const M = { esq: 22, dir: 22, topo: 22, base: 24 };
const LARG = A4.w - M.esq - M.dir;
const VINHO: [number, number, number] = [138, 28, 44];
const TINTA: [number, number, number] = [29, 26, 23];
const CINZA: [number, number, number] = [95, 90, 84];

interface Estilo { tam: number; peso: "normal" | "bold" | "italic"; cor: [number, number, number]; antes: number; depois: number; recuo: number; alt: number }
const E: Record<No["t"], Estilo> = {
  titulo: { tam: 24, peso: "bold", cor: TINTA, antes: 0, depois: 2.5, recuo: 0, alt: 1.2 },
  meta: { tam: 11.5, peso: "italic", cor: CINZA, antes: 0, depois: 1.2, recuo: 0, alt: 1.35 },
  h2: { tam: 18, peso: "bold", cor: VINHO, antes: 8, depois: 2.5, recuo: 0, alt: 1.25 },
  h3: { tam: 15, peso: "bold", cor: TINTA, antes: 5, depois: 1.5, recuo: 0, alt: 1.25 },
  rotulo: { tam: 12, peso: "bold", cor: CINZA, antes: 3, depois: 1, recuo: 0, alt: 1.3 },
  p: { tam: 14, peso: "normal", cor: TINTA, antes: 0, depois: 3, recuo: 0, alt: 1.45 },
  verso: { tam: 14, peso: "italic", cor: TINTA, antes: 0, depois: 2.5, recuo: 6, alt: 1.45 },
  li: { tam: 14, peso: "normal", cor: TINTA, antes: 0, depois: 2, recuo: 7, alt: 1.45 },
};
const TITULOS = new Set<No["t"]>(["titulo", "h2", "h3", "rotulo"]);

export function gerarPdf(nos: No[], rodape: string): Blob {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.addFileToVFS("FreeSerif.ttf", serif);
  doc.addFileToVFS("FreeSerifBold.ttf", serifBold);
  doc.addFileToVFS("FreeSerifItalic.ttf", serifItalic);
  doc.addFont("FreeSerif.ttf", "Serif", "normal");
  doc.addFont("FreeSerifBold.ttf", "Serif", "bold");
  doc.addFont("FreeSerifItalic.ttf", "Serif", "italic");

  const usar = (e: Estilo) => {
    doc.setFont("Serif", e.peso);
    doc.setFontSize(e.tam);
    doc.setTextColor(...e.cor);
  };
  const linhaMm = (e: Estilo) => e.tam * PT * e.alt;
  const texto = (n: No) => (n.t === "verso" ? `${n.v}  ${n.texto}` : n.t === "li" ? n.texto : n.texto);
  const quebrar = (n: No): string[] => {
    const e = E[n.t];
    usar(e);
    return doc.splitTextToSize(texto(n), LARG - e.recuo) as string[];
  };
  const altura = (n: No, maxLinhas = Infinity) => {
    const e = E[n.t];
    const ls = quebrar(n);
    return e.antes + Math.min(ls.length, maxLinhas) * linhaMm(e) + (maxLinhas === Infinity ? e.depois : 0);
  };
  const limite = A4.h - M.base;
  let y = M.topo;

  nos.forEach((n, i) => {
    const e = E[n.t];
    // texto comum: só pula de página se nem duas linhas couberem (o resto continua na página seguinte)
    let precisa = TITULOS.has(n.t) ? altura(n) : altura(n, 2);
    if (TITULOS.has(n.t)) {
      // o título leva junto o próximo título (se houver) e as três primeiras linhas do texto
      let k = i + 1;
      while (k < nos.length && TITULOS.has(nos[k].t) && k - i < 3) precisa += altura(nos[k++]);
      if (k < nos.length) precisa += altura(nos[k], 3);
    }
    const noTopo = y <= M.topo + 0.1;
    if (!noTopo && y + Math.min(precisa, limite - M.topo) > limite) {
      doc.addPage();
      y = M.topo;
    }
    if (y > M.topo + 0.1) y += e.antes;
    const ls = quebrar(n);
    const lh = linhaMm(e);
    if (n.t === "li") {
      usar({ ...e, peso: "bold" });
      doc.text(`${n.n ?? "•"}.`, M.esq + 1, y + e.tam * PT);
      usar(e);
    }
    ls.forEach((l, k) => {
      if (y + lh > limite) {
        doc.addPage();
        y = M.topo;
        usar(e);
      }
      if (n.t === "verso") {
        doc.setDrawColor(...VINHO);
        doc.setLineWidth(0.5);
        doc.line(M.esq + 1.5, y + 0.8, M.esq + 1.5, y + lh);
        if (k === 0) {
          const num = `${n.v}`;
          usar({ ...e, peso: "bold", cor: VINHO });
          doc.text(num, M.esq + e.recuo, y + e.tam * PT);
          usar(e);
          doc.text(l.slice(num.length), M.esq + e.recuo + doc.getTextWidth(num), y + e.tam * PT);
        } else doc.text(l, M.esq + e.recuo, y + e.tam * PT);
      } else doc.text(l, M.esq + e.recuo, y + e.tam * PT);
      y += lh;
    });
    if (n.t === "h2") {
      doc.setDrawColor(220, 214, 205);
      doc.setLineWidth(0.3);
      doc.line(M.esq, y + 0.6, A4.w - M.dir, y + 0.6);
      y += 1.2;
    }
    y += e.depois;
  });

  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont("Serif", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...CINZA);
    doc.setDrawColor(220, 214, 205);
    doc.setLineWidth(0.3);
    doc.line(M.esq, A4.h - 15, A4.w - M.dir, A4.h - 15);
    const r = doc.splitTextToSize(rodape, LARG - 40)[0] as string;
    doc.text(r, M.esq, A4.h - 10);
    doc.text(`Página ${p} de ${total}`, A4.w - M.dir, A4.h - 10, { align: "right" });
  }
  return doc.output("blob");
}
