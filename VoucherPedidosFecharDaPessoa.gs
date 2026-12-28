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
    /* 28/12/2026: quem mandou — só quando é o mesmo nome (ou o pedido não tem nome): RH manda pedido de outra pessoa */
    remetente: (function (q) { return q && (!nome || vpfpMesmoNome_(nome, q)) ? q : ""; })(vpeNorm_(r.REMETENTE_NOME)),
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
   (A regra "e-mail que chega DEPOIS do certificado continua" foi retirada em 22/12/2026 — ver abaixo.)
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

/* ── 22/12/2026 (usuário): "Ele tem que sempre fazer a comparação, tem que buscar lá na gestão de bolsa, onde tem a relação
   de todas as bolsas que foram emitidas, e comparar com os e-mails recebidos. Se a bolsa for emitida, ele não precisa nem
   visualizar essas pessoas." Medido na planilha de produção nesse dia (317 bolsas, todas com CPF gravado como NÚMERO):
   - CPF com zero na frente chegava com 10 dígitos e nunca casava (13 pedidos, o Anderson entre eles) → vpfpCpf11_;
   - a regra "e-mail que chegou depois do certificado fica" SAIU (o usuário: se foi emitida, não aparece) (2 pedidos);
   - pedido em que a IA não leu o CPF: procura pelo e-mail de quem mandou ou pelo nome completo do titular (14 pedidos);
   - pedido de semestre anterior ao da bolsa que a pessoa já tem (pediu 2026/2, tem a de 2027/1) também sai.
   20h51, o usuário: o cruzamento é pela PESSOA (nome, CPF, e-mail) — ver vpfpBolsasDaPessoa_. Fica na Entrada só o pedido
   de um semestre DEPOIS do da bolsa (renovação).
   "Emitidos, aguardando envio": bolsa gerada fica só na Gestão de bolsas ("ela é somente gestão de bolsa") — o pedido sai
   (JA_ENVIADO se já foi enviada; NA_GESTAO_DE_BOLSAS se não, depois de 1 hora da emissão — o tempo do envio pela janela do
   pedido —, e o envio é feito pela Gestão de bolsas). */
var VPFP_ACAO_ENVIADO = "JA_ENVIADO";
var VPFP_ACAO_NA_GESTAO = "NA_GESTAO_DE_BOLSAS";
var VPFP_FOLGA_ENVIO_MS = 60 * 60 * 1000;   // emitida no pedido e não enviada: 1 h para o envio pela janela do pedido   // 22/12/2026: emitida e ainda não enviada — fica só na Gestão de bolsas

/* ordem do semestre: "2027/1" → 4054, "2027/2" → 4055; ano sozinho ("2027", regime anual) vale do 1º ao 2º semestre */
function vpfpOrdem_(p, ateOFim) {
  var s = String(p || ""), m = s.match(/^(20\d{2})\/([12])$/);
  if (m) return Number(m[1]) * 2 + Number(m[2]) - 1;
  m = s.match(/^(20\d{2})$/);
  return m ? Number(m[1]) * 2 + (ateOFim ? 1 : 0) : NaN;
}

/* a bolsa atende o pedido: mesmo semestre, ou semestre posterior ao pedido; pedido sem semestre: bolsa de semestre aberto ou posterior */
function vpfpSemestreAtende_(perPedido, perBolsa, abertos) {
  if (perPedido) {
    if (vpfpPeriodoCasa_(perPedido, perBolsa)) return true;
    var a = vpfpOrdem_(perPedido, false), b = vpfpOrdem_(perBolsa, true);
    return !isNaN(a) && !isNaN(b) && b > a;
  }
  var min = Math.min.apply(null, (abertos || []).map(function (x) { return vpfpOrdem_(x, false); }).filter(function (x) { return !isNaN(x); }));
  return abertos.some(function (x) { return vpfpPeriodoCasa_(x, perBolsa); }) || (isFinite(min) && vpfpOrdem_(perBolsa, true) >= min);
}

