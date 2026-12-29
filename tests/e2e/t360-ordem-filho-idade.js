/**
 * PEDIDOS POR E-MAIL · ORDEM DO FILHO SUGERIDA PELA IDADE (15/12/2026).
 * Usuário: ensino básico = 1º e 2º filho 100%, 3º 60% — "o mais novo fica com 60%"; "eu posso alterar"; "Sim, pode
 * implementar". Backend real (gas.js) e a tela em jsdom. Prova: conta os filhos da pessoa no ensino básico no mesmo ano
 * (pedidos em aberto + vouchers da memória), ordena pela idade e sugere a ordem, com a lista na origem; o percentual sai
 * (3º = 60%); faculdade e outro ano não contam; falta de data de nascimento não sugere e diz de quem; a ordem do e-mail e
 * a corrigida pela equipe mandam. NÃO prova: o Apps Script de verdade, o CSS.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const dom = require("./dom");
const { g } = b.subir({});
b.seedUsuarios(g);
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
const CPF_M = "39053344705", CPF_O = "52998224725", CPF_R = "11144477735";
shA.appendRow([CPF_M, "MARINA SILVEIRA NOGUEIRA DE SOUZA", "SIM", "marina@exemplo.com", "27999990001", "ESCOLA ALFA"]);
shA.appendRow([CPF_O, "OTAVIO OUTRA PESSOA", "SIM", "otavio@exemplo.com", "27999990002", "ESCOLA BETA"]);
shA.appendRow([CPF_R, "RITA TERCEIRA", "SIM", "rita@exemplo.com", "27999990003", "ESCOLA GAMA"]);
const shS = ss.getSheetByName(g.VOUCHER_ABA_SOLICITACOES);
const cabS = shS.getRange(1, 1, 1, shS.getLastColumn()).getValues()[0].map(String);
const voucher = o => shS.appendRow(cabS.map(c => (o[c] !== undefined ? o[c] : "")));
const vM = (prot, nome, nasc, mod, per) => voucher({ NUMERO_PROTOCOLO: prot, CPF_SOLICITANTE: CPF_M, EMAIL: "marina@exemplo.com", TIPO_BENEFICIARIO: "FILHO",
  NOME_BENEFICIARIO: nome, DATA_NASCIMENTO_BENEFICIARIO: nasc, MODALIDADE: mod, PERIODO_REFERENCIA: per, STATUS_SOLICITACAO: "EMITIDO", DATA_SOLICITACAO: new Date(2026, 10, 20) });
vM("BOLSA-2027-000012", "ANA SILVEIRA ROCHA", new Date(2012, 0, 10), "ENSINO_FUNDAMENTAL", "'2027/1");  // conta — gravado com o apóstrofo, como o Voucher grava
vM("BOLSA-2027-000013", "LUCAS SILVEIRA ROCHA", new Date(2005, 4, 2), "GRADUACAO", "2027/1");          // faculdade: não conta
/* bolsa ANUAL: o período é gravado só com o ano ("'2027") — conta do mesmo jeito (15/12/2026) */
const CPF_T = "86288366757";
shA.appendRow([CPF_T, "TEREZA ANUAL", "SIM", "tereza@exemplo.com", "27999990004", "ESCOLA DELTA"]);
voucher({ NUMERO_PROTOCOLO: "BOLSA-2027-000020", CPF_SOLICITANTE: CPF_T, EMAIL: "tereza@exemplo.com", TIPO_BENEFICIARIO: "FILHO", NOME_BENEFICIARIO: "TEO ANUAL",
  DATA_NASCIMENTO_BENEFICIARIO: new Date(2009, 1, 1), MODALIDADE: "ENSINO_MEDIO", PERIODO_REFERENCIA: "'2027", STATUS_SOLICITACAO: "EMITIDO", DATA_SOLICITACAO: new Date(2026, 10, 20) });
vM("BOLSA-2026-000099", "BIA SILVEIRA ROCHA", new Date(2010, 6, 7), "ENSINO_MEDIO", "2026/2");         // outro ano: não conta

