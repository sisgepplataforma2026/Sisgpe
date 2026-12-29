/**
 * PEDIDO POR E-MAIL · ARQUIVAR PEDIDOS DE SEMESTRES PASSADOS (18/12/2026)
 *
 * Usuário: "5- ok e colocar um check para arquivar". Lista os pedidos ainda abertos na Entrada que são de um semestre
 * que já passou (o semestre do pedido é anterior aos semestres abertos) ou que não dizem o semestre e chegaram há mais
 * de 120 dias. Cada um com a sua caixinha: só o que a pessoa marcar é arquivado.
 *
 * Arquivar = sair da Entrada: CONCLUIDO, ação ARQUIVADO_SEMESTRE_PASSADO, com quem e quando, e uma linha na auditoria.
 * Nenhum e-mail é enviado e nada é apagado (a linha continua na planilha). Se a pessoa escrever de novo, volta como
 * mensagem nova, como qualquer pedido concluído.
 *
 * Código novo; não altera nenhuma função existente.
 */
var VPAR_ACAO = "ARQUIVADO_SEMESTRE_PASSADO";
var VPAR_DIAS_SEM_SEMESTRE = 120;

function vparPeriodoNum_(p) {
  var m = String(p || "").match(/^(20\d{2})(?:\/([12]))?$/);
  return m ? Number(m[1]) * 10 + (m[2] ? Number(m[2]) : 2) : 0;   // ano sem semestre conta como o fim do ano
}

function vparArquivaveis_(agora) {
  agora = agora || new Date();
  var abertos = vpePeriodosAbertos_(agora).map(vparPeriodoNum_).filter(Boolean);
  var menorAberto = abertos.length ? Math.min.apply(null, abertos) : 0;
  var limite = agora.getTime() - VPAR_DIAS_SEM_SEMESTRE * 86400000;
  var estados = ["PRONTO", "FALTA_DOC", "NAO_ENCONTRADO", "PRECISA_VOCE", "AGUARDANDO"];
  return vpeLinhas_().filter(function (r) {
    return estados.indexOf(String(r.ESTADO)) > -1;
  }).map(function (r) {
    var d = vpeJson_(r.DADOS_JSON, {}) || {}, c = d.campos || {};
    function v(k) { return c[k] ? String(c[k].valor || "").trim() : ""; }
    var per = typeof vpePeriodo_ === "function" ? String(vpePeriodo_(v("periodo")) || "") : v("periodo");
    var n = vparPeriodoNum_(per), rec = new Date(r.RECEBIDO_EM || 0).getTime() || 0;
    var motivo = n && menorAberto && n < menorAberto ? "semestre " + per + " já passou"
      : (!n && rec && rec < limite ? "sem semestre, chegou há mais de " + VPAR_DIAS_SEM_SEMESTRE + " dias" : "");
    if (!motivo) return null;
    return { id: String(r.ID_PEDIDO), nome: v("nome") || String(r.REMETENTE_NOME || ""), email: String(r.REMETENTE_EMAIL || ""),
      beneficiario: v("nomeBeneficiario"), periodo: per, motivo: motivo, estado: String(r.ESTADO),
      recebido: rec ? Utilities.formatDate(new Date(rec), "America/Sao_Paulo", "dd/MM/yyyy") : "", assunto: String(r.ASSUNTO || "") };
  }).filter(Boolean).sort(function (a, b) { return a.recebido < b.recebido ? -1 : 1; });
}

/** A tela: os pedidos que podem ser arquivados (nada muda). */
function voucherPedidosArquivaveis(tokenSessao) {
  try {
    exigirModulo_(tokenSessao, "beneficios", false);
    return { ok: true, itens: vparArquivaveis_(), abertos: vpePeriodosAbertos_() };
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}

/** Arquiva só os marcados — e só se continuam na lista (abertos e de semestre passado). Nada é enviado. */
function voucherPedidosArquivar(ids, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    ids = (ids || []).map(String);
    if (!ids.length) return { ok: false, mensagem: "Marque ao menos um pedido." };
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var podem = {};
      vparArquivaveis_().forEach(function (x) { podem[x.id] = x; });
      var n = 0, fora = 0;
      vpeLinhas_().forEach(function (r) {
        var id = String(r.ID_PEDIDO);
        if (ids.indexOf(id) === -1) return;
        if (!podem[id]) { fora++; return; }
        r.ESTADO = VPE_ESTADOS.CONCLUIDO;
        r.ACAO = VPAR_ACAO;
        r.DECIDIDO_POR = (sessao && (sessao.email || sessao.usuario)) || "";
        r.DECIDIDO_EM = new Date();
        r.ATUALIZADO_EM = new Date();
        vpeGravar_(r);
        vpeAuditar_("ARQUIVADO_SEMESTRE_PASSADO", r, "Arquivado na Entrada (" + podem[id].motivo + "). Nenhum e-mail enviado.", sessao);
        n++;
      });
      return { ok: true, arquivados: n, fora: fora,
        mensagem: n + " pedido(s) arquivado(s)." + (fora ? " " + fora + " não estava(m) mais na lista e ficou(aram) como estava(m)." : "") };
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}
