/**
 * TESTE — LOGO NO CABEÇALHO DO RECIBO (07/12/2026)
 * Desenho aprovado: docs/mock-recibo-logo-no-cabecalho.png. Vale para os dois tipos
 * (processo judicial e recibo diverso) porque os dois montam o HTML por
 * gerarHtmlReciboCompleto_. Sem imagem de verdade, o cabeçalho sai como sempre saiu.
 */
const b = require("./base");
const { fluxo, passo, ok, resumo } = b;
const { g } = b.subir({});

const base = {
  numero: "REC-1", nome: "MARIA", cpf: "123.456.789-00", valorFmt: "10,00", valorExt: "dez reais",
  textoPgto: "via PIX", formaPagamento: "PIX", processo: "1/2024", empresa: "X LTDA",
  iniciais: "M", dataHoje: "7 de dezembro de 2026", codigo: "C1", assBase64: "", assMime: "image/png"
};
const cab = (h) => h.slice(h.indexOf('<div class="th">'), h.indexOf('<div class="tv">'));

fluxo("RECIBO · logo no cabeçalho");

for (const diverso of [false, true]) {
  const rot = diverso ? "recibo diverso" : "recibo de processo";
  passo(rot);
  const com = g.gerarHtmlReciboCompleto_(Object.assign({}, base, { isReciboDiverso: diverso, logoBase64: "QUJD", logoMime: "image/png" }), false);
  const sem = g.gerarHtmlReciboCompleto_(Object.assign({}, base, { isReciboDiverso: diverso, logoBase64: "", logoMime: "image/jpeg" }), false);
  const pdf = g.gerarHtmlReciboCompleto_(Object.assign({}, base, { isReciboDiverso: diverso, logoBase64: "QUJD", logoMime: "application/pdf" }), false);
  ok(/data:image\/png;base64,QUJD/.test(cab(com)), "com imagem: o logo está no cabeçalho");
  ok(/SINDEDUCAÇÃO-ES/.test(cab(com)) && /CNPJ: 31\.815\.780\/0001-51/.test(cab(com)), "o nome e o CNPJ continuam no cabeçalho");
  ok(!/<img/.test(cab(sem)), "sem logo: nenhum <img> no cabeçalho");
  ok(!/<img/.test(cab(pdf)), "arquivo que não é imagem (PDF) não vira <img>");
  ok(cab(sem) === cab(pdf), "sem logo utilizável, o cabeçalho é idêntico nos dois casos");
  ok(/<div class="th-inner">\s*<div class="th-nome">/.test(cab(sem)), "sem logo: o cabeçalho é exatamente o de antes");
  const abre = (com.match(/<div/g) || []).length, fecha = (com.match(/<\/div>/g) || []).length;
  ok(abre === fecha, "com logo: <div> abertas e fechadas batem", abre + " / " + fecha);
  const abre2 = (sem.match(/<div/g) || []).length, fecha2 = (sem.match(/<\/div>/g) || []).length;
  ok(abre2 === fecha2, "sem logo: <div> abertas e fechadas batem", abre2 + " / " + fecha2);
  ok(com.replace(cab(com), "") === sem.replace(cab(sem), ""), "fora do cabeçalho, nada mudou (corpo, assinatura, rodapé)");
}
resumo();
process.exit(process.exitCode || 0);
