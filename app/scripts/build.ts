/**
 * Gera app/dist/index.html: lê os estudos (.md), os livros (.docx) e o histórico do git,
 * empacota o TypeScript com esbuild e embute tudo num único arquivo.
 *
 * Uso: npm run build   (dentro de app/)
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { unzipSync, strFromU8 } from "fflate";
import { marked } from "marked";
import { NOME_LIVRO, extrairRefs } from "../src/refs.ts";
import { textoPlano } from "../src/texto.ts";
import type { Bloco, Capitulo, Cenario, Dados, Estudo, Leitura, Livro, Painel, Termo } from "../src/types.ts";
import { ORDEM_LIVRO } from "../src/refs.ts";

const APP = path.resolve(import.meta.dirname, "..");
const RAIZ = path.resolve(APP, "..");
const PASTA_ESTUDOS = path.join(APP, "estudos");
const PASTA_ESBOCOS = path.join(APP, "esbocos");
const PASTA_GLOSSARIO = path.join(APP, "glossario");
const PASTA_LEITURAS = path.join(APP, "leituras");
const PASTA_PREGADORES = path.join(APP, "pregadores");
const PASTA_PERSONAGENS = path.join(APP, "personagens");
const PASTA_ANOTACOES = path.join(APP, "anotacoes");
const PASTA_ENCONTRO = path.join(APP, "encontro");
const PASTA_CENARIOS = path.join(APP, "cenarios");
const PASTA_SERMOES = path.join(RAIZ, "O Comum Extraordinario");
const PASTA_LIVROS = path.join(RAIZ, "livros");
const TITULOS_LIVROS: Record<string, string> = {
  A_Majestade_de_Cristo: "A Majestade de Cristo",
  "Enchei-vos_do_Espirito": "Enchei-vos do Espírito",
};

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function arquivosMd(dir: string): string[] {
  let nomes: string[] = [];
  try {
    nomes = readdirSync(dir);
  } catch {
    return [];
  }
  return nomes.flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return arquivosMd(p);
    return n.toLowerCase().endsWith(".md") ? [p] : [];
  });
}

const LIVROS_BIBLIA = new Set(Object.values(NOME_LIVRO).map(slug));

/** Textual: pasta com nome de livro da Bíblia (ex.: "1 Pedro/"). Temático: qualquer outra (ex.: "Temas/"). */
function tipoDe(pasta: string): string {
  return LIVROS_BIBLIA.has(slug(pasta.split(path.sep)[0])) ? "Textual" : "Temático";
}

function lerEstudos(): Estudo[] {
  const lista: Estudo[] = [];
  for (const arq of arquivosMd(PASTA_ESTUDOS)) {
    const rel = path.relative(PASTA_ESTUDOS, arq);
    const md = readFileSync(arq, "utf8");
    const nome = path.basename(arq, ".md");
    const titulo = /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? nome;
    const texto = textoPlano(md);
    const pasta = path.dirname(rel);
    lista.push({
      id: slug(rel.replace(/\.md$/i, "")).slice(-80),
      titulo,
      caminho: path.join("app/estudos", rel),
      serie: pasta === "." ? "" : pasta,
      tipo: tipoDe(pasta),
      refs: extrairRefs(texto),
      html: marked.parse(md, { async: false, gfm: true, breaks: true }),
      texto,
      md,
    });
  }
  return lista.sort((a, b) => a.caminho.localeCompare(b.caminho, "pt"));
}

const campo = (md: string, nome: string) => new RegExp(`^\\*\\*${nome}:\\*\\*\\s*(.+)$`, "m").exec(md)?.[1].trim();

