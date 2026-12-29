/**
 * t370 — Nova solicitação: "já tem voucher?" assim que o CPF fica completo (16/12/2026)
 * O usuário: "a partir do momento que eu colocar o nome e o CPF, o sistema tem que informar que aquele voucher
 * foi emitido na data tal, semestre tal, para tal pessoa".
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
  b.fluxo("o servidor: os vouchers do CPF, com data de emissão e envio");
  const p = pedido("ANA", "11144477735", "ANA MARIA SOUZA", "ana@exemplo.com");
  const r = g.voucherPedidosSalvarAprovar(p.ID_PEDIDO, {}, {}, TOKEN);
  b.ok(r.ok, "um voucher emitido para a Ana", r.mensagem);
  const j = g.voucherJaEmitidosDoCpf("111.444.777-35", TOKEN);
  b.ok(j.ok && j.itens.length === 1, "acha 1 voucher pelo CPF", JSON.stringify(j).slice(0, 300));
  const it = j.itens[0] || {};
  b.igual(it.protocolo, r.protocolo, "com o protocolo");
  b.igual(it.periodo, "2027/1", "o semestre");
  b.ok(/^\d{2}\/\d{2}\/\d{4}$/.test(it.emitidoEm), "a data de emissão", it.emitidoEm);
  b.igual(it.enviadoEm, "", "ainda não enviado");
  enviarNova(r.protocolo);
  b.ok(/^\d{2}\/\d{2}\/\d{4}$/.test(g.voucherJaEmitidosDoCpf("11144477735", TOKEN).itens[0].enviadoEm), "depois do envio, a data do envio");
  b.igual(g.voucherJaEmitidosDoCpf("52998224725", TOKEN).itens.length, 0, "CPF sem voucher: lista vazia");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  b.fluxo("a tela: o aviso aparece ao digitar o CPF, antes do resto");
  const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  if (typeof win.initCertificadoAdmin === "function") { win.initCertificadoAdmin(); await t.assentar(200); }
  win.certAbrirNovaSolicitacao(); await t.assentar(200);
  t.digitar("#certNvCpf", "111.444.777-35"); await t.assentar(700);
  const box = doc.getElementById("certNvJa");
  b.ok(box && box.style.display !== "none", "a faixa aparece só com o CPF");
  b.ok(/Já tem voucher para 2027\/1/.test(box.textContent), "diz que já tem voucher no semestre", box.textContent.slice(0, 200));
  b.ok(box.textContent.indexOf(r.protocolo) >= 0 && /emitido em/.test(box.textContent) && /enviado ✓/.test(box.textContent), "com protocolo, data de emissão e envio");
  t.digitar("#certNvCpf", "529.982.247-25"); await t.assentar(700);
  b.ok(box.style.display === "none", "outro CPF, sem voucher: a faixa some");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
