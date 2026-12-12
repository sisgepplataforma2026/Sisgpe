/**
 * VOUCHER · RENOVAÇÃO: SEMESTRAIS E ANUAIS EM GRUPOS (01/12/2026, pedido e desenho aprovados — opção A). O pedido tem UM período e UM regime, então a família que mistura os
 * dois tipos vira dois pedidos: a faixa separa "Semestrais" e "Anuais", e cada botão preenche o formulário (campos que já existem) com o período e o regime do grupo. Semestral →
 * o semestre de hoje; anual → o ano de hoje, ou o seguinte quando o último já cobre o ano de hoje ("anual de 2027 só renova em 2028"), desmarcado e com aviso. Família de um tipo só
 * segue com o botão único. NÃO PROVA: o visual real.
 */
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("RENOVAÇÃO · grupos"); b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
const hoje = new Date(), ano = hoje.getFullYear(), sem = hoje.getMonth() + 1 <= 6 ? 1 : 2;
/* 11/12/2026: renovar aponta para o semestre SEGUINTE ao último; o último destes é o semestre anterior ao de hoje, então o seguinte é o de hoje. */
const ULT_SEM = sem === 1 ? (ano - 1) + "/2" : ano + "/1";
function pedido(cpf, nome, benef, ordem, modalidade, curso, regime, periodo) {
  const r = g.voucherCriarSolicitacao({ situacaoSindical: "ASSOCIADO", cpf, nome, email: "x@exemplo.com", escola: "COLEGIO ONDE TRABALHA", instituicao: "COLEGIO " + benef,
    tipoBeneficiario: "FILHO", beneficiario: benef, ordemFilho: ordem, modalidade, curso, percentual: 50, regime, periodo, aprovar: true }, TOKEN);
  if (!r || !r.ok) throw new Error("não criou " + benef + ": " + JSON.stringify(r));
}
const FAM = "52998224725", SO_ANUAL = "11144477735", SO_SEM = "39053344705";
pedido(FAM, "MAE MISTA", "ANA SEMESTRAL", "1", "GRADUACAO", "Engenharia", "SEMESTRAL", ULT_SEM);
pedido(FAM, "MAE MISTA", "BRENO ANUAL VENCIDO", "2", "ENSINO_FUNDAMENTAL", "Fundamental", "ANUAL", "2020");
pedido(FAM, "MAE MISTA", "CARLA ANUAL COBRE", "3", "ENSINO_MEDIO", "Medio", "ANUAL", String(ano));
pedido(SO_ANUAL, "PAI ANUAL", "DUDA ANUAL COBRE", "1", "ENSINO_FUNDAMENTAL", "Fundamental", "ANUAL", String(ano));
pedido(SO_SEM, "PAI SEM", "EDU SEMESTRAL", "1", "GRADUACAO", "Direito", "SEMESTRAL", ULT_SEM);

