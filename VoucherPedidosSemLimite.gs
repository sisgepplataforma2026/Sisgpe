// ============================================================================
// ARQUIVO: VoucherPedidosSemLimite.gs
// NENHUM PEDIDO DE VOUCHER DO SEMESTRE FICA SEM APARECER (28/12/2026)
//
// A leitura da caixa olhava só as 200 conversas mais recentes da ponte. Com 632, 212 conversas desde 01/10/2026 nunca viraram pedido na tela
// (e 4 pedidos antigos nunca viram a resposta da pessoa). Usuário, 28/12/2026: "sim" para tirar o limite e trazer para a Entrada.
//
// COMO: as 200 mais recentes, como sempre + das outras: (1) todas as que têm mensagem nova em pedido que já existe; (2) as que nunca viraram
// pedido, da mais nova para a mais antiga, VPLS_POR_VEZ a cada leitura (cada uma leva ~20 s com os anexos; o limite do Google é 6 min).
// FICA DE FORA: conversa sem mensagem no semestre corrente (usuário: "não tem que buscar o e-mail antigo") e conversa cujos documentos já
// foram juntados a um pedido da mesma pessoa (VoucherPedidosMesmaPessoa.gs). Quem já tem bolsa sai sozinho pela rotina de sempre.
// Nada é enviado. Chamado por vpeLerCaixa_ (1 linha). Teste: tests/e2e/t398-sem-limite-de-200.js
// ============================================================================
var VPLS_TOPO = 200, VPLS_POR_VEZ = 8;

function vplsInicioSemestre_() {
  var hoje = Date.now(), m = 0;
  Object.keys(VPOE_INICIO_SEMESTRE).forEach(function (k) { var t = new Date(VPOE_INICIO_SEMESTRE[k] + "T00:00:00-03:00").getTime(); if (t <= hoje && t > m) m = t; });
  return m;
}

/** As conversas que esta leitura vai olhar. */
function vplsConversas_(todas, porThread, nossos, opcoes) {
  if (opcoes.soThread || opcoes.max) return todas.slice(0, opcoes.max || VPLS_TOPO);
  var base = todas.slice(0, VPLS_TOPO), resto = todas.slice(VPLS_TOPO);
  if (!resto.length) return base;
  var desde = vplsInicioSemestre_(), juntada = {}, mudaram = [], nunca = [];
  Object.keys(porThread).forEach(function (k) {
    var r = porThread[k];
    if (String(r.ANEXOS_JSON || "").indexOf('"fora"') === -1) return;
    (vpeJson_(r.ANEXOS_JSON, []) || []).forEach(function (a) {
      if (a.fora) juntada[a.fora.thread] = Math.max(juntada[a.fora.thread] || 0, vppsTs_(r.ATUALIZADO_EM));
    });
  });
  resto.forEach(function (th) {
    var e = vpeEntrantes_(th, nossos);
    if (!e.length) return;
    var u = e[e.length - 1], id = String(th.getId()), reg = porThread[id], quando = u.getDate().getTime();
    if (reg) { if (String(reg.ULTIMA_MENSAGEM_ID) !== String(u.getId())) mudaram.push(th); return; }
    if (!(quando >= desde) || (juntada[id] && quando <= juntada[id])) return;
    nunca.push({ th: th, quando: quando });
  });
  nunca.sort(function (a, b) { return b.quando - a.quando; });
  return base.concat(mudaram, nunca.slice(0, VPLS_POR_VEZ).map(function (x) { return x.th; }));
}
