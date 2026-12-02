/**
 * t153 — O MÓDULO DE CONTATOS NÃO ABRE PARA QUEM NÃO É ADMINISTRADOR
 *
 * ACHADO — auditoria de padronização, 02/12/2026
 *
 * Contatos.gs tem 12 funções públicas — alcançáveis por google.script.run — e
 * nenhuma checava sessão: adicionar, atualizar, excluir (um e vários), buscar,
 * dashboard e as listas de transmissão do WhatsApp. A planilha guarda nome,
 * telefone, e-mail, escola e notas de contatos.
 *
 * O usuário confirmou em 02/12/2026 que o módulo NÃO está em uso. Por isso as
 * funções ficam no projeto — pela REGRA Nº 1, nada se apaga sem os cinco passos
 * — mas fechadas: só administrador com sessão, ou o dono do projeto no editor.
 * O mínimo privilégio é a escolha certa para um módulo que ninguém usa: quando
 * alguém voltar a usá-lo, abrir a porta é uma decisão, não um acidente.
 *
 * O QUE ESTE TESTE FAZ
 *   1. as 12 funções recusam visitante anônimo, conta Google de fora, usuário
 *      comum com sessão válida e token inventado — e recusam ANTES de abrir a
 *      planilha, então nenhuma gravação nem leitura acontece;
 *   2. o módulo CONTINUA FUNCIONANDO para quem pode: um fluxo completo, com o
 *      administrador, de adicionar a excluir. É a primeira vez que o módulo é
 *      exercitado por um teste — ninguém o tinha rodado;
 *   3. as três chamadas internas (filtrar, dashboard, buscar por id) seguem
 *      funcionando, porque usam o auxiliar interno e não a porta pública.
 *
 * O QUE ISTO NÃO PROVA (REGRA Nº -1): o Apps Script de verdade, o envio real
 * pelo WhatsApp, nem que a planilha de contatos real tenha as abas esperadas.
 */
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;

const { g } = b.subir({});
b.seedUsuarios(g);

const TOKEN_ADMIN = b.logar(g, "wanderson");   /* ADMINISTRADOR */
const TOKEN_COMUM = b.logar(g, "rogerio");     /* USUARIO       */
const DONO = g.__donoDoProjetoEmail;

function como(emailGoogle, fn) {
  const antes = g.__usuarioAtivoEmail;
  g.__usuarioAtivoEmail = emailGoogle;
  try { return { ok: true, valor: fn() }; }
  catch (e) { return { ok: false, erro: String(e && e.message || e) }; }
  finally { g.__usuarioAtivoEmail = antes; }
}

/** Quantas planilhas a função tentou abrir — a recusa tem que vir antes. */
function contandoAberturas(fn) {
  const SS = g.SpreadsheetApp, o1 = SS.openById, o2 = SS.getActiveSpreadsheet;
  let n = 0;
  SS.openById = function (id) { n++; return o1.call(SS, id); };
  SS.getActiveSpreadsheet = function () { n++; return o2.call(SS); };
  try { fn(); } finally { SS.openById = o1; SS.getActiveSpreadsheet = o2; }
  return n;
}

const NOVO = { nome: "Maria Teste Contato", telefone: "(27) 99999-1234",
               email: "maria.teste@exemplo.com", escola: "EMEF Teste" };

/* As 12 funções públicas, com argumentos plausíveis. O token é sempre o
   ÚLTIMO parâmetro — é a convenção do projeto. */
const FUNCOES = [
  ["adicionarContato",                  t => g.adicionarContato(NOVO, t)],
  ["excluirContato",                    t => g.excluirContato({ id: "x" }, t)],
  ["atualizarContato",                  t => g.atualizarContato({ id: "x", nome: "Y Teste", telefone: "(27) 99999-1234" }, t)],
  ["buscarContatos",                    t => g.buscarContatos(t)],
  ["buscarContatosFiltrados",           t => g.buscarContatosFiltrados({}, t)],
  ["obterDashboardContatos",            t => g.obterDashboardContatos(t)],
  ["obterContatoPorId",                 t => g.obterContatoPorId("x", t)],
  ["excluirContatos",                   t => g.excluirContatos(["x"], t)],
  ["listarListasTransmissao",           t => g.listarListasTransmissao(t)],
  ["listarListasTransmissaoDisponiveis", t => g.listarListasTransmissaoDisponiveis(t)],
  ["organizarListasWhatsApp",           t => g.organizarListasWhatsApp(t)],
  ["buscarListaWhatsApp",               t => g.buscarListaWhatsApp("Lista", t)]
];

fluxo("CONTATOS · a premissa");
passo("1. são 12 funções públicas, e todas existem");
igual(FUNCOES.length, 12, "doze funções públicas no módulo");
FUNCOES.forEach(par => ok(typeof g[par[0]] === "function", "existe: " + par[0]));

/* ───────────────────────────────────────────────────────────────────── */
fluxo("CONTATOS · quem é recusado");

FUNCOES.forEach(par => {
  passo(par[0]);
  const anonimo = como("", () => par[1](undefined));
  ok(!anonimo.ok, par[0] + ": visitante ANÔNIMO é recusado",
    anonimo.ok ? "DEVOLVEU: " + JSON.stringify(anonimo.valor).slice(0, 80) : anonimo.erro);

  const fora = como("alguem@gmail.com", () => par[1](undefined));
  ok(!fora.ok, par[0] + ": conta Google de fora é recusada",
    fora.ok ? "devolveu dados" : fora.erro);

  const comum = como("", () => par[1](TOKEN_COMUM));
  ok(!comum.ok, par[0] + ": usuário COMUM com sessão válida é recusado",
    comum.ok ? "devolveu dados" : comum.erro);

  const falso = como("", () => par[1]("token-que-nao-existe"));
  ok(!falso.ok, par[0] + ": token inventado é recusado");

  igual(contandoAberturas(() => como("", () => par[1](undefined))), 0,
    par[0] + ": a recusa vem ANTES de abrir qualquer planilha");
});

