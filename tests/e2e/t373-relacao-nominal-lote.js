/**
 * t373 — Relação nominal + lote do voucher por e-mail (17/12/2026, desenho aprovado)
 * Prova: a relação lista por pessoa, pendentes primeiro (mais antigo no topo); o lote de prontos usa a MESMA emissão e o
 * MESMO envio (família num e-mail só); pedir o que falta em lote; "já tem o certificado" reenvia o existente; nome da
 * certidão mais completo é apontado; ficha de sindicalização marca "Sindicalizando"; nada sai sem o clique ("Conferi a lista").
 * NÃO PROVA: entrega real de e-mail, OCR real, impressão.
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
  g.GmailApp.createDraft = draftOrig;   // aqui o envio da Nova solicitação é o caminho certo (pela conta do Financeiro, como no ar)
  b.fluxo("o servidor: relação nominal");
  const pA = pedido("ANA", "11144477735", "ANA MARIA SOUZA", "ana@exemplo.com");
  const pB = pedido("BIA", "52998224725", "BEATRIZ LIMA", "bia@exemplo.com");
  const pF = pedido("FAL", "39053344705", "FABIO DIAS", "fabio@exemplo.com", { anexos: [] });
  SIM.EXTRACOES["CER"] = base({ titular: { nome: "TATI FARIAS", cpf: "86288366757" },
    beneficiario: { tipo: "FILHO", nome: "KETH FARIAS", data_nascimento: "10/05/2012" }, ordem_filho: "1", curso: "Fundamental II", modalidade: "ENSINO_FUNDAMENTAL",
    anexos: [CC("TATI FARIAS", "86288366757", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "TATI FARIAS", "86288366757"),
      { indice: 3, tipo: "CERTIDAO_NASCIMENTO", nome_pessoa: "SARA KETH FARIAS", data_nascimento: "10/05/2012", legivel: true }] });
  shA.appendRow(["86288366757", "TATI FARIAS", "SIM", "tati@exemplo.com", "27999990001", "COLEGIO ALFA"]);
  novaThread("Voucher filha", "tati@exemplo.com", "Voucher da minha filha 2027/1. CASO:CER", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg"), SIM.pdf("cert.pdf")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  SIM.EXTRACOES["SND"] = base({ titular: { nome: "NINA ROCHA", cpf: "24843803483" }, curso: "Direito", area: "HUMANAS",
    anexos: [CC("NINA ROCHA", "24843803483", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "NINA ROCHA", "24843803483")] });
  novaThread("SINDICALIZAÇÃO + VOUCHER", "nina@exemplo.com", "Segue a ficha de sindicalização e o pedido de voucher 2027/1. CASO:SND", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);

  const rel = g.voucherPedidosRelacao("", TOKEN);
  b.ok(rel.ok && rel.itens.length >= 5, "lista os pedidos", rel.mensagem || rel.itens.length);
  const por = {}; rel.itens.forEach(i => { por[i.remetente] = i; });
  b.igual(por["ana@exemplo.com"].estado, "PRONTO", "Ana pronta");
  b.ok(por["fabio@exemplo.com"].pendente && por["fabio@exemplo.com"].estado !== "PRONTO", "Fábio pendente (sem documentos)");
  b.igual(por["tati@exemplo.com"].nomeCertidao, "SARA KETH FARIAS", "(4) nome da certidão mais completo é apontado");
  b.ok(por["nina@exemplo.com"].sindicalizando, "(5) ficha de sindicalização + não está na base = Sindicalizando", por["nina@exemplo.com"].estado);
  b.ok(rel.itens.every((x, i, a) => !i || (a[i - 1].ultimoTs || 0) <= (x.ultimoTs || 0)), "(1) o mais antigo primeiro");

  b.fluxo("o lote de prontos: mesma emissão, mesmo envio");
  const draftsAntes = (g.GmailApp._rascunhos || []).length;
  const lt = g.voucherPedidosLoteAprovarPessoa([pA.ID_PEDIDO], { enviarInstituicao: false }, TOKEN);
  b.ok(lt.ok && lt.protocolos.length === 1, "Ana: aprovada e enviada pelo lote", lt.mensagem);
  const jaA = g.voucherJaEmitidosDoCpf("11144477735", TOKEN).itens[0];
  b.ok(jaA && /EMIT/.test(jaA.status) && jaA.enviadoEm, "na Gestão de Bolsas: emitido e enviado (mesmo registro de sempre)", JSON.stringify(jaA));
  b.igual(String(ped("ana@exemplo.com").ESTADO), "CONCLUIDO", "o pedido sai da Entrada");
  const nao = g.voucherPedidosLoteAprovarPessoa([pF.ID_PEDIDO], {}, TOKEN);
  b.ok(!nao.ok && /não está pronto/.test(nao.mensagem), "quem não está pronto não entra no lote", nao.mensagem);

  b.fluxo("família: dois pedidos prontos da mesma pessoa saem num e-mail só");
  shA.appendRow(["12345678909", "LUZ MENDES", "SIM", "luz@exemplo.com", "27999990001", "COLEGIO ALFA"]);
  ["JOAO MENDES", "PEDRO MENDES"].forEach((nm, k) => {
    SIM.EXTRACOES["LUZ" + k] = base({ titular: { nome: "LUZ MENDES", cpf: "12345678909" }, beneficiario: { tipo: "FILHO", nome: nm, data_nascimento: "10/05/201" + (2 + k) },
      ordem_filho: String(k + 1), curso: "Fundamental II", modalidade: "ENSINO_FUNDAMENTAL",
      anexos: [CC("LUZ MENDES", "12345678909", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "LUZ MENDES", "12345678909"),
        { indice: 3, tipo: "CERTIDAO_NASCIMENTO", nome_pessoa: nm, data_nascimento: "10/05/201" + (2 + k), legivel: true }] });
    novaThread("Voucher " + nm, "luz@exemplo.com", "Voucher 2027/1 do meu filho. CASO:LUZ" + k, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg"), SIM.pdf("cert.pdf")]);
    SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  });
  const luz = g.vpeLinhas_().filter(r => r.REMETENTE_EMAIL === "luz@exemplo.com");
  b.ok(luz.length === 2 && luz.every(r => r.ESTADO === "PRONTO"), "dois pedidos prontos", luz.map(r => r.ESTADO + " " + r.PENDENCIAS_JSON).join(" ; "));
  const ems = []; const cd = g.GmailApp.createDraft;
  g.GmailApp.createDraft = function (para, ass, txt, op) { ems.push({ para, ass, anexos: (op && op.attachments || []).length }); return cd.apply(this, arguments); };
  const lf = g.voucherPedidosLoteAprovarPessoa(luz.map(r => r.ID_PEDIDO), {}, TOKEN);
  g.GmailApp.createDraft = cd;
  b.ok(lf.ok && lf.protocolos.length === 2, "os dois emitidos", lf.mensagem);
  b.ok(ems.length === 1 && ems[0].anexos === 2, "num e-mail só, com os 2 PDFs", JSON.stringify(ems));

  b.fluxo("(3) já tem o certificado: o e-mail novo nem aparece (22/12/2026: \"se a bolsa for emitida, ele não precisa nem visualizar\")");
  SIM.datarAgora();   // chega DEPOIS do certificado — até 21/12 ficava para reenviar; agora sai também
  novaThread("De novo o voucher", "ana@exemplo.com", "Não recebi o voucher 2027/1. CASO:ANA", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  const rel2 = g.voucherPedidosRelacao("", TOKEN);
  b.ok(!rel2.itens.some(i => i.remetente === "ana@exemplo.com" && i.pendente), "a Ana não está entre os pendentes");
  const novoAna = g.vpeLinhas_().filter(r => r.REMETENTE_EMAIL === "ana@exemplo.com").pop();
  b.ok(novoAna.ESTADO === "CONCLUIDO" && /JA_EMITIDO|ATENDIDO/.test(novoAna.ACAO) && novoAna.PROTOCOLO === lt.protocolos[0], "o pedido novo dela fica concluído, com o protocolo que já existe", novoAna.ESTADO + "/" + novoAna.ACAO + "/" + novoAna.PROTOCOLO);

  b.fluxo("cruza com os já emitidos: pedido antigo, sem semestre, de quem já tem o certificado");
  SIM.EXTRACOES["VEL"] = base({ titular: { nome: "ANA MARIA SOUZA", cpf: "11144477735" }, periodo: "", curso: "" , anexos: [] });
  novaThread("SOLICITAÇÃO DESCONTO", "ana2@exemplo.com", "Solicito o voucher de desconto funcionário. Ana Maria Souza CPF 111.444.777-35. CASO:VEL", [SIM.jpg("foto.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  const relV = g.voucherPedidosRelacao("", TOKEN);
  const velho = relV.itens.filter(i => i.remetente === "ana2@exemplo.com")[0];
  b.ok(velho && !velho.pendente && velho.estado === "CONCLUIDO" && velho.protocolo === lt.protocolos[0], "sem semestre e sem documentos, mas já tem o certificado: sai dos pendentes", velho && JSON.stringify({ e: velho.estado, p: velho.protocolo, per: velho.periodo }));

  b.fluxo("pedir o que falta em lote");
  const pf = g.voucherPedidosLotePedirFalta([pF.ID_PEDIDO], false, TOKEN);
  b.ok(pf.feitos === 1, "o pedido de documento vai para a fila da Secretaria", pf.mensagem);
  b.igual(String(ped("fabio@exemplo.com").ESTADO), "AGUARDANDO", "e o pedido fica aguardando");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  b.fluxo("a tela: Entrada com a chave Cartões | Lista nominal (21/12/2026), filtros, lote só com \"Conferi a lista\"");
  const t = dom.montar(g, ["Scripts_Certificado.html", "VoucherPedidosEmailUI.html", "VoucherPedidosRelacaoUI.html", "VoucherPedidosArquivarMarcadosUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  await t.assentar(100);
  b.ok(!doc.getElementById("vpeAbaRelacao"), "não há mais a aba Relação nominal separada");
  b.ok(doc.getElementById("vprSec").parentNode === doc.getElementById("vpeSecao"), "a lista mora dentro da Entrada, logo abaixo do topo");
  win.VPR.modo("cartoes"); await t.assentar(300);
  const vis = id => doc.getElementById(id).style.display !== "none";
  b.ok(vis("vpeCorpo") && !vis("vprTab") && !vis("vprK") && vis("vprSec"), "Cartões: os cartões de sempre (a barra de lote só aparece com marcados — desenho de 28/12/2026)");
  if (process.env.VPR_HTML_C) require("fs").writeFileSync(process.env.VPR_HTML_C, "<!doctype html>" + doc.documentElement.outerHTML);
  win.VPR.modo("lista"); await t.assentar(300);
  b.ok(doc.getElementById("vprSec").style.display === "block" && !vis("vpeCorpo") && vis("vprTab") && vis("vprK"), "Lista nominal: contadores, filtros e a tabela no lugar dos cartões");
  b.ok(/^\d+$/.test(doc.getElementById("vpeAbaBadge").textContent) && doc.getElementById("vpeAbaBadge").title === "pessoas com pedido pendente", "o vermelho da aba conta pessoas", doc.getElementById("vpeAbaBadge").textContent);
  const tab = doc.getElementById("vprTab").textContent;
  b.ok(/BEATRIZ LIMA/.test(tab) && /FABIO DIAS/.test(tab) && !/ANA MARIA SOUZA/.test(tab), "abre em Pendentes: Beatriz e Fábio, sem a Ana (já enviada — nem o pedido velho dela, cruzado com os emitidos)");
  b.igual(doc.getElementById("vprPer").value, "2027/1", "e só no semestre corrente (o mais recente em aberto; os passados ficam fora por padrão — 28/12/2026)");
  b.ok(/Nome diferente da certidão: SARA KETH FARIAS/.test(tab) && /Sindicalizando/.test(tab), "mostra o nome da certidão e o Sindicalizando");
  doc.getElementById("vprSit").value = ""; doc.getElementById("vprSit").dispatchEvent(new win.Event("change")); await t.assentar(50);
  b.ok(/ANA MARIA SOUZA/.test(doc.getElementById("vprTab").textContent), "em Todas, aparece a Ana com o protocolo");
  if (process.env.VPR_HTML) require("fs").writeFileSync(process.env.VPR_HTML, "<!doctype html>" + doc.documentElement.outerHTML);
  b.ok(doc.getElementById("vprAcoes").style.display === "none", "sem ninguém marcado, a barra de ações (aprovar/pedir/lembrar) não aparece");
  doc.getElementById("vprBusca").value = "beatriz"; doc.getElementById("vprBusca").dispatchEvent(new win.Event("input")); await t.assentar(250);
  const cxB = [...doc.querySelectorAll("#vprTab tr")].find(tr => /BEATRIZ LIMA/.test(tr.textContent)).querySelector(".vpam-cx");
  b.ok(!!cxB, "a linha da Beatriz tem a caixinha de marcar");
  cxB.checked = true; cxB.dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(120);
  b.ok(doc.getElementById("vprAcoes").style.display === "flex" && /Aprovar e enviar os prontos \(1\)/.test(doc.getElementById("vprBtAprovar").textContent), "marcada a Beatriz, a barra aparece e conta 1 pessoa pronta", doc.getElementById("vprBtAprovar").textContent);
  t.clicar("#vprBtAprovar"); await t.assentar(50);
  const n0 = t.chamadas.filter(c => c.fn === "voucherPedidosLoteAprovarPessoa").length;
  t.clicar("#vprLOk"); await t.assentar(200);
  b.igual(t.chamadas.filter(c => c.fn === "voucherPedidosLoteAprovarPessoa").length, n0, "sem \"Conferi a lista\", nada sai");
  t.marcar("#vprLConf", true); t.clicar("#vprLOk"); await t.assentar(1500);
  b.ok(t.chamadas.some(c => c.fn === "voucherPedidosLoteAprovarPessoa"), "com o clique, o lote roda");
  b.igual(String(ped("bia@exemplo.com").ESTADO), "CONCLUIDO", "a Beatriz foi emitida e enviada");
  b.ok(/1 de 1/.test(doc.getElementById("vprLProg").textContent), "mostra o resultado", doc.getElementById("vprLProg").textContent);

  b.fluxo("na página de verdade: só a chave; a lista vem do servidor no 1º uso");
  const fsx = require("fs"), px = require("path");
  g.voucherPedidosRelacaoTela = () => fsx.readFileSync(px.join(__dirname, "..", "..", "VoucherPedidosRelacaoUI.html"), "utf8");
  const t2 = dom.montar(g, ["Scripts_Certificado.html", "VoucherPedidosEmailUI.html", "VoucherPedidosRelacaoCarga.html"], { token: TOKEN });
  await t2.assentar(100);
  b.ok(!!t2.doc.getElementById("vprChave") && !t2.doc.getElementById("vprSec") && !t2.doc.getElementById("vpeAbaRelacao"), "antes: a chave existe no topo da Entrada, a lista não (não pesa na página)");
  t2.clicar("[data-vpr-modo='lista']"); await t2.assentar(600);
  b.ok(t2.chamadas.some(c => c.fn === "voucherPedidosRelacaoTela") && !!t2.doc.getElementById("vprSec"), "1º clique: busca a tela no servidor");
  await t2.assentar(400);
  b.ok(t2.doc.getElementById("vprSec").style.display === "block" && /FABIO DIAS/.test(t2.doc.getElementById("vprTab").textContent), "e mostra a relação", t2.doc.getElementById("vprSec").style.display + " / " + typeof t2.win.VPR + " / " + t2.doc.getElementById("vprTab").textContent.slice(0, 120));
  const idx = fsx.readFileSync(px.join(__dirname, "..", "..", "index.html"), "utf8");
  b.ok(/include\('VoucherPedidosRelacaoCarga'\)/.test(idx) && !/include\('VoucherPedidosRelacaoUI'\)/.test(idx), "o index inclui só o carregador");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
