"""Backup dos Estudos Semanais e das análises de sermões no repositório Bemidbar (GitHub).

Copia as pastas da Área de Trabalho para dentro do repositório local, faz commit e envia (push).
Só cria commit quando algo mudou. Não apaga nada da Área de Trabalho.

Não copia: livros/ em minúsculas (textos de domínio público, podem ser baixados de novo) e __pycache__.
A pasta "Livros" (com L maiúsculo, os livros do autor) é copiada normalmente.

Uso:
    python backup_github.py            faz o backup
    python backup_github.py --simular  só mostra o que mudaria, sem commit/push
"""
import datetime
import fnmatch
import shutil
import subprocess
import sys
from pathlib import Path

DESKTOP = Path.home() / "Desktop"
REPO = Path.home() / "Documents" / "GitHub" / "Bemidbar"
PASTAS = {  # origem na Área de Trabalho -> destino dentro do repositório
    DESKTOP / "Estudos Semanais": REPO / "Estudos Semanais",
    DESKTOP / "O Comum Extraordinário": REPO / "O Comum Extraordinario",
}
PADROES_IGNORADOS = ("livros", "__pycache__", "*.pyc", "*.log", "~$*")


def IGNORAR(_pasta, nomes):
    # fnmatchcase: diferencia maiúsculas, para "livros" (pesquisa) não pegar "Livros" (livros do autor)
    return {n for n in nomes if any(fnmatch.fnmatchcase(n, p) for p in PADROES_IGNORADOS)}
LOG = Path(__file__).with_name("backup_github.log")


def achar_git() -> str:
    git = shutil.which("git")
    if git:
        return git
    candidatos = sorted((Path.home() / "AppData/Local/GitHubDesktop").glob("app-*/resources/app/git/cmd/git.exe"))
    if not candidatos:
        sys.exit("Git não encontrado (instale o GitHub Desktop ou o Git).")
    return str(candidatos[-1])


def git(*args) -> str:
    r = subprocess.run([GIT, "-C", str(REPO), *args], capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)}\n{r.stderr.strip()}")
    return r.stdout.strip()


def registrar(msg: str):
    linha = f"{datetime.datetime.now():%Y-%m-%d %H:%M} | {msg}"
    print(linha)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(linha + "\n")


def main():
    simular = "--simular" in sys.argv
    if not (REPO / ".git").exists():
        sys.exit(f"Repositório não encontrado em {REPO}")

    git("pull", "--rebase", "--autostash")
    for origem, destino in PASTAS.items():
        if origem.exists():
            shutil.copytree(origem, destino, ignore=IGNORAR, dirs_exist_ok=True)

    git("add", "-A", *[str(d.relative_to(REPO)) for d in PASTAS.values()])
    mudancas = git("status", "--porcelain")
    if not mudancas:
        registrar("nada mudou, nenhum backup necessário")
        return
    n = len(mudancas.splitlines())
    if simular:
        print(mudancas)
        git("reset", "-q")
        registrar(f"simulação: {n} arquivo(s) seriam enviados")
        return
    git("commit", "-m", f"Backup automático {datetime.date.today():%d/%m/%Y} ({n} arquivo(s))")
    git("push")
    registrar(f"backup enviado: {n} arquivo(s)")


if __name__ == "__main__":
    GIT = achar_git()
    try:
        main()
    except Exception as erro:
        registrar(f"ERRO: {erro}")
        sys.exit(1)
