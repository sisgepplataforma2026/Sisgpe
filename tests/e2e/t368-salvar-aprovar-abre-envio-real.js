/**
 * t368 — "Salvar e aprovar" do pedido por e-mail abre o envio DE VERDADE (16/12/2026)
 *
 * O QUE ORIGINOU: o usuário aprovou a Jhuly e "ele está vindo para essa tela" (Emitidos), sem abrir o envio.
 * A tela chamava window.envAbrir, que não existe na página: Scripts_Certificado.html roda dentro de uma
 * função e publica o envio como window.certAbrirEnvio. O t364 não pegou porque CRIAVA um window.envAbrir
 * falso. Aqui as duas telas reais são montadas juntas, sem nada falso no meio.
 */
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
  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  b.fluxo("Salvar e aprovar com a tela de Solicitações REAL");
  const pd = pedido("DUDA", "86288366757", "EDUARDA LIMA", "duda@exemplo.com");
  const t = dom.montar(g, ["Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  b.ok(typeof win.envAbrir !== "function" && typeof win.certAbrirEnvio === "function",
    "a página publica o envio como certAbrirEnvio (envAbrir não existe fora da tela de Solicitações)");
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  win.VPE.abrir(pd.ID_PEDIDO); await t.assentar(60);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(80);
  t.marcar("#vpeMConferi", true);
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(400);
  b.ok(!doc.getElementById("vpeModal").classList.contains("aberto"), "o pedido fecha");
  b.ok(/\bon\b/.test(doc.getElementById("vpeAbaSolicitacoes").className), "vai para a aba de Solicitações");
  const ov = doc.getElementById("certEnvioOverlay");
  b.ok(ov && ov.classList.contains("ativo"), "e a tela de ENVIO abre (antes não abria)");
  b.igual((doc.getElementById("certEnvNome") || {}).textContent, "EDUARDA LIMA", "com a pessoa certa");
  b.igual((doc.getElementById("certEnvSub") || {}).textContent, ped("duda@exemplo.com").PROTOCOLO, "e o protocolo do certificado gerado");
  ov.classList.remove("ativo"); await t.assentar(200);
  b.ok(/\bon\b/.test(doc.getElementById("vpeAbaPedidos").className), "fechou o envio: volta sozinho para a Entrada, para o próximo e-mail");

  b.fluxo("Emitidos: 📧 Enviar abre o mesmo envio e volta para Emitidos");
  const pe = pedido("EVA", "52998224725", "EVA MATOS", "eva@exemplo.com");
  const re = g.voucherPedidosConferirEmitir(pe.ID_PEDIDO, {}, {}, TOKEN);
  b.ok(re.ok, "um voucher emitido, aguardando envio", re.mensagem);
  t.clicar("#vpeAbaEmitidos"); await t.assentar(200);
  const protE = ped("eva@exemplo.com").PROTOCOLO;
  const bt = doc.querySelector("#vpeEmiLista [data-vpe='enviarUm'][data-arg='" + protE + "']");
  b.ok(!!bt, "a linha tem o botão 📧 Enviar");
  t.clicar(bt); await t.assentar(300);
  b.ok(ov.classList.contains("ativo"), "abre o envio da Nova solicitação");
  b.igual(doc.getElementById("certEnvSub").textContent, protE, "com o protocolo certo");
  ov.classList.remove("ativo"); await t.assentar(200);
  b.ok(/\bon\b/.test(doc.getElementById("vpeAbaEmitidos").className), "fechou: volta para Emitidos");

  b.fluxo("resposta pela conversa: sem o e-mail \"Item compartilhado\" do Google");
  const ins = []; const drvOrig = g.Drive;
  g.Drive = Object.assign({}, drvOrig || {}, { Permissions: { insert: (res, id, opt) => { ins.push({ res, id, opt }); return {}; } } });
  const avOrig = g.DriveApp.getFileById; let viewer = 0;
  g.DriveApp.getFileById = function (id) { const f = avOrig.call(g.DriveApp, id); if (f) f.addViewer = () => { viewer++; }; return f; };
  try { g.voucherPedidosEnviarEmitidos([pe.ID_PEDIDO], TOKEN); } finally { g.Drive = drvOrig; g.DriveApp.getFileById = avOrig; }
  b.ok(ins.length >= 1 && ins.every(x => x.opt && x.opt.sendNotificationEmails === false && x.res.role === "reader"), "o acesso ao PDF é dado SEM notificação do Google", JSON.stringify(ins).slice(0, 200));
  b.igual(viewer, 0, "o addViewer (que manda o aviso) não é usado");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
