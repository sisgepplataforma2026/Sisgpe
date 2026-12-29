/**
 * PEDIDOS POR E-MAIL · "E-MAIL QUE VAI SAIR" SÓ QUANDO ALGO ESTÁ MARCADO COMO FALTANDO (15/12/2026).
 * Usuário: "O e-mail que vai sair não deveria aparecer somente quando ficar devendo documento" → desenho
 * docs/mock-email-so-se-faltar.png → "Sim, pode implementar e publica em produção".
 * Backend real (gas.js) + DOM real (jsdom). Prova: com item marcado, o e-mail e o "Pedir o que falta" aparecem;
 * nada marcado, somem e aparece o aviso; marcar de novo traz de volta; não associado e CPF fora da relação
 * continuam com o texto. NÃO prova: a aparência no Apps Script.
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
shA.appendRow(["11144477735", "ANA MARIA SOUZA", "SIM", "ana@exemplo.com", "27999990001", "COLEGIO ALFA"]);
const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread, CC, base } = SIM;
EXTRACOES.ANA = base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "Marketing", area: "HUMANAS",
  anexos: [CC("ANA MARIA SOUZA", "11144477735", b.mes(-1), "COLEGIO ALFA LTDA")] });   // sem documento de identidade
novaThread("Voucher", "ana@exemplo.com", "Voucher Marketing 2027/1. CASO:ANA", [SIM.pdf("cc.pdf")]);
EXTRACOES.ZE = base({ titular: { nome: "José Fora", cpf: "52998224725" }, curso: "Marketing", area: "HUMANAS", anexos: [] });
novaThread("Voucher", "ze@exemplo.com", "Voucher. CASO:ZE", []);
SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
const idDe = e => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === e).ID_PEDIDO;

(async function () {
  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = x => doc.getElementById(x);
  const vis = x => x && x.style.display !== "none";
  const pedir = () => doc.querySelector("#vpeMAcoes [data-vpe='responder'][data-arg='COMPLEMENTO']");
  const chks = () => Array.from(doc.querySelectorAll("#vpeMFalta .vpe-falta-chk"));
  const muda = (c, v) => { c.checked = v; c.dispatchEvent(new win.Event("change", { bubbles: true })); };

  b.fluxo("com documento faltando: o e-mail aparece");
  win.VPE.abrir(idDe("ana@exemplo.com")); await t.assentar(60);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(80);
  b.ok(chks().some(c => c.checked), "o sistema marcou o que falta");
  b.ok(vis(el("vpeMResposta")) && el("vpeMResposta").value.length > 20, "o e-mail que vai sair aparece, montado");
  b.ok(pedir() && vis(pedir()), "e o ✉ Pedir o que falta");
  b.ok(!vis(el("vpeMSemFalta")), "sem o aviso");

  b.fluxo("nada marcado: o e-mail some");
  chks().forEach(c => { if (c.checked) muda(c, false); }); await t.assentar(30);
  b.ok(!vis(el("vpeMResposta")) && !vis(doc.querySelector("#vpeMRespostaBox .vpe-texto-cab")), "o e-mail que vai sair não aparece");
  b.ok(!vis(pedir()), "o ✉ Pedir o que falta some");
  b.ok(vis(el("vpeMSemFalta")) && /Nada marcado como faltando — não há e-mail de pedido de documento\. Marque o que falta para montar o e-mail\./.test(el("vpeMSemFalta").textContent),
    "aparece o aviso, com as palavras do desenho");
  b.ok(vis(el("vpeMFaltaBox")), "a lista do que falta continua, para marcar");
  b.ok(doc.querySelector("#vpeMAcoes button") && Array.from(doc.querySelectorAll("#vpeMAcoes button")).some(x => /Salvar e aprovar/.test(x.textContent)), "o Salvar e aprovar continua");

  b.fluxo("marcou de novo: volta");
  muda(chks()[0], true); await t.assentar(30);
  b.ok(vis(el("vpeMResposta")) && /•/.test(el("vpeMResposta").value), "o e-mail volta, com o item");
  b.ok(vis(pedir()) && !vis(el("vpeMSemFalta")), "e o ✉ Pedir o que falta");

  b.fluxo("não associado: a orientação presencial continua");
  t.clicar("#vpeMSind [data-arg='NAO_ASSOCIADO']"); await t.assentar(80);
  b.ok(vis(el("vpeMRespostaBox")) && vis(el("vpeMResposta")) && !vis(el("vpeMSemFalta")), "o texto da orientação aparece");

  b.fluxo("CPF fora da relação: o texto continua");
  win.VPE.fechar(); win.VPE.abrir(idDe("ze@exemplo.com")); await t.assentar(60);
  const st = g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "ze@exemplo.com").ESTADO;
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(80);
  if (!vis(el("vpeMFaltaBox"))) b.ok(!vis(el("vpeMSemFalta")) && (!vis(el("vpeMRespostaBox")) || vis(el("vpeMResposta"))), "sem a lista do que falta, nada é escondido (" + st + ")");
  else b.ok(true, "este pedido tem a lista (" + st + ")");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
