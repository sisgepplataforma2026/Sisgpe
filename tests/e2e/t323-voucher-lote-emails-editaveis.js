/**
 * VOUCHER · LOTE: E-MAILS EDITÁVEIS POR FAMÍLIA (02/12/2026; desenho aprovado: docs/mock-lote-emails-editaveis.png). Pedido do usuário: "eu quero ter a opção de enviar ou não para a escola, de incluir ou
 * não e-mails, até mesmo ajustar" — o lote importava o e-mail da escola sozinho. Prova (jsdom + emulador): (1) cada família tem Para editável, cópia para a escola DESMARCADA, e-mail da escola
 * visível mas desligado, anexar marcado; (2) família sem mudança segue pelo lote (sem cópia para a escola); (3) e-mail trocado, e-mail incluído (chip) e cópia com e-mail digitado saem pelo envio da família,
 * com enviarInstituicao explícito (false = nada vai à escola); (4) e-mail inválido bloqueia sem enviar; (5) o e-mail da escola importado NÃO recebe nada sem a caixa marcada. NÃO PROVA: o visual real.
 */
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("LOTE E-MAILS"); b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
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
function familia(letra, cpf, email) {
  ["1", "2"].forEach((n) => {
    const proto = "EM-" + letra + n;
    gravar("Voucher_Solicitacoes", { ID_SOLICITACAO: "S" + proto, NUMERO_PROTOCOLO: proto, DATA_SOLICITACAO: new Date(2026, 9, 20), CPF_SOLICITANTE: cpf, NOME_SOLICITANTE: "TITULAR " + letra, EMAIL: email,
      NOME_BENEFICIARIO: "FILHO " + letra + n, TIPO_BENEFICIARIO: "FILHO", INSTITUICAO_ENSINO: "ESCOLA " + letra, EMAIL_INSTITUICAO: "escola" + letra.toLowerCase() + "@inst.com", CURSO: "Fund.", MODALIDADE: "ENSINO_FUNDAMENTAL",
      PERIODO_REFERENCIA: "2027/1", PERCENTUAL_APLICADO: "70", STATUS_SOLICITACAO: "APROVADO", STATUS_VALIDACAO_SINDICAL: "VALIDADO", SITUACAO_SINDICAL: "ASSOCIADO" });
    gravar("Voucher_Emitidos", { ID_EMISSAO: "E" + proto, DATA_EMISSAO: "02/12/2026 05:00", PROTOCOLO: proto, ID_SOLICITACAO: "S" + proto, NOME_SOLICITANTE: "TITULAR " + letra, CPF: cpf, TIPO_DOCUMENTO: "CERTIFICADO",
      CODIGO_VALIDACAO: "C" + proto, LINK_ARQUIVO: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123" + n + "/view", PERCENTUAL: "70", USUARIO: "wanderson" });
  });
}
familia("A", "11144477735", "a@assoc.org");   // sem mudança
familia("C", "52998224725", "c@assoc.org");   // vai trocar o e-mail
familia("D", "39053344705", "d@assoc.org");   // vai incluir outro e-mail
familia("E", "74589012349", "e@assoc.org");   // vai copiar a escola, com e-mail digitado

(async function () {
  const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = (id) => doc.getElementById(id);
  win.initCertificadoAdmin(); await t.assentar(150);
  ["A", "C", "D", "E"].forEach((l) => ["1", "2"].forEach((n) => t.marcar('.cert-sel-linha[data-prot="EM-' + l + n + '"]', true)));
  await t.assentar(30);
  t.clicar("#certSelEnviar"); await t.assentar(400);
  const campo = (cls, email) => Array.from(doc.querySelectorAll("#certLoteEnvLista .cert-lote-para")).filter((x) => x.getAttribute("data-orig") === email)[0] && doc.querySelector('#certLoteEnvLista .' + cls + '[data-g="' + Array.from(doc.querySelectorAll("#certLoteEnvLista .cert-lote-para")).filter((x) => x.getAttribute("data-orig") === email)[0].getAttribute("data-g") + '"]');
  const emailsAntes = amb.outbox.length;

  b.fluxo("LOTE E-MAILS · controles por família");
  b.igual(doc.querySelectorAll("#certLoteEnvLista .cert-lote-para").length, 4, "quatro famílias, cada uma com o campo Para");
  b.ok(Array.from(doc.querySelectorAll("#certLoteEnvLista .cert-lote-copia")).every((c) => !c.checked), "nenhuma cópia para a escola vem marcada");
  b.ok(Array.from(doc.querySelectorAll("#certLoteEnvLista .cert-lote-copiaemail")).every((c) => c.disabled && /@inst\.com$/.test(c.value)), "o e-mail da escola aparece, desligado, para conferir");
  b.ok(Array.from(doc.querySelectorAll("#certLoteEnvLista .cert-lote-anexo")).every((c) => c.checked), "anexar os PDFs vem marcado");
  b.ok(/Nada vai à escola sem marcar/.test(t.texto("#certLoteEnvLista") || ""), "e a tela diz que nada vai à escola sem marcar");

  b.fluxo("LOTE E-MAILS · e-mail inválido bloqueia");
  t.digitar(campo("cert-lote-para", "c@assoc.org"), "c@assoc.org, abc");
  const chamadasAntes = t.chamadas.length;
  t.clicar("#certLoteEnvConfirmar"); await t.assentar(300);
  b.igual(t.chamadas.length, chamadasAntes, "nenhuma chamada ao servidor com e-mail inválido");
  b.igual(amb.outbox.length, emailsAntes, "nenhum e-mail saiu");

  b.fluxo("LOTE E-MAILS · trocar, incluir e copiar a escola");
  t.digitar(campo("cert-lote-para", "c@assoc.org"), "novo.c@assoc.org");                       // C: troca
  t.digitar(campo("cert-lote-extra", "d@assoc.org"), "extra.d@assoc.org");                     // D: inclui outro
  t.clicar(campo("cert-lote-add", "d@assoc.org")); await t.assentar(30);
  b.ok(/extra\.d@assoc\.org/.test(t.texto("#certLoteEnvLista") || ""), "o e-mail incluído aparece como chip");
  const copiaE = campo("cert-lote-copia", "e@assoc.org"); t.marcar('#certLoteEnvLista .cert-lote-copia[data-g="' + copiaE.getAttribute("data-g") + '"]', true); await t.assentar(30);   // E: copia a escola
  const emailE = campo("cert-lote-copiaemail", "e@assoc.org");
  b.igual(emailE.disabled, false, "marcar a cópia libera o e-mail da escola para editar");
  t.digitar(emailE, "rh.digitado@escola-e.com");
  t.clicar("#certLoteEnvConfirmar"); await t.assentar(900);

  const lote = t.chamadas.filter((c) => c.fn === "voucherEnvioLoteExecutar"), fam = t.chamadas.filter((c) => c.fn === "voucherEnviarFamiliaPorEmail");
  b.igual(lote.length, 1, "a família sem mudança foi pelo lote de sempre");
  b.ok(lote[0] && lote[0].args[1].copiaInstituicao === false && lote[0].args[0].join(",") === "EM-A1,EM-A2", "sem cópia para a escola e só os dela", JSON.stringify(lote[0] && lote[0].args));
  b.igual(fam.length, 3, "as três famílias alteradas foram pelo envio da família");
  const porPara = (re) => fam.filter((c) => re.test(c.args[1].para))[0];
  b.ok(porPara(/novo\.c@assoc\.org/) && porPara(/novo\.c@assoc\.org/).args[1].enviarInstituicao === false, "C: e-mail trocado, enviarInstituicao explícito = false", JSON.stringify(porPara(/novo\.c/) && porPara(/novo\.c/).args[1]));
  b.ok(porPara(/d@assoc\.org, extra\.d@assoc\.org/), "D: e-mail incluído junto do original");
  const cE = porPara(/^e@assoc\.org$/);
  b.ok(cE && cE.args[1].enviarInstituicao === true && cE.args[1].copias["EM-E1"] === "rh.digitado@escola-e.com", "E: cópia para a escola com o e-mail DIGITADO", JSON.stringify(cE && cE.args[1]));

  b.fluxo("LOTE E-MAILS · o que realmente saiu");
  const novos = amb.outbox.slice(emailsAntes);
  const para = (x) => String(x.to || "");
  b.igual(novos.length, 4, "quatro e-mails, um por família", novos.map(para).join(" | "));
  b.ok(novos.some((m) => /novo\.c@assoc\.org/.test(para(m)) && !/c@assoc\.org, abc/.test(para(m))), "C foi só para o e-mail trocado");
  b.ok(novos.some((m) => /extra\.d@assoc\.org/.test(para(m)) && /d@assoc\.org/.test(para(m))), "D foi para os dois e-mails");
  b.ok(novos.some((m) => /rh\.digitado@escola-e\.com/.test(String(m.cc || ""))), "E levou a cópia para o e-mail digitado");
  b.igual(novos.filter((m) => /escola[acd]@inst\.com/.test(para(m) + " " + String(m.cc || ""))).length, 0, "o e-mail da escola importado NÃO recebeu nada nas famílias sem a caixa marcada");
  b.ok(novos.every((m) => (m.attachments || []).length === 2), "cada e-mail com os 2 certificados da família");
  b.resumo(); process.exit(process.exitCode || 0);
})();
