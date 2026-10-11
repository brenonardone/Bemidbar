"""Baixa páginas de léxico do BibleHub: python lexicos.py PASTA G2128:eulogetos G1586:eklegomai ..."""
import sys, time, re
from pathlib import Path
sys.path.insert(0, str(Path.home() / "Desktop" / "Estudos Semanais" / "_ferramentas"))
import buscar_comentarios as bc

pasta = Path(sys.argv[1]) / "lexicos"
pasta.mkdir(parents=True, exist_ok=True)
for item in sys.argv[2:]:
    cod, nome = item.split(":")
    lang = "greek" if cod[0] == "G" else "hebrew"
    url = f"https://biblehub.com/{lang}/{cod[1:]}.htm"
    for tentativa in range(2):
        h = bc.baixar(url)
        if h:
            break
        time.sleep(3)
    if not h:
        print(f"{cod} falhou")
        continue
    txt = bc.html_para_texto(h, "x")
    (pasta / f"{cod}_{nome}.txt").write_text(f"Fonte: {url}\n\n{txt}", encoding="utf-8")
    print(f"{cod} {nome}: {len(txt)//1000} mil")
    time.sleep(1)
