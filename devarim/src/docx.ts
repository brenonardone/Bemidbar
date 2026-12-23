// Word (.docx) do sermão: títulos com "manter com o próximo", letra grande e números de página no rodapé.
import { AlignmentType, Document, Footer, HeadingLevel, Packer, PageNumber, Paragraph, TextRun, BorderStyle } from "docx";
import type { No } from "./documento.ts";

const FONTE = "Georgia";
const VINHO = "8A1C2C";

export async function gerarDocx(nos: No[], rodape: string, titulo: string): Promise<Blob> {
  const filhos: Paragraph[] = nos.map((n) => {
    switch (n.t) {
      case "titulo":
        return new Paragraph({ heading: HeadingLevel.TITLE, keepNext: true, spacing: { after: 120 }, children: [new TextRun({ text: n.texto, bold: true, size: 48, font: FONTE })] });
      case "meta":
        return new Paragraph({ keepNext: true, spacing: { after: 60 }, children: [new TextRun({ text: n.texto, italics: true, color: "5F5A54", size: 23, font: FONTE })] });
      case "h2":
        return new Paragraph({
          heading: HeadingLevel.HEADING_1, keepNext: true, keepLines: true, spacing: { before: 360, after: 120 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "DCD6CD", space: 4 } },
          children: [new TextRun({ text: n.texto, bold: true, size: 36, color: VINHO, font: FONTE })],
        });
      case "h3":
        return new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, keepLines: true, spacing: { before: 240, after: 80 }, children: [new TextRun({ text: n.texto, bold: true, size: 30, font: FONTE })] });
      case "rotulo":
        return new Paragraph({ heading: HeadingLevel.HEADING_3, keepNext: true, spacing: { before: 160, after: 40 }, children: [new TextRun({ text: n.texto, bold: true, size: 24, color: "5F5A54", font: FONTE })] });
      case "verso":
        return new Paragraph({
          indent: { left: 340 }, spacing: { after: 120, line: 348 },
          border: { left: { style: BorderStyle.SINGLE, size: 12, color: VINHO, space: 8 } },
          children: [new TextRun({ text: `${n.v} `, bold: true, color: VINHO, size: 28, font: FONTE }), new TextRun({ text: n.texto, italics: true, size: 28, font: FONTE })],
        });
      case "li":
        return new Paragraph({
          indent: { left: 420, hanging: 420 }, spacing: { after: 100, line: 348 },
          children: [new TextRun({ text: `${n.n ?? "•"}.\t`, bold: true, size: 28, font: FONTE }), new TextRun({ text: n.texto, size: 28, font: FONTE })],
        });
      default:
        return new Paragraph({ spacing: { after: 160, line: 348 }, children: [new TextRun({ text: n.texto, size: 28, font: FONTE })] });
    }
  });
  const doc = new Document({
    title: titulo,
    creator: "Devarim",
    styles: { default: { document: { run: { font: FONTE, size: 28 } } } },
    sections: [
      {
        properties: { page: { margin: { top: 1247, bottom: 1247, left: 1247, right: 1247 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: `${rodape}   ·   Página `, size: 19, color: "5F5A54", font: FONTE }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 19, color: "5F5A54", font: FONTE }),
                  new TextRun({ text: " de ", size: 19, color: "5F5A54", font: FONTE }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 19, color: "5F5A54", font: FONTE }),
                ],
              }),
            ],
          }),
        },
        children: filhos,
      },
    ],
  });
  return Packer.toBlob(doc);
}
