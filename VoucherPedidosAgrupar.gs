// ============================================================================
// ARQUIVO: VoucherPedidosAgrupar.gs
// AVISOS DO PAINEL "1 · ENTRADA" (Pedidos de voucher por e-mail) — 09/12/2026.
//
// Pedido do usuário (desenho aprovado em 09/12/2026): o painel junta numa linha
// só os e-mails do MESMO aluno no mesmo semestre (o aluno às vezes encaminha
// vários) e avisa, antes de abrir, quando a pessoa JÁ TEM voucher no semestre.
//
// RECURSO NOVO, SÓ LEITURA. Não altera nenhuma função existente: lê as linhas
// do painel (vpeLinhas_) e a planilha de solicitações, e devolve um mapa
// pedido → { chave, jaTem }. Quem barra de verdade ao emitir continua sendo a
// trava de duplicidade de voucherCriarSolicitacao (VoucherPeriodo.gs); o aviso
// só poupa a Marcela de abrir um pedido repetido.
//
// A CHAVE DO GRUPO é a da própria trava: CPF do titular + beneficiário +
// semestre (voucherPeriodoChavePessoa_). Sem CPF ou sem semestre lido, o
// pedido NÃO é agrupado — nunca se junta por palpite.
// ============================================================================

function vpaChaveGrupo_(campos) {
  function v(k) { return campos && campos[k] ? String(campos[k].valor || "").trim() : ""; }
  var cpf = v("cpf").replace(/\D/g, "");
  var periodo = v("periodo");
  if (cpf.length < 11 || !periodo) return "";
  var tipo = v("tipoBeneficiario") || "TITULAR";
  var benef = tipo === "TITULAR" ? v("nome") : v("nomeBeneficiario");
  if (tipo !== "TITULAR" && !benef) return "";
  return voucherPeriodoChavePessoa_(cpf, benef) + "|" + periodo;
}

/**
 * @return {{ok, avisos: Object<string,{chave:string, jaTem:?{protocolo,status,periodo,data}}>}}
 */
function voucherPedidosAvisos(caixa, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    var permitidas = vpeCaixasDoUsuario_(sessao);
    var alvo = caixa && permitidas.indexOf(caixa) > -1 ? caixa : permitidas[0];
    var avisos = {};

    var sh = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName(VOUCHER_ABA_SOLICITACOES);
    var pessoasComBolsa = {};
    if (sh && sh.getLastRow() > 1) {
      var tudo = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
      var cab = tudo[0].map(function (c) { return String(c || "").trim(); });
      var iCpf = cab.indexOf("CPF_SOLICITANTE"), iBen = cab.indexOf("NOME_BENEFICIARIO"), iNom = cab.indexOf("NOME_SOLICITANTE");
      for (var l = 1; l < tudo.length; l++) {
        var k = voucherPeriodoChavePessoa_(tudo[l][iCpf], (iBen > -1 && tudo[l][iBen]) || tudo[l][iNom]);
        if (k.indexOf("|") !== 0) pessoasComBolsa[k] = true;
      }
    }

    var cacheHist = {};
    vpeLinhas_().forEach(function (r) {
      if (String(r.CAIXA || "") !== alvo) return;
      var e = String(r.ESTADO || "");
      if (e === VPE_ESTADOS.IGNORADO) return;
      var d = vpeJson_(r.DADOS_JSON, {}) || {};
      var c = d.campos || {};
      var chave = vpaChaveGrupo_(c);
      var item = { chave: chave, jaTem: null };
      /* "Já tem voucher" só para o que ainda espera conferência: pedido já
         emitido ou concluído JÁ É o voucher. */
      if (chave && e !== VPE_ESTADOS.EMITIDO && e !== VPE_ESTADOS.CONCLUIDO) {
        function v(k) { return c[k] ? String(c[k].valor || "").trim() : ""; }
        var tipo = v("tipoBeneficiario") || "TITULAR";
        var benef = tipo === "TITULAR" ? v("nome") : v("nomeBeneficiario");
        var pessoa = voucherPeriodoChavePessoa_(v("cpf"), benef);
        if (pessoasComBolsa[pessoa]) {
          var ck = chave + "|" + String(r.PROTOCOLO || "");
          if (!(ck in cacheHist)) {
            var h = voucherPeriodoHistorico_({
              cpf: v("cpf"), nome: v("nome"), beneficiario: benef,
              modalidade: v("modalidade"), curso: v("curso"),
              regime: v("regime") || "SEMESTRAL", periodo: v("periodo"),
              protocoloAtual: String(r.PROTOCOLO || "")
            }, sh);
            cacheHist[ck] = h && h.bloqueado && h.bloqueio ? {
              protocolo: h.bloqueio.protocolo, status: h.bloqueio.status,
              periodo: h.bloqueio.periodo, data: h.bloqueio.data
            } : null;
          }
          item.jaTem = cacheHist[ck];
        }
      }
      avisos[String(r.ID_PEDIDO)] = item;
    });
    return { ok: true, avisos: avisos };
  } catch (e) {
    return { ok: false, mensagem: e.message, avisos: {} };
  }
}
