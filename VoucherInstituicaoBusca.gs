// VoucherInstituicaoBusca.gs — busca da "instituição de ensino" (onde o beneficiário ESTUDA), 01/12/2026, desenho aprovado pelo usuário.
// Junta GRUPO (mesma raiz de CNPJ da escola do titular, CNPJ diferente), CADASTRO (Escolas) e MEMORIA (já usadas), cada item com a origem à vista. Nada é preenchido sozinho.
// O certificado continua mostrando a escola do titular ("deixa como está"). Função nova: voucherInstituicoesSugerir e voucherBuscarEscola não foram alteradas.

function voucherInstRaizCnpj_(cnpj) {
  var d = String(cnpj || "").replace(/\D/g, "");
  return d.length >= 14 ? d.slice(0, 8) : "";
}

/** Uma linha do cadastro de Escolas, no formato que a tela usa. */
function voucherInstEscolaResumo_(e) {
  return {
    nome: String(e.escola || e.NomeEscola || e.nome || e["Escola (Razão Social)"] || "").trim(),
    fantasia: String(e.fantasia || e.Fantasia || e.NOME_FANTASIA || "").trim(),
    cnpj: String(e.cnpjLimpo || e.cnpj || e.CNPJ || "").replace(/\D/g, ""),
    email: String(e.email || e.Email || e["E-mail (principal)"] || "").trim(),
    cidade: String(e.cidade || e.municipio || e.Cidade || "").trim(),
    uf: String(e.uf || e.UF || "").trim(),
    escolaId: String(e.EscolaID || e.escolaId || (typeof ESC_COL_ID !== "undefined" ? e[ESC_COL_ID] : "") || "").trim()
  };
}

/**
 * termo: o que a pessoa digitou. cnpjTrabalho: CNPJ da escola onde o TITULAR trabalha (pode vir
 * vazio — então não há destaque de grupo). Devolve { ok, temGrupo, itens: [...] }, cada item com
 * `fonte` = "GRUPO" | "CADASTRO" | "MEMORIA".
 */
function voucherInstituicaoBuscar(termo, cnpjTrabalho, tokenSessao) {
  exigirModulo_(tokenSessao, "beneficios", false);
  try {
    termo = String(termo || "").trim();
    if (termo.length < 2) return { ok: true, temGrupo: false, itens: [] };

    var cnpjT = String(cnpjTrabalho || "").replace(/\D/g, "");
    var raizT = voucherInstRaizCnpj_(cnpjT);
    var vistos = {};
    function jaTem(cnpj, nome) {
      var chave = cnpj ? "c" + cnpj : "n" + String(nome || "").toUpperCase().trim();
      if (vistos[chave]) return true;
      vistos[chave] = true;
      return false;
    }

    var grupo = [], cadastro = [], memoria = [];
    var achadas = (typeof buscarEscolasPorTermo_interno_ === "function" ? buscarEscolasPorTermo_interno_(termo) : []) || [];
    achadas.forEach(function (e) {
      var r = voucherInstEscolaResumo_(e);
      if (!r.nome && !r.fantasia) return;
      if (jaTem(r.cnpj, r.nome)) return;
      var doGrupo = !!raizT && voucherInstRaizCnpj_(r.cnpj) === raizT && r.cnpj !== cnpjT;
      r.fonte = doGrupo ? "GRUPO" : "CADASTRO";
      (doGrupo ? grupo : cadastro).push(r);
    });

    var mem = voucherInstituicoesSugerir(termo, tokenSessao);
    ((mem && mem.instituicoes) || []).forEach(function (m) {
      var cnpjM = String(m.cnpj || "").replace(/\D/g, "");
      if (jaTem(cnpjM, m.nome)) return;
      memoria.push({ nome: String(m.nome || "").trim(), fantasia: "", cnpj: cnpjM, email: String(m.email || "").trim(),
        cidade: "", uf: "", escolaId: "", vezes: Number(m.vezes || 0), fonte: "MEMORIA" });
    });

    var itens = grupo.slice(0, 8).concat(cadastro.slice(0, 8), memoria.slice(0, 5));
    return { ok: true, temGrupo: grupo.length > 0, itens: itens };
  } catch (e) {
    Logger.log("voucherInstituicaoBuscar: " + e.message);
    return { ok: false, mensagem: e.message, temGrupo: false, itens: [] };
  }
}
