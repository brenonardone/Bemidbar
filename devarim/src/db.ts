// Os sermões ficam no aparelho (IndexedDB). Se o navegador não oferecer IndexedDB, usa o localStorage.
import type { Sermao } from "./modelo.ts";

const NOME = "devarim";
let banco: Promise<IDBDatabase | null> | null = null;

function abrir(): Promise<IDBDatabase | null> {
  if (banco) return banco;
  banco = new Promise((ok) => {
    try {
      const r = indexedDB.open(NOME, 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains("sermoes")) db.createObjectStore("sermoes", { keyPath: "id" });
        if (!db.objectStoreNames.contains("config")) db.createObjectStore("config");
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

export async function salvar(s: Sermao): Promise<void> {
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
