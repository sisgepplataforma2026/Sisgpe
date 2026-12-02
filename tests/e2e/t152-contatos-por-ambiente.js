/**
 * t152 — A PLANILHA DE CONTATOS TAMBÉM OBEDECE AO AMBIENTE
 *
 * ACHADO — auditoria de padronização, 02/12/2026
 *
 * Contatos.gs abre a planilha de contatos por `getPlanilhaContatosId_()`, que
 * devolvia `getPlanilhasConfig_().CONTATOS` — um ID só, o mesmo nos dois
 * ambientes. A planilha principal e as pastas do Drive já trocam por ambiente
 * (getPlanilhaId, AmbienteRecursos), e o AmbienteRecursos.gs tem a trava
 * central: se a homologação resolver para o ID de produção, FALHA ALTO e diz o
 * que configurar, em vez de gravar no acervo real em silêncio. A planilha de
 * Contatos ficou fora desse mecanismo.
 *
 * A DECISÃO DE DESENHO (e o que ela custa)
 *
 * Não existe planilha de contatos de homologação (confirmado pelo usuário em
 * 02/12/2026: a do código é a de produção). Então, em homologação, o acesso é
 * BLOQUEADO por desenho (o mesmo comportamento da trava de pastas). Se um dia
 * ela for criada, configura-se:
 *
 *   - PLANILHAS.CONTATOS_HOMOLOGACAO em SistemaConfig.gs, ou
 *   - a Script Property SISGEP_PLANILHA_CONTATOS (vence, e dispensa mexer em
 *     código — o mesmo papel que SISGEP_PASTA_* tem para as pastas).
 *
 * Em PRODUÇÃO nada muda: o ID é o mesmo de sempre.
 *
 * O QUE ESTE TESTE PROVA
 *   1. produção abre a planilha de produção (comportamento intacto);
 *   2. homologação sem configuração NÃO abre produção — bloqueia, com mensagem
 *      que diz o que configurar;
 *   3. homologação configurada (por propriedade ou por código) abre a planilha
 *      configurada, e nunca a de produção;
 *   4. configurar a homologação com o ID de produção é recusado — é o mesmo
 *      defeito com outro caminho.
 *
 * O QUE ISTO NÃO PROVA (REGRA Nº -1): o Apps Script de verdade, nem que o ID
 * configurado aponte para uma planilha que exista e tenha as abas certas.
 */
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;

const { g } = b.subir({});

const props = g.PropertiesService.getScriptProperties();
const SS = g.SpreadsheetApp;
const CFG = g.getPlanilhasConfig_();
const ID_CONTATOS_PROD = String(CFG.CONTATOS || "");
const ID_HML_FICTICIO = "1HOMOLOGACAOdeContatosFicticiaParaTesteXX";

fluxo("CONTATOS · a premissa");
passo("1. há um id de produção de contatos, e ele não é o da planilha principal");
ok(ID_CONTATOS_PROD.length >= 20, "o id de contatos de produção foi lido da configuração");
ok(ID_CONTATOS_PROD !== String(g.getPlanilhaId("producao")),
  "e é uma planilha própria, diferente da principal");

/** Roda `fn` no ambiente pedido e devolve o que ela abriu e o que lançou. */
function emAmbiente(ambiente, opcoes, fn) {
  opcoes = opcoes || {};
  const abertos = [];
  const o1 = SS.openById;
  const antesProp = props.getProperty("SISGEP_AMBIENTE");
  const antesCtt = props.getProperty("SISGEP_PLANILHA_CONTATOS");
  const antesCfg = CFG.CONTATOS_HOMOLOGACAO;
  const planilhasObj = g.PLANILHAS;
  const antesObj = planilhasObj ? planilhasObj.CONTATOS_HOMOLOGACAO : undefined;

  props.setProperty("SISGEP_AMBIENTE", ambiente);
  if (g.getAmbienteAtual) g.getAmbienteAtual._cache = undefined;
  if (opcoes.propriedade) props.setProperty("SISGEP_PLANILHA_CONTATOS", opcoes.propriedade);
  else props.deleteProperty("SISGEP_PLANILHA_CONTATOS");
  if (planilhasObj) planilhasObj.CONTATOS_HOMOLOGACAO = opcoes.noCodigo || "";

  SS.openById = function (id) { abertos.push(String(id)); return o1.call(SS, id); };
  let erro = null, valor;
  try { valor = fn(); } catch (e) { erro = String(e && e.message || e); }
  SS.openById = o1;

  if (antesProp === null || antesProp === undefined) props.deleteProperty("SISGEP_AMBIENTE");
  else props.setProperty("SISGEP_AMBIENTE", antesProp);
  if (antesCtt === null || antesCtt === undefined) props.deleteProperty("SISGEP_PLANILHA_CONTATOS");
  else props.setProperty("SISGEP_PLANILHA_CONTATOS", antesCtt);
  if (planilhasObj) planilhasObj.CONTATOS_HOMOLOGACAO = antesObj;
  if (g.getAmbienteAtual) g.getAmbienteAtual._cache = undefined;
  return { abertos: abertos, erro: erro, valor: valor };
}

