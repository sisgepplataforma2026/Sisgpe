// ============================================================================
// ARQUIVO: NegociacaoPisos.gs
// MÓDULO: Negociação Coletiva — Simulador de Novos Pisos Salariais (27–30/11/2026)
//
// PARA QUÊ: a diretoria prepara e apresenta propostas de novos pisos na assembleia da próxima
// negociação coletiva. É SIMULAÇÃO — não altera nenhum valor da CCT, não mexe em salário de
// ninguém. O valor vigente da CCT é a base de comparação, sempre à vista.
//
// BASE: CCT 2026/2027, SindEducação-ES x Sinepe-ES, registro MTE ES000256/2026 (registrada em
// 16/06/2026, solicitação MR030902/2026), cláusula TERCEIRA (numeração do MTE; no texto negociado
// que o CCTCore.gs resume é a "04"). Pisos válidos a partir de 01/05/2026.
//
// OS 35 ENQUADRAMENTOS saíram do PDF do instrumento registrado (cópia do Drive do Financeiro e
// cópia enviada pelo usuário — a cláusula é idêntica, palavra por palavra), inciso por inciso. O
// resumo de CCTCore.gs tem 31 linhas e NÃO é a fonte desta tabela: ele omite A.II (cursos
// técnicos, fundido em A.I), E.II, F.II e I.II (R$ 1.849,33). NegociacaoColetiva.gs (a conferência
// de piso em uso) não foi tocada — REGRA Nº -3. O teste t313 confere cada valor contra o trecho
// guardado em tests/fixtures/cct-2026-2027-clausula-terceira.txt.
//
// REGRAS DO CÁLCULO (negpiso_calcular_):
//   • Reajuste geral acumulado = (1 + INPC) × (1 + ganho real) − 1.
//   • Prioridade: ajuste da LINHA (R$ vale mais que %) → ajuste do GRUPO (alínea) → geral.
//   • Piso mínimo reivindicado: só COMPLETA as linhas calculadas por grupo/geral que ficaram
//     abaixo dele. Valor digitado à mão numa linha prevalece e ganha aviso se ficar abaixo.
//   • O piso proposto é arredondado para centavos ANTES da diferença em reais.
//   • Abaixo do piso vigente = "redução", destacada.
//   • Proporcionalidade de jornada reduzida NÃO é automática: o parágrafo único diz "ocupações
//     abaixo" sem dizer quais. Cada linha mostra a jornada de referência; G.I e I.I levam o
//     aviso "conferir".
//   • Coordenador Chefe de Turno (D2): gratificação mínima de 15% sobre os pisos D, à parte.
//
// ACESSO: módulo "negociacao" (mesmo da conferência de piso). Uma ÚNICA função pública
// (negpisoApi) — as ações são despachadas por nome; todas exigem sessão e módulo.
// CENÁRIOS ficam na aba Negociacao_Cenarios; "excluir" só marca (nada é apagado).
// ============================================================================

var NEGPISO_CCT = {
  versao: "CCT 2026/2027 — SindEducação-ES x Sinepe-ES",
  registro: "ES000256/2026",
  registradaEm: "16/06/2026",
  solicitacao: "MR030902/2026",
  clausula: "Cláusula TERCEIRA (numeração do MTE)",
  pisosValemDe: "01/05/2026"
};

var NEGPISO_ABA = "Negociacao_Cenarios";
var NEGPISO_CABECALHO = ["ID", "NOME", "CCT_REGISTRO", "CCT_VERSAO", "INPC", "GANHO_REAL", "PISO_MINIMO",
  "AJUSTES_GRUPOS", "AJUSTES_LINHAS", "CRIADO_POR", "CRIADO_EM", "ATUALIZADO_POR", "ATUALIZADO_EM", "EXCLUIDO_EM"];

/** Gratificação mínima do Coordenador Chefe de Turno (alínea D2), à parte do piso. */
var NEGPISO_GRAT_D2 = { percentual: 15, grupo: "D" };

