/* ═══════════════════════════════════════════════════════════════════════
   ACESSO · INATIVAR E DESCONECTAR, ESTADO DOS USUÁRIOS (03/12/2026). ARQUIVO NOVO.
   Pedido do usuário: Configurações › Usuários e acesso com Inativar/Reativar no cartão, derrubando a sessão aberta
   ("se estiver acessando, derruba a sessão"), mostrando "inativa desde… por quem" e "online agora".
   NÃO altera acessoAlternarUsuario nem acessoListarUsuarios (REGRA Nº -3): chama as duas como estão e acrescenta por cima.
   Onde guarda o "desde/por quem": Script Properties, chave ACESSO_INAT_<login> (nenhuma aba nova).
   ═══════════════════════════════════════════════════════════════════════ */

var ACESSO_INAT_PREFIXO = "ACESSO_INAT_";

/** Sessões abertas (não vencidas) de cada login: { login: quantidade }. */
function acessoSessoesPorLogin_() {
  var todas = PropertiesService.getScriptProperties().getProperties();
  var agora = new Date().getTime(), prefixo = SESSAO_CONFIG.CHAVE_CACHE_SESSAO, conta = {};
  Object.keys(todas).forEach(function (chave) {
    if (chave.indexOf(prefixo) !== 0) return;
    var s; try { s = JSON.parse(todas[chave]); } catch (e) { return; }
    if (!s || !(Number(s.expiraEm || 0) > agora)) return;
    var login = String(s.usuario || "").trim().toLowerCase();
    if (login) conta[login] = (conta[login] || 0) + 1;
  });
  return conta;
}

/** Lista de usuários da tela: a de sempre + online agora + inativo desde/por quem. */
function acessoListarUsuariosComEstado(tokenSessao) {
  var r = acessoListarUsuarios(tokenSessao);
  if (!r || r.ok !== true) return r;
  var props = PropertiesService.getScriptProperties().getProperties();
  var online = {};
  try { online = acessoSessoesPorLogin_(); } catch (e) { online = {}; }
  r.usuarios.forEach(function (u) {
    var login = String(u.usuario || "").trim().toLowerCase();
    u.sessoesAbertas = online[login] || 0;
    var bruto = props[ACESSO_INAT_PREFIXO + login];
    if (bruto && String(u.status || "").toUpperCase() !== "ATIVO") {
      try { var m = JSON.parse(bruto); u.inativoEm = m.em || ""; u.inativoPor = m.por || ""; } catch (e2) {}
    }
  });
  return r;
}

/** Inativa (e derruba as sessões) ou reativa. A inativação em si é a função de sempre, sem alteração. */
function acessoAlternarUsuarioComSessao(usuario, ativo, tokenSessao) {
  var sessao = exigirSessaoDocumentos_(tokenSessao, true);
  var login = String(usuario || "").trim().toLowerCase();
  var r = acessoAlternarUsuario(usuario, ativo, tokenSessao);
  if (!r || r.ok !== true) return r;
  var props = PropertiesService.getScriptProperties();
  if (ativo === false) {
    var derrubadas = 0;
    try { derrubadas = suspensaoApagarSessoes_([{ usuario: login, email: "" }], false); } catch (e) { Logger.log("[ACESSO] derrubar sessão: " + e); }
    props.setProperty(ACESSO_INAT_PREFIXO + login, JSON.stringify({
      em: Utilities.formatDate(new Date(), "America/Sao_Paulo", "dd/MM/yyyy HH:mm"),
      por: String(sessao.nome || sessao.usuario || "").trim()
    }));
    Logger.log("[ACESSO] sessões derrubadas de " + login + ": " + derrubadas);
    return { ok: true, sessoesDerrubadas: derrubadas, mensagem: derrubadas > 0
      ? "Usuário inativado. Não entra mais e a sessão aberta foi derrubada (" + derrubadas + (derrubadas === 1 ? " sessão)." : " sessões).")
      : "Usuário inativado. Não entra mais (não havia sessão aberta)." };
  }
  props.deleteProperty(ACESSO_INAT_PREFIXO + login);
  return r;
}
