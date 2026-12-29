/* ═══ INSTITUIÇÃO DE ENSINO = ESCOLA DO TITULAR (28/12/2026) ═══
   Usuário: "Tem que buscar a mesma escola do titular, salvo quando não for da mesma rede". Tabela aprovada no mesmo dia:
   - o e-mail não diz a instituição (ou diz só o nome da rede: "SALESIANO", "MULTIVIX") → a escola do titular;
   - o e-mail diz outra unidade da mesma rede → fica a do e-mail, com "mesma rede do titular";
   - não é reconhecida como da mesma rede → fica a do e-mail, com "confira";
   - não se sabe onde o titular trabalha → a tela sugere a do e-mail em "Escola onde trabalha" (VoucherPedidosEmailUI).
   Mesma rede = a mesma raiz de CNPJ no cadastro de escolas, ou nome próprio em comum. Sempre editável, origem à vista. */
var VPMR_IGNORA = " LTDA ME EIRELI EPP SA DE DA DO DOS DAS COLEGIO ESCOLA CENTRO EDUCACIONAL INSTITUTO ENSINO SOCIEDADE ASSOCIACAO " +
  "UNIDADE EDUCACAO FACULDADE FACULDADES REDE UNIVERSITARIO UNIVERSIDADE INFANTIL FUNDAMENTAL MEDIO SUPERIOR PESQUISA EXTENSAO EMPRESA " +
  "BRASILEIRA BRASIL BRASILEIRO FUNDACAO MATRIZ FILIAL CAMPUS NOSSA SENHORA SAO SANTA SANTO JARDIM VILA VELHA VITORIA SERRA CARIACICA GUARAPARI " +
  "COLATINA LINHARES CACHOEIRO ITAPEMIRIM MATEUS ESPIRITO GRUPO SISTEMA FUNCIONARIO UNIAO COMUNIDADE NOVA NOVO ";

function vpmrPalavras_(t) {
  return vpeNorm_(t).split(" ").filter(function (p, i, a) { return p.length > 2 && a.indexOf(p) === i; });
}
function vpmrProprias_(t) { return vpmrPalavras_(t).filter(function (p) { return VPMR_IGNORA.indexOf(" " + p + " ") === -1; }); }

/** titular: { nome, achada } · devolve "IGUAL" (é a escola do titular ou só o nome da rede), "REDE" ou "CONFIRA". */
function vpmrComparar_(inst, escola, achada, buscarEscola) {
  var nomes = [escola, achada && achada.nome, achada && achada.fantasia].filter(Boolean);
  var pi = vpmrPalavras_(inst), propI = vpmrProprias_(inst);
  if (nomes.some(function (n) { return vpeNorm_(n) === vpeNorm_(inst); })) return "IGUAL";
  var comum = nomes.some(function (n) { var x = vpmrProprias_(n); return propI.some(function (p) { return x.indexOf(p) > -1; }); });
  /* todas as palavras que dizem algo estão no nome da escola do titular: é ela, escrita mais curta */
  var tipo = " COLEGIO ESCOLA CENTRO EDUCACIONAL INSTITUTO FACULDADE FACULDADES UNIVERSITARIO UNIVERSIDADE ENSINO FUNDAMENTAL MEDIO INFANTIL REDE GRUPO BRASIL FUNCIONARIO ";
  /* "Centro Universitário Salesiano" não é o "Colégio Salesiano": nível diferente, outra unidade da rede */
  function sup(t) { return /UNIVERSI|FACULDADE/.test(vpeNorm_(t)); }
  function bas(t) { return /COLEGIO|ESCOLA/.test(vpeNorm_(t)); }
  var outroNivel = (sup(inst) && !nomes.some(sup)) || (bas(inst) && !sup(inst) && nomes.some(sup) && !nomes.some(bas));
  var util = pi.filter(function (p) { return tipo.indexOf(" " + p + " ") === -1; });
  if (comum && !outroNivel && util.length && nomes.some(function (n) { var x = vpmrPalavras_(n); return util.every(function (p) { return x.indexOf(p) > -1; }); })) return "IGUAL";
  if (comum) return "REDE";
  var raiz = achada ? String(achada.cnpj || "").replace(/\D/g, "").slice(0, 8) : "";
  if (raiz.length === 8 && typeof buscarEscola === "function") {
    var r = buscarEscola("", inst) || {};
    var l = r.achada ? [r.achada] : (r.parecidas || []);
    if (l.some(function (e) { return String(e.cnpj || "").replace(/\D/g, "").slice(0, 8) === raiz; })) return "REDE";
  }
  return "CONFIRA";
}

/** { valor, origem, doTitular } — a instituição do pedido. dito: a do e-mail (ou da memória), com a origem dela. */
function vpmrInstituicao_(dito, origemDito, escola, achada, buscarEscola) {
  dito = String(dito || "").trim(); escola = String(escola || "").trim();
  if (!escola) return { valor: dito, origem: origemDito, doTitular: false };
  if (!dito) return { valor: escola, origem: "a mesma escola do titular", doTitular: true };
  var c = vpmrComparar_(dito, escola, achada, buscarEscola);
  if (c === "IGUAL") return { valor: escola, origem: "a mesma escola do titular (" + (/mem[oó]ria/.test(origemDito) ? "memória" : "no e-mail") + ": " + dito + ")", doTitular: true };
  return { valor: dito, origem: origemDito + (c === "REDE" ? " — mesma rede do titular" : " — não é a escola do titular nem reconheci a mesma rede; confira"), doTitular: false };
}

/* Os pedidos que já estavam parados só esperando a instituição: reconfere os que têm a escola do titular (no máximo 8 por leitura
   automática). Não envia nada. Quem já recebeu pedido de documento (AGUARDANDO) não é tocado. */
function vpmrReconferirAntigos_() {
  var n = 0;
  try {
    vpeLinhas_().forEach(function (r) {
      if (n >= 8 || [VPE_ESTADOS.FALTA_DOC, VPE_ESTADOS.PRECISA_VOCE].indexOf(String(r.ESTADO)) === -1) return;
      if (String(r.PENDENCIAS_JSON || "").indexOf("\"INSTITUICAO\"") === -1) return;
      var d = vpeJson_(r.DADOS_JSON, {}) || {};
      if (!d.extracao || !d.campos || !d.campos.escola || !String(d.campos.escola.valor || "").trim()) return;
      n++;
      try { vpeReavaliar_(r, {}, ""); vpeGravar_(r); } catch (e1) { Logger.log("vpmr: " + e1.message); }
    });
  } catch (e) { Logger.log("vpmr: " + e.message); }
  return n;
}
