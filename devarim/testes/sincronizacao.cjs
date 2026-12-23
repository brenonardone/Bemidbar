// Testes da sincronização com a API do GitHub simulada (page.route). Uso: sirva devarim/dist em http://localhost:8766/Bemidbar/devarim/ e rode: node devarim/testes/sincronizacao.cjs
const { chromium } = require('playwright');
const URL0 = 'http://localhost:8766/Bemidbar/devarim/';
const TOKEN = 'token-de-teste-123';
const gh = { privado: false, refs: { main: 'sha-main' }, file: null, puts: [], falhaRede: false, grande: false, log: [] };
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const ub64 = (s) => Buffer.from(s, 'base64').toString('utf8');
let n = 0;
async function rota(route) {
  const req = route.request(); const u = new URL(req.url()); const p = u.pathname; const m = req.method();
  gh.log.push(m + ' ' + p + u.search);
  if (gh.falhaRede) return route.abort('internetdisconnected');
  const json = (st, o, h = {}) => route.fulfill({ status: st, contentType: 'application/json', headers: h, body: JSON.stringify(o) });
  if ((req.headers()['authorization'] || '') !== 'Bearer ' + TOKEN) return json(401, { message: 'Bad credentials' });
  if (p === '/repos/o/r') return json(200, { private: gh.privado, default_branch: 'main' });
  if (p.startsWith('/repos/x/')) return json(404, { message: 'Not Found' });
  let mm = /^\/repos\/o\/r\/git\/ref\/heads\/(.+)$/.exec(p);
  if (mm) return gh.refs[decodeURIComponent(mm[1])] ? json(200, { object: { sha: gh.refs[decodeURIComponent(mm[1])] } }) : json(404, {});
  if (p === '/repos/o/r/git/refs' && m === 'POST') { const b = JSON.parse(req.postData()); gh.refs[b.ref.replace('refs/heads/', '')] = b.sha; return json(201, {}); }
  if (p === '/repos/o/r/contents/dados.json') {
    if (m === 'GET') {
      if (u.searchParams.get('ref') === 'main') return json(404, {});
      if (!gh.file) return json(404, { message: 'Not Found' });
      if (req.headers()['accept'] === 'application/vnd.github.raw') return route.fulfill({ status: 200, contentType: 'text/plain', body: gh.file.texto });
      return json(200, gh.grande ? { sha: gh.file.sha, content: '', encoding: 'none', size: 2e6 } : { sha: gh.file.sha, content: b64(gh.file.texto), encoding: 'base64', size: gh.file.texto.length });
    }
    if (m === 'PUT') {
      const b = JSON.parse(req.postData()); gh.puts.push(req.postData());
      if (gh.atrasoPut) await new Promise(r => setTimeout(r, gh.atrasoPut));
      if (b.branch === 'main') return json(403, { message: 'proibido' });
      if (gh.trocarNoPut) { gh.trocarNoPut = false; gh.file = { sha: 'sha-mudou-no-meio', texto: gh.file.texto }; return json(409, { message: 'conflict' }); }
      if (gh.file && b.sha !== gh.file.sha) return json(409, { message: 'conflict' });
      if (!gh.file && b.sha) return json(422, { message: 'sha' });
      gh.file = { sha: 'sha-' + (++n), texto: ub64(b.content) };
      return json(200, { content: { sha: gh.file.sha } });
    }
  }
  return json(404, { message: 'rota de teste não prevista ' + p });
}
const dadosRemotos = () => JSON.parse(gh.file.texto);
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FALHA') + ' ' + msg); if (!c) process.exitCode = 1; };

