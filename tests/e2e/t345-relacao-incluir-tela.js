/**
 * TELA — "＋ Incluir relação da escola" (VoucherRelacaoEscolaUI.html), 10/12/2026.
 *
 * DOM real (jsdom), backend real (gas.js), cliques reais; IA simulada.
 * Prova: o botão aparece no cabeçalho da lista de pedidos; abre a janela de inclusão; sem e-mail ou sem relação ela avisa
 * e não cria nada; com e-mail + arquivo escolhido (e com texto colado) cria a relação e abre direto a janela da relação
 * já lida, sem passar pelo e-mail; o e-mail da resposta é o digitado.
 * NÃO prova: aparência/CSS, arrastar e colar foto num navegador de verdade, a redução da foto (canvas), a foto lida pela IA.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const dom = require("./dom");

if (!dom.jsdomDisponivel()) {
  b.fluxo("INCLUIR RELAÇÃO · Tela");
  b.naoTestavel("tela de incluir relação", "jsdom não instalado — rode: npm install jsdom");
  b.resumo();
  process.exit(process.exitCode || 0);
}

const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
shA.appendRow(["11144477735", "ADRIANA FONSECA DE OLIVEIRA COSTA", "SIM", "", "", "COLEGIO ALFA"]);
const SIM = require("./vpe-simulador").instalar(g, amb);
SIM.EXTRACOES.MAN = {
  titulo: "Relatório de Gratuidades - Ano Letivo 2027", ano_letivo: "2027", legenda: [],
  linhas: [
    { unidade: "JP", aluno: "Felipe Oliveira Costa", colaborador: "Adriana Fonseca de Oliveira Costa", tipo: "AA", serie: "6º", ensino: "Fund", legenda: "" },
    { unidade: "VV", aluno: "Inácio de Assis Silva", colaborador: "Daniela Silva Fontes de Assis", tipo: "AA", serie: "7º", ensino: "Fund", legenda: "" }
  ]
};

const t = dom.montar(g, ["VoucherPedidosEmailUI.html", "VoucherRelacaoEscolaUI.html"], { token: TOKEN });
const win = t.win, doc = t.doc;
const el = id => doc.getElementById(id);
const nManual = () => { const sh = g.vreManualAba_(); return Math.max(0, sh.getLastRow() - 1); };

(async function () {
  b.fluxo("INCLUIR RELAÇÃO · Tela");
  win.VPE.carregar(); await t.assentar(60);
  const botao = el("vpeBtnIncluirRel");
  b.ok(botao && /Incluir relação da escola/.test(botao.textContent), "o cabeçalho da lista tem o botão \"Incluir relação da escola\"");
  t.clicar(botao); await t.assentar(30);
  b.ok(el("vreInc").classList.contains("aberto"), "abre a janela de inclusão");
  b.ok(!!el("vreIncEscola") && !!el("vreIncEmail") && !!el("vreIncArq") && !!el("vreIncTexto"), "com escola, e-mail, arquivo e texto");

  b.passo("sem e-mail e sem relação");
  t.clicar(el("vreIncOk")); await t.assentar(100);
  b.ok(/Anexe a foto/.test(el("vreIncMsg").textContent), "avisa que falta a relação", el("vreIncMsg").textContent);
  b.igual(nManual(), 0, "nada foi criado");
  el("vreIncTexto").value = "Felipe; Adriana CASO:MAN";
  t.clicar(el("vreIncOk")); await t.assentar(150);
  b.ok(/e-mail da escola/i.test(el("vreIncMsg").textContent), "sem e-mail, o servidor recusa e a tela mostra", el("vreIncMsg").textContent);
  b.igual(nManual(), 0, "e nada foi criado");

  b.passo("com e-mail e arquivo escolhido");
  el("vreIncTexto").value = "";
  const arq = new win.File([Buffer.from("%PDF-1.4 teste CASO:MAN")], "relacao.pdf", { type: "application/pdf" });
  Object.defineProperty(el("vreIncArq"), "files", { value: [arq], configurable: true });
  el("vreIncArq").dispatchEvent(new win.Event("change", { bubbles: true }));
  await t.assentar(150);
  b.ok(/relacao\.pdf/.test(el("vreIncArqNome").textContent), "mostra o nome do arquivo escolhido", el("vreIncArqNome").textContent);
  el("vreIncEmail").value = "escola@exemplo.com"; el("vreIncEscola").value = "Colégio Alfa";
  el("vreIncTexto").value = "CASO:MAN";   // o marcador do simulador só é lido em texto
  t.clicar(el("vreIncOk")); await t.assentar(300);
  b.igual(nManual(), 1, "criou a relação");
  b.ok(!el("vreInc").classList.contains("aberto"), "fechou a janela de inclusão");
  b.ok(el("vreModal").classList.contains("aberto"), "abriu a janela da relação");
  b.igual(doc.querySelectorAll("#vreLinhas tr").length, 2, "já lida: 2 linhas na tabela");
  b.ok(/escola@exemplo\.com/.test(el("vreSub").textContent), "o e-mail da resposta é o digitado", el("vreSub").textContent);
  b.igual(el("vreCab").querySelector("input") && el("vreCab").querySelector("input").value, "Colégio Alfa", "a escola informada vai para o cabeçalho");
  b.igual(g.vpeLinhas_().length, 0, "nada entrou na lista de pedidos por e-mail");
  b.resumo();
})().catch(e => { console.error(e); process.exitCode = 1; });
