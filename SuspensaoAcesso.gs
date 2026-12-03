/* ═══════════════════════════════════════════════════════════════════════
   SUSPENSÃO DE ACESSO — ARQUIVO NOVO (03/12/2026). NÃO altera nenhuma função existente.

   Pedido do usuário: "inative os 2 usuários até eu liberar novamente" e "se estiver acessando, derruba a sessão".
   Como usar (no editor do Apps Script, na produção, botão Executar):
     1) suspenderAcessoSimular()  → só MOSTRA quem seria atingido (nada é gravado). Conferir no Registro de execução.
     2) suspenderAcessoAplicar()  → STATUS vira INATIVO e as sessões abertas dos dois são apagadas.
     3) suspenderAcessoDesfazer() → STATUS volta a ATIVO (quando o usuário mandar liberar).
   Quem é achado: por USUARIO, EMAIL ou NOME (sem acento, sem diferença de maiúscula). Se um nome casar com ZERO
   ou com MAIS DE UMA linha, NADA é gravado — melhor parar do que derrubar a pessoa errada.
   Trava: só roda quando quem executa é o DONO do projeto (editor). Pela tela do sistema (google.script.run) recusa.
   Cada execução fica no Registro de execução (Logger).
   ═══════════════════════════════════════════════════════════════════════ */

var SUSPENSAO_ALVOS = ["Marcélia Gomes", "Josimar"];

function suspensaoNorm_(t) {
  return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function suspensaoDonoOk_() {
  var ativo = "", dono = "";
  try { ativo = String(Session.getActiveUser().getEmail() || "").toLowerCase(); } catch (e) {}
  try { dono = String(Session.getEffectiveUser().getEmail() || "").toLowerCase(); } catch (e2) {}
  return !!ativo && !!dono && ativo === dono;
}

/** Acha as linhas da aba de usuários. Devolve { ok, achados:[{alvo,linha,usuario,email,nome,status}], problemas:[] }. */
function suspensaoLocalizar_(alvos) {
  var aba = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName(ABA_USUARIOS_LOGIN);
  if (!aba) return { ok: false, achados: [], problemas: ["Aba de usuários não encontrada."], aba: null, col: {} };
  var dados = aba.getDataRange().getValues();
  var cab = dados[0].map(function (h) { return String(h || "").trim().toUpperCase(); });
  var col = { usuario: cab.indexOf("USUARIO"), email: cab.indexOf("EMAIL"), nome: cab.indexOf("NOME"), status: cab.indexOf("STATUS") };
  if (col.usuario < 0 || col.status < 0) return { ok: false, achados: [], problemas: ["Colunas USUARIO/STATUS não encontradas."], aba: aba, col: col };
  var achados = [], problemas = [];
  alvos.forEach(function (alvo) {
    var n = suspensaoNorm_(alvo), casou = [];
    for (var i = 1; i < dados.length; i++) {
      var u = suspensaoNorm_(dados[i][col.usuario]);
      var e = col.email >= 0 ? suspensaoNorm_(dados[i][col.email]) : "";
      var nm = col.nome >= 0 ? suspensaoNorm_(dados[i][col.nome]) : "";
      if (n && (n === u || n === e || n === nm)) {
        casou.push({ alvo: alvo, linha: i + 1, usuario: String(dados[i][col.usuario]).trim().toLowerCase(),
          email: e, nome: String(dados[i][col.nome] || "").trim(), status: String(dados[i][col.status] || "").trim() });
      }
    }
    if (casou.length === 1) achados.push(casou[0]);
    else problemas.push('"' + alvo + '": ' + (casou.length ? casou.length + " linhas casam (ambíguo)" : "nenhuma linha casa"));
  });
  return { ok: problemas.length === 0, achados: achados, problemas: problemas, aba: aba, col: col };
}

/** Apaga as sessões abertas (cache + propriedades) dos logins dados. Devolve quantas. */
function suspensaoApagarSessoes_(achados, simular) {
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var todas = props.getProperties(), prefixo = SESSAO_CONFIG.CHAVE_CACHE_SESSAO, n = 0;
  var logins = {}, emails = {};
  achados.forEach(function (a) { logins[a.usuario] = true; if (a.email) emails[a.email] = true; });
  Object.keys(todas).forEach(function (chave) {
    if (chave.indexOf(prefixo) !== 0) return;
    var s; try { s = JSON.parse(todas[chave]); } catch (e) { return; }
    if (logins[String(s.usuario || "").toLowerCase()] || emails[String(s.email || "").toLowerCase()]) {
      n++;
      if (!simular) { props.deleteProperty(chave); try { cache.remove(chave); } catch (e2) {} }
    }
  });
  return n;
}

function suspensaoRodar_(modo) {
  if (!suspensaoDonoOk_()) { Logger.log("RECUSADO: só o dono do projeto, pelo editor, pode rodar isto."); return { ok: false, mensagem: "Sem permissão: só o administrador dono do projeto, pelo editor, pode executar." }; }
  var r = suspensaoLocalizar_(SUSPENSAO_ALVOS);
  if (!r.ok) { Logger.log("NADA FOI GRAVADO. " + r.problemas.join(" | ")); return { ok: false, problemas: r.problemas }; }
  var linhas = r.achados.map(function (a) { return a.alvo + " → usuário '" + a.usuario + "' (linha " + a.linha + ", nome '" + a.nome + "', status atual " + a.status + ")"; });
  var sessoes = suspensaoApagarSessoes_(r.achados, modo === "simular" || modo === "desfazer");
  if (modo === "aplicar") {
    r.achados.forEach(function (a) { r.aba.getRange(a.linha, r.col.status + 1).setValue("INATIVO"); });
  } else if (modo === "desfazer") {
    r.achados.forEach(function (a) { r.aba.getRange(a.linha, r.col.status + 1).setValue("ATIVO"); });
  }
  var rotulo = modo === "aplicar" ? "APLICADO — status INATIVO; sessões apagadas: " + sessoes
    : modo === "desfazer" ? "DESFEITO — status ATIVO" : "SIMULAÇÃO (nada gravado) — sessões abertas que seriam apagadas: " + sessoes;
  Logger.log(rotulo + "\n" + linhas.join("\n"));
  return { ok: true, modo: modo, sessoes: sessoes, pessoas: linhas };
}

function suspenderAcessoSimular() { return suspensaoRodar_("simular"); }
function suspenderAcessoAplicar() { return suspensaoRodar_("aplicar"); }
function suspenderAcessoDesfazer() { return suspensaoRodar_("desfazer"); }
