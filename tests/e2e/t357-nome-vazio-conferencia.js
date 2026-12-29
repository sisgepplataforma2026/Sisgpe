/**
 * PEDIDOS POR E-MAIL · O NOME NÃO PODE FICAR VAZIO NA CONFERÊNCIA (15/12/2026).
 * Usuário: "Não está buscando o nome do titular e dos dependentes para conferência? Tem que ajustar" (resposta: "Campo de
 * nome vazio"). Backend real (gas.js). Prova: sem cadastro, documento, e-mail ou comprovante, o nome do titular vem da
 * memória (voucher anterior) e, sem ela, do nome de quem mandou o e-mail — com a origem; o do filho vem do documento dele
 * (um só) ou da memória (um só filho); com dois filhos na memória, não escolhe e avisa; o que o e-mail diz continua mandando.
 * NÃO prova: a leitura real pela IA, o Apps Script de verdade.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
const shS = ss.getSheetByName(g.VOUCHER_ABA_SOLICITACOES);
const cab = shS.getRange(1, 1, 1, shS.getLastColumn()).getValues()[0].map(String);
const antigo = o => shS.appendRow(cab.map(c => (o[c] !== undefined ? o[c] : "")));
antigo({ NUMERO_PROTOCOLO: "BOLSA-2026-000101", CPF_SOLICITANTE: "39053344705", NOME_SOLICITANTE: "MARINA SILVA NOGUEIRA",
  EMAIL: "marina@exemplo.com", TIPO_BENEFICIARIO: "FILHO", NOME_BENEFICIARIO: "EDUARDO SILVA ROCHA",
  PERIODO_REFERENCIA: "2026/2", STATUS_SOLICITACAO: "EMITIDO", DATA_SOLICITACAO: new Date(2026, 6, 20) });
antigo({ NUMERO_PROTOCOLO: "BOLSA-2026-000102", CPF_SOLICITANTE: "52998224725", NOME_SOLICITANTE: "BIA DOIS FILHOS",
  EMAIL: "bia@exemplo.com", TIPO_BENEFICIARIO: "FILHO", NOME_BENEFICIARIO: "JOAO PRIMEIRO", PERIODO_REFERENCIA: "2026/2",
  STATUS_SOLICITACAO: "EMITIDO", DATA_SOLICITACAO: new Date(2026, 6, 20) });
antigo({ NUMERO_PROTOCOLO: "BOLSA-2026-000103", CPF_SOLICITANTE: "52998224725", EMAIL: "bia@exemplo.com",
  TIPO_BENEFICIARIO: "FILHO", NOME_BENEFICIARIO: "MARIA SEGUNDA", PERIODO_REFERENCIA: "2026/2",
  STATUS_SOLICITACAO: "EMITIDO", DATA_SOLICITACAO: new Date(2026, 6, 21) });

const SIM = require("./vpe-simulador").instalar(g, amb);
const { base } = SIM;
function avaliar(ext, email, nomeRem) {
  return g.vpeAvaliar_(g.vpeNormalizarExtracao_(ext), { buscarAssociado: g.vpeCriarBuscaAssociado_(), memoriaPessoa: g.vmpCriarBusca_(),
    remetenteEmail: email, remetenteNome: nomeRem || "", camposEditados: {} });
}
const val = (a, k) => a.campos[k] ? String(a.campos[k].valor) : "";
const ori = (a, k) => a.campos[k] ? String(a.campos[k].origem) : "";
const filho = (cpf, nome, anexos) => base({ titular: { nome: "", cpf: cpf }, beneficiario: { tipo: "FILHO", nome: nome, data_nascimento: "" }, anexos: anexos || [] });

b.fluxo("titular");
let a = avaliar(filho("39053344705", ""), "marina@exemplo.com", "Marina S.");
b.igual(val(a, "nome"), "MARINA SILVA NOGUEIRA", "sem cadastro, documento nem e-mail: o nome vem da memória");
b.igual(ori(a, "nome"), "memória: voucher BOLSA-2026-000101 (2026/2)", "com a origem");
a = avaliar(filho("11144477735", "Lucas"), "nova@exemplo.com", "Carla Nova Pessoa");
b.igual(val(a, "nome"), "Carla Nova Pessoa", "sem memória: o nome de quem mandou o e-mail");
b.ok(/confira/.test(ori(a, "nome")), "com a origem dizendo para conferir", ori(a, "nome"));
a = avaliar(base({ titular: { nome: "Marina do E-mail", cpf: "39053344705" }, anexos: [] }), "marina@exemplo.com", "Outro");
b.igual(val(a, "nome"), "Marina do E-mail", "o que o e-mail diz continua mandando");

b.fluxo("filho");
a = avaliar(filho("39053344705", ""), "marina@exemplo.com");
b.igual(val(a, "nomeBeneficiario"), "EDUARDO SILVA ROCHA", "sem o nome no e-mail: vem da memória (um só filho)");
b.igual(ori(a, "nomeBeneficiario"), "memória: voucher BOLSA-2026-000101 (2026/2)", "com a origem");
b.ok(!a.pendencias.some(p => /Nome do\(a\) beneficiário/.test(p.texto)), "e não pede o nome à pessoa");
a = avaliar(filho("39053344705", "", [{ indice: 1, tipo: "CERTIDAO_NASCIMENTO", nome_pessoa: "PEDRO DOC ROCHA", cpf: "", data_nascimento: "10/03/2015", legivel: true }]), "marina@exemplo.com");
b.igual(val(a, "nomeBeneficiario"), "PEDRO DOC ROCHA", "com a certidão do filho anexada: o nome da certidão (vale mais que a memória)");
b.igual(ori(a, "nomeBeneficiario"), "lido no documento anexo", "com a origem");
a = avaliar(filho("52998224725", ""), "bia@exemplo.com");
b.igual(val(a, "nomeBeneficiario"), "", "dois filhos na memória: não escolhe por palpite");
b.ok(a.pendencias.some(p => /a memória tem: .*JOAO PRIMEIRO.*— escolha/.test(p.texto)), "e diz os dois para a pessoa escolher");
a = avaliar(filho("39053344705", "Luisa Rocha"), "marina@exemplo.com");
b.igual(val(a, "nomeBeneficiario"), "Luisa Rocha", "o nome escrito no e-mail continua mandando");
b.resumo();