(async function () {
  const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = (id) => doc.getElementById(id);
  const txt = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : "");
  win.initCertificadoAdmin(); await t.assentar(60);
  async function abrirCom(cpf) {
    t.clicar("#certNvCancelar"); await t.assentar(40); t.clicar("#certBtnNova"); await t.assentar(40);
    t.digitar("#certNvCpf", cpf); t.escolher("#certNvSituacao", "ASSOCIADO"); await t.assentar(500);
  }
  b.fluxo("RENOVAÇÃO · família mista (semestral + anual)");
  await abrirCom(FAM);
  const faixa = el("certNvRenov");
  b.ok(faixa.style.display !== "none" && /Encontrei 3/.test(txt(el("certNvRenovTit"))), "a faixa traz os 3 beneficiários");
  const grupos = Array.from(doc.querySelectorAll("#certNvRenovLista .cert-nv-renov-grupo")).map(txt);
  b.igual(grupos.join("|"), "Semestrais|Anuais", "separa em dois grupos: Semestrais e Anuais");
  b.ok(el("certNvRenovarBtn").style.display === "none", "o botão único some (família mista)");
  const bt = Array.from(doc.querySelectorAll("#certNvRenovLista .js-renovGrupo")).map(txt);
  b.ok(bt[0] === "Renovar semestrais em " + ano + "/" + sem, "botão dos semestrais: o semestre de hoje", bt[0]);
  b.ok(bt[1] === "Renovar anuais em " + ano, "botão dos anuais: o ano de hoje (quem já cobre o ano não conta)", bt[1]);
  const marc = (nome) => Array.from(doc.querySelectorAll("#certNvRenovLista .js-renov")).filter((c) => new RegExp(nome).test(txt(c.closest(".cert-nv-renov-item"))))[0];
  b.ok(marc("ANA").checked && marc("BRENO").checked, "o semestral e o anual vencido vêm marcados");
  b.ok(!marc("CARLA").checked, "o anual que já cobre o ano de hoje vem DESMARCADO");
  b.ok(new RegExp("Anual de " + ano + " cobre o ano inteiro — só renova em " + (ano + 1)).test(txt(el("certNvRenovLista"))), "com o aviso 'anual de " + ano + " cobre o ano inteiro — só renova em " + (ano + 1) + "'");
  b.ok(/último: 2020 \(anual\)/.test(txt(el("certNvRenovLista"))), "e o último período do anual aparece como anual");

  doc.querySelector('#certNvRenovLista .js-renovGrupo[data-grupo="ANUAL"]').click(); await t.assentar(40);
  b.igual(el("certNvRegime").value, "ANUAL", "renovar os anuais: regime Anual");
  b.igual(el("certNvPeriodoAno").value, String(ano), "ano de hoje");
  b.igual(el("certNvPeriodoSem").value, "", "sem semestre");
  b.ok(/BRENO/i.test(el("certNvBeneficiario").value) && doc.querySelectorAll("#certNvBenefLista .cert-nv-benef-card").length === 0, "só o Breno foi para o formulário (a Carla estava desmarcada)");
  b.ok(el("certNvRenov").style.display === "none", "a faixa fecha; os semestrais ficam para o segundo pedido");

  await abrirCom(FAM);
  doc.querySelector('#certNvRenovLista .js-renovGrupo[data-grupo="SEM"]').click(); await t.assentar(40);
  b.igual(el("certNvPeriodoAno").value, String(ano), "renovar os semestrais: o ano de hoje");
  b.igual(el("certNvPeriodoSem").value, String(sem), "e o semestre de hoje");
  b.ok(/ANA/i.test(el("certNvBeneficiario").value), "só a Ana foi para o formulário");
  b.ok(String(el("certNvRegime").value).toUpperCase().indexOf("ANUAL") === -1, "regime não é anual");

  b.fluxo("RENOVAÇÃO · família de um tipo só (botão único, como antes)");
  await abrirCom(SO_ANUAL);
  b.ok(el("certNvRenovarBtn").style.display !== "none" && el("certNvRenovarBtn").textContent === "Renovar em " + (ano + 1) + " (anual)", "só anual que já cobre o ano: botão 'Renovar em " + (ano + 1) + " (anual)'", el("certNvRenovarBtn").textContent);
  b.ok(!doc.querySelector("#certNvRenovLista .js-renov").checked && /só renova em/.test(txt(el("certNvRenovLista"))), "vem desmarcado e com o aviso");
  doc.querySelector("#certNvRenovLista .js-renov").checked = true;
  el("certNvRenovarBtn").click(); await t.assentar(40);
  b.ok(el("certNvRegime").value === "ANUAL" && el("certNvPeriodoAno").value === String(ano + 1), "marcado à mão, preenche o ano seguinte, anual");
  await abrirCom(SO_SEM);
  b.ok(el("certNvRenovarBtn").textContent === "Renovar em " + ano + "/" + sem && !doc.querySelector(".cert-nv-renov-grupo"), "só semestral: o botão único de sempre, sem grupos", el("certNvRenovarBtn").textContent);
  el("certNvRenovarBtn").click(); await t.assentar(40);
  b.ok(el("certNvPeriodoAno").value === String(ano) && el("certNvPeriodoSem").value === String(sem), "preenche o semestre de hoje");
  b.resumo(); process.exit(process.exitCode || 0);
})();
