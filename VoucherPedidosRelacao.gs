/**
 * VOUCHER POR E-MAIL — RELAÇÃO NOMINAL + LOTE (17/12/2026, desenho aprovado: "sim")
 *
 * O usuário: "ele não poderia relacionar todas as solicitações de forma nominal"; "faz a relação de todas as
 * solicitações que ainda não foram realizadas?"; "ele faz o mesmo fluxo para emissão?" — e as 5 melhorias
 * aceitas: (1) parado há X dias, mais antigo primeiro; (2) lembrete de documento em lote; (3) "já enviado"
 * reenvia o certificado que existe; (4) nome diferente da certidão; (5) sindicalizando (ficha anexa).
 *
 * NADA SAI SOZINHO: cada lote é um clique da pessoa, sobre a lista que ela conferiu. O lote usa as MESMAS
 * portas de sempre — voucherPedidosSalvarAprovar (emissão), voucherEnviarPorEmail / voucherEnviarFamiliaPorEmail
 * (envio), voucherPedidosResponder (pedido de documento). Código novo; nenhuma função existente foi alterada.
 */

var VPR_DIAS_PARADO = 5;

function vprNorm_(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase()
    .replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Nome da certidão que CONTÉM o nome lido e é mais completo (ex.: "KETHLEEN …" × "SARA KETHLEEN …"). */
function vprNomeCertidao_(nomeLido, anexos) {
  var lido = vprNorm_(nomeLido);
  if (!lido) return "";
  var partes = lido.split(" ");
  var achado = "";
  (anexos || []).forEach(function (a) {
    if (achado || !/CERTIDAO_NASC/.test(String(a.tipo || ""))) return;
    var cert = vprNorm_(a.nomePessoa);
    if (!cert || cert === lido) return;
    var pc = cert.split(" ");
    var todas = partes.every(function (p) { return pc.indexOf(p) > -1; });
    if (todas && pc.length > partes.length) achado = String(a.nomePessoa).trim().toUpperCase();
  });
  return achado;
}

function voucherPedidosRelacao(caixa, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    /* 21/12/2026 (usuário): "se for emitido tem que sair de todas as abas que informa que ele precisa ser emitido" */
    try { vpfpFecharJaEmitidos_(sessao); } catch (eJ) { Logger.log("vpfpFecharJaEmitidos_: " + eJ.message); }
    var permitidas = vpeCaixasDoUsuario_(sessao);
    var alvo = caixa && permitidas.indexOf(caixa) > -1 ? caixa : permitidas[0];
    var envios = vpePonteId_() ? vpeEnviosPorConversa_() : {};
    var agora = Date.now(), DIA = 86400000;

    /* vouchers já emitidos, por CPF — uma leitura só (item 3) */
    var emitidos = {};
    try {
      /* os certificados de verdade estão na planilha de PRODUÇÃO — a homologação só LÊ de lá, para o cruzamento
         bater com o que já foi emitido (17/12/2026: na homologação o cruzamento não achava nada) */
      var idEmit = PLANILHA_ID;
      try { idEmit = getPlanilhaId("producao") || PLANILHA_ID; } catch (eP) { }
      var sh = SpreadsheetApp.openById(idEmit).getSheetByName(VOUCHER_ABA_SOLICITACOES);
      if (sh && sh.getLastRow() > 1) {
        var t = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
        var cab = t[0].map(function (c) { return String(c || "").trim(); });
        var ic = function (n) { return cab.indexOf(n); };
        for (var l = 1; l < t.length; l++) {
          var cpfE = vpfpCpf11_(t[l][ic("CPF_SOLICITANTE")]);   // número na planilha: CPF com zero na frente (22/12/2026)
          if (cpfE.length !== 11) continue;
          var st = String(t[l][ic("STATUS_SOLICITACAO")] || "").toUpperCase();
          if (!/EMIT/.test(st)) continue;
          var de = t[l][ic("DATA_EMISSAO")];
          (emitidos[cpfE] = emitidos[cpfE] || []).push({
            protocolo: String(t[l][ic("NUMERO_PROTOCOLO")] || ""),
            benef: vprNorm_(t[l][ic("NOME_BENEFICIARIO")] || t[l][ic("NOME_SOLICITANTE")]),
            periodo: voucherPeriodoTexto_(t[l][ic("PERIODO_REFERENCIA")]),
            emitidoEm: de instanceof Date ? Utilities.formatDate(de, "America/Sao_Paulo", "dd/MM/yyyy") : String(de || "").slice(0, 10)
          });
        }
      }
    } catch (eE) { Logger.log("relacao/emitidos: " + eE.message); }

    var itens = [], abertos = vpePeriodosAbertos_();
    vpeLinhas_().forEach(function (r) {
      if (String(r.CAIXA || "") !== alvo) return;
      var e = String(r.ESTADO || "");
      if (e === VPE_ESTADOS.IGNORADO) return;
      var it = vpeResumoItem_(r, envios);
      var d = vpeJson_(r.DADOS_JSON, {}), c = d.campos || {};
      var v = function (k) { return c[k] ? String(c[k].valor || "") : ""; };
      var ext = d.extracao || {};
      var cpf = vpfpCpf11_(v("cpf"));
      var ultimo = Math.max(r.RECEBIDO_EM ? new Date(r.RECEBIDO_EM).getTime() : 0, r.DECIDIDO_EM ? new Date(r.DECIDIDO_EM).getTime() : 0);
      it.pendente = e !== VPE_ESTADOS.CONCLUIDO && e !== VPE_ESTADOS.EMITIDO;
      it.diasParado = ultimo ? Math.floor((agora - ultimo) / DIA) : 0;
      it.ultimoTs = ultimo;
      it.associadoNome = d.associado && d.associado.nome || "";
      it.nomeBenef = v("nomeBeneficiario") || v("nome");
      it.tipoBenef = v("tipoBeneficiario") || "TITULAR";
      it.ordemFilho = v("ordemFilho");
      it.filiado = !!(d.associado && d.associado.filiado !== false && d.associado.nome) || !!r.ASSOCIADO_CONFIRMADO_POR;
      it.instituicao = v("instituicao");
      it.instDoTitular = /^a mesma escola do titular$/.test((c.instituicao && c.instituicao.origem) || "");
      it.pedidoDocEm = /COMPLEMENTO/.test(String(r.ACAO || "")) && r.DECIDIDO_EM
        ? Utilities.formatDate(new Date(r.DECIDIDO_EM), "America/Sao_Paulo", "dd/MM") : "";
      it.pedidoDocTs = /COMPLEMENTO/.test(String(r.ACAO || "")) && r.DECIDIDO_EM ? new Date(r.DECIDIDO_EM).getTime() : 0;
      it.textoFalta = String(r.RESPOSTA_SUGERIDA || "");
      /* (4) nome diferente da certidão */
      it.nomeCertidao = vprNomeCertidao_(it.nomeBenef, ext.anexos);
      /* (5) sindicalizando: ficha de sindicalização junto do pedido */
      var sinal = (String(r.ASSUNTO || "") + " " + (ext.anexos || []).map(function (a) { return (a.tipo || "") + " " + (a.nome || ""); }).join(" "));
      it.sindicalizando = it.pendente && !(d.associado && d.associado.filiado) && !r.ASSOCIADO_CONFIRMADO_POR && /SINDICALIZ|FILIA|FICHA/i.test(vprNorm_(sinal));
      /* (3) já tem voucher para este beneficiário e semestre */
      /* 17/12/2026 (usuário: "tem que cruzar com os certificados já emitidos, pois tem emitidos e está na relação"):
         cruza por CPF + beneficiário. Sem semestre no pedido, vale qualquer semestre em aberto; o nome bate por
         todas as palavras do mais curto (acento e ordem não importam). Achou: o pedido sai dos pendentes. */
      it.jaEmitido = null;
      if (it.pendente && cpf.length === 11 && emitidos[cpf]) {
        var nb = vprNorm_(it.tipoBenef === "TITULAR" ? (v("nome") || it.nomeBenef) : it.nomeBenef), per = v("periodo");
        var mesmo = function (x) {
          if (!nb || !x.benef) return false;
          var a1 = nb.split(" "), b1 = x.benef.split(" "), curto = a1.length <= b1.length ? a1 : b1, longo = curto === a1 ? b1 : a1;
          return curto.filter(function (w) { return w.length > 2; }).every(function (w) { return longo.indexOf(w) > -1; });
        };
        var m = emitidos[cpf].filter(function (x) {
          return (per ? x.periodo === per : abertos.indexOf(x.periodo) > -1) && mesmo(x);
        })[0];
        if (m) { it.jaEmitido = m; it.jaAtendido = true; }
      }
      itens.push(it);
    });
    /* medidor do robô (nível 3, só mede): dos últimos 50 aprovados, quantos saíram sem correção de quem conferiu */
    var dec = vpeLinhas_().filter(function (r) { return String(r.CAIXA || "") === alvo && r.PROTOCOLO && r.DECIDIDO_EM; })
      .sort(function (a, b) { return new Date(b.DECIDIDO_EM) - new Date(a.DECIDIDO_EM); }).slice(0, 50);
    var acerto = { total: dec.length, semCorrecao: dec.filter(function (r) {
      var mudou = (vpeJson_(r.CORRECOES_JSON, []) || []).some(function (x) {
        return (x.acrescentados || []).length || (x.retirados || []).length || x.textoMudou; });
      var ed = (vpeJson_(r.DADOS_JSON, {}) || {}).editados || {};
      return !mudou && !Object.keys(ed).length; }).length };
    /* (1) o mais antigo (parado há mais tempo) primeiro */
    itens.sort(function (a, b) { return (a.ultimoTs || 0) - (b.ultimoTs || 0); });
    return { ok: true, caixa: alvo, itens: itens, diasParado: VPR_DIAS_PARADO, acerto: acerto, periodosAbertos: abertos };
  } catch (e) {
    return { ok: false, mensagem: e.message, itens: [] };
  }
}

