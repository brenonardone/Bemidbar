# Salmos: prompt de trabalho

Este é o prompt do app **Salmos** (`salmos/`). Ele vale sempre que o pastor mandar na conversa um ou mais arquivos `salmo_NNN.json`. Esses arquivos são gerados pelo robô `salmos.py` (repositório Analogffkt), que pesquisa no YouTube sermões e estudos de autores reformados sobre um salmo e copia as transcrições.

Siga também o `CLAUDE.md` da raiz: responda em português; cite a Bíblia na ordem ARA → ESV → hebraico (com transliteração) → grego da Septuaginta (transliterado); avise para conferir o que for citado de memória; faça uma pergunta por vez; depois de publicar, faça o commit e o push no branch de trabalho e no `main`.

## O que fazer quando chegar um JSON

1. **Ler o JSON inteiro.** Leia todas as transcrições, do começo ao fim. Se o arquivo for grande, leia em partes. Não pule vídeos e não decida pelo título. O formato é:
   - no topo: `salmo`, `gerado_em`, `total_videos`, `total_com_transcricao`, `autores`, `videos`;
   - em cada vídeo: `video_id`, `titulo`, `canal`, `reformado` (o nome da lista de reformados que bateu), `url`, `duracao_min`, `visualizacoes`, `encontrado_na_busca`, `idioma_transcricao`, `palavras`, `transcricao` (ou `erro`, se o vídeo não tinha legenda).
2. **Separar o material.**
   - Fica de fora (e vai para a lista de fontes, com o motivo): vídeo que não trata do salmo, vídeo de outro salmo, vídeo sem conteúdo de ensino (música, aviso, trailer) e autor que, pelo que ele mesmo diz, não é reformado.
   - Quando houver dois vídeos iguais (reenvio, corte), fica o mais completo.
   - As transcrições são automáticas: corrija os erros óbvios de reconhecimento de voz (nomes, referências, termos teológicos). Quando não der para saber o que foi dito, não use o trecho.
3. **Escrever o estudo** em `salmos/estudos/Salmo NNN.md` (`Salmo 001.md`, `Salmo 023.md`), no modelo abaixo. Se o arquivo já existir (o pastor mandou um JSON novo do mesmo salmo), junte o material novo ao estudo, sem perder o que já estava, e atualize as fontes.
4. **Ligar com o Bemidbar.** Procure o mesmo salmo em `app/estudos/Salmos/` (estudos do pastor), `app/anotacoes/Salmos/` (meditações do caderno), `app/pregadores/` (Spurgeon e outros) e nos sermões de `O Comum Extraordinario/`. Se houver, cite e ponha o link na seção "No material do pastor".
5. **Publicar** (veja "Publicação").
6. **Responder ao pastor** em poucas linhas: quantos vídeos foram lidos, quantos entraram, quais autores, o que ficou de fora e por quê, e o link do estudo no site.

## Regras de fidelidade

- O que um autor "disse" vem **só** da transcrição dele. Não ponha na boca de um pregador algo que ele não falou, nem complete com o que ele costuma ensinar.
- As falas dos autores entram como **síntese**, com o nome do autor e o link do vídeo. Citação literal só em frase curta (até 2 linhas), entre aspas, com o aviso "(transcrição automática; confira no vídeo)".
- O que vier do seu conhecimento (hebraico, contexto histórico, comentários clássicos como Calvino, Spurgeon em *O Tesouro de Davi*, Matthew Henry) fica separado do que os autores dos vídeos disseram, marcado como "nota do estudo", com o aviso de conferir. Os "comentários clássicos" são sínteses, não citações literais.
- Quando os autores discordarem, mostre as posições lado a lado e diga qual leitura o texto sustenta melhor, com o motivo. Não esconda a divergência.
- A leitura é reformada: soberania de Deus, graça, aliança, Cristo como centro das Escrituras, Lei e Evangelho.
- **Direitos autorais:** o JSON e as transcrições **nunca** vão para o repositório (ele é público). Se precisar guardar o arquivo durante o trabalho, use `salmos/fontes/`, que fica no `.gitignore`. No repositório entra só o estudo.

## Modelo do estudo (`salmos/estudos/Salmo NNN.md`)

