/**
 * t151 — O DIAGNÓSTICO NÃO ENTREGA TOKEN DE SESSÃO A QUEM NÃO É ADMINISTRADOR
 *
 * ACHADO — auditoria de padronização, 02/12/2026 (e confirmado por execução)
 *
 * `gerarDiagnosticoSISGEP` é uma função pública — alcançável por
 * `google.script.run` — e não pedia nada: nem sessão, nem identidade. O que ela
 * DEVOLVE é o retrato do sistema: o nome e os cabeçalhos de TODAS as abas
 * (incluindo "USUARIO,SENHA,NOME,EMAIL"), todos os gatilhos, e todas as
 * propriedades do script, mascarando só as de nome com KEY/TOKEN/SECRET.
 *
 * As sessões ficam em propriedades chamadas `SESSAO_SISGEP_<token>`: o token
 * está NO NOME da propriedade, e a máscara olhava o nome só para decidir se
 * escondia o VALOR. O nome aparecia inteiro. Medido: uma chamada sem token
 * nenhum devolveu o token da sessão de um usuário comum — e com o token de
 * alguém se age como essa pessoa.
 *
 * A exposição real depende de como o app está publicado; a função era chamável
 * e não recusava ninguém. A medição automática de exposição do projeto não a
 * listava (a função falha no emulador antes de devolver conteúdo, e cai como
 * "inconclusiva") — é o ponto cego de testar chamando sem argumento.
 *
 * ESTE TESTE, em duas frentes:
 *   1. QUEM PODE: só administrador com sessão, ou o dono do projeto no editor
 *      (conta Google do dono, sem token). Anônimo, conta Google de fora e
 *      usuário comum são recusados — e a recusa acontece ANTES de qualquer
 *      leitura de planilha.
 *   2. O QUE SAI, mesmo para quem pode: nenhum token de sessão, nenhuma
 *      propriedade com token no nome.
 *
 * As funções `listarColunasAssociados_TEMP` e `verFiliado_TEMP` (Teste.gs) são
 * do mesmo tipo — públicas, sem guarda, lendo a aba de associados — e recebem a
 * mesma exigência.
 *
 * O QUE ISTO NÃO PROVA (REGRA Nº -1): o Apps Script de verdade e a publicação
 * real do app. Prova a lógica de quem é aceito, com as identidades do Google
 * modeladas como o Apps Script as entrega (visitante anônimo: e-mail vazio).
 */
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;

const { g } = b.subir({});
b.seedUsuarios(g);

const TOKEN_ADMIN = b.logar(g, "wanderson");   /* ADMINISTRADOR */
const TOKEN_COMUM = b.logar(g, "rogerio");     /* USUARIO       */

const props = g.PropertiesService.getScriptProperties();
const UUID_FORNECEDOR = "3f2b8c1e-9a47-4d65-b0aa-5c1e7d9f2a10";
props.setProperty("FORNECEDOR_LINK_" + UUID_FORNECEDOR, JSON.stringify({ id: "D-1" }));
props.setProperty("SISGEP_AMBIENTE", "producao");

const DONO = g.__donoDoProjetoEmail;

/** Roda `fn` como a identidade Google dada ('' = visitante anônimo). */
function como(emailGoogle, fn) {
  const antes = g.__usuarioAtivoEmail;
  g.__usuarioAtivoEmail = emailGoogle;
  try { return { ok: true, valor: fn() }; }
  catch (e) { return { ok: false, erro: String(e && e.message || e) }; }
  finally { g.__usuarioAtivoEmail = antes; }
}

/** Conta quantas planilhas a função tentou abrir — recusa tem que vir ANTES. */
function contandoAberturas(fn) {
  const SS = g.SpreadsheetApp, o1 = SS.openById, o2 = SS.getActiveSpreadsheet;
  let n = 0;
  SS.openById = function (id) { n++; return o1.call(SS, id); };
  SS.getActiveSpreadsheet = function () { n++; return o2.call(SS); };
  try { return { r: fn(), n: () => n }; }
  finally { SS.openById = o1; SS.getActiveSpreadsheet = o2; }
}

const FUNCOES = [
  ["gerarDiagnosticoSISGEP", t => g.gerarDiagnosticoSISGEP(t)],
  ["listarColunasAssociados_TEMP", t => g.listarColunasAssociados_TEMP(t)],
  ["verFiliado_TEMP", t => g.verFiliado_TEMP(t)]
];

