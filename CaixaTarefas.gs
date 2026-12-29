// ============================================================================
// ARQUIVO: CaixaTarefas.gs
// CAIXA INTELIGENTE — ENTENDE A TAREFA DE CADA E-MAIL (02/12/2026; desenho aprovado: docs/mock-caixa-inteligente-integrada.png e mock-caixa-fila-guias-lote.png)
//
// O PEDIDO DO USUÁRIO: "essa caixa de e-mail tem que ser inteligente. Ela tem que entender o contexto dos e-mails e fazer a categoria. Tem que facilitar a vida de quem está trabalhando."
// O exemplo dele: 15 e-mails pedindo guia de mensalidade sindical, taxa negocial ou taxa assistencial — a Caixa já tem que entender o que é e dizer, e juntar o trabalho. O procedimento dele: o pedido
// chega com os valores no corpo ou no PDF anexado; ele gera a guia no Condomob, baixa, e responde anexando a guia. O SISGEP NÃO emite guia (CLAUDE.md, 06/11/2026): aqui o robô LÊ o pedido, monta a
// ficha, junta, casa a guia baixada com o pedido, confere o valor e responde em lote. Nada sai sem o clique de uma pessoa (decisão de 29/10/2026) — o automático é por tarefa e só o usuário liga.
//
// O QUE ESTE ARQUIVO FAZ (tudo NOVO; nenhuma função em uso da Caixa foi alterada — REGRA Nº -3):
//   - entende a TAREFA (guia sindical, conta a pagar, nota fiscal, voucher, ofício, jurídico, evento, dúvida, aviso automático) + os DADOS (escola, CNPJ, competência, valor, funcionários, vencimento);
//   - guarda o que entendeu na aba Caixa_Tarefas (uma vez por e-mail; refaz quando chega mensagem nova; correção da equipe vale mais e vira exemplo na memória do robô);
//   - devolve a fila de hoje (cartões por tarefa), o lote de guias, o quadro "Entendi" do e-mail aberto;
//   - lê a guia baixada (PDF), casa com o pedido pelo CNPJ e competência e confere o valor;
//   - responde em lote (um e-mail por escola, com a guia anexada), pela mesma função de resposta da Caixa.
// ============================================================================

var CXT_ABA = "Caixa_Tarefas";
var CXT_COLS = ["THREAD_ID", "ULTIMA_MSG", "TAREFA", "SUBTIPO", "ESCOLA", "CNPJ", "ESCOLA_ORIGEM", "COMPETENCIA", "VALOR", "FUNCIONARIOS", "VENCIMENTO",
                "PEDIDO", "CONFIANCA", "MOTIVO", "ORIGEM", "EM", "LOTE"];
var CXT_LIMITE_IA = 20;      // e-mails por chamada que vão à IA (o resto fica com a regra e é refinado na próxima)
var CXT_LOTE_IA = 10;
var CXT_CONF_MINIMA = 0.6;   // abaixo disso o robô não chuta: vai para "Para revisar"

var CXT_TAREFAS = {
  GUIA:       { rotulo: "Pedidos de guia sindical", icone: "📄", ordem: 1, lote: true },
  DUVIDA:     { rotulo: "Dúvidas a responder", icone: "💬", ordem: 2 },
  CONTA:      { rotulo: "Contas a pagar", icone: "💳", ordem: 3 },
  NOTA:       { rotulo: "Notas fiscais", icone: "🧾", ordem: 4 },
  VOUCHER:    { rotulo: "Vouchers", icone: "🎓", ordem: 5 },
  OFICIO:     { rotulo: "Ofícios e filiação", icone: "📑", ordem: 6 },
  JURIDICO:   { rotulo: "Jurídico e entidades", icone: "⚖", ordem: 7 },
  EVENTO:     { rotulo: "Eventos", icone: "📅", ordem: 8 },
  AUTOMATICO: { rotulo: "Avisos e propaganda", icone: "🔕", ordem: 9, oculto: true },
  REVISAR:    { rotulo: "Para revisar", icone: "⚠", ordem: 10 }
};
var CXT_SUBTIPOS = { MENSALIDADE: "mensalidade sindical", NEGOCIAL: "taxa negocial", ASSISTENCIAL: "taxa assistencial", OUTRA: "guia" };
// o tipo que a Caixa já calcula (IA/regra/aprendizado) é a primeira pista da tarefa
var CXT_DO_TIPO = { VOUCHER: ["VOUCHER", 0.8], NOTA_FISCAL: ["NOTA", 0.8], CONTAS: ["CONTA", 0.6], FINANCEIRO: ["GUIA", 0.5], FILIACAO: ["OFICIO", 0.6],
  OFICIO_FILIACAO: ["OFICIO", 0.8], OFICIO_DESFILIACAO: ["OFICIO", 0.8], OFICIO_OPOSICAO: ["OFICIO", 0.8], OFICIO_TAXA: ["OFICIO", 0.8],
  JURIDICO: ["JURIDICO", 0.6], ENTIDADES: ["JURIDICO", 0.6], NEGOCIACAO: ["DUVIDA", 0.5], EVENTO: ["EVENTO", 0.6], OUTRO: ["DUVIDA", 0.3] };

