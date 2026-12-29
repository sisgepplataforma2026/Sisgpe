/**
 * TELA — Relação de gratuidades da escola (VoucherRelacaoEscolaUI.html), 10/12/2026.
 *
 * DOM real (jsdom), backend real (gas.js), cliques reais; caixa e IA simuladas.
 * Prova: o botão no pedido abre e lê a relação; ninguém vem marcado Sim/Não; "marcar pela base" só marca quem a base
 * mostra como filiado e o resto continua com a decisão da Secretaria; sem Sim/Não em todas as linhas nada é criado;
 * criar prévias não emite nem envia; a prévia abre; o envio pede um segundo clique de confirmação, usa o texto
 * EDITADO e vai uma vez só; o pedido fecha; tudo com o token de sessão.
 * NÃO prova: aparência/CSS, a foto de verdade lida pela IA, o PDF de verdade, a entrega do e-mail.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const dom = require("./dom");

if (!dom.jsdomDisponivel()) {
  b.fluxo("RELAÇÃO DA ESCOLA · Tela");
  b.naoTestavel("tela da relação da escola", "jsdom não instalado — rode: npm install jsdom");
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
shA.appendRow(["52998224725", "MARCOS AUGUSTO MARTINS CARDOSO", "SIM", "", "", "COLEGIO ALFA"]);
shA.appendRow(["39053344705", "URSULA SOUTO RODRIGUES COITÉ", "NAO", "", "", "COLEGIO ALFA"]);
shA.appendRow(["15350946056", "JOANA PRATES LIMA", "SIM", "", "", "COLEGIO ALFA"]);
const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread } = SIM;
const L = (aluno, colaborador, serie, ensino, legenda, unidade) =>
  ({ unidade: unidade || "JP", aluno, colaborador, tipo: "AA", serie, ensino, legenda: legenda || "" });
EXTRACOES.REL = {
  titulo: "Relatório de Gratuidades - Ano Letivo 2027", ano_letivo: "2027",
  legenda: [{ cor: "cinza claro", significado: "Aluno novo" }, { cor: "cinza escuro", significado: "Não vai fazer" }],
  linhas: [
    L("Felipe Oliveira Costa", "Adriana Fonseca de Oliveira Costa", "6º", "Fund"),
    L("Augusto Franklin Martins Cardoso", "Marcos Augusto Martins Cardoso", "PV", "PV"),
    L("Inácio de Assis Silva", "Daniela Silva Fontes de Assis", "7º", "Fund", "Aluno novo", "VV"),
    L("Miguel Souto Coité", "Ursula Souto Rodrigues Coité", "V", "Inf"),
    L("Pedro Souto Coité", "Ursula Souto Rodrigues Coité", "5º", "Fund", "Não vai fazer"),
    L("Kid Um Lima", "Joana Prates Lima", "1º", "Fund"), L("Kid Dois Lima", "Joana Prates Lima", "2º", "Fund"),
    L("Kid Três Lima", "Joana Prates Lima", "3º", "Fund"), L("Kid Quatro Lima", "Joana Prates Lima", "4º", "Fund")
  ]
};
novaThread("Relação de gratuidades 2027", "escola@exemplo.com", "Segue a relação de gratuidades 2027 para o voucher de bolsa. CASO:REL", [SIM.pdf("relacao.pdf")]);
SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
const ped = () => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "escola@exemplo.com");
const ID = ped().ID_PEDIDO;

const t = dom.montar(g, ["VoucherPedidosEmailUI.html", "VoucherRelacaoEscolaUI.html"], { token: TOKEN });
const win = t.win, doc = t.doc;
const el = id => doc.getElementById(id);
const linhaTr = nome => Array.from(doc.querySelectorAll("#vreLinhas tr")).find(x => x.textContent.indexOf(nome) > -1);
const radio = (nome, v) => linhaTr(nome).querySelector("input[type=radio][value='" + v + "']");
const decidir = (nome, v) => t.marcar("#vreLinhas tr[data-linha='" + linhaTr(nome).getAttribute("data-linha") + "'] input[type=radio][value='" + v + "']", true);
const botoes = () => Array.from(doc.querySelectorAll("#vreAcoes button")).map(x => x.textContent.trim());
const filaN = () => g.vpeLinhas_(SIM.aba("Saida")).length;

(async function () {
  b.fluxo("RELAÇÃO DA ESCOLA · Tela · 1. Abrir e ler");
  win.VPE.carregar(); await t.assentar(60);
  win.VPE.abrir(ID); await t.assentar(100);
  const btn = doc.querySelector("#vpeModal [data-vre='abrir']");
  b.ok(btn && /relação da escola/.test(btn.textContent), "o pedido tem o botão \"É uma relação da escola\"");
  b.igual(el("vpeModal").getAttribute("data-pedido"), ID, "o modal do pedido guarda o id para a relação");
  t.clicar(btn); await t.assentar(150);
  b.ok(el("vreModal").classList.contains("aberto"), "abre a janela da relação");
  b.igual(doc.querySelectorAll("#vreLinhas tr").length, 9, "9 linhas na tabela");
  b.igual(doc.querySelectorAll("#vreLinhas input[type=radio]:checked").length, 0, "NINGUÉM vem marcado Sim/Não");
  b.ok(/2027\/1/.test(el("vreCab").innerHTML) && /ANUAL/.test(el("vreCab").innerHTML), "cabeçalho: ANUAL, 2027/1");
  b.ok(linhaTr("Pedro").className.indexOf("fora") > -1, "\"Não vai fazer\" vem desmarcada e apagada");
  b.ok(/Aluno novo/.test(linhaTr("Inácio").textContent), "a legenda aparece na linha");
  b.ok(/base: filiado/.test(linhaTr("Felipe").textContent), "pista da base na linha da Adriana");
  b.ok(/NÃO consta como filiado/.test(linhaTr("Miguel").textContent), "a base diz que a Ursula não é filiada");
  b.ok(/não achei na base/.test(linhaTr("Inácio").textContent), "e a Daniela não está na base");
  b.ok(/base de associados \(nome igual\)/.test(linhaTr("Felipe").textContent), "origem do CPF à vista");
  b.igual(botoes().filter(x => /Ver prévias/.test(x)).length, 1, "botão Ver prévias");
  b.ok(t.chamadas.some(c => c.fn === "voucherRelacaoAbrir" && c.args[c.args.length - 1] === TOKEN), "a leitura vai com o token de sessão");

  b.fluxo("RELAÇÃO DA ESCOLA · Tela · 2. Decidir");
  b.passo("marcar pela base só marca quem a base mostra como filiado");
  t.clicar("[data-vre='marcarBase']"); await t.assentar(60);
  b.ok(radio("Felipe", "SIM").checked, "Felipe (base: filiada) vem Sim");
  b.ok(radio("Augusto", "SIM").checked, "Augusto (base: filiado) vem Sim");
  b.ok(radio("Kid Um", "SIM").checked, "os filhos da Joana vêm Sim");
  b.ok(!radio("Miguel", "SIM").checked && !radio("Miguel", "NAO").checked, "Miguel (base: NÃO filiada) continua SEM decisão");
  b.ok(!radio("Inácio", "SIM").checked && !radio("Inácio", "NAO").checked, "Inácio (fora da base) continua SEM decisão");

  b.passo("sem Sim/Não em todas as linhas, nada é criado");
  const solAntes = g.vpeLinhas_(g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName("Voucher_Solicitacoes")).length;
  t.clicar(Array.from(doc.querySelectorAll("#vreAcoes button")).find(x => /Ver prévias/.test(x.textContent))); await t.assentar(80);
  b.igual(g.vpeLinhas_(g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName("Voucher_Solicitacoes")).length, solAntes, "nenhuma solicitação criada");
  b.ok(!t.chamadas.some(c => c.fn === "voucherRelacaoCriar"), "nem pediu ao servidor para criar");

  b.passo("a Secretaria decide: Inácio Não, Miguel Sim (contra a pista), Kid Quatro fora");
  decidir("Inácio", "NAO"); await t.assentar(30);
  decidir("Miguel", "SIM"); await t.assentar(30);
  t.marcar("#vreLinhas tr[data-linha='" + linhaTr("Kid Quatro").getAttribute("data-linha") + "'] input[data-vre-k='incluir']", false); await t.assentar(30);
  b.ok(/6 Sim/.test(el("vreBarra").textContent) && /1 Não/.test(el("vreBarra").textContent), "o resumo diz 6 Sim e 1 Não", el("vreBarra").textContent);
  await t.assentar(800);   // o autosave
  b.ok(t.chamadas.some(c => c.fn === "voucherRelacaoConferir"), "as escolhas são guardadas sozinhas");

  b.fluxo("RELAÇÃO DA ESCOLA · Tela · 3. Ver prévias (cria, não emite nem envia)");
  const out0 = amb.outbox.length, fila0 = filaN();
  t.clicar(Array.from(doc.querySelectorAll("#vreAcoes button")).find(x => /Ver prévias/.test(x.textContent))); await t.assentar(500);
  const criadas = Array.from(doc.querySelectorAll("#vreLinhas tr.feita")).length;
  b.igual(criadas, 6, "6 linhas com protocolo", el("vreProg").textContent);
  b.ok(/BOLSA-\d{4}-\d+/.test(linhaTr("Felipe").textContent) && /100%/.test(linhaTr("Felipe").textContent), "a linha mostra protocolo e percentual");
  b.ok(/60%/.test(linhaTr("Kid Três").textContent), "o 3º dependente da Joana: 60%");
  b.igual(filaN(), fila0, "nada na fila de envio"); b.igual(amb.outbox.length, out0, "nenhum e-mail saiu");
  b.ok(!g.voucherLinhaEmitido_(linhaTr("Felipe").textContent.match(/BOLSA-\d{4}-\d+/)[0]), "nada emitido");
  b.ok(botoes().some(x => /Emitir e enviar à escola/.test(x)), "agora o botão é Emitir e enviar à escola", botoes().join(" | "));
  b.ok(el("vreEtapa2").style.display !== "none" && /Felipe Oliveira Costa/.test(el("vreTexto").value) && /Inácio de Assis Silva/.test(el("vreTexto").value),
    "o e-mail aparece pronto, com os Sim e o Não");
  b.ok(/escola@exemplo\.com/.test(el("vrePara").textContent), "para a escola que pediu");
  b.ok(el("vreCab").querySelector("input").disabled, "o cabeçalho trava depois de criado");

  b.passo("prévia de uma linha");
  t.clicar(linhaTr("Felipe").querySelector("[data-vre='previa']")); await t.assentar(150);
  b.ok(el("vrePrevia").classList.contains("aberto"), "abre a prévia");
  b.ok(String(el("vrePreviaFrame").srcdoc || el("vrePreviaFrame").getAttribute("srcdoc") || "").length > 200, "com o certificado");
  t.clicar("#vrePrevia [data-vre='fecharPrevia']"); await t.assentar(20);
  b.ok(!el("vrePrevia").classList.contains("aberto"), "e fecha");

  b.fluxo("RELAÇÃO DA ESCOLA · Tela · 4. Emitir e enviar (um e-mail só)");
  const ta = el("vreTexto"); ta.value = ta.value.replace("Segue", "Prezados, segue"); ta.dispatchEvent(new win.Event("input", { bubbles: true }));
  const bEnv = () => Array.from(doc.querySelectorAll("#vreAcoes button")).find(x => /Emitir e enviar|Confirmar/.test(x.textContent));
  t.clicar(bEnv()); await t.assentar(50);
  b.ok(/Confirmar/.test(bEnv().textContent) && /escola@exemplo\.com/.test(bEnv().textContent), "o primeiro clique só pede confirmação", bEnv().textContent);
  b.igual(filaN(), fila0, "ainda nada saiu");
  t.clicar(bEnv()); await t.assentar(600);
  b.igual(filaN(), fila0 + 1, "UM e-mail na fila");
  const fila = g.vpeLinhas_(SIM.aba("Saida")), saida = fila[fila.length - 1];
  b.ok(/Prezados, segue/.test(String(saida.HTML)), "saiu o texto EDITADO");
  b.igual(String(saida.ANEXOS_FILE_IDS).split(",").filter(String).length, 6, "com 6 certificados anexados");
  b.igual(ped().ESTADO, "CONCLUIDO", "o pedido fecha");
  b.ok(!el("vreModal").classList.contains("aberto") && !el("vpeModal").classList.contains("aberto"), "as duas janelas fecham");
  b.ok(t.chamadas.filter(c => /^voucherRelacao/.test(c.fn)).every(c => c.args[c.args.length - 1] === TOKEN), "toda chamada da relação leva o token");

  b.resumo();
})().catch(e => { console.error(e); process.exit(1); });
