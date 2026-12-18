/**
 * t380 — não associado só recebe a orientação presencial (caso real da Gabriela, 18/12/2026: saiu o pedido de RG/CNH com
 * "o voucher será emitido e encaminhado por este e-mail" — "não foi isso que foi acordado e aprovado"). Prova: o servidor
 * recusa, no envio para não associado, texto que não é a orientação presencial; a tela só mostra o botão com a orientação já
 * montada na caixa; reaberto já marcado como não associado, a caixa volta a ter a orientação (não o pedido de documento).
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
  const p = pedido("GAB", "11144477735", "GABRIELA EXEMPLO", "gabriela@exemplo.com", { anexos: [] });
  const falta = "Olá, Gabriela! Recebemos sua solicitação de voucher de bolsa de estudos. Para darmos andamento ao seu pedido, pedimos que responda a este e-mail com: • RG ou CNH; Assim que recebermos, o voucher será emitido e encaminhado por este mesmo e-mail.";
  b.fluxo("servidor: para não associado, só a orientação presencial");
  const o0 = amb.outbox.length, s0 = saidas().length;
  const r1 = g.voucherPedidosResponder(p.ID_PEDIDO, "SEDE", falta, TOKEN);
  b.ok(!r1.ok && /orientação presencial/.test(r1.mensagem), "recusa o pedido de RG/CNH como orientação presencial", r1.mensagem);
  b.igual(amb.outbox.length - o0 + saidas().length - s0, 0, "nada saiu");
  const pres = g.voucherPedidosTextoPresencial(p.ID_PEDIDO, {}, TOKEN).texto;
  b.ok(/presencial/i.test(pres), "a orientação presencial é montada pelo sistema");
  b.fluxo("recesso de 21/12/2026 a 20/01/2027 (usuário, 18/12/2026)");
  const tr = g.vpeTextoPresencial_({}, new Date(2026, 11, 18, 17));
  b.ok(/^Boa tarde!\n\nInformamos que o SINDEDUCAÇÃO-ES estará em recesso no período de 21\/12\/2026 a 20\/01\/2027/.test(tr) && /presencialmente na sede do sindicato, a partir de 21\/01\/2027/.test(tr) &&
    /\n\nPermanecemos à disposição para esclarecimentos\.\n\nDesejamos a você e à sua família um Feliz Natal e um próspero Ano Novo!\n\nAtenciosamente,\nMarcelha Aline\nAdministrativo \/ Secretaria\nSINDEDUCAÇÃO-ES\n📞 \(27\) 99735-8900\n✉️ secretaria@sindeducacao\.com$/.test(tr),
    "até 20/01/2027 sai o texto do recesso, o do usuário, com espaçamento", tr.slice(0, 200));
  b.ok(!/responda a este e-mail com|ser[áa] emitido e encaminhado/.test(tr), "sem pedido de documento por e-mail");
  b.fluxo("votos de fim de ano, ajustando no tempo; após janeiro de 2027, nada");
  const voto = d => (g.vpeTextoPresencial_({}, d).match(/Desejamos a você e à sua família [^\n]*/) || [""])[0];
  b.ok(/Feliz Natal e um próspero Ano Novo/.test(voto(new Date(2026, 11, 24, 10))), "até o Natal: Feliz Natal e próspero Ano Novo");
  b.ok(/um próspero Ano Novo!$/.test(voto(new Date(2026, 11, 28, 10))) && !/Natal/.test(voto(new Date(2026, 11, 28, 10))), "de 26 a 31/12: próspero Ano Novo");
  b.ok(/feliz e próspero 2027/.test(voto(new Date(2027, 0, 10, 10))), "no recesso de janeiro: feliz 2027");
  b.ok(/feliz e próspero 2027/.test(voto(new Date(2027, 0, 25, 10))) && /^Bom dia!\n\nVerificamos/.test(g.vpeTextoPresencial_({}, new Date(2027, 0, 25, 10))), "fim de janeiro: mensagem padrão, com o voto");
  b.igual(voto(new Date(2027, 1, 1, 10)), "", "a partir de fevereiro de 2027: sem voto");
  b.ok(!/recesso/.test(g.vpeTextoPresencial_({}, new Date(2027, 0, 21, 9))) && /^Bom dia!\n\nVerificamos que você não consta/.test(g.vpeTextoPresencial_({}, new Date(2027, 0, 21, 9))), "a partir de 21/01/2027 volta a mensagem padrão");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  b.fluxo("tela: o botão só aparece com a orientação na caixa");
  const t = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  win.VPE.abrir(p.ID_PEDIDO); await t.assentar(200);
  const bt = () => doc.querySelector("#vpeMAcoes [data-vpe='responder'][data-arg='SEDE']");
  t.clicar("#vpeMSind [data-arg='NAO_ASSOCIADO']");
  b.ok(!bt(), "logo após marcar, enquanto a orientação carrega: sem botão de enviar", doc.getElementById("vpeMAcoes").textContent.slice(0, 120));
  await t.assentar(300);
  b.ok(!!bt() && /presencial/i.test(doc.getElementById("vpeMResposta").value) && !/responda a este e-mail com/.test(doc.getElementById("vpeMResposta").value),
    "com a orientação montada, o botão aparece e o texto é o presencial");
  b.fluxo("reaberto já marcado como não associado");
  win.VPE.fechar && win.VPE.fechar(); await t.assentar(50);
  win.VPE.abrir(p.ID_PEDIDO); await t.assentar(400);
  const txt = doc.getElementById("vpeMResposta").value;
  b.ok(/presencial/i.test(txt) && !/responda a este e-mail com/.test(txt), "a caixa volta com a orientação presencial", txt.slice(0, 120));
  b.ok(!!bt(), "e o botão de enviar");
  t.clicar(bt()); await t.assentar(400);
  const reg = g.vpeLinhas_().find(r => r.ID_PEDIDO === p.ID_PEDIDO);
  b.igual(reg.ACAO, "ENCAMINHADO_SEDE", "enviou a orientação presencial e concluiu");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
