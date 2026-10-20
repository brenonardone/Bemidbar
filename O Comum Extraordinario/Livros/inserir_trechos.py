"""Gera cópias dos livros com os trechos dos sermões 01 e 02 inseridos (destacados em amarelo).

Não altera os arquivos originais. Uso:
    python inserir_trechos.py
"""
import copy
from pathlib import Path

import docx
from docx.enum.text import WD_COLOR_INDEX

PASTA = Path(__file__).parent


def achar(doc, inicio):
    for p in doc.paragraphs:
        if p.text.startswith(inicio):
            return p
    raise ValueError(f"Âncora não encontrada: {inicio!r}")


def novo_apos(ancora_el, modelo_par):
    """Cria um parágrafo vazio com a formatação de `modelo_par`, logo depois de `ancora_el`."""
    el = copy.deepcopy(modelo_par._p)
    for filho in list(el):
        if filho.tag != docx.oxml.ns.qn("w:pPr"):
            el.remove(filho)
    ancora_el.addnext(el)
    return docx.text.paragraph.Paragraph(el, modelo_par._parent)


def run(par, texto, bold=None, italic=None):
    r = par.add_run(texto)
    r.bold, r.italic = bold, italic
    r.font.highlight_color = WD_COLOR_INDEX.YELLOW
    return r


def inserir_paragrafos(doc, ancora_txt, textos, modelo_txt=None):
    """Insere parágrafos de prosa (estilo do modelo) depois da âncora, na ordem dada."""
    ancora = achar(doc, ancora_txt)
    modelo = achar(doc, modelo_txt) if modelo_txt else ancora
    atual = ancora._p
    for t in textos:
        p = novo_apos(atual, modelo)
        run(p, t)
        atual = p._p
    return atual


def inserir_secao(doc, ancora_txt, titulo, itens, modelo_titulo, modelo_item):
    """Insere um subtítulo (Heading 3 do livro) e itens 'Negrito. Texto' depois da âncora."""
    atual = achar(doc, ancora_txt)._p
    mt, mi = achar(doc, modelo_titulo), achar(doc, modelo_item)
    if titulo:
        h = novo_apos(atual, mt)
        run(h, titulo)
        atual = h._p
    for negrito, resto in itens:
        p = novo_apos(atual, mi)
        run(p, negrito if negrito.endswith(" ") else negrito + " ", bold=True)
        run(p, resto)
        atual = p._p
    return atual


def acrescentar_refs(doc, ancora_txt, refs):
    run(achar(doc, ancora_txt), " · " + refs)


# ---------------------------------------------------------------- A Majestade de Cristo
m = docx.Document(PASTA / "A_Majestade_de_Cristo.docx")

# Cap. 1 — depois do parágrafo sobre Levi (Sermão 01, Sl 16:5-6)
inserir_paragrafos(m, "Houve uma tribo, entre as doze", [
    "Quando chegou a hora de repartir a terra, ninguém escolheu o próprio lote. As pedras foram lançadas, e as cordas de medir desceram onde uma mão invisível quis. Séculos depois, um rei olhou para essas mesmas cordas e cantou que elas tinham caído para ele em lugares amenos. Não disse que ganhou a melhor terra; disse que Aquele que segura a sorte de cada um tinha segurado também a dele. Quem tem a Deus por porção não precisa invejar o mapa de ninguém. O amparo da sua herança não é o tamanho do terreno, mas a mão que o sustenta.",
])

# Cap. 4 — depois de "primogênito dentre os mortos" (Sermão 01, Sl 16:8-11)
inserir_paragrafos(m, "Esse mesmo Cristo glorioso é a Cabeça da Igreja", [
    "Há dois túmulos na mesma cidade. Um deles, o de um rei amado, cantor de salmos e vencedor de gigantes, continuou ocupado por gerações; qualquer um podia apontar o lugar e dizer: ele está aqui. O outro, emprestado às pressas por um homem rico para um condenado sem posses, ficou vazio em três dias. E foi justamente o rei do primeiro túmulo quem tinha cantado, mil anos antes, sobre o segundo: não deixarás a minha alma na morte, nem permitirás que o teu Santo veja corrupção. Ele cantava sobre si e sobre Outro, e só o Outro cumpriu por inteiro o que o cântico prometia.",
    "O Filho de Davi viveu o que Davi apenas desejou. Pôs o Pai sempre diante de si, em cada manhã escondida e em cada multidão, e por isso nem a sepultura conseguiu abalá-lo. A presença contínua que o salmista pedia como graça, Ele a viveu como natureza, e agora a reparte com todos os que estão nEle.",
])

