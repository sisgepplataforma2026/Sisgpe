/**
 * PAINEL DA ESCOLA (360) — SÓ LEITURA. Arquivo NOVO (11/12/2026).
 *
 * Pedido do usuário: aproveitar o sistema que está no ar e melhorar. Esta é a
 * primeira melhoria: numa tela só, o que o sistema já sabe de uma escola.
 *
 * REGRA Nº -3: não altera nenhuma função existente. Só LÊ as abas Controle
 * (ofícios), COBRANCA_RELACAO_NOMINAL e Associados. Não emite, não reenvia, não
 * grava, não limpa cache. Ofícios é a operação viva: aqui só se contam linhas.
 *
 * Regra de ouro do painel: número que não dá para conferir NÃO aparece como 0.
 * Cada bloco devolve { ok, ... } ou { ok:false, motivo } e diz de onde veio.
 * Nunca se casa por nome parecido: ofício e cobrança casam por CNPJ (só com 11
 * dígitos ou mais); associado só pela coluna EscolaID, e só se ela existir E
 * tiver sido preenchida.
 */

var ESC360_MAX_RECENTES = 5;

function escolaPainel360(cnpj, escolaId, tokenSessao) {
  exigirModulo_(tokenSessao, "escolas", false);
  var dig = String(cnpj || "").replace(/\D/g, "");
  var id = String(escolaId || "").trim().toUpperCase();
  var ss = SpreadsheetApp.openById(PLANILHA_ID);
  return {
    ok: true,
    cnpjValido: dig.length >= 11,
    oficios: esc360_oficios_(ss, dig),
    cobranca: esc360_cobranca_(ss, dig),
    associados: esc360_associados_(ss, id)
  };
}

function esc360_lerAba_(ss, nome) {
  var sh = ss.getSheetByName(nome);
  if (!sh) return { erro: "A aba '" + nome + "' não existe nesta planilha." };
  if (sh.getLastRow() < 2) return { cab: [], linhas: [] };
  var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var cab = v[0].map(function (c) { return String(c || "").trim(); });
  return { cab: cab, linhas: v.slice(1) };
}

function esc360_data_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), "dd/MM/yyyy");
  return String(v || "");
}

function esc360_oficios_(ss, dig) {
  var fonte = "aba Controle, casando pelo CNPJ";
  if (dig.length < 11) return { ok: false, fonte: fonte, motivo: "Esta escola não tem CNPJ cadastrado; não dá para casar os ofícios sem adivinhar pelo nome." };
  try {
    var aba = esc360_lerAba_(ss, PLANILHA_REGISTRO);
    if (aba.erro) return { ok: false, fonte: fonte, motivo: aba.erro };
    var iCnpj = aba.cab.indexOf("CNPJ");
    if (iCnpj === -1) return { ok: false, fonte: fonte, motivo: "A aba não tem a coluna CNPJ." };
    var col = function (n) { return aba.cab.indexOf(n); };
    var iNum = col("Número do Ofício"), iTipo = col("TIPO"), iData = col("Data envio ofício"), iSt = col("Status");
    var achados = [];
    aba.linhas.forEach(function (l) {
      if (String(l[iCnpj] || "").replace(/\D/g, "") !== dig) return;
      achados.push({
        numero: iNum === -1 ? "" : String(l[iNum] || ""),
        tipo: iTipo === -1 ? "" : String(l[iTipo] || ""),
        data: iData === -1 ? "" : esc360_data_(l[iData]),
        status: iSt === -1 ? "" : String(l[iSt] || "")
      });
    });
    var porTipo = {};
    achados.forEach(function (o) { var t = o.tipo || "(sem tipo)"; porTipo[t] = (porTipo[t] || 0) + 1; });
    return { ok: true, fonte: fonte, total: achados.length, porTipo: porTipo,
             recentes: achados.slice(-ESC360_MAX_RECENTES).reverse() };
  } catch (e) {
    return { ok: false, fonte: fonte, motivo: "Falha ao ler: " + e.message };
  }
}

function esc360_cobranca_(ss, dig) {
  var fonte = "aba COBRANCA_RELACAO_NOMINAL, casando pelo CNPJ";
  if (dig.length < 11) return { ok: false, fonte: fonte, motivo: "Esta escola não tem CNPJ cadastrado; não dá para casar a cobrança sem adivinhar pelo nome." };
  try {
    var aba = esc360_lerAba_(ss, ABA_COBRANCA_RELACAO);
    if (aba.erro) return { ok: false, fonte: fonte, motivo: aba.erro };
    var iCnpj = aba.cab.indexOf("ESCOLA_CNPJ"), iSt = aba.cab.indexOf("STATUS"), iComp = aba.cab.indexOf("COMPETENCIA");
    if (iCnpj === -1) return { ok: false, fonte: fonte, motivo: "A aba não tem a coluna ESCOLA_CNPJ." };
    var porStatus = {}, total = 0, comps = [];
    aba.linhas.forEach(function (l) {
      if (String(l[iCnpj] || "").replace(/\D/g, "") !== dig) return;
      total++;
      var s = iSt === -1 ? "(sem status)" : (String(l[iSt] || "").trim() || "(sem status)");
      porStatus[s] = (porStatus[s] || 0) + 1;
      if (iComp !== -1) comps.push(String(l[iComp] || ""));
    });
    return { ok: true, fonte: fonte, total: total, porStatus: porStatus, ultimaCompetencia: comps.length ? comps[comps.length - 1] : "" };
  } catch (e) {
    return { ok: false, fonte: fonte, motivo: "Falha ao ler: " + e.message };
  }
}

function esc360_associados_(ss, id) {
  var fonte = "aba Associados, coluna " + ESC_VINC_COL_DESTINO;
  if (!id) return { ok: false, fonte: fonte, motivo: "Esta escola ainda não tem EscolaID." };
  try {
    var aba = esc360_lerAba_(ss, "Associados");
    if (aba.erro) return { ok: false, fonte: fonte, motivo: aba.erro };
    var iId = aba.cab.indexOf(ESC_VINC_COL_DESTINO);
    if (iId === -1) return { ok: false, fonte: fonte, motivo: "A coluna " + ESC_VINC_COL_DESTINO + " ainda não existe na aba Associados; o painel não adivinha pelo nome." };
    var preenchidas = 0, total = 0;
    aba.linhas.forEach(function (l) {
      var v = String(l[iId] || "").trim().toUpperCase();
      if (v) preenchidas++;
      if (v === id) total++;
    });
    if (!preenchidas) return { ok: false, fonte: fonte, motivo: "A coluna " + ESC_VINC_COL_DESTINO + " existe, mas ainda não foi preenchida; o painel não adivinha pelo nome." };
    return { ok: true, fonte: fonte, total: total };
  } catch (e) {
    return { ok: false, fonte: fonte, motivo: "Falha ao ler: " + e.message };
  }
}
