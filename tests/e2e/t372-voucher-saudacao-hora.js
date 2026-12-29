/** t372 — e-mail do certificado: "dia / tarde / noite" pela hora do envio (16/12/2026, "tem que ajustar a flexão"). */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const { g } = b.subir({});
b.fluxo("a saudação acompanha a hora (Brasília)");
const em = (h) => g.voucherVotoDoPeriodo_(new Date(2026, 11, 16, h, 10));
b.igual(em(9), "Desejamos um excelente e abençoado dia!", "9h: dia");
b.igual(em(14), "Desejamos uma excelente e abençoada tarde!", "14h: tarde (uma … abençoada)");
b.igual(em(20), "Desejamos uma excelente e abençoada noite!", "20h: noite");
b.igual(em(2), "Desejamos uma excelente e abençoada noite!", "madrugada: noite");
const fs = require("fs"), path = require("path");
["VoucherEnvio.gs", "VoucherEnvioFamilia.gs"].forEach(f => {
  const s = fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
  b.ok(!/excelente e abençoado dia!<\/p>/.test(s) && /voucherVotoDoPeriodo_\(\)/.test(s), f + ": usa a saudação pela hora");
});
b.resumo();
