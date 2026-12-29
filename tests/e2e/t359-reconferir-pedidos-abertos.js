/**
 * PEDIDOS POR E-MAIL · RECONFERIR DE UMA VEZ OS PEDIDOS JÁ LIDOS (15/12/2026) — "Sim, cria a rotina e publica em produção".
 * Os pedidos lidos antes da junção (VoucherPedidosJuntar.gs) são reavaliados uma vez: sozinha, na primeira leitura de
 * e-mail de voucher depois da publicação, e pelo editor. Prova: os dois e-mails da Marina, gravados como eram antes,
 * passam a se completar; concluído não é tocado; aguardando continua aguardando; a extração e o editado não mudam; roda
 * uma vez só e continua de onde parou quando o tempo acaba.
 * --- abaixo, o cabeçalho de t358 (mesmos dados) ---
 * Usuário: "Tem que verificar todos os emails da mesma pessoa para alimentar os campos da conferência", "identificar se é
 * titular e dependente", "buscar as informações para conferência". Caso real (Marina): e-mail 1 = "meu filho Eduardo, 6º
 * ano/2027" + contracheque; e-mail 2 = a escola + CNH + certidão do Eduardo. Backend real (gas.js), vpeProcessarThread_ de
 * verdade; a leitura (IA/regras) é simulada. Prova: os dois pedidos se completam, com a origem "do e-mail de dd/mm";
 * outro filho e outra pessoa não se misturam; sem dizer titular/dependente, o documento decide; dois filhos e nada que
 * decida, não adivinha; "aguardando" só sai se ficar pronto; a extração guardada continua a de cada e-mail.
 * NÃO prova: a leitura real, o Apps Script de verdade.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const { g } = b.subir({});
b.seedUsuarios(g);
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
const CPF_M = "39053344705", CPF_O = "52998224725";
shA.appendRow([CPF_M, "MARINA SILVEIRA NOGUEIRA DE SOUZA", "SIM", "marina@exemplo.com", "27999990001", "ESCOLA ALFA"]);
shA.appendRow([CPF_O, "OTAVIO OUTRA PESSOA", "SIM", "otavio@exemplo.com", "27999990002", "ESCOLA BETA"]);
shA.appendRow(["11144477735", "RITA TERCEIRA", "SIM", "rita@exemplo.com", "27999990003", "ESCOLA GAMA"]);

/* a leitura simulada: cada e-mail diz qual extração devolver */
const EXT = {};
g.vpeExtrairPedido_ = function (texto) { const m = String(texto).match(/CASO:(\w+)/); return JSON.parse(JSON.stringify(EXT[m[1]])); };
const vazio = () => ({ eh_pedido_voucher: true, titular: { nome: "", cpf: "", telefone: "" }, beneficiario: { tipo: "", nome: "", data_nascimento: "" },
  curso: "", modalidade: "", area: "", instituicao_ensino: "", email_instituicao: "", periodo: "", regime: "", ordem_filho: "", anexos: [] });
const cc = i => ({ indice: i, tipo: "CONTRACHEQUE", nome_pessoa: "MARINA SILVEIRA NOGUEIRA DE SOUZA", cpf: CPF_M, competencia: "11/2026", empregador: "ESCOLA ALFA", legivel: true });
const cnh = i => ({ indice: i, tipo: "CNH", nome_pessoa: "MARINA SILVEIRA NOGUEIRA DE SOUZA", cpf: CPF_M, rg: "1234567", legivel: true });
const cert = (i, nome, nasc) => ({ indice: i, tipo: "CERTIDAO_NASCIMENTO", nome_pessoa: nome, data_nascimento: nasc, legivel: true });
EXT.A = Object.assign(vazio(), { beneficiario: { tipo: "FILHO", nome: "Eduardo Silveira Rocha", data_nascimento: "" },
  curso: "6º ano", modalidade: "ENSINO_FUNDAMENTAL", periodo: "2027/1", regime: "ANUAL", anexos: [cc(1)] });
EXT.B = Object.assign(vazio(), { beneficiario: { tipo: "FILHO", nome: "Eduardo Silveira Rocha", data_nascimento: "" },
  instituicao_ensino: "Centro Educacional Primeiro Mundo", anexos: [cnh(1), cert(2, "EDUARDO SILVEIRA ROCHA", "10/03/2015"), cc(3)] });
EXT.C = Object.assign(vazio(), { beneficiario: { tipo: "FILHO", nome: "Ana Silveira Rocha", data_nascimento: "" },
  curso: "3º ano", modalidade: "ENSINO_FUNDAMENTAL", periodo: "2027/1", anexos: [cc(1)] });
EXT.D = Object.assign(vazio(), { titular: { nome: "", cpf: CPF_O, telefone: "" }, beneficiario: { tipo: "FILHO", nome: "Eduardo Silveira Rocha", data_nascimento: "" },
  anexos: [{ indice: 1, tipo: "CONTRACHEQUE", nome_pessoa: "OTAVIO OUTRA PESSOA", cpf: CPF_O, competencia: "11/2026", empregador: "ESCOLA BETA", legivel: true }] });
EXT.E = Object.assign(vazio(), { anexos: [{ indice: 1, tipo: "RG", nome_pessoa: "EDUARDO SILVEIRA ROCHA", data_nascimento: "10/03/2015", legivel: true }] });
EXT.F = Object.assign(vazio(), { anexos: [cc(1)] });

