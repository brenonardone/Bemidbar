# Bemidbar: instruções de trabalho

O dono deste repositório é pregador e autor. Responda sempre em **português**.

## Regras gerais
- Citações bíblicas na ordem: Português (ARA) → Inglês (ESV) → Hebraico (com transliteração; no NT, "— (não se aplica)", salvo citações do AT) → Grego (transliterado).
- Textos citados de memória levam aviso para conferir na Bíblia; "comentários famosos" são sínteses, não citações literais.
- "..." quer dizer "pode seguir".
- Uma pergunta por vez.
- Depois de cada atualização relevante: `npm run build` em `app/`, commit, push no branch de trabalho **e também no `main`** (o `main` é o que aparece no GitHub; o pastor autorizou de forma permanente: se o `main` tiver commits novos do backup automático, primeiro juntar com `git merge origin/main`, nunca forçar) e republicar o(s) painel(is) afetado(s) (arquivo `app/dist/<id>.html`; os links ficam em `app/paineis.json`). Manter o `README.md` em dia quando mudar o conteúdo ou o funcionamento dos painéis. O repositório é público, e o site https://brenonardone.github.io/Bemidbar/ (página inicial `index.html` + `app/dist/*.html`) é publicado sozinho pelo GitHub Pages (`.github/workflows/pages.yml`) a cada push no `main`; um painel novo entra também na lista do `index.html`.
- O Bemidbar é dividido em painéis (artifacts):
  1. Pentateuco (`pentateuco`): https://claude.ai/artifact/1jQbAYn87GSDsG6WnLnk6J
  2. Históricos, Josué a Ester (`historicos`): https://claude.ai/artifact/D9tow3g8nYgFFik8owKJVb
  3. Poéticos, Jó a Cantares (`poeticos`): https://claude.ai/artifact/3fvRTj3e3V4JSe92fa5SoF
  4. Profetas, Isaías a Malaquias (`profetas`): https://claude.ai/artifact/5NunJMyY2CPgPHqUG3BN7R
  5. Evangelhos e Atos (`evangelhos`): https://claude.ai/artifact/XXR3AdqYgkukvSgbeVWvZS
  6. Cartas e Apocalipse (`cartas`): https://claude.ai/artifact/VCAijMfZ9CRsKYZtdDZa2C
  7. Livros e sermões (`livros`: manuscritos, estudos de livros, O Comum Extraordinário, pregadores, Encontro com a Palavra, estudos temáticos): https://claude.ai/artifact/2cFCCJY2UeocurmLwBK46t
  8. Encontro com a Palavra, transcrições completas (`encontro`, privado, só para leitura pessoal): https://claude.ai/artifact/EUzvp7tue38sMr19JKnbDT. Gerado com `npm run build:encontro` a partir dos .txt que o usuário envia, guardados em `app/encontro-transcricoes/` (ignorada pelo git, como o `app/dist/encontro.html`). As transcrições nunca vão para o repositório.
  9. Personagens (`personagens`): https://claude.ai/artifact/UiKgJfuvXZRgwG2Z7h8P6n. Uma pasta por personagem em `app/personagens/Nome - textos/` (ex.: `Jacó - Gênesis 25-50`), seguindo SEMPRE o modelo de `app/modelo-personagem.md`: um estudo direto e completo da vida, do começo ao fim, já preenchido (sem semanas, dias nem roteiro), com a metodologia do cronograma do pastor dentro de cada capítulo (ficha, o que aconteceu, observação, contexto, temas, texto-chave nas 4 línguas, palavras do original, as pessoas da história, por que aconteceu, descreve x aprova, o que revela de Deus, outras passagens e Cristo, a grande pergunta respondida, para a vida hoje, o que disseram, para o púlpito), mais `00 - Quem foi`, `Caráter, teologia e Cristo`, `Para o púlpito` e `O que disseram`. No painel, a lista de personagens é SEMPRE uma tabela (# · Personagem · Textos · Capítulos) na ordem da Bíblia (livro e primeiro capítulo dos textos da pasta).
  10. Anotações (`anotacoes`): https://claude.ai/artifact/BW6mkscGHqnWSHjWgT2kxy. As meditações do pastor, a partir das fotos do caderno. **Cópia fiel do que ele escreveu**, só com a ortografia e a gramática corrigidas (sem acrescentar, resumir nem comentar). Uma pasta por livro em `app/anotacoes/<Livro>/`, um `.md` por passagem (ex.: `app/anotacoes/Salmos/Salmos 63.md`, com `# Salmos 63`); tudo o que chegar sobre a mesma passagem é acrescentado no mesmo arquivo, com a data. Palavras ilegíveis ficam marcadas como `[ilegível]`.
  Cada painel tem só o seu conteúdo (estudos, esboços e glossário dos seus livros) e links para os outros. Os novos levam `capabilities: {"downloads": true}` (Exportar PDF).
