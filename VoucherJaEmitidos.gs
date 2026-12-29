/**
 * NOVA SOLICITAÇÃO — "JÁ TEM VOUCHER?" ASSIM QUE O CPF FICA COMPLETO (16/12/2026)
 *
 * O usuário: "a partir do momento que eu colocar o nome dele e o CPF, o sistema tem que informar que aquele
 * voucher foi emitido na data tal, semestre tal, para tal pessoa. Aí eu não preciso nem preencher as demais
 * informações". Antes a faixa da família só dizia "último: 2027/1" e a trava vinha no fim, ao aprovar.
 *
 * Só LÊ Voucher_Solicitacoes e Voucher_Historico. Código novo: não altera voucherMemoriaAssociado nem a trava.
 */
function voucherJaEmitidosDoCpf(cpf, tokenSessao) {
  exigirModulo_(tokenSessao, "beneficios", false);
  try {
    var dig = String(cpf || "").replace(/\D/g, "");
    if (dig.length !== 11) return { ok: false, itens: [] };
    var sh = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName(VOUCHER_ABA_SOLICITACOES);
    if (!sh || sh.getLastRow() < 2) return { ok: true, itens: [] };
    var tudo = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
    var cab = tudo[0].map(function (c) { return String(c || "").trim(); });
    function v(l, n) { var i = cab.indexOf(n); return i === -1 ? "" : l[i]; }
    function dt(x) {
      if (x instanceof Date && !isNaN(x.getTime())) return Utilities.formatDate(x, "America/Sao_Paulo", "dd/MM/yyyy");
      return String(x || "").slice(0, 10);
    }
    var itens = [];
    for (var l = tudo.length - 1; l >= 1; l--) {
      if (String(v(tudo[l], "CPF_SOLICITANTE") || "").replace(/\D/g, "") !== dig) continue;
      var st = String(v(tudo[l], "STATUS_SOLICITACAO") || "").trim().toUpperCase();
      if (/CANCEL|EXCLU|REPROV|LIXEIRA/.test(st)) continue;
      itens.push({
        protocolo: String(v(tudo[l], "NUMERO_PROTOCOLO") || "").trim(),
        beneficiario: String(v(tudo[l], "NOME_BENEFICIARIO") || v(tudo[l], "NOME_SOLICITANTE") || "").trim(),
        tipo: String(v(tudo[l], "TIPO_BENEFICIARIO") || "").trim(),
        ordemFilho: String(v(tudo[l], "ORDEM_FILHO") || "").trim(),
        curso: String(v(tudo[l], "CURSO") || v(tudo[l], "MODALIDADE") || "").trim(),
        instituicao: String(v(tudo[l], "INSTITUICAO_ENSINO") || "").trim(),
        percentual: String(v(tudo[l], "PERCENTUAL_APLICADO") || "").trim(),
        periodo: voucherPeriodoTexto_(v(tudo[l], "PERIODO_REFERENCIA")),
        status: st,
        emitidoEm: dt(v(tudo[l], "DATA_EMISSAO")),
        pedidoEm: dt(v(tudo[l], "DATA_SOLICITACAO")),
        enviadoEm: ""
      });
    }
    if (itens.length) {
      var hist = [];
      try { hist = voucherHistoricoLinhas_(); } catch (e) { hist = []; }
      var porProt = {};
      itens.forEach(function (it) { if (it.protocolo) porProt[it.protocolo] = it; });
      hist.forEach(function (h) {
        var it = porProt[String(h.NUMERO_PROTOCOLO || "")];
        if (!it || !/^(ENVIO_EMAIL|EMAIL_SAIU)$/.test(String(h.ACAO || ""))) return;
        var d = dt(h.DATA_HORA);
        if (d) it.enviadoEm = d;   // fica a última
      });
    }
    return { ok: true, itens: itens };
  } catch (e) {
    return { ok: false, itens: [], mensagem: e.message };
  }
}