function cxtNorm_(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }

// ── os dados do pedido, lidos do texto (regra; a IA e a equipe refinam) ──
function cxtExtrair_(txt) {
  txt = String(txt || ""); var r = {}, m;
  if ((m = txt.match(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/))) r.cnpj = m[0].replace(/\D/g, "");
  if ((m = txt.match(/(?:^|[^\d\/])(0?[1-9]|1[0-2])\s*[\/.\-]\s*(20\d{2})\b/))) r.competencia = ("0" + m[1]).slice(-2) + "/" + m[2];
  else {
    var meses = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], n = cxtNorm_(txt);
    for (var i = 0; i < 12; i++) { if ((m = n.match(new RegExp(meses[i] + "\\s*(?:de|\\/|-)?\\s*(20\\d{2})")))) { r.competencia = ("0" + (i + 1)).slice(-2) + "/" + m[1]; break; } }
  }
  if ((m = txt.match(/R\$\s*([\d.]+,\d{2})/))) r.valor = m[1];
  if ((m = txt.match(/(\d{1,4})\s*(funcion[aá]rios|colaboradores|professores|empregados|trabalhadores)/i))) r.funcionarios = m[1];
  if ((m = txt.match(/vencimento[^0-9]{0,15}(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/i))) r.vencimento = m[1];
  return r;
}

// ── a tarefa pela regra (rápida e sem custo). conf < CXT_CONF_MINIMA → "Para revisar" ──
function cxtPorRegra_(assunto, corpo, tipo) {
  var t = cxtNorm_(String(assunto || "") + " " + String(corpo || "").substring(0, 1500));
  var sub = /assistencial/.test(t) ? "ASSISTENCIAL" : /negocial/.test(t) ? "NEGOCIAL" : /mensalidade|contribuicao sindical|desconto em folha/.test(t) ? "MENSALIDADE" : "";
  var pede = /guia|boleto|2[a°]? via|emissao|gerar|solicit|precisamos|enviamos|segue/.test(t);
  if (/propaganda|newsletter|descadastr|unsubscribe|oferta|promocao|confirmacao de leitura/.test(t)) return { tarefa: "AUTOMATICO", subtipo: "", conf: 0.7 };
  if (sub && pede) return { tarefa: "GUIA", subtipo: sub, conf: 0.85 };
  if (/(planilha|relacao|relatorio)( nominal)? de (funcion|colaborad|professor)|relacao nominal|relatorio nominal/.test(t)) return { tarefa: "GUIA", subtipo: sub || "OUTRA", conf: 0.7 };
  if (sub) return { tarefa: "GUIA", subtipo: sub, conf: 0.6 };
  if (/nota fiscal|nfs-?e|danfe/.test(t)) return { tarefa: "NOTA", subtipo: "", conf: 0.8 };
  if (/fatura|iptu|condominio|vencimento/.test(t) && !/escola|colegio/.test(t)) return { tarefa: "CONTA", subtipo: "", conf: 0.65 };
  var d = CXT_DO_TIPO[tipo] || CXT_DO_TIPO.OUTRO;
  return { tarefa: d[0], subtipo: d[0] === "GUIA" ? "OUTRA" : "", conf: d[1] };
}

