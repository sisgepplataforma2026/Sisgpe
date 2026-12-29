/**
 * RELAÇÃO DE GRATUIDADES DA ESCOLA (10/12/2026) — backend real (gas.js), caixa e IA simuladas (vpe-simulador).
 *
 * Prova: a relação é lida uma vez (reabrir não chama a IA de novo); a base só dá pista (sindicalizado é decisão da
 * Secretaria, inclusive para quem a base diz que não é filiado); a legenda "Não vai fazer" desmarca a linha; as regras
 * (percentual, ordem do filho, teto de 3) valem por linha; criar a solicitação NÃO emite nem envia; a idade não é
 * gravada; a emissão não envia; o envio é UM e-mail na conversa da escola, com todos os PDFs dos Sim e a orientação
 * dos Não no texto; o pedido fecha; nada se repete.
 * NÃO prova: leitura real de foto pela IA, o PDF de verdade, a entrega do e-mail, a aparência.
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
shA.appendRow(["11144477735", "ADRIANA FONSECA DE OLIVEIRA COSTA", "SIM", "adriana@exemplo.com", "27999990001", "COLEGIO ALFA"]);
shA.appendRow(["52998224725", "MARCOS AUGUSTO MARTINS CARDOSO", "SIM", "marcos@exemplo.com", "27999990002", "COLEGIO ALFA"]);
shA.appendRow(["39053344705", "URSULA SOUTO RODRIGUES COITÉ", "NAO", "", "", "COLEGIO ALFA"]);
shA.appendRow(["15350946056", "JOANA PRATES LIMA", "SIM", "", "", "COLEGIO ALFA"]);
const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread, base } = SIM;

const L = (aluno, colaborador, serie, ensino, legenda, unidade) =>
  ({ unidade: unidade || "JP", aluno, colaborador, tipo: "AA", serie, ensino, legenda: legenda || "" });
EXTRACOES.REL = {
  titulo: "Relatório de Gratuidades - Ano Letivo 2027", ano_letivo: "2027",
  legenda: [{ cor: "cinza claro", significado: "Aluno novo" }, { cor: "cinza escuro", significado: "Não vai fazer" }],
  linhas: [
    L("Felipe Oliveira Costa", "Adriana Fonseca de Oliveira Costa", "6º", "Fund"),
    L("Augusto Franklin Martins Cardoso", "Marcos Augusto Martins Cardoso", "PV", "PV"),
    L("Eduardo Franklin Martins Cardoso", "Marcos Augusto Martins Cardoso", "9º", "Fund"),
    L("Inácio de Assis Silva", "Daniela Silva Fontes de Assis", "7º", "Fund", "Aluno novo", "VV"),
    L("Miguel Souto Coité", "Ursula Souto Rodrigues Coité", "V", "Inf"),
    L("Pedro Souto Coité", "Ursula Souto Rodrigues Coité", "5º", "Fund", "Não vai fazer"),
    L("Kid Um Lima", "Joana Prates Lima", "1º", "Fund"), L("Kid Dois Lima", "Joana Prates Lima", "2º", "Fund"),
    L("Kid Três Lima", "Joana Prates Lima", "3º", "Fund"), L("Kid Quatro Lima", "Joana Prates Lima", "4º", "Fund")
  ]
};
novaThread("Relação de gratuidades 2027", "escola@exemplo.com", "Segue a relação de gratuidades 2027 para o voucher de bolsa. CASO:REL", [SIM.pdf("relacao.pdf")]);
SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
const ped = () => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "escola@exemplo.com");
const ID = ped() && ped().ID_PEDIDO;
const por = (res, nome) => res.linhas.find(x => x.aluno.indexOf(nome) === 0);
const sol = prot => g.buscarSolicitacaoPorProtocolo_(prot).registro;

b.fluxo("RELAÇÃO DA ESCOLA · leitura");
b.passo("1. Abrir");
b.ok(!!ID, "o pedido da escola existe na caixa");
const iaAntes = SIM.chamadasIA.length;
const a1 = g.voucherRelacaoAbrir(ID, {}, TOKEN);
b.ok(a1.ok, "abre e lê a relação", a1.mensagem);
b.igual(a1.linhas.length, 10, "10 linhas lidas");
b.igual(SIM.chamadasIA.length, iaAntes + 1, "a IA foi chamada uma vez");
b.ok(SIM.chamadasIA[SIM.chamadasIA.length - 1].anexos >= 1, "o PDF da escola foi enviado à IA como anexo");
b.igual(a1.cabecalho.regime, "ANUAL", "ano letivo → regime ANUAL");
b.igual(a1.cabecalho.periodo, "2027/1", "período 2027/1 (janela anual cobre o ano)");
b.igual(a1.remetente, "escola@exemplo.com", "o e-mail da resposta é o da escola que pediu");
b.igual(por(a1, "Felipe").modalidade, "ENSINO_FUNDAMENTAL", "Fund → ensino fundamental");
b.igual(por(a1, "Augusto").modalidade, "PRE_VESTIBULAR", "PV → pré-vestibular");
b.igual(por(a1, "Miguel").modalidade, "EDUCACAO_INFANTIL", "Inf → educação infantil");
b.igual([por(a1, "Augusto").ordemFilho, por(a1, "Eduardo").ordemFilho], ["1", "2"], "a ordem do filho segue a lista, por colaborador");
b.igual(a1.linhas.every(x => x.sind === ""), true, "NINGUÉM vem marcado como sindicalizado (decisão é da Secretaria)");
b.igual(por(a1, "Felipe").cpf, "11144477735", "CPF do colaborador achado na base");
b.ok(/base de associados/.test(por(a1, "Felipe").origemCpf), "e a origem do CPF aparece", por(a1, "Felipe").origemCpf);
b.igual(por(a1, "Inácio").cpf, "", "quem não está na base fica sem CPF");
b.igual(por(a1, "Pedro").incluir, false, "a legenda \"Não vai fazer\" desmarca a linha");
b.igual(por(a1, "Inácio").incluir, true, "\"Aluno novo\" não desmarca");
b.igual(por(a1, "Miguel").candidatos[0].filiado, false, "a base diz que a Ursula não é filiada (só pista)");

b.passo("2. Reabrir não chama a IA de novo");
const a2 = g.voucherRelacaoAbrir(ID, {}, TOKEN);
b.ok(a2.ok && a2.reaberta && a2.linhas.length === 10, "reabre o que estava salvo");
b.igual(SIM.chamadasIA.length, iaAntes + 1, "nenhuma chamada nova à IA");

b.fluxo("RELAÇÃO DA ESCOLA · decisão e regras");
b.passo("3. Marcar Sim/Não e conferir");
const id = n => por(a1, n).id;
const edic = [
  { id: id("Felipe"), sind: "SIM" }, { id: id("Augusto"), sind: "SIM" }, { id: id("Eduardo"), sind: "SIM" },
  { id: id("Inácio"), sind: "NAO" },
  { id: id("Miguel"), sind: "SIM" },    // a base diz que não é filiada: a Secretaria decide que é
  { id: id("Kid Um"), sind: "SIM" }, { id: id("Kid Dois"), sind: "SIM" }, { id: id("Kid Três"), sind: "SIM" }, { id: id("Kid Quatro"), sind: "SIM" }
];
const c1 = g.voucherRelacaoConferir(ID, edic, a1.cabecalho, null, TOKEN);
b.ok(c1.ok, "confere", c1.mensagem);
const rg = n => c1.regras[id(n)];
b.igual(rg("Felipe").percentual, 100, "Felipe: 100% (1º dependente, ensino básico)");
b.igual(rg("Felipe").bloqueia, false, "Felipe não tem bloqueio");
b.igual(rg("Eduardo").percentual, 100, "2º dependente: 100%");
b.igual(rg("Kid Três").percentual, 60, "3º dependente: 60%");
b.igual(rg("Kid Quatro").bloqueia, true, "o 4º dependente é recusado");
b.ok(c1.regras[id("Kid Um")].linhas.some(x => /máximo é 3|3º/.test(x.texto)) || rg("Kid Um").bloqueia, "e o teto de 3 aparece na regra");
b.igual(c1.regras[id("Inácio")].naoSeAplica, true, "o Não não passa por regra de voucher");
b.igual(c1.resumo.sim, 8, "contagem: 8 Sim"); b.igual(c1.resumo.nao, 1, "1 Não"); b.igual(c1.resumo.fora, 1, "1 fora (Pedro)");
b.igual(por(c1, "Miguel").sind, "SIM", "a decisão da Secretaria vale, mesmo contra a pista da base");

b.passo("4. Quem não tem como emitir não trava os outros: Kids 3 e 4 ficam de fora");
const edic2 = edic.concat([{ id: id("Kid Quatro"), incluir: false }]);

b.fluxo("RELAÇÃO DA ESCOLA · criar (prévia) sem emitir nem enviar");
b.passo("5. Criar as solicitações");
const outAntes = amb.outbox.length, filaAntes = g.vpeLinhas_(SIM.aba("Saida")).length;
const cr = g.voucherRelacaoCriar(ID, edic2, a1.cabecalho, null, TOKEN);
b.ok(cr.ok, "criou", cr.mensagem);
const feitos = cr.resultados.filter(x => x.ok);
b.igual(feitos.length, 7, "7 solicitações criadas (Felipe, Augusto, Eduardo, Miguel e os 3 primeiros da Joana)", JSON.stringify(cr.resultados.filter(x => !x.ok)));
const fel = por(cr, "Felipe");
b.ok(!!fel.protocolo, "a linha guarda o protocolo");
const sFel = sol(fel.protocolo);
b.igual(String(sFel.PERCENTUAL_APLICADO), "100", "percentual gravado pela convenção");
b.igual(String(sFel.TIPO_BENEFICIARIO), "FILHO", "o aluno é dependente (FILHO)");
b.igual(String(sFel.NOME_BENEFICIARIO), "Felipe Oliveira Costa", "o nome do aluno");
b.igual(String(sFel.EMAIL), "escola@exemplo.com", "e-mail da solicitação = o da escola");
b.igual(String(sFel.IDADE_BENEFICIARIO || ""), "", "a idade estimada NÃO foi gravada");
b.ok(/não traz data de nascimento/.test(String(sFel.OBSERVACOES)), "a observação explica de onde veio o dado");
b.ok(String(sFel.STATUS_SOLICITACAO).toUpperCase() !== "EMITIDO", "nada foi emitido");
b.igual(g.vpeLinhas_(SIM.aba("Saida")).length, filaAntes, "nada na fila de envio");
b.igual(amb.outbox.length, outAntes, "nenhum e-mail saiu");
b.igual(por(cr, "Inácio").protocolo, "", "o Não não vira solicitação");
const cr2 = g.voucherRelacaoCriar(ID, edic2, a1.cabecalho, null, TOKEN);
b.igual(cr2.resultados.length, 0, "criar de novo não duplica nada");

b.passo("6. Prévia de uma linha");
const pv = g.voucherRelacaoPrevia(ID, fel.id, TOKEN);
b.ok(pv.ok && pv.html && pv.html.length > 200, "devolve o HTML do certificado", pv.mensagem);
b.ok(!g.voucherLinhaEmitido_(fel.protocolo), "e continua sem emitir");

b.fluxo("RELAÇÃO DA ESCOLA · texto, emissão e UM e-mail à escola");
b.passo("7. Texto do e-mail");
const tx = g.voucherRelacaoTexto(ID, TOKEN);
b.ok(tx.ok, "texto montado", tx.mensagem);
b.igual(tx.para, "escola@exemplo.com", "vai para a escola que pediu");
b.ok(/^(Bom dia|Boa tarde|Boa noite)!/.test(tx.texto), "saudação pelo horário");
b.ok(/ano letivo de 2027/.test(tx.texto), "período do pedido: ano letivo de 2027");
b.ok(/Felipe Oliveira Costa \(colaborador: Adriana Fonseca de Oliveira Costa\) — 100%/.test(tx.texto), "lista o aluno, o colaborador e o percentual");
b.ok(/Inácio de Assis Silva/.test(tx.texto) && /Daniela Silva Fontes de Assis/.test(tx.texto), "o Não aparece na orientação presencial");
b.ok(/15 dias úteis/.test(tx.texto), "com o prazo de 15 dias úteis");
b.ok(tx.texto.indexOf(g.VPE_ASSINATURA) > -1, "assinatura padrão da Secretaria");
b.ok(!/Pedro Souto/.test(tx.texto), "quem ficou de fora não aparece");

b.passo("8. Não envia sem emitir");
const e0 = g.voucherRelacaoEnviar(ID, tx.texto, TOKEN);
b.igual(e0.ok, false, "recusa", e0.mensagem);
b.ok(/sem emitir/.test(e0.mensagem), "diz que faltam vouchers sem emitir");

b.passo("9. Emitir (lotes) — não envia");
const em = g.voucherRelacaoEmitir(ID, null, TOKEN);
b.ok(em.ok && em.resultados.filter(x => x.ok).length === 7, "emitiu os 7", em.mensagem);
b.ok(!!g.voucherLinhaEmitido_(fel.protocolo), "o certificado do Felipe está emitido");
b.igual(g.vpeLinhas_(SIM.aba("Saida")).length, filaAntes, "emitir não manda e-mail");

b.passo("10. Enviar à escola");
const semDecisao = g.voucherRelacaoConferir(ID, [{ id: id("Inácio"), sind: "" }], a1.cabecalho, null, TOKEN);
const bloq = g.voucherRelacaoEnviar(ID, tx.texto, TOKEN);
b.igual(bloq.ok, false, "com uma linha sem Sim/Não, não envia", bloq.mensagem);
g.voucherRelacaoConferir(ID, [{ id: id("Inácio"), sind: "NAO" }], a1.cabecalho, null, TOKEN);
const tx2 = g.voucherRelacaoTexto(ID, TOKEN);
const en = g.voucherRelacaoEnviar(ID, tx2.texto, TOKEN);
b.ok(en.ok, "envia", en.mensagem);
b.igual(en.enviados, 7, "7 certificados"); b.igual(en.orientados, 1, "1 colaborador orientado"); b.igual(en.partes, 1, "num e-mail só");
const fila = g.vpeLinhas_(SIM.aba("Saida"));
b.igual(fila.length, filaAntes + 1, "UMA entrada na fila de envio");
const saida = fila[fila.length - 1];
b.igual(String(saida.THREAD_ID), String(ped().THREAD_ID), "na conversa do pedido da escola");
b.igual(String(saida.ANEXOS_FILE_IDS).split(",").filter(String).length, 7, "com os 7 PDFs anexados");
b.ok(/Inácio de Assis Silva/.test(String(saida.HTML)) && /Felipe Oliveira Costa/.test(String(saida.HTML)), "o texto leva os Sim e o Não");
b.igual(ped().ESTADO, "CONCLUIDO", "o pedido fecha");
b.igual(ped().ACAO, "RELACAO_ESCOLA_NA_FILA", "com a ação registrada");
const lin = g.voucherRelacaoAbrir; // (a tela não reabre pedido concluído)
b.igual(g.voucherRelacaoAbrir(ID, {}, TOKEN).ok, false, "pedido concluído não reabre");
b.igual(g.voucherRelacaoEnviar(ID, tx2.texto, TOKEN).ok, false, "e não envia duas vezes");
const abaRel = g.vreLinhasDoPedido_(ID);
b.igual(abaRel.filter(x => x.ESTADO === "ENVIADO").length, 7, "7 linhas ENVIADO");
b.igual(abaRel.filter(x => x.ESTADO === "ORIENTADO").length, 1, "1 linha ORIENTADO");

b.fluxo("RELAÇÃO DA ESCOLA · segurança");
b.igual(g.voucherRelacaoAbrir(ID, {}, "token-invalido").ok, false, "token inválido não abre");
b.igual(g.voucherRelacaoEnviar(ID, "x".repeat(40), "token-invalido").ok, false, "token inválido não envia");

b.resumo();
