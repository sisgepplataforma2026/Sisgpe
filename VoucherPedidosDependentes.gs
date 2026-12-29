/**
 * PEDIDO POR E-MAIL COM VÁRIOS DEPENDENTES (16/12/2026)
 *
 * O usuário: "quando tiver mais de um beneficiário, vários dependentes, ele aqui vai reconhecer todos os
 * dependentes, vai ter algum botãozinho de adicionar dependente"; "ele já importa o percentual de cada
 * dependente ... tem que identificar o que a pessoa está solicitando por e-mail e em cima disso se adaptar".
 * Desenho aprovado ("PODE SM"): um cartão por beneficiário, ordem do filho e percentual da convenção, ＋ Adicionar
 * dependente, um clique gera todos e o envio sai com todos num e-mail só (o envio da Nova solicitação já junta).
 *
 * O beneficiário principal continua pelo caminho de sempre (voucherPedidosSalvarAprovar). Os OUTROS saem aqui,
 * cada um pela mesma porta da Nova solicitação (voucherCriarSolicitacao + gerarDocumentoVoucher) — com as
 * mesmas travas: duplicidade no período, até o 3º filho, idade. Código novo; nada do que existe foi alterado.
 */

/** Sugestões: certidões anexas com outro nome + os dependentes que já tiveram voucher (memória do CPF). */
function voucherPedidosDependentesSugeridos(id, campos, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    var reg = vpeExigirPedido_(id, sessao);
    campos = campos || {};
    function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z ]/g, "").replace(/\s+/g, " ").trim(); }
    var titular = norm(campos.nome), principal = norm(campos.nomeBeneficiario || campos.nome);
    var vistos = {}, itens = [];
    vistos[titular] = 1; vistos[principal] = 1;

    var ext = (vpeJson_(reg.DADOS_JSON, {}) || {}).extracao || {};
    (ext.anexos || []).forEach(function (a) {
      var n = norm(a.nomePessoa);
      if (!n || vistos[n] || !/CERTIDAO_NASC/.test(String(a.tipo || ""))) return;
      vistos[n] = 1;
      itens.push({ nome: String(a.nomePessoa).trim().toUpperCase(), tipo: "FILHO", dataNascimento: String(a.dataNascimento || ""),
        origem: "certidão anexa" });
    });

    /* 17/12/2026 (Débora: "dois vouchers para meus dois filhos: Lucas … – 1ª série Ensino Médio; Liz … – 3º ano
       Ensino Fundamental" virava UM pedido com os dois cursos juntos): os nomes escritos no TEXTO do e-mail viram
       cartões; o que casa com o beneficiário principal corrige o curso/nível dele. */
    var doTexto = vpdDoTexto_(String(campos.__texto || ""));
    var principalSug = null, nomeSeq = 0;
    doTexto.forEach(function (x) {
      nomeSeq++;
      var n = norm(x.nome);
      if (vpdMesmoNome_(n, principal) && campos.nomeBeneficiario) { principalSug = { curso: x.curso, modalidade: x.modalidade, ordemFilho: String(nomeSeq) }; vistos[n] = 1; return; }
      /* 17/12/2026 (Débora, real): o pedido veio como TITULAR, sem nome de beneficiário, e o curso "Ensino Médio,Ensino
         Fundamental". O 1º nome do texto que não é o titular vira o beneficiário 1 (FILHO, com o nível dele). */
      if (!campos.nomeBeneficiario && !principalSug && n && !vistos[n] && !vpdMesmoNome_(n, titular) && /^(|TITULAR)$/i.test(String(campos.tipoBeneficiario || ""))) {
        principalSug = { troca: true, tipoBeneficiario: "FILHO", nomeBeneficiario: x.nome.toUpperCase(), curso: x.curso, modalidade: x.modalidade,
          ordemFilho: String(nomeSeq) };
        vistos[n] = 1; return;
      }
      if (!n || vistos[n] || vpdMesmoNome_(n, titular)) return;
      vistos[n] = 1;
      itens.push({ nome: x.nome.toUpperCase(), tipo: "FILHO", ordemFilho: String(nomeSeq), curso: x.curso, modalidade: x.modalidade, origem: "escrito no e-mail" });
    });

    var cpf = String(campos.cpf || "").replace(/\D/g, "");
    if (cpf.length === 11) {
      var mem = {};
      try { mem = voucherMemoriaAssociado(cpf, tokenSessao) || {}; } catch (e) { mem = {}; }
      (mem.dependentes || []).forEach(function (d) {
        var n = norm(d.nome);
        if (!n || d.ehTitular || vistos[n]) return;
        vistos[n] = 1;
        itens.push({ nome: String(d.nome).trim().toUpperCase(), tipo: String(d.tipo || "FILHO").toUpperCase(),
          ordemFilho: String(d.ordemFilho || ""), dataNascimento: String(d.dataNascimento || ""),
          curso: String(d.curso || ""), modalidade: String(d.modalidade || ""), area: String(d.area || ""),
          instituicao: String(d.instituicao || ""),
          origem: "já teve voucher" + (d.ultimoPeriodo ? " (último: " + d.ultimoPeriodo + ")" : "") });
      });
    }
    return { ok: true, itens: itens, principal: principalSug };
  } catch (e) {
    return { ok: false, itens: [], mensagem: e.message };
  }
}

