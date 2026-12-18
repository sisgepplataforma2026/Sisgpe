/**
 * t381 — melhorias de 18/12/2026 (usuário: "1- ok, 2- sempre o semestre corrente, 5- ok e colocar um check para arquivar").
 * 1) com a janela do pedido aberta, o aviso aparece junto dos botões e destaca o campo que falta;
 * 2) pedido sem semestre: o campo vem com o semestre corrente (o oferecido agora), com a origem à vista;
 * 5) arquivar pedidos de semestres passados: lista com caixinhas, só o marcado sai da Entrada, nada é enviado.
 */


/**
 * PEDIDOS POR E-MAIL · "SALVAR E APROVAR" COMO NA NOVA SOLICITAÇÃO, E O E-MAIL PADRÃO (15/12/2026).
 * Usuário: colou o e-mail da Nova solicitação — "Esse é o padrão que deve sair no email" → desenho
 * docs/mock-email-salvar-aprovar.png → "Sim, pode implementar e publica em produção".
 * Backend real (gas.js) + DOM real (jsdom). Prova: Salvar e aprovar cria a solicitação e gera o certificado sem
 * mandar nada; o envio da Nova solicitação manda o e-mail padrão (assunto nominal, "segue anexo", PDF); o pedido
 * só é concluído depois do envio; o percentual à mão vai junto; a tela mostra o botão, chama o servidor e abre o
 * envio da Nova; a resposta antiga (aba "Emitidos, aguardando envio") passa a dizer "segue anexo", com uma assinatura.
 * NÃO prova: o e-mail de verdade no Gmail, a aparência no Apps Script.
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
const draftOrig = g.GmailApp.createDraft;   // o envio da Nova solicitação sai pelo Gmail do projeto (o simulador bloqueia por padrão)
const SIM = require("./vpe-simulador").instalar(g, amb);
function enviarNova(prot) { const bk = g.GmailApp.createDraft; g.GmailApp.createDraft = draftOrig; try { return g.voucherEnviarPorEmail(prot, {}, TOKEN); } finally { g.GmailApp.createDraft = bk; } }
const { EXTRACOES, novaThread, CC, RG, base } = SIM;
function pedido(caso, cpf, nome, email, extra) {
  shA.appendRow([cpf, nome, "SIM", email, "27999990001", "COLEGIO ALFA"]);
  EXTRACOES[caso] = base(Object.assign({ titular: { nome: nome, cpf: cpf }, curso: "Marketing", area: "HUMANAS",
    anexos: [CC(nome, cpf, b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, nome, cpf)] }, extra || {}));
  novaThread("Voucher", email, "Voucher Marketing 2027/1. CASO:" + caso, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  return g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
}
const ped = email => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
const sol = prot => g.buscarSolicitacaoPorProtocolo_(prot).registro;
const saidas = () => { const sh = g.vpePonteAba_("Saida"); const v = sh.getDataRange().getValues(); return v.length < 2 ? [] : v.slice(1).map(l => { const o = {}; v[0].forEach((c, i) => { o[c] = l[i]; }); return o; }); };

(async function () {
  const ab = g.vpePeriodosAbertos_();
  b.ok(ab.length === 2, "semestres abertos", ab.join(","));
  const p1 = pedido("A1", "11144477735", "ANA PASSADA", "ana@exemplo.com", { periodo: "2025/2" });
  const p2 = pedido("A2", "52998224725", "BRUNO PASSADO", "bruno@exemplo.com", { periodo: "2026/1" });
  const p3 = pedido("A3", "12345678909", "CARLA ABERTA", "carla@exemplo.com", { periodo: ab[1] });
  const p4 = pedido("A4", "39053344705", "DIEGO SEM SEMESTRE ANTIGO", "diego@exemplo.com", { periodo: "" });
  const p5 = pedido("A5", "86288366757", "ELIS SEM SEMESTRE NOVA", "elis@exemplo.com", { periodo: "" });
  const r4 = g.vpeLinhas_().find(r => r.ID_PEDIDO === p4.ID_PEDIDO); r4.RECEBIDO_EM = new Date(Date.now() - 200 * 86400000); g.vpeGravar_(r4);

  b.fluxo("5. servidor: só os de semestre passado (ou sem semestre há mais de 120 dias)");
  const lst = g.voucherPedidosArquivaveis(TOKEN);
  const ids = (lst.itens || []).map(x => x.id).sort();
  b.igual(ids.join(","), [p1.ID_PEDIDO, p2.ID_PEDIDO, p4.ID_PEDIDO].sort().join(","), "lista: 2025/2, 2026/1 e o sem semestre antigo");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  const t = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  if (win.VPE.init) win.VPE.init(); await t.assentar(300);

  b.fluxo("5. tela: caixinhas; só o marcado é arquivado, com confirmação; nada é enviado");
  t.clicar("#vpeBtnArquivar"); await t.assentar(300);
  const caixas = Array.from(doc.querySelectorAll("#vpeArqModal input[data-arq-id]"));
  b.igual(caixas.length, 3, "a lista mostra os 3, cada um com a sua caixinha");
  b.ok(doc.getElementById("vpeArqBt").disabled, "sem marcar, o botão fica desligado");
  caixas.filter(c => c.getAttribute("data-arq-id") !== p2.ID_PEDIDO).forEach(c => { c.checked = true; c.dispatchEvent(new win.Event("change", { bubbles: true })); });
const dump = f => { if (!f) return; doc.querySelectorAll("input").forEach(x => { x.setAttribute("value", x.value); if (x.type === "checkbox") { if (x.checked) x.setAttribute("checked", ""); else x.removeAttribute("checked"); } }); doc.querySelectorAll("select").forEach(x => Array.from(x.options).forEach(o => o.selected ? o.setAttribute("selected", "") : o.removeAttribute("selected"))); require("fs").writeFileSync(f, "<!doctype html>" + doc.documentElement.outerHTML); };
  dump(process.env.VPE_HTML1);
  b.ok(/\(2\)/.test(doc.getElementById("vpeArqBt").textContent), "o botão conta os marcados", doc.getElementById("vpeArqBt").textContent);
  const o0 = amb.outbox.length, s0 = saidas().length;
  t.clicar("#vpeArqBt"); await t.assentar(50);
  b.ok(/Confirmar: arquivar 2/.test(doc.getElementById("vpeArqBt").textContent), "pede confirmação antes");
  b.igual(g.vpeLinhas_().find(r => r.ID_PEDIDO === p1.ID_PEDIDO).ESTADO !== "CONCLUIDO", true, "nada arquivado antes de confirmar");
  t.clicar("#vpeArqBt"); await t.assentar(400);
  const est = id => { const r = g.vpeLinhas_().find(x => x.ID_PEDIDO === id); return r.ESTADO + "/" + (r.ACAO || ""); };
  b.igual(est(p1.ID_PEDIDO), "CONCLUIDO/ARQUIVADO_SEMESTRE_PASSADO", "2025/2: arquivado");
  b.igual(est(p4.ID_PEDIDO), "CONCLUIDO/ARQUIVADO_SEMESTRE_PASSADO", "sem semestre antigo: arquivado");
  b.ok(!/CONCLUIDO/.test(est(p2.ID_PEDIDO)), "2026/1 não marcado: continua na Entrada");
  b.ok(!/CONCLUIDO/.test(est(p3.ID_PEDIDO)) && !/CONCLUIDO/.test(est(p5.ID_PEDIDO)), "os de semestre aberto e o sem semestre recente nem aparecem");
  b.igual(amb.outbox.length - o0 + saidas().length - s0, 0, "nenhum e-mail saiu");
  b.ok(!doc.getElementById("vpeArqModal"), "a janela fecha");
  const rj = g.voucherPedidosArquivar([p3.ID_PEDIDO], TOKEN);
  b.ok(rj.ok && rj.arquivados === 0 && rj.fora === 1, "o servidor não arquiva pedido de semestre aberto, mesmo se pedirem", JSON.stringify(rj));

  b.fluxo("2. pedido sem semestre: vem o semestre corrente");
  win.VPE.abrir(p5.ID_PEDIDO); await t.assentar(200);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(300);
  const per = doc.querySelector("#vpeMCampos [data-k='periodo']");
  b.igual(per.value, ab[1], "Semestre: " + ab[1]);
  b.ok(/semestre corrente/.test(per.parentNode.textContent), "com a origem à vista");

  b.fluxo("1. o aviso aparece junto dos botões e destaca o campo");
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(100);
  const err = doc.getElementById("vpeMErro");
  b.ok(err && /conferiu/.test(err.textContent) && err.nextElementSibling && err.nextElementSibling.id === "vpeMAcoes", "aviso em vermelho logo acima dos botões", err && err.textContent);
  b.ok(/dc2626/.test(doc.getElementById("vpeMConferi").parentNode.style.outline || "") || /rgb\(220, 38, 38\)/.test(doc.getElementById("vpeMConferi").parentNode.style.outline || ""), "a caixinha 'Conferi' fica destacada", doc.getElementById("vpeMConferi").parentNode.style.outline);
  dump(process.env.VPE_HTML2);
  per.value = ""; t.marcar("#vpeMConferi", true);
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(800);
  const err2 = doc.getElementById("vpeMErro");
  b.ok(err2 && /semestre|Faltam dados/i.test(err2.textContent), "sem semestre: o aviso diz o que falta", err2 && err2.textContent);
  b.ok(/dc2626|220, 38, 38/.test(per.style.outline || ""), "e o campo Semestre fica destacado", per.style.outline);
  b.resumo();
  process.exit(process.exitCode || 0);
})();