(async () => {
  const b = await chromium.launch();
  const aparelho = async () => {
    const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 860 } });
    await ctx.route('https://api.github.com/**', rota);
    const p = await ctx.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(e.message));
    await p.goto(URL0); await p.waitForTimeout(500); return { ctx, p };
  };
  const criar = (p, livro, cap, ini, fim, titulo) => p.evaluate(async ([livro, cap, ini, fim, titulo]) => { const D = window.__devarim; const s = D.novoSermao(livro, cap, ini, fim, `${ini} Texto de teste com ação e coração.`, 'ARA'); s.titulo = titulo; await D.db.salvar(s); return s.id; }, [livro, cap, ini, fim, titulo]);
  const conectar = async (p, repo = 'o/r', branch = 'dados', token = TOKEN) => {
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(300);
    await p.fill('#s-repo', repo); await p.fill('#s-branch', branch); await p.fill('#s-token', token);
    await p.click('#sync-conectar'); await p.waitForTimeout(900);
  };
  const status = (p) => p.evaluate(() => window.__devarim.sync.textoStatus());
  const titulos = (p) => p.evaluate(async () => (await window.__devarim.db.listar()).map(s => s.titulo).sort());

  // 8a. token errado, repo inexistente e branch padrão recusada
  let A = await aparelho();
  const idA = await criar(A.p, 'Romanos', 8, 28, 30, 'Sermão A');
  await conectar(A.p, 'o/r', 'dados', 'token-errado'); ok((await A.p.textContent('#sync-erro')).includes('Token inválido'), 'token errado: "' + await A.p.textContent('#sync-erro') + '"');
  await conectar(A.p, 'x/nao-existe'); ok((await A.p.textContent('#sync-erro')).includes('não encontrado'), 'repo inexistente: "' + await A.p.textContent('#sync-erro') + '"');
  await conectar(A.p, 'o/r', 'main'); ok((await A.p.textContent('#sync-erro')).includes('principal'), 'branch padrão recusada');
  ok(!gh.puts.length && !gh.file, 'nada gravado depois dos erros');

  // 1. conectar com GitHub vazio
  await conectar(A.p);
  ok(!!gh.refs.dados && gh.refs.dados === 'sha-main', 'branch "dados" criada a partir da main');
  ok(gh.file && dadosRemotos().sermoes.length === 1 && dadosRemotos().sermoes[0].titulo === 'Sermão A' && !!dadosRemotos().atualizadoEm, 'GitHub vazio: dados locais enviados com atualizadoEm');
  ok(/Em dia/.test(await status(A.p)), 'status: ' + await status(A.p));
  ok(await A.p.isVisible('.alerta[role=alert]'), 'aviso de repositório público visível');
  await A.p.screenshot({ path: 'sync-ajustes.png', fullPage: true });

  // 2. envio automático depois de digitar (um commit só)
  const putsAntes = gh.puts.length;
  await A.p.goto(URL0 + '#s-' + idA); await A.p.waitForTimeout(400);
  await A.p.fill('[data-k="s:titulo"]', ''); await A.p.type('[data-k="s:titulo"]', 'Sermão A editado', { delay: 30 });
  await A.p.waitForTimeout(1500); ok(gh.puts.length === putsAntes, 'antes de 4 s: nada enviado ainda');
  await A.p.waitForTimeout(4500);
  ok(gh.puts.length === putsAntes + 1 && dadosRemotos().sermoes[0].titulo === 'Sermão A editado', 'envio automático: 1 commit com o título novo');

  // 3. mudança vinda de outro aparelho
  const rem = dadosRemotos(); rem.sermoes[0].titulo = 'Mudado no celular'; rem.atualizadoEm = new Date(Date.now() + 1000).toISOString();
  gh.file = { sha: 'sha-outro', texto: JSON.stringify(rem) };
  await A.p.evaluate(() => window.__devarim.sync.sincronizar()); await A.p.waitForTimeout(800);
  ok((await titulos(A.p))[0] === 'Mudado no celular', 'mudança de outro aparelho aplicada');
  ok(await A.p.inputValue('[data-k="s:titulo"]') === 'Mudado no celular', 'a tela do editor recarregou com a versão nova');

  // 6. falha de rede e reenvio
  gh.falhaRede = true;
  await A.p.fill('[data-k="s:titulo"]', 'Feito sem internet'); await A.p.waitForTimeout(5200);
  ok(/Sem conexão/.test(await status(A.p)), 'sem rede: ' + await status(A.p));
  ok(await A.p.isVisible('.faixa-sync'), 'faixa discreta de falha na tela');
  ok(dadosRemotos().sermoes[0].titulo === 'Mudado no celular', 'nada perdido: GitHub ainda com a versão anterior');
  ok((await titulos(A.p))[0] === 'Feito sem internet', 'alteração local mantida');
  gh.falhaRede = false;
  await A.p.evaluate(() => window.dispatchEvent(new Event('online'))); await A.p.waitForTimeout(1000);
  ok(dadosRemotos().sermoes[0].titulo === 'Feito sem internet', 'internet voltou: alteração pendente enviada');
  ok(!(await A.p.isVisible('.faixa-sync')), 'faixa sumiu');

  // 7. conflito: os dois lados mudaram
  // 7a. o do aparelho é mais recente: vence o aparelho, o do GitHub vira cópia
  gh.falhaRede = true;
  const r2 = dadosRemotos(); r2.sermoes[0].titulo = 'GitHub antigo'; r2.atualizadoEm = new Date(Date.now() - 60000).toISOString();
  gh.file = { sha: 'sha-conf1', texto: JSON.stringify(r2) };
  await A.p.fill('[data-k="s:titulo"]', 'Aparelho mais novo'); await A.p.waitForTimeout(800);
  gh.falhaRede = false; await A.p.evaluate(() => window.__devarim.sync.sincronizar()); await A.p.waitForTimeout(1000);
  ok(dadosRemotos().sermoes[0].titulo === 'Aparelho mais novo', 'conflito: aparelho mais recente venceu');
  let copias = await A.p.evaluate(async () => (await window.__devarim.db.listarCopias()).map(c => c.origem + ':' + c.dados.sermoes[0].titulo));
  ok(copias.includes('github:GitHub antigo'), 'versão perdedora do GitHub guardada em cópia');
  // 7b. o do GitHub é mais recente: vence o GitHub, o do aparelho vira cópia
  gh.falhaRede = true;
  await A.p.fill('[data-k="s:titulo"]', 'Aparelho velho'); await A.p.waitForTimeout(600);
  const r3 = dadosRemotos(); r3.sermoes[0].titulo = 'GitHub mais novo'; r3.atualizadoEm = new Date(Date.now() + 60000).toISOString();
  gh.file = { sha: 'sha-conf2', texto: JSON.stringify(r3) };
  gh.falhaRede = false; await A.p.evaluate(() => window.__devarim.sync.sincronizar()); await A.p.waitForTimeout(1000);
  ok((await titulos(A.p))[0] === 'GitHub mais novo', 'conflito: GitHub mais recente venceu');
  copias = await A.p.evaluate(async () => (await window.__devarim.db.listarCopias()).map(c => c.origem + ':' + c.dados.sermoes[0].titulo));
  ok(copias.includes('aparelho:Aparelho velho'), 'versão perdedora do aparelho guardada em cópia');
  // restaurar a cópia pela tela
  await A.p.goto(URL0 + '#ajustes'); await A.p.waitForTimeout(400);
  ok(await A.p.$$eval('.copias li', l => l.length) >= 2, 'lista de cópias na tela');
  // 409 no envio: busca de novo e repete
  // o arquivo muda no GitHub entre a leitura e o envio (o PUT responde 409)
  { const r4 = dadosRemotos(); r4.atualizadoEm = new Date(Date.now() - 3600000).toISOString(); gh.file = { sha: 'sha-velho', texto: JSON.stringify(r4) };
    await A.p.evaluate(() => window.__devarim.sync.sincronizar()); await A.p.waitForTimeout(600); }
  gh.trocarNoPut = true; const n409 = gh.puts.length;
  await A.p.evaluate(async () => { const D = window.__devarim; const [s] = await D.db.listar(); s.ocasiao = 'teste 409'; await D.db.salvar(s); });
  await A.p.evaluate(() => window.__devarim.sync.sincronizar()); await A.p.waitForTimeout(1200);
  ok(gh.puts.length === n409 + 2 && dadosRemotos().sermoes[0].ocasiao === 'teste 409', 'PUT com 409: buscou de novo e repetiu uma vez (' + (gh.puts.length - n409) + ' envios)');

  // alteração feita durante um envio: continua pendente e vai no envio seguinte
  gh.atrasoPut = 1500;
  await A.p.evaluate(async () => { const D = window.__devarim; const [s] = await D.db.listar(); s.publico = 'antes do envio'; await D.db.salvar(s); });
  const envio = A.p.evaluate(() => window.__devarim.sync.sincronizar());
  await A.p.waitForTimeout(500);
  await A.p.evaluate(async () => { const D = window.__devarim; const [s] = await D.db.listar(); s.publico = 'durante o envio'; await D.db.salvar(s); });
  await envio; gh.atrasoPut = 0;
  ok(dadosRemotos().sermoes[0].publico === 'antes do envio' && await A.p.evaluate(() => window.__devarim.sync.estado().pendente), 'mudança durante o envio ficou pendente');
  await A.p.waitForTimeout(5500);
  ok(dadosRemotos().sermoes[0].publico === 'durante o envio', 'e foi no envio seguinte');
  // JSON inválido no GitHub: erro e nada sobrescrito
  const antesInv = await titulos(A.p);
  gh.file = { sha: 'sha-ruim', texto: '{"app":"outro"}' };
  await A.p.evaluate(() => window.__devarim.sync.sincronizar()); await A.p.waitForTimeout(800);
  ok(/inválido/.test(await status(A.p)) && JSON.stringify(await titulos(A.p)) === JSON.stringify(antesInv), 'JSON inválido: erro e nada alterado');
  gh.file = { sha: 'sha-bom', texto: JSON.stringify(r3) };

  // 4. limpar tudo e recuperar ao conectar de novo (aparelho vazio)
  await A.p.evaluate(() => window.__devarim.sync.sincronizar()); await A.p.waitForTimeout(800);
  const remotoAtual = JSON.stringify(dadosRemotos().sermoes.map(s => s.titulo));
  await A.ctx.close();
  let B = await aparelho();
  await conectar(B.p);
  ok(JSON.stringify(await titulos(B.p)) === remotoAtual && !(await B.p.isVisible('dialog')), 'aparelho vazio: recuperou tudo sem perguntar');
  await B.ctx.close();

  // arquivo acima de 1 MB: lido pelo formato cru
  gh.grande = true; B = await aparelho(); await conectar(B.p);
  ok(JSON.stringify(await titulos(B.p)) === remotoAtual, 'arquivo grande lido com Accept raw'); gh.grande = false; await B.ctx.close();

  // 5. os dois lados com dados diferentes: pergunta na página
  let C = await aparelho(); await criar(C.p, 'Salmos', 23, 1, 6, 'Sermão do aparelho C');
  await C.p.goto(URL0 + '#ajustes'); await C.p.waitForTimeout(300);
  await C.p.fill('#s-repo', 'o/r'); await C.p.fill('#s-branch', 'dados'); await C.p.fill('#s-token', TOKEN);
  await C.p.click('#sync-conectar'); await C.p.waitForSelector('dialog[open]');
  await C.p.screenshot({ path: 'sync-escolha.png' });
  await C.p.click('dialog button[value=github]'); await C.p.waitForTimeout(900);
  ok(JSON.stringify(await titulos(C.p)) === remotoAtual, 'escolha "Usar os do GitHub"');
  ok((await C.p.evaluate(async () => (await window.__devarim.db.listarCopias())[0]?.dados.sermoes[0].titulo)) === 'Sermão do aparelho C', 'os do aparelho ficaram numa cópia');
  await C.ctx.close();
  C = await aparelho(); await criar(C.p, 'Efésios', 2, 8, 10, 'Sermão do aparelho D');
  await C.p.goto(URL0 + '#ajustes'); await C.p.waitForTimeout(300);
  await C.p.fill('#s-repo', 'o/r'); await C.p.fill('#s-token', TOKEN); await C.p.click('#sync-conectar'); await C.p.waitForSelector('dialog[open]');
  await C.p.click('dialog button[value=aparelho]'); await C.p.waitForTimeout(900);
  ok(dadosRemotos().sermoes.length === 1 && dadosRemotos().sermoes[0].titulo === 'Sermão do aparelho D', 'escolha "Enviar os deste aparelho"');

  // 9. o token não aparece em nada salvo nem enviado
  const local = await C.p.evaluate(async () => {
    const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'devarim-sync-token') ls[k] = localStorage.getItem(k); }
    const D = window.__devarim; return JSON.stringify({ ls, s: await D.db.listar(), c: await D.db.listarCopias() });
  });
  ok(!local.includes(TOKEN), 'token fora do localStorage (exceto a chave própria), dos sermões e das cópias');
  ok(!gh.puts.some(x => x.includes(TOKEN) || ub64(JSON.parse(x).content).includes(TOKEN)), 'token fora de todos os envios ao GitHub');
  ok(!gh.file.texto.includes(TOKEN), 'token fora do dados.json');
  await C.p.goto(URL0 + '#ajustes'); await C.p.waitForTimeout(300);
  await C.p.click('#sync-sair'); await C.p.click('dialog button[value=sim]'); await C.p.waitForTimeout(300);
  ok(await C.p.evaluate(() => localStorage.getItem('devarim-sync-token')) === null, 'desconectar apaga o token');
  ok(!gh.log.some(l => /ref=main/.test(l) && l.startsWith('PUT')) && !gh.puts.some(x => JSON.parse(x).branch === 'main'), 'nunca gravou na branch main');
  console.log('erros de página:', [...A.p.erros, ...C.p.erros]);
  await b.close();
})();
