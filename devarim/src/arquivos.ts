// Onde os arquivos exportados vão parar: na pasta devarim/sermoes/ escolhida uma vez (Chrome e Edge no computador)
// ou na pasta de downloads (celular e outros navegadores).
import { config } from "./db.ts";

type Pasta = FileSystemDirectoryHandle & {
  queryPermission?: (o: { mode: string }) => Promise<string>;
  requestPermission?: (o: { mode: string }) => Promise<string>;
};
const temPasta = () => typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function";

export const podeEscolherPasta = temPasta;

export async function escolherPasta(): Promise<string | null> {
  if (!temPasta()) return null;
  try {
    const p = (await (window as unknown as { showDirectoryPicker: (o: object) => Promise<Pasta> }).showDirectoryPicker({ id: "devarim-sermoes", mode: "readwrite" })) as Pasta;
    await config("pasta", p);
    return p.name;
  } catch {
    return null;
  }
}

export async function nomePasta(): Promise<string | null> {
  const p = await config<Pasta>("pasta");
  return p?.name ?? null;
}

export async function esquecerPasta() {
  await config("pasta", null);
}

async function pastaComPermissao(): Promise<Pasta | null> {
  const p = await config<Pasta>("pasta");
  if (!p) return null;
  try {
    const q = (await p.queryPermission?.({ mode: "readwrite" })) ?? "granted";
    if (q === "granted") return p;
    const r = await p.requestPermission?.({ mode: "readwrite" });
    return r === "granted" ? p : null;
  } catch {
    return null;
  }
}

/** Grava o arquivo na pasta escolhida; sem pasta, baixa. Devolve onde foi parar. */
export async function guardar(blob: Blob, nome: string): Promise<"pasta" | "download"> {
  const p = temPasta() ? await pastaComPermissao() : null;
  if (p) {
    try {
      const f = await p.getFileHandle(nome, { create: true });
      const w = await (f as FileSystemFileHandle & { createWritable: () => Promise<FileSystemWritableFileStream> }).createWritable();
      await w.write(blob);
      await w.close();
      return "pasta";
    } catch {
      /* cai no download */
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "download";
}
