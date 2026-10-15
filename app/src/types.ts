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
  colecao: string;
  serie: string;
  tipo: string;
  criado: string;
  atualizado: string;
  palavras: number;
  refs: RefData[];
  html: string;
  texto: string;
}

export interface Bloco {
  t: "h3" | "p";
  x: string;
  refs?: RefData[];
}

export interface Capitulo {
  titulo: string;
  blocos: Bloco[];
  palavras: number;
}

export interface Livro {
  id: string;
  titulo: string;
  arquivo: string;
  capitulos: Capitulo[];
  palavras: number;
  refs: RefData[];
}

export interface Atividade {
  d: string;
  n: number;
}

export interface Dados {
  gerado: string;
  estudos: Estudo[];
  livros: Livro[];
  atividade: Atividade[];
}
