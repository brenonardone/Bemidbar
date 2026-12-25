#!/usr/bin/env python3
"""Painel privado "Spurgeon TV: transcrições completas" (só para leitura pessoal do pastor).

Uso:  python3 app/scripts/build-spurgeon-tv.py "<arquivo Spurgeon - sermoes Spurgeontv.json>"
Saída: app/dist-privado/spurgeon-tv/ (index.html + dados/*.json), ignorada pelo git.
As transcrições NUNCA vão para o repositório (ele é público e o texto narrado é do canal).
O painel é publicado como artifact privado no claude.ai, com publish_files (index.html + dados/).
"""
import base64, gzip, json, os, re, sys

ORIGEM = sys.argv[1]
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, "dist-privado", "spurgeon-tv")
LIVROS = ["Gênesis","Êxodo","Levítico","Números","Deuteronômio","Josué","Juízes","Rute","1 Samuel","2 Samuel","1 Reis","2 Reis","1 Crônicas","2 Crônicas","Esdras","Neemias","Ester","Jó","Salmos","Provérbios","Eclesiastes","Cantares","Isaías","Jeremias","Lamentações","Ezequiel","Daniel","Oseias","Joel","Amós","Obadias","Jonas","Miqueias","Naum","Habacuque","Sofonias","Ageu","Zacarias","Malaquias","Mateus","Marcos","Lucas","João","Atos","Romanos","1 Coríntios","2 Coríntios","Gálatas","Efésios","Filipenses","Colossenses","1 Tessalonicenses","2 Tessalonicenses","1 Timóteo","2 Timóteo","Tito","Filemom","Hebreus","Tiago","1 Pedro","2 Pedro","1 João","2 João","3 João","Judas","Apocalipse"]
def norm(s): return re.sub(r"[^a-z0-9 ]", "", s.lower().translate(str.maketrans("áàâãéêíóôõúüç", "aaaaeeiooouuc")))
APELIDOS = {norm(l): l for l in LIVROS}
APELIDOS.update({"salmo": "Salmos", "oseias": "Oseias", "miqueias": "Miqueias", "cantico dos canticos": "Cantares", "1 co": "1 Coríntios", "2 co": "2 Coríntios", "1 ts": "1 Tessalonicenses", "1 cro": "1 Crônicas", "jr": "Jeremias", "nm": "Números"})
REF = re.compile(r"((?:[1-3]\s?)?[A-Za-zÀ-ú]+(?:\s(?:dos|de)\s[A-Za-zÀ-ú]+)?)\s*(\d{1,3})(?:[:.,]\s?(\d{1,3}))?")

def achar_ref(*textos):
    for t in textos:
        if not t or t == "None": continue
        for m in REF.finditer(t):
            l = APELIDOS.get(norm(m.group(1)).strip())
            if l: return l, int(m.group(2)), int(m.group(3) or 0)
    return None, 0, 0

d = json.load(open(ORIGEM, encoding="utf-8"))
sermoes = d["sermoes"]
os.makedirs(os.path.join(SAIDA, "dados"), exist_ok=True)
indice, partes, TAM = [], [], 240
for i in range(0, len(sermoes), TAM):
    lote = sermoes[i:i + TAM]
    parte = len(partes)
    textos = {}
    for x in lote:
        livro, cap, vers = achar_ref(x.get("referencia"), x.get("titulo"))
        tr = x.get("trechos") or []
        textos[str(x["n"])] = [[t.get("minuto", ""), t.get("texto", "")] for t in tr if isinstance(t, dict)]
        indice.append({"n": int(x["n"]), "t": re.sub(r"\s+", " ", x["titulo"]).strip(), "r": x.get("referencia") if x.get("referencia") not in (None, "None") else "",
                       "l": livro or "", "c": cap, "v": vers, "s": x.get("numero_sermao") if x.get("numero_sermao") not in (None, "None") else "",
                       "u": x["url"], "d": x.get("duracao", ""), "p": int(x.get("palavras") or 0), "i": x.get("idioma", ""), "k": parte})
    bruto = json.dumps(textos, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    z = base64.b64encode(gzip.compress(bruto, 9)).decode()
    json.dump({"parte": parte, "gz": z}, open(os.path.join(SAIDA, "dados", f"parte-{parte:02d}.json"), "w"))
    partes.append(len(z))
json.dump({"gerado": d.get("gerado_em"), "total": len(indice), "livros": LIVROS, "sermoes": indice}, open(os.path.join(SAIDA, "dados", "indice.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
open(os.path.join(SAIDA, "index.html"), "w", encoding="utf-8").write(open(os.path.join(RAIZ, "scripts", "spurgeon-tv.html"), encoding="utf-8").read())
com_livro = sum(1 for x in indice if x["l"])
print(f"{len(indice)} sermões ({com_livro} com livro identificado) · {len(partes)} partes · {sum(partes)/1e6:.1f} MB")
