/**
 * t376 — percentual alterado à mão na conferência (caso real do Rodrigo, 18/12/2026): "quando alterar ele deve aceitar e
 * ajustar e salvar sempre". Sem motivo escrito, o Salvar e aprovar NÃO trava: grava o percentual alterado e registra que
 * foi na conferência. E "Edução Física" (erro de digitação) é Humanas = 70%, não Engenharia.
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
  b.fluxo("a área: Educação Física com erro de digitação continua Humanas (70%)");
  ["Edução Física (licenciatura)", "Ed. Física", "Educ. Física", "Educação Física"].forEach(c =>
    b.igual(g.voucherAreaDoCurso_(c).area, "HUMANAS", c));
  b.igual(g.voucherAreaDoCurso_("Física (bacharelado)").area, "ENGENHARIA", "Física sozinha continua Engenharia");

  const p = pedido("ROD", "11144477735", "RODRIGO EXEMPLO COIMBRA", "rodrigo@exemplo.com",
    { curso: "Edução Física (licenciatura)", modalidade: "GRADUACAO", area: "SAUDE", periodo: "2027/1", instituicao_ensino: "" });
  b.ok(!!p, "o pedido entrou", p && p.ESTADO);
  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  const t = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  win.VPE.abrir(p.ID_PEDIDO); await t.assentar(200);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(300);
  b.igual(doc.querySelector("#vpeMCampos [data-k='area']").value, "HUMANAS", "a regra do sistema põe Humanas (a IA tinha dito Saúde)");
  b.igual(doc.querySelector("#vpeMCampos [data-k='instituicao']").value, "COLEGIO ALFA LTDA", "sem instituição no e-mail: vem a escola onde o associado trabalha");
  b.ok(/onde o associado trabalha/.test(doc.querySelector("#vpeMCampos [data-k='instituicao']").parentNode.textContent), "com a origem à vista");
  b.ok(/própria associado|próprio associado/.test(doc.getElementById("vpeMBenTit").textContent), "titular: 'Bolsa para o próprio associado'", doc.getElementById("vpeMBenTit").textContent);

  b.fluxo("altera o percentual e NÃO escreve o motivo: salva assim mesmo");
  t.clicar("[data-vpe='alterarPct']"); await t.assentar(100);
  b.ok(/Motivo \(opcional\)/.test(doc.getElementById("vpeMPctMan").textContent), "o motivo aparece como opcional");
  const iv = doc.getElementById("vpeMPctValor"); iv.value = "65"; iv.dispatchEvent(new win.Event("input", { bubbles: true }));
  t.marcar("#vpeMConferi", true);
  const avisos = []; const toastOrig = win.toast; win.toast = (m, tp) => { avisos.push(m); if (toastOrig) toastOrig(m, tp); };
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(1200);
  b.ok(!avisos.some(m => /motivo/i.test(m)), "não pede o motivo", avisos.join(" | "));
  const its = g.voucherJaEmitidosDoCpf("11144477735", TOKEN).itens;
  b.igual(its.length, 1, "o certificado foi gerado");
  const reg = its[0] && g.buscarSolicitacaoPorProtocolo_(its[0].protocolo).registro;
  b.ok(reg && Number(String(reg.PERCENTUAL_APLICADO).replace("%", "")) === 65, "com o percentual alterado (65%)",
    reg && reg.PERCENTUAL_APLICADO);
  const hist = JSON.stringify(g.voucherHistoricoLinhas_ ? g.voucherHistoricoLinhas_() : []) + JSON.stringify(g.vpeLinhas_());
  b.ok(/alterado na confer/i.test(hist), "fica registrado que foi alterado na conferência");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