/* ───────────────────────────────────────────────────────────────────── */
fluxo("CONTATOS · o módulo continua funcionando para o administrador");

passo("2. fluxo completo: adicionar → buscar → atualizar → excluir");
{
  const add = como("", () => g.adicionarContato(NOVO, TOKEN_ADMIN));
  ok(add.ok && add.valor && add.valor.erro === false, "o administrador adiciona um contato",
    add.ok ? JSON.stringify(add.valor) : add.erro);

  const todos = como("", () => g.buscarContatos(TOKEN_ADMIN));
  ok(todos.ok && Array.isArray(todos.valor), "e busca os contatos", todos.ok ? "" : todos.erro);
  const meu = (todos.valor || []).filter(c => c.nome === NOVO.nome)[0];
  ok(!!meu, "o contato adicionado aparece na busca");
  const id = meu && meu.id;
  ok(!!id, "e tem um id gerado");

  const filt = como("", () => g.buscarContatosFiltrados({ termo: "maria" }, TOKEN_ADMIN));
  ok(filt.ok, "buscarContatosFiltrados funciona (usa o auxiliar interno)",
    filt.ok ? "" : filt.erro);
  ok(filt.ok && JSON.stringify(filt.valor).indexOf(NOVO.nome) > -1, "e acha o contato pelo termo");

  const dash = como("", () => g.obterDashboardContatos(TOKEN_ADMIN));
  ok(dash.ok && dash.valor && dash.valor.total >= 1, "obterDashboardContatos conta o contato",
    dash.ok ? "total " + (dash.valor && dash.valor.total) : dash.erro);

  const um = como("", () => g.obterContatoPorId(id, TOKEN_ADMIN));
  ok(um.ok && um.valor && um.valor.erro === false && um.valor.contato.nome === NOVO.nome,
    "obterContatoPorId devolve o contato", um.ok ? JSON.stringify(um.valor).slice(0, 80) : um.erro);

  const upd = como("", () => g.atualizarContato(
    { id: id, nome: "Maria Atualizada Contato", telefone: NOVO.telefone, email: NOVO.email }, TOKEN_ADMIN));
  ok(upd.ok && upd.valor && upd.valor.erro === false, "atualiza o contato",
    upd.ok ? JSON.stringify(upd.valor) : upd.erro);
  const depois = como("", () => g.obterContatoPorId(id, TOKEN_ADMIN));
  igual(depois.valor && depois.valor.contato && depois.valor.contato.nome, "Maria Atualizada Contato",
    "e a atualização foi gravada na planilha");

  const del = como("", () => g.excluirContato({ id: id }, TOKEN_ADMIN));
  ok(del.ok && del.valor && del.valor.erro === false, "exclui o contato",
    del.ok ? JSON.stringify(del.valor) : del.erro);
  const sumiu = como("", () => g.buscarContatos(TOKEN_ADMIN));
  ok(sumiu.ok && !(sumiu.valor || []).some(c => c.id === id), "e ele some da busca");
}

passo("3. o dono do projeto no editor, sem token, continua podendo");
{
  const r = como(DONO, () => g.buscarContatos(undefined));
  ok(r.ok && Array.isArray(r.valor), "o DONO consegue buscar contatos no editor",
    r.ok ? "" : r.erro);
}

passo("4. as listas de transmissão: o fluxo real, como administrador");
{
  /* A aba Listas_Transmissao só nasce quando as listas são organizadas. Antes
     da proteção ela existia nos testes só porque uma chamada ANÔNIMA a tinha
     criado — outra prova de que a porta estava aberta. */
  const add = como("", () => g.adicionarContato(
    { nome: "Joana Lista Teste", telefone: "(27) 98888-4321",
      email: "joana.lista@exemplo.com", escola: "EMEF Lista" }, TOKEN_ADMIN));
  ok(add.ok && add.valor && add.valor.erro === false, "o administrador cadastra um contato para a lista",
    add.ok ? JSON.stringify(add.valor) : add.erro);

  const org = como("", () => g.organizarListasWhatsApp(TOKEN_ADMIN));
  ok(org.ok && org.valor && org.valor.erro === false, "o administrador organiza as listas de WhatsApp",
    org.ok ? JSON.stringify(org.valor).slice(0, 100) : org.erro);

  const l1 = como("", () => g.listarListasTransmissao(TOKEN_ADMIN));
  ok(l1.ok && Array.isArray(l1.valor) && l1.valor.length >= 1,
    "listarListasTransmissao devolve a lista criada", l1.ok ? JSON.stringify(l1.valor).slice(0, 100) : l1.erro);
  const l2 = como("", () => g.listarListasTransmissaoDisponiveis(TOKEN_ADMIN));
  ok(l2.ok, "listarListasTransmissaoDisponiveis funciona", l2.ok ? "" : l2.erro);

  const nomeLista = l1.ok && l1.valor[0] && (l1.valor[0].nome || l1.valor[0].lista || l1.valor[0]);
  const lw = como("", () => g.buscarListaWhatsApp(String(nomeLista), TOKEN_ADMIN));
  ok(lw.ok, "buscarListaWhatsApp responde para o administrador", lw.ok ? "" : lw.erro);
}

resumo();
