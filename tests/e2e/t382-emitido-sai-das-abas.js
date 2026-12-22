/**
 * t382 — emitido sai de toda aba que diz que falta emitir (usuário, 21/12/2026: "Se o voucher tiver sido emitido ele deveria sair
 * da caixa de entrada"; "tem que sair de todas as abas que informa que ele precisa ser emitido"; "exceto no Gestão de bolsas").
 * Certificado gerado FORA do pedido (Nova solicitação) para o mesmo CPF, beneficiário e semestre: o pedido aberto sai da
 * Entrada e da Relação nominal (CONCLUIDO / JA_EMITIDO); a solicitação continua na Gestão de bolsas; nada é enviado.
 * Fica: outro beneficiário, outro semestre, certificado ainda pendente.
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
  return g.vpeLinhas_().filter(r => r.REMETENTE_EMAIL === email).pop();   // o mais novo deste remetente
}
const ped = email => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
const sol = prot => g.buscarSolicitacaoPorProtocolo_(prot).registro;
const saidas = () => { const sh = g.vpePonteAba_("Saida"); const v = sh.getDataRange().getValues(); return v.length < 2 ? [] : v.slice(1).map(l => { const o = {}; v[0].forEach((c, i) => { o[c] = l[i]; }); return o; }); };

(async function () {
  const ab = g.vpePeriodosAbertos_(), per = ab[1];
  const p1 = pedido("J1", "11144477735", "ANDERSON EXEMPLO FERREIRA", "anderson@exemplo.com", { periodo: per });
  const p2 = pedido("J2", "52998224725", "LUCIANO EXEMPLO TRARBACH", "luciano@exemplo.com",
    { periodo: per, beneficiario: { tipo: "FILHO", nome: "LUIZA EXEMPLO TRARBACH" } });
  const p3 = pedido("J3", "12345678909", "VANESSA EXEMPLO GREGORIO", "vanessa@exemplo.com",
    { periodo: per, beneficiario: { tipo: "FILHO", nome: "PEDRO EXEMPLO GREGORIO" } });
  const p4 = pedido("J4", "39053344705", "THALITA EXEMPLO VIEIRA", "thalita@exemplo.com", { periodo: per });
  const p5 = pedido("J5", "86288366757", "WILLIAN EXEMPLO BALDI", "willian@exemplo.com", { periodo: "" });
  const emite = (cpf, nome, benef, periodo, aprovar) => g.voucherCriarSolicitacao(Object.assign({ situacaoSindical: "ASSOCIADO", cpf, nome,
    email: "x@exemplo.com", escola: "COLEGIO ALFA", curso: "Direito", modalidade: "GRADUACAO", area: "HUMANAS", regime: "SEMESTRAL",
    periodo, aprovar: aprovar !== false }, benef ? { tipoBeneficiario: "FILHO", ordemFilho: "1", beneficiario: benef, curso: "3º ano", modalidade: "ENSINO_FUNDAMENTAL" } : { tipoBeneficiario: "TITULAR" }), TOKEN);
  const e1 = emite("11144477735", "ANDERSON EXEMPLO FERREIRA", null, per);                       // titular, mesmo semestre → sai
  const e2 = emite("52998224725", "LUCIANO EXEMPLO TRARBACH", "Luiza Trarbach", per);             // filha, nome mais curto → sai
  const e3 = emite("12345678909", "VANESSA EXEMPLO GREGORIO", "MARIA EXEMPLO GREGORIO", per);     // outro filho → fica
  const e4 = emite("39053344705", "THALITA EXEMPLO VIEIRA", null, ab[0]);                         // outro semestre → fica
  const e5 = emite("86288366757", "WILLIAN EXEMPLO BALDI", null, per);                            // pedido sem semestre, cert de semestre aberto → sai
  b.ok([e1, e2, e3, e4, e5].every(x => x && x.ok), "certificados gerados pela Nova solicitação", [e1, e2, e3, e4, e5].map(x => x && (x.ok ? x.protocolo : x.mensagem)).join(" | "));
  const est = id => { const r = g.vpeLinhas_().find(x => x.ID_PEDIDO === id); return r.ESTADO + "/" + (r.ACAO || "") + "/" + (r.PROTOCOLO || ""); };
  const o0 = amb.outbox.length, s0 = saidas().length;

  b.fluxo("abrir a Entrada já tira da Entrada quem tem certificado emitido");
  const pn = g.voucherPedidosPainel("", TOKEN);
  b.ok(pn.ok !== false, "Entrada carregou", pn.mensagem);
  b.ok(new RegExp("^CONCLUIDO/JA_EMITIDO/" + e1.protocolo + "$").test(est(p1.ID_PEDIDO)), "Anderson (titular): saiu, com o protocolo", est(p1.ID_PEDIDO));
  b.ok(/^CONCLUIDO\/JA_EMITIDO/.test(est(p2.ID_PEDIDO)), "a filha do Luciano (nome escrito mais curto): saiu", est(p2.ID_PEDIDO));
  b.ok(/^CONCLUIDO\/JA_EMITIDO/.test(est(p5.ID_PEDIDO)), "pedido sem semestre, certificado do semestre aberto: saiu", est(p5.ID_PEDIDO));
  b.ok(!/CONCLUIDO/.test(est(p3.ID_PEDIDO)), "o Pedro (outro filho, sem certificado): fica", est(p3.ID_PEDIDO));
  b.ok(!/CONCLUIDO/.test(est(p4.ID_PEDIDO)), "Thalita (certificado de outro semestre): fica", est(p4.ID_PEDIDO));
  const itP = id => (pn.itens || []).find(x => x.id === id);
  b.ok(itP(p1.ID_PEDIDO) && itP(p1.ID_PEDIDO).estado === "CONCLUIDO" && itP(p3.ID_PEDIDO).estado !== "CONCLUIDO",
    "a lista da Entrada já vem com ele concluído (a tela só mostra os abertos)");
  b.fluxo("Relação nominal: some dos pendentes; Gestão de bolsas: continua");
  const rl = g.voucherPedidosRelacao("", TOKEN);
  const pend = (rl.itens || []).filter(x => x.pendente).map(x => x.id);
  b.ok(rl.ok && pend.indexOf(p1.ID_PEDIDO) === -1 && pend.indexOf(p2.ID_PEDIDO) === -1 && pend.indexOf(p3.ID_PEDIDO) > -1, "Relação: emitidos fora dos pendentes, o Pedro continua", pend.join(","));
  b.ok(g.voucherJaEmitidosDoCpf("11144477735", TOKEN).itens.some(x => x.protocolo === e1.protocolo), "o certificado continua na Gestão de bolsas");
  b.igual(amb.outbox.length - o0 + saidas().length - s0, 0, "nenhum e-mail saiu");
  b.fluxo("CPF com zero na frente: a planilha guarda como NÚMERO (caso real de 22/12/2026, BOLSA-2026-000217)");
  const p8 = pedido("J8", "01234567890", "RAFAEL EXEMPLO ZERO", "rafael@exemplo.com", { periodo: per });
  const e8 = emite("01234567890", "RAFAEL EXEMPLO ZERO", null, per);
  b.ok(e8 && e8.ok, "certificado do CPF 012… gerado", e8 && e8.mensagem);
  const shS = ss.getSheetByName(g.VOUCHER_ABA_SOLICITACOES), vS = shS.getDataRange().getValues();
  const cC = vS[0].indexOf("CPF_SOLICITANTE"), cP = vS[0].indexOf("NUMERO_PROTOCOLO");
  const lin = vS.findIndex(l => String(l[cP]) === e8.protocolo);
  shS.getRange(lin + 1, cC + 1).setValue(1234567890);   // como a produção guarda: número, sem o zero
  b.igual(String(shS.getRange(lin + 1, cC + 1).getValue()), "1234567890", "na planilha o CPF ficou com 10 dígitos, como em produção");
  b.ok(!/CONCLUIDO/.test(est(p8.ID_PEDIDO)), "antes de abrir a Entrada, o pedido está aberto", est(p8.ID_PEDIDO));
  g.voucherPedidosPainel("", TOKEN);
  b.ok(new RegExp("^CONCLUIDO/JA_EMITIDO/" + e8.protocolo + "$").test(est(p8.ID_PEDIDO)), "abrir a Entrada tira o pedido, com o protocolo", est(p8.ID_PEDIDO));
  const rl8 = g.voucherPedidosRelacao("", TOKEN);
  b.ok(rl8.ok && !(rl8.itens || []).some(x => x.id === p8.ID_PEDIDO && x.pendente), "Lista nominal: fora dos pendentes");
  b.igual(amb.outbox.length - o0 + saidas().length - s0, 0, "nenhum e-mail saiu");
  b.fluxo("e-mail que chega DEPOIS do certificado (\"não recebi\") fica, para resposta");
  SIM.datarAgora();
  const p7 = pedido("J7", "11144477735", "ANDERSON EXEMPLO FERREIRA", "anderson@exemplo.com", { periodo: per });
  g.voucherPedidosPainel("", TOKEN);
  b.ok(!/CONCLUIDO/.test(est(p7.ID_PEDIDO)), "o novo e-mail do Anderson fica na Entrada", est(p7.ID_PEDIDO));
  b.fluxo("certificado ainda pendente (não aprovado) não tira ninguém");
  const p6 = pedido("J6", "24843803483", "ZENAIDE EXEMPLO", "zenaide@exemplo.com", { periodo: per });
  emite("24843803483", "ZENAIDE EXEMPLO", null, per, false);
  g.voucherPedidosPainel("", TOKEN);
  b.ok(!/CONCLUIDO/.test(est(p6.ID_PEDIDO)), "solicitação pendente: o pedido fica", est(p6.ID_PEDIDO));
  b.resumo();
  process.exit(process.exitCode || 0);
})();
