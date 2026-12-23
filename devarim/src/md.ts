// Markdown do Devarim: legível em qualquer editor e reimportável sem perda.
// Os comentários <!-- devarim:... --> não aparecem na leitura e guardam a estrutura dos blocos.
import { DEF, type Bloco, type Sermao, type TipoBloco, novoBloco, novoId, novoVerso, referencia, dataBR, vazio, faixa, ORDEM_PADRAO, hoje, type Status } from "./modelo.ts";
import { livroPorNome } from "./livros.ts";

const CAMPOS_VERSO: [keyof ReturnType<typeof novoVerso>, string][] = [
  ["ponto", "Ponto"], ["observacao", "Observação"], ["palavras", "Palavras-chave"],
  ["nuances", "Nuances"], ["refs", "Referências cruzadas"], ["aplicacao", "Aplicação"],
];
const META: (keyof Sermao)[] = ["id", "livro", "capitulo", "vIni", "vFim", "titulo", "data", "ocasiao", "publico", "status", "versao", "criadoEm"];

const limpa = (s: string) => s.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
const umaLinha = (s: string) => String(s ?? "").replace(/[\r\n]+/g, " ").trim();

export function exportarMd(s: Sermao, op: { anotacoes: boolean }): string {
  const L: string[] = ["<!-- devarim v1 -->", "---"];
  for (const k of META) L.push(`${k}: ${umaLinha(String(s[k] ?? ""))}`);
  L.push("---", "", `# ${umaLinha(s.titulo) || referencia(s)}`, "");
  L.push(`**${referencia(s)}${s.versao ? ` (${umaLinha(s.versao)})` : ""}**` + [dataBR(s.data), s.ocasiao, s.publico].filter((x) => !vazio(x)).map((x) => ` · ${umaLinha(x)}`).join(""), "");
  L.push("<!-- devarim:texto-base -->", "## Texto-base", "");
  const tb = limpa(s.textoBase);
  L.push(tb ? tb.split("\n").map((l) => (l.trim() ? `> ${l}` : ">")).join("\n") : "> (texto-base não colado)", "");
  for (const b of s.blocos) {
    if (b.tipo === "anotacoes" && !op.anotacoes) continue;
    const d = DEF[b.tipo];
    L.push(`<!-- devarim:bloco ${b.tipo} -->`, `## ${b.tipo === "livre" ? umaLinha(b.titulo) || d.titulo : d.titulo}`, "");
    if (b.tipo === "exposicao") {
      for (const v of b.versos ?? []) {
        L.push(`<!-- devarim:verso ${v.v} -->`, `### Versículo ${v.v}`, "");
        for (const [k, rot] of CAMPOS_VERSO) {
          const t = limpa(v[k] as string);
          if (t) L.push(`<!-- devarim:vcampo ${k} -->`, `#### ${rot}`, "", t, "");
        }
      }
    }
    for (const c of d.campos) {
      const t = limpa(b.campos[c.chave] ?? "");
      if (!t) continue;
      L.push(`<!-- devarim:campo ${c.chave} -->`);
      if (d.campos.length > 1) L.push(`### ${c.rotulo}`, "");
      L.push(t, "");
    }
    for (const l of d.listas) {
      const itens = (b.listas[l.chave] ?? []).map((p) => limpa(p.texto)).filter(Boolean);
      if (!itens.length) continue;
      L.push(`<!-- devarim:lista ${l.chave} -->`);
      if (d.listas.length > 1 || d.campos.length) L.push(`### ${l.rotulo}`, "");
      for (const it of itens) L.push(`- ${it.split("\n").join("\n  ")}`);
      L.push("");
    }
  }
  return L.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

const MARCA = /^<!-- devarim:([a-z-]+)(?: ([^ ]+))? -->$/;

/** Importa um Markdown do Devarim. Se não tiver as marcas, tenta pelos títulos "##". */
export function importarMd(md: string): Sermao {
  const txt = md.replace(/\r/g, "");
  const fm = /^(?:<!--[^\n]*-->\n)?---\n([\s\S]*?)\n---\n/.exec(txt);
  const meta: Record<string, string> = {};
  if (fm) for (const l of fm[1].split("\n")) {
    const i = l.indexOf(":");
    if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  const corpo = fm ? txt.slice(fm.index + fm[0].length) : txt;
  if (!/<!-- devarim:bloco /.test(corpo)) return importarSolto(corpo, meta);

  const livro = livroPorNome(meta.livro ?? "")?.nome ?? meta.livro ?? "";
  const vIni = Number(meta.vIni) || 1, vFim = Number(meta.vFim) || vIni;
  const s: Sermao = {
    id: meta.id || novoId(), livro, capitulo: Number(meta.capitulo) || 1, vIni, vFim,
    titulo: meta.titulo ?? "", data: meta.data || hoje(), ocasiao: meta.ocasiao ?? "", publico: meta.publico ?? "",
    status: (["rascunho", "revisao", "pronto", "pregado"].includes(meta.status) ? meta.status : "rascunho") as Status,
    versao: meta.versao ?? "", textoBase: "", blocos: [], criadoEm: meta.criadoEm || new Date().toISOString(), alteradoEm: new Date().toISOString(),
  };
  // corta em segmentos: cada marca abre um segmento que vai até a próxima marca
  const linhas = corpo.split("\n");
  type Seg = { tipo: string; arg?: string; linhas: string[] };
  const segs: Seg[] = [];
  for (const l of linhas) {
    const m = MARCA.exec(l.trim());
    if (m) segs.push({ tipo: m[1], arg: m[2], linhas: [] });
    else if (segs.length) segs[segs.length - 1].linhas.push(l);
  }
  // tira o título visível logo depois da marca (## / ### / ####)
  const semTitulo = (ls: string[]) => {
    const c = [...ls];
    while (c.length && !c[0].trim()) c.shift();
    let titulo = "";
    if (c.length && /^#{2,4} /.test(c[0])) titulo = c.shift()!.replace(/^#{2,4} /, "").trim();
    return { titulo, texto: c.join("\n").trim() };
  };
  let bloco: Bloco | null = null;
  let verso: ReturnType<typeof novoVerso> | null = null;
  for (const sg of segs) {
    const { titulo, texto } = semTitulo(sg.linhas);
    if (sg.tipo === "texto-base") {
      s.textoBase = texto.split("\n").map((l) => l.replace(/^> ?/, "")).join("\n").trim();
      if (s.textoBase === "(texto-base não colado)") s.textoBase = "";
    } else if (sg.tipo === "bloco" && sg.arg && sg.arg in DEF) {
      bloco = novoBloco(sg.arg as TipoBloco);
      if (sg.arg === "exposicao") bloco.versos = [];
      if (sg.arg === "livre") bloco.titulo = titulo || DEF.livre.titulo;
      s.blocos.push(bloco);
      verso = null;
    } else if (sg.tipo === "verso" && bloco?.versos) {
      verso = novoVerso(Number(sg.arg));
      bloco.versos.push(verso);
    } else if (sg.tipo === "vcampo" && verso && sg.arg) {
      (verso as unknown as Record<string, string>)[sg.arg] = texto;
    } else if (sg.tipo === "campo" && bloco && sg.arg) {
      bloco.campos[sg.arg] = texto;
    } else if (sg.tipo === "lista" && bloco && sg.arg) {
      const itens: string[] = [];
      for (const l of texto.split("\n")) {
        if (/^- /.test(l)) itens.push(l.slice(2));
        else if (itens.length && /^ {2}/.test(l)) itens[itens.length - 1] += "\n" + l.slice(2);
        else if (itens.length && !l.trim()) continue;
      }
      bloco.listas[sg.arg] = itens.map((t) => ({ id: novoId(), texto: t.trim() }));
    }
  }
  garantir(s);
  return s;
}

/** Garante a exposição com um bloco por versículo da faixa (e nada fora dela). */
export function garantir(s: Sermao) {
  let ex = s.blocos.find((b) => b.tipo === "exposicao");
  if (!ex) {
    ex = novoBloco("exposicao", s);
    const i = s.blocos.findIndex((b) => b.tipo === "ideia");
    s.blocos.splice(i >= 0 ? i + 2 : s.blocos.length, 0, ex);
  }
  const atuais = new Map((ex.versos ?? []).map((v) => [v.v, v]));
  ex.versos = faixa(s.vIni, s.vFim).map((v) => atuais.get(v) ?? novoVerso(v));
  if (!s.blocos.some((b) => b.tipo === "ideia")) s.blocos.splice(0, 0, novoBloco("ideia"));
}

/** Markdown comum (sem as marcas): referência pelo título ou pelo cabeçalho, seções pelo "##". */
function importarSolto(corpo: string, meta: Record<string, string>): Sermao {
  const nomes = Object.values(DEF).map((d) => d.titulo);
  const ref = /([1-3]?\s?[A-Za-zÀ-ú]+)\s+(\d+)[:.](\d+)(?:\s*[-–]\s*(\d+))?/.exec(
    [meta.livro && `${meta.livro} ${meta.capitulo}:${meta.vIni}-${meta.vFim}`, corpo].filter(Boolean).join("\n"),
  );
  const l = ref ? livroPorNome(ref[1]) : undefined;
  if (!ref || !l) throw new Error("Não encontrei a referência do texto-base (ex.: Romanos 8:28-30). Um sermão do Devarim sempre nasce de um texto.");
  const vIni = Number(ref[3]), vFim = Number(ref[4] || ref[3]);
  const s: Sermao = {
    id: novoId(), livro: l.nome, capitulo: Number(ref[2]), vIni, vFim, titulo: (/^# (.+)$/m.exec(corpo)?.[1] ?? "").trim(),
    data: hoje(), ocasiao: "", publico: "", status: "rascunho", versao: "", textoBase: "", blocos: [],
    criadoEm: new Date().toISOString(), alteradoEm: new Date().toISOString(),
  };
  s.blocos = ORDEM_PADRAO.map((t) => novoBloco(t, s));
  const secoes = corpo.split(/^## /m).slice(1);
  for (const sec of secoes) {
    const [cab, ...resto] = sec.split("\n");
    const texto = resto.join("\n").trim();
    const nome = cab.trim().toLowerCase();
    if (/texto/.test(nome) && /base/.test(nome)) { s.textoBase = texto.replace(/^> ?/gm, "").trim(); continue; }
    const tipo = (Object.keys(DEF) as TipoBloco[]).find((t) => DEF[t].titulo.toLowerCase() === nome || nome.startsWith(DEF[t].titulo.toLowerCase().split(" ")[0]));
    const alvo = tipo && tipo !== "exposicao" ? s.blocos.find((b) => b.tipo === tipo) : undefined;
    if (alvo && DEF[alvo.tipo].campos.length) alvo.campos[DEF[alvo.tipo].campos[0].chave] = texto;
    else {
      const b = novoBloco("livre");
      b.titulo = cab.trim() || nomes[0];
      b.campos.texto = texto;
      s.blocos.splice(s.blocos.length - 1, 0, b);
    }
  }
  return s;
}
