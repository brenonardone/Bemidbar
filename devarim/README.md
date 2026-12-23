# Devarim · דְּבָרִים

*"Palavras"*, o nome hebraico de Deuteronômio. Um aplicativo para **desenvolver, editar e pregar sermões expositivos**, sempre a partir de um versículo ou perícope.

Site: https://brenonardone.github.io/Bemidbar/devarim/ (instalável no celular, funciona sem internet).

## Princípios
- **Não existe sermão sem texto-base.** Ao criar, escolhe-se livro, capítulo, versículo inicial e final (um só versículo também vale).
- O texto-base fica **sempre visível** ao lado da edição (no celular, num painel que abre e fecha). O projeto não traz texto bíblico de uso livre: o pastor **cola** o texto da sua Bíblia; com os números dos versículos, cada um vai para o seu bloco.
- A **exposição se divide sozinha**, um bloco por versículo (ponto, observação, palavras-chave, nuances, referências cruzadas e aplicação).
- O app **não escreve o sermão**: cada bloco traz perguntas-guia.

## Blocos
1. Título, referência, data, ocasião e público
2. Oração e busca do Espírito
3. Contexto (histórico, literário, canônico)
4. Ideia central em uma frase
5. Introdução
6. Exposição versículo por versículo
7. Cristo no texto
8. Ilustrações
9. Aplicações (coração, casa, igreja, mundo)
10. Conclusão e apelo
11. Anotações livres

Blocos e pontos podem ser acrescentados, removidos e reordenados; há também o "bloco livre".

## Recursos
- **Salvamento automático** no aparelho (IndexedDB), a cada alteração.
- **Status:** rascunho, revisão, pronto, pregado. Lista com busca por livro, referência e status.
- **Exportar sermão completo** (botão sempre visível): PDF (letra serifada grande, páginas numeradas, títulos que nunca ficam sozinhos no pé da página), Word (.docx) e Markdown, com ou sem as anotações livres. Nome: `devarim-livro-capitulo-versiculos-data`. Aviso de "alterações não exportadas".
- **Importar** sermão em Markdown (o formato exportado volta sem perda; Markdown comum também, pela referência e pelos títulos `##`).
- **Modo Púlpito:** letra grande, alto contraste (escuro ou claro), cronômetro com meta e a tela sempre acesa.
- **Slides** no visual do Bemidbar.
- **Estudo no Bemidbar:** link para o estudo do mesmo capítulo, quando existe.
- **Checklist:** os pontos nascem do texto? Há uma só ideia central? Cada ponto termina em aplicação?

## Onde ficam os sermões
No próprio aparelho. As exportações vão para `devarim/sermoes/` (no computador, escolhendo a pasta uma vez, em Chrome ou Edge) ou para Downloads. **A pasta `devarim/sermoes/` fica fora do Git**: o repositório é público e nenhum sermão é publicado sem pedido do pastor.

## Técnica
TypeScript + esbuild, CSS com os mesmos tokens do Bemidbar, jsPDF (PDF com texto de verdade e a fonte FreeSerif embutida, em `fontes/`), docx (Word), PWA (`manifest.webmanifest`, `sw.js`, cache `devarim-v1`).

```
cd devarim && npm install && npm run build   # gera devarim/dist/
```
O build lê, sem alterar, `app/estudos/` do Bemidbar para os links de estudo. O GitHub Pages copia `devarim/dist/` para `/devarim/`.

**Limite conhecido:** no PDF, palavras em hebraico (escrita da direita para a esquerda) podem sair com as letras na ordem invertida; no Word saem corretas.