# Cap. 5 — depois do parágrafo de Abraão / Isaías 53 (Sermão 02, At 8)
inserir_paragrafos(m, "Abraão sobe o Moriá com Isaque", [
    "Essa mesma profecia, séculos depois, estava aberta no colo de um estrangeiro, sacolejando numa carruagem por uma estrada deserta. Era rico, poderoso, guardião do tesouro de uma rainha, e mesmo assim tinha viajado de muito longe para adorar e ficado do lado de fora, porque a própria Lei fechava a porta da congregação para alguém como ele. Lia sobre um cordeiro levado ao matadouro, humilhado, cortado da terra sem deixar descendência, e não sabia de quem se tratava. Bastou que alguém, começando por aquela página, lhe anunciasse um nome.",
    "Poucas colunas adiante, no mesmo rolo, havia uma promessa esperando por ele: que o eunuco não dissesse mais \"sou uma árvore seca\", porque receberia, dentro dos muros da casa de Deus, um nome melhor do que filhos e filhas. Pela Lei, tudo o impedia; pelo Cordeiro, nada. Por isso, diante da primeira água que viu, ele perguntou \"que impede?\", e seguiu viagem cheio de alegria.",
])

acrescentar_refs(m, "Ezequiel 36:26 · Marcos 2:17", "Josué 14:1-2 · Salmo 16:5-6")
acrescentar_refs(m, "Colossenses 1:15-20; 2:9", "Salmo 16:8-11 · Atos 2:25-31; 13:35-37 · Mateus 27:57-60; 28:6")
acrescentar_refs(m, "Gênesis 3:8-24 · Gênesis 3:15", "Atos 8:26-39 · Isaías 53:7-8; 56:3-5 · Deuteronômio 23:1 · Efésios 2:13-19")
m.save(PASTA / "A_Majestade_de_Cristo - com trechos dos sermoes.docx")

# ---------------------------------------------------------------- Enchei-vos do Espírito
e = docx.Document(PASTA / "Enchei-vos_do_Espirito.docx")
H3, ITEM = "Quando você fala o que não devia", "Peça guarda para a próxima vez."

# Cap. 3 — O que impede a plenitude (Sermão 02)
inserir_secao(e, "Peça guarda para a próxima vez.", "Quando a desculpa vira impedimento", [
    ("Pergunte o que te impede, não quem te impede.", "Muitas vezes o maior obstáculo à plenitude não está do lado de fora, está na desculpa que repetimos para nós mesmos. \"Diz o preguiçoso: Um leão está no caminho\" (Provérbios 26:13)."),
    ("Desmascare as duas mentiras.", "Antes do pecado, o inimigo sopra que ele não faz mal; depois da queda, sopra que agora não há mais jeito. A primeira é desmentida pelo fim que a cobiça produz (Tiago 1:14-15); a segunda, pela fidelidade de quem perdoa (1 João 1:9; Romanos 8:1). Ele é o pai da mentira (João 8:44)."),
    ("Não espere as circunstâncias ficarem perfeitas.", "\"Quem somente observa o vento nunca semeará\" (Eclesiastes 11:4). A plenitude se busca no dia que existe, não no dia ideal."),
    ("Olhe para o lado certo.", "Diante do gigante, o jovem pastor nunca o chamou pelo tamanho, mas pelo que ele era diante da aliança (1 Samuel 17:26). \"Olhando para Jesus\" (Hebreus 12:2)."),
    ("Lembre de quem é a obra.", "\"Operando eu, quem impedirá?\" (Isaías 43:13). O que Deus decidiu fazer não depende do tamanho da desculpa."),
], H3, ITEM)

