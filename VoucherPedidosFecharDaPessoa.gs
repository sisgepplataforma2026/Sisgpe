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

function vpfpPessoa_(r) {
  var d = vpeJson_(r.DADOS_JSON, {}) || {}, c = d.campos || {};
  function v(k) { return c[k] ? String(c[k].valor || "").trim() : ""; }
  var tipo = (v("tipoBeneficiario") || "TITULAR").toUpperCase();
  var nome = vpeNorm_(v("nome"));
  return {
    cpf: v("cpf").replace(/\D/g, ""),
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