/* As bolsas emitidas da Gestão de bolsas, por CPF e por e-mail, com o nome do titular para quem não tem CPF lido. */
function vpfpBolsasEmitidas_() {
  var sh = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName(VOUCHER_ABA_SOLICITACOES);
  var out = { porCpf: {}, porEmail: {}, porProtocolo: {}, todas: [] };
  if (!sh || sh.getLastRow() < 2) return out;
  var tudo = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var cab = tudo[0].map(function (c) { return String(c || "").trim(); });
  function col(n) { return cab.indexOf(n); }
  var iCpf = col("CPF_SOLICITANTE"), iSt = col("STATUS_SOLICITACAO"), iBen = col("NOME_BENEFICIARIO"), iSol = col("NOME_SOLICITANTE"),
    iPer = col("PERIODO_REFERENCIA"), iProt = col("NUMERO_PROTOCOLO"), iMail = col("EMAIL");
  if (iSt === -1) return out;
  for (var l = 1; l < tudo.length; l++) {
    var st = String(tudo[l][iSt] || "").trim().toUpperCase();
    if (!VPFP_STATUS_EMITIDO.test(st) || /CANCEL|EXCLU|REPROV|LIXEIRA/.test(st)) continue;
    var b = {
      cpf: iCpf > -1 ? vpfpCpf11_(tudo[l][iCpf]) : "",
      email: iMail > -1 ? String(tudo[l][iMail] || "").trim().toLowerCase() : "",
      titular: iSol > -1 ? vpeNorm_(tudo[l][iSol]) : "",
      benefNorm: vpeNorm_((iBen > -1 && tudo[l][iBen]) || (iSol > -1 && tudo[l][iSol]) || ""),
      benef: String((iBen > -1 && tudo[l][iBen]) || (iSol > -1 && tudo[l][iSol]) || ""),
      periodo: iPer > -1 ? String(voucherPeriodoTexto_(tudo[l][iPer]) || "") : "",
      protocolo: iProt > -1 ? String(tudo[l][iProt] || "").trim() : ""
    };
    if (b.protocolo) out.porProtocolo[b.protocolo] = b;
    out.todas.push(b);
    if (b.cpf.length === 11) (out.porCpf[b.cpf] = out.porCpf[b.cpf] || []).push(b);
    if (b.email) (out.porEmail[b.email] = out.porEmail[b.email] || []).push(b);
  }
  return out;
}

/* Nome da mesma pessoa: igual, ou (os dois com 3 palavras ou mais) todas as palavras do mais curto no mais longo —
   "ANDREA CONCEICAO DA SILVA" = "ANDREA CONCEICAO FALCAO DA SILVA". Nome de 2 palavras só vale igual. */
function vpfpNomeCasa_(a, b) {
  a = vpeNorm_(a); b = vpeNorm_(b);
  if (!a || !b) return false;
  if (a === b) return true;
  function n(x) { return x.split(" ").filter(function (p) { return p.length > 2; }).length; }
  return Math.min(n(a), n(b)) >= 3 && vpfpMesmoNome_(a, b);
}

/* 22/12/2026, 20h51 (usuário): "Se uma bolsa tiver sido gerada, ela não deve aparecer nas outras abas, ela é somente gestão de
   bolsa ... Quando chegar o e-mail, tem que verificar o nome da pessoa. Se o nome da pessoa estiver no gestão de bolsa, ele não
   deve nem aparecer." O cruzamento é pela PESSOA, não pelo beneficiário: CPF do titular, e-mail de quem mandou, nome de quem
   mandou (como titular OU como beneficiário da bolsa — a IA às vezes lê o filho como titular) e o nome do dependente pedido.
   Semestre: a bolsa do mesmo semestre ou de um POSTERIOR atende; pedido de um semestre DEPOIS do da bolsa (a renovação: tem
   2026/2 e pede 2027/1) continua aparecendo — essa bolsa ainda não foi gerada. */
/* 28/12/2026 (usuário, caso Josiana Napoleao = JOSIANA NAPOLEÃO FERREIRA BEZERRA, BOLSA-2026-000310: "só deve aparecer os e-mails
   dos solicitantes que não têm voucher ainda"): nome de 2 palavras vale quando aponta para UMA pessoa só — o 1º nome é o mesmo,
   a outra palavra está no nome da bolsa, um titular só entre as bolsas e no máximo um na base de associados. Com CPF lido no pedido
   diferente do da bolsa, só se o dependente também for o mesmo. */
