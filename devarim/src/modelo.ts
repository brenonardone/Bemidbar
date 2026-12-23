// O modelo de um sermão do Devarim: sempre a partir de um texto-base (livro, capítulo, versículos).
import { livroPorNome } from "./livros.ts";

export type Status = "rascunho" | "revisao" | "pronto" | "pregado";
export const STATUS: { id: Status; nome: string }[] = [
  { id: "rascunho", nome: "Rascunho" },
  { id: "revisao", nome: "Revisão" },
  { id: "pronto", nome: "Pronto" },
  { id: "pregado", nome: "Pregado" },
];

export type TipoBloco =
  | "oracao" | "contexto" | "ideia" | "introducao" | "exposicao" | "cristo"
  | "ilustracoes" | "aplicacoes" | "conclusao" | "anotacoes" | "livre";

export interface Ponto { id: string; texto: string }

/** Um bloco da exposição: um versículo do texto-base. */
export interface Verso {
  v: number;
  ponto: string; // a afirmação que nasce deste versículo (opcional: nem todo versículo vira ponto)
  observacao: string;
  palavras: string;
  nuances: string;
  refs: string; // referências cruzadas: servem a este versículo
  aplicacao: string; // onde o ponto desce para a vida
}

export interface Bloco {
  id: string;
  tipo: TipoBloco;
  titulo: string; // só muda no bloco livre
  campos: Record<string, string>;
  listas: Record<string, Ponto[]>;
  versos?: Verso[];
}

export interface Sermao {
  id: string;
  livro: string;
  capitulo: number;
  vIni: number;
  vFim: number;
  titulo: string;
  data: string; // AAAA-MM-DD
  ocasiao: string;
  publico: string;
  status: Status;
  versao: string; // tradução do texto colado (ex.: ARA)
  textoBase: string; // colado pelo pastor
  blocos: Bloco[];
  criadoEm: string;
  alteradoEm: string;
  exportadoHash?: string;
  exportadoEm?: string;
}

export interface Campo { chave: string; rotulo: string; linhas: number }
export interface DefBloco {
  titulo: string;
  perguntas: string[];
  campos: Campo[];
  listas: { chave: string; rotulo: string; vazio: string }[];
  unico: boolean; // só um por sermão
  removivel: boolean;
}

