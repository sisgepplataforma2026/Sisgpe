/**
 * PEDIDOS POR E-MAIL · UM "ABRIR" POR PESSOA + O MESMO FILHO NUMA LINHA SÓ (15/12/2026).
 * Usuário: "Não pode ter um botão único de abrir ao invés de um para cada filho?"; e, sobre o Eduardo que aparecia em duas
 * linhas (um e-mail trouxe o semestre, o outro não): "Sim, pode fazer os dois".
 * DOM real (jsdom), backend real (gas.js). Prova: a ficha tem UM botão Abrir (abre o mais recente); as linhas não têm botão;
 * o mesmo filho com nome lido junta quando um dos semestres falta; semestres diferentes (os dois lidos) não juntam; filhos
 * diferentes não juntam; na conferência, "Pedidos desta pessoa" troca de pedido sem fechar a janela.
 * NÃO prova: o CSS, o Apps Script de verdade.
 */
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.fluxo("PEDIDOS · abrir único"); b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }

const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
shA.appendRow(["39053344705", "DINA ROCHA SOUZA", "SIM", "dina@exemplo.com", "27999990003", "COLEGIO ALFA"]);

const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread, CC, RG, base } = SIM;
const tit = { nome: "Dina Rocha Souza", cpf: "39053344705" };
const anexos = () => [CC("DINA ROCHA SOUZA", "39053344705", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "DINA ROCHA SOUZA", "39053344705")];
const filho = (nome, periodo) => base({ titular: tit, beneficiario: { tipo: "FILHO", nome: nome, data_nascimento: "" }, periodo: periodo, anexos: anexos() });
EXTRACOES.D1 = filho("Eduardo Silva Rocha", "");          /* sem semestre */
EXTRACOES.D2 = filho("Eduardo  Silva Rócha", "2027/1");   /* o mesmo filho, com semestre (espaço e acento diferentes) */
EXTRACOES.D3 = filho("Luisa Rocha", "2027/1");            /* outra filha */
EXTRACOES.D4 = filho("Eduardo Silva Rocha", "2026/2");    /* o mesmo filho, OUTRO semestre */
["D1", "D2", "D3", "D4"].forEach(k => novaThread("Voucher " + k, "dina@exemplo.com", "Voucher do meu filho. CASO:" + k, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]));
SIM.ciclo();
g.voucherPedidosLerAgora(TOKEN);
const DIAS = { D1: 1, D2: 2, D3: 3, D4: 9 }, idDe = {};
(function () {
  const sh = g.vpeAba_();
  g.vpeLinhas_(sh).forEach(r => {
    const k = (String(r.ASSUNTO || "").match(/D\d/) || [])[0]; if (!k) return;
    idDe[k] = String(r.ID_PEDIDO);
    r.RECEBIDO_EM = new Date(Date.now() - DIAS[k] * 86400000 - 3600000);
    g.vpeGravar_(r, sh);
  });
})();

const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
const doc = t.doc, el = id => doc.getElementById(id);

(async function () {
  b.fluxo("PEDIDOS · um Abrir por pessoa");
  b.ok(Object.keys(idDe).length === 4, "os 4 e-mails da Dina viraram pedidos", JSON.stringify(idDe));
  t.win.VPE.carregar();
  await t.assentar(80);
  const fichas = Array.from(doc.querySelectorAll("#vpeLista > .vpe-fc"));
  b.igual(fichas.length, 1, "uma ficha só (mesmo CPF)");
  const f = fichas[0];
  const abrir = Array.from(f.querySelectorAll("button")).filter(x => x.textContent.trim() === "Abrir");
  b.igual(abrir.length, 1, "UM botão Abrir na ficha");
  b.ok(abrir[0] && abrir[0].closest(".vpe-fh"), "no alto da ficha, junto do nome");
  b.igual(abrir[0] && abrir[0].getAttribute("data-arg"), idDe.D1, "abre o pedido mais recente");
  b.igual(f.querySelectorAll(".vpe-fl button[data-vpe='abrir']").length, 0, "as linhas dos filhos não têm botão de abrir");

  b.passo("o mesmo filho numa linha só");
  const linhas = Array.from(f.querySelectorAll(".vpe-fl")).map(x => x.querySelector(".vpe-fl-d").textContent);
  b.igual(linhas.length, 3, "4 e-mails, 3 linhas: Eduardo 2027/1 (2 e-mails), Luisa, Eduardo 2026/2", linhas.join(" | "));
  const edu = Array.from(f.querySelectorAll(".vpe-fl")).filter(x => /Eduardo/i.test(x.textContent) && /2027\/1/.test(x.textContent));
  b.ok(edu.length === 1 && /2 e-mails deste aluno/.test(edu[0].textContent), "o Eduardo sem semestre juntou com o de 2027/1", edu.map(x => x.textContent.slice(0, 160)).join(" | "));
  b.ok(edu[0] && !/Semestre desejado não informado/.test(edu[0].textContent), "e não diz mais que falta o semestre (veio no outro e-mail)");
  b.ok(!/Semestre desejado/.test(f.querySelector(".vpe-falta").textContent), "nem no 'O que falta nesta pessoa'");
  b.ok(linhas.some(x => /Eduardo/i.test(x) && /2026\/2/.test(x)), "o Eduardo de 2026/2 continua separado (semestres diferentes, os dois lidos)");
  b.ok(linhas.some(x => /Luisa/i.test(x)), "a Luisa fica na linha dela");

  b.passo("na conferência: pedidos desta pessoa");
  t.clicar(abrir[0]);
  await t.assentar(120);
  const irm = () => Array.from(el("vpeMIrmaos").querySelectorAll("button"));
  b.ok(el("vpeMIrmaos").style.display !== "none" && /Pedidos desta pessoa/.test(el("vpeMIrmaos").textContent), "aparece 'Pedidos desta pessoa'");
  b.igual(irm().length, 4, "um botão para cada pedido da Dina");
  b.ok(irm()[0].classList.contains("on") && irm()[0].getAttribute("data-arg") === null, "o aberto vem marcado (o mais recente)");
  b.ok(/Filho · Eduardo/.test(irm()[0].textContent), "o botão diz quem é: " + irm()[0].textContent);
  const alvo = irm().find(x => x.getAttribute("data-arg") === idDe.D3);
  b.ok(alvo && /Luisa/.test(alvo.textContent) && /2027\/1/.test(alvo.textContent), "o da Luisa diz o nome e o semestre", alvo && alvo.textContent);
  t.clicar(alvo);
  await t.assentar(120);
  b.ok(el("vpeModal").classList.contains("aberto"), "a janela continua aberta");
  b.igual(el("vpeModal").getAttribute("data-pedido"), idDe.D3, "e passou a mostrar o pedido da Luisa");
  b.ok(irm().find(x => x.classList.contains("on") && /Luisa/.test(x.textContent)), "agora a Luisa é a marcada");
  b.resumo();
})();
