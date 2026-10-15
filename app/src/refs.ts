import type { RefData } from "./types.ts";

/** Os 66 livros: abreviação canônica, nome por extenso e formas alternativas. */
const LIVROS: Array<[string, string, string[]]> = [
  ["Gn", "Gênesis", ["Genesis"]], ["Êx", "Êxodo", ["Ex", "Exodo"]], ["Lv", "Levítico", ["Levitico"]],
  ["Nm", "Números", ["Numeros"]], ["Dt", "Deuteronômio", ["Deuteronomio"]], ["Js", "Josué", ["Josue"]],
  ["Jz", "Juízes", ["Juizes"]], ["Rt", "Rute", []], ["1Sm", "1 Samuel", []], ["2Sm", "2 Samuel", []],
  ["1Rs", "1 Reis", []], ["2Rs", "2 Reis", []], ["1Cr", "1 Crônicas", ["1 Cronicas"]], ["2Cr", "2 Crônicas", ["2 Cronicas"]],
  ["Ed", "Esdras", []], ["Ne", "Neemias", []], ["Et", "Ester", []], ["Jó", "Jó", []],
  ["Sl", "Salmos", ["Salmo"]], ["Pv", "Provérbios", ["Proverbios"]], ["Ec", "Eclesiastes", []],
  ["Ct", "Cantares", ["Cântico dos Cânticos"]], ["Is", "Isaías", ["Isaias"]], ["Jr", "Jeremias", []],
  ["Lm", "Lamentações", ["Lamentacoes"]], ["Ez", "Ezequiel", []], ["Dn", "Daniel", []], ["Os", "Oseias", ["Oséias"]],
  ["Jl", "Joel", []], ["Am", "Amós", ["Amos"]], ["Ob", "Obadias", []], ["Jn", "Jonas", []], ["Mq", "Miqueias", ["Miquéias"]],
  ["Na", "Naum", []], ["Hc", "Habacuque", []], ["Sf", "Sofonias", []], ["Ag", "Ageu", []], ["Zc", "Zacarias", []],
  ["Ml", "Malaquias", []], ["Mt", "Mateus", []], ["Mc", "Marcos", []], ["Lc", "Lucas", []], ["Jo", "João", ["Joao"]],
  ["At", "Atos", []], ["Rm", "Romanos", []], ["1Co", "1 Coríntios", ["1 Corintios"]], ["2Co", "2 Coríntios", ["2 Corintios"]],
  ["Gl", "Gálatas", ["Galatas"]], ["Ef", "Efésios", ["Efesios"]], ["Fp", "Filipenses", []], ["Cl", "Colossenses", []],
  ["1Ts", "1 Tessalonicenses", []], ["2Ts", "2 Tessalonicenses", []], ["1Tm", "1 Timóteo", ["1 Timoteo"]],
  ["2Tm", "2 Timóteo", ["2 Timoteo"]], ["Tt", "Tito", []], ["Fm", "Filemom", []], ["Hb", "Hebreus", []],
  ["Tg", "Tiago", []], ["1Pe", "1 Pedro", []], ["2Pe", "2 Pedro", []], ["1Jo", "1 João", ["1 Joao"]],
  ["2Jo", "2 João", ["2 Joao"]], ["3Jo", "3 João", ["3 Joao"]], ["Jd", "Judas", []], ["Ap", "Apocalipse", []],
];

export const NOME_LIVRO: Record<string, string> = Object.fromEntries(LIVROS.map(([a, n]) => [a, n]));
export const ORDEM_LIVRO: Record<string, number> = Object.fromEntries(LIVROS.map(([a], i) => [a, i]));

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** "1 Coríntios" aceita "1Coríntios"; "1Co" aceita "1 Co". */
const flex = (s: string) => esc(s).replace(/^([123])\\?\s?/, "$1\\s?");

