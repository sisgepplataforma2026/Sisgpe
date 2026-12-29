/**
 * PEDIDOS POR E-MAIL · MEMÓRIA POR PESSOA — 14/12/2026.
 *
 * O usuário: "Ele tem que salvar cada pedido na memória por pessoa"; desenho aprovado com "Sim", começando
 * pelos vouchers e pedidos antigos. A memória é o que já existe: os vouchers da pessoa (pelo CPF; sem CPF,
 * pelo e-mail) e as correções da equipe nos pedidos dela (Robo_Memoria).
 * Backend real (gas.js) + DOM real (jsdom). Prova: campo vazio vem da memória com a origem; o que está
 * escrito no e-mail vale mais e, se diferente, aparece o aviso; dois cursos na conversa e um é o da memória
 * → fica o da memória com aviso; dependente pelo nome (data de nascimento); voucher cancelado não conta;
 * a correção da equipe entra na memória; o quadro "Memória desta pessoa" e a origem em roxo na tela.
 * NÃO prova: a leitura da planilha de produção (tamanho real), a aparência no Apps Script.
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
shA.appendRow(["11144477735", "ANA MARIA SOUZA", "SIM", "ana@exemplo.com", "", "COLEGIO ALFA"]);
shA.appendRow(["52998224725", "BEATRIZ LIMA", "SIM", "bia@exemplo.com", "27999990002", "COLEGIO ALFA"]);

/* Os vouchers ANTIGOS — a memória começa por eles, sem aba nova. */
const shS = ss.getSheetByName(g.VOUCHER_ABA_SOLICITACOES);
const cab = shS.getRange(1, 1, 1, shS.getLastColumn()).getValues()[0].map(String);
function voucherAntigo(o) {
  const linha = cab.map(c => (o[c] !== undefined ? o[c] : ""));
  shS.appendRow(linha);
}
voucherAntigo({ NUMERO_PROTOCOLO: "BOLSA-2026-000041", CPF_SOLICITANTE: "11144477735", NOME_SOLICITANTE: "ANA MARIA SOUZA",
  EMAIL: "ana@exemplo.com", TELEFONE: "27999990001", ESCOLA_SELECIONADA: "COLEGIO ALFA LTDA", TIPO_BENEFICIARIO: "TITULAR",
  CURSO: "Marketing", MODALIDADE: "GRADUACAO", AREA_CURSO: "HUMANAS", INSTITUICAO_ENSINO: "MULTIVIX",
  EMAIL_INSTITUICAO: "rh@multivix.edu.br", PERIODO_REFERENCIA: "2026/2", PERCENTUAL_APLICADO: 70, REGIME: "SEMESTRAL",
  STATUS_SOLICITACAO: "EMITIDO", DATA_SOLICITACAO: new Date(2026, 6, 20), DATA_EMISSAO: new Date(2026, 7, 5), USUARIO_VALIDACAO: "Marcela" });
voucherAntigo({ NUMERO_PROTOCOLO: "BOLSA-2026-000077", CPF_SOLICITANTE: "11144477735", EMAIL: "ana@exemplo.com",
  TIPO_BENEFICIARIO: "TITULAR", CURSO: "Direito", MODALIDADE: "GRADUACAO", INSTITUICAO_ENSINO: "FDV",
  PERIODO_REFERENCIA: "2027/1", STATUS_SOLICITACAO: "CANCELADO", DATA_SOLICITACAO: new Date(2026, 10, 1) });
voucherAntigo({ NUMERO_PROTOCOLO: "BOLSA-2026-000050", CPF_SOLICITANTE: "11144477735", EMAIL: "ana@exemplo.com",
  TIPO_BENEFICIARIO: "FILHO", NOME_BENEFICIARIO: "PEDRO SOUZA ALVES", DATA_NASCIMENTO_BENEFICIARIO: new Date(2008, 2, 10),
  CURSO: "Engenharia Civil", MODALIDADE: "GRADUACAO", AREA_CURSO: "ENGENHARIA", INSTITUICAO_ENSINO: "UVV",
  PERIODO_REFERENCIA: "2026/2", STATUS_SOLICITACAO: "EMITIDO", DATA_SOLICITACAO: new Date(2026, 6, 22) });

const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread, CC, RG, base } = SIM;
const anexosAna = () => [CC("ANA MARIA SOUZA", "11144477735", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "ANA MARIA SOUZA", "11144477735")];
function avaliar(extIA, email) {
  return g.vpeAvaliar_(g.vpeNormalizarExtracao_(extIA), {
    buscarAssociado: g.vpeCriarBuscaAssociado_(), memoriaPessoa: g.vmpCriarBusca_(),
    remetenteEmail: email || "ana@exemplo.com", camposEditados: {} });
}
const val = (a, k) => a.campos[k] ? String(a.campos[k].valor) : "";
const ori = (a, k) => a.campos[k] ? String(a.campos[k].origem) : "";
const tem = (a, tipo, re) => a.pendencias.some(p => p.tipo === tipo && re.test(p.texto));

