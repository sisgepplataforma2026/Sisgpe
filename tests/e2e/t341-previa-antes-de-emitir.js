/**
 * PEDIDOS POR E-MAIL · PRÉVIA ANTES DE EMITIR + REGRAS DE DEPENDENTES (opção A, 09/12/2026).
 *
 * Backend real (gas.js). Prova: a prévia cria a solicitação aprovada mas NÃO emite nem envia; ver a prévia
 * de novo com dado corrigido edita a MESMA solicitação (percentual recalculado pela convenção); o
 * Emitir e enviar retoma pelo protocolo e emite um voucher só; as regras ao vivo recusam o 4º dependente,
 * idade acima de 24 e ordem acima de 3, e mostram o percentual e a contagem de dependentes.
 * NÃO prova: o PDF de verdade, a entrega do e-mail, a aparência da prévia.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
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
const { EXTRACOES, novaThread, CC, RG, base } = SIM;
EXTRACOES.ANA = base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" },
  anexos: [CC("ANA MARIA SOUZA", "11144477735", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "ANA MARIA SOUZA", "11144477735")] });
novaThread("Voucher", "ana@exemplo.com", "Voucher Pedagogia 2027/1. CASO:ANA", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
const ped = () => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "ana@exemplo.com");
const camposDe = () => { const d = g.voucherPedidosDetalhe(ped().ID_PEDIDO, TOKEN), c = {};
  Object.keys(d.campos).forEach(k => { c[k] = d.campos[k].valor; }); return c; };
const sol = prot => g.buscarSolicitacaoPorProtocolo_(prot).registro;

b.fluxo("PRÉVIA · cria a solicitação, não emite nem envia");
b.passo("1. Ver prévia");
const out0 = amb.outbox.length, fila0 = g.vpeLinhas_(SIM.aba("Saida")).length;
const c1 = camposDe();
const r1 = g.voucherPedidosPrevia(ped().ID_PEDIDO, c1, {}, TOKEN);
b.ok(r1.ok && r1.protocolo && r1.html && r1.html.length > 200, "devolve o protocolo e o HTML do certificado", r1.mensagem);
b.igual(ped().PROTOCOLO, r1.protocolo, "o protocolo fica gravado no pedido (a retomada depende disso)");
b.igual(ped().ESTADO === "EMITIDO" || ped().ESTADO === "CONCLUIDO", false, "o pedido NÃO virou emitido nem concluído", ped().ESTADO);
const s1 = sol(r1.protocolo);
b.ok(String(s1.STATUS_SOLICITACAO).toUpperCase() !== "EMITIDO", "a solicitação existe e não está emitida", s1.STATUS_SOLICITACAO);
b.ok(!g.voucherLinhaEmitido_(r1.protocolo), "nenhum voucher foi emitido");
b.igual(g.vpeLinhas_(SIM.aba("Saida")).length, fila0, "nada na fila de envio");
b.igual(amb.outbox.length, out0, "nenhum e-mail saiu");
b.igual(String(s1.PERCENTUAL_APLICADO), "70", "percentual de Humanas pela convenção (70)");

b.passo("2. Corrigir dados e ver a prévia de novo: a MESMA solicitação é editada");
const c2 = Object.assign({}, c1, { area: "SAUDE", curso: "Enfermagem" });
const r2 = g.voucherPedidosPrevia(ped().ID_PEDIDO, c2, {}, TOKEN);
b.ok(r2.ok, "a segunda prévia sai", r2.mensagem);
b.igual(r2.protocolo, r1.protocolo, "o mesmo protocolo (não criou outra solicitação)");
const s2 = sol(r1.protocolo);
b.igual(String(s2.CURSO), "Enfermagem", "o curso corrigido foi gravado na solicitação");
b.igual(String(s2.PERCENTUAL_APLICADO), "50", "o percentual foi recalculado pela convenção (Saúde = 50)");
b.ok(/50/.test(String(r2.html)) , "e a prévia mostra o percentual novo");

b.fluxo("PRÉVIA · Emitir e enviar retoma pelo protocolo");
b.passo("3. Emitir e enviar");
const r3 = g.voucherPedidosValidarEnviar(ped().ID_PEDIDO, c2, {}, TOKEN);
b.ok(r3.ok, "emitiu e enviou", r3.mensagem);
b.igual(ped().PROTOCOLO, r1.protocolo, "continua o mesmo protocolo");
b.igual(ped().ESTADO, "CONCLUIDO", "o pedido fecha sozinho");
b.ok(g.voucherLinhaEmitido_(r1.protocolo), "um voucher emitido para o protocolo");
const nSol = g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName(g.VOUCHER_ABA_SOLICITACOES).getLastRow() - 1;
b.igual(nSol, 1, "e uma solicitação só na planilha");

b.fluxo("REGRAS AO VIVO · dependentes");
b.passo("4. Titular: percentual e período livre");
const cT = { cpf: "52998224725", nome: "Joana Prado", modalidade: "GRADUACAO", area: "HUMANAS", curso: "Letras", regime: "SEMESTRAL",
  periodo: "2027/1", tipoBeneficiario: "TITULAR" };
const rg = (c) => g.voucherPedidosRegras(ped().ID_PEDIDO, c, TOKEN);
let R = rg(cT);
b.ok(R.ok && R.linhas.some(l => l.tipo === "ok" && /Percentual 70%/.test(l.texto)), "mostra o percentual pela convenção", JSON.stringify(R.linhas));
b.ok(!R.linhas.some(l => l.tipo === "erro"), "sem recusa");

b.passo("5. Filho: idade, ordem e teto de três dependentes");
const cF = Object.assign({}, cT, { tipoBeneficiario: "FILHO", nomeBeneficiario: "Pedro Prado", ordemFilho: "2", dataNascimento: "" , idade: "19" });
R = rg(cF);
b.ok(R.linhas.some(l => /Idade do beneficiário: 19/.test(l.texto)) && R.linhas.some(l => /Dependentes com bolsa neste período: 0 de 3/.test(l.texto)), "idade 19 e 0 de 3 dependentes", JSON.stringify(R.linhas));
R = rg(Object.assign({}, cF, { idade: "25" }));
b.ok(R.linhas.some(l => l.tipo === "erro"), "idade 25: recusa pela convenção", JSON.stringify(R.linhas));
R = rg(Object.assign({}, cF, { idade: "24" }));
b.ok(!R.linhas.some(l => l.tipo === "erro"), "idade 24 passa (até 24 inclui 24)", JSON.stringify(R.linhas));
R = rg(Object.assign({}, cF, { ordemFilho: "4", modalidade: "ENSINO_FUNDAMENTAL" }));
b.ok(R.linhas.some(l => l.tipo === "erro" && /3º/.test(l.texto)), "4º filho: a convenção só prevê até o 3º", JSON.stringify(R.linhas));
["Ana Prado", "Bia Prado", "Caio Prado"].forEach((n, i) => {
  const cr = g.voucherCriarSolicitacao({ situacaoSindical: "ASSOCIADO", cpf: "52998224725", nome: "Joana Prado", email: "joana@exemplo.com",
    escola: "ESCOLA BETA", instituicao: "FACULDADE X", modalidade: "GRADUACAO", area: "HUMANAS", curso: "Letras " + i, regime: "SEMESTRAL",
    periodo: "2027/1", tipoBeneficiario: "FILHO", beneficiario: n, ordemFilho: String(i + 1), idade: 20, idadeBeneficiario: 20,
    percentual: 70, aprovar: true }, TOKEN);
  b.ok(cr.ok, "dependente " + n + " criado para o teste", cr.mensagem);
});
R = rg(cF);
b.ok(R.linhas.some(l => l.tipo === "erro" && /já tem 3 dependentes/.test(l.texto) && /máximo é 3/.test(l.texto)), "o 4º dependente é recusado: já tem 3", JSON.stringify(R.linhas));
R = rg(Object.assign({}, cF, { nomeBeneficiario: "Ana Prado", curso: "Letras 0" }));
b.ok(R.linhas.some(l => l.tipo === "erro" && /Já existe voucher/.test(l.texto)), "quem já tem bolsa neste curso e período: duplicidade com o protocolo", JSON.stringify(R.linhas));

b.passo("6. Enteado e sessão");
R = rg(Object.assign({}, cT, { tipoBeneficiario: "ENTEADO", nomeBeneficiario: "Lia", ordemFilho: "1", idade: "10", modalidade: "ENSINO_FUNDAMENTAL" }));
b.ok(R.linhas.some(l => l.tipo === "aviso" && /Imposto de Renda/.test(l.texto)), "enteado: pede para conferir o IR", JSON.stringify(R.linhas));
b.ok(!g.voucherPedidosRegras(ped().ID_PEDIDO, cT, "token-invalido").ok, "sem sessão válida, recusa");
b.ok(!g.voucherPedidosPrevia(ped().ID_PEDIDO, cT, {}, "token-invalido").ok, "a prévia também recusa sem sessão");
b.resumo();
