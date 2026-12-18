/**
 * t350 — PEDIDOS DE VOUCHER LIDOS SEM IA (OCR do Drive + regras), 11/12/2026.
 *
 * O usuário: créditos da API acabaram, "não quero gastar mais com isso";
 * autorizou o desvio de UMA linha no SISGEP (vpeProcessarThread_) e UMA no
 * leitor (ciclo da caixa), escolhidos por propriedade:
 *   VOUCHER_PEDIDOS_MOTOR = REGRAS  (SISGEP)   ·   LEITOR_MOTOR = REGRAS (leitor)
 * E: "mesmo se a leitura não estiver legível, a gente pode solicitar um novo
 * documento" — anexo ilegível não conta como entregue e vira pendência.
 *
 * O que se prova aqui: com a IA SEM CRÉDITO nos dois projetos, o pedido é
 * copiado, lido, conferido e cai no estado certo; nenhuma chamada à API sai;
 * sem a propriedade, o caminho da IA é o de sempre.
 *
 * O que NÃO se prova (REGRA Nº -1, "não testado"): o OCR de verdade do Drive
 * num contracheque escaneado ou numa foto de RG — aqui o texto do OCR é dado
 * pelo teste. Só a homologação com documentos reais mede a taxa de acerto.
 */
const b = require("./base");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");

const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
const CPF_ANA = "11144477735", CPF_BIA = "52998224725", CPF_NAO = "39053344705";
shA.appendRow([CPF_ANA, "ANA MARIA SOUZA", "SIM", "ana@exemplo.com", "27999990001", "COLEGIO ALFA"]);
shA.appendRow([CPF_BIA, "BEATRIZ LIMA COSTA", "SIM", "bia@exemplo.com", "27999990002", "ESCOLA BETA"]);
shA.appendRow([CPF_NAO, "NAIR NOGUEIRA", "NAO", "nair@exemplo.com", "27999990003", "ESCOLA GAMA"]);
/* 15/12/2026: o caso do RG ilegível é de quem não mandou outro e-mail — com outro e-mail aberto da mesma pessoa, o RG
   legível de lá conta (VoucherPedidosJuntar.gs, t358). */
shA.appendRow(["86288366757", "CLARA DIAS MOTA", "SIM", "clara@exemplo.com", "27999990004", "COLEGIO ALFA"]);

const SIM = require("./vpe-simulador").instalar(g, amb);
const { chamadasIA, novaThread, chamadasIALeitor, estadoIALeitor } = SIM;
const pdf = SIM.pdf, jpg = SIM.jpg;

/* ── os créditos acabaram nos dois projetos ── */
estadoIALeitor.fora = true;
SIM.estadoIA.voltou = false;
const fetchSisgep = g.UrlFetchApp.fetch;
let iaSisgep = 0;
g.UrlFetchApp.fetch = function (url, params) {
  if (String(url).indexOf("api.anthropic.com") > -1) {
    iaSisgep++;
    return { getResponseCode: () => 400, getContentText: () => JSON.stringify({ error: { message: "Your credit balance is too low" } }) };
  }
  return fetchSisgep(url, params);
};
g.PropertiesService.getScriptProperties().setProperty("VOUCHER_PEDIDOS_MOTOR", "REGRAS");
SIM.leitor.PropertiesService.getScriptProperties().setProperty("LEITOR_MOTOR", "REGRAS");
/* A limpeza única da Entrada (29/10/2026) já rodou no ar; sem esta marca ela
   tentaria a IA uma vez — chamada recusada por falta de crédito não é cobrada. */
SIM.leitor.PropertiesService.getScriptProperties().setProperty("LIMPEZA_V2_OK", "1");

/* ── o OCR do Drive, simulado pelo nome do arquivo ── */
const OCR = {};
const ocrChamados = [];
g.docIA_ocrParaTexto_ = function (b64, nome) { ocrChamados.push(nome); return OCR[nome] || ""; };

const ler = () => {
  SIM.ciclo();
  for (let k = 0; k < 20; k++) { const r = g.voucherPedidosLerAgora(TOKEN); if (!r.restantes) break; }
};
const pedidoDa = (th) => g.vpeLinhas_().find(r => r.THREAD_ID === th.id);
const pend = (r) => JSON.parse(r.PENDENCIAS_JSON || "[]").map(p => p.texto).join(" | ");
const dados = (r) => JSON.parse(r.DADOS_JSON || "{}");
const campo = (r, k) => ((dados(r).campos || {})[k] || {}).valor || "";

