/**
 * MEMÓRIA POR PESSOA — pedidos de voucher por e-mail.
 *
 * Usuário, 14/12/2026: "Ele tem que salvar cada pedido na memória por pessoa";
 * desenho aprovado com "Sim" (começando pelos vouchers e pedidos antigos).
 *
 * Não há aba nova: a memória é o que o sindicato JÁ fez com a pessoa —
 *   - os vouchers dela em Voucher_Solicitacoes (pelo CPF; sem CPF, pelo e-mail),
 *     sem os RECUSADOS/CANCELADOS;
 *   - as correções que a equipe fez nos pedidos por e-mail dela
 *     (Robo_Memoria, tarefas "voucher-campo:*", pelo e-mail do remetente).
 * Por isso já nasce com o histórico antigo, e cada voucher novo entra sozinho.
 *
 * Regras (as do desenho):
 *   - só PREENCHE campo que o e-mail e os documentos não trouxeram, com a origem
 *     à vista ("memória: voucher BOLSA-…"); o que está escrito vale mais;
 *   - se o e-mail diz uma coisa e a memória outra, AVISA (a pessoa decide);
 *   - documento nunca vem da memória; nada é decidido nem enviado sozinho.
 * Usada por vpeAvaliar_ (VoucherPedidosEmail.gs) via ctx.memoriaPessoa e pela
 * tela (quadro "Memória desta pessoa", voucherPedidosDetalhe). Teste: t354.
 */

var VMP_STATUS_FORA = ["RECUSADO", "CANCELADO", "EXCLUIDO", "LIXEIRA"];

