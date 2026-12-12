/**
 * VOUCHER · JANELA DE ENVIO EM LOTE POR FAMÍLIA (01/12/2026; desenho aprovado: docs/mock-envio-lote-intuitivo.png).
 * Pedido do usuário: "essa janela pode ser mais intuitiva ... que a pessoa entenda o que ela está fazendo com um único clique". Prova (jsdom + emulador): (1) irmãos do mesmo titular e e-mail
 * aparecem num cartão só, com o nome do DEPENDENTE, o curso e o período; (2) já enviados vêm desmarcados e o cartão avisa, com o horário, que marcar manda mais um e-mail; (3) o resumo diz,
 * em uma frase, quantos e-mails e para quem; (4) o botão diz e-mails e certificados e acompanha as marcas; (5) titular com e-mail diferente avisa que sai separado; (6) o que não pode sair
 * vai para "Precisa de você", com a dica; (7) o envio continua juntando a família em UM e-mail. NÃO PROVA: o visual real (jsdom não desenha).
 */
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("LOTE POR FAMÍLIA"); b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.__cotaEmailRestante = 1500;
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
function gravar(aba, campos) {
  const sh = ss.getSheetByName(aba);
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((c) => String(c || "").trim());
  sh.getRange(sh.getLastRow() + 1, 1, 1, cab.length).setValues([cab.map((c) => (campos[c] !== undefined ? campos[c] : ""))]);
}
function criar(proto, cpf, titular, benef, email, emitir) {
  gravar("Voucher_Solicitacoes", { ID_SOLICITACAO: "SOL-" + proto, NUMERO_PROTOCOLO: proto, DATA_SOLICITACAO: new Date(2026, 9, 20), CPF_SOLICITANTE: cpf, NOME_SOLICITANTE: titular,
    EMAIL: email, NOME_BENEFICIARIO: benef, TIPO_BENEFICIARIO: "FILHO", INSTITUICAO_ENSINO: "JUNTA DE EDUCACAO", EMAIL_INSTITUICAO: "junta@escola.com", CURSO: "Ens. Fundamental",
    MODALIDADE: "ENSINO_FUNDAMENTAL", PERIODO_REFERENCIA: "2027/1", PERCENTUAL_APLICADO: "70", STATUS_SOLICITACAO: "APROVADO", STATUS_VALIDACAO_SINDICAL: "VALIDADO", SITUACAO_SINDICAL: "ASSOCIADO" });
  if (emitir) gravar("Voucher_Emitidos", { ID_EMISSAO: "EMI-" + proto, DATA_EMISSAO: "01/12/2026 05:00", PROTOCOLO: proto, ID_SOLICITACAO: "SOL-" + proto, NOME_SOLICITANTE: titular, CPF: cpf,
    TIPO_DOCUMENTO: "CERTIFICADO", CODIGO_VALIDACAO: "COD" + proto, LINK_ARQUIVO: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123" + proto.slice(-1) + "/view", PERCENTUAL: "70", USUARIO: "wanderson" });
}
const TIT = "11144477735";
criar("FAM-A1", TIT, "UBIRACI TITULAR", "LUIZA FILHA", "ubiraci@exemplo.org", true);
criar("FAM-A2", TIT, "UBIRACI TITULAR", "ALICE FILHA", "ubiraci@exemplo.org", true);
criar("FAM-A3", TIT, "UBIRACI TITULAR", "TERCEIRA FILHA", "outro@exemplo.org", true);   // mesmo titular, e-mail diferente
criar("FAM-B1", "52998224725", "CARLA TITULAR", "BIA FILHA", "carla@exemplo.org", false);  // não emitido
const antes = g.voucherEnvioLoteExecutar(["FAM-A1", "FAM-A2"], {}, TOKEN);                  // já saíram hoje
const emailsAntes = amb.outbox.length;

(async function () {
  const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = (id) => doc.getElementById(id);
  const mc = (c, v) => t.marcar('#certLoteEnvLista .cert-lote-chk[data-i="' + c.getAttribute("data-i") + '"]', v);
  const txt = (s) => (t.texto(s) || "").replace(/\s+/g, " ");
  win.initCertificadoAdmin(); await t.assentar(150);
  ["FAM-A1", "FAM-A2", "FAM-A3", "FAM-B1"].forEach((p) => t.marcar('.cert-sel-linha[data-prot="' + p + '"]', true));
  await t.assentar(30);
  t.clicar("#certSelEnviar"); await t.assentar(350);

  b.fluxo("LOTE POR FAMÍLIA · conferência");
  const fams = doc.querySelectorAll("#certLoteEnvLista .cert-lote-fam");
  b.igual(fams.length, 3, "três cartões: a família junta, o titular com outro e-mail e o 'Precisa de você'", String(fams.length));
  const f1 = txt("#certLoteEnvLista .cert-lote-fam");
  b.ok(/UBIRACI TITULAR/.test(f1) && /ubiraci@exemplo\.org/.test(f1), "o cartão mostra o titular e o e-mail de destino");
  b.ok(/2 certificados num e-mail só/.test(f1), "diz que os 2 vão num e-mail só", f1.slice(0, 160));
  b.ok(/LUIZA FILHA/.test(f1) && /ALICE FILHA/.test(f1) && /Ens\. Fundamental/.test(f1) && /2027/.test(f1), "mostra o NOME DO DEPENDENTE, o curso e o período", f1.slice(0, 260));
  b.ok(/J[aá] enviado:.*FAM-A1.*em \d{2}\/\d{2}\/\d{4}/.test(f1) && /mais um e-mail/.test(f1), "avisa que já foi enviado, com o horário, e que marcar manda mais um e-mail", f1.slice(-260));
  const chks = Array.from(doc.querySelectorAll("#certLoteEnvLista .cert-lote-chk"));
  b.igual(chks.filter((c) => c.checked).length, 1, "os já enviados vêm desmarcados; só o novo vem marcado");
  b.ok(/outro e-mail/.test(txt("#certLoteEnvLista")) && /sai separado/.test(txt("#certLoteEnvLista")), "avisa que o mesmo titular tem outro certificado indo para outro e-mail");
  b.ok(/Precisa de voc/.test(txt("#certLoteEnvLista")) && /Emita o certificado antes/.test(txt("#certLoteEnvLista")), "o não emitido vai para 'Precisa de você', com a dica");

  b.fluxo("LOTE POR FAMÍLIA · resumo e botão");
  b.ok(/Vai sair <strong>1 e-mail<\/strong>/.test(el("certLoteEnvResumo").innerHTML) && /outro@exemplo\.org/.test(el("certLoteEnvResumo").textContent) && /Tudo sai agora/.test(el("certLoteEnvResumo").textContent), "uma frase: 1 e-mail para o destino, tudo sai agora", el("certLoteEnvResumo").textContent);
  b.ok(/Enviar 1 e-mail \(1 certificado\)/.test(el("certLoteEnvConfirmar").textContent), "botão: Enviar 1 e-mail (1 certificado)", el("certLoteEnvConfirmar").textContent);
  chks.filter((c) => !c.checked).forEach((c) => mc(c, true)); await t.assentar(30);
  b.ok(/Enviar 2 e-mails \(3 certificados\)/.test(el("certLoteEnvConfirmar").textContent), "marcando os dois já enviados: 2 e-mails (3 certificados) — a família junta conta um", el("certLoteEnvConfirmar").textContent);
  chks.forEach((c) => mc(c, false)); await t.assentar(30);
  b.igual(el("certLoteEnvConfirmar").disabled, true, "sem nenhuma marca o botão desabilita");
  b.ok(/Marque ao menos um/.test(el("certLoteEnvResumo").textContent), "e o resumo diz o que fazer");
  chks.filter((c) => c.getAttribute("data-i") !== undefined).slice(0, 2).forEach((c) => mc(c, true)); await t.assentar(30);
  b.igual(el("certLoteEnvConfirmar").disabled, false, "marcou, o botão habilita");

  b.fluxo("LOTE POR FAMÍLIA · o envio continua juntando a família");
  chks.forEach((c) => mc(c, false));
  Array.from(doc.querySelectorAll("#certLoteEnvLista .cert-lote-chk")).filter((c) => /FAM-A[12]/.test(c.parentNode.textContent)).forEach((c) => mc(c, true)); await t.assentar(30);
  t.clicar("#certLoteEnvConfirmar"); await t.assentar(600);
  const novos = amb.outbox.slice(emailsAntes);
  b.igual(novos.length, 1, "um e-mail só saiu", String(novos.length));
  b.ok(novos[0] && (novos[0].attachments || []).length === 2, "com os 2 certificados anexados", novos[0] && String((novos[0].attachments || []).length));
  b.resumo(); process.exit(process.exitCode || 0);
})();
