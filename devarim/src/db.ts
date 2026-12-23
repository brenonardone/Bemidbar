// Os sermões ficam no aparelho (IndexedDB). Se o navegador não oferecer IndexedDB, usa o localStorage.
import type { Sermao } from "./modelo.ts";

const NOME = "devarim";

/** Avisado a cada alteração feita pelo pastor (a sincronização usa para saber que há algo a enviar). */
let ouvinte: (() => void) | null = null;
export const aoAlterar = (f: () => void) => { ouvinte = f; };
let banco: Promise<IDBDatabase | null> | null = null;

function abrir(): Promise<IDBDatabase | null> {
  if (banco) return banco;
  banco = new Promise((ok) => {
    try {
      const r = indexedDB.open(NOME, 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains("sermoes")) db.createObjectStore("sermoes", { keyPath: "id" });
        if (!db.objectStoreNames.contains("config")) db.createObjectStore("config");
        if (!db.objectStoreNames.contains("copias")) db.createObjectStore("copias", { keyPath: "id" });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
  return banco;
}

const ls = {
  ler: (): Record<string, Sermao> => {
    try { return JSON.parse(localStorage.getItem("devarim-sermoes") || "{}"); } catch { return {}; }
  },
  gravar: (m: Record<string, Sermao>) => {
    try { localStorage.setItem("devarim-sermoes", JSON.stringify(m)); } catch { /* sem espaço */ }
  },
};

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, erro) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

export async function listar(): Promise<Sermao[]> {
  const db = await abrir();
  if (!db) return Object.values(ls.ler());
  return req(db.transaction("sermoes").objectStore("sermoes").getAll() as IDBRequest<Sermao[]>);
}

export async function obter(id: string): Promise<Sermao | undefined> {
  const db = await abrir();
  if (!db) return ls.ler()[id];
  return req(db.transaction("sermoes").objectStore("sermoes").get(id) as IDBRequest<Sermao | undefined>);
}

export async function salvar(s: Sermao, silencioso = false): Promise<void> {
  if (!silencioso) ouvinte?.();
  const db = await abrir();
  const copia = JSON.parse(JSON.stringify(s)) as Sermao;
  if (!db) {
    const m = ls.ler();
    m[s.id] = copia;
    return ls.gravar(m);
  }
  await req(db.transaction("sermoes", "readwrite").objectStore("sermoes").put(copia));
}

export async function remover(id: string): Promise<void> {
  ouvinte?.();
  const db = await abrir();
  if (!db) {
    const m = ls.ler();
    delete m[id];
    return ls.gravar(m);
  }
  await req(db.transaction("sermoes", "readwrite").objectStore("sermoes").delete(id));
}

export async function config<T>(chave: string, valor?: T): Promise<T | undefined> {
  const db = await abrir();
  if (!db) return undefined;
  const st = db.transaction("config", valor === undefined ? "readonly" : "readwrite").objectStore("config");
  if (valor === undefined) return req(st.get(chave) as IDBRequest<T | undefined>);
  await req(st.put(valor, chave));
  return valor;
}

/** Pede ao navegador para não apagar os sermões quando faltar espaço. */
export function pedirPersistencia() {
  try { navigator.storage?.persist?.(); } catch { /* sem suporte */ }
}

/** Troca todos os sermões do aparelho por esta lista (usado ao aplicar a versão do GitHub ou restaurar uma cópia). */
export async function substituirTudo(lista: Sermao[]): Promise<void> {
  const db = await abrir();
  const copia = JSON.parse(JSON.stringify(lista)) as Sermao[];
  if (!db) return ls.gravar(Object.fromEntries(copia.map((s) => [s.id, s])));
  await new Promise<void>((ok, erro) => {
    const tx = db.transaction("sermoes", "readwrite");
    const st = tx.objectStore("sermoes");
    st.clear();
    for (const s of copia) st.put(s);
    tx.oncomplete = () => ok();
    tx.onerror = () => erro(tx.error);
  });
}

/* cópias de segurança locais (as versões que perderam numa troca), as últimas 8 */
export interface Copia { id: string; em: string; origem: "aparelho" | "github"; motivo: string; dados: unknown; total: number }

export async function guardarCopia(c: Omit<Copia, "id" | "em">): Promise<void> {
  const db = await abrir();
  const nova: Copia = { ...c, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), em: new Date().toISOString() };
  if (!db) {
    try {
      const l = JSON.parse(localStorage.getItem("devarim-copias") || "[]") as Copia[];
      localStorage.setItem("devarim-copias", JSON.stringify([nova, ...l].slice(0, 8)));
    } catch { /* sem espaço */ }
    return;
  }
  const todas = await listarCopias();
  const tx = db.transaction("copias", "readwrite");
  const st = tx.objectStore("copias");
  st.put(nova);
  for (const v of todas.slice(7)) st.delete(v.id);
  await new Promise<void>((ok) => { tx.oncomplete = () => ok(); tx.onerror = () => ok(); });
}

export async function listarCopias(): Promise<Copia[]> {
  const db = await abrir();
  let l: Copia[] = [];
  if (!db) {
    try { l = JSON.parse(localStorage.getItem("devarim-copias") || "[]"); } catch { l = []; }
  } else l = await req(db.transaction("copias").objectStore("copias").getAll() as IDBRequest<Copia[]>);
  return l.sort((a, b) => b.em.localeCompare(a.em));
}
