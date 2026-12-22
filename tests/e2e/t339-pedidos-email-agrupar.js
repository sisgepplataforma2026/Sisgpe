/**
 * PEDIDOS POR E-MAIL · AGRUPAR POR PESSOA, AVISO "JÁ TEM VOUCHER" E FILTRO POR DATA
 * (desenho aprovado em 09/12/2026).
 *
 * DOM real (jsdom), backend real (gas.js). Prova: dois e-mails do MESMO aluno e
 * semestre viram UM cartão com os dois horários; quem tem outra pessoa no mesmo
 * CPF não se mistura; quem já tem voucher no semestre aparece com o aviso e o
 * protocolo; o filtro por data corta pelo dia do recebimento; e, se o aviso
 * falhar, a lista segue como antes.
 * NÃO prova: CSS, e-mail real, o Apps Script de verdade.
 */
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("PEDIDOS · agrupar"); b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }

const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
shA.appendRow(["11144477735", "ANA MARIA SOUZA", "SIM", "ana@exemplo.com", "27999990001", "COLEGIO ALFA"]);
shA.appendRow(["52998224725", "BEATRIZ LIMA COSTA", "SIM", "bia@exemplo.com", "27999990002", "ESCOLA BETA"]);

const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread, CC, RG, base } = SIM;
const anexosAna = () => [CC("ANA MARIA SOUZA", "11144477735", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "ANA MARIA SOUZA", "11144477735")];
EXTRACOES.ANA1 = base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, anexos: anexosAna() });
EXTRACOES.ANA2 = base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, anexos: anexosAna() });
EXTRACOES.BIA = base({ titular: { nome: "Beatriz Lima Costa", cpf: "52998224725" }, curso: "Enfermagem", area: "SAUDE",
  anexos: [CC("BEATRIZ LIMA COSTA", "52998224725", b.mes(-1), "ESCOLA BETA"), RG(2, "BEATRIZ LIMA COSTA", "52998224725")] });
