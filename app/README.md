# Bemidbar: painel de estudos e livros

Painel em TypeScript que reúne os estudos, sermões e livros deste repositório. Ele gera **um único arquivo**, `dist/index.html`, que abre direto no navegador e também pode ser publicado como página.

## O que tem
- **Painel:** indicadores, registros por dia, livros bíblicos mais citados, estudos por tipo e estudos recentes.
- **Estudos:** tabela com filtros por coleção, série, tipo e livro bíblico. Clicar abre o leitor.
- **Abas dos livros:** uma aba para cada `.docx` em `livros/`, com indicadores, as seções por tamanho e o texto para leitura.
- **Busca** (atalho `/`):
  - por **tema** ("sal da terra", "makarios"). A frase exata vem primeiro, e artigos e preposições são ignorados;
  - ou por **passagem** ("Mt 5:13", "Efésios 1", "2 Reis 2", "Salmos"). Ela acha os estudos e os parágrafos dos livros que citam a passagem.

## Como inserir um estudo novo
1. Crie um arquivo `.md` dentro de qualquer pasta que comece com `Estudos` (por exemplo `Estudos Semanais/…` ou `Estudos Biblicos/…`).
   - A primeira linha `# Título` vira o título.
   - A pasta onde o arquivo está vira a **série**.
   - O **tipo** sai do nome do arquivo: `Sermao`, `Esboco`, `Reflexao`, `Ilustracoes`, `Introducao`, `Compilado`; se não tiver nenhum desses, fica "Estudo".
   - As referências bíblicas são encontradas sozinhas no texto ("Mt 5:13", "Efésios 1:3-14", "2 Reis 2:19-22"…).
2. Faça o commit, para entrar no gráfico de registros por dia.
3. Rode o build:
   ```
   cd app
   npm install      # só na primeira vez
   npm run build
   ```

Os livros são lidos de `livros/*.docx`: cada título no estilo *Título 2* (Heading 2) vira uma seção.

## Estrutura
```
app/
  scripts/build.ts   lê .md, .docx e o git; empacota e gera dist/index.html
  src/main.ts        telas, abas, busca e roteamento
  src/refs.ts        reconhecimento de referências bíblicas (66 livros, PT-BR)
  src/charts.ts      colunas, barras horizontais e dica (tooltip)
  src/util.ts        normalização sem acentos, trechos e realce
  src/styles.css     visual: papel, brilho vermelho, vidro e grade
  src/types.ts       tipos dos dados
```
`npm run typecheck` confere os tipos.