var NEGPISO_GRUPOS = [
  { id: "A", rotulo: "Especialista em Educação Escolar" },
  { id: "B", rotulo: "Coordenador de Ensino Superior" },
  { id: "C", rotulo: "Bibliotecário com curso superior" },
  { id: "D", rotulo: "Coordenador de Turno" },
  { id: "E", rotulo: "Secretário Escolar" },
  { id: "F", rotulo: "Secretaria, Recepção, Disciplina, Tesouraria, RH, Biblioteca e demais atividades técnicas/administrativas" },
  { id: "G", rotulo: "Telefonista" },
  { id: "H", rotulo: "Técnico em Laboratório" },
  { id: "I", rotulo: "Pessoal de Informática" },
  { id: "J", rotulo: "Pessoal de sala para pessoas com deficiência (PcD)" },
  { id: "K", rotulo: "Pessoal de Apoio" },
  { id: "L", rotulo: "Pessoal de Manutenção" },
  { id: "M", rotulo: "Cozinheira" },
  { id: "N", rotulo: "Motorista" },
  { id: "O", rotulo: "Porteiros e Vigias" },
  { id: "P", rotulo: "Serviços Gerais (Limpeza)" },
  { id: "Q", rotulo: "Estabelecimento só de educação infantil" }
];

/**
 * Os 35 enquadramentos, na ordem do instrumento. "ancora" = o valor como está escrito na CCT
 * (o teste confere que ele aparece no trecho guardado). Linhas com valor igual NÃO são fundidas.
 */
