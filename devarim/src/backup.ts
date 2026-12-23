// O formato da cópia completa do Devarim (backup, exportação de tudo e o arquivo dados.json da sincronização).
import { type Sermao, type Bloco, DEF, STATUS, faixa, novoVerso, hoje } from "./modelo.ts";
import { livroPorNome } from "./livros.ts";
import { garantir } from "./md.ts";

export interface Backup { app: "devarim"; versao: 1; sermoes: Sermao[]; atualizadoEm?: string }

export function montarBackup(sermoes: Sermao[], atualizadoEm?: string): Backup {
  const ordenados = [...sermoes].sort((a, b) => a.id.localeCompare(b.id));
  return atualizadoEm ? { app: "devarim", versao: 1, sermoes: ordenados, atualizadoEm } : { app: "devarim", versao: 1, sermoes: ordenados };
}

const txt = (x: unknown) => (typeof x === "string" ? x : "");

/** Valida e normaliza uma cópia vinda de fora (arquivo ou GitHub). Lança erro se não for uma cópia do Devarim. */
export function normalizarBackup(obj: unknown): Backup {
  const o = obj as Partial<Backup> | null;
  if (!o || typeof o !== "object" || o.app !== "devarim" || !Array.isArray(o.sermoes)) throw new Error("O arquivo não é uma cópia do Devarim.");
  const sermoes: Sermao[] = o.sermoes.map((x, i) => {
    const r = x as Partial<Sermao>;
    const livro = livroPorNome(txt(r.livro));
    const cap = Number(r.capitulo), vIni = Number(r.vIni), vFim = Number(r.vFim);
    if (!r || typeof r.id !== "string" || !r.id || !livro || !(cap >= 1 && cap <= livro.caps) || !(vIni >= 1) || !(vFim >= vIni) || vFim - vIni > 200 || !Array.isArray(r.blocos))
      throw new Error(`Sermão ${i + 1} da cópia está incompleto ou com a referência inválida.`);
    const blocos: Bloco[] = r.blocos.filter((b) => b && typeof b === "object" && (b as Bloco).tipo in DEF).map((b0) => {
      const b = b0 as Bloco;
      const campos: Record<string, string> = {};
      for (const [k, v] of Object.entries(b.campos ?? {})) campos[k] = txt(v);
      const listas: Record<string, { id: string; texto: string }[]> = {};
      for (const [k, v] of Object.entries(b.listas ?? {})) listas[k] = Array.isArray(v) ? v.map((p) => ({ id: txt(p?.id) || Math.random().toString(36).slice(2, 10), texto: txt(p?.texto) })) : [];
      const nb: Bloco = { id: txt(b.id) || Math.random().toString(36).slice(2, 10), tipo: b.tipo, titulo: txt(b.titulo) || DEF[b.tipo].titulo, campos, listas };
      if (b.tipo === "exposicao") nb.versos = (Array.isArray(b.versos) ? b.versos : []).map((v) => ({ ...novoVerso(Number(v?.v) || 0), ...Object.fromEntries(Object.entries(v ?? {}).map(([k, y]) => [k, k === "v" ? Number(y) : txt(y)])) })) as Bloco["versos"];
      return nb;
    });
    const s: Sermao = {
      id: r.id, livro: livro.nome, capitulo: cap, vIni, vFim,
      titulo: txt(r.titulo), data: txt(r.data) || hoje(), ocasiao: txt(r.ocasiao), publico: txt(r.publico),
      status: STATUS.some((x) => x.id === r.status) ? (r.status as Sermao["status"]) : "rascunho",
      versao: txt(r.versao), textoBase: txt(r.textoBase), blocos,
      criadoEm: txt(r.criadoEm) || new Date().toISOString(), alteradoEm: txt(r.alteradoEm) || new Date().toISOString(),
      ...(r.exportadoHash ? { exportadoHash: txt(r.exportadoHash) } : {}), ...(r.exportadoEm ? { exportadoEm: txt(r.exportadoEm) } : {}),
    };
    garantir(s);
    void faixa;
    return s;
  });
  const ids = new Set<string>();
  for (const s of sermoes) {
    if (ids.has(s.id)) throw new Error("A cópia tem dois sermões com o mesmo código.");
    ids.add(s.id);
  }
  return { app: "devarim", versao: 1, sermoes, ...(typeof o.atualizadoEm === "string" ? { atualizadoEm: o.atualizadoEm } : {}) };
}

/** Conteúdo comparável (sem a data da cópia), para saber se duas versões são iguais. */
export const conteudo = (b: Backup) => JSON.stringify(montarBackup(b.sermoes).sermoes);
