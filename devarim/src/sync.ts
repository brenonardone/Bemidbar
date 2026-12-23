// Sincronização dos sermões com um arquivo dados.json num repositório do GitHub (API REST de conteúdo).
// Regras: nunca gravar na branch padrão (a que publica o site); nunca perder a alteração local;
// antes de substituir qualquer versão, guardar a perdedora numa cópia local recuperável.
// O token fica só neste aparelho, numa chave própria do localStorage, e nunca entra nos dados.
import * as db from "./db.ts";
import { type Backup, conteudo, montarBackup, normalizarBackup } from "./backup.ts";

const K_CFG = "devarim-sync";
const K_TOKEN = "devarim-sync-token";
const API = "https://api.github.com";
const ARQUIVO = "dados.json";

export interface Estado {
  repo: string;
  branch: string;
  conectado: boolean;
  privado: boolean | null;
  sha: string | null; // sha da última versão sincronizada
  pendente: boolean; // há alteração local ainda não enviada
  alteradoLocalEm: string | null; // quando foi a última alteração local
  ultimaSync: string | null;
  erro: string | null;
}

const padrao = (): Estado => ({ repo: "", branch: "dados", conectado: false, privado: null, sha: null, pendente: false, alteradoLocalEm: null, ultimaSync: null, erro: null });
let est: Estado = (() => {
  try { return { ...padrao(), ...JSON.parse(localStorage.getItem(K_CFG) || "{}") }; } catch { return padrao(); }
})();
let rodando = false;
let deNovo = false;
let contador = 0; // sobe a cada alteração local (para saber se algo mudou durante um envio)
let timer = 0;
const ouvintes = new Set<(e: Estado, ocupado: boolean) => void>();

const token = () => { try { return localStorage.getItem(K_TOKEN) || ""; } catch { return ""; } };
function gravar() {
  try { localStorage.setItem(K_CFG, JSON.stringify(est)); } catch { /* sem espaço */ }
  for (const f of ouvintes) f({ ...est }, rodando);
}
export const estado = () => ({ ...est });
export const ocupado = () => rodando;
export function aoMudar(f: (e: Estado, ocupado: boolean) => void) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

