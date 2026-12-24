# Salmos: prompt de trabalho

Este é o prompt do app **Salmos** (`salmos/`). Ele vale sempre que o pastor mandar na conversa um ou mais arquivos `salmo_NNN.json`. Esses arquivos são gerados pelo robô `salmos.py` (repositório Analogffkt), que pesquisa no YouTube sermões e estudos de autores reformados sobre um salmo e copia as transcrições.

Siga também o `CLAUDE.md` da raiz: responda em português; faça uma pergunta por vez; depois de publicar, faça o commit e o push no branch de trabalho e no `main`. **No app Salmos vale a regra de linguagem abaixo, que substitui a ordem das quatro línguas do `CLAUDE.md`: os versículos entram só em português (ARA), com um aviso único no topo para conferir na Bíblia.**

## Linguagem (pedido do pastor, permanente)

O estudo precisa ser lido e entendido por qualquer pessoa, do pescador que mal sabe ler ao teólogo. Por isso:
- **Claro e prático:** frases curtas, palavras do dia a dia, imagens concretas, tom espiritual e caloroso. Profundo, mas simples.
- **Sem tabelas.** Use parágrafos curtos e listas simples.
- **Sem traduções longas:** nada de inglês, hebraico ou grego escritos por extenso, nem transliterações. Quando uma palavra do original ajudar, explique o sentido em português numa frase ("a palavra usada aqui lembra alguém que repete baixinho").
- **Sem termos difíceis:** nada de jargão (merisma, tipologia, sobrescrito, Septuaginta, terceiro uso da lei, hermenêutica...). Se um termo da fé for necessário (justificar, graça, aliança), explique em palavras simples.
- **Sem notas técnicas espalhadas:** um aviso só, no topo, para conferir os versículos na Bíblia; nada de "(nota do estudo; confira)" em cada parágrafo.
- **Referências bíblicas** por extenso e curtas: "(João 7:37)", não "(Jo 7:37-39; cf. Ez 47:12)". Poucas e bem escolhidas.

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
- **Tudo o que as transcrições ensinam entra no estudo, espalhado pelas partes, sempre com o nome de quem falou no fim da frase, em itálico:** "A árvore não é cano: a água que entra vira fruto. *(Augusto Brayner)*". Quando vários dizem a mesma coisa, junte numa frase e ponha os nomes: *(Spurgeon, Lloyd-Jones, John Piper)*. (Pedido do pastor, 24/12/2026.)
- Para isso, leia cada transcrição inteira e monte primeiro um dossiê por assunto (cada versículo e cada tema), com o autor em cada item; depois escreva o estudo a partir do dossiê.
- O que vier do seu conhecimento (contexto, sentido das palavras) entra sem nome de pregador; **nunca** atribua a um pregador o que ele não disse.
- Quando os autores discordarem, mostre as posições lado a lado e diga qual leitura o texto sustenta melhor, com o motivo. Não esconda a divergência.
- A leitura é reformada: soberania de Deus, graça, aliança, Cristo como centro das Escrituras, Lei e Evangelho.
- **Direitos autorais:** o JSON e as transcrições **nunca** vão para o repositório (ele é público). Se precisar guardar o arquivo durante o trabalho, use `salmos/fontes/`, que fica no `.gitignore`. No repositório entra só o estudo.

## Modelo do estudo (`salmos/estudos/Salmo NNN.md`)

> **Modelo aprovado pelo pastor (24/12/2026): o estudo do Salmo 1 (`salmos/estudos/Salmo 001.md`) é a referência de estrutura, tom e nível de detalhe. Todo salmo novo segue exatamente essa estrutura.** Como foi feito: (1) ler cada transcrição inteira; (2) montar um dossiê por assunto (introdução ao livro, o salmo como porta, a divisão do salmo, cada versículo por temas, Jesus, outros temas, aplicações, ilustrações, frases, esboços), com o autor em cada item; (3) escrever cada parte a partir do dossiê, juntando ensinos iguais numa frase com todos os nomes; (4) em cada versículo: "O que o texto diz", os temas com os ensinos (item com palavra em negrito no começo e o nome em itálico no fim), "Imagens para entender" e "Para guardar".

Didático e bem estruturado, sem perder a simplicidade: cada parte com subtítulos curtos, listas e um "Para guardar" no fim dos blocos principais. Os pregadores entram em todas as partes, com o nome em itálico no fim da frase.

```markdown
---
salmo: NNN
titulo: <título curto>
livro_do_saltério: <I a V>
genero: <palavra simples>
autores: [<pregadores que entraram>]
videos_lidos: <n>
videos_usados: <n>
atualizado_em: AAAA-MM-DD
---

# Salmo N: <título>

*Aviso único: versículos de memória (confira na Bíblia) e falas dos pregadores tiradas de transcrições automáticas (confira no vídeo antes de citar).*

## 1. O salmo em uma frase
A mensagem numa frase, o versículo para guardar e "Em resumo": 3 a 5 linhas com o caminho do estudo.

## 2. O texto
O salmo na ARA, versículo por versículo.

## 3. Para entender o salmo
Subtítulos: o livro dos Salmos; o lugar deste salmo; quem escreveu e quando. Com o que os pregadores disseram (com nome).

## 4. O caminho do salmo
As partes do salmo em lista; depois "Como os pregadores dividem o salmo" (uma linha por divisão, com nome).

## 5. Versículo por versículo
Uma subseção por versículo (### Versículo 1: <título>), cada uma com:
- **O que o texto diz** (explicação simples);
- **O que os pregadores ensinam** (lista, um ensino por item, com nome);
- **Imagens para entender** (ilustrações dos pregadores, com nome);
- **Para guardar** (uma frase).

## 6. Perguntas que o salmo responde
As perguntas do salmo e as do pastor, respondidas com clareza e com o que os pregadores disseram (com nome).

## 7. Jesus no salmo
Como o salmo aponta para Jesus e para a cruz, com o que os pregadores disseram (com nome), e uma frase para guardar.

## 8. Os pregadores
"Onde todos concordam", "Onde eles se diferenciam" (com a avaliação) e uma apresentação curta de cada pregador: quem é, a mensagem dele e os vídeos (links).

## 9. Para a vida
Para você, para a sua casa, para a igreja e para o mundo, com as aplicações dos pregadores (com nome).

## 10. Para conversar em grupo
De 8 a 12 perguntas simples.

## 11. Para pregar
Um esboço principal e os esboços que os pregadores usaram (com nome).

## 12. No material do pastor

## 13. Oração

## Fontes
Lista simples: pregador (canal): [título](link), duração. Depois, os que ficaram de fora e por quê, e os que ainda não têm transcrição.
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
