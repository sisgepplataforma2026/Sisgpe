/**
 * VOUCHER · BUSCA POR NOME DE QUEM JÁ TEVE VOUCHER (01/12/2026, desenho aprovado: docs/mock-busca-pessoas-voucher.png).
 * Prova (emulador + jsdom): (1) titular que NÃO está em Associados aparece como lead; (2) titular que ESTÁ em Associados não duplica; (3) dependente aparece mesmo com titular associado,
 * dizendo de quem é; (4) sem 3 caracteres não busca; (5) só leitura (a aba não muda); (6) na tela, clicar preenche o TITULAR e abre a família. NÃO PROVA: planilha real, tempo em produção, visual.
 */
const b = require("./base");
const dom = require("./dom");
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const aba = ss.insertSheet("Associados");
aba.getRange(1, 1, 1, 4).setValues([["Nome fantasia", "Nome", "CPF", "Filiado"]]);
aba.appendRow(["Colégio Exemplo", "MARIA ASSOCIADA", "52998224725", "S"]);
function gravar(campos) {
  const sh = ss.getSheetByName("Voucher_Solicitacoes");
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((c) => String(c || "").trim());
  sh.getRange(sh.getLastRow() + 1, 1, 1, cab.length).setValues([cab.map((c) => (campos[c] !== undefined ? campos[c] : ""))]);
}
const base = { EMAIL: "x@exemplo.com", TELEFONE: "27999990000", ESCOLA_SELECIONADA: "Colégio Exemplo", MODALIDADE: "GRADUACAO", CURSO: "Pedagogia", PERIODO_REFERENCIA: "2026/1", STATUS_SOLICITACAO: "APROVADA" };
gravar({ ...base, ID_SOLICITACAO: "1", NUMERO_PROTOCOLO: "BOLSA-2026-000001", CPF_SOLICITANTE: "52998224725", NOME_SOLICITANTE: "MARIA ASSOCIADA", NOME_BENEFICIARIO: "MARIA ASSOCIADA", TIPO_BENEFICIARIO: "TITULAR", SITUACAO_SINDICAL: "ASSOCIADO" });
gravar({ ...base, ID_SOLICITACAO: "2", NUMERO_PROTOCOLO: "BOLSA-2026-000002", CPF_SOLICITANTE: "52998224725", NOME_SOLICITANTE: "MARIA ASSOCIADA", NOME_BENEFICIARIO: "MARIANA FILHA", TIPO_BENEFICIARIO: "FILHO", CURSO: "Inglês", SITUACAO_SINDICAL: "ASSOCIADO" });
gravar({ ...base, ID_SOLICITACAO: "3", NUMERO_PROTOCOLO: "BOLSA-2026-000003", CPF_SOLICITANTE: "11144477735", NOME_SOLICITANTE: "MARIO LEAD", NOME_BENEFICIARIO: "MARIO LEAD", TIPO_BENEFICIARIO: "TITULAR", SITUACAO_SINDICAL: "NAO_ASSOCIADO" });
const linhasAntes = ss.getSheetByName("Voucher_Solicitacoes").getLastRow();

b.fluxo("BUSCA NO HISTÓRICO · servidor");
const r = g.voucherBuscarPessoasHistorico("mar", TOKEN);
b.igual(r.ok, true, "a busca responde ok");
const nomes = r.itens.map((x) => x.tipo + ":" + x.nome);
b.igual(nomes.indexOf("TITULAR:MARIO LEAD") > -1, true, "titular que NÃO está em Associados aparece (lead)", nomes.join(" | "));
b.igual(nomes.indexOf("TITULAR:MARIA ASSOCIADA") > -1, false, "titular que ESTÁ em Associados não duplica (já aparece na busca de sempre)");
const dep = r.itens.find((x) => x.nome === "MARIANA FILHA");
b.igual(!!dep && dep.tipo === "DEPENDENTE" && dep.titularNome === "MARIA ASSOCIADA" && dep.cpf === "52998224725", true, "dependente aparece mesmo com titular associado, dizendo de quem é e trazendo o CPF do titular");
b.igual(g.voucherBuscarPessoasHistorico("ma", TOKEN).itens.length, 0, "menos de 3 caracteres não busca");
b.igual(g.voucherBuscarPessoasHistorico("zzzzzz", TOKEN).itens.length, 0, "nome que não existe devolve vazio");
b.igual(g.voucherBuscarPessoasHistorico("111444", TOKEN).itens.some((x) => x.nome === "MARIO LEAD"), true, "também acha pelo começo do CPF");
b.igual(ss.getSheetByName("Voucher_Solicitacoes").getLastRow(), linhasAntes, "só leitura: a aba não ganhou linha");

b.fluxo("BUSCA NO HISTÓRICO · tela");
if (!dom.jsdomDisponivel()) { b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
(async function () {
  const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = (id) => doc.getElementById(id);
  win.initCertificadoAdmin(); await t.assentar(60);
  t.clicar("#certBtnNova"); await t.assentar(60);
  t.digitar("#certNvBusca", "mari"); await t.assentar(900);
  const lista = el("certNvListaHist");
  b.igual(lista.classList.contains("ativo"), true, "a lista do histórico abre ao digitar");
  b.igual(/Dependente/.test(lista.textContent) && /Lead/.test(lista.textContent), true, "mostra as etiquetas Dependente e Lead · não é associado", lista.textContent.replace(/\s+/g, " ").slice(0, 200));
  const itemDep = Array.from(lista.querySelectorAll(".cert-nv-item")).find((i) => /MARIANA FILHA/.test(i.textContent));
  t.clicar(itemDep); await t.assentar(600);
  b.igual(el("certNvCpf").value, "52998224725", "clicar no dependente preenche o CPF do TITULAR");
  b.igual(el("certNvNome").value, "MARIA ASSOCIADA", "e o nome do titular");
  b.igual(lista.classList.contains("ativo"), false, "a lista fecha depois de escolher");
  b.resumo(); process.exit(process.exitCode || 0);
})();
