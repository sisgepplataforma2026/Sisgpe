/**
 * t377 — emitiu, saem da Entrada os outros pedidos da mesma pessoa (caso real do Rodrigo, 18/12/2026: o mesmo pedido em
 * dois e-mails, de dois endereços). Usuário: "Se o voucher for emitido ele deve sair da caixa de entrada"; "Ele deve sair,
 * toda a solicitação com o nome e email dele". Prova: pelo CPF, pelo e-mail e pelo nome; nada é enviado; o pedido de OUTRO
 * dependente ainda sem certificado fica; outra pessoa fica; a varredura do envio fecha o que chegou depois.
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
  const abre = (caso, cpf, nome, email, extra) => {
    shA.appendRow([cpf, nome, "SIM", email, "27999990001", "COLEGIO ALFA"]);
    EXTRACOES[caso] = base(Object.assign({ titular: { nome: nome, cpf: cpf }, curso: "Educação Física", area: "HUMANAS",
      anexos: [CC(nome, cpf, b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, nome, cpf)] }, extra || {}));
    novaThread("Voucher " + caso, email, "Voucher Educação Física 2027/1. CASO:" + caso, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
    SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
    return g.vpeLinhas_().find(r => (r.DADOS_JSON || "").indexOf(caso) > -1 || r.ASSUNTO === "Voucher " + caso);
  };
  const por = id => g.vpeLinhas_().find(r => r.ID_PEDIDO === id);
  const p1 = abre("R1", "11144477735", "RODRIGO EXEMPLO COIMBRA", "rodrigo@uvv.exemplo");
  const p2 = abre("R2", "11144477735", "RODRIGO EXEMPLO COIMBRA", "rodrigo.pessoal@exemplo.com");      // mesmo CPF, outro e-mail
  const p3 = abre("R3", "", "RODRIGO EXEMPLO COIMBRA", "rodrigo.pessoal@exemplo.com", { titular: { nome: "RODRIGO EXEMPLO COIMBRA", cpf: "" } }); // sem CPF lido
  const p4 = abre("R4", "11144477735", "RODRIGO EXEMPLO COIMBRA", "rodrigo@uvv.exemplo",
    { beneficiario: { tipo: "FILHO", nome: "MARIA EXEMPLO COIMBRA" }, curso: "3º ano", modalidade: "ENSINO_FUNDAMENTAL" });   // outra pessoa da família
  const p5 = abre("OUT", "52998224725", "ANA OUTRA PESSOA", "ana@exemplo.com");
  b.ok([p1, p2, p3, p4, p5].every(Boolean), "os 5 pedidos entraram", [p1, p2, p3, p4, p5].map(x => x && x.ESTADO).join(","));
  const abertos0 = [p1, p2, p3, p4, p5].map(x => por(x.ID_PEDIDO).ESTADO);
  b.ok(abertos0.every(e => /PRONTO|FALTA_DOC|NAO_ENCONTRADO|PRECISA_VOCE/.test(e)), "todos abertos na Entrada", abertos0.join(","));

  b.fluxo("emite o do Rodrigo: os outros pedidos dele saem da Entrada, sem mandar nada");
  const s0 = saidas().length, o0 = amb.outbox.length;
  const r = g.voucherPedidosSalvarAprovar(p1.ID_PEDIDO, {}, { forcar: true, justificativa: "conferido" }, TOKEN);
  b.ok(r.ok, "certificado gerado", r.mensagem);
  b.igual(por(p1.ID_PEDIDO).ESTADO, "EMITIDO", "o emitido vai para Emitidos");
  const e2 = por(p2.ID_PEDIDO), e3 = por(p3.ID_PEDIDO);
  b.ok(e2.ESTADO === "CONCLUIDO" && e2.ACAO === "ATENDIDO_JUNTO" && e2.PROTOCOLO === r.protocolo, "o do outro e-mail (mesmo CPF) sai, com o protocolo", e2.ESTADO + "/" + e2.ACAO + "/" + e2.PROTOCOLO);
  b.ok(e3.ESTADO === "CONCLUIDO" && e3.ACAO === "ATENDIDO_JUNTO", "o sem CPF (mesmo nome e e-mail) também sai", e3.ESTADO + "/" + e3.ACAO);
  b.ok(por(p4.ID_PEDIDO).ESTADO !== "CONCLUIDO", "o da filha (outro beneficiário, sem certificado) fica", por(p4.ID_PEDIDO).ESTADO);
  b.ok(por(p5.ID_PEDIDO).ESTADO !== "CONCLUIDO", "outra pessoa fica", por(p5.ID_PEDIDO).ESTADO);
  b.igual(saidas().length - s0 + amb.outbox.length - o0, 0, "nenhum e-mail saiu");
  b.ok(JSON.stringify(g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheets().map(sh => sh.getName())).length > 0 &&
    g.vpeLinhas_().length >= 5, "nada foi apagado (as linhas continuam na planilha)");

  b.fluxo("chegou mais um e-mail dele depois: já na leitura sai (22/12/2026: a bolsa está na Gestão, não precisa nem aparecer)");
  SIM.datarAgora();
  const p6 = abre("R6", "11144477735", "RODRIGO EXEMPLO COIMBRA", "rodrigo@uvv.exemplo");
  g.voucherPedidosConcluirEnviados(TOKEN);
  b.igual(por(p6.ID_PEDIDO).ESTADO, "CONCLUIDO", "saiu, sem ninguém abrir");
  /* 22/12/2026, 20h51: "Se o nome da pessoa estiver no gestão de bolsa, ele não deve nem aparecer" — o Rodrigo tem bolsa neste
     semestre, então o pedido dele para a filha também sai na varredura (a fechadura do envio, acima, não olha a Gestão). */
  b.ok(/^CONCLUIDO$/.test(por(p4.ID_PEDIDO).ESTADO) && por(p4.ID_PEDIDO).ACAO === "JA_EMITIDO", "o da filha também sai (a pessoa está na Gestão de bolsas)", por(p4.ID_PEDIDO).ESTADO + "/" + por(p4.ID_PEDIDO).ACAO);
  b.ok(por(p5.ID_PEDIDO).ESTADO !== "CONCLUIDO", "a outra pessoa continua");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
