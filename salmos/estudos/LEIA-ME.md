# Estudos dos Salmos

Um arquivo por salmo: `Salmo 001.md`, `Salmo 023.md`, `Salmo 150.md`.
Cada estudo é escrito pelo Claude Code a partir dos `salmo_NNN.json` que o pastor manda,
seguindo o `salmos/PROMPT.md` (frontmatter + 15 partes). O build (`npm run build`) lê esta
pasta e embute tudo em `salmos/dist/index.html`. Este arquivo não entra no app.
