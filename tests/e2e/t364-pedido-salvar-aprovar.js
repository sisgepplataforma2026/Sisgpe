/**
 * PEDIDOS POR E-MAIL · "SALVAR E APROVAR" COMO NA NOVA SOLICITAÇÃO, E O E-MAIL PADRÃO (15/12/2026).
 * Usuário: colou o e-mail da Nova solicitação — "Esse é o padrão que deve sair no email" → desenho
 * docs/mock-email-salvar-aprovar.png → "Sim, pode implementar e publica em produção".
 * Backend real (gas.js) + DOM real (jsdom). Prova: Salvar e aprovar cria a solicitação e gera o certificado sem
 * mandar nada; o envio da Nova solicitação manda o e-mail padrão (assunto nominal, "segue anexo", PDF); o pedido
 * só é concluído depois do envio; o percentual à mão vai junto; a tela mostra o botão, chama o servidor e abre o
 * envio da Nova; a resposta antiga (aba "Emitidos, aguardando envio") passa a dizer "segue anexo", com uma assinatura.
 * NÃO prova: o e-mail de verdade no Gmail, a aparência no Apps Script.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const dom = require("./dom");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
const draftOrig = g.GmailApp.createDraft;   // o envio da Nova solicitação sai pelo Gmail do projeto (o simulador bloqueia por padrão)
const SIM = require("./vpe-simulador").instalar(g, amb);
function enviarNova(prot) { const bk = g.GmailApp.createDraft; g.GmailApp.createDraft = draftOrig; try { return g.voucherEnviarPorEmail(prot, {}, TOKEN); } finally { g.GmailApp.createDraft = bk; } }
const { EXTRACOES, novaThread, CC, RG, base } = SIM;
function pedido(caso, cpf, nome, email, extra) {
  shA.appendRow([cpf, nome, "SIM", email, "27999990001", "COLEGIO ALFA"]);
  EXTRACOES[caso] = base(Object.assign({ titular: { nome: nome, cpf: cpf }, curso: "Marketing", area: "HUMANAS",
    anexos: [CC(nome, cpf, b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, nome, cpf)] }, extra || {}));
  novaThread("Voucher", email, "Voucher Marketing 2027/1. CASO:" + caso, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  return g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
}
const ped = email => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
const sol = prot => g.buscarSolicitacaoPorProtocolo_(prot).registro;
const saidas = () => { const sh = g.vpePonteAba_("Saida"); const v = sh.getDataRange().getValues(); return v.length < 2 ? [] : v.slice(1).map(l => { const o = {}; v[0].forEach((c, i) => { o[c] = l[i]; }); return o; }); };

(async function () {
  b.fluxo("Salvar e aprovar: gera o certificado e não manda nada");
  const p = pedido("ANA", "11144477735", "ANA MARIA SOUZA", "ana@exemplo.com");
  b.igual(p.ESTADO, "PRONTO", "o pedido da Ana está pronto");
  const s0 = saidas().length, o0 = amb.outbox.length;
  const r = g.voucherPedidosSalvarAprovar(p.ID_PEDIDO, {}, {}, TOKEN);
  b.ok(r.ok && /^BOLSA-/.test(r.protocolo), "Salvar e aprovar funcionou", r.mensagem);
  b.ok(/Confira os e-mails e clique em Enviar/.test(r.mensagem), "e diz o próximo passo", r.mensagem);
  b.igual(String(sol(r.protocolo).STATUS_SOLICITACAO), "EMITIDO", "a solicitação está emitida (certificado gerado)");
  b.igual(saidas().length, s0, "nenhuma resposta na conversa");
  b.igual(amb.outbox.length, o0, "nenhum e-mail saiu");
  b.igual(ped("ana@exemplo.com").ESTADO, "EMITIDO", "o pedido fica emitido, esperando o envio");
  b.igual(g.voucherPedidosConcluirEnviados(TOKEN).concluidos, 0, "sem envio, não conclui");
  b.ok(!g.voucherPedidosSalvarAprovar(p.ID_PEDIDO, {}, {}, TOKEN).ok, "não emite duas vezes");

  b.fluxo("o envio da Nova solicitação: o e-mail padrão");
  const o1 = amb.outbox.length;
  const env = enviarNova(r.protocolo);
  b.ok(env.ok, "enviou pela tela da Nova solicitação", env.mensagem);
  const m = amb.outbox.slice(o1).pop() || {};
  const html = String(m.htmlBody || (m.options && m.options.htmlBody) || m.body || "");
  b.ok(/Certificado de Bolsa de Estudo — /.test(String(m.subject || "")), "assunto padrão", m.subject);
  b.ok(/ana@exemplo\.com/.test(String(m.to || m.recipient || "")), "para quem pediu", m.to || m.recipient);
  b.ok(/segue anexo a este e-mail/.test(html) && !/retirada na sede/.test(html), "\"segue anexo\", não \"retirada na sede\"");
  b.ok(((m.options && m.options.attachments) || m.attachments || []).length === 1, "com o PDF anexo");
  b.igual(g.voucherPedidosConcluirEnviados(TOKEN).concluidos, 1, "depois do envio, o pedido é concluído");
  b.igual(ped("ana@exemplo.com").ESTADO, "CONCLUIDO", "e sai da lista");

  b.fluxo("pendência e percentual à mão");
  const pb = pedido("BIA", "52998224725", "BEATRIZ LIMA", "bia@exemplo.com", { anexos: [] });
  b.ok(pb.ESTADO !== "PRONTO", "o pedido da Bia tem pendência", pb.ESTADO);
  let rb = g.voucherPedidosSalvarAprovar(pb.ID_PEDIDO, {}, {}, TOKEN);
  b.ok(!rb.ok && rb.precisaConfirmar, "com pendência, pede a justificativa", rb.mensagem);
  rb = g.voucherPedidosSalvarAprovar(pb.ID_PEDIDO, {}, { forcar: true, justificativa: "documentos vistos no balcão", percentualManual: 80, motivoPercentual: "acordo da diretoria" }, TOKEN);
  b.ok(rb.ok, "com a justificativa, aprova", rb.mensagem);
  b.igual(String(sol(rb.protocolo).PERCENTUAL_APLICADO), "80", "com o percentual à mão (80%)");

  b.fluxo("a resposta antiga (Emitidos, aguardando envio) sai no padrão");
  const pc = pedido("CAIO", "39053344705", "CAIO DIAS", "caio@exemplo.com");
  const rc = g.voucherPedidosConferirEmitir(pc.ID_PEDIDO, {}, {}, TOKEN);
  b.ok(rc.ok, "emitido sem enviar (aba 2)", rc.mensagem);
  const s1 = saidas().length;
  const ec = g.voucherPedidosEnviarEmitidos([pc.ID_PEDIDO], TOKEN);
  const sc = saidas().slice(s1).pop() || {};
  b.ok(ec && ec.ok !== false && sc.HTML, "a resposta entrou na fila", JSON.stringify(ec).slice(0, 200));
  b.ok(/segue anexo a este e-mail/.test(sc.HTML) && !/retirada na sede/.test(sc.HTML), "com o PDF, diz \"segue anexo\" (antes: \"retirada na sede\")");
  b.igual((String(sc.HTML).match(/Atenciosamente/g) || []).length, 1, "uma assinatura só (antes vinham duas)");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
  b.fluxo("TELA · o botão e o envio da Nova solicitação");
  const pd = pedido("DUDA", "86288366757", "EDUARDA LIMA", "duda@exemplo.com");
  const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  const envios = []; win.certAbrirEnvio = prot => { envios.push(prot); const o = doc.getElementById("certEnvioOverlay"); if (o) o.classList.add("ativo"); };
  const ov = doc.createElement("div"); ov.id = "certEnvioOverlay"; doc.body.appendChild(ov);
  win.VPE.abrir(pd.ID_PEDIDO); await t.assentar(60);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(80);
  b.ok(!!botao("✅ Salvar e aprovar"), "aparece o ✅ Salvar e aprovar");
  b.ok(botao("👁 Ver prévia do certificado") && /btn-outline/.test(botao("👁 Ver prévia do certificado").className), "a prévia continua, como opção");
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(60);
  b.ok(!t.chamadas.some(c => c.fn === "voucherPedidosSalvarAprovar"), "sem marcar \"Conferi\", não faz nada");
  t.marcar("#vpeMConferi", true);
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(200);
  b.ok(t.chamadas.some(c => c.fn === "voucherPedidosSalvarAprovar"), "chama o Salvar e aprovar");
  const protD = ped("duda@exemplo.com").PROTOCOLO;
  b.igual(envios[0], protD, "e abre a tela de envio da Nova solicitação com o protocolo", JSON.stringify(envios));
  b.ok(!doc.getElementById("vpeModal").classList.contains("aberto"), "o pedido fecha");
  enviarNova(protD);
  ov.classList.remove("ativo"); await t.assentar(200);
  b.ok(t.chamadas.some(c => c.fn === "voucherPedidosConcluirEnviados"), "ao fechar o envio, confere se saiu");
  b.igual(ped("duda@exemplo.com").ESTADO, "CONCLUIDO", "e o pedido fica concluído");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
