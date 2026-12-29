/** NOVA SOLICITAÇÃO · ORDEM DO FILHO SUGERIDA PELA IDADE (15/12/2026). Usuário: "Está verificando via email ou via nova
 *  solicitação?" → "Ajuste" → desenho aprovado ("Pode"). Prova (backend real + memória da planilha + tela em jsdom): conta os
 *  vouchers já emitidos do CPF no ensino básico do mesmo ano (com o período "'2027/1" ou só "'2027"), ordena pela idade, o mais
 *  novo fica com 60%, avisa quando a ordem marcada é outra, "Usar …" troca o seletor (e o percentual acompanha), vários filhos
 *  no mesmo pedido entram na conta, faculdade/outro ano/outro CPF não contam, mais de 3 ou sem nascimento não sugere, e quem não
 *  tem o módulo Benefícios não consulta. NÃO PROVA: o visual real no navegador nem a planilha de produção. */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base"); const dom = require("./dom");
const { g } = b.subir({}); b.seedUsuarios(g); const TOKEN = b.logar(g, "wanderson"); const TOKEN_SEM = b.logar(g, "rogerio");
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shS = ss.getSheetByName(g.VOUCHER_ABA_SOLICITACOES);
const cab = shS.getRange(1, 1, 1, shS.getLastColumn()).getValues()[0].map(String);
const CPF = "52998224725", ANO = String(new Date().getFullYear() + 1);
const voucher = (prot, nome, nasc, mod, per, cpf) => shS.appendRow(cab.map(c => ({ NUMERO_PROTOCOLO: prot, CPF_SOLICITANTE: cpf || CPF, EMAIL: "rosa@exemplo.com",
  TIPO_BENEFICIARIO: "FILHO", NOME_BENEFICIARIO: nome, DATA_NASCIMENTO_BENEFICIARIO: nasc, MODALIDADE: mod, PERIODO_REFERENCIA: per, STATUS_SOLICITACAO: "EMITIDO",
  DATA_SOLICITACAO: new Date(2026, 10, 20) })[c] || ""));
voucher("BOLSA-2026-000002", "Pedro Dias", new Date(2012, 1, 5), "ENSINO_FUNDAMENTAL", "'" + ANO + "/1");
voucher("BOLSA-2026-000003", "Caio Dias", new Date(2014, 10, 11), "ENSINO_FUNDAMENTAL", "'" + ANO);          // anual
voucher("BOLSA-2026-000004", "Rafa Dias", new Date(2004, 0, 1), "GRADUACAO", "'" + ANO + "/1");            // faculdade: não conta
voucher("BOLSA-2026-000005", "Beto Dias", new Date(2013, 0, 1), "ENSINO_MEDIO", "'2026/2");                 // outro ano: não conta
voucher("BOLSA-2026-000006", "Zeca Outro", new Date(2011, 0, 1), "ENSINO_MEDIO", "'" + ANO, "11144477735"); // outro CPF: não conta

const S = (filhos, cpf, email) => g.vnoSugerir_({ cpf: cpf || CPF, email: email || "rosa@exemplo.com", periodo: ANO, filhos: filhos }, new Date(2026, 11, 15));
const F = (k, nome, nasc, ordem, mod) => ({ k: k, tipo: "FILHO", ordem: ordem || "", nome: nome, nasc: nasc, mod: mod || "ENSINO_FUNDAMENTAL" });

b.fluxo("SERVIDOR · a ordem pela idade, com os vouchers já emitidos");
let r = S([F("top", "Lia Dias", "2016-08-20", "2")]);
b.igual(r.ordens, { top: "3" }, "Lia (2016) depois de Pedro (2012) e Caio (2014, bolsa anual): 3º");
b.ok(/^Sugerido pela idade: 3º filho — 3 filhos em \d{4}, o mais novo fica com 60% · confira$/.test(r.titulo), "o título do desenho", r.titulo);
b.igual(r.linhas.map(l => l.replace(/ · \d+ anos/, "")), ["1º · Pedro Dias · voucher BOLSA-2026-000002", "2º · Caio Dias · voucher BOLSA-2026-000003", "3º · Lia Dias · esta solicitação"],
  "a lista do mais velho ao mais novo, com a origem de cada um");
b.igual(r.avisos, ["⚠ Você marcou 2º filho (100%), mas pela idade Lia Dias é 3º filho (60%). Pode manter, se estiver certo."], "marcou 2º: avisa, sem trocar");
b.igual(r.botao, "Usar 3º filho", "o botão do desenho");
b.ok(/<b>Sugerido pela idade: 3º filho<\/b>/.test(r.html) && /cert-nv-nasc-msg alerta/.test(r.html), "o quadro vem montado");
b.igual(S([F("top", "Lia Dias", "2016-08-20", "3")]).avisos, [], "marcou 3º: sem aviso");
b.ok(!/<script/i.test(S([F("top", "<script>x</script>", "2016-08-20")]).html), "nome com HTML sai escapado");

