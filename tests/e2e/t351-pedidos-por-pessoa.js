/**
 * PEDIDOS POR E-MAIL · UMA FICHA POR PESSOA (11/12/2026, pedido do usuário: "uma pessoa, uma ficha").
 * DOM real (jsdom), backend real (gas.js). Prova: a tela abre por pessoa; os dois e-mails da Ana viram UMA ficha (chave = CPF);
 * sem CPF, a ficha é pelo endereço do e-mail e nunca junta por nome; cada ficha lista as linhas com o botão Abrir; a Bia mostra o aviso
 * de voucher já existente; o modo "um cartão por e-mail" continua disponível.
 * NÃO prova: o CSS, e-mail real, o Apps Script de verdade.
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

/* A Bia já tem voucher em 2027/1 (feito antes, pelo SISGEP). */
const prev = g.voucherCriarSolicitacao({ situacaoSindical: "ASSOCIADO", cpf: "52998224725", nome: "Beatriz Lima Costa",
  email: "bia@exemplo.com", escola: "ESCOLA BETA", instituicao: "FACULDADE X", modalidade: "GRADUACAO", area: "SAUDE",
  curso: "Enfermagem", regime: "SEMESTRAL", periodo: "2027/1", percentual: 70, aprovar: true }, TOKEN);
/* 21/12/2026: o voucher da Bia é de ANTES do e-mail (o e-mail que chega depois fica, com o aviso "já tem voucher"). */
(function () { const sh = g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName(g.VOUCHER_ABA_SOLICITACOES), v = sh.getDataRange().getValues();
  const cab = v[0], li = v.findIndex(l => l[cab.indexOf("NUMERO_PROTOCOLO")] === prev.protocolo), velho = new Date(Date.now() - 30 * 86400000);
  ["DATA_EMISSAO", "DATA_SOLICITACAO", "DATA_REGISTRO", "DATA_VALIDACAO"].forEach(c => { const i = cab.indexOf(c); if (i > -1 && li > 0) sh.getRange(li + 1, i + 1).setValue(velho); }); })();

const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
const doc = t.doc;
/* 11/12/2026: a tela abre em "uma ficha por pessoa"; este teste cobre o modo "um cartão por e-mail" (o de antes). */
const el = id => doc.getElementById(id);
const itens = () => Array.from(doc.querySelectorAll("#vpeLista .vpe-item"));

(async function () {
  b.fluxo("PEDIDOS · uma ficha por pessoa");
  b.ok(prev && prev.ok, "voucher anterior da Bia criado", JSON.stringify(prev));
  const lin = g.vpeLinhas_();
  const resumos = lin.map(r => g.vpeResumoItem_(r, {}));
  const ana = resumos.filter(x => x.remetente === "ana@exemplo.com");
  b.ok(ana.length === 2 && ana[0].pessoa === "CPF:11144477735" && ana[0].pessoa === ana[1].pessoa, "servidor: os dois e-mails da Ana têm a mesma chave de pessoa (CPF)", JSON.stringify(ana.map(x => x.pessoa)));
  const carlos = resumos.find(x => x.remetente === "carlos@exemplo.com");
  b.igual(carlos.pessoa, "MAIL:carlos@exemplo.com", "sem CPF, a chave é o endereço do remetente (nunca o nome)");
  t.win.VPE.carregar();
  await t.assentar(80);
  b.igual(el("vpeFVer").value, "pessoa", "a tela abre em 'uma ficha por pessoa'");
  const fichas = Array.from(doc.querySelectorAll("#vpeLista > .vpe-fc"));
  /* 22/12/2026: a Bia já tem a bolsa de 2027/1 na Gestão de bolsas → o pedido dela sai da Entrada sozinho ("se a bolsa for
     emitida, ele não precisa nem visualizar essas pessoas"). Ficam a Ana (2 e-mails) e o Carlos. */
  b.igual(fichas.length, 2, "4 e-mails, a Bia já atendida: 2 fichas", fichas.map(x => x.textContent.slice(0, 90)).join(" | "));
  const fAna = fichas.find(x => /ANA/i.test(x.querySelector(".vpe-item-nome").textContent));
  b.ok(/2 e-mails juntados/.test(fAna.textContent), "a ficha da Ana diz '2 e-mails juntados'", fAna.textContent.slice(0, 160));
  b.ok(fAna.querySelectorAll("button.btn-navy").length >= 1, "e traz o botão Abrir");
  b.ok(!fichas.some(x => /BEATRIZ/i.test(x.textContent)), "a Bia não aparece na Entrada");
  const rBia = g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "bia@exemplo.com");
  b.ok(rBia.ESTADO === "CONCLUIDO" && rBia.ACAO === "JA_EMITIDO" && rBia.PROTOCOLO === prev.protocolo, "o pedido dela ficou concluído, com o protocolo da bolsa", rBia.ESTADO + "/" + rBia.ACAO + "/" + rBia.PROTOCOLO);
  const fCarlos = fichas.find(x => /carlos/i.test(x.textContent));
  b.ok(fCarlos && /1 e-mail\b/.test(fCarlos.textContent) && !/juntados/.test(fCarlos.textContent), "o Carlos fica sozinho", fCarlos ? fCarlos.textContent.slice(0, 200) : "não achou");
  el("vpeFVer").value = "email";
  el("vpeFVer").dispatchEvent(new t.win.Event("change", { bubbles: true }));
  await t.assentar(30);
  b.igual(doc.querySelectorAll("#vpeLista .vpe-item").length, 2, "o modo 'um cartão por e-mail' continua disponível (sem a Bia)");
  b.resumo();
})();