/* ───────────────────────────────────────────────────────────────────── */
fluxo("DIAGNÓSTICO · quem é recusado");

FUNCOES.forEach(par => {
  passo(par[0]);
  const anonimo = como("", () => par[1](undefined));
  ok(!anonimo.ok, par[0] + ": visitante ANÔNIMO é recusado",
    anonimo.ok ? "DEVOLVEU DADOS sem sessão nem identidade" : anonimo.erro);

  const fora = como("alguem@gmail.com", () => par[1](undefined));
  ok(!fora.ok, par[0] + ": conta Google de fora (nem dono, nem admin) é recusada",
    fora.ok ? "devolveu dados" : fora.erro);

  const comum = como("", () => par[1](TOKEN_COMUM));
  ok(!comum.ok, par[0] + ": usuário COMUM, mesmo com sessão válida, é recusado",
    comum.ok ? "devolveu dados" : comum.erro);

  const falso = como("", () => par[1]("token-que-nao-existe"));
  ok(!falso.ok, par[0] + ": token inventado é recusado");

  const c = contandoAberturas(() => como("", () => par[1](undefined)));
  igual(c.n(), 0, par[0] + ": a recusa vem ANTES de abrir qualquer planilha");
});

/* ───────────────────────────────────────────────────────────────────── */
fluxo("DIAGNÓSTICO · quem é aceito");

passo("administrador com sessão, e o dono no editor");
{
  const adm = como("", () => g.gerarDiagnosticoSISGEP(TOKEN_ADMIN));
  ok(adm.ok, "administrador com sessão obtém o diagnóstico", adm.ok ? "" : adm.erro);
  ok(adm.ok && adm.valor && adm.valor.planilha && adm.valor.planilha.id,
    "e ele traz o retrato do sistema (planilha, abas)");

  const dono = como(DONO, () => g.gerarDiagnosticoSISGEP(undefined));
  ok(dono.ok, "o DONO do projeto, no editor e sem token, continua podendo rodar",
    dono.ok ? "" : dono.erro);

  const t1 = como("", () => g.listarColunasAssociados_TEMP(TOKEN_ADMIN));
  ok(t1.ok || /Aba n[aã]o encontrada|undefined|null/.test(t1.erro || ""),
    "listarColunasAssociados_TEMP: o administrador passa pela porta",
    t1.ok ? "" : t1.erro);
}

/* ───────────────────────────────────────────────────────────────────── */
fluxo("DIAGNÓSTICO · o que sai, mesmo para quem pode");

passo("nenhum token de sessão, nenhuma propriedade com token no nome");
{
  const adm = como("", () => g.gerarDiagnosticoSISGEP(TOKEN_ADMIN));
  const texto = adm.ok ? JSON.stringify(adm.valor) : "";
  ok(adm.ok, "o diagnóstico foi gerado para o administrador");
  ok(texto.indexOf(TOKEN_COMUM) === -1,
    "o token da sessão do usuário comum NÃO aparece",
    "com ele, alguém agiria como essa pessoa");
  ok(texto.indexOf(TOKEN_ADMIN) === -1,
    "nem o token da sessão do próprio administrador");
  ok(texto.indexOf(UUID_FORNECEDOR) === -1,
    "nem o token de um link de fornecedor, que não é de sessão mas é segredo",
    "a regra é pelo formato do nome, não por uma lista de prefixos");

  const chaves = adm.ok ? Object.keys(adm.valor.propriedades || {}) : [];
  ok(!chaves.some(k => /^SESSAO_SISGEP_/.test(k)),
    "nenhuma chave SESSAO_SISGEP_* é listada");
  ok(adm.ok && typeof adm.valor.sessoesAtivas === "number" && adm.valor.sessoesAtivas >= 2,
    "mas o diagnóstico diz QUANTAS sessões existem — útil, e sem entregar nenhuma",
    adm.ok ? String(adm.valor.sessoesAtivas) : "");
  ok(chaves.indexOf("SISGEP_AMBIENTE") > -1,
    "e as propriedades de configuração comuns continuam aparecendo",
    "o diagnóstico não pode virar uma caixa vazia");
}

resumo();