// ── a IA lê o pedido com mais contexto (assunto, texto, anexos) e responde tarefa + dados + pedido + confiança ──
function cxtExemplos_() {
  try {
    var sh = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName(ROBO_MEM_ABA);
    if (!sh || sh.getLastRow() < 2) return "";
    var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), c = v[0].map(String), iT = c.indexOf("TAREFA"), iA = c.indexOf("ASSUNTO"), iD = c.indexOf("DECIDIDO");
    var ex = v.slice(1).filter(function (l) { return l[iT] === "tarefa-email"; }).slice(-15);
    return ex.length ? "Correções da equipe (siga este jeito):\n" + ex.map(function (l) { return "- \"" + String(l[iA]).substring(0, 100) + "\" → " + l[iD]; }).join("\n") + "\n\n" : "";
  } catch (e) { return ""; }
}
function cxtIA_(itens) {
  var prompt = "Você é o assistente do SindEducação-ES (sindicato de trabalhadores em educação). Para cada e-mail, diga a TAREFA que a pessoa precisa fazer. Tarefas: " +
    "GUIA_MENSALIDADE = escola pede/envia dados para gerar a guia ou boleto da mensalidade sindical; GUIA_NEGOCIAL = o mesmo para a taxa negocial; GUIA_ASSISTENCIAL = o mesmo para a taxa assistencial; " +
    "CONTA_PAGAR = boleto ou fatura que o SINDICATO deve pagar a um fornecedor (luz, telefone, sistema, condomínio); NOTA_FISCAL = nota fiscal de prestador; VOUCHER = bolsa de estudo; " +
    "OFICIO = filiação, desfiliação, oposição; DUVIDA = pergunta que exige resposta; JURIDICO = notificação, processo, órgão, entidade; EVENTO = evento do sindicato; AUTOMATICO = propaganda ou aviso automático; OUTRO. " +
    "ATENÇÃO: planilha ou relação de funcionários que uma ESCOLA manda 'para gerar o boleto' é pedido de GUIA, não conta a pagar. " +
    "Extraia também: escola, cnpj (14 dígitos), competencia (MM/AAAA), valor (R$), funcionarios (número), vencimento, e o pedido em UMA frase. confianca de 0 a 1; se não tiver certeza, confianca baixa e diga o motivo.\n\n" +
    cxtExemplos_() + "Responda SOMENTE com JSON: {\"resultados\":[{\"i\":0,\"tarefa\":\"\",\"escola\":\"\",\"cnpj\":\"\",\"competencia\":\"\",\"valor\":\"\",\"funcionarios\":\"\",\"vencimento\":\"\",\"pedido\":\"\",\"confianca\":0.0,\"motivo\":\"\"}]}\n\nE-MAILS:\n" +
    itens.map(function (x, i) { return i + ". ASSUNTO: " + x.assunto.substring(0, 140) + " | DE: " + x.de + " | ANEXOS: " + (x.anexos.join(", ") || "nenhum") + " | TEXTO: " + x.corpo.replace(/\s+/g, " ").substring(0, 1200); }).join("\n");
  return vpeChamarIA_(prompt, null, "caixa-tarefas");
}
function cxtDaIA_(t) {
  t = String(t || "").toUpperCase();
  var m = /^GUIA_(MENSALIDADE|NEGOCIAL|ASSISTENCIAL)$/.exec(t);
  if (m) return { tarefa: "GUIA", subtipo: m[1] };
  var mapa = { CONTA_PAGAR: "CONTA", NOTA_FISCAL: "NOTA", VOUCHER: "VOUCHER", OFICIO: "OFICIO", DUVIDA: "DUVIDA", JURIDICO: "JURIDICO", EVENTO: "EVENTO", AUTOMATICO: "AUTOMATICO" };
  return { tarefa: mapa[t] || "REVISAR", subtipo: "" };
}

// ── guarda (aba Caixa_Tarefas) ──
function cxtAba_() {
  var ss = SpreadsheetApp.openById(PLANILHA_ID), sh = ss.getSheetByName(CXT_ABA);
  if (!sh) { sh = ss.insertSheet(CXT_ABA); sh.getRange(1, 1, 1, CXT_COLS.length).setValues([CXT_COLS]); }
  return sh;
}
// A planilha converte "11/2026" e "10/12/2026" em data, "1.240,00" e CNPJ em número; e o Apps Script devolve null à tela quando a resposta tem Date. Normaliza na leitura.
function cxtTexto_(col, v) {
  if (v instanceof Date) {
    var tz = Session.getScriptTimeZone();
    return Utilities.formatDate(v, tz, col === "COMPETENCIA" ? "MM/yyyy" : col === "EM" ? "dd/MM/yyyy HH:mm" : "dd/MM/yyyy");
  }
  if (typeof v === "number") {
    if (col === "VALOR") return v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+,)/g, ".");
    if (col === "CNPJ") return ("00000000000000" + v).slice(-14);
    if (col === "CONFIANCA") return v;
    return String(v);
  }
  return v;
}
function cxtLer_() {
  var sh = cxtAba_(), m = {};
  if (sh.getLastRow() < 2) return m;
  sh.getRange(2, 1, sh.getLastRow() - 1, CXT_COLS.length).getValues().forEach(function (l, i) {
    var o = { __linha: i + 2 }; CXT_COLS.forEach(function (c, k) { o[c] = cxtTexto_(c, l[k]); }); o.ULTIMA_MSG = String(o.ULTIMA_MSG); m[String(o.THREAD_ID)] = o;
  });
  return m;
}
function cxtGravar_(regs, guardados) {
  if (!regs.length) return;
  var sh = cxtAba_();
  regs.forEach(function (r) {
    r.EM = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
    var linha = CXT_COLS.map(function (c) { return r[c] === undefined || r[c] === null ? "" : r[c]; }), g = guardados[String(r.THREAD_ID)];
    var alvo = g && g.__linha ? g.__linha : sh.getLastRow() + 1;
    sh.getRange(alvo, 1, 1, CXT_COLS.length).setNumberFormat("@").setValues([linha]);   // texto puro: a planilha não converte em data/número
    if (!(g && g.__linha)) r.__linha = alvo;
    guardados[String(r.THREAD_ID)] = r;
  });
}

