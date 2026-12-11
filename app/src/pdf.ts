// Exporta um estudo inteiro em PDF. O PDF é gerado no navegador (html2pdf: html2canvas + jsPDF),
// por isso o hebraico e o grego saem como aparecem na tela. Dentro do claude.ai o arquivo é
// entregue pela capacidade "downloads"; fora dele, por um link de download comum.
import html2pdf from "html2pdf.js";
import { escapeHtml } from "./util.ts";

type Downloads = { save(r: { filename: string; data: Blob }): Promise<unknown> };
type Claude = { use(nome: string): Promise<unknown> };

const ESTILO = `
  .pdf { box-sizing: border-box; width: 680px; padding: 0 4px; overflow-wrap: anywhere; color: #1d1a17; background: #fff; font: 13px/1.6 Georgia, "Times New Roman", serif; }
  .pdf .pdf-cab { border-bottom: 2px solid #6b1f2a; margin-bottom: 18px; padding-bottom: 10px; }
  .pdf .pdf-rotulo { font: 600 10px/1.3 ui-monospace, monospace; letter-spacing: .1em; text-transform: uppercase; color: #6b1f2a; }
  .pdf h1 { font-size: 24px; line-height: 1.25; margin: 6px 0 0; }
  .pdf h2 { font-size: 18px; color: #6b1f2a; margin: 22px 0 8px; }
  .pdf h3 { font-size: 15px; margin: 16px 0 6px; }
  .pdf p, .pdf ul, .pdf ol, .pdf blockquote, .pdf table { margin: 0 0 9px; }
  .pdf ul, .pdf ol { padding-left: 22px; }
  .pdf blockquote { border-left: 3px solid #c9a96e; padding: 2px 0 2px 12px; color: #3a332c; }
  .pdf table { border-collapse: collapse; width: 100%; font-size: 11.5px; }
  .pdf th, .pdf td { border: 1px solid #d8cfc2; padding: 4px 6px; text-align: left; vertical-align: top; }
  .pdf th { background: #f3ede4; }
  .pdf hr { border: 0; border-top: 1px solid #d8cfc2; margin: 14px 0; }
  .pdf a { color: inherit; text-decoration: none; }
  .pdf summary { font-weight: 600; list-style: none; margin-bottom: 4px; }
  .pdf .proxima { display: none; }
  .pdf mark { background: none; color: inherit; }
`;

