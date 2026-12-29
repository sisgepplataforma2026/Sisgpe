/**
 * PEDIDOS POR E-MAIL · ORIENTAÇÃO PRESENCIAL E ASSINATURA DA SECRETARIA (09/12/2026).
 *
 * Backend real (gas.js). Prova: a saudação segue o turno (Brasília); o trecho do período segue o
 * pedido (semestral / anual / períodos abertos); o texto é o aprovado, sem tratamento por gênero;
 * quem não está na base também recebe o texto; o e-mail que SAI na conversa leva a assinatura
 * padrão da Secretaria (Marcelha Aline) mesmo com o Wanderson logado; o pedido conclui.
 * NÃO prova: entrega real do e-mail, aparência.
 */
/* O emulador do Apps Script usa o fuso do sistema; o Apps Script real respeita o informado. */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread, base } = SIM;
EXTRACOES.FORA = base({ titular: { nome: "Fulano de Tal", cpf: "52998224725" }, anexos: [] });
novaThread("Voucher", "fulano@exemplo.com", "Voucher da faculdade. CASO:FORA", []);
SIM.ciclo();
g.voucherPedidosLerAgora(TOKEN);
const ped = g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "fulano@exemplo.com");

b.fluxo("ORIENTAÇÃO PRESENCIAL · saudação");
b.passo("1. Bom dia / Boa tarde / Boa noite pelo horário de Brasília");
const em = (h) => new Date(Date.UTC(2026, 11, 9, h + 3, 30));   // BRT = UTC-3 (sem horário de verão)
b.igual(g.vpeSaudacaoTurno_(em(0)), "Boa noite", "00h30");
b.igual(g.vpeSaudacaoTurno_(em(6)), "Bom dia", "06h30");
b.igual(g.vpeSaudacaoTurno_(em(11)), "Bom dia", "11h30");
b.igual(g.vpeSaudacaoTurno_(em(12)), "Boa tarde", "12h30");
b.igual(g.vpeSaudacaoTurno_(em(17)), "Boa tarde", "17h30");
b.igual(g.vpeSaudacaoTurno_(em(18)), "Boa noite", "18h30");

/* 18/12/2026: este teste confere a mensagem PADRÃO; o texto do recesso (até 20/01/2027) é conferido no t380. */
g.VPE_RECESSO.fim = new Date(2000, 0, 1);
b.fluxo("ORIENTAÇÃO PRESENCIAL · período conforme o pedido");
b.passo("2. Semestral, anual e sem informação");
const agora = em(14);
const tSem = g.vpeTextoPresencial_({ regime: "SEMESTRAL", periodo: "2027/1" }, agora);
b.ok(/o semestre desejado \(2027\/1\)\./.test(tSem), "semestral: o semestre do pedido", tSem.match(/Informe[^\n]*/)[0]);
const tAnu = g.vpeTextoPresencial_({ regime: "ANUAL", periodo: "2027/1" }, agora);
b.ok(/o ano desejado \(2027\)\./.test(tAnu) && !/semestre desejado/.test(tAnu), "anual: o ano, sem semestre", tAnu.match(/Informe[^\n]*/)[0]);
const tNada = g.vpeTextoPresencial_({}, agora);
b.ok(/o semestre desejado \(2026\/2 ou 2027\/1\)\./.test(tNada), "sem informação: os períodos abertos", tNada.match(/Informe[^\n]*/)[0]);

b.passo("3. O texto é o aprovado, neutro quanto a gênero");
b.ok(/^Boa tarde!\n\nVerificamos que você não consta como associado ao SINDEDUCAÇÃO-ES\./.test(tSem), "abertura");
b.ok(/das 9h às 10h ou das 15h às 16h\./.test(tSem), "horário");
b.ok(/leve seu último contracheque e RG ou CNH/.test(tSem), "documentos do titular");
b.ok(/filho ou filha, apresente também o RG, a certidão de nascimento ou a CNH do dependente/.test(tSem), "dependente (filho ou filha)");
b.ok(/menores de idade ou declarados como dependentes no Imposto de Renda/.test(tSem), "regra do dependente");
b.ok(/cônjuge, apresente a certidão de casamento/.test(tSem), "cônjuge");
b.ok(/até 15 dias úteis, a partir da solicitação presencial\./.test(tSem), "prazo");
b.ok(/Marcelha Aline/.test(tSem), "fecha com a assinatura padrão");
b.ok(!/Prezad[oa]|Olá/.test(tSem), "sem tratamento por gênero nem nome");

b.fluxo("ORIENTAÇÃO PRESENCIAL · pelo servidor");
b.passo("4. Quem não está na base recebe o texto (não trava)");
b.ok(ped && ["CONCLUIDO", "EMITIDO"].indexOf(ped.ESTADO) === -1, "o pedido está em aberto, seja qual for a situação (a decisão é da Secretaria)", ped && ped.ESTADO);
const r = g.voucherPedidosTextoPresencial(ped.ID_PEDIDO, { regime: "SEMESTRAL", periodo: "2027/1" }, TOKEN);
b.ok(r.ok && /Verificamos que você não consta/.test(r.texto), "devolve o texto");
b.ok(!g.voucherPedidosTextoPresencial(ped.ID_PEDIDO, {}, "token-invalido").ok, "sem sessão válida, recusa");

b.passo("5. O envio sai na conversa com a assinatura da SECRETARIA, mesmo com o Wanderson logado");
const env = g.voucherPedidosResponder(ped.ID_PEDIDO, "SEDE", r.texto, {}, TOKEN);
b.ok(env.ok, "enviou", env.mensagem);
SIM.ciclo();
const saiu = amb.outbox.filter(m => m.via === "reply" && m.to === "fulano@exemplo.com").pop();
b.ok(saiu && /Verificamos que você não consta/.test(saiu.htmlBody), "saiu o texto da orientação");
b.ok(saiu && /Marcelha Aline/.test(saiu.htmlBody) && !/Wanderson/.test(saiu.htmlBody), "assinatura da Marcelha, não a do Wanderson");
b.ok(saiu && /Administrativo \/ Secretaria/.test(saiu.htmlBody) && /99735-8900/.test(saiu.htmlBody), "com cargo e telefone da Secretaria");
b.igual(g.vpeLinhas_().find(r2 => r2.REMETENTE_EMAIL === "fulano@exemplo.com").ESTADO, "CONCLUIDO", "o pedido foi concluído");
b.resumo();
