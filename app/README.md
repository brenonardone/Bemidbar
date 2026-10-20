# Bemidbar: estudos e livros

Ferramenta de consulta: **pesquise um livro da Bíblia, um tema ou uma passagem** e chegue direto ao texto. Gera **um único arquivo**, `dist/index.html`.

## O que tem
- **Busca** (atalho `/`):
  - **livro da Bíblia** ("Efésios", "Salmos"): todos os estudos e trechos dos livros que citam aquele livro;
  - **passagem** ("Mt 5:13", "Efésios 1", "2 Reis 2"): os estudos e parágrafos que citam aquele trecho;
  - **tema** ("sal da terra", "makarios"): a frase exata vem primeiro, e artigos e preposições são ignorados;
  - clicar num resultado abre o texto já com o trecho marcado.
- **Início:** exemplos de busca, os livros em escrita e os estudos.
- **Estudos:** lista com filtro por tipo e por livro da Bíblia.
- **Estudos de Livros:** livros de outros autores estudados aos poucos, a partir das fotos das páginas. Cada livro é uma pasta em `app/leituras/` ("Título - Autor"), com uma visão geral e um arquivo por capítulo (ver `modelo-leitura.md`). Só o estudo fica no repositório, nunca o texto do livro nem as fotos.
- **O Comum Extraordinário:** os sermões pregados no canal, na versão reescrita (`O Comum Extraordinario/Sermão NN - .../sermao-reescrito.md`), com o link do vídeo tirado da `analise.md`.
- **Glossário:** palavras em grego e hebraico, tiradas das tabelas "Palavras-chave no grego/hebraico" da Exegese de cada estudo, mais as tabelas de `app/glossario/`.
- **Esboços Homiléticos:** a "Divisão homilética" de cada estudo entra sozinha; esboços avulsos vão em `app/esbocos/` (mesma regra de pastas: livro da Bíblia = Textual, `Temas/` = Temático).
- **Uma aba para cada livro** (`livros/*.docx`): índice das seções e o texto para leitura.

## Como inserir um estudo
1. Salve o estudo como `.md` em `app/estudos/`. Subpastas viram séries.
   - A primeira linha `# Título` vira o título.
   - O tipo sai da pasta: numa pasta com nome de livro da Bíblia (`1 Pedro/`, `Atos/`…) o estudo é **Textual**; em qualquer outra (`Temas/`) é **Temático**.
   - As referências bíblicas ("Mt 5:13", "Efésios 1:3-14"…) são reconhecidas sozinhas.
2. Rode o build:
   ```
   cd app
   npm install      # só na primeira vez
   npm run build
   ```

## Estrutura
```
app/
  estudos/           os estudos do painel (.md)
  scripts/build.ts   lê os estudos e os livros e gera dist/index.html
  src/main.ts        telas, abas, busca e roteamento
  src/refs.ts        reconhecimento de referências bíblicas (66 livros, PT-BR)
  src/util.ts        normalização sem acentos, trechos e realce
  src/styles.css     visual: papel, brilho vermelho, vidro e grade
  src/types.ts       tipos dos dados
```
