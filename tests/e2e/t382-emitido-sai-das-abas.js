/**
 * t382 — emitido sai de toda aba que diz que falta emitir (usuário, 21/12/2026: "Se o voucher tiver sido emitido ele deveria sair
 * da caixa de entrada"; "tem que sair de todas as abas que informa que ele precisa ser emitido"; "exceto no Gestão de bolsas").
 * Certificado gerado FORA do pedido (Nova solicitação) para o mesmo CPF, beneficiário e semestre: o pedido aberto sai da
 * Entrada e da Relação nominal (CONCLUIDO / JA_EMITIDO); a solicitação continua na Gestão de bolsas; nada é enviado.
 * Fica: outro beneficiário, semestre posterior ao da bolsa, certificado ainda pendente.
 * 22/12/2026: CPF com zero na frente (a planilha guarda número), pedido sem CPF lido (e-mail / nome completo), semestre que
 * já passou com bolsa posterior, e-mail que chega depois da bolsa (agora sai também), e a aba "Emitidos, aguardando envio".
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
  if (cpf) shA.appendRow([cpf, nome, "SIM", email, "27999990001", "COLEGIO ALFA"]);   // sem CPF lido, a linha não pode entrar com o nome curto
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
  const emite = (cpf, nome, benef, periodo, aprovar, email) => g.voucherCriarSolicitacao(Object.assign({ situacaoSindical: "ASSOCIADO", cpf, nome,
    email: email || "x@exemplo.com", escola: "COLEGIO ALFA", curso: "Direito", modalidade: "GRADUACAO", area: "HUMANAS", regime: "SEMESTRAL",
    periodo, aprovar: aprovar !== false }, benef ? { tipoBeneficiario: "FILHO", ordemFilho: "1", beneficiario: benef, curso: "3º ano", modalidade: "ENSINO_FUNDAMENTAL" } : { tipoBeneficiario: "TITULAR" }), TOKEN);
  const e1 = emite("11144477735", "ANDERSON EXEMPLO FERREIRA", null, per);                       // titular, mesmo semestre → sai
  const e2 = emite("52998224725", "LUCIANO EXEMPLO TRARBACH", "Luiza Trarbach", per);             // filha, nome mais curto → sai
  const e3 = emite("12345678909", "VANESSA EXEMPLO GREGORIO", "MARIA EXEMPLO GREGORIO", per);     // outro filho → sai também (22/12, 20h51: a pessoa)
  const e4 = emite("39053344705", "THALITA EXEMPLO VIEIRA", null, ab[0]);                         // bolsa de semestre ANTERIOR ao pedido (renovação) → fica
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
  /* 22/12/2026, 20h51: "verificar o nome da pessoa. Se o nome da pessoa estiver no gestão de bolsa, ele não deve nem aparecer." */
  b.ok(/^CONCLUIDO\/JA_EMITIDO/.test(est(p3.ID_PEDIDO)), "o pedido da Vanessa para o Pedro: a Vanessa está na Gestão de bolsas neste semestre → sai", est(p3.ID_PEDIDO));
  b.ok(!/CONCLUIDO/.test(est(p4.ID_PEDIDO)), "Thalita (tem a bolsa do semestre anterior e pede a renovação): fica", est(p4.ID_PEDIDO));
  const itP = id => (pn.itens || []).find(x => x.id === id);
  b.ok(itP(p1.ID_PEDIDO) && itP(p1.ID_PEDIDO).estado === "CONCLUIDO" && itP(p4.ID_PEDIDO).estado !== "CONCLUIDO",
    "a lista da Entrada já vem com ele concluído (a tela só mostra os abertos)");
  b.fluxo("Relação nominal: some dos pendentes; Gestão de bolsas: continua");
  const rl = g.voucherPedidosRelacao("", TOKEN);
  const pend = (rl.itens || []).filter(x => x.pendente).map(x => x.id);
  b.ok(rl.ok && pend.indexOf(p1.ID_PEDIDO) === -1 && pend.indexOf(p2.ID_PEDIDO) === -1 && pend.indexOf(p3.ID_PEDIDO) === -1 && pend.indexOf(p4.ID_PEDIDO) > -1, "Relação: emitidos fora dos pendentes, a renovação da Thalita continua", pend.join(","));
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
  b.fluxo("22/12/2026: \"se a bolsa for emitida, ele não precisa nem visualizar\" — vale também para o e-mail que chega DEPOIS");
  SIM.datarAgora();
  const p7 = pedido("J7", "11144477735", "ANDERSON EXEMPLO FERREIRA", "anderson@exemplo.com", { periodo: per });
  g.voucherPedidosPainel("", TOKEN);
  b.ok(/^CONCLUIDO\/JA_EMITIDO/.test(est(p7.ID_PEDIDO)), "o novo e-mail do Anderson também sai (a bolsa já está na Gestão)", est(p7.ID_PEDIDO));

  b.fluxo("a IA não leu o CPF: acha a bolsa pelo e-mail de quem mandou, ou pelo nome completo do titular");
  const e9 = emite("15350946056", "SAMIRA EXEMPLO BATISTA DEUS", null, per, true, "samira@exemplo.com");
  const p9 = pedido("J9", "", "SAMIRA EXEMPLO BATISTA DEUS", "samira@exemplo.com", { periodo: per });
  const e10 = emite("71428793860", "UESLEI EXEMPLO MASCARELLO FERRARI", "RAPHAEL EXEMPLO FERRARI", per, true, "ueslei@escola.com");
  const p10 = pedido("J10", "", "UESLEI EXEMPLO MASCARELLO FERRARI", "ueslei.outro@exemplo.com",
    { periodo: per, beneficiario: { tipo: "FILHO", nome: "RAPHAEL EXEMPLO FERRARI" } });
  const p11 = pedido("J11", "", "ANA EXEMPLO", "ana.sem.bolsa@exemplo.com", { periodo: per });
  b.ok(e9.ok && e10.ok, "bolsas geradas", (e9.mensagem || "") + " " + (e10.mensagem || ""));
  g.voucherPedidosPainel("", TOKEN);
  b.ok(/^CONCLUIDO\/JA_EMITIDO/.test(est(p9.ID_PEDIDO)), "sem CPF, mesmo e-mail: sai", est(p9.ID_PEDIDO));
  b.ok(/^CONCLUIDO\/JA_EMITIDO/.test(est(p10.ID_PEDIDO)), "sem CPF, outro e-mail, nome completo do titular e o filho batem: sai", est(p10.ID_PEDIDO));
  b.ok(!/CONCLUIDO/.test(est(p11.ID_PEDIDO)), "sem CPF e sem bolsa: fica", est(p11.ID_PEDIDO));

  b.fluxo("pedido de semestre que já passou, com bolsa de semestre posterior para o mesmo beneficiário: sai");
  const p12 = pedido("J12", "39053344705", "THALITA EXEMPLO VIEIRA", "thalita2@exemplo.com", { periodo: "2025/2" });
  g.voucherPedidosPainel("", TOKEN);
  b.ok(/^CONCLUIDO\/JA_EMITIDO/.test(est(p12.ID_PEDIDO)), "Thalita pediu 2025/2 e já tem a de " + ab[0] + ": sai", est(p12.ID_PEDIDO));
  b.ok(!/CONCLUIDO/.test(est(p4.ID_PEDIDO)), "o pedido dela de " + per + " (posterior à bolsa) continua", est(p4.ID_PEDIDO));

  b.fluxo("pelo NOME da pessoa: a IA leu o filho como titular, sem CPF e de outro e-mail → sai; nome curto não basta → fica");
  const e15 = emite("46895727043", "JULIANA EXEMPLO MACHADO DUARTE", "MIGUEL EXEMPLO MACHADO CABELINO", per, true, "juliana@exemplo.com");
  const p15 = pedido("J15", "", "MIGUEL EXEMPLO MACHADO CABELINO", "secretaria.escola@exemplo.com", { periodo: per });
  const e16 = emite("23456789092", "ANA MARIA EXEMPLO SOUZA", null, per, true, "anamaria@exemplo.com");
  shA.appendRow(["1", "ANA MARIA EXEMPLO SOUZA", "SIM", "k@b.com", "27", "X"]); shA.appendRow(["2", "ANA PAULA SOUZA", "SIM", "l@b.com", "27", "X"]);   // nome comum: várias na base
  const p16 = pedido("J16", "", "ANA SOUZA", "ana.outra@exemplo.com", { periodo: per });
  b.ok(e15.ok && e16.ok, "bolsas geradas", (e15.mensagem || "") + " " + (e16.mensagem || ""));
  g.voucherPedidosPainel("", TOKEN);
  b.ok(new RegExp("^CONCLUIDO/JA_EMITIDO/" + e15.protocolo + "$").test(est(p15.ID_PEDIDO)), "o nome do Miguel está na Gestão (como beneficiário): sai", est(p15.ID_PEDIDO));
  b.ok(!/CONCLUIDO/.test(est(p16.ID_PEDIDO)), "\"ANA SOUZA\" (2 palavras) não basta para dizer que é a Ana Maria: fica", est(p16.ID_PEDIDO));

  b.fluxo("28/12/2026: nome curto que aponta para UMA pessoa (caso Josiana Napoleao) e o RH que manda pedido de várias pessoas");
  shA.appendRow(["35791357915", "JOSIANA NAPOLEÃO FERREIRA BEZERRA", "SIM", "outro@exemplo.com", "27", "COLEGIO ALFA"]);
  const e20 = emite("35791357915", "JOSIANA NAPOLEÃO FERREIRA BEZERRA", "CLARA NAPOLEÃO BEZERRA", per, true, "josi@casa.com");
  const p20 = pedido("J20", "", "JOSIANA NAPOLEAO", "josiana@exemplo.com", { periodo: per });
  const e21 = emite("71428793860", "UESLEI EXEMPLO MASCARELLO FERRARI", "MARIA LUISA FAVALESSA", per, true, "rh@multi.com");
  const p21 = pedido("J21", "", "VITORIA SANTOS PRADO", "rh@multi.com", { periodo: per });
  b.ok(e20.ok && e21.ok, "bolsas geradas", (e20.mensagem || "") + (e21.mensagem || ""));
  g.voucherPedidosPainel("", TOKEN);
  b.ok(/^CONCLUIDO\/JA_EMITIDO/.test(est(p20.ID_PEDIDO)), "Josiana Napoleao: sai", est(p20.ID_PEDIDO));
  b.ok(!/CONCLUIDO/.test(est(p21.ID_PEDIDO)), "outra pessoa, pelo e-mail do mesmo RH: fica", est(p21.ID_PEDIDO));
  { const r = g.vpeLinhas_().find(x => x.ID_PEDIDO === p21.ID_PEDIDO); r.ESTADO = "CONCLUIDO"; r.ACAO = "JA_EMITIDO"; r.PROTOCOLO = e21.protocolo; g.vpeGravar_(r); }
  g.voucherPedidosPainel("", TOKEN);
  b.ok(!/CONCLUIDO/.test(est(p21.ID_PEDIDO)), "a que tinha saído por engano volta à Entrada", est(p21.ID_PEDIDO));
  shA.appendRow(["24843803483", "ANDREIA COSTA LIMA", "SIM", "a@b.com", "27", "X"]); shA.appendRow(["86288366757", "ANDREIA PAULA COSTA", "SIM", "c@b.com", "27", "X"]);
  const e22 = emite("24843803483", "ANDREIA COSTA LIMA", null, per, true, "a@b.com");
  const p22 = pedido("J22", "", "ANDREIA COSTA", "andreia@exemplo.com", { periodo: per });
  g.voucherPedidosPainel("", TOKEN);
  b.ok(e22.ok && !/CONCLUIDO/.test(est(p22.ID_PEDIDO)), "duas Andreias Costa na base: não adivinha, fica", est(p22.ID_PEDIDO));

  b.fluxo("\"Emitidos, aguardando envio\": bolsa gerada fica só na Gestão de bolsas (22/12/2026, 20h51) — enviada ou não");
  const e13 = emite("82176254090", "BRUNO EXEMPLO ENVIADO", null, per);
  const e14 = emite("54327617008", "CARLA EXEMPLO NAO ENVIADA", null, per);
  const p13 = pedido("J13", "82176254090", "BRUNO EXEMPLO ENVIADO", "bruno@exemplo.com", { periodo: per });
  const p14 = pedido("J14", "54327617008", "CARLA EXEMPLO NAO ENVIADA", "carla@exemplo.com", { periodo: per });
  [[p13, e13], [p14, e14]].forEach(([p, e]) => { const r = g.vpeLinhas_().find(x => x.ID_PEDIDO === p.ID_PEDIDO);
    r.ESTADO = "EMITIDO"; r.ACAO = "EMITIDO_AGUARDANDO_ENVIO"; r.PROTOCOLO = e.protocolo;
    r.DECIDIDO_EM = new Date(Date.now() - 2 * 3600 * 1000); g.vpeGravar_(r); });   // emitidos há 2 horas
  const lote = g.voucherEmitirEmLote([e13.protocolo, e14.protocolo], TOKEN);
  b.ok(lote && lote.ok !== false, "os dois certificados foram emitidos (PDF)", lote && lote.mensagem);
  const env = enviarNova(e13.protocolo);
  b.ok(env && env.ok !== false, "a bolsa do Bruno foi enviada pela Gestão de bolsas", env && env.mensagem);
  const o1 = amb.outbox.length, s1 = saidas().length;
  g.voucherPedidosPainel("", TOKEN);
  b.ok(/^CONCLUIDO\/JA_ENVIADO/.test(est(p13.ID_PEDIDO)), "Bruno (enviado): saiu de Emitidos", est(p13.ID_PEDIDO));
  b.ok(new RegExp("^CONCLUIDO/NA_GESTAO_DE_BOLSAS/" + e14.protocolo + "$").test(est(p14.ID_PEDIDO)), "Carla (emitida, não enviada): sai também — o envio é pela Gestão de bolsas", est(p14.ID_PEDIDO));
  b.ok(g.listarSolicitacoesCertBolsa(TOKEN).some(x => x.protocolo === e14.protocolo), "a bolsa da Carla está na Gestão de bolsas");
  const e17 = emite("23456789173", "DIEGO EXEMPLO RECEM EMITIDO", null, per);
  const p17 = pedido("J17", "23456789173", "DIEGO EXEMPLO RECEM EMITIDO", "diego@exemplo.com", { periodo: per });
  { const r = g.vpeLinhas_().find(x => x.ID_PEDIDO === p17.ID_PEDIDO);
    r.ESTADO = "EMITIDO"; r.ACAO = "EMITIDO_AGUARDANDO_ENVIO"; r.PROTOCOLO = e17.protocolo; r.DECIDIDO_EM = new Date(); g.vpeGravar_(r); }
  g.voucherPedidosPainel("", TOKEN);
  b.ok(/^EMITIDO\//.test(est(p17.ID_PEDIDO)), "emitido AGORA na janela do pedido: espera 1 hora (o envio pela janela não é interrompido)", est(p17.ID_PEDIDO));
  const em = g.voucherPedidosEmitidos(TOKEN);
  b.ok(em.ok && !em.itens.some(x => x.id === p13.ID_PEDIDO) && !em.itens.some(x => x.id === p14.ID_PEDIDO), "a aba 2 não mostra nenhum dos dois");
  b.igual(amb.outbox.length - o1 + saidas().length - s1, 0, "a varredura não enviou nada");
  b.fluxo("certificado ainda pendente (não aprovado) não tira ninguém");
  const p6 = pedido("J6", "24843803483", "ZENAIDE EXEMPLO", "zenaide@exemplo.com", { periodo: per });
  emite("24843803483", "ZENAIDE EXEMPLO", null, per, false);
  g.voucherPedidosPainel("", TOKEN);
  b.ok(!/CONCLUIDO/.test(est(p6.ID_PEDIDO)), "solicitação pendente: o pedido fica", est(p6.ID_PEDIDO));
  b.resumo();
  process.exit(process.exitCode || 0);
})();
