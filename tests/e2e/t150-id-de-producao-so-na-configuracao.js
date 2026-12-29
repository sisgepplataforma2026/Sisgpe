/**
 * t150 — O ID DA PLANILHA DE PRODUÇÃO SÓ MORA EM UM LUGAR
 *
 * ACHADO — auditoria de padronização, 02/12/2026
 *
 * PlanilhaSisgep.gs já diz, no cabeçalho, a regra: "Nenhum arquivo abre
 * planilha por conta própria. Todos chamam planilhaSisgep_()". Ela existe
 * porque o projeto tinha 14 ocorrências do ID de produção escritas direto, em
 * 9 arquivos, e a chave de ambiente (producao/homologacao) era ignorada por
 * elas: parte do sistema escrevia na planilha de teste e parte continuava
 * lendo a de produção.
 *
 * A regra foi escrita, o acessor foi criado — e quatro arquivos voltaram a ter
 * o ID de produção no código (CentralEmailIA, DiagnosticoSISGEP, Teste,
 * Reservaparquechina). Nenhum teste olhava o repositório inteiro atrás disso:
 * os testes do projeto cobrem função por função e fluxo por fluxo, e este
 * defeito mora no cruzamento de arquivos. Foi achado por varredura transversal.
 *
 * O QUE ESTE TESTE FAZ, EM DUAS CAMADAS
 *
 * 1. ESTÁTICA — o ID de produção, como texto entre aspas, só pode aparecer em
 *    SistemaConfig.gs, que é onde a configuração de ambiente o guarda. É a
 *    trava que pega o quinto arquivo no dia em que ele aparecer. Ela é um
 *    texto procurando texto (REGRA Nº -1): barata, e por isso insuficiente
 *    sozinha.
 *
 * 2. COMPORTAMENTAL — o que de fato importa. Em homologação, as funções que
 *    tinham o ID escrito NÃO podem abrir a planilha de produção; em produção,
 *    continuam abrindo a de produção (nada muda para quem usa o sistema hoje).
 *    Cada `openById` é interceptado e o id pedido é conferido.
 *
 * O web app é simulado como avulso — `getActiveSpreadsheet()` devolve null —
 * porque é nesse caminho que o ID escrito no código entrava em ação, e é o
 * caminho que o emulador (que sempre devolve uma planilha ativa) escondia.
 *
 * O QUE ISTO NÃO PROVA (REGRA Nº -1): o Apps Script de verdade, nem a
 * configuração real do projeto no ar (se é vinculado a uma planilha ou não).
 */
const fs = require("fs");
const path = require("path");
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;

const { g } = b.subir({});
const RAIZ = path.resolve(__dirname, "..", "..");

/* O ID vem do código carregado, não de uma cópia aqui: se o ID mudar um dia,
   o teste acompanha em vez de passar a vigiar um ID que não existe mais. */
const ID_PROD = String(g.getPlanilhaId("producao") || "");
const ID_HML = String(g.getPlanilhaId("homologacao") || "");

fluxo("ID DE PRODUÇÃO · a premissa do teste");
passo("1. os dois ids existem e são diferentes");
ok(ID_PROD.length >= 20, "o id de produção foi lido da configuração", ID_PROD.slice(0, 8) + "…");
ok(ID_HML.length >= 20, "o id de homologação foi lido da configuração", ID_HML.slice(0, 8) + "…");
ok(ID_PROD !== ID_HML, "e são planilhas diferentes",
  "se fossem iguais, o teste abaixo não distinguiria nada");

/* ───────────────────────────────────────────────────────────────────── */
fluxo("ID DE PRODUÇÃO · camada estática: só a configuração o guarda");
passo("2. nenhum outro .gs escreve o id entre aspas");

const PERMITIDOS = ["SistemaConfig.gs"];
const aspas = new RegExp("[\"'`]" + ID_PROD.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\"'`]");
const achados = [];
fs.readdirSync(RAIZ).filter(f => f.endsWith(".gs")).forEach(arq => {
  if (PERMITIDOS.indexOf(arq) > -1) return;
  fs.readFileSync(path.join(RAIZ, arq), "utf8").split("\n").forEach((linha, i) => {
    const t = linha.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;  /* comentário */
    if (aspas.test(linha)) achados.push(arq + ":" + (i + 1));
  });
});
igual(achados.length, 0,
  "o id de produção não aparece fora de SistemaConfig.gs",
  achados.join(", ") || "limpo");
ok(achados.length === 0,
  "e a mensagem de falha aponta o arquivo e a linha",
  "use planilhaSisgep_() (PlanilhaSisgep.gs) em vez de escrever o id");

/* ───────────────────────────────────────────────────────────────────── */
fluxo("ID DE PRODUÇÃO · camada comportamental: o que cada função abre");

const props = g.PropertiesService.getScriptProperties();
const SS = g.SpreadsheetApp;