/* ───────────────────────────────────────────────────────────────────── */
fluxo("CONTATOS · produção continua igual");
passo("2. em produção, abre a planilha de produção");
{
  const r = emAmbiente("producao", {}, () => g.abrirPlanilhaContatos_());
  igual(r.erro, null, "abrirPlanilhaContatos_ não falha em produção");
  ok(r.abertos.length === 1 && r.abertos[0] === ID_CONTATOS_PROD,
    "e abre exatamente a planilha de contatos de PRODUÇÃO", r.abertos.join(","));
  igual(emAmbiente("producao", {}, () => g.getPlanilhaContatosId_()).valor, ID_CONTATOS_PROD,
    "getPlanilhaContatosId_ devolve o id de sempre");
}

/* ───────────────────────────────────────────────────────────────────── */
fluxo("CONTATOS · homologação sem configuração: BLOQUEIA");
passo("3. não abre a planilha de produção e diz o que configurar");
{
  const r = emAmbiente("homologacao", {}, () => g.abrirPlanilhaContatos_());
  ok(r.abertos.indexOf(ID_CONTATOS_PROD) === -1,
    "NÃO abre a planilha de contatos de PRODUÇÃO em homologação",
    "abriu: " + r.abertos.join(","));
  ok(r.erro !== null, "e falha em vez de seguir em silêncio", r.erro || "NÃO falhou");
  ok(/BLOQUEAD/i.test(r.erro || ""), "com a palavra BLOQUEADO, como a trava de pastas");
  ok(/CONTATOS_HOMOLOGACAO/.test(r.erro || "") && /SISGEP_PLANILHA_CONTATOS/.test(r.erro || ""),
    "e a mensagem diz os DOIS jeitos de configurar", r.erro || "");

  /* A trava vale para quem usa Contatos pelas funções públicas, não só para o
     auxiliar: nenhuma delas pode chegar à planilha de produção. */
  const via = emAmbiente("homologacao", {}, () => g.buscarContatos());
  ok(via.abertos.indexOf(ID_CONTATOS_PROD) === -1,
    "buscarContatos() em homologação também não toca a de produção",
    "abriu: " + via.abertos.join(","));
}

/* ───────────────────────────────────────────────────────────────────── */
fluxo("CONTATOS · homologação configurada");
passo("4. pela Script Property, sem mexer em código");
{
  const r = emAmbiente("homologacao", { propriedade: ID_HML_FICTICIO }, () => g.getPlanilhaContatosId_());
  igual(r.erro, null, "com a propriedade, não bloqueia");
  igual(r.valor, ID_HML_FICTICIO, "e devolve a planilha configurada");
  const a = emAmbiente("homologacao", { propriedade: ID_HML_FICTICIO }, () => g.abrirPlanilhaContatos_());
  ok(a.abertos.length === 1 && a.abertos[0] === ID_HML_FICTICIO,
    "e abre SÓ a de homologação", a.abertos.join(","));
}

passo("5. pelo código (PLANILHAS.CONTATOS_HOMOLOGACAO)");
{
  const r = emAmbiente("homologacao", { noCodigo: ID_HML_FICTICIO }, () => g.getPlanilhaContatosId_());
  igual(r.valor, ID_HML_FICTICIO, "o id do código vale quando não há propriedade");
  const p = emAmbiente("homologacao", { noCodigo: "1OutroIdDoCodigoXXXXXXXXXXXXXXXXXXX", propriedade: ID_HML_FICTICIO },
    () => g.getPlanilhaContatosId_());
  igual(p.valor, ID_HML_FICTICIO, "e a propriedade vence o código — como SISGEP_PASTA_* vence a tabela");
}

passo("6. configurar a homologação com o id de PRODUÇÃO é recusado");
{
  const r = emAmbiente("homologacao", { propriedade: ID_CONTATOS_PROD }, () => g.abrirPlanilhaContatos_());
  ok(r.abertos.indexOf(ID_CONTATOS_PROD) === -1, "não abre produção nem por configuração errada",
    "abriu: " + r.abertos.join(","));
  ok(/BLOQUEAD/i.test(r.erro || ""), "e bloqueia", r.erro || "NÃO bloqueou");
  const c = emAmbiente("homologacao", { noCodigo: ID_CONTATOS_PROD }, () => g.getPlanilhaContatosId_());
  ok(/BLOQUEAD/i.test(c.erro || ""), "o mesmo vale se for o código que aponta para produção",
    c.erro || "NÃO bloqueou");
}

resumo();
