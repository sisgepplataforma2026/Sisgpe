/**
 * CAIXA INTELIGENTE · A TELA (02/12/2026; desenho aprovado: docs/mock-caixa-inteligente-integrada.png e mock-caixa-fila-guias-lote.png).
 * Backend real (CaixaTarefas.gs), tela real (jsdom), Gmail e IA FALSOS, dados FICTÍCIOS. Prova: botão "Minha fila de hoje", cartões por tarefa,
 * "Para revisar" com correção, lote de guias, soltar a guia (casa e confere o valor), enviar só com 2 cliques, quadro "Entendi" ao abrir o e-mail.
 * NÃO PROVA: o arrastar de arquivo com o mouse no navegador real, o visual em tela real, nem Gmail/IA de verdade.
 */
const b = require("./base");
const dom = require("./dom");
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

g.caixaFinanceiroItens(TOKEN);

if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
const t = dom.montar(g, ["VoucherPedidosEmailUI.html", "CaixaSecretariaUI.html", "CaixaTarefasUI.html"], { token: TOKEN });
const doc = t.doc, win = t.win, el = (id) => doc.getElementById(id);
(async function () {
  b.fluxo("CAIXA INTELIGENTE · a tela");
  Object.defineProperty(win, "innerWidth", { value: 1400, configurable: true });
  win.cxsIniciar(); await t.assentar(300);
  b.ok(!!el("cxtBtnFila"), "botão 'Minha fila de hoje' ao lado de Novo e-mail");
  t.clicar("#cxtBtnFila"); await t.assentar(400);
  b.ok(el("cxtFila").classList.contains("on"), "a janela da fila abre");
  const txt = el("cxtFilaCorpo").textContent;
  b.ok(/Pedidos de guia sindical/.test(txt) && /3/.test(txt) && /Contas a pagar/.test(txt) && /Notas fiscais/.test(txt), "cartões por tarefa", txt.slice(0, 200));
  b.ok(/Para revisar/.test(txt) && /Sobre aquilo/.test(txt), "bloco 'Para revisar' com o e-mail que o robô não entendeu");
  const it = doc.querySelector("#cxtFilaCorpo .cxt-rev .it");
  it.querySelector("[data-k=tarefa]").value = "DUVIDA";
  t.clicar("#cxtFilaCorpo .cxt-rev .it [data-cxt='corrigir']"); await t.assentar(400);
  b.ok(t.chamadas.some((c) => c.fn === "caixaTarefaCorrigir"), "a correção vai ao servidor");
  b.passo("Lote de guias");
  t.clicar("#cxtFilaCorpo [data-cxt='lote']"); await t.assentar(500);
  b.ok(el("cxtLote").classList.contains("on") && doc.querySelectorAll("#cxtLoteTab tr[data-id]").length === 3, "lote com uma linha por pedido");
  b.ok(/LINUS PAULING/.test(el("cxtLoteTab").textContent) && /1\.240,00/.test(el("cxtLoteTab").textContent), "escola e valor à vista");
  b.ok(el("cxtEnviar").disabled, "enviar começa desligado");
  const arq = new win.File([new win.Uint8Array([65, 66, 67])], "guia-linus-11-2026.pdf", { type: "application/pdf" });
  const r = el("cxtArq"); Object.defineProperty(r, "files", { value: [arq], configurable: true });
  r.dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(800);
  b.ok(/confere/.test(el("cxtConf").textContent), "guia solta: casou e o valor confere", el("cxtConf").textContent);
  b.ok(!el("cxtEnviar").disabled && /Enviar 1 resposta/.test(el("cxtEnviar").textContent), "agora dá para enviar 1 resposta");
  t.clicar("#cxtEnviar"); await t.assentar(50);
  b.ok(!respostas.length && /Confirmar/.test(el("cxtEnviar").textContent), "o primeiro clique só pede confirmação (nada sai)");
  t.clicar("#cxtEnviar"); await t.assentar(800);
  b.igual(respostas.length, 1, "o segundo clique envia a resposta, com a guia");
  b.passo("Quadro Entendi no e-mail aberto");
  t.clicar("[data-cxt='fechar'][data-arg='cxtLote']");
  const linha = [...doc.querySelectorAll("#cxsLista .cxs-item")].find((x) => /Fatura de energia/.test(x.textContent));
  if (!linha) { b.ok(false, "linha da fatura na lista"); b.resumo(); return; }
  linha.querySelector("[data-cxs='abrir']").dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await t.assentar(800);
  b.ok(!!el("cxtEntendi") && /Entendi/.test(el("cxtEntendi").textContent) && /Contas a pagar/.test(el("cxtEntendi").textContent), "o quadro 'Entendi' aparece no e-mail aberto", el("cxtEntendi") && el("cxtEntendi").textContent.slice(0, 120));
  b.resumo(); process.exit(process.exitCode || 0);
})();
