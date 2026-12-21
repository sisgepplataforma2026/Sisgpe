/**
 * PEDIDO POR E-MAIL · "SALVAR E APROVAR" COMO NA NOVA SOLICITAÇÃO (15/12/2026).
 * Usuário: "Esse é o padrão que deve sair no email" (o e-mail da Nova solicitação) → desenho
 * docs/mock-email-salvar-aprovar.png → "Sim, pode implementar e publica em produção".
 * Cria a solicitação aprovada e gera o certificado (a MESMA emissão de vpeConferirEmitir_); a tela abre o
 * envio da Nova solicitação (voucherEnviarPorEmail: e-mail novo, assunto nominal, PDF anexo, cópia da
 * instituição). O pedido fica EMITIDO até o envio; voucherPedidosConcluirEnviados o conclui quando o
 * histórico do voucher registra o e-mail. Nada sai sem o clique em Enviar.
 */
var VPSA_ACAO = "EMITIDO_ENVIO_PELA_SOLICITACAO";

function voucherPedidosSalvarAprovar(id, campos, opcoes, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    opcoes = opcoes || {};
    if (opcoes.percentualManual) {   // o percentual alterado à mão só é gravado pela prévia
      var pv = vpePrepararPrevia_(id, campos, opcoes, sessao, tokenSessao);
      if (!pv.ok) return pv;
    }
    var e = vpeConferirEmitir_(id, campos, opcoes, sessao, tokenSessao);
    if (!e.ok) return e;
    var reg = e.reg;
    reg.ESTADO = VPE_ESTADOS.EMITIDO;
    reg.ACAO = VPSA_ACAO;
    reg.DECIDIDO_POR = sessao.email || sessao.usuario || "";
    reg.DECIDIDO_EM = new Date();
    reg.ATUALIZADO_EM = new Date();
    reg.ERRO = "";
    vpeGravar_(reg);
    vpeAuditar_("SALVAR_APROVAR", reg, "Certificado " + e.protocolo + " gerado; envio pela tela da Nova solicitação" +
      (opcoes.forcar ? " — validado com pendência: " + opcoes.justificativa : ""), sessao);
    try { vpfpFecharDaPessoa_(reg, sessao, tokenSessao); } catch (eF) { Logger.log("vpfpFecharDaPessoa_: " + eF.message); }   // 18/12/2026
    return { ok: true, protocolo: e.protocolo,
             mensagem: "Certificado " + e.protocolo + " gerado. Confira os e-mails e clique em Enviar." };
  } catch (x) {
    Logger.log("voucherPedidosSalvarAprovar: " + x.message);
    return { ok: false, mensagem: x.message };
  }
}

/** Conclui o pedido cujo certificado já saiu pela tela de envio (o histórico do voucher registra o e-mail). */
function voucherPedidosConcluirEnviados(tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    var abertos = vpeLinhas_().filter(function (r) {
      return String(r.ESTADO) === VPE_ESTADOS.EMITIDO && String(r.ACAO) === VPSA_ACAO && String(r.PROTOCOLO || "");
    });
    try { vpfpVarrer_(sessao, tokenSessao); } catch (eF) { Logger.log("vpfpVarrer_: " + eF.message); }   // 18/12/2026: outros pedidos de quem já foi atendido
    try { vpfpFecharJaEmitidos_(sessao); } catch (eJ) { Logger.log("vpfpFecharJaEmitidos_: " + eJ.message); }   // 21/12/2026: emitido fora do pedido
    if (!abertos.length) return { ok: true, concluidos: 0 };
    var hist = voucherHistoricoLinhas_(), n = 0;
    abertos.forEach(function (reg) {
      var desde = (new Date(reg.DECIDIDO_EM || 0).getTime() || 0) - 60000;
      var saiu = hist.some(function (h) {
        return String(h.NUMERO_PROTOCOLO) === String(reg.PROTOCOLO) && /^(ENVIO_EMAIL|EMAIL_NA_FILA|EMAIL_SAIU)$/.test(String(h.ACAO)) &&
          (new Date(h.DATA_HORA).getTime() || 0) >= desde;
      });
      if (!saiu) return;
      reg.ESTADO = VPE_ESTADOS.CONCLUIDO;
      reg.ACAO = "CERTIFICADO_ENVIADO_PELA_SOLICITACAO";
      reg.ATUALIZADO_EM = new Date();
      reg.ERRO = "";
      vpeGravar_(reg);
      vpeAuditar_("CONCLUIR_ENVIADO", reg, "Certificado " + reg.PROTOCOLO + " enviado pela tela da Nova solicitação", sessao);
      n++;
    });
    return { ok: true, concluidos: n };
  } catch (x) {
    Logger.log("voucherPedidosConcluirEnviados: " + x.message);
    return { ok: false, mensagem: x.message };
  }
}