function vpfpNomeCurto_(o, B) {
  var out = {};
  [o.nome, o.remetente].forEach(function (nm) {
    var w = String(nm || "").split(" ").filter(function (p, i, a) { return p.length > 2 && a.indexOf(p) === i; });
    if (w.length !== 2) return;
    function bate(t) { var x = String(t || "").split(" "); return x[0] === w[0] && x.indexOf(w[1]) > 0; }
    var l = B.todas.filter(function (c) { return bate(c.titular); }), pess = {};
    l.forEach(function (c) { pess[c.cpf || c.titular] = 1; });
    if (Object.keys(pess).length !== 1) return;
    if (!B.nomesBase) B.nomesBase = vpfpNomesDaBase_();
    if (B.nomesBase.filter(bate).length > 1) return;
    l.forEach(function (c) {
      var ben2 = String(o.benef || "").split(" ").slice(0, 2).join(" ");
      var mesmoBen = o.dependente && ben2.indexOf(" ") > 0 && c.benefNorm.indexOf(ben2) === 0;
      if (o.cpf.length !== 11 || o.cpf === c.cpf || mesmoBen) out[c.protocolo] = 1;
    });
  });
  return out;
}
function vpfpNomesDaBase_() {
  var sh = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName("Associados");
  if (!sh || sh.getLastRow() < 2) return [];
  var i = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (c) { return String(c || "").trim().toUpperCase(); }).indexOf("NOME");
  return i === -1 ? [] : sh.getRange(2, i + 1, sh.getLastRow() - 1, 1).getValues().map(function (l) { return vpeNorm_(l[0]); });
}
/* O mesmo e-mail só vale se o pedido não é claramente de OUTRA pessoa: o RH que manda vários pedidos do próprio e-mail (Multivix,
   28/12/2026) fazia o pedido de uma sair pela bolsa da outra. Um sobrenome em comum com o titular ou o beneficiário basta. */
function vpfpEmailVale_(o, c) {
  if (!o.email || c.email !== o.email) return false;
  var w = String(o.nome || "").split(" ").filter(function (p) { return p.length > 2; });
  if (w.length < 2) return true;
  var x = (c.titular + " " + c.benefNorm).split(" ");
  return w.slice(1).some(function (p) { return x.indexOf(p) > -1; });
}

function vpfpBolsasDaPessoa_(o, B, per, abertos) {
  var curto = vpfpNomeCurto_(o, B);
  var nomes = [o.nome, o.benef, o.remetente].filter(function (x, k, a) { return x && a.indexOf(x) === k; });
  return B.todas.filter(function (c) {
    if (!vpfpSemestreAtende_(per, c.periodo, abertos)) return false;
    if (o.cpf.length === 11 && c.cpf === o.cpf) return true;
    if (vpfpEmailVale_(o, c) || curto[c.protocolo]) return true;
    return nomes.some(function (n) { return vpfpNomeCasa_(n, c.titular) || vpfpNomeCasa_(n, c.benefNorm); });
  }).sort(function (x, y) {   // a do mesmo beneficiário primeiro (é o protocolo que vai para o histórico)
    return (vpfpNomeCasa_(o.benef, y.benefNorm) ? 1 : 0) - (vpfpNomeCasa_(o.benef, x.benefNorm) ? 1 : 0);
  });
}