/* ══════════════════════════════════════════════════════════════════════ */
b.fluxo("REGRAS · 1. Peças soltas (sem planilha)");

b.igual(g.vprCpfs_("CPF 111.444.777-35, tel (27) 99813-5965"), [CPF_ANA], "CPF com dígito válido é lido; telefone de 11 dígitos não vira CPF");
b.igual(g.vprCompetencia_(g.vpeNorm_("Demonstrativo de pagamento - Competência: 11/2026 - Admissão 03/02/2019")), "11/2026",
  "competência: a data ao lado do rótulo, não a de admissão");
b.igual(g.vprCompetencia_(g.vpeNorm_("HOLERITE  NOVEMBRO/2026  LÍQUIDO")), "11/2026", "competência por extenso: NOVEMBRO/2026");
b.igual(g.vprNascimento_("Nasceu em 10 de março de 2017, às 08h", g.vpeNorm_("Nasceu em 10 de março de 2017")), "10/03/2017",
  "data de nascimento por extenso na certidão");
b.igual(g.vprCurso_("4º ano do ensino fundamental", g.vpeNorm_("4º ano do ensino fundamental")).modalidade, "ENSINO_FUNDAMENTAL", "4º ano → fundamental");
b.igual(g.vprCurso_("graduação em Enfermagem na Multivix", g.vpeNorm_("graduação em Enfermagem na Multivix")).area, "SAUDE", "Enfermagem → área saúde");
b.igual(g.vprTipoPeloTexto_(g.vpeNorm_("REPÚBLICA FEDERATIVA DO BRASIL CARTEIRA NACIONAL DE HABILITAÇÃO")), "CNH", "CNH reconhecida pelo texto");
const sem = g.vprLerDocumento_("", "rg.jpg", 1);
b.ok(sem.legivel === false && sem.tipo === "RG", "OCR vazio: o tipo vem do nome do arquivo e o anexo é ILEGÍVEL", JSON.stringify(sem));
b.igual(g.leitorClassificarRegras_ === undefined, true, "a regra do leitor mora no projeto do leitor, não no SISGEP");
b.igual(SIM.leitor.leitorClassificarRegras_("Assunto: Certificado de bolsa 2027\nsegue documentação").tipo, "VOUCHER", "leitor: pedido de bolsa → VOUCHER");
b.igual(SIM.leitor.leitorClassificarRegras_("Assunto: Envio da Relação de Desconto da Taxa Negocial").tipo, "FINANCEIRO", "leitor: taxa negocial → Contribuições, não voucher");
b.igual(SIM.leitor.leitorClassificarRegras_("Assunto: Lida: ofício").resposta, "NAO", "leitor: o que não é voucher não vira pedido");

/* ══════════════════════════════════════════════════════════════════════ */
b.fluxo("REGRAS · 2. Sem crédito nenhum, o pedido completo fica PRONTO");

OCR["contracheque-ana.pdf"] = "DEMONSTRATIVO DE PAGAMENTO\nCOLEGIO ALFA LTDA  CNPJ 12.345.678/0001-90\nCompetência: " +
  b.mes(-1) + "\nNome do funcionário\nANA MARIA SOUZA\nPROVENTOS  DESCONTOS  LÍQUIDO 3.210,00";
OCR["rg-ana.jpg"] = "REPÚBLICA FEDERATIVA DO BRASIL\nSECRETARIA DE SEGURANÇA PÚBLICA\nCARTEIRA DE IDENTIDADE\nNOME\nANA MARIA SOUZA\n" +
  "DATA DE NASCIMENTO 05/05/1985\nCPF 111.444.777-35";
const thAna = novaThread("Voucher 2027/1", "Ana Souza <ana@exemplo.com>",
  "Bom dia, quero o voucher para a graduação em Pedagogia na Faculdade Multivix, 2027/1. Seguem os documentos.",
  [pdf("contracheque-ana.pdf"), jpg("rg-ana.jpg")]);
