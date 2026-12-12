/**
 * CAIXA INTELIGENTE · ENTENDE A TAREFA (02/12/2026; desenho aprovado: docs/mock-caixa-inteligente-integrada.png). Pedido do usuário: "se tiver 15 e-mails pedindo emissão de mensalidade sindical, taxa negocial,
 * taxa assistencial, já tem que entender o que é e já me dizer". Backend real (CaixaTarefas.gs), Gmail e IA FALSOS, dados FICTÍCIOS. Prova: (1) a fila de hoje junta por TAREFA e diz quantos de cada
 * subtipo e quantos com valor lido; (2) "planilha de funcionárias para gerar o boleto" (que a Caixa antiga jogava em "Contas") vira GUIA; (3) a escola vem do cadastro, com a origem; (4) o que o robô
 * não sabe vai para "Para revisar", sem chutar; (5) a correção da equipe vale mais, vira exemplo e não se perde; (6) o lote traz uma linha por pedido; (7) a guia baixada casa com o pedido pelo CNPJ e
 * confere o valor; (8) responder em lote: um e-mail por escola, com a guia anexada, só com o clique. NÃO PROVA: a IA de verdade (aqui é falsa), nem o Gmail, nem a leitura de PDF real.
 */
const b = require("./base");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const se = ss.getSheetByName("Escolas") || ss.insertSheet("Escolas"); se.clear();
se.getRange(1, 1, 1, 7).setValues([["EscolaID", "Escola (Razão Social)", "NOME_FANTASIA", "CNPJ", "E-mail (principal)", "Cidade", "UF"]]);
se.getRange(2, 1, 2, 7).setValues([["ESC-1", "LINUS PAULING LTDA", "Linus Pauling", "12345678000190", "dp@linuspauling.com.br", "Vitória", "ES"],
  ["ESC-2", "CENTRO EDUCACIONAL SUDESTE", "Sudeste", "98765432000110", "financeiro@sudeste.com.br", "Serra", "ES"]]);
try { g.invalidarCacheEscolas_(); } catch (e) {}

let seq = 0; const respostas = [];
function msg(de, assunto, corpo) {
  const id = "G" + (++seq);
  return { getId: () => id, getFrom: () => de, getReplyTo: () => "", getTo: () => "financeiro@sindeducacao.com", getCc: () => "", getSubject: () => assunto, getDate: () => new Date(Date.now() - seq * 6e5),
    getPlainBody: () => corpo, getAttachments: () => [], reply: (txt, op) => respostas.push({ id, op }) };
}
const T = [
  { id: "t1", msgs: [msg("Departamento Pessoal <dp@linuspauling.com.br>", "|| SOLICITAÇÃO GUIA TAXA NEGOCIAL 11.2026 – ESCOLA LINUS PAULING LTDA ||", "Boa tarde! Solicitamos a guia da taxa negocial de 11/2026. Valor: R$ 1.240,00 para 31 funcionários. CNPJ 12.345.678/0001-90")] },
  { id: "t2", msgs: [msg("Financeiro <financeiro@sudeste.com.br>", "Planilha de funcionárias para gerar o boleto", "Segue a planilha de funcionárias do Centro Educacional Sudeste para gerar o boleto da mensalidade sindical de 11/2026.")] },
  { id: "t3", msgs: [msg("Rosangela <rosangela@escolax.com.br>", "Boleto Taxa Negocial 3ª parcela", "Prezados(as), boa tarde! Encaminhamos o pedido do boleto da taxa negocial, 3ª parcela.")] },
  { id: "t4", msgs: [msg("Fornecedor Luz <fatura@energia.com.br>", "Fatura de energia — vencimento 10/12", "Sua fatura de energia elétrica do sindicato. Vencimento 10/12/2026. Valor R$ 812,40")] },
  { id: "t5", msgs: [msg("Prestador <contato@prestador.com>", "Nota fiscal 123 — serviços de novembro", "Segue a nota fiscal NFS-e 123 referente aos serviços.")] },
  { id: "t6", msgs: [msg("Marketing <promo@loja.com>", "Oferta imperdível — descadastre-se", "Promoção! Clique para descadastrar.")] },
  { id: "t7", msgs: [msg("Ana <ana@escolay.com.br>", "Sobre aquilo", "Olá, tudo bem? Pode me ligar quando puder?")] }];