var NEGPISO_BASE = [
  { id: "A.I",   grupo: "A", inciso: "I",   funcao: "Especialista em Educação Escolar", segmento: "Educação infantil, fundamental e médio", jornada: "40 h/sem", valor: 4796.42, ancora: "4.796,42" },
  { id: "A.II",  grupo: "A", inciso: "II",  funcao: "Especialista em Educação Escolar", segmento: "Cursos técnicos", jornada: "40 h/sem", valor: 4796.42, ancora: "4.796,42" },
  { id: "A.III", grupo: "A", inciso: "III", funcao: "Especialista em Educação Escolar", segmento: "Demais cursos", jornada: "40 h/sem", valor: 4203.88, ancora: "4.203,88" },
  { id: "A.IV",  grupo: "A", inciso: "IV",  funcao: "Especialista em Educação Escolar", segmento: "Ensino superior", jornada: "40 h/sem", valor: 7291.28, ancora: "7.291,28" },
  { id: "B",     grupo: "B", inciso: "",    funcao: "Coordenador de ensino superior", segmento: "Ensino superior", jornada: "40 h/sem", valor: 7228.03, ancora: "7.228,03" },
  { id: "C.I",   grupo: "C", inciso: "I",   funcao: "Bibliotecário com curso superior — Nível 1", segmento: "Todos os níveis", jornada: "40 h/sem", valor: 4534.26, ancora: "4.534,26", obs: "Educação básica: o bibliotecário responsável pela biblioteca é enquadrado no Nível 1 (C.2)." },
  { id: "C.II",  grupo: "C", inciso: "II",  funcao: "Bibliotecário com curso superior — Nível 2", segmento: "Ensino superior", jornada: "40 h/sem", valor: 5659.38, ancora: "5.659,38", obs: "Níveis definidos para o ensino superior (C.1)." },
  { id: "C.III", grupo: "C", inciso: "III", funcao: "Bibliotecário com curso superior — Nível 3", segmento: "Ensino superior", jornada: "40 h/sem", valor: 6786.68, ancora: "6.786,68", obs: "Níveis definidos para o ensino superior (C.1)." },
  { id: "D.I",   grupo: "D", inciso: "I",   funcao: "Coordenador de Turno", segmento: "Educação infantil e 1ª a 5ª série do fundamental", jornada: "40 h/sem", valor: 2464.42, ancora: "2.464,42" },
  { id: "D.II",  grupo: "D", inciso: "II",  funcao: "Coordenador de Turno", segmento: "6ª a 9ª série do fundamental", jornada: "40 h/sem", valor: 3535.34, ancora: "3.535,34" },
  { id: "D.III", grupo: "D", inciso: "III", funcao: "Coordenador de Turno", segmento: "Ensino médio e técnico", jornada: "40 h/sem", valor: 4708.30, ancora: "4.708,30" },
  { id: "D.IV",  grupo: "D", inciso: "IV",  funcao: "Coordenador de Turno", segmento: "Ensino superior", jornada: "40 h/sem", valor: 4597.64, ancora: "4.597,64" },
  { id: "E.I",   grupo: "E", inciso: "I",   funcao: "Secretário Escolar", segmento: "Infantil, fundamental, médio, técnicos e superior", jornada: "44 h/sem", valor: 3721.87, ancora: "3.721,87" },
  { id: "E.II",  grupo: "E", inciso: "II",  funcao: "Secretário Escolar", segmento: "Demais cursos", jornada: "44 h/sem", valor: 3721.87, ancora: "3.721,87" },
  { id: "F.I",   grupo: "F", inciso: "I",   funcao: "Pessoal de Secretaria, Recepção, Disciplina, Tesouraria, RH, Biblioteca e demais atividades técnicas/administrativas", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 2175.89, ancora: "2.175,89" },
  { id: "F.II",  grupo: "F", inciso: "II",  funcao: "Pessoal de Secretaria, Recepção, Disciplina, Tesouraria, RH, Biblioteca e demais atividades técnicas/administrativas", segmento: "Demais cursos", jornada: "44 h/sem", valor: 2175.89, ancora: "2.175,89" },
  { id: "G.I",   grupo: "G", inciso: "I",   funcao: "Telefonista (só recebe e gera ligações)", segmento: "Todos os níveis", jornada: "6 h/dia", valor: 1824.73, ancora: "1.824,73", conferir: "Jornada em horas diárias (6 h/dia); sem proporcionalidade automática." },
  { id: "H.I",   grupo: "H", inciso: "I",   funcao: "Técnico em Laboratório (com curso técnico)", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 2683.87, ancora: "2.683,87" },
  { id: "I.I",   grupo: "I", inciso: "I",   funcao: "Digitadores", segmento: "Informática", jornada: "6 h/dia", valor: 1828.21, ancora: "1.828,21", conferir: "O grupo é de 40 h semanais, mas o inciso diz 06 horas diárias." },
  { id: "I.II",  grupo: "I", inciso: "II",  funcao: "Demais atividades afins (informática)", segmento: "Informática", jornada: "40 h/sem", valor: 1849.33, ancora: "1.849,33" },
  { id: "I.III", grupo: "I", inciso: "III", funcao: "Técnicos de informática (com curso técnico)", segmento: "Informática", jornada: "40 h/sem", valor: 2643.91, ancora: "2.643,91", obs: "O instrumento numera este inciso como \"II\" pela segunda vez; aqui é I.III." },
  { id: "I.IV",  grupo: "I", inciso: "IV",  funcao: "Analista e programador (com curso superior)", segmento: "Informática", jornada: "40 h/sem", valor: 4753.29, ancora: "4.753,29" },
  { id: "J",     grupo: "J", inciso: "",    funcao: "Pessoal de sala para pessoas com deficiência (exceto Tradutor e Intérprete de Libras)", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 1775.24, ancora: "1.775,24" },
  { id: "K.I",   grupo: "K", inciso: "I",   funcao: "Pessoal de Apoio (office boy, moto boy, serviços gerais exceto limpeza, reprografia)", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 1680.31, ancora: "1.680,31" },
  { id: "L.I",   grupo: "L", inciso: "I",   funcao: "Pessoal de Manutenção (bombeiro, pedreiro, marceneiro, eletricista)", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 1765.40, ancora: "1.765,40" },
  { id: "M.I",   grupo: "M", inciso: "I",   funcao: "Cozinheira", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 1762.83, ancora: "1.762,83" },
  { id: "N.I",   grupo: "N", inciso: "I",   funcao: "Motorista", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 1796.16, ancora: "1.796,16" },
  { id: "O.I",   grupo: "O", inciso: "I",   funcao: "Porteiros e Vigias", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 1768.13, ancora: "1.768,13" },
  { id: "P.I",   grupo: "P", inciso: "I",   funcao: "Pessoal de Serviços Gerais (limpeza)", segmento: "Todos os níveis", jornada: "44 h/sem", valor: 1760.50, ancora: "1.760,50" },
  { id: "Q.I",   grupo: "Q", inciso: "I",   funcao: "Especialista em educação escolar (supervisor, orientador, administrador escolar)", segmento: "Só educação infantil", jornada: "44 h/sem", valor: 3236.46, ancora: "3.236,46" },
  { id: "Q.II",  grupo: "Q", inciso: "II",  funcao: "Coordenador de ensino infantil", segmento: "Só educação infantil", jornada: "44 h/sem", valor: 2518.91, ancora: "2.518,91" },
  { id: "Q.III", grupo: "Q", inciso: "III", funcao: "Secretário escolar", segmento: "Só educação infantil", jornada: "44 h/sem", valor: 2733.51, ancora: "2.733,51" },
  { id: "Q.IV",  grupo: "Q", inciso: "IV",  funcao: "Tesoureiro", segmento: "Só educação infantil", jornada: "44 h/sem", valor: 2473.49, ancora: "2.473,49" },
  { id: "Q.V",   grupo: "Q", inciso: "V",   funcao: "Educador técnico-administrativo de tesouraria, pessoal de secretaria, recepcionista e demais atividades técnicas/administrativas", segmento: "Só educação infantil", jornada: "44 h/sem", valor: 2035.48, ancora: "2.035,48" },
  { id: "Q.VI",  grupo: "Q", inciso: "VI",  funcao: "Berçarista / Educador técnico-administrativo de Creche", segmento: "Só educação infantil", jornada: "44 h/sem", valor: 1841.13, ancora: "1.841,13" }
];

