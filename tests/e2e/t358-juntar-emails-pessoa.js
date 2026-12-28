/**
 * PEDIDOS POR E-MAIL · A CONFERÊNCIA OLHA TODOS OS E-MAILS DA MESMA PESSOA (15/12/2026).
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

b.fluxo("o caso da Marina: dois e-mails sobre o Eduardo");
let A = ler("A", MARINA, 11, 1);
b.ok(/Documento do\(a\) filho\(a\) não anexado/.test(pend(A)) && /RG ou CNH/.test(pend(A)), "só o 1º e-mail: falta o documento do filho e o dela", pend(A));
let B = ler("B", MARINA, 14, 3);
b.igual(val(B, "curso"), "6º ano", "o 2º e-mail ganha o curso do 1º");
b.igual(ori(B, "curso"), "do e-mail de 11/12", "com a origem à vista");
b.igual(val(B, "periodo"), "2027/1", "e o semestre");
b.ok(!/curso|Semestre/i.test(pend(B)), "e não pede curso nem semestre", pend(B));
A = reler(A.ID_PEDIDO);
b.igual(val(A, "instituicao"), "Centro Educacional Primeiro Mundo", "o 1º e-mail, reavaliado, ganha a escola do 2º");
b.igual(ori(A, "instituicao"), "do e-mail de 14/12", "com a origem");
b.ok(!/Documento do\(a\) filho|RG ou CNH|Instituição/.test(pend(A)), "e os documentos do 2º contam no 1º", pend(A));
b.igual(val(A, "dataNascimento"), "10/03/2015", "a data de nascimento vem da certidão do 2º");
b.ok(/e-mail de 14\/12/.test(ori(A, "dataNascimento")), "dizendo de qual e-mail", ori(A, "dataNascimento"));
b.igual(A.ESTADO, B.ESTADO, "os dois ficam no mesmo estado");
b.igual(D(A).extracao.anexos.length, 1, "a extração guardada do 1º continua só a dele");

b.fluxo("outro filho, outra pessoa: não mistura");
const C = ler("C", MARINA, 15, 1);
b.igual(val(C, "instituicao"), "ESCOLA ALFA", "a Ana não ganha a escola do Eduardo: fica a escola onde a mãe trabalha (28/12/2026)");
b.ok(/Documento do\(a\) filho\(a\) não anexado/.test(pend(C)), "nem a certidão dele", pend(C));
b.ok(!/RG ou CNH/.test(pend(C)), "mas a CNH da mãe (titular) vale", pend(C));
const Dd = ler("D", "Otavio <otavio@exemplo.com>", 15, 1);
b.igual(val(Dd, "instituicao"), "ESCOLA BETA", "outra pessoa com filho de mesmo nome: nada junta (a escola é a do próprio Otavio)");
b.ok(/RG ou CNH/.test(pend(Dd)), "nem a CNH da Marina", pend(Dd));

b.fluxo("titular ou dependente");
const E = ler("E", MARINA, 15, 1);
b.igual(val(E, "tipoBeneficiario"), "FILHO", "o e-mail não diz; o RG do Eduardo no anexo diz que é o filho");
b.igual(val(E, "nomeBeneficiario"), "Eduardo Silveira Rocha", "e qual filho");
b.igual(val(E, "curso"), "6º ano", "e traz o que os outros e-mails dele têm");
const F = ler("F", MARINA, 15, 1);
b.igual(val(F, "tipoBeneficiario"), "TITULAR", "dois filhos abertos e nada que decida: não adivinha");
b.igual(val(F, "curso"), "", "e não junta curso de nenhum");

b.fluxo("aguardando");
const shP = sh;
const G0 = ler("C", MARINA, 15, 1);
G0.ESTADO = "AGUARDANDO"; g.vpeGravar_(G0, shP);
ler("F", MARINA, 15, 1);
b.igual(reler(G0.ID_PEDIDO).ESTADO, "AGUARDANDO", "pedido aguardando que não ficou pronto continua aguardando");

b.fluxo("o que a equipe corrigiu, pedido concluído, documento ilegível");
g.vpeReavaliar_(Dd, { curso: "Matemática", modalidade: "ENSINO_FUNDAMENTAL" }, "marcela"); g.vpeGravar_(Dd, sh);
EXT.D2 = Object.assign(vazio(), { titular: { nome: "", cpf: CPF_O, telefone: "" }, beneficiario: { tipo: "FILHO", nome: "Eduardo Silveira Rocha", data_nascimento: "" }, anexos: [] });
const D2 = ler("D2", "Otavio <otavio@exemplo.com>", 16, 0);
b.igual(val(D2, "curso"), "Matemática", "a correção da equipe no outro e-mail vale mais que o que foi lido nele");
b.igual(ori(D2, "curso"), "do e-mail de 15/12, corrigido pela equipe", "e a origem diz isso");
const Dr = reler(Dd.ID_PEDIDO); Dr.ESTADO = "CONCLUIDO"; g.vpeGravar_(Dr, sh);
const D3 = ler("D2", "Otavio <otavio@exemplo.com>", 17, 0);
b.igual(val(D3, "curso"), "", "cada e-mail empresta só o que ele mesmo diz (ou a equipe corrigiu nele) — não repassa o que pegou de outro");
const D2r = reler(D2.ID_PEDIDO); D2r.ESTADO = "CONCLUIDO"; g.vpeGravar_(D2r, sh);
const D4 = ler("D2", "Otavio <otavio@exemplo.com>", 18, 0);
b.ok(!/e-mail de 15\/12/.test(ori(D4, "curso")) && !/e-mail de 16\/12/.test(ori(D4, "curso")), "pedido concluído não empresta nada a pedido novo", ori(D4, "curso"));
EXT.H = Object.assign(vazio(), { beneficiario: { tipo: "FILHO", nome: "Ana Silveira Rocha", data_nascimento: "" },
  anexos: [{ indice: 1, tipo: "RG", nome_pessoa: "", legivel: false }] });
const H = ler("H", MARINA, 18, 1);
b.ok(!/RG ou CNH/.test(pend(H)), "RG ilegível aqui, CNH legível em outro e-mail aberto da mesma pessoa: vale a de lá", pend(H));
b.ok(/e-mail de 14\/12/.test(ori(H, "rg")), "com a origem", ori(H, "rg"));

b.fluxo("os outros e-mails discordam: não adivinha");
const rita = (p) => Object.assign(vazio(), { titular: { nome: "", cpf: "11144477735", telefone: "" }, beneficiario: { tipo: "FILHO", nome: "Pedro Terceiro", data_nascimento: "" }, periodo: p, anexos: [] });
EXT.R1 = rita("2027/1"); EXT.R2 = rita("2026/2"); EXT.R3 = rita("");
ler("R1", "rita@exemplo.com", 10, 0); ler("R2", "rita@exemplo.com", 11, 0);
const R3 = ler("R3", "rita@exemplo.com", 12, 0);
b.igual(val(R3, "periodo"), "", "um e-mail diz 2027/1 e outro 2026/2: o semestre fica para a equipe");
b.ok(/Semestre desejado não informado/.test(pend(R3)), "e aparece como falta", pend(R3));
b.resumo();