# Cap. 4 — rotina puxada (Sermão 01)
inserir_secao(e, "Proteja um ponto fixo, ainda que minúsculo.", None, [
    ("Aceite que a constância leva tempo.", "Dez homens foram curados no caminho, não no ponto de partida (Lucas 17:14); a luz do justo vai brilhando mais e mais (Provérbios 4:18). Quem esqueceu de Deus por horas não fracassou; só precisa voltar, e voltar de novo."),
    ("Deixe a noite também aconselhar.", "\"Bendigo o Senhor, que me aconselha; pois até durante a noite o meu coração me ensina\" (Salmo 16:7). O travesseiro pode ser o último altar do dia."),
], H3, ITEM)

# Cap. 6 — poder para testemunhar (Sermão 02)
inserir_secao(e, "Sem amor, até a verdade correta vira ruído.", "Quando o Espírito aponta uma só pessoa", [
    ("O Espírito costuma escolher gente comum.", "Um dos sete escolhidos para servir às mesas, \"cheio do Espírito Santo e de sabedoria\", foi quem levou o evangelho a Samaria e à estrada de Gaza (Atos 6:3-5; 8:5)."),
    ("Às vezes Ele tira você da multidão para alcançar um só.", "Filipe deixou um avivamento por uma estrada deserta (Atos 8:26). Uma pessoa nunca é pouco para Deus."),
    ("Obedeça antes de entender.", "\"Ele se levantou e foi\" (Atos 8:27). O anjo deu a direção, não a explicação."),
    ("Quando Ele disser \"aproxima-te\", corra.", "\"Disse o Espírito a Filipe: Aproxima-te desse carro\", e Filipe correu (Atos 8:29-30)."),
    ("Comece por uma pergunta, não por um discurso.", "\"Compreendes o que vens lendo?\" (Atos 8:30)."),
    ("Comece pela Escritura e chegue a Jesus.", "\"Começando por esta passagem da Escritura, anunciou-lhe a Jesus\" (Atos 8:35)."),
    ("Deixe o fruto com Deus.", "Filipe foi levado dali, e o eunuco \"foi seguindo o seu caminho, cheio de júbilo\" (Atos 8:39). Um planta, outro rega, mas o crescimento vem de Deus (1 Coríntios 3:6)."),
], H3, ITEM)

# Glossário — nova seção
inserir_secao(e, "Filipenses 4:8 — ", "Sobre os impedimentos e o testemunho pessoal", [
    ("Provérbios 26:13 — ", "A desculpa do preguiçoso: um leão está no caminho."),
    ("Tiago 1:14-15 — ", "A cobiça concebe e dá à luz o pecado."),
    ("João 8:44 — ", "O inimigo, pai da mentira."),
    ("Eclesiastes 11:4 — ", "Quem observa o vento nunca semeia."),
    ("1 Samuel 17:26 — ", "Davi chama Golias pelo que ele é diante da aliança."),
    ("Hebreus 12:2 — ", "Olhando para Jesus, autor e consumador da fé."),
    ("Isaías 43:13 — ", "Operando Deus, quem impedirá?"),
    ("Lucas 17:14 — ", "Os leprosos curados pelo caminho."),
    ("Provérbios 4:18 — ", "A luz do justo, mais e mais até ser dia perfeito."),
    ("Salmo 16:7 — ", "O conselho do Senhor, até durante a noite."),
    ("Atos 6:3-5 — ", "Os sete, cheios do Espírito e de sabedoria."),
    ("Atos 8:26-40 — ", "Filipe e o eunuco: a estrada deserta, a pergunta, a Escritura, a alegria."),
    ("1 Coríntios 3:6 — ", "Um planta, outro rega, Deus dá o crescimento."),
], "Sobre a plenitude no cotidiano", "Filipenses 4:8 — ")
e.save(PASTA / "Enchei-vos_do_Espirito - com trechos dos sermoes.docx")
print("Gerados os dois arquivos com trechos destacados em amarelo.")
