/**
 * INCLUIR A RELAÇÃO DA ESCOLA DIRETO NA TELA (10/12/2026) — backend real (gas.js), IA simulada.
 *
 * Prova: a relação nasce numa aba PRÓPRIA (a limpeza da leitura de e-mails não a apaga); o anexo vai para a pasta de
 * documentos e a IA o recebe; o texto colado também entra; o fluxo (ler → Sim/Não → criar → emitir) é o mesmo da relação
 * por e-mail; o envio é UM e-mail NOVO pela Secretaria (não há conversa para responder), com todos os PDFs dos Sim; nada
 * vai à fila de respostas do leitor; pedido fecha; não envia duas vezes. Também: e-mail inválido e relação vazia são
 * recusados, e token inválido não inclui nem lê.
 * NÃO prova: o leitor da Secretaria de verdade (aqui é simulado), a leitura real da foto, a entrega, a aparência.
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
const SIM = require("./vpe-simulador").instalar(g, amb);
SIM.EXTRACOES.MAN = {
  titulo: "Relatório de Gratuidades - Ano Letivo 2027", ano_letivo: "2027", legenda: [],
  linhas: [
    { unidade: "JP", aluno: "Felipe Oliveira Costa", colaborador: "Adriana Fonseca de Oliveira Costa", tipo: "AA", serie: "6º", ensino: "Fund", legenda: "" },
    { unidade: "VV", aluno: "Inácio de Assis Silva", colaborador: "Daniela Silva Fontes de Assis", tipo: "AA", serie: "7º", ensino: "Fund", legenda: "" }
  ]
};
/* O leitor da Secretaria, simulado: guarda o que seria enviado. */
const enviados = [];
g.envioViaSecretariaDisponivel_ = () => true;
g.envioPelaSecretaria_ = (opcoes, corpoTexto) => {
  g.vpeChecarDestinoAmbiente_(String(opcoes.to));
  enviados.push({ para: opcoes.to, assunto: opcoes.subject, html: opcoes.htmlBody, anexos: (opcoes.attachments || []).length, texto: corpoTexto });
  return {};
};

const b64 = Buffer.from("%PDF-1.4 relacao de teste CASO:MAN").toString("base64");
const filaAntes = g.vpeLinhas_(SIM.aba("Saida")).length;

b.fluxo("INCLUIR RELAÇÃO · entrada");
b.passo("1. Recusas");
b.igual(g.voucherRelacaoIncluir({ email: "isto-nao-e-email", base64: b64, mime: "application/pdf", nomeArquivo: "r.pdf" }, TOKEN).ok, false, "e-mail inválido é recusado");
b.igual(g.voucherRelacaoIncluir({ email: "escola@exemplo.com" }, TOKEN).ok, false, "sem arquivo e sem texto é recusado");
b.igual(g.voucherRelacaoIncluir({ email: "escola@exemplo.com", base64: b64, mime: "application/pdf", nomeArquivo: "r.pdf" }, "token-invalido").ok, false, "token inválido não inclui");

b.passo("2. Incluir");
const inc = g.voucherRelacaoIncluir({ email: "escola@exemplo.com", escola: "Colégio Alfa", base64: b64, mime: "application/pdf", nomeArquivo: "relacao.pdf" }, TOKEN);
b.ok(inc.ok && /^MAN_/.test(inc.id), "incluiu e devolveu o id do pedido", inc.mensagem);
const ID = inc.id;
b.igual(g.vpeLinhas_().some(r => r.ID_PEDIDO === ID), false, "NÃO entra na aba dos pedidos por e-mail (a limpeza da leitura não o apaga)");
const reg = g.vpeLinhaPor_(g.vreManualAba_(), "ID_PEDIDO", ID);
b.ok(!!reg, "está na aba própria"); b.igual(reg.REMETENTE_EMAIL, "escola@exemplo.com", "com o e-mail da escola");
const anexos = JSON.parse(reg.ANEXOS_JSON);
b.ok(anexos.length === 1 && anexos[0].manual && !!anexos[0].fileId, "o anexo foi guardado no Drive");
b.igual(g.vpeLimparForaDaPonte_(g.vpeAba_(), []), 0, "a limpeza de pedidos fora da ponte não toca nele");
b.ok(!!g.vpeLinhaPor_(g.vreManualAba_(), "ID_PEDIDO", ID).ANEXOS_JSON, "e ele continua inteiro");
b.igual(g.voucherRelacaoAbrir(ID, {}, "token-invalido").ok, false, "token inválido não abre");