const abrevs = new Map<string, string>();
const nomes = new Map<string, string>();
for (const [a, n, alt] of LIVROS) {
  abrevs.set(a, a);
  nomes.set(n, a);
  for (const x of alt) (x.length <= 3 ? abrevs : nomes).set(x, a);
}
const alt = (m: Map<string, string>) =>
  [...m.keys()].sort((x, y) => y.length - x.length).map(flex).join("|");

const NUM = String.raw`\.?\s*(\d{1,3})(?:\s*[:,]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?`;
const RE_NOME = new RegExp(String.raw`(?<![\p{L}\p{N}])(${alt(nomes)})${NUM}(?![\p{L}])`, "giu");
const RE_ABREV = new RegExp(String.raw`(?<![\p{L}\p{N}])(${alt(abrevs)})${NUM}(?![\p{L}])`, "gu");
const RE_CONT = /^\s*;\s*(\d{1,3})\s*[:,]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?(?![\p{L}])/u;

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const porChave = new Map<string, string>();
for (const [k, v] of [...abrevs, ...nomes]) porChave.set(semAcento(k).replace(/\s/g, ""), v);

function livroDe(txt: string): string | undefined {
  const exato = abrevs.get(txt.replace(/\s/g, ""));
  if (exato) return exato;
  return porChave.get(semAcento(txt).replace(/\s/g, ""));
}

function ref(l: string, c: string, a?: string, b?: string): RefData {
  const r: RefData = { l, c: Number(c) };
  if (a) r.a = Number(a);
  if (b) r.b = Number(b);
  return r;
}

/**
 * Extrai referências de um texto. Abreviações (Mt, Jo, At…) só contam com
 * capítulo e verso, para evitar falsos positivos como "Os 3 servos".
 */
export function extrairRefs(texto: string): RefData[] {
  const out: RefData[] = [];
  const achados: Array<{ i: number; fim: number; r: RefData }> = [];
  for (const re of [RE_NOME, RE_ABREV]) {
    re.lastIndex = 0;
    for (let m = re.exec(texto); m; m = re.exec(texto)) {
      const l = livroDe(m[1]);
      if (!l) continue;
      if (re === RE_ABREV && !m[3]) continue;
      achados.push({ i: m.index, fim: m.index + m[0].length, r: ref(l, m[2], m[3], m[4]) });
    }
  }
  achados.sort((x, y) => x.i - y.i);
  let ultimoFim = -1;
  for (const a of achados) {
    if (a.i < ultimoFim) continue;
    out.push(a.r);
    let fim = a.fim;
    for (let c = RE_CONT.exec(texto.slice(fim)); c; c = RE_CONT.exec(texto.slice(fim))) {
      out.push(ref(a.r.l, c[1], c[2], c[3]));
      fim += c[0].length;
    }
    ultimoFim = fim;
  }
  return out;
}

/** Interpreta a busca como referência ("mt 5:13", "Efésios 1", "Salmos"). */
export function refDaBusca(q: string): RefData | undefined {
  const t = q.trim();
  if (!t) return undefined;
  const so = livroDe(t);
  if (so) return { l: so };
  const m = /^(.+?)\.?\s*(\d{1,3})(?:\s*[:,]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/u.exec(t);
  if (!m) return undefined;
  const l = livroDe(m[1].trim());
  return l ? ref(l, m[2], m[3], m[4]) : undefined;
}

export function refCasa(q: RefData, r: RefData): boolean {
  if (q.l !== r.l) return false;
  if (q.c === undefined) return true;
  if (r.c !== q.c) return false;
  if (q.a === undefined || r.a === undefined) return true;
  const qa = q.a, qb = q.b ?? q.a, ra = r.a, rb = r.b ?? r.a;
  return qa <= rb && ra <= qb;
}

export function refTexto(r: RefData, extenso = false): string {
  const nome = extenso ? NOME_LIVRO[r.l] ?? r.l : r.l;
  if (r.c === undefined) return nome;
  return `${nome} ${r.c}${r.a ? `:${r.a}${r.b ? `-${r.b}` : ""}` : ""}`;
}
