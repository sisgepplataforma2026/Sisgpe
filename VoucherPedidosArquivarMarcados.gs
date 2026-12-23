/**
 * PEDIDO POR E-MAIL · CAIXINHA DE ARQUIVAR EM CADA PEDIDO (24/12/2026)
 *
 * Usuário: "na relação nominal ou no e-mail, não tem nenhum botão de arquivar, um check de arquivar mensagem por
 * mensagem" — desenho aprovado em 23/12/2026 (caixinha em cada linha da Entrada e da Lista nominal, barra "Arquivar
 * marcados (N)", confirmação em 2 passos). A tela é VoucherPedidosArquivarMarcadosUI.html.
 *
 * Arquivar = sair da Entrada: CONCLUIDO, ação ARQUIVADO_MANUAL, com quem e quando, e uma linha na auditoria.
 * Nenhum e-mail é enviado e nada é apagado (a linha continua na planilha). Se a pessoa escrever de novo, volta como
 * mensagem nova. Só arquiva pedido que ainda está ABERTO; o que já foi emitido/concluído é deixado como está.
 *
 * Na Lista nominal a linha é de uma PESSOA (vários pedidos): com comPessoa=true, arquivam-se também os outros
 * pedidos abertos da mesma pessoa (mesma chave da tela: CPF inteiro; sem CPF, o e-mail de quem mandou).
 *
 * Código novo; não altera nenhuma função existente (voucherPedidosArquivar, do "Arquivar antigos", segue como está).
 */
var VPAM_ACAO = "ARQUIVADO_MANUAL";
var VPAM_MAX = 300;

function vpamChavePessoa_(r) {
  var d = vpeJson_(r.DADOS_JSON, {}) || {}, c = d.campos || {};
  var cpf = String(c.cpf ? c.cpf.valor || "" : "").replace(/\D/g, "");
  if (cpf.length === 11) return "CPF:" + cpf;
  var m = String(r.REMETENTE_EMAIL || "").toLowerCase();
  return m.indexOf("@") > 0 ? "MAIL:" + m : "";
}

function voucherPedidosArquivarMarcados(ids, comPessoa, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    ids = (ids || []).map(String).filter(Boolean);
    if (!ids.length) return { ok: false, mensagem: "Marque ao menos um pedido." };
    if (ids.length > VPAM_MAX) return { ok: false, mensagem: "Marque no máximo " + VPAM_MAX + " de cada vez." };
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var linhas = vpeLinhas_();
      var chaves = {};
      if (comPessoa) linhas.forEach(function (r) { if (ids.indexOf(String(r.ID_PEDIDO)) > -1) { var k = vpamChavePessoa_(r); if (k) chaves[k] = true; } });
      var n = 0, fora = 0;
      linhas.forEach(function (r) {
        var id = String(r.ID_PEDIDO);
        var marcado = ids.indexOf(id) > -1, daPessoa = comPessoa && chaves[vpamChavePessoa_(r)];
        if (!marcado && !daPessoa) return;
        if (VPFP_ABERTOS.indexOf(String(r.ESTADO)) === -1) { if (marcado) fora++; return; }
        r.ESTADO = VPE_ESTADOS.CONCLUIDO;
        r.ACAO = VPAM_ACAO;
        r.DECIDIDO_POR = (sessao && (sessao.email || sessao.usuario)) || "";
        r.DECIDIDO_EM = new Date();
        r.ATUALIZADO_EM = new Date();
        vpeGravar_(r);
        vpeAuditar_(VPAM_ACAO, r, "Arquivado na Entrada pela caixinha. Nenhum e-mail enviado.", sessao);
        n++;
      });
      return { ok: true, arquivados: n, fora: fora,
        mensagem: n + " pedido(s) arquivado(s)." + (fora ? " " + fora + " já não estava(m) aberto(s) e ficou(aram) como estava(m)." : "") };
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}
