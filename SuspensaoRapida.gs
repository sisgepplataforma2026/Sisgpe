/**
 * SUSPENDER ACESSO RÁPIDO (04/12/2026) — Configurações › Visão geral.
 * Pedido do usuário: inativar e derrubar a sessão de alguém SEM depender da lista de Usuários e acesso (que travava em produção) e sem
 * entrar no editor. Código NOVO: não altera nenhuma função existente; reaproveita acessoAlternarUsuarioComSessao (AcessoSessoes.gs), que
 * marca STATUS = INATIVO, derruba as sessões abertas e recusa inativar o próprio administrador logado.
 * Duas etapas, as duas só para administrador logado: (1) buscar pelo nome e mostrar quem foi achado; (2) confirmar o login achado.
 */

/** Acha UMA pessoa pelo nome, login ou e-mail. Zero ou mais de uma → não escolhe por ninguém. */
function acessoSuspenderBuscar(nome, tokenSessao) {
  exigirSessaoDocumentos_(tokenSessao, true);
  var alvo = suspensaoNorm_(nome);
  if (!alvo) return { ok: false, mensagem: "Digite o nome, o login ou o e-mail." };
  var r = suspensaoLocalizar_([String(nome)]);
  if (r.achados.length === 1) return suspensaoRapidaResumo_(r.achados[0]);
  if (!r.aba) return { ok: false, mensagem: (r.problemas[0] || "Aba de usuários não encontrada.") };
  // Sem casamento exato: tenta "contém" no nome, só aceita se der exatamente uma pessoa.
  var dados = r.aba.getDataRange().getValues(), c = r.col, parecidos = [];
  for (var i = 1; i < dados.length; i++) {
    var nm = c.nome >= 0 ? suspensaoNorm_(dados[i][c.nome]) : "";
    if (nm && nm.indexOf(alvo) > -1) {
      parecidos.push({ usuario: String(dados[i][c.usuario]).trim().toLowerCase(), nome: String(dados[i][c.nome] || "").trim(),
        email: c.email >= 0 ? String(dados[i][c.email] || "").trim() : "", status: String(dados[i][c.status] || "").trim() });
    }
  }
  if (parecidos.length === 1) return suspensaoRapidaResumo_(parecidos[0]);
  if (parecidos.length > 1) {
    return { ok: false, mensagem: "Mais de uma pessoa casa com \"" + nome + "\": " + parecidos.map(function (p) { return (p.nome || p.usuario) + " (" + p.usuario + ")"; }).join("; ") + ". Digite o login exato." };
  }
  return { ok: false, mensagem: "Ninguém encontrado com \"" + nome + "\"." };
}

function suspensaoRapidaResumo_(p) {
  return { ok: true, usuario: p.usuario, nome: p.nome || p.usuario, email: p.email || "", status: p.status || "", jaInativo: String(p.status || "").toUpperCase() !== "ATIVO" };
}

/** Inativa o login achado e derruba as sessões. A trava de "não inativar a si mesmo" vem de acessoAlternarUsuario. */
function acessoSuspenderConfirmar(usuario, tokenSessao) {
  exigirSessaoDocumentos_(tokenSessao, true);
  var login = String(usuario || "").trim().toLowerCase();
  if (!login) return { ok: false, mensagem: "Login não informado." };
  return acessoAlternarUsuarioComSessao(login, false, tokenSessao);
}