// ── analisa as conversas que ainda não foram entendidas (ou ganharam mensagem nova) ──
function cxtBase_(p) {
  var conv = cxfConversaDe_(p), nomes = vpeJson_(p.ANEXOS_JSON, []).map(function (a) { return String(a.nome || ""); }).filter(String);
  return { conv: conv, assunto: String(conv.primeiro.assunto || ""), de: cxsEmail_(conv.ultimo.replyTo || conv.ultimo.de), corpo: String(conv.primeiro.corpo || "") + " " + String(conv.ultimo.corpo || ""), anexos: nomes };
}
function cxtEscola_(conv, extraido) {
  try {
    var a = cxfAcharEscola_(conv);
    if (a && a.e) return { escola: String(a.e.escola || a.e.NomeEscola || a.e.Fantasia || a.e.nome || ""), cnpj: String(a.e.cnpj || "").replace(/\D/g, "") || (extraido.cnpj || ""), origem: "cadastro — " + a.origem };
  } catch (e) {}
  return { escola: "", cnpj: extraido.cnpj || "", origem: "" };
}
function cxtAnalisar_(pares, guardados, limiteIA) {
  var novos = [], aIA = [];
  pares.forEach(function (x) {
    var p = x.p, id = String(p.THREAD_ID), g = guardados[id], msg = String(p.ULTIMA_MENSAGEM_ID);
    if (g && g.ULTIMA_MSG === msg) return;
    var b = cxtBase_(p), ext = cxtExtrair_(b.assunto + " " + b.corpo), reg = cxtPorRegra_(b.assunto, b.corpo, p.TIPO);
    var r = { THREAD_ID: id, ULTIMA_MSG: msg, TAREFA: reg.tarefa, SUBTIPO: reg.subtipo, CONFIANCA: reg.conf, MOTIVO: "", ORIGEM: "REGRA", COMPETENCIA: ext.competencia || "", VALOR: ext.valor || "",
      FUNCIONARIOS: ext.funcionarios || "", VENCIMENTO: ext.vencimento || "", CNPJ: ext.cnpj || "", PEDIDO: String(p.PEDIDO || ""), LOTE: g ? g.LOTE : "" };
    if (g && g.ORIGEM === "EQUIPE") { r.TAREFA = g.TAREFA; r.SUBTIPO = g.SUBTIPO; r.ORIGEM = "EQUIPE"; r.CONFIANCA = 1; r.ESCOLA = g.ESCOLA; r.CNPJ = g.CNPJ || r.CNPJ; r.ESCOLA_ORIGEM = g.ESCOLA_ORIGEM;
      r.COMPETENCIA = g.COMPETENCIA || r.COMPETENCIA; r.VALOR = g.VALOR || r.VALOR; r.FUNCIONARIOS = g.FUNCIONARIOS || r.FUNCIONARIOS; r.VENCIMENTO = g.VENCIMENTO || r.VENCIMENTO; }
    else if (reg.tarefa === "GUIA" || reg.conf < 0.7) aIA.push({ r: r, b: b });
    r.__b = b; r.__ext = ext;
    novos.push(r);
  });
  var usados = aIA.slice(0, limiteIA || CXT_LIMITE_IA);
  for (var k = 0; k < usados.length; k += CXT_LOTE_IA) {
    var lote = usados.slice(k, k + CXT_LOTE_IA);
    try {
      var j = cxtIA_(lote.map(function (x) { return x.b; }));
      ((j && j.resultados) || []).forEach(function (x) {
        var alvo = lote[Number(x.i)]; if (!alvo) return;
        var d = cxtDaIA_(x.tarefa), r = alvo.r, conf = Math.max(0, Math.min(1, Number(x.confianca))) || 0;
        r.TAREFA = d.tarefa; r.SUBTIPO = d.subtipo || (d.tarefa === "GUIA" ? "OUTRA" : ""); r.CONFIANCA = conf; r.MOTIVO = String(x.motivo || "").substring(0, 200); r.ORIGEM = "IA";
        r.PEDIDO = String(x.pedido || r.PEDIDO || "").substring(0, 250); r.COMPETENCIA = String(x.competencia || r.COMPETENCIA || ""); r.VALOR = String(x.valor || r.VALOR || "").replace(/^R\$\s*/, "");
        r.FUNCIONARIOS = String(x.funcionarios || r.FUNCIONARIOS || ""); r.VENCIMENTO = String(x.vencimento || r.VENCIMENTO || "");
        var c = String(x.cnpj || "").replace(/\D/g, ""); if (c.length === 14) r.CNPJ = c;
        if (!r.ESCOLA && x.escola) { r.ESCOLA = String(x.escola); r.ESCOLA_ORIGEM = "dito no e-mail — confira"; }
      });
    } catch (e) { Logger.log("Caixa inteligente: a IA não respondeu agora — " + e.message); }
  }
  novos.forEach(function (r) {
    if ((r.TAREFA === "GUIA" || r.CONFIANCA < CXT_CONF_MINIMA) && !r.ESCOLA && r.__b) { var esc = cxtEscola_(r.__b.conv, r.__ext || {}); r.ESCOLA = esc.escola; r.ESCOLA_ORIGEM = esc.origem; if (!r.CNPJ) r.CNPJ = esc.cnpj; }
  });
  novos.forEach(function (r) { if (r.CONFIANCA < CXT_CONF_MINIMA && r.ORIGEM !== "EQUIPE" && r.TAREFA !== "AUTOMATICO") { r.MOTIVO = r.MOTIVO || "o robô não teve certeza (" + (CXT_TAREFAS[r.TAREFA] || {}).rotulo + "?)"; r.TAREFA_SUGERIDA = r.TAREFA; r.TAREFA = "REVISAR"; } });
  cxtGravar_(novos, guardados);
  return aIA.length - usados.length;   // quantos ainda esperam a IA (próxima chamada)
}

