/**
 * PEDIDO POR E-MAIL · EMITIU, SAEM DA ENTRADA OS OUTROS PEDIDOS DA MESMA PESSOA (18/12/2026)
 *
 * O usuário, com o caso do Rodrigo (mandou o mesmo pedido em dois e-mails, de dois endereços): "Se o voucher for
 * emitido ele deve sair da caixa de entrada"; "Ele deve sair, toda a solicitação com o nome e email dele".
 *
 * Quando um pedido vira certificado, os outros pedidos ABERTOS da mesma pessoa saem da Entrada: mesmo CPF do
 * titular, OU mesmo e-mail de quem mandou, OU mesmo nome do titular. Ficam CONCLUIDO, com a ação
 * ATENDIDO_JUNTO e o protocolo que os atendeu — nada é enviado, nada é apagado (a linha continua na planilha).
 *
 * Uma exceção, para não perder pedido de outra pessoa da família: pedido que nomeia OUTRO beneficiário
 * (um dependente) que ainda não tem certificado no mesmo semestre continua na Entrada. Quando o dele sair,
 * a varredura do envio o fecha também.
 *
 * Código novo. Chamado por voucherPedidosSalvarAprovar (1 linha) e pela varredura voucherPedidosConcluirEnviados
 * (1 linha), que roda depois de cada envio — é ela que fecha os pedidos de quem já foi atendido antes de hoje.
 */
var VPFP_ABERTOS = ["PRONTO", "FALTA_DOC", "NAO_ENCONTRADO", "PRECISA_VOCE", "AGUARDANDO"];
var VPFP_ACAO = "ATENDIDO_JUNTO";

/* CPF com 11 dígitos. A planilha de bolsas guarda CPF_SOLICITANTE como NÚMERO (ver Voucher.gs, formatarCpfVoucher_):
   CPF que começa com zero chega com 9 ou 10 dígitos. 22/12/2026: o certificado BOLSA-2026-000217 (CPF 074…) não tirava o
   pedido da Entrada por isso. */
function vpfpCpf11_(x) {
  var d = String(x == null ? "" : x).replace(/\D/g, "");
  return (d.length >= 9 && d.length < 11) ? ("00000000000" + d).slice(-11) : d;
}

function vpfpPessoa_(r) {
  var d = vpeJson_(r.DADOS_JSON, {}) || {}, c = d.campos || {};
  function v(k) { return c[k] ? String(c[k].valor || "").trim() : ""; }
  var tipo = (v("tipoBeneficiario") || "TITULAR").toUpperCase();
  var nome = vpeNorm_(v("nome"));
  return {
    cpf: vpfpCpf11_(v("cpf")),
    email: String(r.REMETENTE_EMAIL || "").trim().toLowerCase(),
    nome: nome,
    benef: tipo === "TITULAR" ? nome : vpeNorm_(v("nomeBeneficiario")),
    dependente: tipo !== "TITULAR" && !!v("nomeBeneficiario"),
    periodo: v("periodo")
  };
}