/** Esboços: os arquivos de app/esbocos/ e a parte "Divisão homilética" de cada estudo. */
function lerEsbocos(estudos: Estudo[], leituras: LeituraComMd[]): Estudo[] {
  const lista: Estudo[] = [];
  for (const arq of arquivosMd(PASTA_ESBOCOS)) {
    const rel = path.relative(PASTA_ESBOCOS, arq);
    const md = readFileSync(arq, "utf8");
    const texto = textoPlano(md);
    const pasta = path.dirname(rel);
    lista.push({
      id: slug(rel.replace(/\.md$/i, "")).slice(-80),
      titulo: /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? path.basename(arq, ".md"),
      caminho: path.join("app/esbocos", rel),
      serie: pasta === "." ? "" : pasta,
      tipo: tipoDe(pasta),
      refs: extrairRefs(texto),
      html: marked.parse(md, { async: false, gfm: true, breaks: true }),
      texto,
      md,
    });
  }
  for (const e of estudos) {
    const md = readFileSync(path.join(RAIZ, e.caminho), "utf8");
    const m = /^##\s+\d+\.\s*Divis[ãa]o homil[ée]tica[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(md);
    if (!m) continue;
    const corpo = m[1].replace(/\n-{3,}\s*$/, "").trim();
    const titulo = campo(corpo, "Título");
    const texto = textoPlano(corpo);
    lista.push({
      id: `${e.id}-esboco`,
      titulo: titulo ?? e.titulo,
      caminho: e.caminho,
      serie: e.serie,
      tipo: e.tipo,
      refs: extrairRefs(texto),
      html: marked.parse(corpo.replace(/^\*\*Título:\*\*.*\n?/m, ""), { async: false, gfm: true, breaks: true }),
      texto,
      md: corpo.replace(/^\*\*Título:\*\*.*\n?/m, ""),
      estudo: e.id,
    });
  }
  // a "Divisão homilética" dos estudos de livros (app/leituras/)
  for (const l of leituras)
    l.partes.forEach((p, n) => {
      const m = /^##\s+\d+\.\s*Divis[ãa]o homil[ée]tica[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(p.md);
      if (!m) return;
      const corpo = m[1].replace(/\n-{3,}\s*$/, "").trim();
      const texto = textoPlano(corpo);
      lista.push({
        id: `${l.id}-p${n}-esboco`,
        titulo: campo(corpo, "Título") ?? p.titulo,
        caminho: "",
        serie: l.titulo,
        tipo: "Temático",
        refs: extrairRefs(texto),
        html: marked.parse(corpo.replace(/^\*\*Título:\*\*.*\n?/m, ""), { async: false, gfm: true, breaks: true }),
        texto,
        md: corpo.replace(/^\*\*Título:\*\*.*\n?/m, ""),
        origem: { href: `#leitura-${l.id}-p${n}`, titulo: `${l.titulo}, ${p.titulo}` },
      });
    });
  return lista.sort((a, b) => a.serie.localeCompare(b.serie, "pt") || a.titulo.localeCompare(b.titulo, "pt"));
}

/** Para o painel: tira o HTML e o texto de busca de quem tem markdown (o navegador os refaz). */
function compactar(e: Estudo): Estudo {
  if (e.md === undefined) return e;
  const { html: _h, texto: _t, ...resto } = e;
  return resto as Estudo;
}

