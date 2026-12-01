// ============================================================================
// ARQUIVO: VoucherBuscaPessoas.gs
// BUSCA POR NOME DE QUEM JÁ TEVE VOUCHER — 01/12/2026 (desenho aprovado: docs/mock-busca-pessoas-voucher.png)
//
// PEDIDO DO USUÁRIO: "quando eu for fazer uma nova solicitação, quando digitar o nome da pessoa, ele automaticamente vai buscar nos cadastros
// que foram realizados nas solicitações anteriores?" Hoje a busca por nome (voucherBuscarAssociado) olha só a base de Associados; quem já teve
// voucher e não está lá (dependente, pessoa não sindicalizada) só aparecia pelo CPF completo do titular (voucherMemoriaAssociado).
//
// O QUE FAZ: lê Voucher_Solicitacoes (cada linha guarda titular E beneficiário) e devolve, para o texto digitado, pessoas das solicitações
// anteriores — SOMENTE LEITURA, nada é gravado. Dois tipos de achado:
//   TITULAR     o nome casa com o solicitante, e o CPF dele NÃO está na base de Associados (quem está lá já aparece na busca de sempre — sem duplicar);
//   DEPENDENTE  o nome casa com o beneficiário (filho, enteado, cônjuge…) de um titular; entra mesmo se o titular é associado, porque o
//               dependente não está na base de Associados.
// Cada item traz o TITULAR (CPF, nome, contato, escola) — escolher na tela preenche o titular e o fluxo que já existe (voucherMemoriaAssociado)
// oferece a família para renovar. A origem fica à vista na tela. A filiação continua conferida como sempre: escolher alguém aqui NÃO libera nada.
//
// Função NOVA. voucherBuscarAssociado, voucherMemoriaAssociado e as funções de salvar NÃO foram alteradas — REGRA Nº -3.
// ============================================================================

function voucherBuscaPessoasCpf11_(v) {
  var d = String(v || "").replace(/\D/g, "");
  return d && d.length < 11 ? ("00" + d).slice(-11) : d;
}

