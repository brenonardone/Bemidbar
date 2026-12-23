// As três perguntas de verificação do sermão expositivo.
import { type Sermao, vazio } from "./modelo.ts";

export interface Item { id: string; pergunta: string; ok: boolean; detalhe: string }

const frases = (t: string) => t.trim().split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú"“])/).filter((x) => x.trim().length > 3);

export function checklist(s: Sermao): Item[] {
  const ex = s.blocos.find((b) => b.tipo === "exposicao");
  const versos = ex?.versos ?? [];
  const pontos = versos.filter((v) => !vazio(v.ponto));
  const ideia = s.blocos.find((b) => b.tipo === "ideia")?.campos.texto ?? "";

  // 1. os pontos nascem do texto: cada ponto está num versículo e tem a observação desse versículo
  const semBase = pontos.filter((v) => vazio(v.observacao)).map((v) => v.v);
  const livres = s.blocos.filter((b) => b.tipo === "livre").length;
  const i1: Item = {
    id: "texto", pergunta: "Os pontos nascem do texto?",
    ok: pontos.length > 0 && semBase.length === 0,
    detalhe: !pontos.length
      ? "Nenhum ponto ainda. Escreva o ponto dentro do versículo de onde ele nasce."
      : semBase.length
        ? `Ponto sem observação do versículo: v. ${semBase.join(", ")}. Mostre no texto de onde o ponto sai.`
        : `${pontos.length} ponto(s), cada um ancorado no seu versículo.${livres ? ` Confira se os ${livres} bloco(s) livre(s) servem a um versículo.` : ""}`,
  };
  // 2. uma só ideia central
  const fs = frases(ideia);
  const i2: Item = {
    id: "ideia", pergunta: "Há uma só ideia central?",
    ok: fs.length === 1 && ideia.trim().split(/\s+/).length <= 40,
    detalhe: vazio(ideia)
      ? "A ideia central está vazia. Escreva o assunto e o que o texto diz sobre ele, numa frase."
      : fs.length > 1
        ? `A ideia central tem ${fs.length} frases. Reduza a uma.`
        : ideia.trim().split(/\s+/).length > 40
          ? "A frase passou de 40 palavras. Ela cabe na memória de quem ouve?"
          : "Uma frase só.",
  };
  // 3. cada ponto termina em aplicação
  const semAplic = pontos.filter((v) => vazio(v.aplicacao)).map((v) => v.v);
  const i3: Item = {
    id: "aplicacao", pergunta: "Cada ponto termina em aplicação?",
    ok: pontos.length > 0 && semAplic.length === 0,
    detalhe: !pontos.length ? "Sem pontos ainda." : semAplic.length ? `Ponto sem aplicação: v. ${semAplic.join(", ")}.` : "Todos os pontos descem para a vida.",
  };
  return [i1, i2, i3];
}