/* ==========================================================================
 * CÁLCULO — função pura (a tela tem uma cópia idêntica, provada igual pelo t313)
 * ========================================================================== */

function negpiso_centavos_(v) { return Math.round((Number(v) + 1e-9) * 100); }
function negpiso_reais_(c) { return Math.round(c) / 100; }

/** Aceita número ou texto pt-BR ("1.234,56", "R$ 2.000", "4,4"). Vazio/ inválido = null. */
function negpiso_num_(v) {
  if (typeof v === "number") return isFinite(v) ? v : null;
  var s = String(v == null ? "" : v).replace(/[R$\s%]/g, "");
  if (!s) return null;
  if (s.indexOf(",") > -1) s = s.replace(/\./g, "").replace(",", ".");
  var n = parseFloat(s);
  return isFinite(n) ? n : null;
}

/**
 * params: { inpc, ganhoReal, pisoMinimo, grupos: {A: pct}, linhas: {"A.II": {pct} | {valor}} }
 * Devolve { geralPct, linhas: [...], gratificacaoD2: [...] }.
 */
function negpiso_calcular_(params) {
  params = params || {};
  var inpc = negpiso_num_(params.inpc) || 0, ganho = negpiso_num_(params.ganhoReal) || 0;
  var pisoMin = negpiso_num_(params.pisoMinimo) || 0;
  var geral = ((1 + inpc / 100) * (1 + ganho / 100) - 1) * 100;
  var grupos = params.grupos || {}, ajustes = params.linhas || {};
  var pisoMinC = pisoMin > 0 ? negpiso_centavos_(pisoMin) : 0;

  var linhas = NEGPISO_BASE.map(function (b) {
    var vigC = negpiso_centavos_(b.valor), propC, origem, aj = ajustes[b.id] || {};
    var valorLinha = negpiso_num_(aj.valor), pctLinha = negpiso_num_(aj.pct);
    var pctGrupo = negpiso_num_(grupos[b.grupo]);
    if (valorLinha !== null) { propC = negpiso_centavos_(valorLinha); origem = "linha-valor"; }
    else if (pctLinha !== null) { propC = negpiso_centavos_(b.valor * (1 + pctLinha / 100)); origem = "linha-pct"; }
    else if (pctGrupo !== null) { propC = negpiso_centavos_(b.valor * (1 + pctGrupo / 100)); origem = "grupo"; }
    else { propC = negpiso_centavos_(b.valor * (1 + geral / 100)); origem = "geral"; }
    var subiuAoMinimo = false, abaixoDoMinimo = false;
    if (pisoMinC > 0 && propC < pisoMinC) {
      if (origem === "grupo" || origem === "geral") { propC = pisoMinC; subiuAoMinimo = true; }
      else abaixoDoMinimo = true;   // valor/percentual digitado na linha prevalece — só avisa
    }
    var difC = propC - vigC;
    return {
      id: b.id, grupo: b.grupo, vigente: negpiso_reais_(vigC), proposto: negpiso_reais_(propC),
      aumentoReais: negpiso_reais_(difC), aumentoPct: Math.round((propC / vigC - 1) * 10000) / 100,
      origem: origem, subiuAoMinimo: subiuAoMinimo, abaixoDoMinimo: abaixoDoMinimo, reducao: propC < vigC
    };
  });

  var gratificacao = [];
  linhas.forEach(function (l) {
    if (l.grupo !== NEGPISO_GRAT_D2.grupo) return;
    var gv = negpiso_centavos_(l.vigente * NEGPISO_GRAT_D2.percentual / 100), gp = negpiso_centavos_(l.proposto * NEGPISO_GRAT_D2.percentual / 100);
    gratificacao.push({ id: l.id, percentual: NEGPISO_GRAT_D2.percentual, vigente: negpiso_reais_(gv), proposta: negpiso_reais_(gp),
      totalVigente: negpiso_reais_(negpiso_centavos_(l.vigente) + gv), totalProposto: negpiso_reais_(negpiso_centavos_(l.proposto) + gp) });
  });
  return { geralPct: Math.round(geral * 100) / 100, linhas: linhas, gratificacaoD2: gratificacao };
}

