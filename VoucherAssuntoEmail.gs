/**
 * ASSUNTO DO E-MAIL DO CERTIFICADO — NOMINAL (pedido do usuário, 07/12/2026).
 *
 * "Para o aluno não poderia aparecer o número da bolsa, poderia ser nominal."
 * O assunto passa a dizer o nome do beneficiário em vez do protocolo. O corpo
 * do e-mail, o anexo e o registro continuam com o protocolo. Só o e-mail ao
 * aluno/responsável; o da escola (VoucherPdf.gs) não mudou.
 *
 * `itens`: lista de { beneficiario, nome, protocolo } (o "pronto" de VoucherEnvio).
 * Sem nome nenhum, cai no protocolo — nunca sai assunto vazio.
 */
function voucherAssuntoNominal_(itens) {
  var lista = (itens || []).filter(function (i) { return !!i; });
  var nomes = [];
  lista.forEach(function (i) {
    var n = String(i.beneficiario || i.nome || "").trim();
    if (n && nomes.indexOf(n) === -1) nomes.push(n);
  });
  var plural = lista.length > 1;
  var base = plural ? "Certificados de Bolsa de Estudo" : "Certificado de Bolsa de Estudo";
  if (nomes.length) return base + " — " + nomes.join(", ");
  var prots = lista.map(function (i) { return i.protocolo; }).filter(Boolean);
  return prots.length ? base + (plural ? " — protocolos " : " — protocolo ") + prots.join(", ") : base;
}