/** Roda `fn` no ambiente pedido e devolve os ids que ela tentou abrir. */
function abertos(ambiente, fn) {
  const pedidos = [];
  const origOpen = SS.openById, origAtiva = SS.getActiveSpreadsheet, origAtiva2 = SS.getActive;
  const propAntes = props.getProperty("SISGEP_AMBIENTE");
  const idAntes = g.PLANILHA_ID;

  /* Quem roda é o DONO do projeto no editor — o uso legítimo das funções de
     diagnóstico, que passaram a exigir identidade (t151). O que este teste mede
     é QUAL planilha elas abrem, não quem pode chamá-las. */
  const ativoAntes = g.__usuarioAtivoEmail;
  g.__usuarioAtivoEmail = g.__donoDoProjetoEmail;

  props.setProperty("SISGEP_AMBIENTE", ambiente);
  if (g.getAmbienteAtual) g.getAmbienteAtual._cache = undefined;
  /* Uma execução nova do Apps Script reavalia o `var PLANILHA_ID` global
     lendo o ambiente de novo. O emulador carrega uma vez só — refazemos aqui. */
  g.PLANILHA_ID = g.getPlanilhaId();

  SS.openById = function (id) { pedidos.push(String(id)); return origOpen.call(SS, id); };
  SS.getActiveSpreadsheet = function () { return null; };   /* web app avulso */
  SS.getActive = function () { return null; };

  let erro = null;
  try { fn(); } catch (e) { erro = String(e && e.message || e); }

  SS.openById = origOpen;
  SS.getActiveSpreadsheet = origAtiva;
  SS.getActive = origAtiva2;
  g.__usuarioAtivoEmail = ativoAntes;
  if (propAntes === null || propAntes === undefined) props.deleteProperty("SISGEP_AMBIENTE");
  else props.setProperty("SISGEP_AMBIENTE", propAntes);
  if (g.getAmbienteAtual) g.getAmbienteAtual._cache = undefined;
  g.PLANILHA_ID = idAntes;
  return { pedidos: pedidos, erro: erro };
}

/* As cinco funções que tinham o id escrito no código. */
const FUNCOES = [
  ["obterPlanilhaSISGEP_ (Central de E-mails)", () => g.obterPlanilhaSISGEP_()],
  ["pcAbrirPlanilha_ (Parque do China)", () => g.pcAbrirPlanilha_()],
  ["gerarDiagnosticoSISGEP", () => g.gerarDiagnosticoSISGEP()],
  ["listarColunasAssociados_TEMP", () => g.listarColunasAssociados_TEMP()],
  ["verFiliado_TEMP", () => g.verFiliado_TEMP()]
];

passo("3. EM HOMOLOGAÇÃO nenhuma abre a planilha de produção");
FUNCOES.forEach(par => {
  const r = abertos("homologacao", par[1]);
  ok(r.pedidos.length > 0, par[0] + " abre alguma planilha",
    r.pedidos.length ? "" : "não abriu nada" + (r.erro ? " — erro: " + r.erro : ""));
  ok(r.pedidos.indexOf(ID_PROD) === -1, par[0] + " NÃO abre a de PRODUÇÃO em homologação",
    "abriu: " + r.pedidos.map(x => x.slice(0, 8) + "…").join(", "));
  ok(r.pedidos.length > 0 && r.pedidos.every(x => x === ID_HML),
    par[0] + " abre a de HOMOLOGAÇÃO",
    "abriu: " + r.pedidos.map(x => x.slice(0, 8) + "…").join(", "));
});

passo("4. EM PRODUÇÃO continuam abrindo a de produção (nada muda hoje)");
FUNCOES.forEach(par => {
  const r = abertos("producao", par[1]);
  ok(r.pedidos.length > 0 && r.pedidos.every(x => x === ID_PROD),
    par[0] + " abre a de PRODUÇÃO",
    "abriu: " + r.pedidos.map(x => x.slice(0, 8) + "…").join(", "));
});

passo("5. e quando o ambiente não é dito, vale produção (o padrão do sistema)");
{
  const pedidos = [];
  const origOpen = SS.openById, origAtiva = SS.getActiveSpreadsheet;
  props.deleteProperty("SISGEP_AMBIENTE");
  if (g.getAmbienteAtual) g.getAmbienteAtual._cache = undefined;
  const idAntes = g.PLANILHA_ID;
  g.PLANILHA_ID = g.getPlanilhaId();
  SS.openById = function (id) { pedidos.push(String(id)); return origOpen.call(SS, id); };
  SS.getActiveSpreadsheet = function () { return null; };
  try { g.obterPlanilhaSISGEP_(); } catch (e) { /* o que importa é o id pedido */ }
  SS.openById = origOpen;
  SS.getActiveSpreadsheet = origAtiva;
  g.PLANILHA_ID = idAntes;
  ok(pedidos.length === 1 && pedidos[0] === ID_PROD,
    "sem a propriedade SISGEP_AMBIENTE, a Central de E-mails abre produção",
    pedidos.join(","));
}

resumo();
