/**
 * VOUCHER POR E-MAIL — NÃO ASSOCIADO COM ENVIO AUTORIZADO (16/12/2026)
 *
 * O usuário: "O que trava o envio é a situação sindical. Se ele for não associado, eu não envio, a não ser
 * que... aí vem a observação: envio autorizado por fulano, ciclano, beltrano". Associado não trava (a
 * observação é opcional); NÃO associado só sai com a autorização escrita — quem autorizou e por quê. Ela fica
 * gravada no pedido (ASSOCIADO_CONFIRMADO_POR), na auditoria e na observação da solicitação.
 *
 * Código novo: chama o que existe (vpeExigirPedido_, vpeReavaliar_, vpeGravar_, vpeAuditar_) sem alterá-lo.
 */
function voucherPedidosAutorizarNaoAssociado(id, texto, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    texto = String(texto || "").replace(/\s+/g, " ").trim();
    if (texto.length < 10) return { ok: false, mensagem: "Escreva a autorização: quem autorizou o envio e por quê." };
    var reg = vpeExigirPedido_(id, sessao);
    if (reg.ESTADO === VPE_ESTADOS.CONCLUIDO || reg.ESTADO === VPE_ESTADOS.EMITIDO)
      return { ok: false, mensagem: "Este pedido já foi emitido ou concluído." };
    var quem = sessao.email || sessao.usuario || "";
    reg.ASSOCIADO_CONFIRMADO_POR = quem + " em " + Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy HH:mm") +
      " — NÃO ASSOCIADO, envio autorizado: " + texto;
    vpeReavaliar_(reg, {}, quem);
    vpeGravar_(reg);
    vpeAuditar_("AUTORIZAR_NAO_ASSOCIADO", reg, "Não associado — envio autorizado: " + texto, sessao);
    return { ok: true };
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}
