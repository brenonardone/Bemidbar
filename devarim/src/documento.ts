// O sermão completo como uma sequência de nós simples. PDF, Word e o modo Púlpito leem a mesma sequência,
// então os três saem na mesma ordem do editor e com o mesmo conteúdo.
import { DEF, type Sermao, dataBR, referencia, separarVersos, vazio, STATUS } from "./modelo.ts";

export type No =
  | { t: "titulo"; texto: string }
  | { t: "meta"; texto: string }
  | { t: "h2"; texto: string }
  | { t: "h3"; texto: string }
  | { t: "rotulo"; texto: string }
  | { t: "p"; texto: string }
  | { t: "verso"; v: number; texto: string }
  | { t: "li"; texto: string; n?: number };

export interface OpcoesDoc { anotacoes: boolean }

const paras = (txt: string): No[] =>
  txt.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => ({ t: "p", texto: p }) as No);

export function documento(s: Sermao, op: OpcoesDoc): No[] {
  const out: No[] = [];
  out.push({ t: "titulo", texto: s.titulo.trim() || referencia(s) });
  const meta = [referencia(s) + (s.versao ? ` (${s.versao})` : ""), dataBR(s.data), s.ocasiao, s.publico].filter((x) => !vazio(x));
  out.push({ t: "meta", texto: meta.join(" · ") });
  out.push({ t: "meta", texto: `Status: ${STATUS.find((x) => x.id === s.status)?.nome ?? s.status}` });

  // texto-base
  out.push({ t: "h2", texto: `Texto-base: ${referencia(s)}` });
  const versos = separarVersos(s.textoBase, s.vIni, s.vFim);
  if (versos.size) for (const [v, t] of versos) out.push({ t: "verso", v, texto: t });
  else if (!vazio(s.textoBase)) out.push(...paras(s.textoBase));
  else out.push({ t: "p", texto: "(Texto-base não colado.)" });

  for (const b of s.blocos) {
    if (b.tipo === "anotacoes" && !op.anotacoes) continue;
    const d = DEF[b.tipo];
    const corpo: No[] = [];
    if (b.tipo === "exposicao") {
      for (const vs of b.versos ?? []) {
        const partes: No[] = [];
        const add = (rot: string, txt: string) => {
          if (vazio(txt)) return;
          partes.push({ t: "rotulo", texto: rot }, ...paras(txt));
        };
        add("Ponto", vs.ponto);
        add("Observação", vs.observacao);
        add("Palavras-chave", vs.palavras);
        add("Nuances", vs.nuances);
        add("Referências cruzadas", vs.refs);
        add("Aplicação", vs.aplicacao);
        if (!partes.length) continue;
        const txt = versos.get(vs.v);
        corpo.push({ t: "h3", texto: `Versículo ${vs.v}` });
        if (txt) corpo.push({ t: "verso", v: vs.v, texto: txt });
        corpo.push(...partes);
      }
    } else {
      const multi = d.campos.length > 1;
      for (const c of d.campos) {
        const v = b.campos[c.chave] ?? "";
        if (vazio(v)) continue;
        if (multi) corpo.push({ t: "rotulo", texto: c.rotulo });
        corpo.push(...paras(v));
      }
      for (const l of d.listas) {
        const itens = (b.listas[l.chave] ?? []).filter((p) => !vazio(p.texto));
        if (!itens.length) continue;
        if (d.listas.length > 1 || d.campos.length) corpo.push({ t: "rotulo", texto: l.rotulo });
        itens.forEach((p, k) => corpo.push({ t: "li", texto: p.texto.trim(), n: k + 1 }));
      }
    }
    if (!corpo.length) continue;
    out.push({ t: "h2", texto: b.tipo === "livre" ? b.titulo || d.titulo : d.titulo }, ...corpo);
  }
  return out;
}
