// ============================================================================
// ARQUIVO: VoucherPedidosRegrasExtra.gs
// DUAS LEITURAS A MAIS DO MOTOR DE REGRAS (23/12/2026). Código novo; é chamado por uma linha cada em vpeRegrasExtrair_.
//
// O usuário (23/12/2026, "Pode editar"): o motor sem IA deixava em branco o que o próprio texto responde:
//   "Bolsa dependente para NATHAN …"          → nome do beneficiário
//   "iniciará no segundo semestre"            → semestre
// Só PREENCHE o que ficou vazio; nunca troca o que as regras já acharam. A Secretaria continua conferindo e editando.
// ============================================================================

var VPRX_PARAR_ = /^(MIM|ELE|ELA|NOS|VOCE|VOCES|O|A|OS|AS|UM|UMA|FAVOR|FAZER|SER|ESTE|ESTA|ESSE|ESSA|CURSO|SEGUNDO|PRIMEIRO|ANO|SEMESTRE|ESCOLA|FACULDADE|UNIVERSIDADE|NOVEMBRO|DEZEMBRO|JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|2026|2027)$/;

/** "Bolsa/voucher/certificado/desconto … para NOME" → NOME (normalizado), ou "". Só maiúscula inicial ou tudo maiúsculo. */
function vprNomeParaDe_(texto) {
  var t = String(texto || "");
  var m = t.match(/\b(?:bolsa|voucher|certificado|desconto|benef[ií]cio)\b[^.\n]{0,40}?\bpara\s+(?:o\s+|a\s+)?([^\n.,;:!?()]{2,80})/i);
  if (!m) return "";
  var palavras = m[1].trim().split(/\s+/), nome = [];
  for (var i = 0; i < palavras.length && nome.length < 6; i++) {
    var p = palavras[i];
    if (/^(d[aeo]s?|e)$/i.test(p) && nome.length) { nome.push(p); continue; }
    if (!/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-Za-zÁÉÍÓÚÂÊÔÃÕÇáéíóúâêôãõç']+$/.test(p)) break;
    if (VPRX_PARAR_.test(vpeNorm_(p))) break;
    nome.push(p);
  }
  while (nome.length && /^(d[aeo]s?|e)$/i.test(nome[nome.length - 1])) nome.pop();
  return nome.length ? vpeNorm_(nome.join(" ")) : "";
}

/** "iniciará no segundo semestre" (sem ano) → o semestre ABERTO que termina em /1 ou /2, se houver um só. Fala do curso em andamento não conta. */
function vprPeriodoPorSemestre_(tn, abertos) {
  var m = String(tn || "").match(/(?:INICI|COMEC|PROXIM|A PARTIR|PARA O|VOU ENTRAR|VAI INICIAR)[A-Z ]{0,30}?\b(1|PRIMEIR[OA]?|2|SEGUND[OA]?)\s*(?:O|º|°)?\s*SEMESTRE\b/);
  if (!m) return "";
  var fim = /^(1|PRIMEIR)/.test(m[1]) ? "/1" : "/2";
  var c = (abertos || []).filter(function (p) { return String(p).slice(-2) === fim; });
  return c.length === 1 ? c[0] : "";
}
