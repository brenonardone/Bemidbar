# Sempre em triunfo — modelo inicial

Livro novo que funde *A Majestade de Cristo* e *Enchei-vos do Espírito*, com base em Colossenses 1:10-11.

- `manuscrito/` — o texto em partes, um arquivo por seção. É aqui que se edita.
- `Sempre_em_triunfo.md` — todas as partes juntas.
- `Sempre_em_triunfo.docx` — versão Word gerada a partir do .md.

## Estado

| Seção | Estado |
| --- | --- |
| Abertura e Introdução | Texto completo (Introdução reescrita em texto corrido, 2ª versão) |
| Parte 1 — Vivendo de modo digno do Senhor (cap. 1-7) | Texto completo (1ª versão) |
| Parte 2 — Frutificando em toda boa obra (cap. 8-14) | Esqueleto com fontes |
| Parte 3 — Crescendo no pleno conhecimento (cap. 15-21) | Esqueleto com fontes |
| Parte 4 — Fortalecendo-se no Senhor (cap. 22-28) | Esqueleto com fontes |
| Conclusão | Versão curta |
| Apêndices A-C | Completos; D (esboços) pendente |

Citações bíblicas seguem a Almeida Revista e Atualizada (ARA).

## Como regenerar o .md e o .docx

```bash
cd "O Comum Extraordinario/Livros/Sempre em triunfo"
for f in manuscrito/0*.md; do cat "$f"; printf '\n\n---\n\n'; done > Sempre_em_triunfo.md
python "../../../Estudos Semanais/_ferramentas/gerar_docx.py" Sempre_em_triunfo.md Sempre_em_triunfo.docx
```
