/**
 * TESTE — VÁRIOS E-MAILS NA TELA DE ENVIO DO CERTIFICADO (12/12/2026)
 *
 * Usuário: "se eu incluir outros emails ele não aparece quando o voucher emitido é para ser enviado".
 * Prova: todos os e-mails da solicitação chegam ao modal (um botãozinho por e-mail), dá para tirar (×) e
 * acrescentar (Enter), e-mail inválido barra o envio, e o e-mail que sai leva TODOS no Para e na cópia.
 * Não prova (REGRA Nº -1): aparência no navegador real e entrega real do e-mail.
 */
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("VOUCHER · vários e-mails no envio"); b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); process.exit(0); }

const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
g.setupVoucherModuleFase1();
const P = "BOLSA-2026-000333";
function gravar(aba, campos) {
  const sh = ss.getSheetByName(aba);
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(c => String(c || "").trim());
  sh.getRange(sh.getLastRow() + 1, 1, 1, cab.length).setValues([cab.map(c => (campos[c] !== undefined ? campos[c] : ""))]);
}
gravar("Voucher_Solicitacoes", {
  ID_SOLICITACAO: "SOL-" + P, CPF_SOLICITANTE: "11144477735", NOME_SOLICITANTE: "Maria da Silva",
  EMAIL: "maria@exemplo.com; Maria@Trabalho.com.br", TELEFONE: "(27) 99876-5432",
  ESCOLA_SELECIONADA: "MULTIVIX", INSTITUICAO_ENSINO: "IESES", CNPJ_INSTITUICAO: "02213188000181",
  EMAIL_INSTITUICAO: "rh@ieses.edu.br, secretaria@ieses.edu.br", CURSO: "Pedagogia",
  PERIODO_REFERENCIA: "2026/2", PERCENTUAL_APLICADO: "70", SITUACAO_SINDICAL: "ASSOCIADO",
  STATUS_VALIDACAO_SINDICAL: "VALIDADO", STATUS_SOLICITACAO: "EMITIDO", NUMERO_PROTOCOLO: P
});
gravar("Voucher_Emitidos", {
  ID_EMISSAO: "EMI-" + P, DATA_EMISSAO: "12/08/2026 10:30", PROTOCOLO: P, NOME_SOLICITANTE: "Maria da Silva",
  CPF: "11144477735", ESCOLA: "MULTIVIX", TIPO_DOCUMENTO: "CERTIFICADO", CODIGO_VALIDACAO: "COD333",
  LINK_ARQUIVO: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view", PERCENTUAL: "70", USUARIO: "wanderson"
});

b.fluxo("VOUCHER · vários e-mails no envio — servidor");
const prep = g.voucherPrepararEnvio(P, TOKEN);
b.igual(JSON.stringify(prep.emailsAssociado), JSON.stringify(["maria@exemplo.com", "maria@trabalho.com.br"]), "o preparo traz os 2 e-mails do associado");
b.igual(JSON.stringify(prep.emailsInstituicao), JSON.stringify(["rh@ieses.edu.br", "secretaria@ieses.edu.br"]), "e os 2 da instituição");
b.igual(prep.emailAssociado, "maria@exemplo.com", "o campo antigo (1º e-mail) continua igual, para quem já o usa");
const ruim = g.voucherEnviarPorEmail(P, { para: "maria@exemplo.com, abc", anexarPdf: false }, TOKEN);
b.ok(ruim && ruim.ok === false && /abc/.test(ruim.mensagem), "o servidor barra um e-mail inválido no meio da lista", ruim && ruim.mensagem);

const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
const doc = t.doc, el = id => doc.getElementById(id);
const chips = id => Array.from(doc.querySelectorAll("#" + id + "Chips .cert-env-chip")).map(c => c.firstChild.textContent);
function tecla(alvo, key) { alvo.dispatchEvent(new t.win.KeyboardEvent("keydown", { key: key, bubbles: true })); }

(async function () {
  t.win.initCertificadoAdmin();
  await t.assentar(60);
  b.fluxo("VOUCHER · vários e-mails no envio — tela");
  t.win.certAbrirEnvio(P);
  await t.assentar(80);
  b.igual(chips("certEnvPara").join(" | "), "maria@exemplo.com | maria@trabalho.com.br", "o Para mostra os 2 e-mails da solicitação");
  b.ok(/2 e-mails/.test(el("certEnvParaQtd").textContent), "e diz '2 e-mails · vão todos no Para'", el("certEnvParaQtd").textContent);
  b.igual(chips("certEnvCopia").join(" | "), "rh@ieses.edu.br | secretaria@ieses.edu.br", "a cópia mostra os 2 da instituição");

  t.clicar(doc.querySelectorAll("#certEnvParaChips [data-env-tirar]")[1]);
  await t.assentar(10);
  b.igual(chips("certEnvPara").join(" | "), "maria@exemplo.com", "o × tira o e-mail");

  let novo = el("certEnvParaNovo"); novo.value = "outro@exemplo.com"; tecla(novo, "Enter");
  await t.assentar(10);
  b.igual(chips("certEnvPara").join(" | "), "maria@exemplo.com | outro@exemplo.com", "digitar e Enter acrescenta");

  novo = el("certEnvParaNovo"); novo.value = "abc"; tecla(novo, "Enter");
  await t.assentar(10);
  b.ok(!!doc.querySelector("#certEnvParaChips .cert-env-chip.ruim"), "e-mail inválido fica vermelho");
  const antes = t.chamadas.filter(c => c.fn === "voucherEnviarPorEmail").length;
  t.clicar("#certEnvBtnEmail");
  await t.assentar(40);
  b.igual(t.chamadas.filter(c => c.fn === "voucherEnviarPorEmail").length, antes, "com e-mail inválido, nada é enviado");

  novo = el("certEnvParaNovo"); tecla(novo, "Backspace");
  await t.assentar(10);
  b.igual(chips("certEnvPara").join(" | "), "maria@exemplo.com | outro@exemplo.com", "Backspace no campo vazio tira o último");

  t.marcar("#certEnvCopiaAtiva", true);
  await t.assentar(20);
  amb.outbox.length = 0;
  t.clicar("#certEnvBtnEmail");
  await t.assentar(120);
  const env = t.chamadas.filter(c => c.fn === "voucherEnviarPorEmail").pop();
  b.igual(env && env.args[1].para, "maria@exemplo.com, outro@exemplo.com", "a tela manda os 2 no Para");
  b.igual(env && env.args[1].copia, "rh@ieses.edu.br, secretaria@ieses.edu.br", "e os 2 em cópia");
  const m = amb.outbox[amb.outbox.length - 1] || {};
  b.ok(/maria@exemplo\.com/.test(m.to || "") && /outro@exemplo\.com/.test(m.to || ""), "o e-mail que sai tem os 2 no Para", m.to);
  b.ok(/rh@ieses/.test(m.cc || "") && /secretaria@ieses/.test(m.cc || ""), "e os 2 em cópia", m.cc);
  /* Fechamento automático (1,5 s depois do envio) não fecha um modal reaberto nesse intervalo. */
  t.win.certAbrirEnvio(P);
  await t.assentar(1800);
  b.ok(el("certEnvioOverlay").classList.contains("ativo"), "reaberto logo depois do envio, o modal NÃO fecha sozinho");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
