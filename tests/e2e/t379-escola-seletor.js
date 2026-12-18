/**
 * t379 — digitar o nome da escola abre a lista para escolher (usuário, 18/12/2026: "salesiano, tem que aparecer salesiano
 * Jardim Camburi, colégio salesiano e todas as escolas relacionadas a este nome"). Prova (jsdom + backend real): Instituição de
 * ensino, Escola onde trabalha e a instituição do dependente abrem a lista do cadastro; escolher grava o nome e traz o e-mail;
 * nome inteiro que não acha tenta pela palavra que distingue ("Colégio Salesiano Jardim Camburi" → "salesiano").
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
  const CAB = ["EscolaID", "Unidade", "Escola (Razão Social)", "CNPJ", "E-mail (principal)", "E-mails (todos)", "Telefone 1", "Telefone 2", "Cidade",
    "Endereço", "Número", "Bairro", "Complemento", "UF", "CEP", "NOME_FANTASIA", "SITUACAO_CADASTRAL", "Rede", "RAZAO_SOCIAL"];
  let sh = ss.getSheetByName("Escolas"); if (sh) ss.deleteSheet(sh);
  sh = ss.insertSheet("Escolas"); sh.getRange(1, 1, 1, CAB.length).setValues([CAB]);
  const esc = [["INSPETORIA SAO JOAO BOSCO - JARDIM CAMBURI", "SALESIANO JARDIM CAMBURI", "Vitória", "camburi@salesiano.br"],
    ["INSPETORIA SAO JOAO BOSCO - COLEGIO SALESIANO", "COLEGIO SALESIANO", "Vitória", "colegio@salesiano.br"],
    ["INSPETORIA SAO JOAO BOSCO - VILA VELHA", "SALESIANO VILA VELHA", "Vila Velha", "vv@salesiano.br"],
    ["CENTRO EDUCACIONAL ALFA LTDA", "COLEGIO ALFA", "Serra", "alfa@exemplo.com"]];
  sh.getRange(2, 1, esc.length, CAB.length).setValues(esc.map((e, i) => CAB.map(c => ({ EscolaID: "ESC" + i, "Escola (Razão Social)": e[0], RAZAO_SOCIAL: e[0],
    NOME_FANTASIA: e[1], Cidade: e[2], "E-mail (principal)": e[3], CNPJ: String(11111111000100 + i), UF: "ES", SITUACAO_CADASTRAL: "ATIVA" }[c] || ""))));
  try { g.cacheEscolasLimparFatias_ && g.cacheEscolasLimparFatias_(); } catch (e) {}
  b.ok(g.voucherBuscarEscola("salesiano", TOKEN).escolas.length === 3, "o servidor acha as 3 unidades do Salesiano");

  const p = pedido("SAL", "11144477735", "PAULA EXEMPLO", "paula@exemplo.com",
    { curso: "Pedagogia", modalidade: "GRADUACAO", area: "HUMANAS", periodo: "2027/1", instituicao_ensino: "" });
  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  const t = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  win.VPE.abrir(p.ID_PEDIDO); await t.assentar(200);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(300);
  const digita = async (x, v) => { x.value = v; x.dispatchEvent(new win.Event("input", { bubbles: true })); await t.assentar(500); };

  b.fluxo("Instituição de ensino: digitar \"salesiano\" abre as 3 unidades; escolher grava e traz o e-mail");
  const inst = doc.querySelector("#vpeMCampos [data-k='instituicao']");
  await digita(inst, "salesiano");
  let lista = doc.getElementById("vpeEscLista");
  b.ok(lista && lista.querySelectorAll("[data-esc]").length === 3, "abriu a lista com as 3", lista && lista.textContent.slice(0, 200));
  b.ok(/SALESIANO JARDIM CAMBURI/.test(lista.textContent) && /COLEGIO SALESIANO/.test(lista.textContent), "Jardim Camburi e Colégio Salesiano na lista");
  if (process.env.VPE_HTML) { doc.querySelectorAll("input").forEach(x => x.setAttribute("value", x.value)); doc.querySelectorAll("select").forEach(x => Array.from(x.options).forEach(o => o.selected ? o.setAttribute("selected", "") : o.removeAttribute("selected"))); require("fs").writeFileSync(process.env.VPE_HTML, "<!doctype html>" + doc.documentElement.outerHTML); }
  const item = Array.from(lista.querySelectorAll("[data-esc]")).find(x => /JARDIM CAMBURI/.test(x.textContent));
  item.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true }));
  b.igual(inst.value, "INSPETORIA SAO JOAO BOSCO - JARDIM CAMBURI", "gravou a escola escolhida");
  b.igual(doc.querySelector("#vpeMCampos [data-k='emailInstituicao']").value, "camburi@salesiano.br", "e o e-mail dela");
  b.ok(!doc.getElementById("vpeEscLista"), "a lista fecha");

  b.fluxo("nome inteiro que não acha: tenta pela palavra que distingue");
  await digita(inst, "Colégio Salesiano Jardim Camburi"); await t.assentar(300);
  lista = doc.getElementById("vpeEscLista");
  b.ok(lista && lista.querySelectorAll("[data-esc]").length === 3, "\"Colégio Salesiano Jardim Camburi\" mostra as unidades do Salesiano", lista && lista.textContent.slice(0, 120));
  doc.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape" }));

  b.fluxo("Escola onde trabalha e a instituição do dependente também");
  await digita(doc.querySelector("#vpeMCampos [data-k='escola']"), "alfa");
  lista = doc.getElementById("vpeEscLista");
  b.ok(lista && /COLEGIO ALFA/.test(lista.textContent), "Escola onde trabalha: abre a lista");
  doc.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape" }));
  t.clicar("[data-vpe='depAdd']"); await t.assentar(150);
  const di = doc.querySelector("#vpeMDeps [data-dep='0'][data-f='instituicao']");
  b.ok(!!di, "cartão do dependente criado");
  await digita(di, "salesiano");
  lista = doc.getElementById("vpeEscLista");
  b.ok(lista && lista.querySelectorAll("[data-esc]").length === 3, "instituição do dependente: abre a lista");
  Array.from(lista.querySelectorAll("[data-esc]")).find(x => /VILA VELHA/.test(x.textContent)).dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true }));
  b.igual(di.value, "INSPETORIA SAO JOAO BOSCO - VILA VELHA", "gravou no cartão");
  b.igual(doc.querySelector("#vpeMDeps [data-dep='0'][data-f='emailInstituicao']").value, "vv@salesiano.br", "com o e-mail no cartão");
  await digita(inst, "xy"); b.ok(!doc.getElementById("vpeEscLista"), "menos de 3 letras: não abre");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
