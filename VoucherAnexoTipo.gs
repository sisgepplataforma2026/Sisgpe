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

/* RELEITURA, UMA VEZ, DOS PEDIDOS EM ABERTO cuja foto/PDF não foi para a IA por causa do tipo genérico (15/12/2026,
   usuário: "corrige tudo"). Ex.: Jhuly — "WhatsApp Image….jpeg" ficou "Outro · ilegível" e a identidade constava
   como faltando. Roda sozinha na próxima leitura da caixa (vpjCascata_), aos poucos (até 3 por vez, ~60 s), e
   continua de onde parou (Script Property VPA_RELER = cursor ou "FEITO"). Relê pelo mesmo vpeProcessarThread_: as
   correções da equipe (editados) continuam valendo; "aguardando" só sai se ficar pronto. Chama a IA (custo pequeno). */
function vpaPrecisaReler_(r) {
  if ([VPE_ESTADOS.CONCLUIDO, VPE_ESTADOS.EMITIDO, VPE_ESTADOS.IGNORADO].indexOf(String(r.ESTADO)) > -1) return false;
  return vpeJson_(r.ANEXOS_JSON, []).some(function (a) {
    var real = vpeTipoDoArquivo_(a.tipo, a.nome);
    return !a.lidoPelaIA && real !== String(a.tipo || "").toLowerCase() &&
      (real === "application/pdf" || VPE_TIPOS_IMAGEM.indexOf(real) > -1);
  });
}
function vpaRelerFotos_(opcoes) {
  opcoes = opcoes || {};
  var props = PropertiesService.getScriptProperties(), marca = String(props.getProperty("VPA_RELER") || "");
  if (marca === "FEITO") return { feito: true, relidos: 0 };
  var sh = vpeAba_(), inicio = Date.now(), r = { relidos: 0, faltam: 0 }, cursor = marca;
  var lista = vpeLinhas_(sh).filter(function (x) { return String(x.ID_PEDIDO) > cursor && String(x.ID_PEDIDO) !== opcoes.pular && vpaPrecisaReler_(x); })
    .sort(function (a, b) { return String(a.ID_PEDIDO) < String(b.ID_PEDIDO) ? -1 : 1; });
  var eraCascata = VPJ_CASCATA;
  VPJ_CASCATA = true;
  try {
    for (var i = 0; i < lista.length; i++) {
      if (r.relidos >= (opcoes.max || 3) || Date.now() - inicio > (opcoes.limiteMs || 60000)) { r.faltam = lista.length - i; break; }
      var reg = lista[i], antes = reg.ESTADO, resp = reg.RESPOSTA_SUGERIDA;
      cursor = String(reg.ID_PEDIDO);
      try {
        var th = vpeFonteConversa_(reg.THREAD_ID);
        if (!th) continue;
        var novo = vpeProcessarThread_(th, vpeEntrantes_(th, vpeEnderecosNossos_()), reg, vpeCriarBuscaAssociado_(), sh);
        if (antes === VPE_ESTADOS.AGUARDANDO && novo.ESTADO !== VPE_ESTADOS.PRONTO) {
          novo.ESTADO = antes; novo.RESPOSTA_SUGERIDA = resp; vpeGravar_(novo, sh);
        }
        r.relidos++;
      } catch (e) { Logger.log("vpaRelerFotos_ " + reg.ID_PEDIDO + ": " + e.message); }
    }
  } finally {
    VPJ_CASCATA = eraCascata;
    props.setProperty("VPA_RELER", r.faltam ? cursor : "FEITO");
  }
  r.feito = !r.faltam;
  return r;
}
/** Pelo editor do Apps Script (Executar), se não quiser esperar a próxima leitura da caixa. */
function voucherRelerFotosNaoLidas() {
  vpeMotorSoNoEditor_();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) { Logger.log("A leitura da caixa está rodando — tente de novo em um minuto."); return; }
  try {
    var r = vpaRelerFotos_({ max: 20, limiteMs: 240000 });
    Logger.log("Pedidos relidos: " + r.relidos + (r.faltam ? ". Faltam " + r.faltam + " — execute de novo." : ". Terminou."));
  } finally { lock.releaseLock(); }
}
