/**
 * "Desejamos um excelente e abençoado dia!" conforme a HORA do envio (16/12/2026).
 * O usuário, vendo um certificado que saiu às 20h: "tem que ajustar a flexão". Dia até 12h, tarde até 18h, noite
 * depois — horário de Brasília. Usado no e-mail do certificado (VoucherEnvio.gs e VoucherEnvioFamilia.gs).
 */
function voucherVotoDoPeriodo_(quando) {
  var h = Number(Utilities.formatDate(quando || new Date(), "America/Sao_Paulo", "H"));
  if (h >= 5 && h < 12) return "Desejamos um excelente e abençoado dia!";
  if (h >= 12 && h < 18) return "Desejamos uma excelente e abençoada tarde!";
  return "Desejamos uma excelente e abençoada noite!";
}