/* ==========================================================================
 * CENÁRIOS (aba Negociacao_Cenarios)
 * ========================================================================== */

function negpiso_aba_() {
  var ss = SpreadsheetApp.openById(PLANILHA_ID);
  var sh = ss.getSheetByName(NEGPISO_ABA);
  if (!sh) {
    sh = ss.insertSheet(NEGPISO_ABA);
    sh.getRange(1, 1, 1, NEGPISO_CABECALHO.length).setValues([NEGPISO_CABECALHO]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function negpiso_linhaParaCenario_(l) {
  function j(t) { try { return JSON.parse(String(t || "{}")) || {}; } catch (e) { return {}; } }
  return {
    id: String(l[0]), nome: String(l[1]), cctRegistro: String(l[2]), cctVersao: String(l[3]),
    inpc: l[4] === "" ? "" : Number(l[4]), ganhoReal: l[5] === "" ? "" : Number(l[5]), pisoMinimo: l[6] === "" ? "" : Number(l[6]),
    grupos: j(l[7]), linhas: j(l[8]), criadoPor: String(l[9] || ""), criadoEm: String(l[10] || ""),
    atualizadoPor: String(l[11] || ""), atualizadoEm: String(l[12] || "")
  };
}

function negpiso_listar_() {
  var sh = negpiso_aba_(), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, NEGPISO_CABECALHO.length).getValues()
    .filter(function (l) { return String(l[0]) && !String(l[13] || ""); })
    .map(negpiso_linhaParaCenario_);
}

function negpiso_limpaPct_(obj, ids) {
  var out = {};
  Object.keys(obj || {}).forEach(function (k) {
    if (ids.indexOf(k) < 0) return;
    var v = obj[k];
    if (v && typeof v === "object") {
      var o = {}, pct = negpiso_num_(v.pct), val = negpiso_num_(v.valor);
      if (val !== null && val >= 0) o.valor = val;
      else if (pct !== null && pct > -100 && pct < 1000) o.pct = pct;
      if (Object.keys(o).length) out[k] = o;
    } else {
      var p = negpiso_num_(v);
      if (p !== null && p > -100 && p < 1000) out[k] = p;
    }
  });
  return out;
}

function negpiso_salvar_(dados, sessao) {
  dados = dados || {};
  var nome = String(dados.nome || "").replace(/\s+/g, " ").trim();
  if (!nome) throw new Error("Dê um nome ao cenário (por exemplo, \"Proposta inicial\").");
  if (nome.length > 80) throw new Error("O nome do cenário pode ter até 80 caracteres.");
  var inpc = negpiso_num_(dados.inpc), ganho = negpiso_num_(dados.ganhoReal), pisoMin = negpiso_num_(dados.pisoMinimo);
  if ((inpc !== null && (inpc < -50 || inpc > 100)) || (ganho !== null && (ganho < -50 || ganho > 100))) throw new Error("INPC e ganho real precisam estar entre -50% e 100%.");
  if (pisoMin !== null && (pisoMin < 0 || pisoMin > 1000000)) throw new Error("Piso mínimo fora do intervalo.");
  var gruposIds = NEGPISO_GRUPOS.map(function (g) { return g.id; });
  var linhasIds = NEGPISO_BASE.map(function (b) { return b.id; });
  var grupos = negpiso_limpaPct_(dados.grupos, gruposIds), linhas = negpiso_limpaPct_(dados.linhas, linhasIds);
  var quem = String((sessao && (sessao.email || sessao.usuario || sessao.login)) || "");
  var agora = Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy HH:mm");
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = negpiso_aba_(), n = sh.getLastRow(), achou = 0;
    if (n >= 2) {
      var vals = sh.getRange(2, 1, n - 1, NEGPISO_CABECALHO.length).getValues();
      for (var i = 0; i < vals.length; i++) {
        if (!String(vals[i][13] || "") && String(vals[i][1]).toLowerCase() === nome.toLowerCase()) { achou = i + 2; break; }
      }
    }
    var corpo = [nome, NEGPISO_CCT.registro, NEGPISO_CCT.versao, inpc === null ? "" : inpc, ganho === null ? "" : ganho, pisoMin === null ? "" : pisoMin,
      JSON.stringify(grupos), JSON.stringify(linhas)];
    if (achou) {
      if (!dados.sobrescrever) throw new Error("JA_EXISTE: já existe um cenário chamado \"" + nome + "\". Confirme para sobrescrever.");
      sh.getRange(achou, 2, 1, 8).setValues([corpo]);
      sh.getRange(achou, 12, 1, 2).setValues([[quem, agora]]);
      return { id: String(sh.getRange(achou, 1).getValue()), nome: nome, atualizado: true };
    }
    var id = "CEN-" + Utilities.formatDate(new Date(), "America/Sao_Paulo", "yyyyMMddHHmmss") + "-" + Math.floor(Math.random() * 900 + 100);
    sh.getRange(n + 1, 1, 1, NEGPISO_CABECALHO.length).setValues([[id].concat(corpo, [quem, agora, quem, agora, ""])]);
    return { id: id, nome: nome, atualizado: false };
  } finally { lock.releaseLock(); }
}

function negpiso_excluir_(id) {
  id = String(id || "");
  if (!id) throw new Error("Cenário não informado.");
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = negpiso_aba_(), n = sh.getLastRow();
    if (n >= 2) {
      var ids = sh.getRange(2, 1, n - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === id) {
          sh.getRange(i + 2, 14).setValue(Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy HH:mm"));   // só marca: nada é apagado
          return { id: id };
        }
      }
    }
  } finally { lock.releaseLock(); }
  throw new Error("Cenário não encontrado.");
}