const EXT = {};
g.vpeExtrairPedido_ = function (texto) { const m = String(texto).match(/CASO:(\w+)/); return JSON.parse(JSON.stringify(EXT[m[1]])); };
const vazio = () => ({ eh_pedido_voucher: true, titular: { nome: "", cpf: "", telefone: "" }, beneficiario: { tipo: "", nome: "", data_nascimento: "" },
  curso: "", modalidade: "", area: "", instituicao_ensino: "", email_instituicao: "", periodo: "", regime: "", ordem_filho: "", anexos: [] });
const filho = (cpf, nome, nasc, curso, extra) => Object.assign(vazio(), { titular: { nome: "", cpf: cpf, telefone: "" },
  beneficiario: { tipo: "FILHO", nome: nome, data_nascimento: nasc }, curso: curso, modalidade: "ENSINO_FUNDAMENTAL", periodo: "2027/1", regime: "ANUAL" }, extra || {});
EXT.EDU = filho(CPF_M, "Eduardo Silveira Rocha", "10/03/2015", "6º ano");
EXT.PEDRO = filho(CPF_M, "Pedro Silveira Rocha", "01/05/2018", "3º ano");
EXT.CAIO = filho(CPF_O, "Caio Outra Pessoa", "", "5º ano");
EXT.RITA = filho(CPF_R, "Joana Terceira", "02/02/2016", "4º ano", { ordem_filho: "2" });
EXT.TEREZA = filho(CPF_T, "Tina Anual", "05/05/2014", "7º ano");
EXT.RITA2 = filho(CPF_R, "Joana Terceira", "02/02/2016", "4º ano");
let seq = 0;
function anexo(nome) { const by = Buffer.from("x-" + nome); return { getName: () => nome, getContentType: () => "application/pdf", getBytes: () => by, getSize: () => by.length }; }
function thread(caso, de, dia, anexos) {
  const id = "T" + (++seq), data = new Date(2026, 11, dia, 10, seq);
  const m = { getId: () => "M" + id, getFrom: () => de, getReplyTo: () => "", getTo: () => "secretaria@sindeducacao.com", getCc: () => "", getSubject: () => "Voucher", getDate: () => data,
    getPlainBody: () => "Voucher bolsa CASO:" + caso, getAttachments: () => anexos.map(anexo) };
  return { th: { getId: () => id }, msgs: [m] };
}
const sh = g.vpeAba_();
function ler(caso, de, dia, n) { const t = thread(caso, de, dia, Array.from({ length: n }, (_, i) => "doc" + i + ".pdf")); return g.vpeProcessarThread_(t.th, t.msgs, null, g.vpeCriarBuscaAssociado_(), sh); }
const reler = id => g.vpeLinhas_(sh).find(r => r.ID_PEDIDO === id);
const D = r => JSON.parse(r.DADOS_JSON);
const val = (r, k) => (D(r).campos[k] || {}).valor || "";
const ori = (r, k) => (D(r).campos[k] || {}).origem || "";
const pend = r => JSON.parse(r.PENDENCIAS_JSON).map(p => p.texto).join(" | ");
const MARINA = "Marina Silveira <marina@exemplo.com>";