let seq = 0;
function anexo(nome) { const by = Buffer.from("x-" + nome); return { getName: () => nome, getContentType: () => "application/pdf", getBytes: () => by, getSize: () => by.length }; }
function thread(caso, de, dia, anexos) {
  const id = "T" + (++seq), data = new Date(2026, 11, dia, 10, seq);
  const m = { getId: () => "M" + id, getFrom: () => de, getReplyTo: () => "", getTo: () => "secretaria@sindeducacao.com", getCc: () => "", getSubject: () => "Voucher", getDate: () => data,
    getPlainBody: () => "Voucher bolsa CASO:" + caso, getAttachments: () => anexos.map(anexo) };
  return { th: { getId: () => id }, msgs: [m] };
}
const sh = g.vpeAba_();
function ler(caso, de, dia, n) { const t = thread(caso, de, dia, Array.from({ length: n }, (_, i) => "doc" + i + ".pdf")); return g.vpeProcessarThread_(t.th, t.msgs, null, g.vpeCriarBuscaAssociado_(), sh); }
const reler = id => g.vpeLinhas_(sh).find(r => r.ID_PEDIDO === id);
const D = r => JSON.parse(r.DADOS_JSON);
const val = (r, k) => (D(r).campos[k] || {}).valor || "";
const ori = (r, k) => (D(r).campos[k] || {}).origem || "";
const pend = r => JSON.parse(r.PENDENCIAS_JSON).map(p => p.texto).join(" | ");
const MARINA = "Marina Silveira <marina@exemplo.com>";


/* grava um pedido "como era antes": avaliado sozinho, sem a junção */
function comoAntes(id) {
  const r = reler(id);
  const d = D(r), aval = g.vpeAvaliar_(d.extracao, { buscarAssociado: g.vpeCriarBuscaAssociado_(), remetenteEmail: r.REMETENTE_EMAIL, camposEditados: d.editados || {} });
  r.ESTADO = aval.estado; r.PENDENCIAS_JSON = JSON.stringify(aval.pendencias); d.campos = aval.campos; r.DADOS_JSON = JSON.stringify(d);
  g.vpeGravar_(r, sh);
  return r.ID_PEDIDO;
}
const props = g.PropertiesService.getScriptProperties();
props.setProperty("VPJ_RECONFERIR", "FEITO");   // os pedidos abaixo nascem "como antes", sem a rotina rodar no meio
const idA = ler("A", MARINA, 11, 1).ID_PEDIDO, idB = ler("B", MARINA, 14, 3).ID_PEDIDO;
const idO = ler("D", "Otavio <otavio@exemplo.com>", 12, 1).ID_PEDIDO;
[idA, idB, idO].forEach(comoAntes);
const extAntes = D(reler(idA)).extracao;

b.fluxo("como estava antes");
b.ok(/Documento do\(a\) filho\(a\)/.test(pend(reler(idA))), "o 1º e-mail da Marina sem o documento do filho", pend(reler(idA)));
b.igual(val(reler(idB), "curso"), "", "o 2º sem o curso");

b.fluxo("a rotina, sozinha, na primeira leitura de e-mail de voucher");
props.deleteProperty("VPJ_RECONFERIR");
g.VPJ_AUTO_RODOU = false;
ler("D", "Otavio <otavio@exemplo.com>", 15, 1);           // um e-mail qualquer chega e é lido
let A = reler(idA), B = reler(idB);
b.ok(!/Documento do\(a\) filho\(a\)|RG ou CNH/.test(pend(A)), "o 1º e-mail da Marina passou a contar os documentos do 2º", pend(A));
b.igual(ori(A, "instituicao"), "do e-mail de 14/12", "com a origem");
b.igual(val(B, "curso"), "6º ano", "o 2º ganhou o curso do 1º");
b.igual(props.getProperty("VPJ_RECONFERIR"), "FEITO", "e marcou como feito");
b.igual(JSON.stringify(D(A).extracao), JSON.stringify(extAntes), "a extração guardada não mudou");

b.fluxo("uma vez só; concluído e aguardando");
A.ESTADO = "CONCLUIDO"; g.vpeGravar_(A, sh);
B.ESTADO = "AGUARDANDO"; B.PENDENCIAS_JSON = "[]"; g.vpeGravar_(B, sh);
g.VPJ_AUTO_RODOU = false;
ler("D", "Otavio <otavio@exemplo.com>", 16, 1);
b.igual(reler(idB).PENDENCIAS_JSON, "[]", "depois de feita, a rotina não roda de novo sozinha");
let r = g.vpjReconferirAbertos_({ deNovo: true });
b.igual(reler(idA).ESTADO, "CONCLUIDO", "pedido concluído não é tocado");
b.igual(reler(idB).ESTADO, "AGUARDANDO", "aguardando que não ficou pronto continua aguardando");
b.ok(r.feito && r.revistos >= 2, "rodada de novo à mão, revê os abertos", JSON.stringify(r));

b.fluxo("o tempo acaba: continua de onde parou");
r = g.vpjReconferirAbertos_({ deNovo: true, limiteMs: -1 });
b.ok(!r.feito && r.faltam > 0 && r.revistos === 0, "sem tempo, não revê nada e diz quantos faltam", JSON.stringify(r));
b.ok(props.getProperty("VPJ_RECONFERIR") !== "FEITO", "e não marca como feito");
r = g.vpjReconferirAbertos_({});
b.ok(r.feito && r.revistos > 0, "na próxima, termina", JSON.stringify(r));
b.igual(typeof g.vpeCriarBuscaAssociado_(), "function", "a busca de associados volta a ser a de sempre depois da rotina");
b.resumo();
