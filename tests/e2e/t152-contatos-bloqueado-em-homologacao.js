/**
 * t152 — A PLANILHA DE CONTATOS É A DE PRODUÇÃO; EM HOMOLOGAÇÃO FICA BLOQUEADA
 *
 * Não existe planilha de contatos de homologação (confirmado pelo usuário em
 * 02/12/2026: a do código, CONTATOS, é a de produção). `getPlanilhaContatosId_`
 * devolvia sempre esse ID, nos dois ambientes: em homologação, ler ou gravar
 * contatos mexia na planilha real. Agora, em homologação, FALHA ALTO.
 * Em produção nada muda. O que isto NÃO prova: o Apps Script de verdade.
 */
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;
const { g } = b.subir({});
const props = g.PropertiesService.getScriptProperties();
const SS = g.SpreadsheetApp;
const ID_CONTATOS = String(g.getPlanilhasConfig_().CONTATOS || "");

function emAmbiente(ambiente, fn) {
  const abertos = [], o1 = SS.openById, antes = props.getProperty("SISGEP_AMBIENTE");
  props.setProperty("SISGEP_AMBIENTE", ambiente);
  if (g.getAmbienteAtual) g.getAmbienteAtual._cache = undefined;
  SS.openById = function (id) { abertos.push(String(id)); return o1.call(SS, id); };
  let erro = null, valor;
  try { valor = fn(); } catch (e) { erro = String(e && e.message || e); }
  SS.openById = o1;
  if (antes === null || antes === undefined) props.deleteProperty("SISGEP_AMBIENTE"); else props.setProperty("SISGEP_AMBIENTE", antes);
  if (g.getAmbienteAtual) g.getAmbienteAtual._cache = undefined;
  return { abertos: abertos, erro: erro, valor: valor };
}

fluxo("CONTATOS · produção continua igual");
passo("1. o id existe e a produção abre essa planilha");
ok(ID_CONTATOS.length >= 20, "há um id de contatos na configuração");
{
  const r = emAmbiente("producao", () => g.abrirPlanilhaContatos_());
  igual(r.erro, null, "abrirPlanilhaContatos_ não falha em produção");
  ok(r.abertos.length === 1 && r.abertos[0] === ID_CONTATOS, "e abre exatamente a de contatos", r.abertos.join(","));
  igual(emAmbiente("producao", () => g.getPlanilhaContatosId_()).valor, ID_CONTATOS, "getPlanilhaContatosId_ devolve o id de sempre");
}

fluxo("CONTATOS · homologação BLOQUEIA");
passo("2. não abre a planilha de contatos de produção");
{
  const r = emAmbiente("homologacao", () => g.abrirPlanilhaContatos_());
  ok(r.abertos.indexOf(ID_CONTATOS) === -1, "NÃO abre a planilha de contatos em homologação", "abriu: " + r.abertos.join(","));
  ok(/bloqueado/i.test(r.erro || ""), "e falha dizendo que está bloqueado", r.erro || "NÃO falhou");
  const via = emAmbiente("homologacao", () => g.buscarContatos_());
  ok(via.abertos.indexOf(ID_CONTATOS) === -1, "buscarContatos_ também não toca a planilha em homologação", "abriu: " + via.abertos.join(","));
}
resumo();