// ── as conversas novas (a tratar) das caixas que esta pessoa vê ──
function cxtPares_(sessao) {
  var est = cxsEstados_(), linhas = [], pares = [];
  if (cxsPodeCaixa_(sessao, "SECRETARIA")) { try { linhas = linhas.concat(cxsLinhasPonte_()); } catch (e) {} }
  if (cxsPodeCaixa_(sessao, "FINANCEIRO")) { try { linhas = linhas.concat(cxsLinhasFinanceiro_()); } catch (e) {} }
  linhas.forEach(function (p) {
    var r = cxsResumo_(p, est[String(p.THREAD_ID)], {});
    if (r.estado === CXS_ESTADOS.NOVO) pares.push({ p: p, r: r });
  });
  return pares;
}
function cxtLinhaDe_(g, r) {
  var sub = CXT_SUBTIPOS[g.SUBTIPO] || "";
  return { id: String(g.THREAD_ID), tarefa: g.TAREFA, subtipo: g.SUBTIPO, subtipoRotulo: sub, escola: g.ESCOLA, cnpj: g.CNPJ, escolaOrigem: g.ESCOLA_ORIGEM, competencia: g.COMPETENCIA, valor: g.VALOR,
    funcionarios: g.FUNCIONARIOS, vencimento: g.VENCIMENTO, pedido: g.PEDIDO, confianca: Number(g.CONFIANCA) || 0, motivo: g.MOTIVO, origem: g.ORIGEM, respondida: g.LOTE === "RESPONDIDA",
    assunto: r ? r.assunto : "", nome: r ? r.nome : "", para: r ? r.de : "", anexos: r ? r.anexos : 0, caixa: r ? r.caixa : "" };
}

/** A fila de hoje: cartões por TAREFA, só do que espera a equipe, só das caixas desta pessoa. */
function caixaTarefasFila(tokenSessao) {
  try {
    var sessao = cxsExigir_(tokenSessao), pares = cxtPares_(sessao), guardados = cxtLer_();
    var faltam = cxtAnalisar_(pares, guardados, CXT_LIMITE_IA), grupos = {}, revisar = [];
    pares.forEach(function (x) {
      var g = guardados[String(x.p.THREAD_ID)]; if (!g || g.LOTE === "RESPONDIDA") return;
      var t = CXT_TAREFAS[g.TAREFA] ? g.TAREFA : "REVISAR", gr = grupos[t] = grupos[t] || { n: 0, sub: {}, comValor: 0 };
      gr.n++;
      if (t === "GUIA") { gr.sub[g.SUBTIPO || "OUTRA"] = (gr.sub[g.SUBTIPO || "OUTRA"] || 0) + 1; if (g.VALOR) gr.comValor++; }
      if (t === "REVISAR") revisar.push(cxtLinhaDe_(g, x.r));
    });
    var cards = Object.keys(grupos).filter(function (t) { return !CXT_TAREFAS[t].oculto; }).sort(function (a, b) { return CXT_TAREFAS[a].ordem - CXT_TAREFAS[b].ordem; }).map(function (t) {
      var gr = grupos[t], det = "";
      if (t === "GUIA") det = Object.keys(gr.sub).map(function (s) { return gr.sub[s] + " " + (CXT_SUBTIPOS[s] || "guia"); }).join(" · ") + " — " + gr.comValor + " com valor lido, " + (gr.n - gr.comValor) + " a conferir";
      return { tarefa: t, rotulo: CXT_TAREFAS[t].rotulo, icone: CXT_TAREFAS[t].icone, n: gr.n, detalhe: det, lote: !!CXT_TAREFAS[t].lote };
    });
    return { ok: true, cards: cards, revisar: revisar, total: pares.length, oculto: (grupos.AUTOMATICO || {}).n || 0, aguardandoIA: faltam, meuPapel: cxsMeuPapel_(sessao) };
  } catch (e) { return { ok: false, mensagem: e.message }; }
}

