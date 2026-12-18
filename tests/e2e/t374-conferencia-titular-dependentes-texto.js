/**
 * t374 — conferência: titular separado + dependentes ESCRITOS NO TEXTO do e-mail (17/12/2026)
 * Caso real (Débora): "dois voucher para meus dois filhos: Lucas … - 1º série Ensino Médio / Liz … - 3º ano Ensino
 * Fundamental" virava UM pedido com "Ensino Médio,Ensino Fundamental". Agora: o principal fica com o curso dele e a
 * Liz vira um cartão com os mesmos campos; um clique gera os dois.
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
  shA.appendRow(["52998224725", "DEBORA EXEMPLO MATHIELO", "SIM", "debora@exemplo.com", "27999990001", "CENTRO EDUCACIONAL ALFA"]);
  SIM.EXTRACOES["DEB"] = base({ titular: { nome: "DEBORA EXEMPLO MATHIELO", cpf: "52998224725" },
    beneficiario: { tipo: "FILHO", nome: "LUCAS EXEMPLO MATHIELO", data_nascimento: "10/05/2010" }, ordem_filho: "1",
    curso: "Ensino Médio,Ensino Fundamental", modalidade: "ENSINO_MEDIO", instituicao_ensino: "Centro Educacional Alfa", regime: "ANUAL",
    anexos: [CC("DEBORA EXEMPLO MATHIELO", "52998224725", b.mes(-1), "CENTRO EDUCACIONAL ALFA"), RG(2, "DEBORA EXEMPLO MATHIELO", "52998224725")] });
  novaThread("SOLICITAÇÃO DE VOUCHER PARA MATRÍCULA", "debora@exemplo.com",
    "venho por meio deste solicitar dois voucher para meus dois filhos para matrícula escolar para o ano de 2027.\n\nSeguem os nomes:\n\n" +
    "Lucas Exemplo Mathielo - 1º série Ensino Médio\nLiz Exemplo Mathielo - 3º ano Ensino Fundamental\nSão do Centro Educacional Alfa\n\nAbraços!!! CASO:DEB",
    [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  const p = ped("debora@exemplo.com");
  b.ok(!!p, "o pedido entrou", p && p.ESTADO);

  b.fluxo("o servidor lê os nomes do texto");
  const sug = g.voucherPedidosDependentesSugeridos(p.ID_PEDIDO, { nome: "DEBORA EXEMPLO MATHIELO", cpf: "52998224725", nomeBeneficiario: "LUCAS EXEMPLO MATHIELO",
    __texto: "Lucas Exemplo Mathielo - 1º série Ensino Médio\nLiz Exemplo Mathielo - 3º ano Ensino Fundamental\nSão do Centro Educacional Alfa" }, TOKEN);
  b.ok(sug.ok && sug.itens.length === 1 && sug.itens[0].nome === "LIZ EXEMPLO MATHIELO", "a Liz vira dependente", JSON.stringify(sug).slice(0, 300));
  b.igual(sug.itens[0].modalidade, "ENSINO_FUNDAMENTAL", "com o nível dela");
  b.igual(sug.itens[0].curso, "3º ano", "e a série (sem o nome do nível)");
  b.ok(sug.principal && sug.principal.modalidade === "ENSINO_MEDIO" && /1º série/.test(sug.principal.curso), "o Lucas (principal) fica com o curso dele", JSON.stringify(sug.principal));

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  b.fluxo("a tela: titular, beneficiário 1 corrigido, Liz em cartão; um clique gera os dois");
  const t = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  win.VPE.abrir(p.ID_PEDIDO); await t.assentar(200);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(200);
  const camp = doc.getElementById("vpeMCampos").textContent;
  b.ok(/Titular \(associado\)/.test(camp) && /Primeiro dependente|Bolsa para o próprio associado/.test(camp), "titular e beneficiário separados");
  b.ok(/Associado\(a\)/.test(doc.querySelector("#vpeMCampos .vpe-base").textContent), "a faixa da base diz associado(a)", doc.querySelector("#vpeMCampos .vpe-base").textContent);
  if (process.env.VPE_HTML) require("fs").writeFileSync(process.env.VPE_HTML, "<!doctype html>" + doc.documentElement.outerHTML);
  b.ok(/^1ª série$/.test(doc.querySelector("#vpeMCampos [data-k='curso']").value), "o curso do Lucas foi corrigido pelo texto", doc.querySelector("#vpeMCampos [data-k='curso']").value);
  const cards = Array.from(doc.querySelectorAll("#vpeMDeps .vpe-cartao"));
  b.igual(cards.length, 1, "1 cartão: a Liz");
  b.igual(doc.querySelector("#vpeMDeps [data-dep='0'][data-f='nome']").value, "LIZ EXEMPLO MATHIELO", "com o nome dela");
  b.igual(doc.querySelector("#vpeMDeps [data-dep='0'][data-f='modalidade']").value, "ENSINO_FUNDAMENTAL", "o nível dela");
  b.igual(doc.querySelector("#vpeMDeps [data-dep='0'][data-f='instituicao']").value, doc.querySelector("#vpeMCampos [data-k='instituicao']").value, "e a mesma instituição");
  doc.querySelector("#vpeMDeps [data-dep='0'][data-f='dataNascimento']").value = "03/04/2017";
  doc.querySelector("#vpeMDeps [data-dep='0'][data-f='dataNascimento']").dispatchEvent(new win.Event("change", { bubbles: true }));
  await t.assentar(200);
  b.ok(/Percentual:/.test(doc.getElementById("vpeDepPct0").textContent), "o cartão mostra o percentual da convenção", doc.getElementById("vpeDepPct0").textContent);
  t.marcar("#vpeMConferi", true);
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(1200);
  const sols = g.voucherJaEmitidosDoCpf("52998224725", TOKEN).itens.map(x => x.beneficiario + ":" + x.status);
  b.ok(sols.length === 2 && sols.some(x => /LUCAS/.test(x)) && sols.some(x => /LIZ/.test(x)), "um clique: 2 certificados (Lucas e Liz)", sols.join(" | "));
  b.ok(doc.getElementById("certEnvioOverlay").classList.contains("ativo"), "e abre o envio (o mesmo e-mail de hoje, com os dois juntos)");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
