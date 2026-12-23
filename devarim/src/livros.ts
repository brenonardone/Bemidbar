// Os 66 livros, na ordem do cânon protestante, com o número de capítulos.
export interface Livro { nome: string; abrev: string; caps: number; painel: string }

const L = (nome: string, abrev: string, caps: number, painel: string): Livro => ({ nome, abrev, caps, painel });

export const LIVROS: Livro[] = [
  L("Gênesis", "Gn", 50, "pentateuco"), L("Êxodo", "Êx", 40, "pentateuco"), L("Levítico", "Lv", 27, "pentateuco"),
  L("Números", "Nm", 36, "pentateuco"), L("Deuteronômio", "Dt", 34, "pentateuco"),
  L("Josué", "Js", 24, "historicos"), L("Juízes", "Jz", 21, "historicos"), L("Rute", "Rt", 4, "historicos"),
  L("1 Samuel", "1Sm", 31, "historicos"), L("2 Samuel", "2Sm", 24, "historicos"), L("1 Reis", "1Rs", 22, "historicos"),
  L("2 Reis", "2Rs", 25, "historicos"), L("1 Crônicas", "1Cr", 29, "historicos"), L("2 Crônicas", "2Cr", 36, "historicos"),
  L("Esdras", "Ed", 10, "historicos"), L("Neemias", "Ne", 13, "historicos"), L("Ester", "Et", 10, "historicos"),
  L("Jó", "Jó", 42, "poeticos"), L("Salmos", "Sl", 150, "poeticos"), L("Provérbios", "Pv", 31, "poeticos"),
  L("Eclesiastes", "Ec", 12, "poeticos"), L("Cantares", "Ct", 8, "poeticos"),
  L("Isaías", "Is", 66, "profetas"), L("Jeremias", "Jr", 52, "profetas"), L("Lamentações", "Lm", 5, "profetas"),
  L("Ezequiel", "Ez", 48, "profetas"), L("Daniel", "Dn", 12, "profetas"), L("Oseias", "Os", 14, "profetas"),
  L("Joel", "Jl", 3, "profetas"), L("Amós", "Am", 9, "profetas"), L("Obadias", "Ob", 1, "profetas"),
  L("Jonas", "Jn", 4, "profetas"), L("Miqueias", "Mq", 7, "profetas"), L("Naum", "Na", 3, "profetas"),
  L("Habacuque", "Hc", 3, "profetas"), L("Sofonias", "Sf", 3, "profetas"), L("Ageu", "Ag", 2, "profetas"),
  L("Zacarias", "Zc", 14, "profetas"), L("Malaquias", "Ml", 4, "profetas"),
  L("Mateus", "Mt", 28, "evangelhos"), L("Marcos", "Mc", 16, "evangelhos"), L("Lucas", "Lc", 24, "evangelhos"),
  L("João", "Jo", 21, "evangelhos"), L("Atos", "At", 28, "evangelhos"),
  L("Romanos", "Rm", 16, "cartas"), L("1 Coríntios", "1Co", 16, "cartas"), L("2 Coríntios", "2Co", 13, "cartas"),
  L("Gálatas", "Gl", 6, "cartas"), L("Efésios", "Ef", 6, "cartas"), L("Filipenses", "Fp", 4, "cartas"),
  L("Colossenses", "Cl", 4, "cartas"), L("1 Tessalonicenses", "1Ts", 5, "cartas"), L("2 Tessalonicenses", "2Ts", 3, "cartas"),
  L("1 Timóteo", "1Tm", 6, "cartas"), L("2 Timóteo", "2Tm", 4, "cartas"), L("Tito", "Tt", 3, "cartas"),
  L("Filemom", "Fm", 1, "cartas"), L("Hebreus", "Hb", 13, "cartas"), L("Tiago", "Tg", 5, "cartas"),
  L("1 Pedro", "1Pe", 5, "cartas"), L("2 Pedro", "2Pe", 3, "cartas"), L("1 João", "1Jo", 5, "cartas"),
  L("2 João", "2Jo", 1, "cartas"), L("3 João", "3Jo", 1, "cartas"), L("Judas", "Jd", 1, "cartas"),
  L("Apocalipse", "Ap", 22, "cartas"),
];

export const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const livroPorNome = (nome: string): Livro | undefined => {
  const n = slug(nome);
  return LIVROS.find((l) => slug(l.nome) === n || slug(l.abrev) === n) ?? (n === "salmo" ? LIVROS[18] : undefined);
};
export const ordemLivro = (nome: string) => {
  const l = livroPorNome(nome);
  return l ? LIVROS.indexOf(l) : 99;
};