/** O lote de guias: uma linha por pedido, com o que o robô leu. */
function caixaTarefasLote(tokenSessao) {
  try {
    var sessao = cxsExigir_(tokenSessao), pares = cxtPares_(sessao), guardados = cxtLer_();
    cxtAnalisar_(pares, guardados, CXT_LIMITE_IA);
    var linhas = pares.filter(function (x) { var g = guardados[String(x.p.THREAD_ID)]; return g && g.TAREFA === "GUIA" && g.LOTE !== "RESPONDIDA"; })
      .map(function (x) { var l = cxtLinhaDe_(guardados[String(x.p.THREAD_ID)], x.r); l.situacao = (l.valor || l.funcionarios) && l.competencia && l.escola ? "AGUARDANDO_GUIA" : "CONFERIR"; return l; });
    linhas.sort(function (a, b) { return String(a.escola || a.nome).localeCompare(String(b.escola || b.nome), "pt-BR"); });
    return { ok: true, linhas: linhas };
  } catch (e) { return { ok: false, mensagem: e.message }; }
}

/** O quadro "Entendi" do e-mail aberto. */
function caixaTarefaEntendi(id, tokenSessao) {
  try {
    var sessao = cxsExigir_(tokenSessao); cxsExigirCaixaDe_(sessao, id);
    var p = cxsLinhaPonte_(id); if (!p) return { ok: false, mensagem: "Conversa não encontrada." };
    var guardados = cxtLer_(), r = cxsResumo_(p, cxsEstados_()[String(id)], {});
    cxtAnalisar_([{ p: p, r: r }], guardados, 1);
    var g = guardados[String(id)];
    return g ? { ok: true, entendi: cxtLinhaDe_(g, r), tarefas: Object.keys(CXT_TAREFAS).map(function (k) { return { chave: k, rotulo: CXT_TAREFAS[k].rotulo }; }) } : { ok: false, mensagem: "Não consegui entender este e-mail agora." };
  } catch (e) { return { ok: false, mensagem: e.message }; }
}

/** A equipe corrige o que o robô entendeu. Vale mais que o robô e vira exemplo para ele aprender. */
function caixaTarefaCorrigir(id, campos, tokenSessao) {
  try {
    var sessao = cxsExigir_(tokenSessao); cxsExigirCaixaDe_(sessao, id);
    var p = cxsLinhaPonte_(id); if (!p) return { ok: false, mensagem: "Conversa não encontrada." };
    campos = campos || {};
    var guardados = cxtLer_(), g = guardados[String(id)] || { THREAD_ID: String(id), ULTIMA_MSG: String(p.ULTIMA_MENSAGEM_ID) }, antes = g.TAREFA + (g.SUBTIPO ? ":" + g.SUBTIPO : "");
    var r = {}; CXT_COLS.forEach(function (c) { r[c] = g[c]; }); r.__linha = g.__linha;
    ["TAREFA", "SUBTIPO", "ESCOLA", "CNPJ", "COMPETENCIA", "VALOR", "FUNCIONARIOS", "VENCIMENTO"].forEach(function (k) { if (campos[k] !== undefined) r[k] = String(campos[k]).trim(); });
    r.TAREFA = String(r.TAREFA || "REVISAR").toUpperCase(); if (!CXT_TAREFAS[r.TAREFA]) return { ok: false, mensagem: "Tarefa inválida." };
    r.CNPJ = String(r.CNPJ || "").replace(/\D/g, ""); r.ORIGEM = "EQUIPE"; r.CONFIANCA = 1; r.MOTIVO = ""; r.ULTIMA_MSG = String(p.ULTIMA_MENSAGEM_ID);
    cxtGravar_([r], guardados);
    var b = cxtBase_(p), quem = sessao.email || sessao.usuario || "";
    roboMemoriaRegistrar_({ tarefa: "tarefa-email", origem: String(p.CAIXA || ""), chave: String(id), remetente: b.de, assunto: b.assunto, trecho: b.corpo, sugerido: antes, decidido: r.TAREFA + (r.SUBTIPO ? ":" + r.SUBTIPO : ""), quem: quem });
    cxsAuditar_("CORRIGIR_TAREFA", id, antes + " → " + r.TAREFA + (r.SUBTIPO ? ":" + r.SUBTIPO : ""), sessao);
    return { ok: true, entendi: cxtLinhaDe_(r, cxsResumo_(p, cxsEstados_()[String(id)], {})) };
  } catch (e) { return { ok: false, mensagem: e.message }; }
}