const iaLeitorAntes = chamadasIALeitor.length;
ler();
const rAna = pedidoDa(thAna);
b.ok(!!rAna, "o leitor copiou o pedido para a ponte mesmo com a IA dele sem crédito");
b.igual(chamadasIALeitor.length - iaLeitorAntes, 0, "o leitor não chamou a API");
b.igual(iaSisgep, 0, "o SISGEP não chamou a API");
b.ok(ocrChamados.indexOf("contracheque-ana.pdf") > -1 && ocrChamados.indexOf("rg-ana.jpg") > -1, "os dois anexos passaram pelo OCR do Drive");
b.igual(rAna && rAna.ESTADO, "PRONTO", "Ana: filiada, contracheque do mês passado, RG legível → PRONTO", rAna && pend(rAna));
b.igual(rAna && campo(rAna, "cpf"), CPF_ANA, "CPF do titular lido do RG");
b.igual(rAna && campo(rAna, "periodo"), "2027/1", "semestre lido do e-mail");

/* ══════════════════════════════════════════════════════════════════════ */
b.fluxo("REGRAS · 3. Filho: o nome e a idade vêm da certidão");

OCR["cc-bia.pdf"] = "RECIBO DE PAGAMENTO DE SALÁRIO\nESCOLA BETA\nReferência: " + b.mes(0) + "\nEmpregado\nBEATRIZ LIMA COSTA\nVENCIMENTOS DESCONTOS LÍQUIDO";
OCR["cnh-bia.pdf"] = "CARTEIRA NACIONAL DE HABILITAÇÃO\nNOME\nBEATRIZ LIMA COSTA\nCPF 529.982.247-25\nDATA NASCIMENTO 01/02/1988";
OCR["certidao-pedro.pdf"] = "REGISTRO CIVIL DAS PESSOAS NATURAIS\nCERTIDÃO DE NASCIMENTO\nNOME\nPEDRO LIMA COSTA\n" +
  "DATA DE NASCIMENTO 10/03/2017\nFILIAÇÃO BEATRIZ LIMA COSTA";
const thBia = novaThread("Certificado de bolsa 2027", "bia@exemplo.com",
  "Boa tarde! Solicito o certificado de bolsa para o meu filho Pedro, 4º ano do ensino fundamental, Escola Beta, ano letivo de 2027.",
  [pdf("cc-bia.pdf"), pdf("cnh-bia.pdf"), pdf("certidao-pedro.pdf")]);
ler();
const rBia = pedidoDa(thBia);
b.igual(rBia && campo(rBia, "tipoBeneficiario"), "FILHO", "filho reconhecido pelo texto e pela certidão");
b.igual(rBia && campo(rBia, "nomeBeneficiario"), "PEDRO LIMA COSTA", "nome completo do dependente tirado da certidão (o e-mail só diz \"Pedro\")");
b.ok(rBia && rBia.ESTADO !== "NAO_ENCONTRADO", "Beatriz é encontrada na base pelo CPF da CNH", rBia && rBia.ESTADO + " · " + pend(rBia));
b.ok(rBia && !/\bidade\b|24 anos/i.test(pend(rBia)), "9 anos: sem pendência de idade", rBia && pend(rBia));
/* 15/12/2026 (usuário: "o mais novo fica com 60%", "eu posso alterar", "Sim, pode implementar"): o e-mail não diz a
   ordem, então ela é SUGERIDA pela idade dos filhos do ano (VoucherPedidosJuntar.gs, t360) — antes a CCT perguntava. */
b.igual(rBia && campo(rBia, "ordemFilho"), "1", "o e-mail não diz se é o 1º, 2º ou 3º filho: sugere pela idade (um filho só no ano: 1º)");
b.ok(rBia && /^sugerido pela idade/.test(((dados(rBia).campos || {}).ordemFilho || {}).origem || ""), "com a origem dizendo que é sugestão");

/* ══════════════════════════════════════════════════════════════════════ */
b.fluxo("REGRAS · 4. Ilegível vira pedido de reenvio, nunca documento aceito");

OCR["cc-ana2.pdf"] = OCR["contracheque-ana.pdf"].replace("ANA MARIA SOUZA", "CLARA DIAS MOTA");
OCR["foto-rg.jpg"] = "   ";   // foto escura: o OCR não acha nada
const thIleg = novaThread("bolsa", "clara@exemplo.com",
  "Quero o voucher de Letras na Faculdade Multivix 2027/1. CPF 862.883.667-57",
  [pdf("cc-ana2.pdf"), jpg("foto-rg.jpg")]);