const thr = t => ({ getId: () => t.id, getMessages: () => t.msgs, getLabels: () => [], addLabel: () => {}, moveToArchive: () => {} });
g.cxsGmailFinanceiro_ = () => ({ search: q => (/^in:inbox/.test(q) && !/has:attachment/.test(q) ? T : []).map(thr), getThreadById: id => { const t = T.find(x => x.id === id); return t ? thr(t) : null; },
  getMessageById: id => { for (const t of T) for (const m of t.msgs) if (m.getId() === id) return m; return null; }, getUserLabels: () => [], getUserLabelByName: () => null });
let chamadasIA = 0, guiaLida = { cnpj: "12.345.678/0001-90", competencia: "11/2026", valor: "1.240,00", tipo: "NEGOCIAL" };
g.vpeChamarIA_ = (prompt, blocos, modulo) => {
  if (/Você lê uma GUIA/.test(prompt)) return guiaLida;
  if (/assistente do SindEducação/.test(prompt)) {
    chamadasIA++;
    const linhas = prompt.split("E-MAILS:\n")[1].split("\n").filter(Boolean);
    return { resultados: linhas.map((l, i) => {
      if (/Sobre aquilo/.test(l)) return { i, tarefa: "OUTRO", confianca: 0.3, motivo: "o e-mail não diz o que a pessoa quer", pedido: "pede uma ligação" };
      if (/Rosangela|3ª parcela/.test(l)) return { i, tarefa: "GUIA_NEGOCIAL", competencia: "", valor: "", confianca: 0.9, pedido: "pede o boleto da taxa negocial, 3ª parcela" };
      if (/Planilha/.test(l)) return { i, tarefa: "GUIA_MENSALIDADE", competencia: "11/2026", confianca: 0.9, pedido: "manda a planilha para gerar a guia da mensalidade" };
      if (/linus/i.test(l)) return { i, tarefa: "GUIA_NEGOCIAL", competencia: "11/2026", valor: "R$ 1.240,00", funcionarios: "31", cnpj: "12345678000190", confianca: 0.95, pedido: "pede a guia da taxa negocial de 11/2026" };
      if (/Fatura/.test(l)) return { i, tarefa: "CONTA_PAGAR", valor: "R$ 812,40", vencimento: "10/12/2026", confianca: 0.9, pedido: "fatura de energia a pagar" };
      if (/Nota fiscal/i.test(l)) return { i, tarefa: "NOTA_FISCAL", confianca: 0.9, pedido: "nota fiscal de prestador" };
      return { i, tarefa: "OUTRO", confianca: 0.2 };
    }) };
  }
  return { resultados: (prompt.split("E-MAILS:\n")[1] || "").split("\n").filter(Boolean).map((l, i) => ({ i, tipo: /fatura|energia|Boleto Taxa/i.test(l) ? "CONTAS" : /Planilha/.test(l) ? "CONTAS" : "OUTRO" })) };
};
g.caixaFinanceiroItens(TOKEN);