function vpfpFecharJaEmitidos_(sessao) {
  var todos = vpeLinhas_();
  var linhas = todos.filter(function (r) { return VPFP_ABERTOS.indexOf(String(r.ESTADO)) > -1; });
  var emitidos = todos.filter(function (r) { return String(r.ESTADO) === VPE_ESTADOS.EMITIDO; });
  var suspeitos = todos.filter(function (r) { return String(r.ESTADO) === VPE_ESTADOS.CONCLUIDO && String(r.ACAO) === VPFP_ACAO_JA; });
  if (!linhas.length && !emitidos.length && !suspeitos.length) return 0;
  var B = vpfpBolsasEmitidas_();
  if (!B.todas.length) return 0;
  var abertos = vpePeriodosAbertos_(), n = 0;
  /* 28/12/2026: devolve à Entrada o que saiu só por ter o mesmo e-mail de outra pessoa (ver vpfpEmailVale_). Nada é enviado. */
  suspeitos.forEach(function (r) {
    var c = B.porProtocolo[String(r.PROTOCOLO || "").trim()], o = vpfpPessoa_(r);
    if (!c || !o.email || c.email !== o.email || vpfpEmailVale_(o, c) || bolsasQueAtendem(r).length) return;
    try {
      r.ESTADO = VPE_ESTADOS.PRECISA_VOCE; r.ACAO = ""; r.PROTOCOLO = ""; r.DECIDIDO_POR = ""; r.DECIDIDO_EM = "";
      vpeReavaliar_(r, {}, ""); vpeGravar_(r);
      vpeAuditar_("REABERTO_OUTRA_PESSOA", r, "Voltou à Entrada: a bolsa " + c.protocolo + " é de outra pessoa que usou o mesmo e-mail.", sessao);
    } catch (eR) { Logger.log("vpfp/reabrir: " + eR.message); }
  });
  function fechar(r, acao, cert, texto) {
    r.ESTADO = VPE_ESTADOS.CONCLUIDO;
    r.ACAO = acao;
    r.PROTOCOLO = r.PROTOCOLO || cert.protocolo;
    r.DECIDIDO_POR = (sessao && (sessao.email || sessao.usuario)) || "sistema";
    r.DECIDIDO_EM = new Date();
    r.ATUALIZADO_EM = new Date();
    r.ERRO = "";
    vpeGravar_(r);
    vpeAuditar_(acao, r, texto, sessao);
    n++;
  }
  function bolsasQueAtendem(r) {
    var o = vpfpPessoa_(r);
    if (!o.nome && !o.benef && o.cpf.length !== 11 && !o.email) return [];
    var per = typeof vpePeriodo_ === "function" ? String(vpePeriodo_(o.periodo) || "") : o.periodo;
    return vpfpBolsasDaPessoa_(o, B, per, abertos);
  }
  linhas.forEach(function (r) {
    var cert = bolsasQueAtendem(r)[0];
    if (!cert) return;
    fechar(r, VPFP_ACAO_JA, cert, "Saiu da Entrada: a pessoa já tem a bolsa " + cert.protocolo + " (" + (cert.periodo || "sem semestre") +
      ") na Gestão de bolsas. Nenhum e-mail enviado.");
  });
  if (emitidos.length) {
    var enviado = {};
    try {
      (typeof voucherHistoricoLinhas_ === "function" ? voucherHistoricoLinhas_() : []).forEach(function (h) {
        if (/^(ENVIO_EMAIL|EMAIL_NA_FILA|EMAIL_SAIU)$/.test(String(h.ACAO || ""))) enviado[String(h.NUMERO_PROTOCOLO || "").trim()] = 1;
      });
    } catch (eH) { Logger.log("vpfp/historico: " + eH.message); }
    emitidos.forEach(function (r) {
      var proprio = String(r.PROTOCOLO || "").trim();
      var cert = (proprio && B.porProtocolo[proprio]) || bolsasQueAtendem(r)[0];
      if (!cert) return;
      var foi = !!enviado[cert.protocolo];
      /* emitida agora e ainda não enviada: a janela do pedido está no meio do "emitir → enviar" (a resposta ao e-mail da
         pessoa). Espera 1 hora antes de deixar só na Gestão de bolsas, para não fechar o pedido no meio do envio. */
      var dec = r.DECIDIDO_EM instanceof Date ? r.DECIDIDO_EM.getTime() : (r.DECIDIDO_EM ? new Date(r.DECIDIDO_EM).getTime() : 0);
      if (!foi && dec && Date.now() - dec < VPFP_FOLGA_ENVIO_MS) return;
      fechar(r, foi ? VPFP_ACAO_ENVIADO : VPFP_ACAO_NA_GESTAO, cert, "Saiu de \"Emitidos, aguardando envio\": a bolsa " + cert.protocolo +
        (foi ? " já consta como enviada" : " está na Gestão de bolsas — o envio é por lá") + ". Nenhum e-mail enviado.");
    });
  }
  return n;
}