ler();
const rIleg = pedidoDa(thIleg);
const anexosIleg = JSON.parse((rIleg && rIleg.ANEXOS_JSON) || "[]");
const fotoRg = anexosIleg.find(a => a.nome === "foto-rg.jpg");
b.ok(fotoRg && fotoRg.legivel === false, "o RG ilegível aparece marcado como ilegível no painel", JSON.stringify(fotoRg));
b.ok(rIleg && rIleg.ESTADO !== "PRONTO", "com o RG ilegível o pedido NÃO fica pronto", rIleg && rIleg.ESTADO);
b.ok(rIleg && /RG|CNH|identidade|documento/i.test(pend(rIleg)), "a pendência pede o documento de novo", rIleg && pend(rIleg));
b.ok(rIleg && !/nome do curso/i.test(pend(rIleg)), "\"voucher de Letras\": o curso é reconhecido pelo nome", rIleg && pend(rIleg));

/* ══════════════════════════════════════════════════════════════════════ */
b.fluxo("REGRAS · 5. Não associado continua barrado");

OCR["cc-nair.pdf"] = "DEMONSTRATIVO DE PAGAMENTO\nCompetência " + b.mes(-1) + "\nNome do funcionário\nNAIR NOGUEIRA\nPROVENTOS LÍQUIDO";
OCR["rg-nair.pdf"] = "CARTEIRA DE IDENTIDADE\nNOME\nNAIR NOGUEIRA\nCPF 390.533.447-05";
const thNair = novaThread("voucher", "nair@exemplo.com", "Quero voucher de bolsa para Pedagogia 2027/1 na Faculdade Multivix.",
  [pdf("cc-nair.pdf"), pdf("rg-nair.pdf")]);
ler();
const rNair = pedidoDa(thNair);
b.ok(rNair && rNair.ESTADO !== "PRONTO", "Nair (na base, NÃO filiada) não fica pronta", rNair && rNair.ESTADO + " · " + pend(rNair));

/* ══════════════════════════════════════════════════════════════════════ */
b.fluxo("REGRAS · 6. Sem a propriedade, o caminho da IA é o de sempre");

g.PropertiesService.getScriptProperties().deleteProperty("VOUCHER_PEDIDOS_MOTOR");
const antes = iaSisgep;
let erro = "";
try { g.vpeExtrairPedido_("texto", [], ["2027/1"], []); } catch (e) { erro = String(e.message); }
b.igual(iaSisgep - antes, 1, "sem VOUCHER_PEDIDOS_MOTOR, vpeExtrairPedido_ chama a IA (vpeChamarIA_)");
b.ok(/credit balance/i.test(erro), "e o erro de crédito da IA aparece como antes", erro);


/* ── CASO REAL (14/12/2026, homologação): a escola escreve pedindo o certificado de uma aluna ── */
b.fluxo("REGRAS · caso real Marista Colatina (e-mail da escola, aluna do 7º ano, matrícula 2027)");
{
  const TXT = "--- Mensagem de cpnap3.colatina@maristabrasil.org ---\nAssunto: Solicitação de Certificado\nBoa tarde!\n\n" +
    "Preciso do certificado do sindicato para efetivar matrícula no colégio Marista de Colatina.\n7º Ano EFAF para matrícula 2027\n" +
    "Fabrícia Ronchetti de Souza\n\nAtenciosamente,\n\nCoordenação Pedagógica - NAP3 - Fabrício Vicente";
  OCR["declaracao-matricula.pdf"] = "COLEGIO MARISTA DE COLATINA\nDECLARACAO DE MATRICULA\nDeclaro para os devidos fins que a aluna esta pre matriculada no 7 ano do ensino fundamental para o ano letivo de 2027.";
  const abertos = g.vpePeriodosAbertos_(new Date(2026, 11, 14));
  const r = g.vpeRegrasExtrair_(TXT, ["Anexo 1: declaracao-matricula.pdf (application/pdf)"], abertos,
    [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: "eA==" } }]);
  b.igual(r.beneficiario.tipo, "FILHO", "7º ano → o beneficiário é dependente (quem trabalha não está no 7º ano)");
  b.igual(r.beneficiario.nome, "FABRICIA RONCHETTI DE SOUZA", "o nome solto na linha vira o nome da aluna");
  b.igual(r.modalidade, "ENSINO_FUNDAMENTAL", "EFAF = ensino fundamental");
  b.ok(String(r.periodo).indexOf("2027") === 0, "'matrícula 2027' → período de 2027", r.periodo + " (abertos: " + abertos.join(",") + ")");
  b.igual(r.instituicao_ensino, "Colégio Marista de Colatina", "'colégio Marista de Colatina' (com c minúsculo) é a instituição");
  b.ok(r.anexos[0].legivel === true, "documento com texto de tipo que as regras não conhecem NÃO é 'ilegível'", JSON.stringify(r.anexos[0]));
  b.ok(!/ilegível/.test(r.resumo), "e o resumo não diz 'ilegível'", r.resumo);
  b.igual(r.titular.nome, "", "o associado (pai/mãe) não aparece no e-mail da escola: fica em branco para a Secretaria");
}

