/**
 * VOUCHER · O PERCENTUAL DIGITADO NÃO MUDA SOZINHO (01/12/2026). Relato do usuário: "o percentual está mudando sozinho quando vou preencher outras informações do funcionário".
 * Causa lida no código: nvSugerir roda a cada mudança de situação sindical, escolha de associado, idade, curso etc. e REESCREVE o percentual sempre que a regra da convenção responde — mesmo
 * que a pessoa tenha digitado um valor. O regime já tinha o seu `_nvRegimeManual`; o percentual não. Prova (jsdom): (1) reproduz o relato; (2) com a correção, o digitado fica ao mexer em
 * situação sindical / dados do funcionário; (3) mudar o que a regra lê (modalidade, curso, área, quem é, idade) devolve a regra — é outro caso; (4) sem edição manual, a regra continua mandando.
 * NÃO PROVA: o visual real.
 */
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("PERCENTUAL"); b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
(async function () {
  const t = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = (id) => doc.getElementById(id);
  win.initCertificadoAdmin(); await t.assentar(60);
  t.clicar("#certBtnNova"); await t.assentar(60);
  const digitarPct = (v) => { el("certNvPercentual").value = v; el("certNvPercentual").dispatchEvent(new win.Event("input", { bubbles: true })); el("certNvPercentual").dispatchEvent(new win.Event("change", { bubbles: true })); };

  b.fluxo("PERCENTUAL · a regra preenche; o digitado fica");
  t.digitar("#certNvCpf", "52998224725"); t.digitar("#certNvNome", "TITULAR TESTE");
  t.escolher("#certNvSituacao", "ASSOCIADO"); await t.assentar(40);
  t.escolher("#certNvModalidade", "GRADUACAO"); t.escolher("#certNvArea", "SAUDE"); t.digitar("#certNvCurso", "Enfermagem"); await t.assentar(300);
  const regra = el("certNvPercentual").value;
  b.igual(regra, "50", "a regra da convenção preencheu o percentual (Graduação, Saúde: 50%)");

  digitarPct("37");
  b.igual(el("certNvPercentual").value, "37", "a pessoa digitou 37");
  t.escolher("#certNvSituacao", "NAO_ASSOCIADO"); await t.assentar(300);
  t.escolher("#certNvSituacao", "ASSOCIADO"); await t.assentar(300);
  b.igual(el("certNvPercentual").value, "37", "mudar a situação sindical NÃO reescreve o percentual digitado", "ficou: " + el("certNvPercentual").value);
  t.digitar("#certNvEmail", "novo@exemplo.com"); t.digitar("#certNvTelefone", "27999990000"); el("certNvTelefone").dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(300);
  b.igual(el("certNvPercentual").value, "37", "preencher e-mail e telefone do funcionário NÃO reescreve", "ficou: " + el("certNvPercentual").value);

  b.fluxo("PERCENTUAL · mudar o que a regra lê devolve a regra");
  t.escolher("#certNvArea", "HUMANAS"); await t.assentar(300);
  b.igual(el("certNvPercentual").value, "70", "trocar a ÁREA (que a regra lê) é outro caso: a regra volta a mandar (Humanas: 70%)", "ficou: " + el("certNvPercentual").value);
  digitarPct("45");
  t.escolher("#certNvSituacao", "NAO_ASSOCIADO"); await t.assentar(300);
  b.igual(el("certNvPercentual").value, "45", "digitado de novo, volta a ficar protegido");
  digitarPct(""); t.escolher("#certNvSituacao", "ASSOCIADO"); await t.assentar(300);
  b.igual(el("certNvPercentual").value, "70", "apagou o campo: a regra volta a poder preencher");

  b.fluxo("PERCENTUAL · sem edição manual a regra continua mandando");
  t.clicar("#certNvCancelar"); await t.assentar(40); t.clicar("#certBtnNova"); await t.assentar(60);
  t.digitar("#certNvCpf", "11144477735"); t.digitar("#certNvNome", "OUTRO"); t.escolher("#certNvSituacao", "ASSOCIADO"); t.escolher("#certNvModalidade", "GRADUACAO"); t.escolher("#certNvArea", "SAUDE"); t.digitar("#certNvCurso", "Enfermagem"); await t.assentar(300);
  b.igual(el("certNvPercentual").value, "50", "sem digitar nada, a regra preenche 50%");
  t.escolher("#certNvArea", "HUMANAS"); await t.assentar(300);
  b.igual(el("certNvPercentual").value, "70", "e sem digitar, trocar a área atualiza pela regra (70%)");
  t.escolher("#certNvSituacao", "NAO_ASSOCIADO"); await t.assentar(300);
  b.igual(el("certNvPercentual").value, "70", "mudar a situação sindical sem ter digitado também não desmancha o que a regra deu");
  b.resumo(); process.exit(process.exitCode || 0);
})();