/** Os blocos, na ordem padrão, com as perguntas-guia. O app pergunta; quem escreve é o pregador. */
export const DEF: Record<TipoBloco, DefBloco> = {
  oracao: {
    titulo: "Oração e busca do Espírito",
    perguntas: [
      "O que este texto exige de mim antes de exigir da igreja?",
      "Que pecado ou distração preciso confessar antes de abrir a boca?",
      "O que peço ao Espírito para iluminar, a mim e aos ouvintes?",
    ],
    campos: [{ chave: "texto", rotulo: "Oração", linhas: 4 }],
    listas: [], unico: true, removivel: true,
  },
  contexto: {
    titulo: "Contexto",
    perguntas: [
      "Quem escreveu, para quem, quando e por quê?",
      "O que vem antes e depois? Qual é o gênero do texto e como isso muda a leitura?",
      "Onde esta passagem está na história da redenção, da criação à nova criação?",
    ],
    campos: [
      { chave: "historico", rotulo: "Histórico", linhas: 3 },
      { chave: "literario", rotulo: "Literário", linhas: 3 },
      { chave: "canonico", rotulo: "Canônico", linhas: 3 },
    ],
    listas: [], unico: true, removivel: true,
  },
  ideia: {
    titulo: "Ideia central",
    perguntas: [
      "Do que o texto fala (o assunto) e o que ele diz sobre isso (o complemento)?",
      "Cabe numa frase só, que um adolescente repetiria na saída?",
      "Esta frase é do texto ou é minha?",
    ],
    campos: [{ chave: "texto", rotulo: "Em uma frase", linhas: 2 }],
    listas: [], unico: true, removivel: false,
  },
  introducao: {
    titulo: "Introdução",
    perguntas: [
      "Que necessidade real do ouvinte este texto responde?",
      "Como levo as pessoas ao texto, e não para longe dele?",
      "A introdução promete o que a exposição vai cumprir?",
    ],
    campos: [{ chave: "texto", rotulo: "Introdução", linhas: 5 }],
    listas: [], unico: true, removivel: true,
  },
  exposicao: {
    titulo: "Exposição versículo por versículo",
    perguntas: [
      "O que o versículo diz, exatamente? Leia devagar, palavra por palavra.",
      "Que palavra ou construção carrega o peso? O que se perde numa leitura apressada?",
      "As referências cruzadas iluminam este versículo, ou estão tomando o lugar dele?",
      "Onde este ponto toca a vida de quem ouve?",
    ],
    campos: [], listas: [], unico: true, removivel: false,
  },
  cristo: {
    titulo: "Cristo no texto",
    perguntas: [
      "Como este texto aponta para a pessoa e a obra de Cristo, sem forçar?",
      "É promessa, tipo, tema que se cumpre, contraste ou a própria palavra de Cristo?",
      "O ouvinte sai daqui olhando para si ou para Ele?",
    ],
    campos: [{ chave: "texto", rotulo: "Cristo no texto", linhas: 5 }],
    listas: [], unico: true, removivel: true,
  },
  ilustracoes: {
    titulo: "Ilustrações",
    perguntas: [
      "A ilustração acende uma verdade do texto ou rouba a cena?",
      "Que versículo ela serve?",
      "É verdadeira, verificável e adequada ao público?",
    ],
    campos: [],
    listas: [{ chave: "itens", rotulo: "Ilustrações", vazio: "Nenhuma ilustração ainda." }],
    unico: true, removivel: true,
  },
  aplicacoes: {
    titulo: "Aplicações",
    perguntas: [
      "O que o texto pede para crer, sentir e fazer?",
      "A aplicação nasce do texto ou de um assunto que eu já queria pregar?",
      "Ela leva à graça de Cristo ou apenas ao esforço próprio?",
    ],
    campos: [],
    listas: [
      { chave: "coracao", rotulo: "Coração", vazio: "Para a vida interior." },
      { chave: "casa", rotulo: "Casa", vazio: "Para a família e o lar." },
      { chave: "igreja", rotulo: "Igreja", vazio: "Para a comunidade da fé." },
      { chave: "mundo", rotulo: "Mundo", vazio: "Para o trabalho, a cidade e a missão." },
    ],
    unico: true, removivel: true,
  },
  conclusao: {
    titulo: "Conclusão e apelo",
    perguntas: [
      "Como a ideia central volta, uma última vez, com força?",
      "A que o texto chama: arrependimento, fé, obediência, consolo?",
      "O apelo depende do Espírito ou da pressão do pregador?",
    ],
    campos: [
      { chave: "conclusao", rotulo: "Conclusão", linhas: 4 },
      { chave: "apelo", rotulo: "Apelo", linhas: 3 },
    ],
    listas: [], unico: true, removivel: true,
  },
  anotacoes: {
    titulo: "Anotações livres",
    perguntas: ["O que não cabe nos outros blocos, mas não quero perder?"],
    campos: [{ chave: "texto", rotulo: "Anotações", linhas: 5 }],
    listas: [], unico: true, removivel: true,
  },
  livre: {
    titulo: "Bloco livre",
    perguntas: ["A que versículo do texto este bloco serve?"],
    campos: [{ chave: "texto", rotulo: "Texto", linhas: 4 }],
    listas: [{ chave: "itens", rotulo: "Pontos", vazio: "Nenhum ponto." }],
    unico: false, removivel: true,
  },
};

export const ORDEM_PADRAO: TipoBloco[] = [
  "oracao", "contexto", "ideia", "introducao", "exposicao", "cristo", "ilustracoes", "aplicacoes", "conclusao", "anotacoes",
];

