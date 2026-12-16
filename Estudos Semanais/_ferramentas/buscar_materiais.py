"""Busca pregações/estudos no YouTube sobre um tema e salva metadados + transcrições.

Não baixa vídeo nem áudio: só título, canal, duração, link e a legenda (quando existe).

Uso:
    python buscar_materiais.py "PASTA_DA_SEMANA" "consulta 1" "consulta 2" ...
Opções:
    --por-consulta N   quantos resultados buscar por consulta (padrão 8)
    --transcrever N    quantos vídeos (os mais longos/relevantes) transcrever (padrão 10)
"""
import json
import re
import sys
from pathlib import Path

from yt_dlp import YoutubeDL

DURACAO_MIN = 8 * 60
DURACAO_MAX = 120 * 60


def argumentos():
    args = sys.argv[1:]
    por_consulta, transcrever = 8, 10
    if "--por-consulta" in args:
        i = args.index("--por-consulta"); por_consulta = int(args[i + 1]); del args[i:i + 2]
    if "--transcrever" in args:
        i = args.index("--transcrever"); transcrever = int(args[i + 1]); del args[i:i + 2]
    if len(args) < 2:
        sys.exit(__doc__)
    return Path(args[0]), args[1:], por_consulta, transcrever


def buscar(consulta: str, n: int) -> list[dict]:
    opts = {"quiet": True, "no_warnings": True, "extract_flat": True, "skip_download": True}
    with YoutubeDL(opts) as ydl:
        res = ydl.extract_info(f"ytsearch{n}:{consulta}", download=False)
    videos = []
    for e in res.get("entries") or []:
        if not e or not e.get("id"):
            continue
        videos.append({
            "id": e["id"],
            "titulo": e.get("title") or "",
            "canal": e.get("channel") or e.get("uploader") or "",
            "duracao_seg": int(e.get("duration") or 0),
            "visualizacoes": e.get("view_count"),
            "link": f"https://www.youtube.com/watch?v={e['id']}",
            "consulta": consulta,
        })
    return videos


def vtt_para_texto(vtt: str) -> str:
    """Converte legenda VTT em texto corrido com marcação de tempo a cada ~1 min."""
    linhas_saida, ultimo_min, vistos = [], -1, set()
    tempo_atual = 0
    for linha in vtt.splitlines():
        m = re.match(r"(\d+):(\d+):(\d+)\.\d+ -->", linha)
        if m:
            h, mi, s = map(int, m.groups())
            tempo_atual = h * 3600 + mi * 60 + s
            continue
        linha = re.sub(r"<[^>]+>", "", linha).strip()
        if not linha or linha.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")) or linha in vistos:
            continue
        vistos.add(linha)
        minuto = tempo_atual // 60
        if minuto != ultimo_min:
            linhas_saida.append(f"\n[{minuto // 60:02d}:{minuto % 60:02d}:00]")
            ultimo_min = minuto
        linhas_saida.append(linha)
    return " ".join(linhas_saida).strip()


def transcrever(video: dict, pasta: Path) -> bool:
    destino = pasta / f"{video['id']}.txt"
    if destino.exists():
        return True
    opts = {
        "quiet": True, "no_warnings": True, "skip_download": True,
        "writesubtitles": True, "writeautomaticsub": True,
        "subtitleslangs": ["pt", "pt-BR", "pt-orig"], "subtitlesformat": "vtt",
        "outtmpl": str(pasta / "%(id)s.%(ext)s"),
    }
    try:
        with YoutubeDL(opts) as ydl:
            ydl.download([video["link"]])
    except Exception as erro:
        print(f"   sem legenda ({type(erro).__name__})")
        return False
    vtts = sorted(pasta.glob(f"{video['id']}*.vtt"))
    if not vtts:
        return False
    texto = vtt_para_texto(vtts[0].read_text(encoding="utf-8", errors="ignore"))
    for v in vtts:
        v.unlink()
    cabecalho = f"{video['titulo']}\n{video['canal']} | {video['duracao_seg'] // 60} min | {video['link']}\n\n"
    destino.write_text(cabecalho + texto, encoding="utf-8")
    return True


def main():
    pasta, consultas, por_consulta, n_transcrever = argumentos()
    pasta_trans = pasta / "transcricoes"
    pasta_trans.mkdir(parents=True, exist_ok=True)

    todos: dict[str, dict] = {}
    for c in consultas:
        print(f"Buscando: {c}")
        for v in buscar(c, por_consulta):
            todos.setdefault(v["id"], v)

    candidatos = [v for v in todos.values() if DURACAO_MIN <= v["duracao_seg"] <= DURACAO_MAX]
    candidatos.sort(key=lambda v: (v["visualizacoes"] or 0), reverse=True)
    print(f"\n{len(todos)} vídeos encontrados, {len(candidatos)} com duração de estudo/pregação.\n")

    feitos = 0
    for v in candidatos:
        if feitos >= n_transcrever:
            break
        print(f"Transcrevendo: {v['titulo'][:70]} ({v['duracao_seg'] // 60} min)")
        if transcrever(v, pasta_trans):
            v["transcricao"] = f"transcricoes/{v['id']}.txt"
            feitos += 1

    (pasta / "materiais.json").write_text(
        json.dumps(sorted(todos.values(), key=lambda v: -(v["visualizacoes"] or 0)), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"\nPronto: {feitos} transcrições salvas em {pasta_trans}")


if __name__ == "__main__":
    main()
