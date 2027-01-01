# Bemidbar · בְּמִדְבַּר

***Bemidbar*** é o nome hebraico do livro de Números e quer dizer **"no deserto"**. É no deserto que Deus fala, prova e forma o seu povo. Este repositório é a biblioteca de estudo bíblico e de preparo de pregação de um pastor e autor brasileiro: estudos de capítulo, vidas de personagens, esboços, glossário do hebraico e do grego, sermões, livros, anotações do caderno de meditação e um app que transforma tudo isso em painéis de leitura, apresentação e devocional.

> **Abrir os painéis:** [brenonardone.github.io/Bemidbar](https://brenonardone.github.io/Bemidbar/)
>
> Tudo está em **português**. As citações bíblicas seguem a ordem **Almeida Revista e Atualizada (ARA) → ESV (inglês) → hebraico (com transliteração) → grego (transliterado)**. Os textos citados de memória levam o aviso "confira na sua Bíblia", e os "comentários famosos" são sínteses, não citações literais.

---

## O que há aqui

| | Conteúdo |
|---|---|
| **335 estudos bíblicos** | Estudos de capítulo (e 7 temáticos), cada um com 13 partes, da observação do texto até "o caminho para a cruz" |
| **10 personagens** | Abel, Caim, Noé, Abraão, Isaque, Esaú, Jacó, José, Moisés e Arão: a vida inteira, do começo ao fim, em 10 a 24 capítulos cada |
| **Esboços e glossário** | Saem sozinhos dos estudos: cada estudo gera o seu esboço homilético e as suas palavras-chave no hebraico e no grego |
| **Sermões** | *O Comum Extraordinário*: sermões pregados no canal, com a versão reescrita e a análise |
| **Livros do autor** | *A Majestade de Cristo* e *Enchei-vos do Espírito* |
| **Estudos de livros** | Fichamentos e estudos de leituras: Tozer (*Em Busca de Deus*), Andrew Murray (*Humildade*), Spurgeon (*Lições aos Meus Alunos*), Irmão Lawrence (*Praticando a Presença de Deus*) |
| **Pregadores** | Tozer, Spurgeon, Wesley, Dick Woodward e Thomas Manton: vida, teologia, como pregavam e lições para o nosso púlpito; em Spurgeon, fichamentos de 33 sermões narrados em português pelo canal Spurgeon TV e mais sermões por livro da Bíblia (Salmos: 348; Pentateuco: 123; Josué a Ester: 104; Jó a Cantares: 152; Isaías a Malaquias: 227; Mateus a Atos: 369; Romanos a Apocalipse: 484) com esboço homilético e aplicações (sem as transcrições); em Thomas Manton, fichamentos de 265 leituras de sermões no YouTube (Antigo Testamento: 62; Evangelhos: 67; Romanos: 75; Cartas: 61) e 104 do comentário de Tiago, também com esboço homilético e aplicações |
| **Encontro com a Palavra** | Fichamentos, minuto a minuto, do curso do Dr. Dick Woodward (Mini Bible College) |
| **Cenários em 3D** | Maquetes no Blender da Arca de Noé e do Tabernáculo, com as medidas do texto bíblico |
| **Anotações** | Cópia fiel das meditações do caderno do pastor, por passagem |
| **Estudos semanais** | Estudos de série (Mateus 5, Efésios) com léxicos e comentários clássicos de domínio público |

### Onde está cada livro da Bíblia

| Painel | Livros | Situação |
|---|---|---|
| **Pentateuco** | Gênesis a Deuteronômio | **completo** (187 capítulos) |
| **Históricos** | Josué a Ester | Josué completo; estudos de 1 e 2 Reis |
| **Poéticos** | Jó a Cantares | estudos de Salmos |
| **Profetas** | Isaías a Malaquias | **os 12 profetas menores completos**; estudos de Isaías e Daniel |
| **Evangelhos e Atos** | Mateus a Atos | estudos de Lucas e Atos |
| **Cartas e Apocalipse** | Romanos a Apocalipse | Gálatas, Efésios, Colossenses, 1 Timóteo, Tiago, 1 Pedro, Filemom, 2 e 3 João e Judas completos; estudos de 2 Coríntios, Hebreus e Apocalipse |
| **Livros e sermões** | — | sermões, livros, estudos de livros, pregadores, Encontro com a Palavra, temas |
| **Personagens** | — | as 10 vidas, em tabela, na ordem da Bíblia |
| **Anotações** | — | as meditações do caderno (Salmo 63) |

---


## Devarim (sermões)

Na pasta [`devarim/`](devarim/) fica o **Devarim**, um aplicativo à parte para desenvolver, editar e pregar sermões expositivos a partir de um texto-base: editor por blocos com perguntas-guia, exposição versículo por versículo, modo Púlpito, slides e exportação em PDF, Word e Markdown. Site: https://brenonardone.github.io/Bemidbar/devarim/. Os sermões ficam no aparelho; a pasta `devarim/sermoes/` não vai para o repositório. Em Ajustes, dá para ligar a **sincronização** com um arquivo `dados.json` num repositório do GitHub (com token que fica só no aparelho); **use um repositório privado**, porque num público qualquer pessoa pode ler os sermões. Detalhes no [README do Devarim](devarim/README.md).

## Salmos (estudo dos Salmos)

Na pasta [`salmos/`](salmos/) fica o **Salmos**, um aplicativo à parte com o estudo completo de cada salmo, compilado de sermões e estudos de autores reformados encontrados no YouTube. O pastor manda o arquivo `salmo_NNN.json` (gerado pelo robô `salmos.py`) na conversa, e o Claude Code segue o [`salmos/PROMPT.md`](salmos/PROMPT.md): lê todas as transcrições, escreve o estudo em `salmos/estudos/` e publica em https://brenonardone.github.io/Bemidbar/salmos/. As transcrições não vão para o repositório; entra só o estudo. **Salmos estudados: 2 de 150** (Salmo 1, com 16 pregadores e 33 vídeos lidos; Salmo 2, com 16 pregadores e 22 vídeos lidos; tudo o que eles ensinaram está no estudo, com o nome de quem falou).

## O app

O app (`app/`) lê os arquivos Markdown do repositório e gera **um painel por grupo** (um arquivo HTML único, que funciona sozinho, sem servidor). Cada painel tem só o seu conteúdo e links para os outros.

```bash
cd app
npm install
npm run build        # gera app/dist/<painel>.html
npm run typecheck    # confere o TypeScript
```

Os painéis prontos estão em [`app/dist/`](app/dist/) e abrem direto no navegador, pelo GitHub Pages:

**🌐 [brenonardone.github.io/Bemidbar](https://brenonardone.github.io/Bemidbar/)**

- [Pentateuco](https://brenonardone.github.io/Bemidbar/app/dist/pentateuco.html)
- [Históricos](https://brenonardone.github.io/Bemidbar/app/dist/historicos.html)
- [Poéticos](https://brenonardone.github.io/Bemidbar/app/dist/poeticos.html)
- [Profetas](https://brenonardone.github.io/Bemidbar/app/dist/profetas.html)
- [Evangelhos e Atos](https://brenonardone.github.io/Bemidbar/app/dist/evangelhos.html)
- [Cartas e Apocalipse](https://brenonardone.github.io/Bemidbar/app/dist/cartas.html)
- [Personagens](https://brenonardone.github.io/Bemidbar/app/dist/personagens.html)
- [Livros e sermões](https://brenonardone.github.io/Bemidbar/app/dist/livros.html)
- [Anotações](https://brenonardone.github.io/Bemidbar/app/dist/anotacoes.html)

Também dá para baixar o repositório e abrir o arquivo do painel no computador.

### Instalar no celular (aplicativo)

O site é um aplicativo instalável (PWA): ícone próprio, tela cheia e leitura sem internet. Ele se atualiza sozinho sempre que há conexão.

- **Android (Chrome):** abra o site → menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").
- **iPhone (Safari):** abra o site → **Compartilhar** → **Adicionar à Tela de Início**.
- **Sem internet:** na página inicial, **Guardar no aparelho** baixa os 9 painéis (cerca de 30 MB); os painéis abertos também ficam guardados.

### O que cada painel faz

- **Abas:** Início, Estudos, Esboços Homiléticos, Estudos de Livros, Glossário, Cenários, O Comum Extraordinário, Personagens, Pregadores, Encontro com a Palavra, Manuscritos e Outros painéis. Cada painel mostra só as abas que têm conteúdo.
- **Busca:** por palavra, tema ou passagem bíblica (ex.: "Rm 8:28", "graça", "Moisés").
- **Apresentação:** transforma o estudo numa aula de até 20 slides, no mesmo visual do painel (papel liso, um campo vinho para o texto bíblico, trilha de slides), com relógio e tempo de leitura calculado pelo tamanho do texto (ritmo calmo, normal ou rápido).
- **🎯 Mensagem Alvo:** um devocional rápido, em poucos slides, direto ao ponto: a verdade central, os pontos com uma linha de explicação, Cristo no texto, aplicações para a vida pessoal, a família e a igreja, perguntas para refletir e um passo para a semana.
- **⤓ Exportar PDF:** o estudo inteiro em PDF (nos personagens, a vida completa num só arquivo, com capa e índice).
- **Esboços e Glossário automáticos:** a parte 7 de cada estudo (divisão homilética) entra na aba Esboços; a tabela de palavras-chave do hebraico e do grego entra no Glossário.

### O visual

Um design system próprio, definido em tokens no topo de `app/src/styles.css`: papel calmo, tinta firme e um único acento cor de vinho; serifa para ler a Escritura e sans para operar a ferramenta; tema claro e escuro; tabelas, listas e fios finos no lugar de enfeites.

### Como o código está organizado

| Arquivo | O que faz |
|---|---|
| `app/scripts/build.ts` | lê os Markdown, monta os dados de cada painel e grava `dist/<painel>.html` |
| `app/src/main.ts` | as telas do painel: abas, busca, leitor, personagens |
| `app/src/apresentacao.ts` | o modo Apresentação e a Mensagem Alvo |
| `app/src/pdf.ts` | a exportação em PDF |
| `app/src/refs.ts` | reconhece as referências bíblicas no texto |
| `app/src/styles.css` | o visual |
| `app/paineis.json` | os links dos painéis publicados |

---

## Mapa das pastas

```
app/
  estudos/<Livro>/NN - Livro C.md   estudos de capítulo (13 partes)
  estudos/Temas/                    estudos temáticos
  personagens/<Nome - textos>/      uma pasta por personagem, um .md por capítulo da vida
  anotacoes/<Livro>/<Passagem>.md   as meditações do caderno
  esbocos/                          esboços avulsos
  glossario/                        termos do hebraico citados no NT
  leituras/<Título - Autor>/        estudos de livros (fichamento e estudo por capítulo)
  pregadores/<Nome - período>/      vidas de pregadores
  encontro/Parte NN - Livros/       fichamentos do Encontro com a Palavra
  cenarios/<Nome>/                  cenários 3D (cenario.md e as imagens)
  modelo-estudo.md                  o modelo de 13 partes
  modelo-personagem.md              o modelo de personagem
  dist/                             os painéis gerados
O Comum Extraordinario/             sermões do canal e os livros do autor
livros/                             os livros do autor (.docx)
Estudos Semanais/                   estudos de série, com léxicos e comentários
Estudos Biblicos/                   estudos avulsos
CLAUDE.md                           as regras de trabalho do projeto
```

---

## Como cada coisa é feita

### Estudo de capítulo: 13 partes ([`app/modelo-estudo.md`](app/modelo-estudo.md))
1. Informações básicas · 2. Considerações iniciais · 3. Panorama e contexto · 4. Exposição fiel (por trechos, com o texto nas quatro línguas) · 5. Exegese (palavras-chave no original) · 6. Hermenêutica (cuidados de leitura e leitura cristocêntrica) · 7. Divisão homilética · 8. Perguntas provocativas · 9. Ilustrações · 10. Comentários famosos · 11. Aplicações · 12. **O caminho para a cruz** · 13. Considerações finais (frase-síntese e oração)

### Personagem ([`app/modelo-personagem.md`](app/modelo-personagem.md))
Um estudo direto e completo da vida, do começo ao fim: `00 - Quem foi`, um capítulo para cada fase da vida (cada um com 16 seções: ficha, o que aconteceu, observação, contexto, temas, texto-chave nas quatro línguas, palavras do original, as pessoas da história, por que aconteceu, o que o texto descreve e o que aprova, o que revela de Deus, outras passagens e Cristo, a grande pergunta, para a vida hoje, o que disseram, para o púlpito) e, no fim, `Caráter, teologia e Cristo`, `Para o púlpito` e `O que disseram`.

### Anotações
Cópia fiel do caderno, só com a ortografia e a gramática corrigidas, sem acrescentar, resumir nem comentar. Tudo o que chega sobre a mesma passagem vai para o mesmo arquivo, com a data.

### Princípios
- Fiel ao texto e honesto com as questões difíceis: o estudo separa o que o texto **descreve** do que ele **aprova**.
- Cristo em todo o texto, sem tipologia forçada.
- Sem heróis perfeitos nem moralismo raso.
- O que não está no texto bíblico (tradições, reconstruções, cálculos de idade, medidas não dadas) vem marcado como tal.

---

## Direitos e fontes

- Os estudos, sermões, anotações e livros são do autor.
- Os fichamentos de livros e do curso de Woodward são **resumos**, com citações curtas e a indicação da página ou do minuto. O texto dos livros, as fotos das páginas e as transcrições completas das aulas **nunca entram no repositório**.
- Os comentários dos **Estudos Semanais** são obras clássicas de domínio público (Matthew Henry, Calvino, Adam Clarke, Gill, Bengel, Vincent e outros).
- As sínteses de outros autores levam aviso para conferir na obra original.

*"Eis que a levarei ao deserto e lhe falarei ao coração."* (Oseias 2:14, ARA; confira na sua Bíblia.)