function voucherBuscarPessoasHistorico(termo, tokenSessao) {
  exigirModulo_(tokenSessao, "beneficios", false);
  try {
    var busca = voucherInstNormalizar_(termo);
    var digitos = String(termo || "").replace(/\D/g, "");
    if (busca.length < 3 && digitos.length < 3) return { ok: true, itens: [] };

    var ss = SpreadsheetApp.openById(PLANILHA_ID);
    var sh = ss.getSheetByName(VOUCHER_ABA_SOLICITACOES);
    if (!sh || sh.getLastRow() < 2) return { ok: true, itens: [] };

    var tudo = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
    var cab = tudo[0].map(function (c) { return String(c || "").trim(); });
    var I = {};
    ["CPF_SOLICITANTE", "NOME_SOLICITANTE", "NOME_BENEFICIARIO", "TIPO_BENEFICIARIO", "SITUACAO_SINDICAL", "EMAIL", "TELEFONE",
     "ESCOLA_SELECIONADA", "MODALIDADE", "CURSO", "PERIODO_REFERENCIA"].forEach(function (n) { I[n] = cab.indexOf(n); });
    function v(linha, n) { return I[n] < 0 ? "" : linha[I[n]]; }

    var grupos = {}, ordem = [];
    for (var l = tudo.length - 1; l >= 1; l--) {                       // da mais recente para a mais antiga
      var linha = tudo[l];
      var cpf = voucherBuscaPessoasCpf11_(v(linha, "CPF_SOLICITANTE"));
      var nomeTit = String(v(linha, "NOME_SOLICITANTE") || "").trim();
      if (!cpf && !nomeTit) continue;
      var nomeBen = String(v(linha, "NOME_BENEFICIARIO") || "").trim();
      var tipo = String(v(linha, "TIPO_BENEFICIARIO") || "").trim().toUpperCase();
      var casaTit = (busca.length >= 3 && voucherInstNormalizar_(nomeTit).indexOf(busca) > -1) ||
                    (digitos.length >= 3 && cpf.indexOf(digitos) > -1);
      var ehDep = nomeBen && tipo && tipo !== "TITULAR" && voucherInstNormalizar_(nomeBen) !== voucherInstNormalizar_(nomeTit);
      var casaDep = ehDep && busca.length >= 3 && voucherInstNormalizar_(nomeBen).indexOf(busca) > -1;
      if (!casaTit && !casaDep) continue;

      var chave = cpf || ("n" + voucherInstNormalizar_(nomeTit));
      var g = grupos[chave];
      if (!g) {
        g = grupos[chave] = {
          cpf: cpf, nome: nomeTit, email: String(v(linha, "EMAIL") || "").trim(), telefone: String(v(linha, "TELEFONE") || "").trim(),
          escola: String(v(linha, "ESCOLA_SELECIONADA") || "").trim(), situacao: String(v(linha, "SITUACAO_SINDICAL") || "").trim(),
          titular: false, deps: {}, depOrdem: []
        };
        ordem.push(chave);
      }
      var bolsa = { modalidade: String(v(linha, "MODALIDADE") || "").trim(), curso: String(v(linha, "CURSO") || "").trim(),
        periodo: (typeof voucherPeriodoTexto_ === "function") ? voucherPeriodoTexto_(v(linha, "PERIODO_REFERENCIA")) : String(v(linha, "PERIODO_REFERENCIA") || "").trim() };
      if (casaTit) { if (!g.titular) g.titular = bolsa; }
      if (casaDep) {
        var kd = voucherInstNormalizar_(nomeBen);
        if (!g.deps[kd]) { g.deps[kd] = { nome: nomeBen, tipo: tipo, bolsa: bolsa }; g.depOrdem.push(kd); }
      }
    }
    if (!ordem.length) return { ok: true, itens: [] };

    /* Quem já está na base de Associados aparece na busca de sempre: aqui só entra como titular se NÃO estiver lá. */
    var noAssoc = {};
    var sa = ss.getSheetByName("Associados");
    if (sa && sa.getLastRow() > 1) {
      var ca = sa.getRange(1, 1, 1, sa.getLastColumn()).getValues()[0].map(function (c) { return String(c || "").trim(); }), ic = -1;
      ["CPF", "Cpf", "CPF_ASSOCIADO"].forEach(function (n) { if (ic < 0 && ca.indexOf(n) > -1) ic = ca.indexOf(n); });
      if (ic > -1) sa.getRange(2, ic + 1, sa.getLastRow() - 1, 1).getValues().forEach(function (r) {
        var c = voucherBuscaPessoasCpf11_(r[0]); if (c) noAssoc[c] = true;
      });
    }

    var titulares = [], dependentes = [];
    ordem.forEach(function (k) {
      var g = grupos[k], eAssoc = !!(g.cpf && noAssoc[g.cpf]);
      var base = { cpf: g.cpf, titularNome: g.nome, email: g.email, telefone: g.telefone, escola: g.escola };
      if (g.titular && !eAssoc) {
        titulares.push(Object.assign({ tipo: "TITULAR", nome: g.nome, naoAssociado: true, situacao: g.situacao, bolsa: g.titular }, base));
      }
      g.depOrdem.forEach(function (kd) {
        var d = g.deps[kd];
        dependentes.push(Object.assign({ tipo: "DEPENDENTE", nome: d.nome, parentesco: d.tipo, tituloAssociado: eAssoc, bolsa: d.bolsa }, base));
      });
    });
    return { ok: true, itens: titulares.concat(dependentes).slice(0, 10) };
  } catch (e) {
    Logger.log("voucherBuscarPessoasHistorico: " + e.message);
    return { ok: false, mensagem: e.message, itens: [] };
  }
}
