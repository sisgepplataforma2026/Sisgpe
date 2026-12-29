/**
 * TESTE — CAIXINHA DE ARQUIVAR EM CADA PEDIDO (VoucherPedidosArquivarMarcados.gs + ...UI.html)
 *
 * Usuário (21/12/2026): "na relação nominal ou no e-mail, não tem nenhum botão de arquivar, um check de arquivar
 * mensagem por mensagem". Desenho aprovado em 23/12/2026.
 * PROVA (emulador + jsdom): arquiva só o marcado e só se estiver aberto; não envia e-mail; não apaga linha; grava ação,
 * quem e auditoria; limite; sem marcar nada recusa; comPessoa arquiva os outros pedidos abertos da pessoa e não os de
 * outra; a tela põe caixinha em cartão e na Lista nominal, mostra a barra, pede confirmação em 2 passos, chama o
 * servidor com os ids certos (cartão com vários e-mails manda todos) e limpa depois. NÃO PROVA: a aparência real.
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
  const abre = (caso, cpf, nome, email) => {
    shA.appendRow([cpf, nome, "SIM", email, "27999990001", "COLEGIO ALFA"]);
    EXTRACOES[caso] = base({ titular: { nome: nome, cpf: cpf }, curso: "Educação Física", area: "HUMANAS",
      anexos: [CC(nome, cpf, b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, nome, cpf)] });
    novaThread("Voucher", email, "Voucher Educação Física 2027/1. CASO:" + caso, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
    SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
    return g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
  };
  const por = id => g.vpeLinhas_().find(r => r.ID_PEDIDO === id);
  const pA = abre("A", "11144477735", "ANA UM EXEMPLO", "ana.um@exemplo.com");
  const pA2 = abre("A2", "11144477735", "ANA UM EXEMPLO", "ana.dois@exemplo.com");   // mesma pessoa (CPF), outro e-mail
  const pB = abre("B", "52998224725", "BIA OUTRA PESSOA", "bia@exemplo.com");
  const pC = abre("C", "39053344705", "CARLOS TERCEIRO", "carlos@exemplo.com");
  b.ok([pA, pA2, pB, pC].every(Boolean), "4 pedidos abertos");
  const s0 = amb.outbox.length;

  b.fluxo("servidor: arquivar marcados");
  let r = g.voucherPedidosArquivarMarcados([pB.ID_PEDIDO], false, TOKEN);
  b.ok(r.ok && r.arquivados === 1, "arquiva o marcado", r.mensagem);
  const rb = por(pB.ID_PEDIDO);
  b.ok(rb.ESTADO === "CONCLUIDO" && rb.ACAO === "ARQUIVADO_MANUAL" && rb.DECIDIDO_POR, "CONCLUIDO, ação ARQUIVADO_MANUAL, com quem", rb.ESTADO + "/" + rb.ACAO + "/" + rb.DECIDIDO_POR);
  b.ok(por(pC.ID_PEDIDO).ESTADO !== "CONCLUIDO", "o não marcado fica");
  b.ok(por(pA.ID_PEDIDO).ESTADO !== "CONCLUIDO" && por(pA2.ID_PEDIDO).ESTADO !== "CONCLUIDO", "sem comPessoa, só o marcado (o outro e-mail da pessoa fica)");
  r = g.voucherPedidosArquivarMarcados([pB.ID_PEDIDO], false, TOKEN);
  b.ok(r.ok && r.arquivados === 0 && r.fora === 1, "já arquivado: não arquiva de novo e avisa", r.mensagem);
  r = g.voucherPedidosArquivarMarcados([], false, TOKEN);
  b.ok(!r.ok, "sem nada marcado recusa", r.mensagem);
  r = g.voucherPedidosArquivarMarcados(new Array(301).fill("X"), false, TOKEN);
  b.ok(!r.ok, "mais que o limite recusa");
  r = g.voucherPedidosArquivarMarcados([pA.ID_PEDIDO], true, TOKEN);
  b.ok(r.ok && r.arquivados === 2, "comPessoa: arquiva os dois pedidos abertos da mesma pessoa", r.mensagem);
  b.ok(por(pA2.ID_PEDIDO).ACAO === "ARQUIVADO_MANUAL", "o outro e-mail dela também");
  b.ok(por(pC.ID_PEDIDO).ESTADO !== "CONCLUIDO", "outra pessoa não é tocada");
  b.igual(amb.outbox.length - s0, 0, "nenhum e-mail saiu");
  b.ok(g.vpeLinhas_().length >= 4, "nada foi apagado");
  const semToken = g.voucherPedidosArquivarMarcados([pC.ID_PEDIDO], false, "token-falso");
  b.ok(!semToken.ok && por(pC.ID_PEDIDO).ESTADO !== "CONCLUIDO", "sem sessão válida não arquiva");

  b.fluxo("tela: caixinhas, barra e confirmação em 2 passos");
  if (!dom.jsdomDisponivel()) { b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
  const chamadas = [];
  g.voucherPedidosArquivarMarcados = function (ids, comPessoa) { chamadas.push({ ids: ids, comPessoa: comPessoa }); return { ok: true, arquivados: ids.length, mensagem: "ok" }; };
  const t = dom.montar(g, ["Helpers.html", "VoucherPedidosArquivarMarcadosUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  const wait = ms => new Promise(res => setTimeout(res, ms));
  doc.body.insertAdjacentHTML("beforeend", "<div id='vpeSecao'><div id='vpeLista'>" +
    "<div class='vpe-item'><div><div class='vpe-item-nome'>Fulano</div><div class='vpe-grupo'><button data-vpe='abrir' data-arg='P1'>20/12</button><button data-vpe='abrir' data-arg='P2'>21/12</button></div></div><button data-vpe='abrir' data-arg='P1'>Abrir</button></div>" +
    "<div class='vpe-item'><div>Sicrano</div><button data-vpe='abrir' data-arg='P3'>Abrir</button></div></div>" +
    "<div id='vprTab'><table><tr><th>x</th></tr><tr><td><b>Beltrano</b></td><td><button data-abrir='P4'>Abrir</button></td></tr></table></div></div>");
  await wait(400);
  const cx = Array.from(doc.querySelectorAll(".vpam-cx"));
  b.igual(cx.length, 3, "uma caixinha em cada cartão e na linha da Lista nominal");
  b.ok(!doc.getElementById("vpamBarra") || doc.getElementById("vpamBarra").style.display === "none", "sem nada marcado a barra não aparece");
  const marcar = (c, v) => { c.checked = v; c.dispatchEvent(new win.Event("change", { bubbles: true })); };
  marcar(cx[0], true); marcar(cx[2], true);
  const barra = doc.getElementById("vpamBarra");
  b.ok(barra && barra.style.display === "flex" && /2 marcado/.test(barra.textContent), "com 2 marcados a barra aparece", barra && barra.textContent);
  doc.getElementById("vpamBt").click();
  b.ok(/Confirmar: arquivar/.test(doc.getElementById("vpamBt").textContent) && chamadas.length === 0, "1º clique só pede confirmação (nada foi ao servidor)");
  b.ok(/Voltar/.test(barra.textContent), "aparece Voltar");
  doc.getElementById("vpamBt").click();
  await wait(100);
  b.igual(chamadas.length, 2, "2º clique chama o servidor (um lote simples e um da Lista nominal)");
  const simples = chamadas.find(c => !c.comPessoa), pessoa = chamadas.find(c => c.comPessoa);
  b.ok(simples && simples.ids.slice().sort().join() === "P1,P2", "o cartão com 2 e-mails manda os dois ids", simples && simples.ids.join());
  b.ok(pessoa && pessoa.ids.join() === "P4", "a linha da Lista nominal manda o id com comPessoa", pessoa && pessoa.ids.join());
  b.ok(doc.getElementById("vpamBarra").style.display === "none", "depois de arquivar, a barra some");
  marcar(cx[1], true); doc.querySelector("[data-vpam-a='limpar']").click();
  b.ok(!cx[1].checked, "Limpar desmarca");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