b.fluxo("CAIXA INTELIGENTE · a fila de hoje");
const f = g.caixaTarefasFila(TOKEN);
b.ok(f.ok, "a fila responde", f.mensagem);
const card = (t) => (f.cards || []).find((c) => c.tarefa === t);
b.igual(card("GUIA") && card("GUIA").n, 3, "3 pedidos de guia numa tarefa só (inclui a 'planilha para gerar o boleto')", JSON.stringify((f.cards || []).map((c) => c.tarefa + ":" + c.n)));
b.ok(/2 taxa negocial/.test(card("GUIA").detalhe) && /1 mensalidade sindical/.test(card("GUIA").detalhe) && /1 com valor lido/.test(card("GUIA").detalhe), "diz os subtipos e quantos têm valor lido", card("GUIA").detalhe);
b.ok(card("CONTA") && card("CONTA").n === 1 && card("NOTA") && card("NOTA").n === 1, "conta a pagar e nota fiscal em cartões próprios");
b.ok(!card("AUTOMATICO") && f.oculto === 1, "propaganda não polui a fila (fica oculta e contada)");
b.ok(card("REVISAR") && card("REVISAR").n === 1 && f.revisar[0].assunto === "Sobre aquilo" && /não diz o que/.test(f.revisar[0].motivo), "o que o robô não entende vai para 'Para revisar', com o motivo", JSON.stringify(f.revisar[0]));

b.fluxo("CAIXA INTELIGENTE · o lote de guias");
const lote = g.caixaTarefasLote(TOKEN);
const linha = (re) => lote.linhas.find((l) => re.test(l.assunto));
b.igual(lote.linhas.length, 3, "uma linha por pedido");
const linus = linha(/LINUS/);
b.ok(linus.escola === "LINUS PAULING LTDA" && /cadastro/.test(linus.escolaOrigem) && linus.cnpj === "12345678000190", "a escola vem do cadastro, com a origem à vista", JSON.stringify([linus.escola, linus.escolaOrigem, linus.cnpj]));
b.ok(linus.subtipo === "NEGOCIAL" && linus.competencia === "11/2026" && linus.valor === "1.240,00" && linus.funcionarios === "31" && linus.situacao === "AGUARDANDO_GUIA", "tipo, mês, valor e funcionários lidos do corpo do e-mail", JSON.stringify(linus));
const sud = linha(/Planilha/);
b.ok(sud.subtipo === "MENSALIDADE" && sud.escola === "CENTRO EDUCACIONAL SUDESTE", "a planilha da escola vira guia de mensalidade, com a escola achada pelo e-mail de quem escreveu");
b.igual(linha(/3ª parcela/).situacao, "CONFERIR", "pedido sem valor nem mês fica 'a conferir'");
const antesIA = chamadasIA; g.caixaTarefasFila(TOKEN);
b.igual(chamadasIA, antesIA, "um e-mail já entendido NÃO volta à IA (custo)");

b.fluxo("CAIXA INTELIGENTE · a equipe corrige e o robô aprende");
const cor = g.caixaTarefaCorrigir("F:t7", { TAREFA: "DUVIDA" }, TOKEN);
b.ok(cor.ok && cor.entendi.tarefa === "DUVIDA" && cor.entendi.origem === "EQUIPE", "correção aceita", cor.mensagem);
const f2 = g.caixaTarefasFila(TOKEN);
b.ok(!(f2.cards || []).find((c) => c.tarefa === "REVISAR") && (f2.cards || []).find((c) => c.tarefa === "DUVIDA").n === 1, "o e-mail sai de 'Revisar' e vai para 'Dúvidas'");
const mem = ss.getSheetByName(g.ROBO_MEM_ABA).getDataRange().getValues().filter((l) => l[1] === "tarefa-email");
b.ok(mem.length === 1 && /REVISAR/.test(String(mem[0][7])) && /DUVIDA/.test(String(mem[0][8])), "a correção virou exemplo na memória do robô", JSON.stringify(mem[0]));
b.ok(!g.caixaTarefaCorrigir("F:t7", { TAREFA: "INVENTADA" }, TOKEN).ok, "tarefa inventada é recusada");