/** UMA pessoa do lote de prontos: aprova cada pedido dela (mesma emissão de sempre) e envia tudo num e-mail só. */
function voucherPedidosLoteAprovarPessoa(ids, opcoes, tokenSessao) {
  opcoes = opcoes || {};
  var res = { ok: false, protocolos: [], falhas: [], mensagem: "" };
  try {
    exigirModulo_(tokenSessao, "beneficios", false);
    (Array.isArray(ids) ? ids : []).forEach(function (id) {
      var reg = vpeAcharPorId_(id);
      if (!reg || reg.ESTADO !== VPE_ESTADOS.PRONTO) { res.falhas.push(id + ": não está pronto"); return; }
      var r = voucherPedidosSalvarAprovar(id, {}, {}, tokenSessao);
      if (r && r.ok && r.protocolo) res.protocolos.push(r.protocolo);
      else res.falhas.push((reg.REMETENTE_NOME || id) + ": " + ((r && r.mensagem) || "não aprovou"));
    });
    if (!res.protocolos.length) { res.mensagem = res.falhas.join(" | ") || "Nada para aprovar."; return res; }
    var op = { enviarInstituicao: !!opcoes.enviarInstituicao };
    var env = res.protocolos.length === 1
      ? voucherEnviarPorEmail(res.protocolos[0], op, tokenSessao)
      : voucherEnviarFamiliaPorEmail(res.protocolos, op, tokenSessao);
    if (!env || !env.ok) { res.mensagem = "Gerado(s) " + res.protocolos.join(", ") + ", mas o e-mail não saiu: " + ((env && env.mensagem) || ""); return res; }
    try { voucherPedidosConcluirEnviados(tokenSessao); } catch (eC) { }
    res.ok = true;
    res.mensagem = res.protocolos.join(", ") + " enviado(s)." + (res.falhas.length ? " Não: " + res.falhas.join(" | ") : "");
    return res;
  } catch (e) {
    res.mensagem = e.message;
    return res;
  }
}