// ── o PDF do pedido (valores no anexo) e a guia baixada do Condomob ──
function cxtPromptLeitura_(papel) {
  return "Você lê " + papel + " de um sindicato (SindEducação-ES). Extraia e responda SOMENTE com JSON: {\"tipo\":\"MENSALIDADE|NEGOCIAL|ASSISTENCIAL|OUTRO\",\"escola\":\"\",\"cnpj\":\"\",\"competencia\":\"MM/AAAA\",\"valor\":\"1.234,56\",\"funcionarios\":\"\",\"vencimento\":\"DD/MM/AAAA\"}. Deixe em branco o que não estiver no documento.";
}
function cxtMesclar_(r, j) {
  var m = /^(MENSALIDADE|NEGOCIAL|ASSISTENCIAL)$/.exec(String(j.tipo || "").toUpperCase());
  if (m && r.TAREFA === "GUIA" && (!r.SUBTIPO || r.SUBTIPO === "OUTRA")) r.SUBTIPO = m[1];
  if (j.competencia) r.COMPETENCIA = String(j.competencia); if (j.valor) r.VALOR = String(j.valor).replace(/^R\$\s*/, ""); if (j.funcionarios) r.FUNCIONARIOS = String(j.funcionarios);
  if (j.vencimento) r.VENCIMENTO = String(j.vencimento); var c = String(j.cnpj || "").replace(/\D/g, ""); if (c.length === 14) r.CNPJ = c;
  if (j.escola && !r.ESCOLA) { r.ESCOLA = String(j.escola); r.ESCOLA_ORIGEM = "lido no anexo — confira"; }
}
/** Lê o PDF (ou imagem) anexado ao pedido e completa a ficha. */
function caixaTarefaLerAnexo(id, tokenSessao) {
  try {
    var sessao2 = cxsExigir_(tokenSessao), conv2 = cxfConversa_(id, sessao2), blocos = [], anexos = vpeJson_(conv2.p.ANEXOS_JSON, []);
    for (var i = 0; i < anexos.length && blocos.length < 2; i++) {
      var a = cxsAnexoInterno_(conv2.p, i);
      if (a && a.ok && /pdf|image/.test(a.tipo)) { var b64 = String(a.dataUrl).split(",")[1]; blocos.push(/pdf/.test(a.tipo) ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64 } } : { type: "image", source: { type: "base64", media_type: a.tipo, data: b64 } }); }
    }
    if (!blocos.length) return { ok: false, mensagem: "Este e-mail não tem PDF ou imagem anexada para eu ler." };
    var j = vpeChamarIA_(cxtPromptLeitura_("a solicitação de guia sindical que uma escola mandou (e-mail e anexos)") + "\n\nE-MAIL:\n" + String(conv2.primeiro.corpo || "").substring(0, 3000), blocos, "caixa-tarefas-anexo");
    var guardados = cxtLer_(), g = guardados[String(id)]; if (!g) return { ok: false, mensagem: "Abra a fila de hoje primeiro." };
    var r = {}; CXT_COLS.forEach(function (c) { r[c] = g[c]; }); r.__linha = g.__linha; cxtMesclar_(r, j || {}); if (r.ORIGEM !== "EQUIPE") r.ORIGEM = "IA";
    cxtGravar_([r], guardados);
    return { ok: true, entendi: cxtLinhaDe_(r, cxsResumo_(conv2.p, cxsEstados_()[String(id)], {})) };
  } catch (e) { return { ok: false, mensagem: e.message }; }
}