/**
 * Emite os OUTROS beneficiários do pedido. `campos` = os dados do titular na tela; `extras` = [{ nome, tipo,
 * ordemFilho, dataNascimento, curso, modalidade, area, instituicao }]. Devolve um resultado por dependente:
 * um recusado (ex.: já tem voucher no período) não derruba os outros.
 */
function voucherPedidosEmitirDependentes(id, campos, extras, opcoes, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    var reg = vpeExigirPedido_(id, sessao);
    var quem = sessao.email || sessao.usuario || "";
    campos = campos || {}; opcoes = opcoes || {};
    function c(k) { return String(campos[k] == null ? "" : campos[k]).trim(); }
    vpeChecarDestinoAmbiente_(reg.REMETENTE_EMAIL);
    var obsBase = "Pedido por e-mail (" + reg.REMETENTE_EMAIL + ", pedido " + reg.ID_PEDIDO + "), dependente incluído na conferência por " +
      (quem || "—") + "." + (opcoes.justificativa ? " Observação: " + String(opcoes.justificativa).trim() : "");
    var res = [];
    (Array.isArray(extras) ? extras : []).forEach(function (x) {
      var nome = String(x && x.nome || "").trim().toUpperCase();
      if (!nome) return;
      var r = { nome: nome, ok: false, protocolo: "", mensagem: "" };
      try {
        var tipo = String(x.tipo || "FILHO").toUpperCase();
        var nasc = String(x.dataNascimento || "").trim(), idade = nasc ? vpeIdade_(vpeData_(nasc)) : "";
        var cria = voucherCriarSolicitacao({
          cpf: c("cpf"), nome: c("nome"), email: reg.REMETENTE_EMAIL, telefone: c("telefone"),
          escola: c("escola"), modalidade: String(x.modalidade || c("modalidade")), area: String(x.area || c("area")),
          curso: String(x.curso || c("curso")), regime: String(x.regime || c("regime") || "SEMESTRAL"), periodo: String(x.periodo || c("periodo")),
          instituicao: String(x.instituicao || c("instituicao")), emailInstituicao: String(x.emailInstituicao || c("emailInstituicao")),
          tipoBeneficiario: tipo, beneficiario: nome, dataNascimento: nasc, idade: idade, idadeBeneficiario: idade,
          ordemFilho: tipo === "FILHO" ? String(x.ordemFilho || "") : "",
          enteadoDeclaradoIR: tipo === "ENTEADO" ? "SIM" : "",
          situacaoSindical: "ASSOCIADO", canal: "EMAIL",
          tipoDocumentoVinculo: ({ DECLARACAO_ESCOLA: "DECLARACAO_RH", CTPS: "CTPS" })[c("comprovanteVinculo")] || "CONTRACHEQUE",
          observacoes: obsBase, aprovar: true
        }, tokenSessao);
        if (!cria || !cria.ok) { r.mensagem = (cria && cria.mensagem) || "Não foi possível criar."; res.push(r); return; }
        r.protocolo = cria.protocolo;
        var emit = gerarDocumentoVoucher(cria.protocolo, "CERTIFICADO", { rg: c("rg"), observacao: obsBase });
        if (!emit || (!emit.ok && !/já emitido/i.test(String(emit.mensagem || "")))) {
          r.mensagem = "Solicitação " + cria.protocolo + " criada, mas a emissão falhou: " + ((emit && emit.mensagem) || "");
          res.push(r); return;
        }
        r.ok = true; r.mensagem = "Certificado " + cria.protocolo + " gerado.";
        try { vpeAuditar_("DEPENDENTE_EMITIDO", reg, nome + " → " + cria.protocolo, sessao); } catch (eA) { }
      } catch (e) { r.mensagem = e.message; }
      res.push(r);
    });
    var okN = res.filter(function (r) { return r.ok; }).length;
    return { ok: true, resultados: res, emitidos: okN,
             mensagem: okN + " dependente(s) gerado(s)" + (res.length > okN ? "; " + (res.length - okN) + " não: " +
               res.filter(function (r) { return !r.ok; }).map(function (r) { return r.nome + " — " + r.mensagem; }).join(" | ") : "") };
  } catch (e) {
    return { ok: false, resultados: [], mensagem: e.message };
  }
}

