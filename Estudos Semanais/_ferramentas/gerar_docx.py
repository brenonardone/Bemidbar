"""Converte um arquivo Markdown simples em .docx no padrão dos Estudos Semanais.

Padrão: fonte Calibri, corpo 12pt, margens de 1 cm.
Suporta: # ## ### títulos, parágrafos, listas "- " e "1. " (sublista com 2 espaços), citações "> ",
**negrito**, *itálico*, linhas "---" (separador) e links [texto](url).

Uso:
    python gerar_docx.py estudo.md estudo.docx
"""
import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

FONTE = "Calibri"
AZUL = RGBColor(0x1F, 0x3A, 0x5F)


def configurar(doc: Document):
    for s in doc.sections:
        s.top_margin = s.bottom_margin = s.left_margin = s.right_margin = Cm(1)
    for nome, tam in [("Normal", 12), ("Heading 1", 20), ("Heading 2", 16), ("Heading 3", 13),
                      ("List Bullet", 12), ("List Bullet 2", 12), ("List Number", 12), ("Quote", 12)]:
        estilo = doc.styles[nome]
        estilo.font.name = FONTE
        estilo.font.size = Pt(tam)
        estilo.element.rPr.rFonts.set(qn("w:eastAsia"), FONTE)
        if nome.startswith("Heading"):
            estilo.font.color.rgb = AZUL
            estilo.font.bold = True


def link(paragrafo, texto: str, url: str):
    rel = paragrafo.part.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), rel)
    r = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    for tag, val in [("w:color", "0563C1"), ("w:u", "single")]:
        el = OxmlElement(tag)
        el.set(qn("w:val"), val)
        rpr.append(el)
    fonte = OxmlElement("w:rFonts")
    fonte.set(qn("w:ascii"), FONTE)
    fonte.set(qn("w:hAnsi"), FONTE)
    rpr.append(fonte)
    r.append(rpr)
    t = OxmlElement("w:t")
    t.text = texto
    r.append(t)
    h.append(r)
    paragrafo._p.append(h)


TOKENS = re.compile(r"(\*\*(?:[^*]|\*[^*]+\*)+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))")


def texto_formatado(paragrafo, texto: str):
    for parte in TOKENS.split(texto):
        if not parte:
            continue
        if parte.startswith("**") and parte.endswith("**"):
            # negrito, podendo conter *itálico* dentro
            for i, trecho in enumerate(re.split(r"\*([^*]+)\*", parte[2:-2])):
                if trecho:
                    run = paragrafo.add_run(trecho)
                    run.bold = True
                    run.italic = i % 2 == 1
        elif parte.startswith("[") and "](" in parte:
            rotulo, url = re.match(r"\[([^\]]+)\]\(([^)]+)\)", parte).groups()
            link(paragrafo, rotulo, url)
        elif parte.startswith("*") and parte.endswith("*") and len(parte) > 2:
            paragrafo.add_run(parte[1:-1]).italic = True
        else:
            paragrafo.add_run(parte)


def separador(doc: Document):
    p = doc.add_paragraph()
    borda = OxmlElement("w:pBdr")
    baixo = OxmlElement("w:bottom")
    for k, v in [("w:val", "single"), ("w:sz", "6"), ("w:space", "1"), ("w:color", "999999")]:
        baixo.set(qn(k), v)
    borda.append(baixo)
    p._p.get_or_add_pPr().append(borda)


def converter(md: str) -> Document:
    doc = Document()
    configurar(doc)
    for linha in md.splitlines():
        l = linha.rstrip()
        if not l.strip():
            continue
        if l.strip() == "---":
            separador(doc)
        elif l.startswith("#"):
            nivel = len(l) - len(l.lstrip("#"))
            texto_formatado(doc.add_heading("", level=min(nivel, 3)), l[nivel:].strip())
        elif l.startswith("> "):
            p = doc.add_paragraph(style="Quote")
            texto_formatado(p, l[2:])
        elif re.match(r"^\s*- ", l):
            sub = l.startswith("  ")
            p = doc.add_paragraph(style="List Bullet 2" if sub else "List Bullet")
            texto_formatado(p, re.sub(r"^\s*- ", "", l))
        elif re.match(r"^\s*\d+\. ", l):
            # número escrito no texto (e não numeração automática), para cada lista recomeçar do 1
            sub = l.startswith("  ")
            numero, resto = re.match(r"^\s*(\d+)\. (.*)", l).groups()
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Cm(1.9 if sub else 0.9)
            p.paragraph_format.first_line_indent = Cm(-0.6)
            p.add_run(f"{numero}.\t")
            texto_formatado(p, resto)
        else:
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            texto_formatado(p, l)
    return doc


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    origem, destino = Path(sys.argv[1]), Path(sys.argv[2])
    converter(origem.read_text(encoding="utf-8")).save(destino)
    print(f"Gerado: {destino}")
