"""Baixa comentários bíblicos clássicos (domínio público) do BibleHub para uma passagem.

Uso:
    python buscar_comentarios.py "PASTA_DA_SEMANA" livro capitulo [verso_inicial verso_final]
Exemplo:
    python buscar_comentarios.py "Semana 01 - ..." mateus 5 1 16

Salva um .txt por comentarista em PASTA/comentarios/, recortado nos versículos pedidos
quando o comentário é versículo a versículo; senão salva o capítulo inteiro.
"""
import html as htmlmod
import re
import sys
import time
import urllib.request
from pathlib import Path

FONTES = {
    "gill": "John Gill — Exposition of the Bible (1746-1763)",
    "calvin": "João Calvino — Comentário (Harmonia dos Evangelhos / livros)",
    "mhc": "Matthew Henry — Commentary on the Whole Bible (1706-1721)",
    "barnes": "Albert Barnes — Notes on the Bible (1834)",
    "jfb": "Jamieson, Fausset e Brown — Commentary (1871)",
    "clarke": "Adam Clarke — Commentary (1831)",
    "vws": "Marvin Vincent — Word Studies in the New Testament (1887)",
    "egt": "Expositor's Greek Testament (1897-1910)",
    "cambridge": "Cambridge Bible for Schools and Colleges (1880-1920)",
    "ellicott": "Ellicott's Commentary for English Readers (1878)",
    "pulpit": "The Pulpit Commentary (1880-1919)",
    "bengel": "J. A. Bengel — Gnomon of the New Testament (1742)",
    "meyer": "H. A. W. Meyer — Critical and Exegetical Commentary (1832-)",
}

LIVROS = {
    "genesis": "genesis", "exodo": "exodus", "levitico": "leviticus", "numeros": "numbers",
    "deuteronomio": "deuteronomy", "josue": "joshua", "juizes": "judges", "rute": "ruth",
    "1samuel": "1_samuel", "2samuel": "2_samuel", "1reis": "1_kings", "2reis": "2_kings",
    "1cronicas": "1_chronicles", "2cronicas": "2_chronicles", "esdras": "ezra", "neemias": "nehemiah",
    "ester": "esther", "jo": "job", "salmos": "psalms", "proverbios": "proverbs",
    "eclesiastes": "ecclesiastes", "cantares": "songs", "isaias": "isaiah", "jeremias": "jeremiah",
    "lamentacoes": "lamentations", "ezequiel": "ezekiel", "daniel": "daniel", "oseias": "hosea",
    "joel": "joel", "amos": "amos", "obadias": "obadiah", "jonas": "jonah", "miqueias": "micah",
    "naum": "nahum", "habacuque": "habakkuk", "sofonias": "zephaniah", "ageu": "haggai",
    "zacarias": "zechariah", "malaquias": "malachi",
    "mateus": "matthew", "marcos": "mark", "lucas": "luke", "joao": "john", "atos": "acts",
    "romanos": "romans", "1corintios": "1_corinthians", "2corintios": "2_corinthians",
    "galatas": "galatians", "efesios": "ephesians", "filipenses": "philippians",
    "colossenses": "colossians", "1tessalonicenses": "1_thessalonians",
    "2tessalonicenses": "2_thessalonians", "1timoteo": "1_timothy", "2timoteo": "2_timothy",
    "tito": "titus", "filemom": "philemon", "hebreus": "hebrews", "tiago": "james",
    "1pedro": "1_peter", "2pedro": "2_peter", "1joao": "1_john", "2joao": "2_john",
    "3joao": "3_john", "judas": "jude", "apocalipse": "revelation",
}

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130 Safari/537.36"}


def baixar(url: str) -> str | None:
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
            return r.read().decode("utf-8", "ignore")
    except Exception as e:
        print(f"   indisponível ({e})")
        return None


def html_para_texto(h: str, slug: str) -> str:
    h = re.sub(r"(?is)<(script|style|head).*?</\1>", " ", h)
    h = re.sub(rf'(?is)<div class="versenum"><a href="/{slug}/(\d+)-(\d+)\.htm">.*?</a></div>', r"\n\n[[\1:\2]] ", h)
    h = re.sub(r"(?i)<br\s*/?>|</p>|<p[^>]*>|</div>", "\n", h)
    texto = htmlmod.unescape(re.sub(r"<[^>]+>", "", h))
    texto = re.sub(r"[ \t]+", " ", texto)
    return re.sub(r"\n\s*\n+", "\n\n", texto).strip()


def recortar(texto: str, cap: int, ini: int, fim: int) -> tuple[str, bool]:
    marcas = [(m.start(), int(m.group(1)), int(m.group(2))) for m in re.finditer(r"\[\[(\d+):(\d+)\]\]", texto)]
    marcas = [(p, c, v) for p, c, v in marcas if c == cap]
    if not marcas:
        return texto, False
    comeco = next((p for p, c, v in marcas if v >= ini), None)
    depois = next((p for p, c, v in marcas if v > fim), None)
    if comeco is None:
        return texto, False
    return texto[comeco:depois], True


def main():
    args = sys.argv[1:]
    if len(args) not in (3, 5):
        sys.exit(__doc__)
    pasta = Path(args[0])
    livro = LIVROS.get(args[1].lower().replace(" ", ""), args[1].lower())
    cap = int(args[2])
    ini, fim = (int(args[3]), int(args[4])) if len(args) == 5 else (1, 999)
    saida = pasta / "comentarios"
    saida.mkdir(parents=True, exist_ok=True)

    for codigo, nome in FONTES.items():
        url = f"https://biblehub.com/commentaries/{codigo}/{livro}/{cap}.htm"
        print(f"{nome}")
        h = baixar(url)
        if not h:
            continue
        texto = html_para_texto(h, livro)
        trecho, recortado = recortar(texto, cap, ini, fim)
        cabecalho = f"{nome}\nFonte: {url}\n{'Versículos ' + str(ini) + '-' + str(fim) if recortado else 'Capítulo inteiro (comentário por blocos)'}\n\n"
        (saida / f"{codigo}.txt").write_text(cabecalho + trecho, encoding="utf-8")
        print(f"   ok — {len(trecho) // 1000} mil caracteres {'(recortado)' if recortado else '(capítulo inteiro)'}")
        time.sleep(1)


if __name__ == "__main__":
    main()