function cxtValorNum_(v) { var n = parseFloat(String(v || "").replace(/\./g, "").replace(",", ".")); return isNaN(n) ? null : n; }
/** Lê a guia baixada (PDF), casa com o pedido pelo CNPJ e competência e confere o valor. */
function caixaGuiaLer(nome, tipo, base64, tokenSessao) {
  try {
    var sessao = cxsExigir_(tokenSessao), j = {};
    if (!/pdf|image/.test(String(tipo || ""))) return { ok: false, mensagem: "Solte a guia em PDF (ou imagem)." };
    var bloco = /pdf/.test(tipo) ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: String(base64 || "") } } : { type: "image", source: { type: "base64", media_type: tipo, data: String(base64 || "") } };
    try { j = vpeChamarIA_(cxtPromptLeitura_("uma GUIA ou BOLETO sindical gerado no Condomob"), [bloco], "caixa-guia-ler") || {}; } catch (eIA) { j = {}; }
    var ext = cxtExtrair_(String(nome || "")), cnpj = String(j.cnpj || "").replace(/\D/g, "") || ext.cnpj || "";
    var lote = caixaTarefasLote(tokenSessao); if (!lote.ok) return lote;
    var melhor = null, nota = 0, empate = false;
    lote.linhas.forEach(function (l) {
      var s = 0; if (cnpj && l.cnpj && cnpj === l.cnpj) s += 3;
      if (j.competencia && l.competencia === String(j.competencia)) s += 2; else if (ext.competencia && l.competencia === ext.competencia) s += 1;
      var t = String(j.tipo || "").toUpperCase(); if (t && l.subtipo === t) s += 1;
      var ne = cxtNorm_(j.escola || nome); if (l.escola && ne && ne.indexOf(cxtNorm_(l.escola).substring(0, 12)) > -1) s += 1;
      if (s > nota) { nota = s; melhor = l; empate = false; } else if (s === nota && s > 0) empate = true;
    });
    var out = { ok: true, arquivo: String(nome || ""), leitura: { cnpj: cnpj, competencia: j.competencia || ext.competencia || "", valor: String(j.valor || "").replace(/^R\$\s*/, ""), tipo: j.tipo || "", escola: j.escola || "" }, achou: !!(melhor && nota >= 3 && !empate) };
    if (out.achou) {
      var vg = cxtValorNum_(out.leitura.valor), vp = cxtValorNum_(melhor.valor);
      out.pedido = { id: melhor.id, escola: melhor.escola, subtipoRotulo: melhor.subtipoRotulo, competencia: melhor.competencia, valor: melhor.valor, para: melhor.para };
      out.confere = (vg === null || vp === null) ? null : Math.abs(vg - vp) < 0.005;
    }
    return out;
  } catch (e) { return { ok: false, mensagem: e.message }; }
}

/** O texto padrão da resposta (editável na tela). */
function cxtTextoPadrao_(l) {
  var sub = CXT_SUBTIPOS[l.subtipo] || "guia";
  return "Prezados(as),\n\nSegue em anexo a guia da " + sub + (l.competencia ? " referente a " + l.competencia : "") + (l.valor ? ", no valor de R$ " + l.valor : "") + ".\n\nQualquer dúvida, estamos à disposição.\n\nAtenciosamente,";
}
function caixaGuiasTextoPadrao(ids, tokenSessao) {
  try {
    var lote = caixaTarefasLote(tokenSessao); if (!lote.ok) return lote;
    var m = {}; lote.linhas.forEach(function (l) { m[l.id] = cxtTextoPadrao_(l); });
    return { ok: true, textos: m };
  } catch (e) { return { ok: false, mensagem: e.message }; }
}

/** Responde em lote: um e-mail por escola, com a guia anexada. Cada resposta sai pela MESMA função de resposta da Caixa (assinatura, memória, auditoria, trava de homologação). Só com o clique. */
function caixaGuiasResponder(lista, tokenSessao) {
  try {
    var sessao = cxsExigir_(tokenSessao); lista = Array.isArray(lista) ? lista : [];
    if (!lista.length) return { ok: false, mensagem: "Nada para enviar." };
    var cota = typeof cotaEmail_orcamentoDoDia_ === "function" ? cotaEmail_orcamentoDoDia_("CAIXA") : null;
    if (cota && cota.disponivel < lista.length) return { ok: false, mensagem: "A cota de e-mail de hoje não cobre " + lista.length + " respostas (cabem " + cota.disponivel + "). Envie menos agora e o resto amanhã." };
    var res = [], guardados = cxtLer_(), enviados = 0;
    lista.forEach(function (it) {
      var id = String(it.id || ""), r;
      try { r = caixaSecretariaResponder(id, String(it.texto || ""), { anexos: it.anexos || [], cc: it.cc || "" }, tokenSessao); } catch (e) { r = { ok: false, mensagem: e.message }; }
      if (r && r.ok) { enviados++; var g = guardados[id]; if (g) { var x = {}; CXT_COLS.forEach(function (c) { x[c] = g[c]; }); x.__linha = g.__linha; x.LOTE = "RESPONDIDA"; cxtGravar_([x], guardados); } }
      res.push({ id: id, ok: !!(r && r.ok), mensagem: (r && r.mensagem) || "" });
    });
    if (enviados && typeof cotaEmail_registrarEnvio_ === "function") cotaEmail_registrarEnvio_("CAIXA", enviados);
    return { ok: true, enviados: enviados, total: lista.length, resultados: res };
  } catch (e) { return { ok: false, mensagem: e.message }; }
}
