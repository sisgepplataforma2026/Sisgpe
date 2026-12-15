/**
 * O TIPO DE VERDADE DE UM ANEXO (15/12/2026). Usuário: "Não estou conseguindo abrir os arquivos em nova página pelo
 * ver" — o "WhatsApp Image ….jpeg" da conferência só oferecia Baixar/Google Drive: o e-mail (celular, WhatsApp) manda
 * a foto como "application/octet-stream", e a tela só desenha (e abre em nova guia) o que diz image/… ou PDF.
 * Quando o tipo é genérico, vale a extensão do nome. Tipo específico (image/png, application/pdf…) não é trocado.
 * Usado no "Ver" do pedido de voucher (voucherPedidosAnexo). Teste: tests/e2e/t362-anexo-tipo-generico.js.
 */
function vpeTipoDoArquivo_(tipo, nome) {
  tipo = String(tipo || "").toLowerCase().trim();
  if (tipo === "image/jpg" || tipo === "image/pjpeg") return "image/jpeg";
  if (tipo && !/octet-stream|^application\/(x-)?(download|binary|unknown)|^binary/.test(tipo)) return tipo;
  var ext = (String(nome || "").toLowerCase().match(/\.([a-z0-9]+)\s*$/) || [])[1];
  var porExt = { jpg: "image/jpeg", jpeg: "image/jpeg", jfif: "image/jpeg", png: "image/png", gif: "image/gif",
                 webp: "image/webp", pdf: "application/pdf" }[ext];
  return porExt || tipo || "application/octet-stream";
}
