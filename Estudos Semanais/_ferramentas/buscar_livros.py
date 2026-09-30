"""Procura livros de domínio público no Internet Archive e baixa a versão em texto.

Uso:
    python buscar_livros.py "PASTA_DA_SEMANA" "consulta 1" ["consulta 2" ...] [--baixar ID ID ...]

Sem --baixar: só lista os resultados (título, autor, ano, identificador).
Com --baixar: baixa o texto integral (.txt) dos identificadores escolhidos para PASTA/livros/.
Só use em obras antigas (domínio público).
"""
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

UA = {"User-Agent": "EstudosSemanais/1.0"}


def pegar(url: str) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def buscar(consulta: str, n: int = 8) -> list[dict]:
    q = f"({consulta}) AND mediatype:texts"
    url = ("https://archive.org/advancedsearch.php?" + urllib.parse.urlencode(
        {"q": q, "fl[]": ["identifier", "title", "creator", "year", "language"], "rows": n, "output": "json",
         "sort[]": "downloads desc"}, doseq=True))
    return json.loads(pegar(url))["response"]["docs"]


def baixar_texto(identificador: str, pasta: Path):
    meta = json.loads(pegar(f"https://archive.org/metadata/{identificador}"))
    txts = [f["name"] for f in meta.get("files", []) if f["name"].endswith("_djvu.txt")]
    if not txts:
        print(f"  {identificador}: sem versão em texto")
        return
    titulo = meta.get("metadata", {}).get("title", identificador)
    conteudo = pegar(f"https://archive.org/download/{identificador}/{urllib.parse.quote(txts[0])}")
    destino = pasta / f"{identificador}.txt"
    destino.write_bytes(f"{titulo}\nhttps://archive.org/details/{identificador}\n\n".encode() + conteudo)
    print(f"  baixado: {titulo} ({len(conteudo) // 1024} KB)")


def main():
    args = sys.argv[1:]
    if len(args) < 2:
        sys.exit(__doc__)
    pasta = Path(args[0]) / "livros"
    if "--baixar" in args:
        i = args.index("--baixar")
        pasta.mkdir(parents=True, exist_ok=True)
        for ident in args[i + 1:]:
            baixar_texto(ident, pasta)
        return
    for c in args[1:]:
        print(f"\n== {c}")
        for d in buscar(c):
            autor = d.get("creator")
            autor = ", ".join(autor) if isinstance(autor, list) else autor
            print(f"  {d.get('year', '?'):>6} | {str(d.get('title'))[:70]:<70} | {str(autor)[:30]:<30} | {d['identifier']}")


if __name__ == "__main__":
    main()
