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

export interface Dados {
  gerado: string;
  estudos: Estudo[];
  esbocos: Estudo[];
  glossario: Termo[];
  leituras: Leitura[];
  /** Pregadores: uma pasta por pregador ("Nome - período"), um .md por parte. */
  pregadores: Leitura[];
  /** Encontro com a Palavra (Dr. Dick Woodward): uma pasta por parte do curso, um fichamento por livro bíblico. */
  encontro: Leitura[];
  sermoes: Estudo[];
  livros: Livro[];
}
