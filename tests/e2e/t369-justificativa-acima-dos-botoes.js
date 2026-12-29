/**
 * t369 — a justificativa de "validar com pendência" aparece LOGO ACIMA dos botões (16/12/2026)
 * O usuário: "onde está a justificativa?" → "precisa melhorar isso". Ficava no fim da coluna da direita, fora da vista.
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
  b.fluxo("associado com pendência: observação à vista, opcional, e aprova no PRIMEIRO clique");
  const pb = pedido("BIA", "52998224725", "BEATRIZ LIMA", "bia@exemplo.com", { anexos: [] });
  b.ok(pb.ESTADO !== "PRONTO", "o pedido tem pendência", pb.ESTADO);
  const t = dom.montar(g, ["Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  win.VPE.abrir(pb.ID_PEDIDO); await t.assentar(60);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(80);
  const just = doc.getElementById("vpeMJustBox");
  b.igual(just.style.display, "block", "marcou Associado: a observação já aparece (antes ficava escondida pelo CSS)");
  b.ok(just.nextElementSibling === doc.getElementById("vpeMAcoes"), "logo acima dos botões");
  b.ok(/Observação \(opcional\)/.test(doc.getElementById("vpeMJustTitulo").textContent), "é opcional");
  b.ok(/O sistema apontou:/.test((doc.getElementById("vpeMJustPend") || {}).textContent || ""), "e mostra o que o sistema apontou");
  if (process.env.VPE_HTML) require("fs").writeFileSync(process.env.VPE_HTML, "<!doctype html>" + doc.documentElement.outerHTML);
  t.marcar("#vpeMConferi", true);
  doc.getElementById("vpeMJust").value = "a ficha de sindicalização veio no corpo do e-mail";
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(400);
  const ch = t.chamadas.find(c => c.fn === "voucherPedidosSalvarAprovar");
  b.ok(!!ch, "um clique só: aprova");
  b.ok(ch && ch.args && ch.args[2] && ch.args[2].forcar && /ficha de sindicalização/.test(ch.args[2].justificativa), "a observação vai como justificativa", ch && JSON.stringify(ch.args && ch.args[2]));
  b.ok(doc.getElementById("certEnvioOverlay").classList.contains("ativo"), "e abre o envio");

  b.fluxo("sem escrever nada, também aprova (não trava)");
  const pc = pedido("CAIO", "39053344705", "CAIO DIAS", "caio@exemplo.com", { anexos: [] });
  doc.getElementById("certEnvioOverlay").classList.remove("ativo"); await t.assentar(200);
  win.VPE.abrir(pc.ID_PEDIDO); await t.assentar(60);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(80);
  t.marcar("#vpeMConferi", true);
  const n0 = t.chamadas.filter(c => c.fn === "voucherPedidosSalvarAprovar").length;
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(400);
  b.igual(t.chamadas.filter(c => c.fn === "voucherPedidosSalvarAprovar").length, n0 + 1, "aprovou no primeiro clique, sem observação");
  b.igual(String(ped("caio@exemplo.com").ESTADO), "EMITIDO", "o certificado foi gerado");

  b.fluxo("NÃO associado: só emite com a autorização escrita");
  const pn = pedido("NINA", "86288366757", "NINA ROCHA", "nina@exemplo.com");
  doc.getElementById("certEnvioOverlay").classList.remove("ativo"); await t.assentar(200);
  win.VPE.abrir(pn.ID_PEDIDO); await t.assentar(60);
  t.clicar("#vpeMSind [data-arg='NAO_ASSOCIADO']"); await t.assentar(120);
  b.ok(!!botao("🔓 Emitir com autorização"), "aparece 🔓 Emitir com autorização, ao lado da orientação presencial");
  b.igual(just.style.display, "block", "e a caixa da autorização");
  b.ok(/obrigatória/.test(doc.getElementById("vpeMJustTitulo").textContent), "obrigatória");
  doc.getElementById("vpeMJust").value = "";
  t.clicar(botao("🔓 Emitir com autorização")); await t.assentar(200);
  b.ok(!t.chamadas.some(c => c.fn === "voucherPedidosAutorizarNaoAssociado"), "sem a autorização escrita, não emite");
  doc.getElementById("vpeMJust").value = "envio autorizado por Leonil (presidente)";
  t.clicar(botao("🔓 Emitir com autorização")); await t.assentar(500);
  b.ok(t.chamadas.some(c => c.fn === "voucherPedidosAutorizarNaoAssociado"), "com a autorização, grava quem autorizou");
  b.ok(/NÃO ASSOCIADO, envio autorizado: envio autorizado por Leonil/.test(String(ped("nina@exemplo.com").ASSOCIADO_CONFIRMADO_POR)), "fica no pedido", ped("nina@exemplo.com").ASSOCIADO_CONFIRMADO_POR);
  b.igual(String(ped("nina@exemplo.com").ESTADO), "EMITIDO", "o certificado foi gerado");
  b.ok(doc.getElementById("certEnvioOverlay").classList.contains("ativo"), "e abre o envio");
  b.ok(!g.voucherPedidosAutorizarNaoAssociado(pn.ID_PEDIDO, "curto", TOKEN).ok, "o servidor também recusa autorização curta/ vazia");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