b.fluxo("REGRAS · caso Jhuly (14/12/2026): 'no corpo do e-mail está dizendo Marketing e na conferência fala Psicologia'");
{
  const cur = (txt) => g.vprCurso_(txt, g.vpeNorm_(txt));
  const ANTIGA = "--- Mensagem de jhuly@multivix.edu.br ---\nAssunto: Solicitação desconto funcionário\nBom dia, gostaria do desconto em Psicologia.\n";
  const SIG = "Jhuly Simões Miranda\nMarketing\nCampus Vila Velha\nmultivix.edu.br";
  const NOVA = "--- Mensagem de jhuly@multivix.edu.br ---\nAssunto: RES: Solicitação desconto funcionário\nBoa tarde!\nPreciso do meu voucher correto com urgência.\n\n[cid:image001.png@01DC]\n" + SIG;
  let r = cur(ANTIGA + "\n" + NOVA);
  b.igual(r.curso, "", "Psicologia numa mensagem e Marketing na assinatura: NÃO escolhe sozinho");
  b.igual(r.cursosNaConversa, ["PSICOLOGIA", "MARKETING"], "e devolve os dois para a pessoa escolher (corpo antes da assinatura)");
  r = cur("--- Mensagem de a@b.com ---\nAssunto: Voucher\nQuero o voucher de Marketing na Multivix, 2027/1.\nAtenciosamente,\nAna");
  b.ok(r.curso === "MARKETING" && r.area === "HUMANAS" && r.modalidade === "GRADUACAO", "Marketing agora é curso reconhecido: graduação, Humanas", JSON.stringify(r));
  r = cur("--- Mensagem de a@b.com ---\nAssunto: Bolsa\nBoa tarde, segue o pedido de bolsa.\nAtt,\nCarla Souza\nPsicologia\n" +
    "--- Mensagem de a@b.com ---\nAssunto: RES: Bolsa\nCorrigindo: o curso é Psicologia mesmo.");
  b.igual(r.curso, "PSICOLOGIA", "o mesmo curso no corpo e na assinatura não é dúvida");
  b.igual(cur("Bolsa para Medicina Veterinária na UVV").curso, "MEDICINA VETERINARIA", "Medicina Veterinária não vira 'Medicina'");
  r = cur("Bolsa de Educação Física na Faesa");
  b.ok(r.curso === "EDUCACAO FISICA" && r.area === "HUMANAS", "Educação Física não vira 'Física'; área Humanas (decisão de 11/12)", JSON.stringify(r));
  const p = g.vprPartesConversa_(ANTIGA + "\n" + NOVA);
  b.ok(p.length === 2 && /urgência/.test(p[0].corpo) && /Marketing/.test(p[0].assinatura) && !/Marketing/.test(p[0].corpo),
    "a conversa é lida da mensagem mais nova para a mais antiga, com a assinatura separada", JSON.stringify(p[0]));

  /* O pedido inteiro: a dúvida vira aviso para a equipe, não pedido de curso à pessoa. */
  g.PropertiesService.getScriptProperties().setProperty("VOUCHER_PEDIDOS_MOTOR", "REGRAS");   // o fluxo 6 desligou
  const thJ = novaThread("Solicitação desconto funcionário", "Jhuly Miranda <jhuly@multivix.edu.br>",
    "Bom dia, gostaria do voucher de desconto em Psicologia.\n\nObrigada\n" + SIG, []);
  ler();
  const rJ = pedidoDa(thJ);
  b.ok(rJ && /Achei dois cursos na conversa: Psicologia e Marketing — escolha\./.test(pend(rJ)), "aviso: 'Achei dois cursos na conversa: Psicologia e Marketing — escolha.'", rJ && pend(rJ));
  b.ok(rJ && !/Nome do curso não informado/.test(pend(rJ)), "e NÃO pede o curso à pessoa", rJ && pend(rJ));
  b.igual(rJ && campo(rJ, "curso"), "", "o campo Curso fica vazio para a equipe escolher");
}