const semMd = (s: string) => s.replace(/[*_`]+/g, "").trim();
const emLinha = (s: string) => marked.parseInline(s.trim(), { async: false }) as string;

/**
 * Glossário: as tabelas "Palavras-chave no grego/hebraico" dos estudos e as tabelas de app/glossario/.
 * Colunas reconhecidas: Estudo, Verso, Referência, Palavra, Transliteração, Sentido, Observação.
 */
function lerGlossario(estudos: Estudo[]): Termo[] {
  const porChave = new Map<string, Termo>();
  const fontes = [
    ...estudos.map((e) => ({ arq: path.join(RAIZ, e.caminho), estudo: e as Estudo | undefined })),
    ...arquivosMd(PASTA_GLOSSARIO).map((arq) => ({ arq, estudo: undefined })),
  ];
  for (const { arq, estudo } of fontes) {
    const linhas = readFileSync(arq, "utf8").split("\n");
    let idioma: Termo["idioma"] | undefined;
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      if (/^\*\*Palavras-chave no grego/i.test(l)) idioma = "Grego";
      else if (/^\*\*Palavras-chave no hebraico/i.test(l)) idioma = "Hebraico";
      else if (/^#{1,3}\s/.test(l)) idioma = undefined;
      if (!idioma || !l.startsWith("|") || !/\|\s*Palavra\s*\|/.test(l)) continue;
      const cab = l.split("|").slice(1, -1).map((c) => slug(c));
      const col = (nome: string) => cab.findIndex((c) => c.startsWith(nome));
      const [cE, cV, cR, cP, cT, cS, cO] = ["estudo", "verso", "referencia", "palavra", "transliteracao", "sentido", "observacao"].map(col);
      for (i += 2; i < linhas.length && linhas[i].startsWith("|"); i++) {
        const cel = linhas[i].split("|").slice(1, -1);
        const v = (k: number) => (k >= 0 ? (cel[k] ?? "").trim() : "");
        const palavra = v(cP);
        const termo = semMd(cT >= 0 ? v(cT) : palavra);
        if (!termo) continue;
        const original = cT >= 0 ? semMd(palavra) : "";
        let e = estudo;
        if (!e && v(cE)) e = estudos.find((x) => slug(x.titulo).startsWith(slug(v(cE))));
        const base = e ? /^(.+?\s\d+)\b/.exec(e.titulo)?.[1] ?? e.titulo.split(":")[0] : v(cE);
        const ref = v(cR) ? `${v(cR)}${base ? ` · em ${base}` : ""}` : v(cV) ? `${base}:${v(cV)}` : base;
        const chave = `${idioma}:${slug(termo)}`;
        let t = porChave.get(chave);
        if (!t) porChave.set(chave, (t = { id: slug(`${idioma}-${termo}`), idioma, termo, original, usos: [] }));
        if (!t.original && original) t.original = original;
        t.usos.push({ estudo: e?.id, ref, sentido: emLinha(v(cS)), obs: emLinha(v(cO)) });
      }
      i--;
    }
  }
  const ordem = (s: string) => slug(s.replace(/^[^\p{L}]+/u, ""));
  return [...porChave.values()].sort((a, b) => ordem(a.termo).localeCompare(ordem(b.termo), "pt"));
}

/** Estudos de livros: uma pasta por livro ("Título - Autor"), um .md por parte (visão geral, capítulos). */
type LeituraComMd = Omit<Leitura, "partes"> & { partes: Array<Leitura["partes"][number] & { md: string }> };

function lerLeituras(dir = PASTA_LEITURAS): LeituraComMd[] {
  let pastas: string[] = [];
  try {
    pastas = readdirSync(dir).filter((n) => statSync(path.join(dir, n)).isDirectory());
  } catch {
    return [];
  }
  return pastas
    .map((pasta) => {
      const corte = pasta.lastIndexOf(" - ");
      const partes = arquivosMd(path.join(dir, pasta))
        .sort((a, b) => a.localeCompare(b, "pt", { numeric: true }))
        .map((arq) => {
          const md = readFileSync(arq, "utf8");
          const texto = textoPlano(md);
          return {
            md,
            titulo: /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? path.basename(arq, ".md"),
            html: marked.parse(md, { async: false, gfm: true, breaks: true }),
            texto,
            refs: extrairRefs(texto),
          };
        });
      return {
        id: slug(pasta).slice(-60),
        titulo: corte > 0 ? pasta.slice(0, corte) : pasta,
        autor: corte > 0 ? pasta.slice(corte + 3) : "",
        partes,
      };
    })
    .filter((l) => l.partes.length)
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "pt"));
}

/** Sermões pregados (canal O Comum Extraordinário): a versão reescrita de cada pasta "Sermão NN - ...". */
function lerSermoes(): Estudo[] {
  let pastas: string[] = [];
  try {
    pastas = readdirSync(PASTA_SERMOES).filter((n) => /^serm/i.test(slug(n)) && statSync(path.join(PASTA_SERMOES, n)).isDirectory());
  } catch {
    return [];
  }
  return pastas
    .sort((a, b) => a.localeCompare(b, "pt", { numeric: true }))
    .flatMap((pasta) => {
      const arq = path.join(PASTA_SERMOES, pasta, "sermao-reescrito.md");
      let md = "";
      try {
        md = readFileSync(arq, "utf8");
      } catch {
        return [];
      }
      let analise = "";
      try {
        analise = readFileSync(path.join(PASTA_SERMOES, pasta, "analise.md"), "utf8");
      } catch {}
      const texto = textoPlano(md);
      return [
        {
          id: slug(pasta).slice(-60),
          titulo: /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? pasta,
          caminho: path.join("O Comum Extraordinario", pasta, "sermao-reescrito.md"),
          serie: pasta.replace(/\s*-\s*.*$/, ""),
          tipo: "Sermão",
          refs: extrairRefs(texto),
          html: marked.parse(md, { async: false, gfm: true, breaks: true }),
          texto,
          video: /\((https?:\/\/(?:www\.)?youtu[^)\s]+)\)/.exec(analise)?.[1],
        },
      ];
    });
}

/**
 * Cenários em 3D: uma pasta por cenário em app/cenarios/, com cenario.md e as imagens (.jpg/.png).
 * As linhas "![legenda](arquivo.jpg)" viram a galeria (imagens embutidas no painel); "**Livro:**" decide o painel.
 */
function lerCenarios(): Cenario[] {
  let pastas: string[] = [];
  try {
    pastas = readdirSync(PASTA_CENARIOS).filter((n) => statSync(path.join(PASTA_CENARIOS, n)).isDirectory());
  } catch {
    return [];
  }
  const tipos: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
  return pastas.flatMap((pasta) => {
    const dir = path.join(PASTA_CENARIOS, pasta);
    let md = "";
    try {
      md = readFileSync(path.join(dir, "cenario.md"), "utf8");
    } catch {
      return [];
    }
    const imagens: Cenario["imagens"] = [];
    const corpo = md.replace(/^!\[([^\]]*)\]\(([^)]+)\)\s*$/gm, (_m, legenda: string, arq: string) => {
      const tipo = tipos[path.extname(arq).toLowerCase()];
      if (tipo) imagens.push({ legenda, src: `data:${tipo};base64,${readFileSync(path.join(dir, arq)).toString("base64")}` });
      return "";
    });
    const limpo = corpo.replace(/^##\s+Vistas\s*\n(\s*\n)*/m, "");
    const texto = textoPlano(limpo);
    return [
      {
        id: slug(pasta).slice(-60),
        titulo: /^#\s+(.+)$/m.exec(md)?.[1].trim() ?? pasta,
        livro: ABREV_DE[slug(campo(md, "Livro") ?? "")] ?? "",
        textos: campo(md, "Textos") ?? "",
        imagens,
        html: marked.parse(limpo.replace(/^#\s+.+\n/m, ""), { async: false, gfm: true, breaks: true }),
        texto,
        refs: extrairRefs(texto),
      },
    ];
  });
}

const decodificar = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

function lerLivros(): Livro[] {
  let arquivos: string[] = [];
  try {
    arquivos = readdirSync(PASTA_LIVROS).filter((n) => n.toLowerCase().endsWith(".docx"));
  } catch {
    return [];
  }
  return arquivos.map((arq) => {
    const base = path.basename(arq, ".docx");
    const zip = unzipSync(readFileSync(path.join(PASTA_LIVROS, arq)));
    const xml = strFromU8(zip["word/document.xml"]).replace(/<w:sdt\b[\s\S]*?<\/w:sdt>/g, "");
    const capitulos: Capitulo[] = [];
    let atual: Capitulo | null = null;
    for (const m of xml.matchAll(/<w:p(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/w:p>)/g)) {
      const corpo = m[1] ?? "";
      const estilo = /<w:pStyle w:val="([^"]+)"/.exec(corpo)?.[1] ?? "";
      const texto = decodificar(
        [...corpo.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>/g)].map((t) => t[1] ?? " ").join(""),
      ).replace(/\s+/g, " ").trim();
      if (!texto) continue;
      if (/^Heading2$/i.test(estilo)) {
        atual = /^sum[aá]rio$/i.test(texto) ? null : { titulo: texto, blocos: [] };
        if (atual) capitulos.push(atual);
        continue;
      }
      if (!atual) continue;
      const bloco: Bloco = { t: /^Heading[3-6]$/i.test(estilo) ? "h3" : "p", x: texto };
      const refs = extrairRefs(texto);
      if (refs.length) bloco.refs = refs;
      atual.blocos.push(bloco);
    }
    return {
      id: slug(base),
      titulo: TITULOS_LIVROS[base] ?? base.replace(/_/g, " "),
      arquivo: path.join("livros", arq),
      capitulos,
    };
  });
}

/** Os painéis: seis por grupo de livros da Bíblia, um com livros, sermões, pregadores e estudos temáticos, e um de personagens. */
const PAINEIS: Array<{ id: string; nome: string; de?: number; ate?: number }> = [
  { id: "pentateuco", nome: "Pentateuco", de: 0, ate: 4 },
  { id: "historicos", nome: "Históricos", de: 5, ate: 16 },
  { id: "poeticos", nome: "Poéticos", de: 17, ate: 21 },
  { id: "profetas", nome: "Profetas", de: 22, ate: 38 },
  { id: "evangelhos", nome: "Evangelhos e Atos", de: 39, ate: 43 },
  { id: "cartas", nome: "Cartas e Apocalipse", de: 44, ate: 65 },
  { id: "livros", nome: "Livros e sermões" },
  { id: "personagens", nome: "Personagens" },
  { id: "anotacoes", nome: "Anotações" },
];
const livrosDoPainel = (p: { de?: number; ate?: number }) =>
  p.de === undefined ? [] : Object.keys(NOME_LIVRO).filter((a) => ORDEM_LIVRO[a] >= p.de! && ORDEM_LIVRO[a] <= p.ate!);
const ABREV_DE: Record<string, string> = Object.fromEntries(Object.entries(NOME_LIVRO).map(([a, n]) => [slug(n), a]));
/** O livro da Bíblia de um estudo ou esboço (pela pasta); indefinido nos temáticos e nos estudos de livros. */
const livroDoEstudo = (e: Estudo) => (e.origem ? undefined : ABREV_DE[slug(e.serie.split(path.sep)[0] ?? "")]);

/** Só o conteúdo de um painel. */
function recorte(d: Dados, p: (typeof PAINEIS)[number], urls: Record<string, string>): Dados {
  const livros = livrosDoPainel(p);
  const meu = (e: Estudo) => {
    const l = livroDoEstudo(e);
    return p.de === undefined ? !l : !!l && livros.includes(l);
  };
  const soAnotacoes = p.id === "anotacoes";
  const soPersonagens = p.id === "personagens" || soAnotacoes;
  const estudos = soPersonagens ? [] : d.estudos.filter(meu);
  const ids = new Set(estudos.map((e) => e.id));
  const biblico = p.de !== undefined;
  const painel: Painel = {
    id: p.id,
    nome: p.nome,
    livros,
    todos: PAINEIS.map((x) => ({ id: x.id, nome: x.nome, url: urls[x.id] ?? "", livros: livrosDoPainel(x) })),
  };
  return {
    ...d,
    painel,
    estudos,
    esbocos: soPersonagens ? [] : d.esbocos.filter((e) => (e.estudo ? ids.has(e.estudo) : meu(e))),
    glossario: soPersonagens ? [] : d.glossario
      .map((t) => ({ ...t, usos: t.usos.filter((u) => (u.estudo ? ids.has(u.estudo) : true)) }))
      .filter((t) => t.usos.length),
    leituras: biblico || soPersonagens ? [] : d.leituras,
    pregadores: biblico || soPersonagens ? [] : d.pregadores,
    personagens: soPersonagens && !soAnotacoes ? d.personagens : [],
    anotacoes: soAnotacoes ? d.anotacoes : [],
    encontro: biblico || soPersonagens ? [] : d.encontro,
    sermoes: biblico || soPersonagens ? [] : d.sermoes,
    livros: biblico || soPersonagens ? [] : d.livros,
    cenarios: soPersonagens ? [] : d.cenarios.filter((c) => (biblico ? livros.includes(c.livro) : !c.livro)),
  };
}

async function main(): Promise<void> {
  const dados: Dados = {
    gerado: new Date().toISOString().slice(0, 10),
    painel: { id: "", nome: "", livros: [], todos: [] },
    estudos: lerEstudos(),
    esbocos: [],
    glossario: [],
    leituras: [],
    pregadores: [],
    personagens: [],
    anotacoes: [],
    encontro: [],
    sermoes: lerSermoes(),
    livros: lerLivros(),
    cenarios: lerCenarios(),
  };
  const leituras = lerLeituras();
  dados.esbocos = lerEsbocos(dados.estudos, leituras);
  dados.leituras = leituras.map((l) => ({ ...l, partes: l.partes.map(({ md: _md, ...p }) => p) }));
  dados.glossario = lerGlossario(dados.estudos);
  dados.encontro = lerLeituras(PASTA_ENCONTRO).map((l) => ({ ...l, partes: l.partes.map(({ md: _md, ...p }) => p) }));
  dados.pregadores = lerLeituras(PASTA_PREGADORES).map((l) => ({ ...l, partes: l.partes.map(({ md: _md, ...p }) => p) }));
  // personagens na ordem da Bíblia: pelo livro e pelo primeiro capítulo dos textos ("Gênesis 25-50"); empate, pelo nome
  // quando os textos não trazem capítulo ("Êxodo a Deuteronômio"), vale o primeiro capítulo desse livro citado no capítulo 01
  const ordemBiblica = (l: LeituraComMd): [number, number] => {
    const m = /^(.+?)(?:\s+(\d+)|\s+a\s+.*|$)/.exec(l.autor);
    const abrev = m ? ABREV_DE[slug(m[1])] : undefined;
    const ordem = ORDEM_LIVRO[abrev ?? ""] ?? 99;
    if (m?.[2]) return [ordem, Number(m[2])];
    const cap = l.partes.slice(1, 2).flatMap((p) => p.refs).find((r) => r.l === abrev && r.c)?.c;
    return [ordem, cap ?? 0];
  };
  dados.personagens = lerLeituras(PASTA_PERSONAGENS)
    .map((l) => ({ l, o: ordemBiblica(l) }))
    .sort((a, b) => a.o[0] - b.o[0] || a.o[1] - b.o[1] || a.l.titulo.localeCompare(b.l.titulo, "pt"))
    .map(({ l }) => ({ ...l, partes: l.partes.map(({ md: _md, ...p }) => p) }));
  // anotações do pastor: uma pasta por livro da Bíblia, um .md por passagem, na ordem da Bíblia
  const ordemLivro = (t: string) => ORDEM_LIVRO[ABREV_DE[slug(t)] ?? ""] ?? 99;
  dados.anotacoes = lerLeituras(PASTA_ANOTACOES)
    .map((l) => ({ ...l, partes: l.partes.map(({ md: _md, ...p }) => p) }))
    .sort((a, b) => ordemLivro(a.titulo) - ordemLivro(b.titulo));
  const js = await build({
    entryPoints: [path.join(APP, "src/main.ts")],
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2020",
    write: false,
  });
  const css = readFileSync(path.join(APP, "src/styles.css"), "utf8");
  const urls = JSON.parse(readFileSync(path.join(APP, "paineis.json"), "utf8")) as Record<string, string>;
  mkdirSync(path.join(APP, "dist"), { recursive: true });
  rmSync(path.join(APP, "dist/index.html"), { force: true });
  for (const p of PAINEIS) {
    const d = recorte(dados, p, urls);
    // estudos e esboços vão só com o markdown (o navegador monta o HTML e o texto de busca): o painel fica bem menor
    const enxuto = { ...d, estudos: d.estudos.map(compactar), esbocos: d.esbocos.map(compactar) };
    const json = gzipSync(Buffer.from(JSON.stringify(enxuto)), { level: 9 }).toString("base64");
    const html = `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bemidbar · ${p.nome}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Bemidbar · ${p.nome}: estudos bíblicos, esboços e glossário">
<meta name="theme-color" content="#8a1c2c">
<link rel="manifest" href="../../manifest.webmanifest">
<link rel="icon" href="../../icones/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="../../icones/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Bemidbar">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Oswald:wght@500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<style>${css}</style>
<div class="fundo-brilho" aria-hidden="true"></div>
<div class="fundo-grade" aria-hidden="true"></div>
<a class="pular" href="#app">Pular para o conteúdo</a>
<header class="topo">
  <div class="topo-in">
    <a class="marca" href="#inicio"><b>Bemidbar</b><i>${p.nome}</i></a>
    <form id="form-busca" role="search"><input id="busca" type="search" autocomplete="off" placeholder="Pesquisar livro, tema ou passagem" aria-label="Pesquisar livro, tema ou passagem bíblica"></form>
    <nav id="abas" aria-label="Seções"></nav>
  </div>
</header>
<main id="app"></main>
<script id="dados" type="application/gzip-base64">${json}</script>
<script>${js.outputFiles[0].text}</script>
`;
    writeFileSync(path.join(APP, `dist/${p.id}.html`), html);
    const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
    console.log(
      `dist/${p.id}.html`.padEnd(24) +
        `${kb.padStart(6)} KB · ${d.estudos.length} estudos · ${d.esbocos.length} esboços · ${d.glossario.length} termos · ${d.cenarios.length} cenários` +
        (p.id === "anotacoes" ? ` · ${d.anotacoes.length} livros anotados` : p.id === "personagens" ? ` · ${d.personagens.length} personagens` : p.de === undefined ? ` · ${d.leituras.length} leituras · ${d.pregadores.length} pregadores · ${d.encontro.length} partes do Encontro · ${d.sermoes.length} sermões · ${d.livros.length} livros` : ""),
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