export const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const novoVerso = (v: number): Verso => ({ v, ponto: "", observacao: "", palavras: "", nuances: "", refs: "", aplicacao: "" });

export function novoBloco(tipo: TipoBloco, s?: Pick<Sermao, "vIni" | "vFim">): Bloco {
  const d = DEF[tipo];
  const b: Bloco = {
    id: novoId(), tipo, titulo: d.titulo,
    campos: Object.fromEntries(d.campos.map((c) => [c.chave, ""])),
    listas: Object.fromEntries(d.listas.map((l) => [l.chave, []])),
  };
  if (tipo === "exposicao" && s) b.versos = faixa(s.vIni, s.vFim).map(novoVerso);
  return b;
}

export const faixa = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, k) => a + k);

export function novoSermao(livro: string, capitulo: number, vIni: number, vFim: number, textoBase: string, versao: string): Sermao {
  const agora = new Date().toISOString();
  const s: Sermao = {
    id: novoId(), livro, capitulo, vIni, vFim, titulo: "", data: hoje(), ocasiao: "", publico: "",
    status: "rascunho", versao, textoBase, blocos: [], criadoEm: agora, alteradoEm: agora,
  };
  s.blocos = ORDEM_PADRAO.map((t) => novoBloco(t, s));
  return s;
}

/** A data local de hoje (nunca toISOString, que é UTC). */
export function hoje(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const versiculos = (s: Pick<Sermao, "vIni" | "vFim">) => (s.vIni === s.vFim ? `${s.vIni}` : `${s.vIni}-${s.vFim}`);
export const referencia = (s: Pick<Sermao, "livro" | "capitulo" | "vIni" | "vFim">) => `${s.livro} ${s.capitulo}:${versiculos(s)}`;

export function dataBR(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/**
 * Separa o texto colado em versículos pelo número que aparece antes de cada um
 * ("28 Sabemos que..." ou "28. Sabemos" ou "v. 28 Sabemos"). Só aceita números dentro da faixa,
 * em ordem crescente; sem números, devolve o texto inteiro como um bloco só.
 */
export function separarVersos(texto: string, vIni: number, vFim: number): Map<number, string> {
  const r = new Map<number, string>();
  const t = texto.replace(/\r/g, "").trim();
  if (!t) return r;
  const re = /(^|[\s\u00a0"“(])(?:v\.?\s*)?(\d{1,3})(?:[.:)]|\s)\s*(?=\S)/g;
  const achados: { v: number; ini: number; fim: number }[] = [];
  let esperado = vIni;
  for (let m: RegExpExecArray | null; (m = re.exec(t)); ) {
    const v = Number(m[2]);
    if (v === esperado && v <= vFim) {
      achados.push({ v, ini: m.index + m[1].length, fim: re.lastIndex });
      esperado++;
    }
  }
  if (!achados.length) return r;
  achados.forEach((a, k) => {
    const prox = achados[k + 1];
    r.set(a.v, t.slice(a.fim, prox ? prox.ini : undefined).replace(/\s+/g, " ").trim());
  });
  return r;
}

/** Uma assinatura do conteúdo, para saber se há alteração não exportada. */
export function assinatura(s: Sermao): string {
  const { exportadoHash: _a, exportadoEm: _b, alteradoEm: _c, ...resto } = s;
  const txt = JSON.stringify(resto);
  let h = 5381;
  for (let i = 0; i < txt.length; i++) h = ((h << 5) + h + txt.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + txt.length.toString(36);
}

export const nomeArquivo = (s: Sermao) => {
  const l = livroPorNome(s.livro);
  const livro = (l?.nome ?? s.livro).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `devarim-${livro}-${s.capitulo}-${versiculos(s)}-${s.data || hoje()}`;
};

export const vazio = (x: string | undefined) => !x || !x.trim();
