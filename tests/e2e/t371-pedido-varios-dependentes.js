/**
 * t371 — pedido por e-mail com VÁRIOS dependentes (16/12/2026, desenho aprovado: "PODE SM")
 * Um cartão por dependente (certidão anexa / memória / ＋ Adicionar), um clique gera todos, o envio junta.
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
  b.fluxo("o servidor sugere o dependente da certidão anexa e emite os outros");
  shA.appendRow(["11144477735", "ANA MARIA SOUZA", "SIM", "ana@exemplo.com", "27999990001", "COLEGIO ALFA"]);
  SIM.EXTRACOES["FAM"] = base({ titular: { nome: "ANA MARIA SOUZA", cpf: "11144477735" },
    beneficiario: { tipo: "FILHO", nome: "JOAO SOUZA", data_nascimento: "10/05/2012" }, ordem_filho: "1",
    curso: "Fundamental II", modalidade: "ENSINO_FUNDAMENTAL", periodo: "2027/1",
    anexos: [CC("ANA MARIA SOUZA", "11144477735", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "ANA MARIA SOUZA", "11144477735"),
      { indice: 3, tipo: "CERTIDAO_NASCIMENTO", nome_pessoa: "JOAO SOUZA", data_nascimento: "10/05/2012", legivel: true },
      { indice: 4, tipo: "CERTIDAO_NASCIMENTO", nome_pessoa: "PEDRO SOUZA", data_nascimento: "02/03/2015", legivel: true }] });
  novaThread("Voucher filhos", "ana@exemplo.com", "Voucher para meus filhos 2027/1. CASO:FAM",
    [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg"), SIM.pdf("cert-joao.pdf"), SIM.pdf("cert-pedro.pdf")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  const p = ped("ana@exemplo.com");
  b.ok(!!p, "o pedido entrou", p && p.ESTADO);
  const det = g.voucherPedidosDetalhe(p.ID_PEDIDO, TOKEN);
  const campos = {}; Object.keys(det.campos || {}).forEach(k => { campos[k] = det.campos[k].valor; });
  const sug = g.voucherPedidosDependentesSugeridos(p.ID_PEDIDO, campos, TOKEN);
  const nomes = (sug.itens || []).map(x => x.nome);
  b.ok(sug.ok && nomes.indexOf("PEDRO SOUZA") >= 0, "sugere o PEDRO (certidão anexa)", JSON.stringify(sug).slice(0, 300));
  b.ok(nomes.indexOf("JOAO SOUZA") < 0 && nomes.indexOf("ANA MARIA SOUZA") < 0, "não repete o principal nem o titular");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  b.fluxo("a tela: cartões, ＋ Adicionar, um clique gera todos");
  const t = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  win.VPE.abrir(p.ID_PEDIDO); await t.assentar(150);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(150);
  const cards = () => Array.from(doc.querySelectorAll("#vpeMDeps .vpe-cartao"));
  b.igual(cards().length, 1, "1 cartão sugerido (o Pedro)");
  b.ok(cards()[0].querySelectorAll("[data-f]").length === 11, "o cartão tem os MESMOS campos do beneficiário 1 (17/12/2026)");
  b.ok(!!doc.querySelector("#vpeMCampos .vpe-base") && /Titular/.test(doc.getElementById("vpeMCampos").textContent), "o titular aparece separado, com a situação na base");
  t.clicar("#vpeMDeps [data-vpe='depAdd']"); await t.assentar(50);
  b.igual(cards().length, 2, "＋ Adicionar dependente cria outro cartão");
  b.igual(doc.querySelector("#vpeMDeps [data-dep='1'][data-f='instituicao']").value, doc.querySelector("#vpeMCampos [data-k='instituicao']").value, "o cartão novo já vem com a instituição do beneficiário 1");
  const nm = doc.querySelector("#vpeMDeps [data-dep='1'][data-f='nome']"); nm.value = "LUIZA SOUZA";
  doc.querySelector("#vpeMDeps [data-dep='1'][data-f='ordemFilho']").value = "3";
  doc.querySelector("#vpeMDeps [data-dep='1'][data-f='dataNascimento']").value = "01/02/2019";
  b.igual(doc.querySelector("#vpeMDeps [data-dep='0'][data-f='dataNascimento']").value, "02/03/2015", "a data de nascimento vem da certidão");
  doc.querySelector("#vpeMDeps [data-dep='0'][data-f='ordemFilho']").value = "2";
  t.marcar("#vpeMConferi", true);
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(900);
  const ch = t.chamadas.find(c => c.fn === "voucherPedidosEmitirDependentes");
  b.ok(!!ch, "depois do principal, emite os dependentes");
  b.igual(ch && ch.args[2].map(x => x.nome + ":" + x.ordemFilho).join(","), "PEDRO SOUZA:2,LUIZA SOUZA:3", "os dois, com a ordem escolhida");
  const sols = g.voucherJaEmitidosDoCpf("11144477735", TOKEN).itens;
  const por = {}; sols.forEach(x => { por[x.beneficiario] = x; });
  b.ok(por["JOAO SOUZA"] && por["PEDRO SOUZA"] && por["LUIZA SOUZA"], "3 certificados: " + sols.map(x => x.beneficiario + " " + x.percentual + "% " + x.status).join(" | "));
  b.igual(por["LUIZA SOUZA"] && String(por["LUIZA SOUZA"].percentual), "60", "o 3º filho com 60% (convenção)");
  b.igual(por["PEDRO SOUZA"] && String(por["PEDRO SOUZA"].percentual), "100", "o 2º filho com 100%");
  b.ok(doc.getElementById("certEnvioOverlay").classList.contains("ativo"), "e abre o envio");
  await t.assentar(400);
  const irm = doc.getElementById("certEnvIrmaosLista");
  b.ok(irm && /PEDRO SOUZA/.test(irm.textContent) && /LUIZA SOUZA/.test(irm.textContent), "o envio oferece os irmãos juntos num e-mail só", irm && irm.textContent.slice(0, 200));
  const rep = g.voucherPedidosEmitirDependentes(p.ID_PEDIDO, campos, [{ nome: "PEDRO SOUZA", tipo: "FILHO", ordemFilho: "2" }], {}, TOKEN);
  b.ok(rep.ok && rep.emitidos === 0, "o mesmo dependente de novo, no mesmo semestre: recusado", rep.mensagem);
  b.resumo();
  process.exit(process.exitCode || 0);
})();