EXTRACOES.SEMCPF = base({ titular: { nome: "Carlos Sem Cpf", cpf: "" }, anexos: [] });
novaThread("Voucher", "ana@exemplo.com", "Voucher Pedagogia 2027/1. CASO:ANA1", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
novaThread("Voucher (de novo)", "ana@exemplo.com", "Reenviando os documentos. CASO:ANA2", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
novaThread("Bolsa", "bia@exemplo.com", "Voucher 2027/1 Enfermagem. CASO:BIA", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
novaThread("Bolsa", "carlos@exemplo.com", "Quero voucher. CASO:SEMCPF", []);
SIM.ciclo();
g.voucherPedidosLerAgora(TOKEN);
(function () {
  const dias = { "ana@exemplo.com": [6, 2], "bia@exemplo.com": [3], "carlos@exemplo.com": [1] };
  const usados = {};
  const sh = g.vpeAba_();
  g.vpeLinhas_(sh).forEach(r => {
    const lista = dias[r.REMETENTE_EMAIL]; if (!lista) return;
    const n = usados[r.REMETENTE_EMAIL] = (usados[r.REMETENTE_EMAIL] || 0);
    r.RECEBIDO_EM = new Date(Date.now() - lista[Math.min(n, lista.length - 1)] * 86400000 - 3600000);
    usados[r.REMETENTE_EMAIL]++;
    g.vpeGravar_(r, sh);
  });
})();

/* A Bia já tem voucher em 2027/1 (feito antes, pelo SISGEP), ainda NÃO aprovado. 22/12/2026: bolsa EMITIDA tira o pedido da
   Entrada sozinho ("se a bolsa for emitida, ele não precisa nem visualizar"); o aviso "já tem voucher" fica para a que ainda
   está em andamento na Gestão de bolsas. */
const prev = g.voucherCriarSolicitacao({ situacaoSindical: "ASSOCIADO", cpf: "52998224725", nome: "Beatriz Lima Costa",
  email: "bia@exemplo.com", escola: "ESCOLA BETA", instituicao: "FACULDADE X", modalidade: "GRADUACAO", area: "SAUDE",
  curso: "Enfermagem", regime: "SEMESTRAL", periodo: "2027/1", percentual: 70, aprovar: false }, TOKEN);
/* 21/12/2026: o voucher da Bia é de ANTES do e-mail (o e-mail que chega depois fica, com o aviso "já tem voucher"). */
(function () { const sh = g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName(g.VOUCHER_ABA_SOLICITACOES), v = sh.getDataRange().getValues();
  const cab = v[0], li = v.findIndex(l => l[cab.indexOf("NUMERO_PROTOCOLO")] === prev.protocolo), velho = new Date(Date.now() - 30 * 86400000);
  ["DATA_EMISSAO", "DATA_SOLICITACAO", "DATA_REGISTRO", "DATA_VALIDACAO"].forEach(c => { const i = cab.indexOf(c); if (i > -1 && li > 0) sh.getRange(li + 1, i + 1).setValue(velho); }); })();

const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
const doc = t.doc;
/* 11/12/2026: a tela abre em "uma ficha por pessoa"; este teste cobre o modo "um cartão por e-mail" (o de antes). */
doc.getElementById("vpeFVer").value = "email";
const el = id => doc.getElementById(id);
const itens = () => Array.from(doc.querySelectorAll("#vpeLista .vpe-item"));

(async function () {
  b.fluxo("PEDIDOS · agrupar por pessoa, aviso e filtro por data");
  b.ok(prev && prev.ok, "voucher anterior da Bia criado para o teste", JSON.stringify(prev));
  const av = g.voucherPedidosAvisos("", TOKEN);
  b.ok(av.ok, "o servidor devolve os avisos", JSON.stringify(av));
  const porEmail = e => { const r = g.vpeLinhas_().find(x => x.REMETENTE_EMAIL === e); return r && av.avisos[r.ID_PEDIDO]; };

  b.passo("1. Servidor: mesma chave para os dois e-mails da Ana; Bia com aviso; sem CPF sem chave");
  const todasAna = g.vpeLinhas_().filter(x => x.REMETENTE_EMAIL === "ana@exemplo.com").map(x => av.avisos[x.ID_PEDIDO]);
  b.igual(todasAna.length, 2, "dois pedidos da Ana");
  b.ok(todasAna[0].chave && todasAna[0].chave === todasAna[1].chave, "a chave é a mesma", JSON.stringify(todasAna));
  b.ok(!todasAna[0].jaTem, "a Ana não tem voucher anterior");
  const bia = porEmail("bia@exemplo.com");
  b.ok(bia && bia.jaTem && bia.jaTem.protocolo === prev.protocolo, "a Bia aparece com o protocolo do voucher que já tem", JSON.stringify(bia));
  const carlos = porEmail("carlos@exemplo.com");
  b.ok(carlos && !carlos.chave, "sem CPF lido, não há chave (nunca se junta por palpite)", JSON.stringify(carlos));
  b.ok(!g.voucherPedidosAvisos("", "token-invalido").ok, "sem sessão válida, recusa");

  b.passo("2. Tela: um cartão por pessoa");
  t.win.VPE.carregar();
  await t.assentar(80);
  b.igual(itens().length, 3, "4 e-mails viram 3 cartões (Ana junta os dois)", itens().map(x => x.querySelector(".vpe-item-nome").textContent).join(" | "));
  const cardAna = itens().find(x => /ANA/i.test(x.querySelector(".vpe-item-nome").textContent));
  b.ok(cardAna.querySelector(".vpe-grupo") && /2 e-mails deste aluno/.test(cardAna.textContent), "o cartão da Ana diz '2 e-mails deste aluno'", cardAna.textContent.slice(0, 200));
  b.igual(cardAna.querySelectorAll(".vpe-grupo button").length, 2, "e traz um atalho para abrir cada e-mail");
  b.ok(/há 2 dias/.test(cardAna.textContent), "o cartão mostra o e-mail mais recente (2 dias), como uma caixa de entrada", cardAna.textContent.slice(0, 160));
  const ordemPadrao = itens().map(x => x.querySelector(".vpe-item-nome").textContent).join(" | ");
  b.ok(/Carlos/.test(ordemPadrao.split(" | ")[0]) && /ANA/i.test(ordemPadrao.split(" | ")[1]) && /BEATRIZ/i.test(ordemPadrao.split(" | ")[2]),
    "ordem padrão: mais recente primeiro (Carlos 1 dia, Ana 2, Bia 3)", ordemPadrao);
  el("vpeFOrdem").value = "antigos";
  el("vpeFOrdem").dispatchEvent(new t.win.Event("change", { bubbles: true }));
  await t.assentar(30);
  const ordemAntigos = itens().map(x => x.querySelector(".vpe-item-nome").textContent).join(" | ");
  b.ok(/ANA/i.test(ordemAntigos.split(" | ")[0]) && /BEATRIZ/i.test(ordemAntigos.split(" | ")[1]) && /Carlos/.test(ordemAntigos.split(" | ")[2]),
    "'mais antigos primeiro': a Ana (e-mail de 6 dias) vem antes da Bia (3) e do Carlos (1)", ordemAntigos);
  el("vpeFOrdem").value = "recentes";
  el("vpeFOrdem").dispatchEvent(new t.win.Event("change", { bubbles: true }));
  await t.assentar(30);

  b.passo("3. Tela: aviso de voucher já existente");
  const cardBia = itens().find(x => /BEATRIZ/i.test(x.querySelector(".vpe-item-nome").textContent));
  b.ok(cardBia.querySelector(".vpe-jatem") && cardBia.textContent.indexOf(prev.protocolo) > -1, "a Bia mostra JÁ TEM VOUCHER com o protocolo", cardBia.textContent.slice(0, 220));
  b.ok(!cardAna.querySelector(".vpe-jatem"), "a Ana não mostra o aviso");
  b.ok(cardBia.querySelector("button.btn-navy"), "o botão Abrir continua no cartão");

  b.passo("4. Tela: o pedido sem CPF fica sozinho");
  const cardCarlos = itens().find(x => /carlos@/.test(x.textContent));
  b.ok(cardCarlos && !cardCarlos.querySelector(".vpe-grupo"), "o Carlos não é agrupado");

  b.passo("5. Filtro por data");
  el("vpeFDe").value = new Date(Date.now() - 3.5 * 86400000).toISOString().slice(0, 10);
  el("vpeFDe").dispatchEvent(new t.win.Event("change", { bubbles: true }));
  await t.assentar(30);
  const nomes5 = itens().map(x => x.querySelector(".vpe-item-nome").textContent).join(" | ");
  const anaDepois = itens().find(x => /ANA/i.test(x.querySelector(".vpe-item-nome").textContent));
  b.ok(anaDepois && !anaDepois.querySelector(".vpe-grupo"), "o 'de' corta o e-mail mais antigo da Ana: ela fica com um e-mail só, sem o agrupamento", nomes5);
  b.ok(/BEATRIZ/i.test(nomes5) && /carlos|CARLOS|⚪/i.test(nomes5), "Bia (3 dias) e Carlos (1 dia) continuam", nomes5);
  el("vpeFDe").value = "";
  el("vpeFAte").value = new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10);
  el("vpeFAte").dispatchEvent(new t.win.Event("change", { bubbles: true }));
  await t.assentar(30);
  b.igual(itens().length, 1, "o 'até' (há 5 dias) deixa só o e-mail antigo da Ana", itens().map(x => x.querySelector(".vpe-item-nome").textContent).join(" | "));
  t.clicar(doc.querySelector("[data-vpe='limparFiltros']"));
  await t.assentar(30);
  b.igual(itens().length, 3, "Limpar filtros limpa as datas também");

  b.passo("6. Se o aviso falhar, a lista segue como antes (um cartão por e-mail)");
  const orig = g.voucherPedidosAvisos;
  g.voucherPedidosAvisos = () => { throw new Error("falhou"); };
  t.win.VPE.carregar();
  await t.assentar(80);
  b.igual(itens().length, 4, "4 cartões, nada quebrou");
  g.voucherPedidosAvisos = orig;

  b.resumo();
})().catch(e => { console.error(e); process.exit(1); });
