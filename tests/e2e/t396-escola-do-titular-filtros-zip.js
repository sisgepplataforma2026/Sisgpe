/**
 * t396 — 28/12/2026, três pedidos do usuário: (1) "Tem que colocar filtros" no cabeçalho da Lista nominal (desenho aprovado);
 * (2) "Tem que buscar a mesma escola do titular, salvo quando não for da mesma rede"; (3) "baixar todos os anexos (opção)".
 * Backend real + DOM real. NÃO PROVA: o .zip aberto no computador (o Utilities.zip é do Google), aparência, download no iframe.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base"), dom = require("./dom");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
g.listarEscolasCadastro_interno_ = () => [
  { NomeEscola: "Colégio Salesiano Nossa Senhora da Vitória", Fantasia: "544", CNPJ: "11222333000144", EscolaID: "1" },
  { NomeEscola: "Colégio Salesiano Jardim Camburi", Fantasia: "546", CNPJ: "11222333000225", EscolaID: "2" },
  { NomeEscola: "Associação Educacional Exemplo", Fantasia: "AEE", CNPJ: "44555666000177", EscolaID: "3" },
  { NomeEscola: "Faculdade Horizonte", Fantasia: "", CNPJ: "44555666000258", EscolaID: "4" },
  { NomeEscola: "Colégio Girassol", Fantasia: "", CNPJ: "77888999000100", EscolaID: "5" }];
const SIM = require("./vpe-simulador").instalar(g, amb), { EXTRACOES, novaThread, CC, RG, base } = SIM;
const SALE = "Colégio Salesiano Nossa Senhora da Vitória";
function pedido(caso, cpf, nome, email, escola, extra, corpo) {
  if (cpf) shA.appendRow([cpf, nome, "SIM", email, "27999990001", escola]);
  EXTRACOES[caso] = base(Object.assign({ titular: { nome, cpf }, curso: "Marketing", area: "HUMANAS",
    anexos: [CC(nome, cpf, b.mes(-1), escola), RG(2, nome, cpf)] }, extra || {}));
  novaThread("Voucher", email, "Voucher 2027/1. CASO:" + caso + " " + (corpo || ""), (extra && extra._arq) || [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  return g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
}
const campos = r => JSON.parse(r.DADOS_JSON).campos;
(async () => {
  b.fluxo("(2) a instituição de ensino vem da escola do titular");
  const p1 = pedido("A1", "11144477735", "ANA EXEMPLO UM", "a1@exemplo.com", SALE, { instituicao_ensino: "" });
  b.igual(campos(p1).instituicao.valor, SALE, "o e-mail não diz: a escola do titular");
  b.igual(campos(p1).instituicao.origem, "a mesma escola do titular", "com a origem à vista");
  b.ok(!/INSTITUICAO/.test(p1.PENDENCIAS_JSON), "e não pede mais a instituição à pessoa", p1.PENDENCIAS_JSON);
  const p2 = pedido("A2", "52998224725", "BRUNO EXEMPLO DOIS", "a2@exemplo.com", SALE, { instituicao_ensino: "SALESIANO" });
  b.igual(campos(p2).instituicao.valor, SALE, "só o nome da rede (\"SALESIANO\"): a escola do titular");
  const p3 = pedido("A3", "39053344705", "CARLA EXEMPLO TRES", "a3@exemplo.com", SALE, { instituicao_ensino: "Colégio Salesiano Jardim Camburi" });
  b.ok(campos(p3).instituicao.valor === "Colégio Salesiano Jardim Camburi" && /mesma rede do titular/.test(campos(p3).instituicao.origem), "outra unidade da mesma rede: fica a do e-mail", JSON.stringify(campos(p3).instituicao));
  const p4 = pedido("A4", "12345678909", "DIEGO EXEMPLO QUATRO", "a4@exemplo.com", "Associação Educacional Exemplo", { instituicao_ensino: "Faculdade Horizonte" });
  b.ok(/mesma rede/.test(campos(p4).instituicao.origem), "nomes diferentes, mesma raiz de CNPJ: mesma rede", campos(p4).instituicao.origem);
  const p5 = pedido("A5", "86288366757", "ELIAS EXEMPLO CINCO", "a5@exemplo.com", SALE, { instituicao_ensino: "Colégio Girassol" });
  b.ok(campos(p5).instituicao.valor === "Colégio Girassol" && /confira/.test(campos(p5).instituicao.origem), "outra rede: fica a do e-mail, com 'confira'", campos(p5).instituicao.origem);
  b.igual(g.vpmrComparar_("Centro Universitário Salesiano", SALE, null, null), "REDE", "Centro Universitário Salesiano não vira Colégio Salesiano");
  g.voucherPedidosSalvarCampos(p1.ID_PEDIDO, { instituicao: "Colégio Girassol" }, TOKEN);
  b.igual(campos(g.vpeAcharPorId_(p1.ID_PEDIDO)).instituicao.valor, "Colégio Girassol", "o que a pessoa digita vale mais");

  b.fluxo("os que já estavam parados sem instituição são reconferidos (sem enviar nada)");
  const velho = g.vpeAcharPorId_(p2.ID_PEDIDO), dv = JSON.parse(velho.DADOS_JSON);
  dv.extracao.instituicao = ""; dv.campos.instituicao = { valor: "", origem: "" }; velho.DADOS_JSON = JSON.stringify(dv); velho.ESTADO = "FALTA_DOC";
  velho.PENDENCIAS_JSON = JSON.stringify([{ tipo: "FALTA", texto: "Instituição de ensino não informada.", pedir: "x", item: "INSTITUICAO" }]); g.vpeGravar_(velho);
  const out0 = amb.outbox.length;
  b.igual(g.vpmrReconferirAntigos_(), 1, "um reconferido");
  b.ok(campos(g.vpeAcharPorId_(p2.ID_PEDIDO)).instituicao.valor === SALE && !/INSTITUICAO/.test(g.vpeAcharPorId_(p2.ID_PEDIDO).PENDENCIAS_JSON), "ficou com a escola do titular");
  b.igual(g.vpmrReconferirAntigos_(), 0, "na vez seguinte, nada a fazer"); b.igual(amb.outbox.length, out0, "nenhum e-mail");

  b.fluxo("(3) todos os anexos num .zip");
  const p6 = pedido("A6", "", "JESSICA EXEMPLO SEIS", "a6@exemplo.com", "", { instituicao_ensino: "Colégio Girassol", anexos: [],
    beneficiario: { tipo: "FILHO", nome: "BENTO EXEMPLO", data_nascimento: "15/09/2021" }, curso: "", _arq: [SIM.pdf("Certidão.pdf"), SIM.pdf("Certidão.pdf"), SIM.jpg("rg.jpg")] });
  let nomes = null; const z0 = g.Utilities.zip;
  g.Utilities.zip = (l, n) => { nomes = l.map(x => x.getName()); return g.Utilities.newBlob("PK", "application/zip", n); };
  const z = g.voucherPedidosAnexosZip(p6.ID_PEDIDO, TOKEN);
  b.ok(z.ok && z.quantos === 3, "os 3 anexos", z.mensagem);
  b.igual(JSON.stringify(nomes), JSON.stringify(["Certidão.pdf", "Certidão (2).pdf", "rg.jpg"]), "nome repetido ganha (2)");
  b.igual(z.nome, "Anexos - JESSICA EXEMPLO SEIS.zip", "o nome do arquivo");
  b.ok(!g.voucherPedidosAnexosZip(p6.ID_PEDIDO, "token-falso").ok, "sem sessão, não baixa");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  const t = dom.montar(g, ["Scripts_Certificado.html", "VoucherPedidosEmailUI.html", "VoucherPedidosRelacaoUI.html"], { token: TOKEN }), doc = t.doc, win = t.win;
  await t.assentar(100);
  b.fluxo("a janela do pedido");
  win.VPE.abrir(p6.ID_PEDIDO); await t.assentar(400);
  const esc = doc.querySelector("#vpeMCampos [data-k='escola']");
  b.ok(esc.value === "Colégio Girassol" && /confirme/.test(esc.parentNode.textContent), "não se sabe onde trabalha: sugere a instituição, pedindo para confirmar", esc.value + " / " + esc.parentNode.textContent);
  b.ok(/Escola onde trabalha não identificada/.test(g.vpeAcharPorId_(p6.ID_PEDIDO).PENDENCIAS_JSON), "enquanto ninguém confirma, continua pendente");
  let baixou = ""; win.URL.createObjectURL = () => "blob:x"; win.HTMLAnchorElement.prototype.click = function () { baixou = this.download; };
  const bt = doc.querySelector("[data-vpe='baixarTodos']"); b.igual(bt && bt.textContent, "⬇ Baixar todos (3)", "o botão");
  bt.dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await t.assentar(300);
  b.igual(baixou, "Anexos - JESSICA EXEMPLO SEIS.zip", "baixa o .zip"); b.ok(!bt.disabled, "e o botão volta");
  g.Utilities.zip = z0;
  g.voucherPedidosSalvarCampos(p6.ID_PEDIDO, { escola: esc.value }, TOKEN);
  b.ok(!/Escola onde trabalha não identificada/.test(g.vpeAcharPorId_(p6.ID_PEDIDO).PENDENCIAS_JSON), "salvou: a escola fica confirmada");

  b.fluxo("(1) filtros no cabeçalho");
  win.VPR.modo("lista"); win.VPR.carregar(); await t.assentar(500);
  const linhas = () => Array.from(doc.querySelectorAll("#vprTab tr")).slice(1).filter(x => x.querySelector("b")).map(x => x.querySelector("b").textContent);
  const clica = x => x.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  const filtra = (col, v) => { clica(doc.querySelector("[data-cf='" + col + "']")); const i = Array.from(doc.querySelectorAll("#vprPop input")).find(x => x.value === v); if (!i) return false; i.checked = true; clica(doc.querySelector("[data-pop='aplicar']")); return true; };
  const todos = linhas().length, kpi = doc.getElementById("vprK").textContent;
  b.ok(todos >= 5 && doc.querySelectorAll("#vprTab [data-cf]").length === 6 && doc.querySelectorAll("#vprTab [data-ord]").length === 5, "6 filtros e 5 ordenações", todos);
  b.ok(filtra("benef", "Filho(a)") && linhas().length === 1 && /JESSICA/i.test(linhas()[0]), "Beneficiário: Filho(a)", linhas().join());
  b.igual(doc.getElementById("vprK").textContent, kpi, "os contadores não mudam");
  b.ok(/1 de/.test(doc.getElementById("vprChips").textContent), "a etiqueta aparece", doc.getElementById("vprChips").textContent);
  b.ok(/Pedir o que falta \(1\)/.test(doc.getElementById("vprBtFalta").textContent), "Pedir o que falta: só o filtrado", doc.getElementById("vprBtFalta").textContent);
  clica(doc.querySelector("[data-tira='*']")); b.igual(linhas().length, todos, "Limpar filtros volta tudo");
  b.ok(filtra("escola", SALE) && linhas().length >= 2 && !linhas().some(x => /DIEGO|JESSICA/i.test(x)), "Escola", linhas().join());
  clica(doc.querySelector("[data-tira='escola']"));
  b.ok(filtra("falta", "Nome do curso") && linhas().every(x => /JESSICA/i.test(x)) && linhas().length === 1, "O que falta: Nome do curso", linhas().join());
  clica(doc.querySelector("[data-tira='*']"));
  filtra("pedido", "90"); b.ok(/90/.test(doc.getElementById("vprChips").textContent) && doc.querySelector("[data-cf='pedido']"), "sem ninguém no filtro, o cabeçalho continua para desfazer");
  clica(doc.querySelector("[data-tira='*']"));
  clica(doc.querySelector("[data-ord='assoc']")); const az = linhas(); clica(doc.querySelector("[data-ord='assoc']")); const za = linhas();
  b.ok(az[0] < az[az.length - 1] && za.join() === az.slice().reverse().join(), "ordena A–Z e Z–A", az.join() + " | " + za.join());
  filtra("benef", "Titular"); const naL = doc.getElementById("vprBtFalta").textContent; win.VPR.modo("cartoes");
  b.ok(/\(0\)/.test(naL) && /\(1\)/.test(doc.getElementById("vprBtFalta").textContent), "em Cartões, o filtro escondido não vale", doc.getElementById("vprBtFalta").textContent);
  win.VPR.modo("lista"); clica(doc.querySelector("[data-tira='*']")); clica(doc.querySelector("[data-cf='falta']"));
  if (process.env.VPR_HTML) require("fs").writeFileSync(process.env.VPR_HTML, "<!doctype html>" + doc.documentElement.outerHTML);
  b.resumo(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