/** Linhas "Nome Sobrenome – 1ª série Ensino Médio" no texto do e-mail. Só aceita quando a 2ª parte fala de série/ano/curso. */
function vpdDoTexto_(texto) {
  var out = [];
  String(texto || "").split(/\r?\n|;/).forEach(function (linha) {
    /* "*Aluna: Alice … - Fundamental II*", "> Lucas …" (citação): tira o rótulo, os asteriscos e o ">" */
    linha = String(linha).replace(/^[\s>*]+/, "").replace(/^(alun[oa]s?|filh[oa]s?|dependentes?|nome)\s*:\s*/i, "").replace(/[\s*]+$/, "");
    var m = String(linha).trim().match(/^[-•*\d.)\s]*([A-Za-zÀ-ÿ']+(?:\s+[A-Za-zÀ-ÿ']+){1,7})\s*[-–—:,]\s*(.{3,90})$/);
    if (!m) return;
    var nome = m[1].trim(), resto = m[2].replace(/\*+/g, "").trim();
    if (!/s[ée]rie|\bano\b|per[ií]odo|semestre|ensino|infantil|fundamental|m[ée]dio|gradua|curso|maternal|pr[ée]|ber[çc]|creche|t[ée]cnico/i.test(resto)) return;
    if (/^(atenciosamente|obrigad|segue|seguem|bom dia|boa tarde|boa noite|ol[áa]|prezad)/i.test(nome)) return;
    var mod = /m[ée]dio/i.test(resto) ? "ENSINO_MEDIO" : /fundamental/i.test(resto) ? "ENSINO_FUNDAMENTAL"
      : /ber[çc]|creche/i.test(resto) ? "CRECHE" : /infantil|maternal|pr[ée].?escola|jardim/i.test(resto) ? "EDUCACAO_INFANTIL"
      : /pr[ée].?vestibular|cursinho/i.test(resto) ? "PRE_VESTIBULAR" : /t[ée]cnico/i.test(resto) ? "TECNICO"
      : /p[óo]s.?gradua|especializa|mestrado|doutorado/i.test(resto) ? "POS_GRADUACAO" : /gradua|faculdade|bacharel|licenciatura/i.test(resto) ? "GRADUACAO" : "";
    var curso = resto.replace(/\s*(do|da|no|na)\s+(centro|col[ée]gio|escola|instituto|faculdade)\b.*$/i, "").trim();
    /* Ensino básico: só a série ("1º série", "3º ano"), sem o nome do nível — o campo é "Série / ano" (17/12/2026). */
    var serie = /^(CRECHE|EDUCACAO_INFANTIL|ENSINO_FUNDAMENTAL|ENSINO_MEDIO)$/.test(mod) && curso.match(/\b\d{1,2}\s*[ºª°o]?\s*(s[ée]rie|ano)\b/i);
    if (serie) curso = serie[0].replace(/\s+/g, " ");
    if (mod === "PRE_VESTIBULAR") curso = "";
    out.push({ nome: nome, curso: curso, modalidade: mod });
  });
  return out;
}

/** Mesmo nome: todas as palavras (3+ letras) do mais curto estão no mais longo. */
function vpdMesmoNome_(a, b) {
  a = String(a || "").trim(); b = String(b || "").trim();
  if (!a || !b) return false;
  var x = a.split(" "), y = b.split(" "), curto = x.length <= y.length ? x : y, longo = curto === x ? y : x;
  var ws = curto.filter(function (w) { return w.length > 2; });
  return ws.length > 0 && ws.every(function (w) { return longo.indexOf(w) > -1; });
}