function nomeArquivo(titulo: string): string {
  const base = titulo.split(":")[0].replace(/[\\/:*?"<>|]+/g, "").trim() || "Estudo";
  return `${base}.pdf`;
}

async function entregar(nome: string, blob: Blob): Promise<"ok" | "recusado"> {
  const claude = (window as unknown as { claude?: Claude }).claude;
  const downloads = claude ? ((await claude.use("downloads").catch(() => null)) as Downloads | null) : null;
  if (downloads) {
    try {
      await downloads.save({ filename: nome, data: blob });
      return "ok";
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "declined" || code === "rate_limited") return "recusado";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "ok";
}

/** Gera o PDF de `html` (o estudo completo, com o h1) e oferece o arquivo. */
export async function exportarPdf(botao: HTMLButtonElement, rotulo: string, titulo: string, html: string): Promise<void> {
  const original = botao.textContent;
  botao.disabled = true;
  botao.textContent = "Gerando PDF…";
  const caixa = document.createElement("div");
  caixa.style.cssText = "position:fixed;left:-10000px;top:0;";
  caixa.innerHTML = `<style>${ESTILO}</style><div class="pdf">
    <header class="pdf-cab"><div class="pdf-rotulo">${escapeHtml(rotulo)}</div><h1>${escapeHtml(titulo)}</h1></header>
    <div class="pdf-corpo">${html}</div></div>`;
  caixa.querySelector(".pdf-corpo h1")?.remove();
  caixa.querySelectorAll("details").forEach((d) => (d.open = true));
  document.body.append(caixa);
  try {
    const opcoes = {
      margin: [14, 14, 16, 14] as [number, number, number, number],
      image: { type: "jpeg" as const, quality: 0.85 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" as const },
      pagebreak: { mode: ["css", "legacy"], avoid: ["h2", "h3", "tr", "li", "blockquote", "p"] },
    };
    const blob: Blob = await html2pdf()
      .set(opcoes)
      .from(caixa.querySelector(".pdf") as HTMLElement)
      .outputPdf("blob");
    const r = await entregar(nomeArquivo(titulo), blob);
    botao.textContent = r === "ok" ? "PDF pronto ✓" : "Exportação cancelada";
  } catch {
    botao.textContent = "Não foi possível gerar o PDF";
  } finally {
    caixa.remove();
    botao.disabled = false;
    setTimeout(() => (botao.textContent = original), 3000);
  }
}

/**
 * Gera UM PDF com todas as partes (ex.: a vida inteira de um personagem). Cada parte é desenhada
 * separada e acrescentada ao mesmo arquivo (começando numa página nova): assim o navegador não
 * precisa desenhar centenas de páginas de uma vez.
 */
export async function exportarPdfCompleto(
  botao: HTMLButtonElement,
  rotulo: string,
  titulo: string,
  partes: Array<{ titulo: string; html: string }>,
): Promise<Blob | undefined> {
  const original = botao.textContent;
  botao.disabled = true;
  const caixa = document.createElement("div");
  caixa.style.cssText = "position:fixed;left:-10000px;top:0;";
  document.body.append(caixa);
  const bloco = (html: string) => {
    const el = document.createElement("div");
    el.innerHTML = `<style>${ESTILO}</style><div class="pdf">${html}</div>`;
    el.querySelectorAll("details").forEach((d) => (d.open = true));
    caixa.append(el);
    return el.querySelector(".pdf") as HTMLElement;
  };
  let blob: Blob | undefined;
  try {
    const opcoes = {
      margin: [14, 14, 16, 14] as [number, number, number, number],
      image: { type: "jpeg" as const, quality: 0.6 },
      html2canvas: { scale: 1.25, useCORS: true, backgroundColor: "#ffffff" },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" as const, compress: true },
      pagebreak: { mode: ["css", "legacy"], avoid: ["h2", "h3", "tr", "li", "blockquote", "p"] },
    };
    // capa com o índice
    const capa = bloco(`<header class="pdf-cab"><div class="pdf-rotulo">${escapeHtml(rotulo)}</div><h1>${escapeHtml(titulo)}</h1></header>
      <h2>Capítulos</h2><ol>${partes.map((p) => `<li>${escapeHtml(p.titulo)}</li>`).join("")}</ol>`);
    botao.textContent = `Gerando PDF… 0/${partes.length}`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let worker: any = html2pdf().set(opcoes).from(capa).toPdf();
    for (let i = 0; i < partes.length; i++) {
      const p = partes[i];
      const k = i + 1;
      const el = bloco(`<header class="pdf-cab"><div class="pdf-rotulo">${escapeHtml(titulo)} · ${k}/${partes.length}</div><h1>${escapeHtml(p.titulo)}</h1></header>${p.html}`);
      el.querySelector(".pdf-cab ~ h1")?.remove();
      worker = worker
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .get("pdf")
        .then((pdf: any) => {
          pdf.addPage();
          botao.textContent = `Gerando PDF… ${k}/${partes.length}`;
        })
        .from(el)
        .toContainer()
        .toCanvas()
        .toPdf();
    }
    blob = (await worker.outputPdf("blob")) as Blob;
    const r = await entregar(nomeArquivo(titulo), blob);
    botao.textContent = r === "ok" ? "PDF pronto ✓" : "Exportação cancelada";
  } catch {
    botao.textContent = "Não foi possível gerar o PDF";
  } finally {
    caixa.remove();
    botao.disabled = false;
    setTimeout(() => (botao.textContent = original), 3000);
  }
  return blob;
}