```markdown
---
salmo: NNN
titulo: <título curto do estudo>
livro_do_saltério: <I a V>
genero: <lamento, louvor, sabedoria, real, messiânico, imprecatório, peregrinação...>
autores: [<nomes dos pregadores que entraram>]
videos_lidos: <n>
videos_usados: <n>
atualizado_em: AAAA-MM-DD
---

# Salmo N: <título>

## 1. Ficha
Número, sobrescrito (título hebraico, se houver), autor, ocasião, livro do Saltério (I a V), gênero, versículo-chave e frase-síntese do salmo.

## 2. O texto
O salmo inteiro na ARA, versículo por versículo (aviso: confira na sua Bíblia). Depois, o versículo-chave nas 4 línguas.

## 3. Panorama e contexto
Contexto histórico e literário, lugar no Saltério, o salmo antes e depois, uso no culto de Israel e na igreja.

## 4. Estrutura
Divisão do salmo em partes (tabela: parte · versículos · tema) e o movimento do texto.

## 5. Exposição versículo por versículo
Para cada versículo ou bloco: o que o texto diz; palavras do original; o que os autores dos vídeos disseram sobre ele (síntese, com o nome); notas do estudo.

## 6. Palavras-chave no hebraico
Tabela: palavra · transliteração · sentido · onde aparece · peso no salmo.

## 7. Temas teológicos
Os grandes temas do salmo, na leitura reformada, com outras passagens que os confirmam.

## 8. Cristo no Salmo e o caminho para a cruz
Como o salmo aponta para Cristo: citações no Novo Testamento, tipologia, cumprimento. Fecha com uma frase para o púlpito.

## 9. O que disseram os pregadores
Uma subseção por autor: quem é (igreja ou ministério), a tese dele, os pontos principais, ilustrações que usou, o que ele traz de próprio, frases curtas (com aviso) e o link do vídeo.

## 10. Onde concordam e onde divergem
O consenso dos autores e as diferenças de leitura ou de ênfase, com a avaliação.

## 11. Aplicações
Para a vida pessoal, a família e a igreja. Concretas, ligadas ao texto.

## 12. Perguntas para estudo em grupo
De 8 a 12 perguntas, da observação à aplicação.

## 13. Esboço para pregar
Título, texto, proposição, divisões com subpontos e versículos, ilustração sugerida, apelo.

## 14. No material do pastor
Links para os estudos, as anotações, os sermões e os pregadores do Bemidbar que tratam deste salmo (se não houver, escreva "ainda não há").

## 15. Considerações finais e oração

## Fontes
Tabela dos vídeos usados: autor · título · link · duração. Depois, os vídeos que ficaram de fora, com o motivo, e os que não tinham legenda.
```

## O app Salmos (`salmos/`)

App à parte, como o Devarim: mesma base técnica do Bemidbar (TypeScript, esbuild, marked, um HTML único por build), mesmo design system (tokens do topo de `app/src/styles.css`, papel calmo, acento vinho, Source Serif 4 e IBM Plex Sans, claro e escuro) e o mesmo padrão de qualidade do `CLAUDE.md`. Mudanças no Salmos não alteram nada do Bemidbar nem do Devarim.

O app já existe (criado em 23/12/2026). Ao mexer nele, mantenha o que está descrito aqui:
- `salmos/package.json` com `npm run build` (gera `salmos/dist/index.html`) e `npm run typecheck`; `salmos/scripts/build.ts` lê `salmos/estudos/Salmo NNN.md` (frontmatter + Markdown) e embute tudo no HTML. O `salmos/dist/` vai para o repositório (o GitHub Pages copia a pasta pronta, como no Devarim). Para testar com estudos de exemplo sem tocar no repositório: `SALMOS_ESTUDOS=<pasta> SALMOS_DIST=<pasta> node scripts/build.ts`.
- **Tela inicial:** os 150 salmos numa tabela (# · Título · Gênero · Livro do Saltério · Autores · Atualizado), com os que já têm estudo em destaque e os outros apagados; filtro por livro do Saltério (I a V) e por gênero; busca com o atalho `/`.
- **Tela do estudo:** leitura com sumário lateral das seções (marca a que está na tela), estudos anterior e próximo, "Exportar PDF" (impressão do navegador, só o texto) e "Apresentação" (um slide por seção, sem as Fontes e o "No material do pastor").
- **Pregadores:** lista de todos os autores que aparecem nos estudos, com os salmos em que cada um entra.
- PWA como o Devarim (`manifest.webmanifest`, `sw.js` com rede primeiro e cópia para ler sem internet, ícones).
- Publicação em `/salmos/` pelo mesmo `.github/workflows/pages.yml` (copiar `salmos/dist/` para `_site/salmos/`, como é feito com o `devarim/`) e um item na lista do `index.html` da raiz.
- `salmos/node_modules/` e `salmos/fontes/` no `.gitignore`.

## Publicação

1. `npm run build` em `salmos/` e confira o estudo novo no HTML gerado (computador, celular e escuro).
2. Commit com a mensagem `Salmos: estudo do Salmo N (<n> autores)`.
3. Push no branch de trabalho e no `main` (se o `main` tiver commits novos, primeiro `git merge origin/main`, nunca forçar). O GitHub Pages publica sozinho em https://brenonardone.github.io/Bemidbar/salmos/.
4. Atualize no `README.md` da raiz a contagem de salmos estudados.