b.fluxo("SERVIDOR · vários filhos no mesmo pedido, e quando não sugere");
r = S([F("top", "Lia Dias", "2016-08-20", "1"), F(0, "Pedro Dias", "2012-02-05", "2")]);
b.igual(r.ordens, { top: "3", 0: "1" }, "o mesmo Pedro do voucher não conta duas vezes; Lia 3º, Pedro 1º");
b.igual(r.botao, "Usar esta ordem", "dois filhos no pedido: um botão para a ordem toda");
b.igual(r.avisos.length, 2, "e avisa os dois que estão fora da ordem");
r = S([F("top", "Lia Dias", "2016-08-20"), F(0, "Bia Dias", "2018-01-01")]);
b.ok(/^Ordem não sugerida: 4 filhos/.test(r.titulo) && !r.ordens, "4 filhos no ano: não sugere, a equipe decide", r.titulo);
r = S([F("top", "Lia Dias", "")]);
b.igual(r.titulo, "Ordem não sugerida: falta a data de nascimento de Lia Dias", "sem a data de nascimento: diz de quem");
b.igual(S([F("top", "Lia Dias", "2016-08-20", "", "GRADUACAO")]).mostrar, false, "faculdade: o quadro não aparece");
b.igual(g.vnoSugerir_({ cpf: CPF, periodo: "", filhos: [F("top", "Lia Dias", "2016-08-20")] }, new Date()).mostrar, false, "sem o ano: não aparece");
r = S([F("top", "Lia Dias", "2016-08-20")], "39053344705", "outra@exemplo.com");
b.igual(r.ordens, { top: "1" }, "outra pessoa (outro CPF e e-mail), sem vouchers: 1º");
b.igual(g.voucherNovaOrdemFilho({ cpf: CPF, periodo: ANO, filhos: [F("top", "Lia Dias", "2016-08-20")] }, TOKEN_SEM).ok, false, "sem o módulo Benefícios: recusa");
b.igual(g.voucherNovaOrdemFilho({ cpf: CPF, periodo: ANO, filhos: [F("top", "Lia Dias", "2016-08-20")] }, TOKEN).ordens, { top: "3" }, "com o módulo: responde");
b.igual(shS.getLastRow(), 6, "e nada foi gravado na planilha");

(async function () {
  b.fluxo("TELA · Nova solicitação");
  if (!dom.jsdomDisponivel()) { b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); return; }
  const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = id => doc.getElementById(id), box = () => el("certNvOrdemSug");
  const mudar = (n, v) => { n.value = v; n.dispatchEvent(new win.Event("change", { bubbles: true })); };
  win.initCertificadoAdmin(); await t.assentar(60);
  t.clicar("#certBtnNova"); await t.assentar(40);
  b.igual(box().style.display, "none", "abre sem o quadro");
  el("certNvCpf").value = CPF; t.escolher("#certNvSituacao", "ASSOCIADO"); el("certNvNome").value = "ROSA MARIA DIAS";
  t.escolher("#certNvQuem", "FILHO_2"); el("certNvBeneficiario").value = "Lia Dias"; mudar(el("certNvNasc"), "2016-08-20");
  t.escolher("#certNvModalidade", "ENSINO_FUNDAMENTAL"); t.escolher("#certNvPeriodoAno", ANO); t.escolher("#certNvPeriodoSem", "1");
  await new Promise(res => setTimeout(res, 650)); await t.assentar(80);
  b.ok(box().style.display !== "none" && /Sugerido pela idade: 3º filho/.test(box().textContent), "aparece o quadro com a sugestão", box().textContent.slice(0, 120));
  b.ok(/1º · Pedro Dias/.test(box().textContent) && /3º · Lia Dias · \d+ anos · esta solicitação/.test(box().textContent), "com a lista");
  b.ok(/Você marcou 2º filho \(100%\), mas pela idade Lia Dias é 3º filho \(60%\)/.test(box().textContent), "e o aviso amarelo");
  b.igual(el("certNvQuem").value, "FILHO_2", "e NÃO troca sozinho");
  if (process.env.CAPTURA) {
    doc.querySelectorAll("input").forEach(i => i.setAttribute("value", i.value));
    doc.querySelectorAll("select option").forEach(o => { if (o.selected) o.setAttribute("selected", ""); else o.removeAttribute("selected"); });
    require("fs").writeFileSync(process.env.CAPTURA, doc.documentElement.outerHTML);
  }
  box().querySelector("button").click();
  await new Promise(res => setTimeout(res, 650)); await t.assentar(120);
  b.igual(el("certNvQuem").value, "FILHO_3", "\"Usar 3º filho\" troca o seletor");
  b.ok(!/Você marcou/.test(box().textContent), "e o aviso some", box().textContent.slice(0, 160));
  b.igual(String(el("certNvPercentual").value), "60", "o percentual da regra acompanha: 60%");
  t.escolher("#certNvQuem", "PROPRIO"); await new Promise(res => setTimeout(res, 650)); await t.assentar(60);
  b.igual(box().style.display, "none", "beneficiário próprio: o quadro some");
  b.resumo(); process.exit(process.exitCode || 0);
})();