/** Busca (cpf, email) → memória | null. Lê as abas uma vez por execução. */
function vmpCriarBusca_() {
  var idx = null;
  function txt(v) { return String(v === undefined || v === null ? "" : v).trim(); }
  function data(v) {
    if (v instanceof Date && !isNaN(v.getTime())) return v;
    var m = txt(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
  }
  function dataBR(d) { return d ? Utilities.formatDate(d, "America/Sao_Paulo", "dd/MM/yyyy") : ""; }
  function carregar() {
    if (idx) return idx;
    idx = { porCpf: {}, porEmail: {}, correcoes: {} };
    var ss = SpreadsheetApp.openById(PLANILHA_ID);
    try {
      var sh = ss.getSheetByName(VOUCHER_ABA_SOLICITACOES);
      if (sh && sh.getLastRow() > 1) {
        var t = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
        var cab = t[0].map(txt);
        var col = function (l, n) { var i = cab.indexOf(n); return i > -1 ? l[i] : ""; };
        for (var r = 1; r < t.length; r++) {
          var l = t[r];
          var st = txt(col(l, "STATUS_SOLICITACAO")).toUpperCase();
          if (VMP_STATUS_FORA.indexOf(st) > -1) continue;
          var dSol = data(col(l, "DATA_SOLICITACAO")), dEmi = data(col(l, "DATA_EMISSAO"));
          var nasc = data(col(l, "DATA_NASCIMENTO_BENEFICIARIO"));
          var v = {
            protocolo: txt(col(l, "NUMERO_PROTOCOLO")) || txt(col(l, "ID_SOLICITACAO")),
            periodo: txt(col(l, "PERIODO_REFERENCIA")), status: st,
            ts: (dSol || dEmi || new Date(0)).getTime(), data: dataBR(dSol), emitido: dataBR(dEmi),
            conferidoPor: txt(col(l, "USUARIO_VALIDACAO")),
            tipo: txt(col(l, "TIPO_BENEFICIARIO")).toUpperCase() || "TITULAR",
            beneficiario: txt(col(l, "NOME_BENEFICIARIO")), nascimento: dataBR(nasc),
            curso: txt(col(l, "CURSO")), modalidade: txt(col(l, "MODALIDADE")).toUpperCase(),
            area: txt(col(l, "AREA_CURSO")).toUpperCase(), regime: txt(col(l, "REGIME")).toUpperCase(),
            instituicao: txt(col(l, "INSTITUICAO_ENSINO")), emailInstituicao: txt(col(l, "EMAIL_INSTITUICAO")),
            escola: txt(col(l, "ESCOLA_SELECIONADA")), telefone: txt(col(l, "TELEFONE")),
            percentual: txt(col(l, "PERCENTUAL_APLICADO")), cpf: vpeCpf_(col(l, "CPF_SOLICITANTE")),
            nome: txt(col(l, "NOME_SOLICITANTE")),
            email: txt(col(l, "EMAIL")).toLowerCase()
          };
          if (v.cpf) (idx.porCpf[v.cpf] = idx.porCpf[v.cpf] || []).push(v);
          if (v.email) (idx.porEmail[v.email] = idx.porEmail[v.email] || []).push(v);
        }
      }
    } catch (e) { Logger.log("Memória por pessoa: solicitações não lidas — " + e.message); }
    try {
      var shM = ss.getSheetByName(ROBO_MEM_ABA);
      if (shM && shM.getLastRow() > 1) {
        var m = shM.getRange(1, 1, shM.getLastRow(), shM.getLastColumn()).getValues();
        var cm = m[0].map(txt);
        var iT = cm.indexOf("TAREFA"), iR = cm.indexOf("REMETENTE"), iS = cm.indexOf("SUGERIDO"),
            iD = cm.indexOf("DECIDIDO"), iE = cm.indexOf("EM"), iQ = cm.indexOf("QUEM"), iC = cm.indexOf("CHAVE");
        for (var k = 1; k < m.length; k++) {
          var tarefa = txt(m[k][iT]), rem = txt(m[k][iR]).toLowerCase();
          if (tarefa.indexOf("voucher-campo:") !== 0 || !rem) continue;
          var em = data(m[k][iE]);
          (idx.correcoes[rem] = idx.correcoes[rem] || []).push({
            campo: tarefa.slice(14), de: txt(m[k][iS]), para: txt(m[k][iD]), quem: txt(m[k][iQ]),
            pedido: iC > -1 ? txt(m[k][iC]) : "", ts: em ? em.getTime() : 0, data: dataBR(em)
          });
        }
      }
    } catch (e2) { Logger.log("Memória por pessoa: correções não lidas — " + e2.message); }
    return idx;
  }
  return function (cpf, email) {
    var ix = carregar();
    cpf = vpeCpf_(cpf); email = txt(email).toLowerCase();
    var vouchers = (cpf && ix.porCpf[cpf]) || [];
    var chave = vouchers.length ? "CPF" : "";
    if (!vouchers.length && email && ix.porEmail[email]) { vouchers = ix.porEmail[email]; chave = "EMAIL"; }
    var correcoes = (email && ix.correcoes[email]) || [];
    if (!vouchers.length && !correcoes.length) return null;
    vouchers = vouchers.slice().sort(function (a, b) {
      return (vmpPeriodoNum_(b.periodo) - vmpPeriodoNum_(a.periodo)) || (b.ts - a.ts);
    });
    correcoes = correcoes.slice().sort(function (a, b) { return b.ts - a.ts; });
    return { chave: chave || "EMAIL", cpf: cpf, email: email, vouchers: vouchers, correcoes: correcoes };
  };
}

function vmpPeriodoNum_(p) {
  var n = String(p || "").match(/(\d{4})\D*([12])?/);
  return n ? Number(n[1]) * 10 + Number(n[2] || 0) : 0;
}

/** O voucher da memória que é do MESMO beneficiário deste pedido (o mais recente), ou null. */
function vmpVoucherDoBeneficiario_(mem, tipoBen, nomeBen) {
  if (!mem || !mem.vouchers) return null;
  var titular = !tipoBen || tipoBen === "TITULAR";
  for (var i = 0; i < mem.vouchers.length; i++) {
    var v = mem.vouchers[i];
    if (titular ? v.tipo === "TITULAR" : (v.tipo !== "TITULAR" && nomeBen && v.beneficiario &&
        vpeNomeBate_(v.beneficiario, nomeBen))) return v;
  }
  return null;
}

/** Último valor de um campo na memória da pessoa: correção do pedido mais nova ou voucher. */
function vmpMemoria_(mem, campo, chaveVoucher) {
  if (!mem) return null;
  var c = (mem.correcoes || []).filter(function (x) { return x.campo === campo && x.para; })[0];
  var v = (mem.vouchers || []).filter(function (x) { return x[chaveVoucher || campo]; })[0];
  if (c && (!v || c.ts >= v.ts)) return { valor: c.para, origem: "memória: pedido de " + c.data };
  if (v) return { valor: v[chaveVoucher || campo], origem: vmpOrigem_(v) };
  return null;
}

function vmpOrigem_(v) { return "memória: voucher " + v.protocolo + (v.periodo ? " (" + v.periodo + ")" : ""); }

/** Mesmo curso, escrito de jeitos diferentes ("Psicologia" × "Bacharelado em Psicologia"). */
function vmpMesmoTexto_(a, b) {
  a = vpeNorm_(a); b = vpeNorm_(b);
  return !!a && !!b && (a === b || a.indexOf(b) > -1 || b.indexOf(a) > -1);
}

/** O quadro da tela: só o que ajuda a conferir (sem documento). */
function vmpParaTela_(mem) {
  if (!mem) return null;
  var anos = mem.vouchers.map(function (v) { return Math.floor(vmpPeriodoNum_(v.periodo) / 10); }).filter(Boolean);
  return {
    chave: mem.chave, cpf: mem.cpf, total: mem.vouchers.length,
    desde: anos.length ? Math.min.apply(null, anos) : "",
    vouchers: mem.vouchers.slice(0, 5).map(function (v) {
      return { protocolo: v.protocolo, periodo: v.periodo, curso: v.curso, instituicao: v.instituicao,
               percentual: v.percentual, status: v.status, emitido: v.emitido, conferidoPor: v.conferidoPor,
               beneficiario: v.tipo === "TITULAR" ? "" : v.beneficiario };
    }),
    correcoes: mem.correcoes.slice(0, 5).map(function (c) {
      return { campo: c.campo, de: c.de, para: c.para, quem: c.quem, data: c.data };
    }),
    escola: (mem.vouchers.filter(function (v) { return v.escola; })[0] || {}).escola || "",
    telefone: (vmpMemoria_(mem, "telefone") || {}).valor || ""
  };
}

/* Uma leitura por execução (a rotina que lê vários e-mails de uma vez usa a mesma). */
var VMP_BUSCA = null;
function vmpBuscaDaExecucao_() { return VMP_BUSCA || (VMP_BUSCA = vmpCriarBusca_()); }
