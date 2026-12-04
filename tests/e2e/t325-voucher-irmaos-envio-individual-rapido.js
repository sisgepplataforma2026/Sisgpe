/**
 * VOUCHER · LISTA DE IRMÃOS NO ENVIO INDIVIDUAL SEM VARRER O SISTEMA INTEIRO (02/12/2026; "sim" do usuário para voucherIrmaosProntosParaEnvio). Medido: com 102 emitidos a função fazia 308 leituras da
 * planilha (voucherDadosEnvio_ de TODO emitido) e a opção "Mais certificados prontos deste associado" levava ~1 min para aparecer. Prova (emulador): (1) o RESULTADO é o mesmo de antes — irmão pronto,
 * irmão com outro e-mail, já enviado fora, outro titular fora, protocolo sem solicitação ainda conferido; (2) as leituras caem de ~300 para poucas, e não crescem com o tamanho do sistema.
 * NÃO PROVA o ganho em segundos (só a produção mede).
 */
const gas = require("./gas.js");
const b = require("./base");
let lidas = 0;
const getV = gas.Range.prototype.getValues; gas.Range.prototype.getValues = function () { lidas++; return getV.call(this); };
const { g } = b.subir({}); b.seedUsuarios(g); const TOKEN = b.logar(g, "wanderson"); g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
function gravar(aba, c) { const sh = ss.getSheetByName(aba); const cab = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map((x)=>String(x||"").trim()); sh.getRange(sh.getLastRow()+1,1,1,cab.length).setValues([cab.map((x)=>c[x]!==undefined?c[x]:"")]); }
function criar(proto, cpf, nome, benef, email, semSolicitacao) {
  if (!semSolicitacao) gravar("Voucher_Solicitacoes", { ID_SOLICITACAO: "S"+proto, NUMERO_PROTOCOLO: proto, CPF_SOLICITANTE: cpf, NOME_SOLICITANTE: nome, EMAIL: email, NOME_BENEFICIARIO: benef, TIPO_BENEFICIARIO: "FILHO", INSTITUICAO_ENSINO: "ESC", CURSO: "F", PERIODO_REFERENCIA: "2027", STATUS_SOLICITACAO: "APROVADO" });
  gravar("Voucher_Emitidos", { ID_EMISSAO: "E"+proto, DATA_EMISSAO: "02/12/2026 05:00", PROTOCOLO: proto, ID_SOLICITACAO: "S"+proto, NOME_SOLICITANTE: nome, CPF: cpf, TIPO_DOCUMENTO: "CERTIFICADO", CODIGO_VALIDACAO: "C"+proto, LINK_ARQUIVO: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz01234"+(String(proto).length%10)+"/view", PERCENTUAL: "70", USUARIO: "w" });
}
const TIT = "11144477735";
criar("60", TIT, "TITULAR", "FILHA A", "mae@e.org");
criar("61", TIT, "TITULAR", "FILHA B", "mae@e.org");          // irmã pronta, mesmo e-mail
criar("62", TIT, "TITULAR", "FILHA C", "outro@e.org");         // irmã pronta, e-mail diferente
criar("63", TIT, "TITULAR", "FILHA D", "mae@e.org");           // irmã que já foi enviada (fica de fora)
criar("70", "52998224725", "OUTRA", "FILHO X", "x@e.org");     // outro titular (fora)
criar("64", TIT, "TITULAR", "FILHA E", "mae@e.org", true);     // emitida sem linha em Solicitações: continua sendo conferida (e fica de fora: sem CPF de titular achado)
g.voucherEnvioLoteExecutar(["63"], {}, TOKEN);
const rotulo = (r) => (r.irmaos || []).map((i) => i.protocolo + ":" + (i.mesmoEmail ? "mesmo" : "outro")).sort().join(",");
const r1 = g.voucherIrmaosProntosParaEnvio("60", TOKEN);
b.fluxo("IRMÃOS · mesmo resultado de antes");
b.igual(rotulo(r1), "61:mesmo,62:outro", "acha as irmãs prontas (61 e 62), diz que 62 tem outro e-mail; 63 (já enviada) e 70 (outro titular) ficam de fora", rotulo(r1));
b.ok(r1.irmaos.every((i) => i.beneficiario && i.curso === "F" && i.periodo), "cada irmã vem com beneficiário, curso e período");
const sozinha = g.voucherIrmaosProntosParaEnvio("70", TOKEN);
b.igual((sozinha.irmaos || []).length, 0, "quem não tem irmãos recebe lista vazia");

b.fluxo("IRMÃOS · as leituras não crescem com o sistema");
let base = null;
for (const n of [0, 100]) {
  for (let i = 0; i < n; i++) criar(String(1000 + i), String(20000000000 + i * 7919).slice(0, 11), "OUTRO " + i, "BEN " + i, "o" + i + "@e.org");
  lidas = 0; const r = g.voucherIrmaosProntosParaEnvio("60", TOKEN);
  b.ok(rotulo(r) === "61:mesmo,62:outro", "com " + (n + 6) + " emitidos o resultado é o mesmo", rotulo(r));
  if (base === null) base = lidas;
  b.ok(lidas === base && lidas <= 24, "com " + (n + 6) + " emitidos: " + lidas + " leituras, as mesmas de com 6 (antes: ~3 por emitido, 308 com 102)", "leituras: " + lidas + " · base: " + base);
}
b.resumo(); process.exit(process.exitCode || 0);