/** Pedir o que falta / lembrete, em lote: cada um com o próprio texto (o mesmo que a tela sugere). */
function voucherPedidosLotePedirFalta(ids, lembrete, tokenSessao) {
  var feitos = 0, falhas = [];
  try {
    exigirModulo_(tokenSessao, "beneficios", false);
    (Array.isArray(ids) ? ids : []).forEach(function (id) {
      var reg = vpeAcharPorId_(id);
      if (!reg) { falhas.push(id + ": não encontrado"); return; }
      var txt = String(reg.RESPOSTA_SUGERIDA || "").trim();
      if (txt.length < 20) { falhas.push((reg.REMETENTE_NOME || id) + ": sem texto sugerido"); return; }
      if (lembrete) txt = "Retomando o seu pedido de voucher: ainda não recebemos o que falta para emitir o certificado.\n\n" + txt;
      var r = voucherPedidosResponder(id, "COMPLEMENTO", txt, { lote: true, lembrete: !!lembrete }, tokenSessao);
      if (r && r.ok) feitos++; else falhas.push((reg.REMETENTE_NOME || id) + ": " + ((r && r.mensagem) || "falhou"));
    });
  } catch (e) { falhas.push(e.message); }
  return { ok: feitos > 0, feitos: feitos, falhas: falhas,
    mensagem: feitos + " pedido(s) de documento na fila da Secretaria (saem em até 15 min)." + (falhas.length ? " Não: " + falhas.join(" | ") : "") };
}

/** (3) Pedido de quem JÁ tem o certificado: reenvia o que existe e conclui o pedido. */
function voucherPedidosReenviarExistente(id, protocolo, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    var reg = vpeExigirPedido_(id, sessao);
    var env = voucherEnviarPorEmail(protocolo, {}, tokenSessao);
    if (!env || !env.ok) return { ok: false, mensagem: (env && env.mensagem) || "Não foi possível reenviar." };
    var quem = sessao.email || sessao.usuario || "";
    reg.ESTADO = VPE_ESTADOS.CONCLUIDO; reg.ACAO = "REENVIO_EXISTENTE"; reg.PROTOCOLO = protocolo;
    reg.DECIDIDO_POR = quem; reg.DECIDIDO_EM = new Date(); reg.ATUALIZADO_EM = new Date();
    vpeGravar_(reg);
    vpeAuditar_("REENVIO_EXISTENTE", reg, "Já tinha o certificado " + protocolo + " — reenviado", sessao);
    return { ok: true, mensagem: "Certificado " + protocolo + " reenviado." };
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}

/** A tela da Relação nominal vem SOB DEMANDA (só quando a aba é aberta): não pesa no carregamento do SISGEP.
    A página principal já está no patamar de peso (t45); este é o caminho que não o aumenta. */
function voucherPedidosRelacaoTela(tokenSessao) {
  exigirModulo_(tokenSessao, "beneficios", false);
  return HtmlService.createHtmlOutputFromFile("VoucherPedidosRelacaoUI").getContent();
}
