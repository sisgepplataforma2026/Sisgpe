// ============================================================================
// ARQUIVO: VoucherPedidosMesmaPessoa.gs
// OS DOCUMENTOS QUE A PESSOA MANDOU DEPOIS, EM OUTRO E-MAIL, ENTRAM NO PEDIDO (28/12/2026)
//
// Usuário, 28/12/2026 (caso John Campos): "Mas não vejo, não aparece" → "Pode ajustar". Ele mandou o pedido num e-mail e os documentos em
// outros cinco ("Documento que faltaram", só com a foto). Sem a palavra voucher, esses foram para "Outros" e o pedido ficou "falta documento".
//
// O QUE FAZ, a cada leitura automática (15 min), nos pedidos em aberto:
//  1. RELÊ o pedido quando a conversa dele tem anexo que o pedido ainda não listava (as fotos do iPhone recuperadas pelo leitor);
//  2. JUNTA os anexos dos outros e-mails da mesma pessoa que não viraram pedido: os da Caixa (Outros; Filiação e Contribuições só de e-mail pessoal) e os da ponte
//     que nunca viraram pedido. O anexo aparece com a data do e-mail na frente ("21/12 · foto.jpeg") e conta na conferência.
// QUANDO NÃO JUNTA (na dúvida, não junta — continuam à mão em "outros e-mails da pessoa"): endereço que já pediu para CPFs diferentes (RH da
// escola); endereço de escola cujo nome não é o do titular; e-mail anterior a um voucher já concluído da pessoa; e-mail de antes do semestre.
// Vários pedidos abertos da mesma pessoa: entra no mais recente (VoucherPedidosJuntar.gs já empresta aos outros o que é do titular).
// Não envia, não emite, não move e-mail. Teste: tests/e2e/t397-anexos-iphone-e-mesma-pessoa.js
// ============================================================================
var VPPS_COMECO = Date.now();   // começo da execução: se a leitura da caixa já usou o tempo (o Google corta em 6 min), junta na próxima
var VPPS_MAX = 6, VPPS_LIMITE_MS = 60000, VPPS_ANEXOS_MAX = 12;   // lê até 12 anexos do pedido juntado (o normal, por conversa, é 6)
var VPPS_TIPOS_CAIXA = ["OUTRO", "FILIACAO", "FINANCEIRO", "VOUCHER"];
var VPPS_PESSOAL = /@(gmail|googlemail|icloud|me|mac|hotmail|outlook|live|msn|yahoo|ymail|uol|bol|terra|ig|globo|globomail|proton|protonmail)\./i;

function vppsAbertos_() { return [VPE_ESTADOS.FALTA_DOC, VPE_ESTADOS.PRECISA_VOCE, VPE_ESTADOS.NAO_ENCONTRADO, VPE_ESTADOS.AGUARDANDO]; }
function vppsMail_(r) { return String(r.REMETENTE_EMAIL || "").trim().toLowerCase(); }
function vppsCampo_(r, k) {
  var d = vpeJson_(r.DADOS_JSON, {}) || {}, c = (d.campos || {})[k];
  return c ? String(c.valor || "").trim() : "";
}
function vppsTs_(v) { var t = v ? new Date(v).getTime() : 0; return isNaN(t) ? 0 : t; }

/** Este endereço é de UMA pessoa? (o RH que pede para vários não junta) */
function vppsDeUmaPessoa_(reg, doMesmo) {
  var cpfs = [];
  doMesmo.forEach(function (r) { var c = vpeCpf_(vppsCampo_(r, "cpf")); if (c && cpfs.indexOf(c) === -1) cpfs.push(c); });
  if (cpfs.length > 1) return false;
  if (VPPS_PESSOAL.test(vppsMail_(reg))) return true;
  var nome = vppsCampo_(reg, "nome");
  return !!(nome && reg.REMETENTE_NOME && vpeNomeBate_(nome, reg.REMETENTE_NOME));
}

