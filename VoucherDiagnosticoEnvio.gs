/**
 * DIAGNÓSTICO DO ENVIO DE VOUCHER — "por que os certificados não saem (nem na Secretaria, nem no Financeiro)". SOMENTE LEITURA (01/12/2026).
 *
 * O usuário: os vouchers foram programados para sair pela Secretaria, mas não aparecem nos Itens enviados de nenhuma das duas contas. A produção não é legível daqui.
 *
 * COMO USAR: no editor do Apps Script de PRODUÇÃO, executar `diagnosticoEnvioVoucherSISGEP` e abrir Execuções → Registro.
 *
 * LÊ: ambiente, se o leitor da Secretaria está ligado e se ele RESPONDE (uma consulta de leitura, a mesma das marcações — não envia nada), cota de e-mail, a fila do envio
 * programado (só quantidades) e o Voucher_Historico dos últimos dias (ações EMAIL_*, ENVIO_*). NÃO GRAVA, NÃO ENVIA, NÃO CRIA nada, e não imprime endereço de e-mail
 * (só o domínio) nem nome. Não devolve nada: quem chamar de fora não recebe conteúdo. Pode ser apagada a qualquer momento.
 */
function diagnosticoEnvioVoucherSISGEP() {
  var L = [], tz = "America/Sao_Paulo", DIAS = 7;
  function mascara(t) { return String(t || "").replace(/[A-Za-z0-9._%+\-]+@([A-Za-z0-9.\-]+)/g, "***@$1"); }
  function ts(v) { var d = (v instanceof Date) ? v : new Date(String(v || "")); return isNaN(d.getTime()) ? 0 : d.getTime(); }
  L.push("═══ DIAGNÓSTICO DO ENVIO DE VOUCHER — " + Utilities.formatDate(new Date(), tz, "dd/MM/yyyy HH:mm") + " ═══");

  /* 1) ambiente e leitor da Secretaria */
  var amb = "";
  try { amb = String(getAmbienteAtual() || ""); } catch (e) { amb = "ERRO " + e.message; }
  L.push("1. Ambiente deste projeto: " + amb + (amb.toLowerCase() === "homologacao" ? "   (em homologação só a equipe do SISGEP recebe)" : ""));
  var ligado = false;
  try { ligado = !!cxgLigada_(); } catch (e1) {}
  L.push("   Leitor da Secretaria ligado (configurado na ponte): " + (ligado ? "SIM — certificado e declaração saem por ele, exceto com o financeiro logado" : "NÃO — todo envio cai na conta do Financeiro"));
  if (ligado) {
    var t0 = Date.now();
    try {
      cxgApi_("marcadores", {});
      L.push("   Leitor RESPONDE: sim (" + (Date.now() - t0) + " ms)");
    } catch (e2) {
      L.push("   ⚠ Leitor NÃO respondeu: " + mascara(e2.message) + "   → com ele fora, o envio pela Secretaria FALHA e não cai para o Financeiro (de propósito, para não duplicar)");
    }
  }

  /* 2) cota */
  try {
    var cota = MailApp.getRemainingDailyQuota();
    var cabe = (typeof cotaEmail_quantosCabem_ === "function") ? cotaEmail_quantosCabem_(VOUCHER_LOTE_CAMPANHA, 1) : null;
    L.push("2. Cota de e-mail do Google restante hoje: " + cota + (cabe ? "   · para o lote de voucher cabem " + cabe.cabem + " hoje" + (cabe.cabem < 1 ? "   ⚠ SEM CABER: o lote espera amanhã 08h" : "") : ""));
  } catch (e3) { L.push("2. Cota: ERRO " + e3.message); }

  /* 3) fila do envio programado */
  try {
    var bruto = PropertiesService.getScriptProperties().getProperty(VOUCHER_LOTE_PROP_FILA);
    var fila = bruto ? JSON.parse(bruto) : { itens: [] };
    var n = (fila.itens || []).length;
    var gat = ScriptApp.getProjectTriggers().filter(function (g) { return g.getHandlerFunction() === VOUCHER_LOTE_HANDLER; }).length;
    L.push("3. Fila do envio programado: " + n + " certificado(s) esperando · gatilho de continuação: " + gat +
      (n && !gat ? "   ⚠ HÁ FILA E NÃO HÁ GATILHO: nada vai sair sozinho" : n && gat ? "   (sai no próximo gatilho: 1 min se parou no tempo, amanhã 08h se parou na cota)" : ""));
  } catch (e4) { L.push("3. Fila: ERRO " + e4.message); }

  /* 4) o histórico de envio dos últimos dias */
  try {
    var sh = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName("Voucher_Historico");
    if (!sh || sh.getLastRow() < 2) { L.push("4. Voucher_Historico: vazio ou inexistente."); }
    else {
      var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), cab = v[0].map(function (c) { return String(c || "").trim().toUpperCase(); });
      var iD = -1, iA = cab.indexOf("ACAO"), iP = cab.indexOf("PROTOCOLO"), iU = cab.indexOf("USUARIO"), iO = cab.indexOf("OBSERVACOES");
      cab.forEach(function (c, i) { if (iD < 0 && /DATA|QUANDO/.test(c)) iD = i; });
      if (iD < 0) iD = 1;
      var corte = Date.now() - DIAS * 86400000, cont = {}, ultimos = [], erros = [];
      for (var i = v.length - 1; i >= 1; i--) {
        var t = ts(v[i][iD]); if (!t || t < corte) continue;
        var a = String(v[i][iA] || "").toUpperCase();
        if (VOUCHER_HIST_ENVIO_ACOES.indexOf(a) === -1) continue;
        cont[a] = (cont[a] || 0) + 1;
        var linha = Utilities.formatDate(new Date(t), tz, "dd/MM HH:mm") + " · " + a + " · " + String(v[i][iP] || "") + " · " + String(v[i][iU] || "").replace(/[^@]*@.*/, "***") +
                    (iO > -1 && v[i][iO] ? " · " + mascara(String(v[i][iO])).slice(0, 110) : "");
        if (a === "EMAIL_ERRO" && erros.length < 6) erros.push(linha);
        if (a !== "EMAIL_ERRO" && ultimos.length < 6) ultimos.push(linha);
      }
      L.push("4. Voucher_Historico, últimos " + DIAS + " dias, por ação: " + (Object.keys(cont).length ? Object.keys(cont).sort().map(function (k) { return k + " " + cont[k]; }).join(" · ") : "NENHUM registro de envio"));
      if (ultimos.length) { L.push("   Últimos envios registrados:"); ultimos.forEach(function (x) { L.push("   • " + x); }); }
      if (erros.length) { L.push("   ⚠ Erros registrados:"); erros.forEach(function (x) { L.push("   • " + x); }); }
    }
  } catch (e5) { L.push("4. Histórico: ERRO " + e5.message); }

  L.push("5. Leitura: (a) se o leitor não responde, é ele; (b) se há fila sem gatilho, o gatilho morreu; (c) se a cota não cabe, espera amanhã 08h; (d) se o histórico tem EMAIL_SAIU mas não há o e-mail em nenhuma caixa,");
  L.push("   o problema é depois do envio (leitor/Gmail); (e) se não há NENHUM registro e a tela disse 'enviado', o registro não foi gravado — me mande este Registro inteiro.");
  Logger.log(L.join("\n"));
}
