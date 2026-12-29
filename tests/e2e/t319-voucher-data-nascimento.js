/**
 * VOUCHER · DATA DE NASCIMENTO NO LUGAR DA IDADE, COM ALERTA AOS 23 (01/12/2026; desenho aprovado: docs/mock-data-nascimento-alerta-voucher.png).
 * Prova (jsdom + emulador): a idade que a regra lê é CALCULADA pela data na data do pedido; até 22 mensagem neutra; 23 e 24 ALERTA com a data em que perde o direito; 25+ trava (recusa pela regra
 * da convenção, que não mudou); data posterior ao pedido avisa; mudar a data do pedido recalcula; o payload leva dataNascimento; limpar/trocar para "Próprio" apaga data e aviso;
 * a solicitação é gravada com DATA_NASCIMENTO_BENEFICIARIO e IDADE_BENEFICIARIO. NÃO PROVA: visual real.
 */
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("DATA DE NASCIMENTO"); b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
(async function () {
  const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = (id) => doc.getElementById(id);
  win.initCertificadoAdmin(); await t.assentar(60);
  t.clicar("#certBtnNova"); await t.assentar(60);
  const nasc = (v) => { t.digitar("#certNvNasc", v); };
  const msg = () => el("certNvNascMsg");
  t.digitar("#certNvDataPedido", "2026-12-01");
  t.escolher("#certNvQuem", "FILHO_1"); await t.assentar(60);

  b.fluxo("DATA DE NASCIMENTO · cálculo e faixas");
  b.igual(el("certNvBoxIdade").style.display !== "none", true, "o campo aparece para filho");
  nasc("2014-02-10");
  b.igual(el("certNvIdade").value, "12", "nascido em 10/02/2014, no pedido de 01/12/2026: 12 anos");
  b.igual(/^Idade na data do pedido: 12/.test(msg().textContent) && msg().classList.contains("ok"), true, "mensagem neutra até 22 anos");
  nasc("2003-03-15");
  b.igual(el("certNvIdade").value, "23", "nascido em 15/03/2003: 23 anos");
  b.igual(msg().classList.contains("alerta") && /perde o direito em 15\/03\/2028/.test(msg().textContent), true, "aos 23: ALERTA com a data em que completa 25", msg().textContent);
  nasc("2002-12-01");
  b.igual(el("certNvIdade").value, "24", "completa 24 exatamente no dia do pedido: 24 (ainda dentro do limite)");
  b.igual(msg().classList.contains("alerta"), true, "aos 24 o alerta continua");
  nasc("2002-12-02");
  b.igual(el("certNvIdade").value, "23", "faltando um dia para os 24: ainda 23");
  nasc("2000-05-20");
  b.igual(el("certNvIdade").value, "26", "26 anos");
  b.igual(msg().classList.contains("trava") && /limite da conven/.test(msg().textContent), true, "25+ mostra a trava (a recusa em si é da regra da convenção)");
  nasc("2030-01-01");
  b.igual(el("certNvIdade").value, "", "data posterior ao pedido: sem idade");
  b.igual(msg().classList.contains("trava") && /posterior/.test(msg().textContent), true, "avisa que a data é posterior ao pedido");

  b.fluxo("DATA DE NASCIMENTO · data do pedido, payload e limpeza");
  nasc("2003-03-15");
  t.digitar("#certNvDataPedido", "2026-03-14");
  b.igual(el("certNvIdade").value, "22", "mudar a data do pedido recalcula (um dia antes do aniversário: 22)");
  t.digitar("#certNvDataPedido", "2026-12-01");
  el("certNvCpf").value = "11144477735"; el("certNvNome").value = "PAI DE FAMILIA"; el("certNvBeneficiario").value = "FILHA TESTE";
  t.escolher("#certNvModalidade", "ENSINO_FUNDAMENTAL"); el("certNvCurso").value = "Fundamental";
  t.escolher("#certNvPeriodoAno", String(new Date().getFullYear() + 1)); t.escolher("#certNvPeriodoSem", "1");
  await t.assentar(120);
  if (!el("certNvSituacao").value) t.escolher("#certNvSituacao", "ASSOCIADO");
  t.clicar("#certNvSalvarAprovar"); await t.assentar(400);
  const env = t.chamadas.filter((c) => c.fn === "voucherCriarSolicitacao").pop();
  b.igual(!!env, true, "a tela chamou a criação");
  b.igual(env && env.args[0].dataNascimento, "2003-03-15", "o payload leva dataNascimento");
  b.igual(env && env.args[0].idadeBeneficiario, 23, "e a idadeBeneficiario calculada, que a regra lê");
  t.clicar("#certNvCancelar"); await t.assentar(40); t.clicar("#certBtnNova"); await t.assentar(60); t.escolher("#certNvQuem", "FILHO_1"); await t.assentar(60);
  b.igual(el("certNvNasc").value === "" && el("certNvIdade").value === "" && msg().style.display === "none", true, "formulário novo: sem data, sem idade e sem aviso da solicitação anterior");
  t.escolher("#certNvQuem", "PROPRIO"); await t.assentar(60);
  b.igual(el("certNvNasc").value === "" && el("certNvIdade").value === "" && msg().style.display === "none", true, "trocar para 'Próprio' apaga data, idade e aviso");

  b.fluxo("DATA DE NASCIMENTO · grava na solicitação");
  t.clicar("#certNvCancelar"); await t.assentar(40); t.clicar("#certBtnNova"); await t.assentar(60);
  const r = g.voucherCriarSolicitacao({
    cpf: "52998224725", nome: "TITULAR TESTE", situacaoSindical: "ASSOCIADO", escola: "Colégio Exemplo", tipoBeneficiario: "FILHO", ordemFilho: "1", beneficiario: "FILHO TESTE",
    modalidade: "GRADUACAO", area: "HUMANAS", curso: "Pedagogia", periodo: "2027/1", regime: "SEMESTRAL", dataNascimento: "2003-03-15", idadeBeneficiario: 23, quem: "wanderson"
  }, TOKEN);
  const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID), sh = ss.getSheetByName("Voucher_Solicitacoes");
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0], ult = sh.getRange(sh.getLastRow(), 1, 1, cab.length).getValues()[0];
  const col = (n) => ult[cab.indexOf(n)];
  b.igual(!!(r && r.ok), true, "a solicitação foi criada", JSON.stringify(r).slice(0, 200));
  b.igual(String(col("IDADE_BENEFICIARIO")), "23", "grava a idade calculada");
  b.igual(String(col("DATA_NASCIMENTO_BENEFICIARIO")).indexOf("2003") > -1, true, "grava a data de nascimento", String(col("DATA_NASCIMENTO_BENEFICIARIO")));
  b.resumo(); process.exit(process.exitCode || 0);
})();
