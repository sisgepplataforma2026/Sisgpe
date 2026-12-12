/** NOVA SOLICITAÇÃO · DATA DE NASCIMENTO NOS DEPENDENTES EXTRAS (07/12/2026, pedido do usuário: "não tem campo data de nascimento do segundo e terceiro dependente").
 *  Defeito: o cartão do 2º/3º dependente não tinha o campo e, no servidor, herdava a data e a idade do 1º. Prova (jsdom, tudo pelo DOM + backend de teste): cada cartão tem o campo,
 *  calcula idade e aviso como o de cima, cônjuge não tem, e o pedido que sai da tela leva a data de CADA dependente. NÃO PROVA: o visual real nem a planilha de produção. */
const b = require("./base"); const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("NOVA SOLICITAÇÃO · nascimento"); b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
const { g } = b.subir({}); b.seedUsuarios(g); const TOKEN = b.logar(g, "wanderson"); g.setupVoucherModuleFase1();
const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
const doc = t.doc, win = t.win, el = id => doc.getElementById(id);
const cards = () => [].slice.call(doc.querySelectorAll("#certNvBenefLista .cert-nv-benef-card"));
const campo = (c, k) => c.querySelector("." + k);
const digitar = (n, v) => { n.value = v; n.dispatchEvent(new win.Event("input", { bubbles: true })); n.dispatchEvent(new win.Event("change", { bubbles: true })); };
(async function () {
  win.initCertificadoAdmin(); await t.assentar(60);
  b.fluxo("NOVA SOLICITAÇÃO · cartões de dependente extra");
  t.clicar("#certBtnNova"); await t.assentar(40);
  el("certNvCpf").value = "11144477735"; t.escolher("#certNvSituacao", "ASSOCIADO"); el("certNvNome").value = "PAI DE FAMILIA";
  t.escolher("#certNvQuem", "FILHO_1"); el("certNvBeneficiario").value = "ANA MARIA"; digitar(el("certNvNasc"), "2016-03-01");
  t.escolher("#certNvModalidade", "ENSINO_FUNDAMENTAL"); el("certNvCurso").value = "Fundamental";
  t.escolher("#certNvPeriodoAno", String(new Date().getFullYear() + 1)); t.escolher("#certNvPeriodoSem", "1");
  t.clicar("#certNvBenefAdd"); t.clicar("#certNvBenefAdd"); await t.assentar(40);
  const [c2, c3] = cards();
  b.ok(cards().length === 2 && !!campo(c2, "js-nasc") && !!campo(c3, "js-nasc"), "o 2º e o 3º dependente têm o campo Data de nascimento");
  t.escolher(campo(c2, "js-quem"), "FILHO_2"); campo(c2, "js-nome").value = "BRUNO CESAR"; t.escolher(campo(c2, "js-modalidade"), "ENSINO_FUNDAMENTAL"); campo(c2, "js-curso").value = "Fundamental";
  t.escolher(campo(c3, "js-quem"), "FILHO_3"); campo(c3, "js-nome").value = "CARLA DIAS"; t.escolher(campo(c3, "js-modalidade"), "ENSINO_MEDIO"); campo(c3, "js-curso").value = "Médio";
  const ano = new Date().getFullYear();
  digitar(campo(c2, "js-nasc"), (ano - 11) + "-01-02");
  b.ok(campo(c2, "js-idade").value !== "" && /Idade na data do pedido/.test(campo(c2, "js-nascMsg").textContent), "idade calculada no cartão", campo(c2, "js-nascMsg").textContent);
  digitar(campo(c3, "js-nasc"), (ano - 23) + "-01-02");
  b.ok(/Atenção/.test(campo(c3, "js-nascMsg").textContent) || /limite da convenção é 24 anos — a solicitação/.test(campo(c3, "js-nascMsg").textContent), "perto do limite, o mesmo alerta do campo de cima", campo(c3, "js-nascMsg").textContent.slice(0, 60));
  digitar(campo(c3, "js-nasc"), (ano - 30) + "-01-02");
  b.ok(/limite da convenção é 24 anos/.test(campo(c3, "js-nascMsg").textContent), "acima de 24 anos avisa que será recusada");
  digitar(campo(c3, "js-nasc"), (ano - 14) + "-06-15");
  await t.assentar(40);
  t.clicar("#certNvSalvarAprovar"); await t.assentar(350);
  const lote = t.chamadas.filter(x => x.fn === "voucherCriarSolicitacoesEmLote").pop();
  b.ok(!!lote, "chamou o lote");
  const lista = (lote && lote.args[0].beneficiarios) || [];
  b.ok(lista.length === 3 && lista[1].dataNascimento === (ano - 11) + "-01-02" && lista[2].dataNascimento === (ano - 14) + "-06-15",
       "o pedido leva a data de nascimento de CADA dependente", JSON.stringify(lista.map(x => x.dataNascimento)));
  b.ok(lista[1].idadeBeneficiario === 11 || lista[1].idadeBeneficiario === 10, "e a idade de cada um", JSON.stringify(lista.map(x => x.idadeBeneficiario)));
  b.fluxo("NOVA SOLICITAÇÃO · cônjuge não tem o campo");
  t.clicar("#certBtnNova"); await t.assentar(40); t.clicar("#certNvBenefAdd"); await t.assentar(30);
  const cj = cards()[0]; t.escolher(campo(cj, "js-quem"), "CONJUGE");
  b.ok(campo(cj, "js-boxNasc").style.display === "none" && campo(cj, "js-nasc").value === "", "cônjuge: o campo some e fica vazio");
  b.resumo(); process.exit(process.exitCode || 0);
})();