/** Fecha os pedidos abertos da mesma pessoa do pedido `reg` (já emitido). Devolve quantos fechou. */
function vpfpFecharDaPessoa_(reg, sessao, tokenSessao, linhas) {
  var eu = vpfpPessoa_(reg), prot = String(reg.PROTOCOLO || "");
  if (!prot || (!eu.cpf && !eu.email && !eu.nome)) return 0;
  linhas = linhas || vpeLinhas_();
  var outros = linhas.filter(function (r) {
    if (String(r.ID_PEDIDO) === String(reg.ID_PEDIDO) || VPFP_ABERTOS.indexOf(String(r.ESTADO)) === -1) return false;
    var o = vpfpPessoa_(r);
    return (eu.cpf.length === 11 && o.cpf === eu.cpf) || (eu.email && o.email === eu.email) || (eu.nome && o.nome === eu.nome);
  });
  if (!outros.length) return 0;

  /* Quem já tem certificado desta pessoa (CPF) no semestre — para não fechar o pedido de outro dependente. */
  var comCert = {};
  comCert[eu.benef] = true;
  if (eu.cpf.length === 11 && typeof voucherJaEmitidosDoCpf === "function") {
    try {
      (voucherJaEmitidosDoCpf(eu.cpf, tokenSessao).itens || []).forEach(function (it) {
        if (!eu.periodo || !it.periodo || it.periodo === eu.periodo) comCert[vpeNorm_(it.beneficiario)] = it.protocolo || true;
      });
    } catch (e) {}
  }

  var n = 0;
  outros.forEach(function (r) {
    var o = vpfpPessoa_(r);
    if (o.dependente && o.benef && !comCert[o.benef]) return;   // outro dependente, ainda sem certificado: fica
    r.ESTADO = VPE_ESTADOS.CONCLUIDO;
    r.ACAO = VPFP_ACAO;
    r.PROTOCOLO = r.PROTOCOLO || prot;
    r.DECIDIDO_POR = (sessao && (sessao.email || sessao.usuario)) || "";
    r.DECIDIDO_EM = new Date();
    r.ATUALIZADO_EM = new Date();
    r.ERRO = "";
    vpeGravar_(r);
    vpeAuditar_("ATENDIDO_JUNTO", r, "Saiu da Entrada: a mesma pessoa já foi atendida pelo certificado " + prot +
      " (pedido " + reg.ID_PEDIDO + "). Nenhum e-mail enviado.", sessao);
    n++;
  });
  return n;
}

/** Varredura: para cada pedido emitido/concluído nos últimos 7 dias, fecha os abertos da mesma pessoa. */
function vpfpVarrer_(sessao, tokenSessao) {
  var linhas = vpeLinhas_(), desde = Date.now() - 7 * 86400000, n = 0, feitos = {};
  linhas.forEach(function (r) {
    var e = String(r.ESTADO);
    if ((e !== VPE_ESTADOS.EMITIDO && e !== VPE_ESTADOS.CONCLUIDO) || !String(r.PROTOCOLO || "")) return;
    if (String(r.ACAO) === VPFP_ACAO) return;
    if ((new Date(r.DECIDIDO_EM || 0).getTime() || 0) < desde) return;
    var k = vpfpPessoa_(r).cpf || String(r.REMETENTE_EMAIL || "").toLowerCase();
    if (feitos[k]) return;
    feitos[k] = true;
    n += vpfpFecharDaPessoa_(r, sessao, tokenSessao, linhas);
  });
  return n;
}

/* ── 21/12/2026 (usuário): "Se o voucher tiver sido emitido ele deveria sair da caixa de entrada" ──────────────────────
   Também quando o certificado foi gerado FORA do pedido por e-mail (Nova solicitação, Portal, outra conversa): o pedido
   aberto cuja pessoa (CPF do titular) já tem certificado emitido para o MESMO beneficiário e o mesmo semestre sai da
   Entrada — CONCLUIDO, ação JA_EMITIDO, com o protocolo. Nada é enviado, nada é apagado. Sem CPF lido, não mexe.
   Só o pedido que chegou ANTES do certificado: e-mail novo que chega DEPOIS ("não recebi o voucher") continua na Entrada,
   com o aviso "já tem voucher" e o reenviar do existente — esse pede uma resposta.
   Roda com a leitura automática (a cada 15 min), ao abrir a Entrada e a Relação nominal, no "Ler agora" e no envio. */
var VPFP_ACAO_JA = "JA_EMITIDO";
var VPFP_STATUS_EMITIDO = /EMIT|ENVIAD|APROVAD/;
/* o nome bate por todas as palavras do mais curto (acento e ordem não importam) — a mesma regra da Relação nominal */
function vpfpMesmoNome_(a, b) {
  a = vpeNorm_(a); b = vpeNorm_(b);
  if (!a || !b) return false;
  var x = a.split(" "), y = b.split(" "), curto = x.length <= y.length ? x : y, longo = curto === x ? y : x;
  var w = curto.filter(function (p) { return p.length > 2; });
  return w.length > 0 && w.every(function (p) { return longo.indexOf(p) > -1; });
}