b.fluxo("INCLUIR RELAÇÃO · ler, decidir, criar, emitir");
const ia0 = SIM.chamadasIA.length;
const a1 = g.voucherRelacaoAbrir(ID, { texto: "CASO:MAN" }, TOKEN);   // o marcador do simulador só é lido em texto
b.ok(a1.ok, "abre e lê", a1.mensagem);
b.igual(a1.linhas.length, 2, "2 linhas lidas");
b.igual(SIM.chamadasIA.length, ia0 + 1, "a IA foi chamada uma vez");
b.ok(SIM.chamadasIA[SIM.chamadasIA.length - 1].anexos >= 1, "o anexo guardado foi enviado à IA");
b.igual(a1.remetente, "escola@exemplo.com", "a resposta vai para o e-mail digitado");
b.igual(a1.cabecalho.escola, "Colégio Alfa", "a escola informada ao incluir vira o cabeçalho");
const por = n => a1.linhas.find(x => x.aluno.indexOf(n) === 0);
const edic = [{ id: por("Felipe").id, sind: "SIM" }, { id: por("Inácio").id, sind: "NAO" }];
const c1 = g.voucherRelacaoConferir(ID, edic, a1.cabecalho, null, TOKEN);
b.ok(c1.ok, "confere", c1.mensagem);
const cr = g.voucherRelacaoCriar(ID, edic, a1.cabecalho, null, TOKEN);
b.ok(cr.ok && cr.resultados.filter(x => x.ok).length === 1, "criou 1 solicitação (o Sim)", cr.mensagem);
b.igual(enviados.length, 0, "criar não envia");
const em = g.voucherRelacaoEmitir(ID, null, TOKEN);
b.ok(em.ok && em.resultados.filter(x => x.ok).length === 1, "emitiu", em.mensagem);
b.igual(enviados.length, 0, "emitir não envia");

b.fluxo("INCLUIR RELAÇÃO · e-mail NOVO pela Secretaria");
const tx = g.voucherRelacaoTexto(ID, TOKEN);
b.ok(tx.ok && tx.para === "escola@exemplo.com", "texto montado para a escola", tx.mensagem);
const en = g.voucherRelacaoEnviar(ID, tx.texto, TOKEN);
b.ok(en.ok, "envia", en.mensagem);
b.ok(/Secretaria/.test(en.mensagem), "a mensagem diz que saiu pela Secretaria");
b.igual(enviados.length, 1, "UM e-mail");
b.igual(enviados[0].para, "escola@exemplo.com", "para a escola");
b.igual(enviados[0].anexos, 1, "com o certificado do Sim em anexo");
b.ok(/Felipe Oliveira Costa/.test(enviados[0].html) && /Inácio de Assis Silva/.test(enviados[0].html), "o texto leva o Sim e a orientação do Não");
b.ok(/Vouchers de bolsa/.test(enviados[0].assunto), "com assunto próprio", enviados[0].assunto);
b.igual(g.vpeLinhas_(SIM.aba("Saida")).length, filaAntes, "nada vai para a fila de respostas do leitor");
const fim = g.vpeLinhaPor_(g.vreManualAba_(), "ID_PEDIDO", ID);
b.igual(fim.ESTADO, "CONCLUIDO", "o pedido fecha"); b.igual(fim.ACAO, "RELACAO_ESCOLA_ENVIADA", "com a ação registrada");
b.igual(g.voucherRelacaoEnviar(ID, tx.texto, TOKEN).ok, false, "não envia duas vezes");
b.igual(g.voucherRelacaoAbrir(ID, {}, TOKEN).ok, false, "concluído não reabre");

b.fluxo("INCLUIR RELAÇÃO · só texto colado");
const it = g.voucherRelacaoIncluir({ email: "outra@exemplo.com", texto: "Felipe Oliveira Costa; Adriana Fonseca de Oliveira Costa; 6º; Fund CASO:MAN" }, TOKEN);
b.ok(it.ok, "inclui só com texto", it.mensagem);
const ia1 = SIM.chamadasIA.length;
const at = g.voucherRelacaoAbrir(it.id, { texto: it.textoColado }, TOKEN);
b.ok(at.ok && at.linhas.length === 2, "a IA lê o texto colado", at.mensagem);
b.igual(SIM.chamadasIA.length, ia1 + 1, "uma chamada");

b.fluxo("INCLUIR RELAÇÃO · planilha Excel (.xlsx) vira texto");
const shared = '<sst><si><t>Aluno</t></si><si><t>Colaborador</t></si><si><t>Felipe Oliveira Costa</t></si><si><r><t>Adriana </t></r><r><t>Fonseca &amp; Costa</t></r></si><si><t>6º</t></si></sst>';
const folha = '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>4</v></c></row>' +
  '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c><c r="C2"><v>6</v></c><c r="D2" t="inlineStr"><is><t>Fund</t></is></c></row><row r="3"><c r="A3"/></row></sheetData></worksheet>';
const txt = g.vreXlsxXmlParaTexto_(shared, [folha]);
b.igual(txt, "Aluno ; Colaborador ; 6º\nFelipe Oliveira Costa ; Adriana Fonseca & Costa ; 6 ; Fund", "lê textos compartilhados, número, texto na célula e entidades; pula linha vazia");
b.igual(g.vreEhXlsx_("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "x"), true, "reconhece xlsx pelo tipo");
b.igual(g.vreEhXlsx_("application/octet-stream", "Relacao 2027.XLSX"), true, "e pelo nome");
b.igual(g.vreEhXlsx_("application/pdf", "r.pdf"), false, "PDF não é planilha");

b.resumo();