/** As mensagens com anexo, de outros e-mails da mesma pessoa, que não viraram pedido. */
function vppsMensagensDeFora_(reg, ctx) {
  var mail = vppsMail_(reg);
  var doMesmo = (ctx.pedidos[mail] || []);
  if (mail.indexOf("@") < 1 || !vppsDeUmaPessoa_(reg, doMesmo)) return [];
  var abertos = doMesmo.filter(function (r) { return ctx.abertos.indexOf(String(r.ESTADO)) > -1 || String(r.ESTADO) === VPE_ESTADOS.PRONTO; })
    .sort(function (a, b) { return vppsTs_(b.RECEBIDO_EM) - vppsTs_(a.RECEBIDO_EM) || (String(a.ID_PEDIDO) < String(b.ID_PEDIDO) ? 1 : -1); });
  if (!abertos.length || String(abertos[0].ID_PEDIDO) !== String(reg.ID_PEDIDO)) return [];
  var desde = 0, usados = {};
  doMesmo.forEach(function (r) {
    if ([VPE_ESTADOS.CONCLUIDO, VPE_ESTADOS.EMITIDO].indexOf(String(r.ESTADO)) > -1) desde = Math.max(desde, vppsTs_(r.ATUALIZADO_EM));
    if (String(r.ID_PEDIDO) !== String(reg.ID_PEDIDO)) (vpeJson_(r.ANEXOS_JSON, []) || []).forEach(function (a) { if (a.fora) usados[a.fora.chave] = true; });
  });
  var ini = VPOE_INICIO_SEMESTRE[vppsCampo_(reg, "periodo")] || VPOE_INICIO_SEMESTRE["2027/1"];
  desde = Math.max(desde, vppsTs_(ini));
  var out = [], vistos = {};
  (ctx.outras[mail] || []).forEach(function (row) {
    if (String(row.THREAD_ID) === String(reg.THREAD_ID)) return;
    /* E-mail de escola: filiação e contribuição são trabalho do RH, com ficha de OUTRAS pessoas — não entram no pedido dele. */
    if (/^(FILIACAO|FINANCEIRO)$/.test(String(row.TIPO || "")) && !VPPS_PESSOAL.test(mail)) return;
    var anexos = vpeJson_(row.ANEXOS_JSON, []) || [];
    (vpeJson_(row.MENSAGENS_JSON, []) || []).forEach(function (m) {
      if (vpeEmailDe_(m.de) !== mail || vppsTs_(m.data) <= desde || vistos[m.id]) return;
      var meus = anexos.filter(function (a) { return String(a.msgId) === String(m.id) && a.fileId && !usados[a.msgId + "#" + a.pos]; });
      if (!meus.length) return;
      vistos[m.id] = true;
      out.push({ m: m, anexos: meus.sort(function (x, y) { return Number(x.pos) - Number(y.pos); }), thread: String(row.THREAD_ID) });
    });
  });
  return out.sort(function (a, b) { return vppsTs_(a.m.data) - vppsTs_(b.m.data); });
}

function vppsContexto_() {
  var ctx = { pedidos: {}, outras: {}, entrada: {}, abertos: vppsAbertos_(), lista: vpeLinhas_() }, viraram = {};
  ctx.lista.forEach(function (r) {
    if (String(r.ESTADO) !== VPE_ESTADOS.IGNORADO) viraram[String(r.THREAD_ID)] = true;
    var e = vppsMail_(r); if (e) (ctx.pedidos[e] = ctx.pedidos[e] || []).push(r);
  });
  function por(row) {
    var ms = vpeJson_(row.MENSAGENS_JSON, []) || [], ja = {};
    ms.forEach(function (m) { var e = vpeEmailDe_(m.de); if (e && !ja[e]) { ja[e] = true; (ctx.outras[e] = ctx.outras[e] || []).push(row); } });
  }
  vpeLinhas_(vpePonteAba_("Entrada")).forEach(function (row) {
    ctx.entrada[String(row.THREAD_ID)] = row;
    if (!viraram[String(row.THREAD_ID)]) por(row);
  });
  var caixa = null;
  try { caixa = vpePonteAba_("Caixa"); } catch (e) { caixa = null; }   // ponte antiga, sem a aba Caixa
  if (caixa) vpeLinhas_(caixa).forEach(function (row) {
    if (!viraram[String(row.THREAD_ID)] && VPPS_TIPOS_CAIXA.indexOf(String(row.TIPO)) > -1) por(row);
  });
  return ctx;
}

/** O que falta juntar neste pedido: { proprias, fora } ou null quando está em dia. */
function vppsFalta_(reg, ctx) {
  var row = ctx.entrada[String(reg.THREAD_ID)];
  if (!row) return null;
  var proprias = vpeEntrantes_(vpeThreadDaPonte_(row), ctx.nossos);
  if (!proprias.length) return null;
  var infos = vpeJson_(reg.ANEXOS_JSON, []) || [], tem = {}, meus = 0, total = 0;
  infos.forEach(function (a) { if (a.fora) tem[a.fora.chave] = true; else meus++; });
  proprias.forEach(function (m) { total += (m.getAttachments() || []).length; });
  var fora = vppsMensagensDeFora_(reg, ctx);
  var novo = fora.some(function (f) { return f.anexos.some(function (a) { return !tem[a.msgId + "#" + a.pos]; }); });
  return total > meus || novo ? { row: row, proprias: proprias, fora: fora } : null;
}