function vpfpPeriodoCasa_(a, b) {
  a = String(a || ""); b = String(b || "");
  if (!a || !b) return false;
  return a === b || (a.length === 4 && b.indexOf(a + "/") === 0) || (b.length === 4 && a.indexOf(b + "/") === 0);
}

function vpfpFecharJaEmitidos_(sessao) {
  var sh = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName(VOUCHER_ABA_SOLICITACOES);
  if (!sh || sh.getLastRow() < 2) return 0;
  var linhas = vpeLinhas_().filter(function (r) { return VPFP_ABERTOS.indexOf(String(r.ESTADO)) > -1; });
  if (!linhas.length) return 0;
  var tudo = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var cab = tudo[0].map(function (c) { return String(c || "").trim(); });
  function col(n) { return cab.indexOf(n); }
  var iCpf = col("CPF_SOLICITANTE"), iSt = col("STATUS_SOLICITACAO"), iBen = col("NOME_BENEFICIARIO"), iSol = col("NOME_SOLICITANTE"),
    iPer = col("PERIODO_REFERENCIA"), iProt = col("NUMERO_PROTOCOLO"), iDe = col("DATA_REGISTRO"), iDs = col("DATA_VALIDACAO");   // com hora (DATA_SOLICITACAO é só o dia)
  if (iCpf === -1 || iSt === -1) return 0;
  var porCpf = {};
  for (var l = 1; l < tudo.length; l++) {
    var st = String(tudo[l][iSt] || "").trim().toUpperCase();
    if (!VPFP_STATUS_EMITIDO.test(st) || /CANCEL|EXCLU|REPROV|LIXEIRA/.test(st)) continue;
    var cpf = vpfpCpf11_(tudo[l][iCpf]);
    if (cpf.length !== 11) continue;
    (porCpf[cpf] = porCpf[cpf] || []).push({
      benef: String((iBen > -1 && tudo[l][iBen]) || (iSol > -1 && tudo[l][iSol]) || ""),
      periodo: iPer > -1 ? String(voucherPeriodoTexto_(tudo[l][iPer]) || "") : "",
      protocolo: iProt > -1 ? String(tudo[l][iProt] || "").trim() : "",
      ts: (function () { var d = (iDe > -1 && tudo[l][iDe]) || (iDs > -1 && tudo[l][iDs]); d = d instanceof Date ? d : (d ? new Date(d) : null);
        return d && !isNaN(d.getTime()) ? d.getTime() : 0; })()
    });
  }
  var abertos = vpePeriodosAbertos_(), n = 0;
  linhas.forEach(function (r) {
    var o = vpfpPessoa_(r);
    if (o.cpf.length !== 11 || !porCpf[o.cpf] || !o.benef) return;
    var per = typeof vpePeriodo_ === "function" ? String(vpePeriodo_(o.periodo) || "") : o.periodo;
    var chegou = new Date(r.RECEBIDO_EM || 0).getTime() || 0;
    var cert = porCpf[o.cpf].filter(function (c) {
      if (c.ts && chegou && chegou > c.ts) return false;   // o e-mail chegou depois do certificado: fica para resposta
      if (!vpfpMesmoNome_(c.benef, o.benef)) return false;
      if (per) return vpfpPeriodoCasa_(per, c.periodo);
      return abertos.some(function (a) { return vpfpPeriodoCasa_(a, c.periodo); });   // pedido sem semestre: certificado de semestre aberto
    })[0];
    if (!cert) return;
    r.ESTADO = VPE_ESTADOS.CONCLUIDO;
    r.ACAO = VPFP_ACAO_JA;
    r.PROTOCOLO = r.PROTOCOLO || cert.protocolo;
    r.DECIDIDO_POR = (sessao && (sessao.email || sessao.usuario)) || "sistema";
    r.DECIDIDO_EM = new Date();
    r.ATUALIZADO_EM = new Date();
    r.ERRO = "";
    vpeGravar_(r);
    vpeAuditar_(VPFP_ACAO_JA, r, "Saiu da Entrada: já tem certificado emitido " + cert.protocolo + " (" + (cert.periodo || "sem semestre") +
      ") para este beneficiário. Nenhum e-mail enviado.", sessao);
    n++;
  });
  return n;
}