/* ==========================================================================
 * ENDPOINT ÚNICO
 * ========================================================================== */

/**
 * acao: "base" | "listar" | "salvar" | "excluir" | "calcular".
 * Toda ação exige sessão e o módulo "negociacao" — mesma regra da conferência de piso.
 */
function negpisoApi(acao, dados, tokenSessao) {
  var sessao = exigirModulo_(tokenSessao, NEGCOL_MODULO, false);
  try {
    switch (String(acao || "")) {
      case "base":
        return { ok: true, cct: NEGPISO_CCT, grupos: NEGPISO_GRUPOS, gratificacaoD2: NEGPISO_GRAT_D2,
          linhas: NEGPISO_BASE.map(function (b) { return { id: b.id, grupo: b.grupo, inciso: b.inciso, funcao: b.funcao, segmento: b.segmento,
            jornada: b.jornada, valor: b.valor, conferir: b.conferir || "", obs: b.obs || "" }; }) };
      case "listar": return { ok: true, cenarios: negpiso_listar_() };
      case "salvar": return { ok: true, resultado: negpiso_salvar_(dados, sessao) };
      case "excluir": return { ok: true, resultado: negpiso_excluir_(dados && dados.id) };
      case "calcular": return { ok: true, resultado: negpiso_calcular_(dados) };
      default: return { ok: false, mensagem: "Ação desconhecida." };
    }
  } catch (e) {
    var m = String((e && e.message) || e);
    return { ok: false, mensagem: m.replace(/^JA_EXISTE:\s*/, ""), jaExiste: /^JA_EXISTE/.test(m) };
  }
}