function vppsJuntar_(reg, falta, buscar, sh) {
  var antes = String(reg.ESTADO), resposta = reg.RESPOSTA_SUGERIDA, vistoEm = vppsTs_(reg.ATUALIZADO_EM);
  var n = falta.proprias.length, planos = [];
  var deFora = falta.fora.map(function (f) { planos.push(f); return vpeMensagemDaPonte_(f.m, f.anexos); });
  var maximo = VPE_ANEXOS_MAX, novo;
  VPE_ANEXOS_MAX = Math.max(maximo, VPPS_ANEXOS_MAX);
  try { novo = vpeProcessarThread_(vpeThreadDaPonte_(falta.row), falta.proprias.concat(deFora), reg, buscar, sh); }
  finally { VPE_ANEXOS_MAX = maximo; }
  var juntou = 0;
  novo.ANEXOS_JSON = JSON.stringify((vpeJson_(novo.ANEXOS_JSON, []) || []).map(function (a) {
    if (a.msg < n) return a;
    var f = planos[a.msg - n], x = f.anexos[a.pos];
    a.fora = { chave: x.msgId + "#" + x.pos, thread: f.thread, fileId: String(x.fileId), tamanho: Number(x.tamanho) || 0 };
    a.nome = Utilities.formatDate(new Date(f.m.data), "America/Sao_Paulo", "dd/MM") + " · " + a.nome;
    juntou++;
    return a;
  }));
  /* A última mensagem lida é a DESTA conversa: é por ela que a leitura da caixa sabe se chegou e-mail novo. */
  novo.ULTIMA_MENSAGEM_ID = falta.proprias[n - 1].getId();
  /* Já pedimos documento e está aguardando: só sai de lá se ficou pronto ou se a pessoa escreveu depois do nosso pedido. */
  var escreveuDepois = falta.fora.some(function (f) { return vppsTs_(f.m.data) > vistoEm; });
  if (antes === VPE_ESTADOS.AGUARDANDO && novo.ESTADO !== VPE_ESTADOS.PRONTO && !escreveuDepois) {
    novo.ESTADO = antes; novo.RESPOSTA_SUGERIDA = resposta;
  }
  vpeGravar_(novo, sh);
  return juntou;
}

/** Na leitura automática. No máximo VPPS_MAX pedidos por vez; o resto fica para a próxima. */
function vppsSincronizar_(opcoes) {
  opcoes = opcoes || {};
  var r = { revistos: 0, juntados: 0, faltam: 0 }, inicio = Date.now(), lock = LockService.getScriptLock();
  if (Date.now() - VPPS_COMECO > 230000) { r.semTempo = true; return r; }
  if (!lock.tryLock(5000)) { r.ocupado = true; return r; }
  try {
    if (!vpePonteId_()) return r;
    var ctx = vppsContexto_(), sh = vpeAba_(), buscar = null;
    ctx.nossos = vpeEnderecosNossos_();
    ctx.lista.filter(function (x) { return ctx.abertos.indexOf(String(x.ESTADO)) > -1; })
      .sort(function (a, b) { return vppsTs_(b.RECEBIDO_EM) - vppsTs_(a.RECEBIDO_EM); })
      .forEach(function (x) {
        try {
          var falta = vppsFalta_(x, ctx);
          if (!falta) return;
          if (r.revistos >= (opcoes.max || VPPS_MAX) || Date.now() - inicio > (opcoes.limiteMs || VPPS_LIMITE_MS)) { r.faltam++; return; }
          r.revistos++;
          buscar = buscar || vpeCriarBuscaAssociado_();
          var reg = vpeLinhaPor_(sh, "ID_PEDIDO", x.ID_PEDIDO);
          if (reg && ctx.abertos.indexOf(String(reg.ESTADO)) > -1) r.juntados += vppsJuntar_(reg, falta, buscar, sh);
        } catch (e) { Logger.log("vppsSincronizar_ " + x.ID_PEDIDO + ": " + e.message); }
      });
  } finally { lock.releaseLock(); }
  return r;
}

/** O arquivo de um anexo que veio de outro e-mail da pessoa. */
function vppsBlob_(info) {
  return vpeAnexoDaPonte_({ nome: info.nome, tipo: info.tipo, fileId: info.fora.fileId, tamanho: info.fora.tamanho });
}