const pct = r => (D(r).percentual || {}).valor || "";
(async function () {
b.fluxo("três filhos no ensino básico em 2027: o mais novo fica com 60%");
const E = ler("EDU", MARINA, 11, 0);
b.igual(val(E, "ordemFilho"), "2", "Eduardo (2015) entre Ana (2012, voucher) e ninguém mais: 2º");
b.igual(String(pct(E)), "100", "2º filho: 100%");
b.ok(/^sugerido pela idade: 2 filhos em 2027 · confira/.test(ori(E, "ordemFilho")), "com a origem", ori(E, "ordemFilho"));
const P = ler("PEDRO", MARINA, 14, 0);
b.igual(val(P, "ordemFilho"), "3", "Pedro (2018) é o mais novo: 3º");
b.igual(String(pct(P)), "60", "3º filho: 60%");
const o = ori(P, "ordemFilho");
b.ok(/3 filhos em 2027 — o mais novo fica com 60% · confira/.test(o), "a origem diz a regra", o);
b.ok(/1º · ANA SILVEIRA ROCHA · \d+ anos · voucher BOLSA-2027-000012 \(memória\)/.test(o) && /2º · Eduardo Silveira Rocha · \d+ anos · pedido em aberto \(e-mail de 11\/12\)/.test(o) &&
  /3º · Pedro Silveira Rocha · \d+ anos · este pedido/.test(o), "e a lista dos filhos contados, do mais velho ao mais novo", o);
b.ok(!/LUCAS|BIA/.test(o), "o da faculdade e o de outro ano não contam");
b.ok(!/Ordem do filho inválida/.test(pend(P)), "e a pendência da ordem some", pend(P));
const E2 = reler(E.ID_PEDIDO);
b.ok(/3 filhos em 2027/.test(ori(E2, "ordemFilho")) && val(E2, "ordemFilho") === "2", "o pedido do Eduardo, reavaliado, conta o Pedro e continua 2º", ori(E2, "ordemFilho"));

b.fluxo("bolsa anual: o irmão com o período só no ano também conta");
const T = ler("TEREZA", "Tereza <tereza@exemplo.com>", 12, 0);
b.igual(val(T, "ordemFilho"), "2", "Tina (2014) depois do Teo (2009, voucher anual '2027): 2º", ori(T, "ordemFilho"));
b.ok(/1º · TEO ANUAL · \d+ anos · voucher BOLSA-2027-000020 \(memória\)/.test(ori(T, "ordemFilho")), "e o Teo aparece na lista", ori(T, "ordemFilho"));

b.fluxo("quando não sugere, e quem manda");
const C = ler("CAIO", "Otavio <otavio@exemplo.com>", 12, 0);
b.igual(val(C, "ordemFilho"), "", "sem a data de nascimento: não sugere");
b.ok(/não sugerido: falta a data de nascimento de Caio Outra Pessoa/.test(ori(C, "ordemFilho")), "e diz de quem", ori(C, "ordemFilho"));
const R = ler("RITA", "rita@exemplo.com", 12, 0);
b.igual(val(R, "ordemFilho"), "2", "o e-mail disse 2º: fica 2");
b.igual(ori(R, "ordemFilho"), "escrito no e-mail", "com a origem do e-mail");
g.vpeReavaliar_(P, { ordemFilho: "2" }, "marcela"); g.vpeGravar_(P, sh);
const P2 = reler(P.ID_PEDIDO);
b.igual(val(P2, "ordemFilho"), "2", "a equipe corrigiu para 2º: vale a correção");
b.igual(String(pct(P2)), "100", "e o percentual acompanha (100%)");
b.ok(/^editado/.test(ori(P2, "ordemFilho")), "com a origem de editado", ori(P2, "ordemFilho"));

b.fluxo("TELA · a lista sob o campo");
if (!dom.jsdomDisponivel()) { b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); return; }
const TOKEN = b.logar(g, "wanderson");
const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
t.win.VPE.carregar(); await t.assentar(80);
t.win.VPE.abrir(E.ID_PEDIDO); await t.assentar(120);
const sm = t.doc.querySelector("#vpeMCampos [data-campo='ordemFilho'] small");
b.ok(sm && sm.className === "sug" && /3º · Pedro/.test(sm.textContent), "o campo mostra a sugestão com a lista (estilo próprio)", sm && sm.outerHTML.slice(0, 200));
b.igual(t.doc.querySelector("#vpeMCampos [data-k='ordemFilho']").value, "2", "o campo vem preenchido e editável");
if (process.env.CAPTURA) require("fs").writeFileSync(process.env.CAPTURA, t.doc.documentElement.outerHTML);
b.resumo();
process.exit(process.exitCode || 0);
})();