/* ── LEITOR: classificação por regra em pedidos típicos (14/12/2026) ── */
b.fluxo("LEITOR · regras sem IA: o que é pedido de voucher e o que não é");
{
  const f = SIM.leitor.leitorClassificarRegras_;
  const voucher = {
    "e-mail da escola (Marista)": "Assunto: Solicitação de Certificado\nPreciso do certificado do sindicato para efetivar matrícula no colégio Marista de Colatina.",
    "voucher direto": "Assunto: Voucher Bolsa de Estudos\nSolicito voucher para 2027/1, por gentileza.",
    "desconto de 50% na faculdade": "Assunto: Desconto faculdade\nComo faço para conseguir o desconto de 50% na faculdade? Sou professora.",
    "declaração para o desconto": "Assunto: declaração\nPreciso de uma declaração do sindicato para apresentar na escola do meu filho para conseguir o desconto"
  };
  Object.keys(voucher).forEach(k => b.igual(f(voucher[k]).tipo, "VOUCHER", k + " → VOUCHER (vai para os pedidos)"));
  const outro = {
    "desconto em folha": ["Assunto: desconto em folha\nA escola fez o desconto em folha da mensalidade sindical", "FINANCEIRO"],
    "desconto sindical da escola": ["Assunto: x\nO desconto da contribuição sindical da escola veio errado", "FINANCEIRO"],
    "ficha de sindicalização": ["Assunto: Ficha de sindicalização\nSegue ficha preenchida", "FILIACAO"],
    "propaganda": ["Assunto: Oferta imperdível\nClique para descadastrar", "PROPAGANDA"]
  };
  Object.keys(outro).forEach(k => b.igual(f(outro[k][0]).tipo, outro[k][1], k + " → " + outro[k][1] + " (não vira pedido de voucher)"));
}

b.fluxo("LEITOR · ligar/desligar pelo editor (projeto com mais de 50 propriedades)");
{
  const pr = SIM.leitor.PropertiesService.getScriptProperties();
  const antes = pr.getProperty("LEITOR_MOTOR");
  SIM.leitor.leitorDesligarMotorSemIA();
  b.ok(!pr.getProperty("LEITOR_MOTOR"), "Desligar apaga LEITOR_MOTOR (volta para a IA)");
  SIM.leitor.leitorLigarMotorSemIA();
  b.igual(pr.getProperty("LEITOR_MOTOR"), "REGRAS", "Ligar grava LEITOR_MOTOR = REGRAS");
  if (antes) pr.setProperty("LEITOR_MOTOR", antes);
}

b.fluxo("SISGEP · ligar/desligar o motor pelo editor (projeto com mais de 50 propriedades)");
{
  const pr = g.PropertiesService.getScriptProperties();
  const antes = pr.getProperty("VOUCHER_PEDIDOS_MOTOR");
  g.__usuarioAtivoEmail = "";
  let erro = ""; try { g.voucherDesligarMotorSemIA(); } catch (e) { erro = e.message; }
  b.ok(/editor/.test(erro) && pr.getProperty("VOUCHER_PEDIDOS_MOTOR") === antes, "visitante anônimo do app NÃO consegue mexer no motor", erro);
  g.__usuarioAtivoEmail = g.__donoDoProjetoEmail;
  g.voucherDesligarMotorSemIA();
  b.ok(!pr.getProperty("VOUCHER_PEDIDOS_MOTOR"), "no editor, o dono desliga (volta para a IA)");
  g.voucherLigarMotorSemIA();
  b.igual(pr.getProperty("VOUCHER_PEDIDOS_MOTOR"), "REGRAS", "no editor, o dono liga (REGRAS)");
  g.__usuarioAtivoEmail = undefined;
  if (antes) pr.setProperty("VOUCHER_PEDIDOS_MOTOR", antes);
}
b.resumo();
