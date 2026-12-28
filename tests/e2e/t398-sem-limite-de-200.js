/**
 * t398 — 28/12/2026: a leitura olhava só as 200 conversas mais recentes; 212 do semestre nunca viraram pedido. Usuário: "sim".
 * Aqui o "200" é 3 e o "8 por vez" é 2, para caber no teste. NÃO PROVA: o tempo real da leitura dos anexos.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "x");
const S = require("./vpe-simulador").instalar(g, amb);
S.leitor.PropertiesService.getScriptProperties().setProperty("EMBUTIDOS_CURSOR_2", "FEITO");
b.igual(g.VPLS_TOPO, 200, "as 200 mais recentes continuam sempre olhadas"); b.igual(g.VPLS_POR_VEZ, 8, "8 antigas por leitura");
g.VPLS_TOPO = 3; g.VPLS_POR_VEZ = 2;
S.EXTRACOES.A = S.base({});
const linhasE = () => g.vpeLinhas_(S.aba("Entrada"));
const pedidoDa = th => g.vpeLinhas_().find(r => r.THREAD_ID === th.id);
/* 9 conversas; t[0] é a mais antiga na ponte */
const t = [];
for (let i = 0; i < 9; i++) t.push(S.novaThread("Voucher " + i, "p" + i + "@gmail.com", "Voucher CASO:A", []));
S.ciclo();
const shE = S.aba("Entrada");
linhasE().forEach(r => {
  const i = t.findIndex(x => x.id === r.THREAD_ID);
  r.ATUALIZADO_EM = new Date(2026, 11, 1, 8, i);
  const ms = JSON.parse(r.MENSAGENS_JSON); ms[0].data = new Date(2026, i === 0 ? 7 : 10, 1 + i, 9).toISOString();   // a 0 é de agosto
  r.MENSAGENS_JSON = JSON.stringify(ms); g.vpeGravar_(r, shE);
});
const tem = () => t.map((x, i) => pedidoDa(x) ? i : null).filter(x => x !== null).join("");
const saiu0 = amb.outbox.length;
b.fluxo("as que ficavam de fora entram aos poucos");
g.voucherPedidosLerCaixaAgendado(); b.igual(tem(), "45678", "1ª leitura: as 3 mais recentes + 2 das que nunca apareceram, da mais nova para a mais antiga");
g.voucherPedidosLerCaixaAgendado(); b.igual(tem(), "2345678", "2ª leitura: mais 2");
g.voucherPedidosLerCaixaAgendado(); b.igual(tem(), "12345678", "3ª leitura: a última do semestre");
const ia = S.chamadasIA.length;
g.voucherPedidosLerCaixaAgendado(); b.igual(tem(), "12345678", "a de agosto (antes do semestre) não entra"); b.igual(S.chamadasIA.length, ia, "em dia: não relê ninguém");
b.fluxo("mensagem nova num pedido antigo, fora das mais recentes");
const r1 = linhasE().find(r => r.THREAD_ID === t[1].id), ms = JSON.parse(r1.MENSAGENS_JSON);
ms.push(Object.assign({}, ms[0], { id: "NOVA1", corpo: "segue o que faltava CASO:A", data: new Date(2026, 11, 20).toISOString() }));
r1.MENSAGENS_JSON = JSON.stringify(ms); r1.ULTIMA_MENSAGEM_ID = "NOVA1"; g.vpeGravar_(r1, shE);
g.voucherPedidosLerCaixaAgendado(); b.igual(pedidoDa(t[1]).ULTIMA_MENSAGEM_ID, "NOVA1", "é lida (antes nunca era)");
b.fluxo("conversa já juntada a um pedido da pessoa não vira pedido repetido");
const p8 = pedidoDa(t[8]), all = linhasE().find(r => r.THREAD_ID === t[2].id);
const sh = g.vpeAba_(), p2 = pedidoDa(t[2]);
p2.THREAD_ID = "OUTRA"; g.vpeGravar_(p2, sh);   // a conversa 2 volta a ser "nunca vista"
p8.ANEXOS_JSON = JSON.stringify([{ indice: 1, nome: "x", msg: 1, pos: 0, fora: { chave: "a#0", thread: t[2].id, fileId: "f" } }]); p8.ATUALIZADO_EM = new Date(); g.vpeGravar_(p8, sh);
const por = {}; g.vpeLinhas_().forEach(r => { por[r.THREAD_ID] = r; });
b.ok(!g.vplsConversas_(g.vpeFonteConversas_(), por, g.vpeEnderecosNossos_(), {}).some(x => x.getId() === t[2].id), "fica só no pedido onde já está");
b.fluxo("os outros caminhos não mudam");
b.igual(g.vplsConversas_([1, 2, 3, 4, 5], {}, [], { max: 4 }).length, 4, "com 'max' é como era");
b.fluxo("mudar UM e-mail para Voucher na Caixa não apaga os outros pedidos abertos");
const abertos = () => g.vpeLinhas_().filter(r => r.REMETENTE_EMAIL && r.ESTADO !== "IGNORADO").length, n0 = abertos();
const cx = S.novaThread("foto", "caixa@gmail.com", "segue CASO:A", [S.jpg("rg.jpg")]);
S.ciclo();
b.ok(!pedidoDa(cx), "está só na Caixa");
const mv = g.vpeLinhas_(S.aba("Caixa")).find(r => r.THREAD_ID === cx.id);
g.vpeGravar_({ THREAD_ID: mv.THREAD_ID, ULTIMA_MENSAGEM_ID: mv.ULTIMA_MENSAGEM_ID, CAIXA: "SECRETARIA", ATUALIZADO_EM: new Date(), MENSAGENS_JSON: mv.MENSAGENS_JSON, ANEXOS_JSON: mv.ANEXOS_JSON }, shE);
g.vpeLerCaixa_({ soThread: cx.id, forcarVoucher: true, maxProcessar: 1 });   // a chamada da Caixa (CaixaSecretaria.gs)
b.igual(abertos(), n0 + 1, "os outros continuam e o novo entrou");
b.igual(amb.outbox.length, saiu0, "nenhum e-mail saiu");
b.resumo(); process.exit(0);