export function textoStatus(e = est, oc = rodando): string {
  if (!e.conectado) return "Não conectado";
  if (oc) return "Sincronizando…";
  if (e.erro) return e.erro;
  if (e.pendente) return "Aguardando envio";
  if (!e.ultimaSync) return "Conectado";
  const d = new Date(e.ultimaSync);
  return `Em dia, última sincronização às ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** usuario/repositorio a partir do endereço, quando o app está em usuario.github.io/repositorio */
export function repoDaUrl(): string {
  const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
  const r = location.pathname.split("/").filter(Boolean)[0];
  return m && r ? `${m[1]}/${r}` : "";
}

/* ---------------- ganchos do app ---------------- */
let antesDeLer: () => Promise<void> = async () => {};
let aplicado: () => void = () => {};
let perguntar: (info: { local: number; remoto: number; remotoEm?: string }) => Promise<"github" | "aparelho" | null> = async () => null;

export function iniciar(op: { antesDeLer: typeof antesDeLer; aplicado: typeof aplicado; perguntar: typeof perguntar }) {
  ({ antesDeLer, aplicado, perguntar } = op);
  db.aoAlterar(alterou);
  if (est.conectado) void sincronizar();
  document.addEventListener("visibilitychange", () => {
    if (!est.conectado) return;
    if (document.visibilityState === "visible") void sincronizar();
    else if (est.pendente) { clearTimeout(timer); void sincronizar(); }
  });
  addEventListener("online", () => est.conectado && void sincronizar());
  addEventListener("pagehide", () => { if (est.conectado && est.pendente) { clearTimeout(timer); void sincronizar(); } });
}

/** Chamada a cada alteração local: marca como pendente e envia ~4 s depois da última. */
export function alterou() {
  contador++;
  est.alteradoLocalEm = new Date().toISOString();
  if (!est.conectado) return void gravar();
  est.pendente = true;
  gravar();
  clearTimeout(timer);
  timer = window.setTimeout(() => void sincronizar(), 4000);
}

/* ---------------- API do GitHub ---------------- */
class ErroRede extends Error {}
class ErroConflito extends Error {}
class ErroSync extends Error {}

async function gh(caminho: string, init: RequestInit = {}, cru = false, tk = token()): Promise<Response> {
  try {
    return await fetch(`${API}${caminho}`, {
      ...init,
      cache: "no-store",
      headers: {
        Accept: cru ? "application/vnd.github.raw" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(tk ? { Authorization: `Bearer ${tk}` } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
    });
  } catch {
    throw new ErroRede("Sem conexão; tento de novo depois.");
  }
}

function mensagem(r: Response): string {
  if (r.status === 401) return "Token inválido ou expirado.";
  if (r.status === 403) return r.headers.get("x-ratelimit-remaining") === "0" ? "Limite de uso da API do GitHub atingido; tento de novo mais tarde." : "O token não tem permissão de escrita neste repositório.";
  if (r.status === 404) return "Repositório não encontrado ou sem acesso.";
  return `O GitHub respondeu com erro (${r.status}).`;
}
const caminhoRepo = (repo: string) => `/repos/${repo.split("/").map(encodeURIComponent).join("/")}`;
const refBranch = (b: string) => b.split("/").map(encodeURIComponent).join("/");

/* Base64 de UTF-8, sem quebrar acentos */
function paraBase64(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function deBase64(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

type Remoto = { vazio: true; sha: null } | { vazio: false; sha: string; dados: Backup };

async function lerRemoto(): Promise<Remoto> {
  const url = `${caminhoRepo(est.repo)}/contents/${ARQUIVO}?ref=${encodeURIComponent(est.branch)}`;
  const r = await gh(url);
  if (r.status === 404) return { vazio: true, sha: null };
  if (!r.ok) throw new ErroSync(mensagem(r));
  const j = (await r.json()) as { sha: string; content?: string; encoding?: string; size?: number };
  let texto: string;
  if (j.encoding === "base64" && j.content) texto = deBase64(j.content);
  else {
    // arquivos acima de 1 MB vêm sem o conteúdo: lê o arquivo cru
    const r2 = await gh(url, {}, true);
    if (!r2.ok) throw new ErroSync(mensagem(r2));
    texto = await r2.text();
  }
  let dados: Backup;
  try {
    dados = normalizarBackup(JSON.parse(texto));
  } catch (e) {
    throw new ErroSync(`O arquivo ${ARQUIVO} no GitHub está inválido; nada foi alterado. (${(e as Error).message})`);
  }
  return { vazio: false, sha: j.sha, dados };
}

async function gravarRemoto(dados: Backup, sha: string | null): Promise<string> {
  const corpo = { message: `Devarim: sincronização (${dados.sermoes.length} sermão(ões))`, content: paraBase64(JSON.stringify(dados, null, 1)), branch: est.branch, ...(sha ? { sha } : {}) };
  const r = await gh(`${caminhoRepo(est.repo)}/contents/${ARQUIVO}`, { method: "PUT", body: JSON.stringify(corpo) });
  if (r.status === 409 || r.status === 422) throw new ErroConflito("versão desatualizada");
  if (!r.ok) throw new ErroSync(mensagem(r));
  const j = (await r.json()) as { content: { sha: string } };
  return j.content.sha;
}

/* ---------------- dados locais ---------------- */
async function lerLocal(): Promise<Backup> {
  await antesDeLer();
  return montarBackup(await db.listar(), est.alteradoLocalEm || new Date().toISOString());
}

async function aplicarRemoto(dados: Backup, local: Backup, motivo: string) {
  if (local.sermoes.length && conteudo(local) !== conteudo(dados))
    await db.guardarCopia({ origem: "aparelho", motivo, dados: local, total: local.sermoes.length });
  await db.substituirTudo(dados.sermoes);
  est.alteradoLocalEm = dados.atualizadoEm ?? est.alteradoLocalEm;
  aplicado();
}

async function enviar(local: Backup, sha: string | null) {
  const marca = contador;
  est.sha = await gravarRemoto(local, sha);
  est.pendente = contador !== marca; // o que mudou durante o envio vai no próximo
  est.ultimaSync = new Date().toISOString();
  if (est.pendente) {
    clearTimeout(timer);
    timer = window.setTimeout(() => void sincronizar(), 4000);
  }
}

/* ---------------- o ciclo de sincronização ---------------- */
async function ciclo(tentativa: number): Promise<void> {
  const local = await lerLocal();
  const r = await lerRemoto();
  try {
    if (r.vazio) {
      if (est.pendente || local.sermoes.length) await enviar(local, null);
      else est.ultimaSync = new Date().toISOString();
    } else if (r.sha !== est.sha) {
      if (conteudo(r.dados) === conteudo(local)) {
        est.sha = r.sha;
        est.pendente = false;
        est.ultimaSync = new Date().toISOString();
      } else if (!est.pendente) {
        // só o GitHub mudou: aplica a versão de lá
        await aplicarRemoto(r.dados, local, "substituída por uma versão mais nova do GitHub");
        est.sha = r.sha;
        est.ultimaSync = new Date().toISOString();
      } else if ((r.dados.atualizadoEm ?? "") > (local.atualizadoEm ?? "")) {
        // os dois mudaram: vence a mais recente (aqui, a do GitHub)
        await aplicarRemoto(r.dados, local, "conflito: a versão do GitHub era mais recente");
        est.sha = r.sha;
        est.pendente = false;
        est.ultimaSync = new Date().toISOString();
      } else {
        // os dois mudaram: vence a deste aparelho; a do GitHub fica guardada
        await db.guardarCopia({ origem: "github", motivo: "conflito: a versão deste aparelho era mais recente", dados: r.dados, total: r.dados.sermoes.length });
        await enviar(local, r.sha);
      }
    } else if (est.pendente) await enviar(local, r.sha);
    else est.ultimaSync = new Date().toISOString();
  } catch (e) {
    if (e instanceof ErroConflito && tentativa === 0) return ciclo(1);
    if (e instanceof ErroConflito) throw new ErroSync("O arquivo mudou no GitHub durante o envio; tento de novo depois.");
    throw e;
  }
}

export async function sincronizar(): Promise<void> {
  if (!est.conectado || !token()) return;
  if (rodando) { deNovo = true; return; }
  clearTimeout(timer);
  rodando = true;
  est.erro = null;
  gravar();
  try {
    await ciclo(0);
    est.erro = null;
  } catch (e) {
    est.erro = e instanceof Error && e.message ? e.message : "A sincronização falhou.";
  } finally {
    rodando = false;
    gravar();
  }
  if (deNovo) { deNovo = false; void sincronizar(); }
}

/* ---------------- conectar e desconectar ---------------- */
export async function conectar(repo: string, branch: string, tk: string): Promise<void> {
  repo = repo.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/, "").replace(/\/+$/, "");
  branch = branch.trim() || "dados";
  tk = tk.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("Escreva o repositório no formato usuario/repositorio.");
  if (!tk) throw new Error("Cole o token de acesso.");
  // 1. o repositório
  const r = await gh(caminhoRepo(repo), {}, false, tk).catch((e) => { throw new Error(e.message); });
  if (!r.ok) throw new Error(mensagem(r));
  const info = (await r.json()) as { private: boolean; default_branch: string; permissions?: { push?: boolean } };
  if (branch === info.default_branch)
    throw new Error(`A branch "${branch}" é a principal do repositório (a que publica o site). Os dados nunca são gravados nela: use outra, como "dados".`);
  // 2. a branch: se não existir, nasce da principal
  const rb = await gh(`${caminhoRepo(repo)}/git/ref/heads/${refBranch(branch)}`, {}, false, tk);
  if (rb.status === 404) {
    const rp = await gh(`${caminhoRepo(repo)}/git/ref/heads/${refBranch(info.default_branch)}`, {}, false, tk);
    if (!rp.ok) throw new Error(mensagem(rp));
    const base = (await rp.json()) as { object: { sha: string } };
    const rc = await gh(`${caminhoRepo(repo)}/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: base.object.sha }) }, false, tk);
    if (!rc.ok) throw new Error(rc.status === 422 ? "Não foi possível criar a branch (nome inválido?)." : mensagem(rc));
  } else if (!rb.ok) throw new Error(mensagem(rb));
  // 3. guarda a configuração (o token numa chave própria)
  try { localStorage.setItem(K_TOKEN, tk); } catch { throw new Error("Este navegador não deixa guardar o token."); }
  est = { ...est, repo, branch, privado: !!info.private, conectado: true, sha: null, erro: null };
  gravar();
  // 4. primeira sincronização, com as regras de segurança
  rodando = true;
  gravar();
  try {
    const local = await lerLocal();
    const rem = await lerRemoto();
    if (rem.vazio) await enviar(local, null);
    else if (!local.sermoes.length) {
      await aplicarRemoto(rem.dados, local, "");
      est.sha = rem.sha;
      est.pendente = false;
      est.ultimaSync = new Date().toISOString();
    } else if (conteudo(rem.dados) === conteudo(local)) {
      est.sha = rem.sha;
      est.pendente = false;
      est.ultimaSync = new Date().toISOString();
    } else {
      rodando = false;
      gravar();
      const escolha = await perguntar({ local: local.sermoes.length, remoto: rem.dados.sermoes.length, remotoEm: rem.dados.atualizadoEm });
      rodando = true;
      gravar();
      if (escolha === "github") {
        await aplicarRemoto(rem.dados, local, "ao conectar, o pastor escolheu os dados do GitHub");
        est.sha = rem.sha;
        est.pendente = false;
        est.ultimaSync = new Date().toISOString();
      } else if (escolha === "aparelho") {
        await db.guardarCopia({ origem: "github", motivo: "ao conectar, o pastor escolheu os dados deste aparelho", dados: rem.dados, total: rem.dados.sermoes.length });
        await enviar(await lerLocal(), rem.sha);
      } else {
        desconectar();
        throw new Error("Conexão cancelada: nada foi alterado.");
      }
    }
    est.erro = null;
  } catch (e) {
    if (est.conectado && (e as Error).message) est.erro = (e as Error).message;
    throw e;
  } finally {
    rodando = false;
    gravar();
  }
}

export function desconectar() {
  clearTimeout(timer);
  try { localStorage.removeItem(K_TOKEN); } catch { /* */ }
  est = { ...est, conectado: false, sha: null, pendente: false, erro: null, ultimaSync: null, privado: null };
  gravar();
}

/** Restaura uma cópia local: a versão atual vira cópia, a escolhida volta e é enviada. */
export async function restaurarCopia(dados: unknown): Promise<number> {
  const b = normalizarBackup(dados);
  const atual = await lerLocal();
  if (atual.sermoes.length) await db.guardarCopia({ origem: "aparelho", motivo: "antes de restaurar uma cópia", dados: atual, total: atual.sermoes.length });
  await db.substituirTudo(b.sermoes);
  alterou();
  aplicado();
  return b.sermoes.length;
}