(async function () {
  b.fluxo("A · o e-mail não diz o curso: vem da memória, com a origem");
  let a = avaliar(base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "", modalidade: "", area: "",
    instituicao_ensino: "", anexos: anexosAna() }));
  b.igual(val(a, "curso"), "Marketing", "curso do último voucher dela (o cancelado, Direito, não conta)");
  b.igual(ori(a, "curso"), "memória: voucher BOLSA-2026-000041 (2026/2)", "com a origem à vista");
  b.igual(val(a, "instituicao"), "MULTIVIX", "instituição também");
  b.igual(val(a, "emailInstituicao"), "rh@multivix.edu.br", "e o e-mail da instituição");
  b.ok(/^memória/.test(ori(a, "emailInstituicao")), "e-mail da instituição com origem na memória", ori(a, "emailInstituicao"));
  b.igual(val(a, "modalidade"), "GRADUACAO", "nível do curso");
  b.igual(val(a, "area"), "HUMANAS", "área (a regra do sistema pelo nome do curso)");
  b.igual(val(a, "telefone"), "27999990001", "telefone do voucher (o cadastro não tem)");
  b.ok(/^memória/.test(ori(a, "telefone")), "telefone com origem na memória");
  b.ok(!tem(a, "FALTA", /curso|Instituição/i), "não pede curso nem instituição à pessoa");
  b.igual(a.percentual && a.percentual.valor, 70, "percentual da convenção: 70%");

  b.fluxo("B · o e-mail diz outro curso: vale o e-mail, com aviso");
  a = avaliar(base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "Psicologia", area: "SAUDE",
    instituicao_ensino: "MULTIVIX", anexos: anexosAna() }));
  b.igual(val(a, "curso"), "Psicologia", "o curso escrito no e-mail fica");
  b.igual(ori(a, "curso"), "escrito no e-mail", "com a origem do e-mail");
  b.ok(tem(a, "AVISO", /Neste e-mail o curso é Psicologia; na memória, Marketing \(voucher BOLSA-2026-000041, 2026\/2\)\. Confira antes de emitir\./),
    "aviso amarelo com as palavras do desenho", JSON.stringify(a.pendencias));
  b.igual(val(a, "emailInstituicao"), "rh@multivix.edu.br", "mesma instituição: o e-mail dela vem da memória");
  a = avaliar(base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "Bacharelado em Marketing",
    instituicao_ensino: "MULTIVIX", anexos: anexosAna() }));
  b.ok(!tem(a, "AVISO", /na memória/), "mesmo curso escrito de outro jeito: sem aviso");

  b.fluxo("C · dois cursos na conversa e um é o da memória");
  a = avaliar(base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "", modalidade: "", area: "",
    instituicao_ensino: "MULTIVIX", cursos_na_conversa: ["PSICOLOGIA", "MARKETING"], anexos: anexosAna() }));
  b.igual(val(a, "curso"), "Marketing", "fica o da memória");
  b.ok(tem(a, "AVISO", /mais de um curso; ficou o da memória \(Marketing/), "com aviso para conferir");
  b.ok(!tem(a, "INTERNO", /cursos na conversa/), "e não pede para escolher");
  a = avaliar(base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "", modalidade: "", area: "",
    instituicao_ensino: "MULTIVIX", cursos_na_conversa: ["PSICOLOGIA", "DIREITO"], anexos: anexosAna() }));
  b.igual(val(a, "curso"), "", "nenhum dos dois é o da memória: não preenche");
  b.ok(tem(a, "INTERNO", /cursos na conversa/), "e a equipe escolhe, como antes");

  b.fluxo("D · dependente: pelo nome");
  a = avaliar(base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, beneficiario: { tipo: "FILHO", nome: "Pedro Souza Alves" },
    curso: "", modalidade: "", area: "", instituicao_ensino: "", anexos: anexosAna() }));
  b.igual(val(a, "curso"), "Engenharia Civil", "o curso do filho, não o da mãe");
  b.igual(val(a, "instituicao"), "UVV", "a instituição do filho");
  b.igual(val(a, "dataNascimento"), "10/03/2008", "a data de nascimento do filho");
  b.ok(/^memória: voucher BOLSA-2026-000050/.test(ori(a, "dataNascimento")), "com a origem");
  b.ok(tem(a, "FALTA", /Documento do\(a\) filho/), "documento do filho continua sendo pedido (documento nunca vem da memória)");
  a = avaliar(base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, beneficiario: { tipo: "FILHO", nome: "Luiza Souza" },
    curso: "", modalidade: "", area: "", instituicao_ensino: "", anexos: anexosAna() }));
  b.igual(val(a, "curso"), "", "outro filho (sem voucher antes): nada vem da memória");

  b.fluxo("E · quem não tem memória");
  a = avaliar(base({ titular: { nome: "Beatriz Lima", cpf: "52998224725" }, curso: "", instituicao_ensino: "",
    anexos: [CC("BEATRIZ LIMA", "52998224725", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "BEATRIZ LIMA", "52998224725")] }), "bia@exemplo.com");
  b.ok(tem(a, "FALTA", /Nome do curso não informado/), "pede o curso, como antes");
  b.ok(!Object.keys(a.campos).some(k => /memória/.test(ori(a, k))), "nenhum campo com origem na memória");

  b.fluxo("F · pelo leitor: a correção da equipe entra na memória e o quadro aparece");
  EXTRACOES.ANA = base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "Psicologia", area: "SAUDE",
    instituicao_ensino: "MULTIVIX", anexos: anexosAna() });
  novaThread("Voucher", "ana@exemplo.com", "Voucher Psicologia 2027/1. CASO:ANA", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.VMP_BUSCA = null; g.voucherPedidosLerAgora(TOKEN);
  const ped = g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "ana@exemplo.com");
  b.ok(ped, "o pedido foi lido");
  b.ok(/na memória, Marketing/.test(ped.PENDENCIAS_JSON), "o leitor já usa a memória (aviso gravado no pedido)");
  g.VMP_BUSCA = null;
  const sv = g.voucherPedidosSalvarCampos(ped.ID_PEDIDO, { curso: "Marketing", area: "HUMANAS" }, TOKEN);
  b.ok(sv && sv.ok !== false, "a equipe corrige para Marketing", sv && sv.mensagem);
  g.VMP_BUSCA = null;
  const d = g.voucherPedidosDetalhe(ped.ID_PEDIDO, TOKEN);
  b.ok(d.memoria, "o detalhe traz a memória");
  b.igual(d.memoria && d.memoria.chave, "CPF", "achada pelo CPF");
  b.igual(d.memoria && d.memoria.vouchers.length, 2, "dois vouchers (o cancelado fica de fora)");
  b.ok(d.memoria && d.memoria.correcoes.some(c => c.campo === "curso" && c.de === "Psicologia" && c.para === "Marketing"),
    "e a correção de curso: Psicologia → Marketing", d.memoria && JSON.stringify(d.memoria.correcoes));
  b.ok(!/na memória, Marketing/.test(g.vpeLinhas_().find(r => r.ID_PEDIDO === ped.ID_PEDIDO).PENDENCIAS_JSON),
    "corrigido pela equipe, o aviso some");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
  b.fluxo("TELA · o quadro 🧠 e a origem em roxo");
  /* 15/12/2026: o 1º pedido foi emitido antes do 2º e-mail chegar — senão o 2º pega o curso do 1º, ainda aberto
     ("do e-mail de dd/mm, corrigido pela equipe", VoucherPedidosJuntar.gs, t358) e não da memória. */
  { const p1 = g.vpeLinhas_().find(r => r.ID_PEDIDO === ped.ID_PEDIDO); p1.ESTADO = "CONCLUIDO"; g.vpeGravar_(p1); }
  EXTRACOES.ANA2 = base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "", modalidade: "", area: "",
    instituicao_ensino: "", anexos: anexosAna() });
  novaThread("Voucher", "ana@exemplo.com", "Quero meu voucher 2027/1. CASO:ANA2", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.VMP_BUSCA = null; g.voucherPedidosLerAgora(TOKEN);
  const id2 = g.vpeLinhas_().filter(r => r.REMETENTE_EMAIL === "ana@exemplo.com").map(r => r.ID_PEDIDO).find(x => x !== ped.ID_PEDIDO);
  b.ok(id2, "segundo pedido lido");
  const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  g.VMP_BUSCA = null;
  win.VPE.abrir(id2); await t.assentar(60);
  const box = doc.getElementById("vpeMMem");
  b.ok(box && box.style.display !== "none", "o quadro aparece");
  const tx = t.texto("#vpeMMem");
  b.ok(/🧠 Memória desta pessoa/.test(tx) && /CPF 111\.444\.777-35/.test(tx), "título e CPF", tx);
  b.ok(/BOLSA-2026-000041 · 2026\/2 · Marketing · MULTIVIX · 70%/.test(tx) && /emitido 05\/08\/2026 · conferido por Marcela/.test(tx),
    "linha do voucher como no desenho", tx);
  b.ok(/PEDRO SOUZA ALVES · Engenharia Civil/.test(tx), "o voucher do filho, com o nome");
  b.ok(/curso corrigido: Psicologia → Marketing/.test(tx), "a correção da equipe");
  b.ok(/Trabalha em: COLEGIO ALFA LTDA · Tel\. 27999990001/.test(tx) && /2 vouchers desde 2026/.test(tx), "onde trabalha, telefone e contagem");
  const sm = doc.querySelector("#vpeMCampos [data-campo='curso'] small");
  b.ok(sm && sm.className === "mem" && /memória: voucher BOLSA-2026-000041/.test(sm.textContent), "o curso com a origem em roxo", sm && sm.outerHTML);
  b.igual(doc.querySelector("#vpeMCampos [data-k='curso']").value, "Marketing", "o campo vem preenchido");
  if (process.env.CAPTURA) require("fs").writeFileSync(process.env.CAPTURA, doc.documentElement.outerHTML);
  b.resumo();
  process.exit(process.exitCode || 0);
})();