- Não abrir PR sem pedido.
- Livros próprios (`livros/*.docx`): estilo literário; referências bíblicas só nos apêndices/glossários.

## Painel (`app/`)
- Abas: Início, Estudos, Esboços Homiléticos, Estudos de Livros, Glossário, Cenários, O Comum Extraordinário, Personagens, Pregadores, Encontro com a Palavra, Manuscritos, Outros painéis (cada painel mostra só as abas que têm conteúdo).
- **Encontro com a Palavra:** fichamentos do curso do Dr. Dick Woodward (versão em português do Mini Bible College), a partir das legendas do YouTube. Uma pasta por parte em `app/encontro/Parte NN - Livros/`, um `.md` por livro bíblico, com o minuto do vídeo. Não salvar a transcrição inteira.
- **Pregadores:** uma pasta por pregador em `app/pregadores/Nome - período/`, com as partes `00 - Quem foi`, `01 - Vida e ministério`, `02 - Teologia e convicções`, `03 - Como ele pregava`, `04 - Sermões marcantes`, `05 - Frases e pensamentos` (sínteses, com aviso para conferir), `06 - Obras e legado`, `07 - Lições para o nosso púlpito` (ligando com o material do usuário).
- **O Comum Extraordinário:** sermões pregados no canal, lidos de `O Comum Extraordinario/Sermão NN - .../sermao-reescrito.md` (a versão reescrita); o link do YouTube vem de `analise.md` da mesma pasta.
- **Estudos bíblicos** em `app/estudos/<Livro da Bíblia>/NN - Livro C.md` (Textual) ou `app/estudos/Temas/` (Temático), na estrutura de 13 partes de `app/modelo-estudo.md` (a parte 12, "O caminho para a cruz", mostra como o texto aponta para a cruz, antes das considerações finais). Cada estudo tem os botões "Apresentação" (aula no estilo Telemetria, com ritmo de leitura), "Mensagem Alvo" (poucos slides, direto ao ponto, só mensagem, aplicação e reflexão, sem oração nem formalismos: a verdade central, os pontos com uma linha de explicação, Cristo aqui, aplicações para a vida pessoal, a família e a igreja, perguntas para refletir e um passo para a semana; montado do esboço do estudo) e "Exportar PDF". A parte 7 (Divisão homilética) entra sozinha na aba Esboços; a tabela "Palavras-chave no grego/hebraico" da Exegese entra sozinha no Glossário.
- Termos hebraicos de citações do AT nos estudos do NT: acrescentar em `app/glossario/`.
- **Cenários (3D):** maquetes feitas no Blender (BlenderMCP), uma pasta por cenário em `app/cenarios/<Nome>/` com `cenario.md` e as imagens em JPEG (1280×720, ~50 KB cada; elas vão embutidas no painel). No `cenario.md`: `# Título`, `**Livro:**` (decide o painel), `**Textos:**`, a seção `## Vistas` com uma linha `![legenda](arquivo.jpg)` por imagem, e depois medidas do texto, o caminho até a cruz e a lista do que é reconstrução ilustrativa. Medidas sempre do texto bíblico (côvado ≈ 45 cm); o que o texto não diz é marcado como reconstrução. Cena e scripts do Blender ficam fora do repositório, em `Documentos\BlenderMCP\Cenarios\<Nome>\`.

## Estudos de Livros (padrão aprovado: manter sempre)
Quando o usuário estiver lendo um livro e mandar fotos das páginas:
1. Pasta `app/leituras/Título - Autor/`.
2. `00 - Visao geral.md`: ficha (capa, editora, sumário com páginas), sobre o autor, tese central, estrutura, avaliação teológica, considerações finais (ao terminar o livro). Atualizar o "Estado da leitura".
3. Enquanto as fotos chegam: `NNb - Capitulo N - Fichamento.md`, página por página — resumo com páginas, ideias centrais, citações-chave com página, **trechos marcados pelo usuário (marca-texto)**, conceitos e termos, base bíblica, avaliação, para o púlpito, perguntas, aplicações. Avisar páginas que faltaram.
4. Quando o capítulo terminar: `NNa - Capitulo N - Estudo.md`, na estrutura de 13 partes (informações básicas, considerações iniciais, panorama e contexto, exposição fiel, análise, hermenêutica com cuidados de leitura e leitura cristocêntrica, divisão homilética, perguntas provocativas, ilustrações, comentários famosos de outros autores sobre o tema, aplicações, o caminho para a cruz, considerações finais com frase-síntese e oração).
5. Ligar com o material do usuário (estudos, sermões, *A Majestade de Cristo*, *Enchei-vos do Espírito*).
6. Direitos autorais: só o estudo vai para o repositório, com citações curtas e página. Nunca salvar as fotos nem o texto do livro.
