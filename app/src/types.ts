/** Referência bíblica compacta: livro (abreviação canônica), capítulo e versos. */
export interface RefData {
  l: string;
  c?: number;
  a?: number;
  b?: number;
}

export interface Estudo {
  id: string;
  titulo: string;
  caminho: string;
  serie: string;
  tipo: string;
  refs: RefData[];
  html: string;
  texto: string;
  /** Markdown original (só no envio; o navegador monta html e texto a partir dele). */
  md?: string;
  /** Em esboços tirados de um estudo: o id do estudo de origem. */
  estudo?: string;
  /** Em esboços tirados de um estudo de livro: o link da parte de origem. */
  origem?: { href: string; titulo: string };
  /** Em sermões: link do vídeo da pregação. */
  video?: string;
}

export interface Bloco {
  t: "h3" | "p";
  x: string;
  refs?: RefData[];
}

export interface Capitulo {
  titulo: string;
  blocos: Bloco[];
}

export interface Livro {
  id: string;
  titulo: string;
  arquivo: string;
  capitulos: Capitulo[];
}

export interface Uso {
  /** id do estudo onde a palavra é comentada */
  estudo?: string;
  ref: string;
  sentido: string;
  obs: string;
}

export interface Termo {
  id: string;
  idioma: "Grego" | "Hebraico";
  termo: string;
  original: string;
  usos: Uso[];
}

export interface ParteLeitura {
  titulo: string;
  html: string;
  texto: string;
  refs: RefData[];
}

/** Estudo de um livro (de outro autor), feito aos poucos, capítulo por capítulo. */
export interface Leitura {
  id: string;
  titulo: string;
  autor: string;
  partes: ParteLeitura[];
}

/** Cenário em 3D (Blender): imagens embutidas + ficha em markdown. */
export interface Cenario {
  id: string;
  titulo: string;
  /** Abreviação do livro da Bíblia (decide o painel); vazio nos cenários sem livro. */
  livro: string;
  textos: string;
  imagens: Array<{ src: string; legenda: string }>;
  html: string;
  texto: string;
  refs: RefData[];
}

/** Um dos 7 painéis do Bemidbar (o conteúdo é dividido por grupo de livros da Bíblia). */
export interface Painel {
  id: string;
  nome: string;
  /** Abreviações dos livros da Bíblia deste painel (vazio no painel "Livros e sermões"). */
  livros: string[];
  /** Todos os painéis, com o link de cada um (vazio enquanto não publicado). */
  todos: Array<{ id: string; nome: string; url: string; livros: string[] }>;
}

export interface Dados {
  gerado: string;
  painel: Painel;
  estudos: Estudo[];
  esbocos: Estudo[];
  glossario: Termo[];
  leituras: Leitura[];
  /** Pregadores: uma pasta por pregador ("Nome - período"), um .md por parte. */
  pregadores: Leitura[];
  /** Personagens bíblicos: uma pasta por personagem ("Nome - textos"), um .md por parte. */
  personagens: Leitura[];
  /** Anotações do pastor: uma pasta por livro da Bíblia, um .md por passagem (cópia fiel das anotações). */
  anotacoes: Leitura[];
  /** Encontro com a Palavra (Dr. Dick Woodward): uma pasta por parte do curso, um fichamento por livro bíblico. */
  encontro: Leitura[];
  sermoes: Estudo[];
  livros: Livro[];
  /** Cenários em 3D: uma pasta por cenário em app/cenarios/, com cenario.md e as imagens. */
  cenarios: Cenario[];
}
