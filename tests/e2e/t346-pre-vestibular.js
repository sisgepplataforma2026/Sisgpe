/**
 * PRÉ-VESTIBULAR NAS TELAS E LISTAS DE VOUCHER (11/12/2026).
 * O usuário: "Precisamos incluir o Pré Vestibular", regra "100/100/60" (a regra já existia em Voucher.gs; faltava nas telas de
 * emissão manual, edição e filtro, e nas listas do servidor). Prova: a regra dá 100/100/60 e recusa a 4ª ordem; as listas do
 * servidor aceitam PRE_VESTIBULAR uma vez só (sem duplicar); o rótulo sai legível; cada <select> que lista os níveis tem a opção.
 * NÃO prova: a aparência das telas no navegador, nem o texto do certificado (não foi alterado).
 */
const fs = require("fs");
const b = require("./base");
const { g } = b.subir({});
b.fluxo("PRÉ-VESTIBULAR · regra e listas");
const reg = (ordem) => g.calcularRegraVoucher_({ modalidade: "PRE_VESTIBULAR", ordemFilho: ordem, tipoBeneficiario: "FILHO", idade: 17, situacaoSindical: "ASSOCIADO" });
b.igual([reg("1").percentual, reg("2").percentual, reg("3").percentual], ["100", "100", "60"], "regra 100/100/60 (1º, 2º, 3º filho)");
b.igual(reg("4").apto, false, "o 4º é recusado");
b.igual(g.VPE_MODALIDADES.filter(m => m === "PRE_VESTIBULAR").length, 1, "a lista da leitura por e-mail tem PRE_VESTIBULAR uma vez só");
b.ok(g.VEDIT_MODALIDADES.indexOf("PRE_VESTIBULAR") > -1, "a edição de solicitação aceita PRE_VESTIBULAR");
b.igual(g.voucherModalidadeTexto_("PRE_VESTIBULAR"), "Pré-Vestibular", "rótulo legível");

b.fluxo("PRÉ-VESTIBULAR · selects das telas");
const html = fs.readFileSync(__dirname + "/../../Scripts_Certificado.html", "utf8");
b.igual((html.match(/<option value="PRE_VESTIBULAR">/g) || []).length, 3, "as três listas de nível (filtro, emissão manual e a montada por script) têm a opção");
b.ok(/\+\s*'<option value="PRE_VESTIBULAR">Pré-Vestibular<\/option>'/.test(html), "a lista montada por script (nível novo) também");
b.ok(/\['PRE_VESTIBULAR','Pré-Vestibular'\]/.test(html), "o quadro de edição (Curso e desconto) também");
b.ok(/PRE_VESTIBULAR:'Pré-Vestibular'/.test(html), "e o rótulo do nível na lista");
b.resumo();