b.fluxo("CAIXA INTELIGENTE · a guia baixada casa com o pedido");
const l1 = g.caixaGuiaLer("guia-linus-11-2026.pdf", "application/pdf", "QUJD", TOKEN);
b.ok(l1.ok && l1.achou && l1.pedido.id === linus.id && l1.confere === true, "casou pelo CNPJ e competência, e o valor confere", JSON.stringify(l1));
guiaLida = { cnpj: "12.345.678/0001-90", competencia: "11/2026", valor: "1.300,00", tipo: "NEGOCIAL" };
const l2 = g.caixaGuiaLer("guia2.pdf", "application/pdf", "QUJD", TOKEN);
b.ok(l2.achou && l2.confere === false, "valor da guia diferente do pedido: avisa (confere = false)", JSON.stringify(l2.leitura));
guiaLida = { cnpj: "00.000.000/0001-00", competencia: "01/2020", valor: "10,00", tipo: "OUTRO" };
b.igual(g.caixaGuiaLer("desconhecida.pdf", "application/pdf", "QUJD", TOKEN).achou, false, "guia que não é de nenhum pedido: não casa (não chuta)");
b.igual(g.caixaGuiaLer("x.txt", "text/plain", "QUJD", TOKEN).ok, false, "só PDF ou imagem");

b.fluxo("CAIXA INTELIGENTE · responder em lote");
const txt = g.caixaGuiasTextoPadrao([], TOKEN).textos[linus.id];
b.ok(/guia da taxa negocial referente a 11\/2026, no valor de R\$ 1\.240,00/.test(txt), "o texto padrão sai com tipo, mês e valor", txt);
const r = g.caixaGuiasResponder([{ id: linus.id, texto: txt, anexos: [{ nome: "guia-linus-11-2026.pdf", tipo: "application/pdf", base64: "QUJD" }] }], TOKEN);
b.ok(r.ok && r.enviados === 1 && respostas.length === 1, "uma resposta saiu, pela resposta da própria Caixa", JSON.stringify(r));
b.ok(respostas[0].op.attachments && respostas[0].op.attachments.length === 1, "com a guia anexada");
const lote2 = g.caixaTarefasLote(TOKEN);
b.igual(lote2.linhas.length, 2, "o pedido respondido sai do lote");
b.ok(!g.caixaGuiasResponder([], TOKEN).ok, "lista vazia é recusada");

b.fluxo("CAIXA INTELIGENTE · a planilha converte texto em data/número (defeito visto na homologação: 'Sem resposta do servidor')");
const sh = ss.getSheetByName("Caixa_Tarefas"), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
const lin = sh.getDataRange().getValues().findIndex((r) => /t3$/.test(String(r[0]))) + 1; // simula o que o Google Sheets faz ao guardar "11/2026", "10/12/2026", "1.240,00" e o CNPJ
sh.getRange(lin, cab.indexOf("COMPETENCIA") + 1).setValue(new Date(2026, 10, 1)); sh.getRange(lin, cab.indexOf("VENCIMENTO") + 1).setValue(new Date(2026, 11, 10));
sh.getRange(lin, cab.indexOf("VALOR") + 1).setValue(1240); sh.getRange(lin, cab.indexOf("CNPJ") + 1).setValue(2345678000190); sh.getRange(lin, cab.indexOf("FUNCIONARIOS") + 1).setValue(31);
const fx = g.caixaTarefasFila(TOKEN), lx = g.caixaTarefasLote(TOKEN);
const temData = (o) => JSON.stringify(o, (k, v) => v).length > 0 && (function achar(x) { if (x instanceof Date) return true; if (x && typeof x === "object") return Object.keys(x).some((k) => achar(x[k])); return false; })(o);
b.ok(fx.ok && lx.ok && !temData(fx) && !temData(lx), "nada que o Apps Script não consiga devolver à tela (sem Date na resposta)");
const ll = lx.linhas.find((x) => /3ª parcela/.test(x.assunto));
b.ok(typeof ll.competencia === "string" && typeof ll.valor === "string" && typeof ll.cnpj === "string", "competência, valor e CNPJ voltam como texto", JSON.stringify([ll.competencia, ll.valor, ll.cnpj]));
b.resumo(); process.exit(process.exitCode || 0);
