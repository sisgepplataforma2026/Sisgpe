/** Diagnóstico do salvamento do voucher (01/12/2026) — SOMENTE LEITURA. Rodar `diagnosticoSalvamentoVoucherSISGEP` no editor e abrir Execuções → Registro. Cronometra as leituras do salvamento; não grava, não envia, não imprime dado pessoal. Pode ser apagada. */
function diagnosticoSalvamentoVoucherSISGEP() {
  var L = [], tz = "America/Sao_Paulo", ss = SpreadsheetApp.openById(PLANILHA_ID);
  L.push("═══ DIAGNÓSTICO DO SALVAMENTO DO VOUCHER — " + Utilities.formatDate(new Date(), tz, "dd/MM/yyyy HH:mm") + " ═══");

  function medir(rotulo, fn) {
    var t0 = Date.now(), info = "";
    try { info = fn() || ""; } catch (e) { info = "ERRO " + e.message; }
    var ms = Date.now() - t0;
    L.push("   • " + rotulo + ": " + ms + " ms" + (info ? "   (" + info + ")" : ""));
    return ms;
  }

  /* 1) tamanho das abas que o salvamento toca */
  var abas = ["Voucher_Solicitacoes", "Associados", "Escolas", "Voucher_Instituicoes", "Voucher_Padroes"], dims = {};
  L.push("1. Tamanho das abas (linhas × colunas):");
  abas.forEach(function (nome) {
    var sh = ss.getSheetByName(nome);
    if (!sh) { L.push("   • " + nome + ": NÃO EXISTE"); return; }
    var lin = sh.getLastRow(), col = sh.getLastColumn();
    dims[nome] = { lin: lin, col: col };
    L.push("   • " + nome + ": " + lin + " × " + col + " = " + (lin * col) + " células");
  });

  /* 2) as leituras do salvamento, cronometradas */
  var tot = 0, ms;
  L.push("2. Cada leitura que o salvamento faz (cronometrada, uma vez cada):");
  var sol = ss.getSheetByName("Voucher_Solicitacoes");
  if (sol && sol.getLastRow() > 1) {
    var msSolCompleta = medir("Voucher_Solicitacoes INTEIRA (é o que o histórico de período e a conferência de dependentes leem, uma vez cada, por beneficiário)", function () {
      var v = sol.getRange(1, 1, sol.getLastRow(), sol.getLastColumn()).getValues(); return v.length + " linhas";
    });
    medir("Voucher_Solicitacoes só a coluna do protocolo (número da bolsa)", function () {
      var cab = sol.getRange(1, 1, 1, sol.getLastColumn()).getValues()[0].map(function (c) { return String(c || "").trim(); }), i = cab.indexOf("NUMERO_PROTOCOLO");
      return i < 0 ? "coluna não achada" : sol.getRange(2, i + 1, sol.getLastRow() - 1, 1).getValues().length + " linhas";
    });
    medir("Voucher_Solicitacoes: cabeçalho + 2 colunas (escola da solicitação anterior do titular)", function () {
      var cab = sol.getRange(1, 1, 1, sol.getLastColumn()).getValues()[0].map(function (c) { return String(c || "").trim(); });
      var a = cab.indexOf("CPF_SOLICITANTE") + 1, b = cab.indexOf("TIPO_BENEFICIARIO") + 1, n = sol.getLastRow() - 1;
      if (a > 0) sol.getRange(2, a, n, 1).getValues(); if (b > 0) sol.getRange(2, b, n, 1).getValues(); return n + " linhas";
    });
    tot = msSolCompleta;
  }
  var ass = ss.getSheetByName("Associados"), msAss = 0;
  if (ass && ass.getLastRow() > 1) {
    msAss = medir("Associados: cabeçalho + coluna do CPF (a regra de 24/11 faz isto POR DEPENDENTE)", function () {
      var cab = ass.getRange(1, 1, 1, ass.getLastColumn()).getValues()[0].map(function (c) { return String(c || "").trim(); }), i = -1;
      ["CPF", "Cpf", "CPF_ASSOCIADO"].forEach(function (n) { if (i < 0 && cab.indexOf(n) > -1) i = cab.indexOf(n); });
      return i < 0 ? "coluna não achada" : ass.getRange(2, i + 1, ass.getLastRow() - 1, 1).getValues().length + " linhas";
    });
  }
  ["Voucher_Instituicoes", "Voucher_Padroes"].forEach(function (nome) {
    var sh = ss.getSheetByName(nome);
    if (sh && sh.getLastRow() > 1) medir(nome + " inteira", function () { return sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues().length + " linhas"; });
  });
  medir("uma leitura mínima (1 célula) — o custo FIXO de cada ida à planilha", function () { ss.getSheetByName("Voucher_Solicitacoes").getRange(1, 1).getValue(); });

  /* 3) o que isso significa para um pedido */
  L.push("3. Leitura do resultado:");
  if (tot) {
    L.push("   • Cada beneficiário lê a aba de solicitações INTEIRA 2 vezes (≈ " + (2 * tot) + " ms) + a regra da escola (≈ " + msAss + " ms na aba Associados). Um pedido com 3 dependentes ≈ "
      + Math.round((6 * tot + 3 * msAss) / 1000 * 10) / 10 + " s só nessas leituras.");
    L.push("   • Se a leitura INTEIRA da aba de solicitações passa de ~1.000 ms, ela é o principal gargalo e cresce a cada solicitação gravada.");
  } else L.push("   • Aba de solicitações vazia ou ausente: nada a medir.");
  L.push("   Obs.: não mede a GRAVAÇÃO (para isso seria preciso gravar) nem a espera pelo lock se duas pessoas salvarem ao mesmo tempo.");
  Logger.log(L.join("\n"));
}
