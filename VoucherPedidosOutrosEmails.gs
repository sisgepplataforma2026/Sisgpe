/**
 * PEDIDO POR E-MAIL · OUTROS E-MAILS DA MESMA PESSOA NO SEMESTRE (24/12/2026)
 *
 * Usuário (23/12/2026, caso Cristiane/Nathan): "Tem que buscar todos os e-mails da pessoa no referente de semestre. E pela imagem que eu
 * te enviei, só tá pegando o último."; "Cada semestre o seu"; desenho aprovado ("Pode").
 * Cada pedido lê só a conversa dele; o RG e a certidão que a pessoa mandou em novembro não valiam no pedido de dezembro.
 *
 * O QUE FAZ (só leitura + registro): procura no Gmail da secretaria@ (o mesmo caminho da Caixa: cxgApi_, sem alterar o leitor) as OUTRAS
 * conversas da mesma pessoa — mesmo endereço de quem mandou — no MESMO semestre do pedido: a pasta CERTIFICADO do semestre
 * (ex.: CERTIFICADO-2027-1) e a Caixa de entrada dos últimos 60 dias. O semestre vizinho (ex.: CERTIFICADO-2026-2) NÃO entra.
 * Devolve as conversas com os anexos (nome, tipo, tamanho); a tela deixa abrir cada um e marcar "usar neste pedido como …".
 * "Usar" grava uma linha na auditoria (quem, qual anexo, de que e-mail) — NÃO muda o pedido nem a conferência do sistema: quem
 * aprova continua sendo a pessoa, com o "mesmo assim" de sempre. Nada é enviado e nada é apagado.
 *
 * Código novo; não altera nenhuma função existente.
 */
var VPOE_DIAS_ENTRADA = 60;
var VPOE_MAX_CONVERSAS = 10;
var VPOE_ANEXO_MAX_BYTES = 4500000;
/* Abertura de cada semestre (usuário, 23/12/2026: "só tem que buscar o e-mail do semestre corrente; não tem que buscar o e-mail antigo"; 2027/1 = 1º de outubro/2026).
   Semestre sem data aqui = sem corte (como era). */
var VPOE_INICIO_SEMESTRE = { "2027/1": "2026-10-01" };
var VPOE_COMO = { IDENTIDADE: "Documento de identidade", FILHO: "Documento do(a) filho(a)", VINCULO: "Contracheque / vínculo", OUTRO: "Outro documento" };

function vpoeRotuloDoSemestre_(periodo) {
  var m = String(periodo || "").match(/^(20\d{2})\/([12])$/);
  return m ? "CERTIFICADO-" + m[1] + "-" + m[2] : "";
}

function vpoeNossoEndereco_(de) { return /@sindeducacao\.com/i.test(String(de || "")); }

function voucherPedidosOutrosEmails(idPedido, tokenSessao) {
  try {
    exigirModulo_(tokenSessao, "beneficios", false);
    if (typeof cxgLigada_ === "function" && !cxgLigada_()) return { ok: true, ligada: false, conversas: [] };
    var reg = vpeLinhas_().filter(function (r) { return String(r.ID_PEDIDO) === String(idPedido); })[0];
    if (!reg) return { ok: false, mensagem: "Pedido não encontrado." };
    var email = String(reg.REMETENTE_EMAIL || "").trim().toLowerCase();
    if (email.indexOf("@") < 1 || /[\s"()]/.test(email)) return { ok: true, ligada: true, conversas: [], semEmail: true };
    var d = vpeJson_(reg.DADOS_JSON, {}) || {}, c = d.campos || {};
    var periodo = c.periodo ? String(c.periodo.valor || "").trim() : "";
    var rotulo = vpoeRotuloDoSemestre_(periodo);
    var onde = "(in:inbox newer_than:" + VPOE_DIAS_ENTRADA + "d" + (rotulo ? " OR label:" + rotulo : "") + ")";
    var inicio = VPOE_INICIO_SEMESTRE[periodo] || "";
    var q = "(from:" + email + " OR to:" + email + ") " + onde + (inicio ? " after:" + inicio.replace(/-/g, "/") : "");
    var threads = cxgApi_("buscar", { q: q, ini: 0, max: VPOE_MAX_CONVERSAS, cheio: true }) || [];
    var meuThread = String(reg.THREAD_ID || "").replace(/^S:/, "");
    var out = [];
    threads.forEach(function (t) {
      var tid = String(t.id || "").replace(/^S:/, "");
      if (tid === meuThread) return;
      var msgs = (t.msgs || []).filter(function (m) { return !inicio || String(m.data || "").slice(0, 10) >= inicio; });
      var deles = msgs.filter(function (m) { return !vpoeNossoEndereco_(m.de); });
      if (!deles.length) return;
      var anexos = [];
      deles.forEach(function (m) {
        (m.anexos || []).forEach(function (a, pos) {
          anexos.push({ msgId: String(m.id), pos: pos, nome: String(a.nome || ""), tipo: String(a.tipo || ""), tamanho: Number(a.tamanho) || 0,
                        data: m.data, grande: (Number(a.tamanho) || 0) > VPOE_ANEXO_MAX_BYTES });
        });
      });
      out.push({ id: tid, assunto: String(deles[0].assunto || ""), data: deles[0].data, dataUltima: deles[deles.length - 1].data,
                 mensagens: msgs.length, deles: deles.length, anexos: anexos });
    });
    out.sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
    return { ok: true, ligada: true, periodo: periodo, pasta: rotulo, conversas: out };
  } catch (e) {
    Logger.log("voucherPedidosOutrosEmails: " + e.message);
    return { ok: false, mensagem: e.message };
  }
}

/** O conteúdo de UM anexo de outro e-mail, para a Secretaria abrir e conferir (até 4,5 MB). */
function voucherPedidosOutroEmailAnexo(msgId, pos, tokenSessao) {
  try {
    exigirModulo_(tokenSessao, "beneficios", false);
    var x = cxgApi_("anexo", { msgId: String(msgId), pos: Number(pos) || 0 });
    if (!x || !x.b64) return { ok: false, mensagem: "Anexo não encontrado." };
    if (x.b64.length * 0.75 > VPOE_ANEXO_MAX_BYTES) return { ok: false, mensagem: "Anexo grande demais para abrir aqui." };
    return { ok: true, nome: String(x.nome || ""), tipo: String(x.tipo || "application/octet-stream"), b64: x.b64 };
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}

/** Registra, na auditoria, que a pessoa conferiu um documento de outro e-mail para este pedido. Não muda o pedido. */
function voucherPedidosUsarDeOutroEmail(idPedido, itens, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    var reg = vpeLinhas_().filter(function (r) { return String(r.ID_PEDIDO) === String(idPedido); })[0];
    if (!reg) return { ok: false, mensagem: "Pedido não encontrado." };
    var n = 0;
    (itens || []).slice(0, 20).forEach(function (it) {
      var como = VPOE_COMO[String(it.como || "")] || VPOE_COMO.OUTRO;
      vpeAuditar_("DOC_DE_OUTRO_EMAIL", reg, como + " conferido no e-mail de " + String(it.data || "").slice(0, 10) + " (anexo \"" +
        String(it.nome || "").slice(0, 80) + "\") e usado neste pedido. O pedido não foi alterado.", sessao);
      n++;
    });
    return { ok: true, registrados: n };
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}
