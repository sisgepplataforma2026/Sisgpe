/**
 * VoucherPedidosPrevia.gs — PRÉVIA DO CERTIFICADO ANTES DE EMITIR, NO MODAL DO PEDIDO (opção A, 09/12/2026).
 *
 * O usuário: "se eu consigo ver a prévia antes de emitir, até para ver se tá tudo certinho, ok" e "a regra dos
 * dependentes que nós já fizemos a gente tem que replicar para cá". Mesmo caminho e mesma trava da Nova solicitação:
 * a prévia só existe depois que a solicitação existe (como lá, "Salvar e aprovar" e depois a prévia), então ela é
 * criada aqui com o mesmo voucherCriarSolicitacao e a prévia sai do mesmo gerarDocumentoVoucher(…, "PREVIA").
 * Nada é emitido nem enviado. O "Emitir e enviar" continua sendo o voucherPedidosValidarEnviar de sempre, que
 * retoma pelo protocolo gravado no pedido (idempotente por etapa).
 *
 * Código NOVO: vpePrepararPrevia_ é a primeira metade de vpeConferirEmitir_ copiada (a função viva não foi tocada —
 * REGRA Nº -3). Os testes t341 provam que as duas criam a mesma solicitação.
 */

/** Chaves do pedido → chaves de voucherEditarSolicitacao, com o percentual recalculado pela convenção. */
function vpeCamposParaEdicao_(v, quem) {
  var tipo = v("tipoBeneficiario") || "TITULAR";
  var idade = v("idade");
  var ed = {
    cpf: v("cpf"), nome: v("nome"), telefone: v("telefone"), escola: v("escola"),
    modalidade: v("modalidade"), area: v("area"), curso: v("curso"),
    regime: v("regime") || "SEMESTRAL", periodo: v("periodo"), instituicao: v("instituicao"),
    tipoBeneficiario: tipo, beneficiario: v("nomeBeneficiario") || v("nome"),
    dataNascimento: v("dataNascimento"), idadeBeneficiario: idade, ordemFilho: v("ordemFilho"),
    enteadoDeclaradoIR: tipo === "ENTEADO" ? "SIM" : ""
  };
  try {
    var r = calcularRegraVoucher_({
      modalidade: ed.modalidade, areaCurso: ed.area, curso: ed.curso, tipoBeneficiario: tipo,
      ordemFilho: ed.ordemFilho, enteadoDeclaradoIR: ed.enteadoDeclaradoIR, situacaoSindical: "ASSOCIADO"
    }, idade === "" || idade === undefined ? "" : Number(idade));
    if (r && r.apto && r.percentual) ed.percentual = Number(r.percentual);
  } catch (e) { Logger.log("percentual da correção não recalculado: " + e.message); }
  Object.keys(ed).forEach(function (k) { if (ed[k] === "" || ed[k] === undefined) delete ed[k]; });
  return ed;
}

function vpePrepararPrevia_(id, campos, opcoes, sessao, tokenSessao) {
  opcoes = opcoes || {};
  try {
    var reg = vpeExigirPedido_(id, sessao);
    var quem = sessao.email || sessao.usuario || "";
    if (reg.ESTADO === VPE_ESTADOS.CONCLUIDO) return { ok: false, mensagem: "Este pedido já foi concluído." };
    if (reg.ESTADO === VPE_ESTADOS.EMITIDO) return { ok: false, mensagem: "Já emitido — está em \"Emitidos, aguardando envio\"." };

    var aval = vpeReavaliar_(reg, campos || {}, quem);
    vpeGravar_(reg);
    var c = aval.campos;
    function v(k) { return c[k] ? String(c[k].valor || "").trim() : ""; }

    if (reg.ESTADO === VPE_ESTADOS.NAO_ENCONTRADO) {
      return { ok: false, mensagem: "Marque Associado no passo 1 (o CPF não está na relação) ou use " +
        "\"Enviar orientação presencial\"." };
    }
    if (!v("cpf") || !v("nome") || !v("modalidade") || !v("periodo") || !v("curso") || !v("escola")) {
      return { ok: false, mensagem: "Faltam dados para emitir: confira CPF, nome, escola, curso, nível e semestre." };
    }
    if (reg.ESTADO !== VPE_ESTADOS.PRONTO) {
      if (!opcoes.forcar) {
        return { ok: false, precisaConfirmar: true, pendencias: aval.pendencias,
                 mensagem: "Há pendências neste pedido. Confirme para validar mesmo assim." };
      }
      if (String(opcoes.justificativa || "").trim().length < 5) {
        return { ok: false, mensagem: "Para validar com pendência, escreva a justificativa." };
      }
    }
    vpeChecarDestinoAmbiente_(reg.REMETENTE_EMAIL);
    /* PERCENTUAL À MÃO (14/12/2026, opção B): só com motivo; fica no histórico do voucher quem alterou e por quê. */
    var pctManual = null;
    if (opcoes.percentualManual !== undefined && opcoes.percentualManual !== null && String(opcoes.percentualManual).trim() !== "") {
      var pm = Number(String(opcoes.percentualManual).replace(",", "."));
      if (isNaN(pm) || pm <= 0 || pm > 100) return { ok: false, mensagem: "O percentual precisa ser um número entre 1 e 100." };
      if (String(opcoes.motivoPercentual || "").trim().length < 5) return { ok: false, mensagem: "Escreva o motivo de alterar o percentual." };
      pctManual = { valor: pm, motivo: String(opcoes.motivoPercentual).trim() };
    }

    /* ── 1. a solicitação ──
       A origem vai em três lugares, e não é redundância: OBSERVACOES é
       sobrescrita pela emissão (atualizarStatusSolicitacao_, comportamento
       antigo do módulo), então ela segue também como `observacao` da emissão
       — que a preserva junto do carimbo — e no HISTÓRICO, que é append-only. */
    var protocolo = String(reg.PROTOCOLO || ""), pctAntes = null;
    var obs = "Pedido por e-mail (" + reg.REMETENTE_EMAIL + ", " +
        Utilities.formatDate(new Date(reg.RECEBIDO_EM || new Date()), "America/Sao_Paulo", "dd/MM/yyyy HH:mm") +
        ", pedido " + reg.ID_PEDIDO + ")." +
        " Documentos e filiação conferidos por " + (quem || "—") + "." +
        (reg.ASSOCIADO_CONFIRMADO_POR ? " Associado confirmado manualmente por " + reg.ASSOCIADO_CONFIRMADO_POR + "." : "") +
        (opcoes.forcar ? " Validado com pendência: " + String(opcoes.justificativa).trim() : "");
    if (!protocolo) {
      var idade = v("idade");
      var cria = voucherCriarSolicitacao({
        cpf: v("cpf"), nome: v("nome"), email: reg.REMETENTE_EMAIL, telefone: v("telefone"),
        escola: v("escola"), modalidade: v("modalidade"), area: v("area"), curso: v("curso"),
        regime: v("regime") || "SEMESTRAL", periodo: v("periodo"),
        instituicao: v("instituicao"),
        tipoBeneficiario: v("tipoBeneficiario") || "TITULAR",
        beneficiario: v("nomeBeneficiario") || v("nome"),
        dataNascimento: v("dataNascimento"),
        idade: idade, idadeBeneficiario: idade,
        ordemFilho: v("ordemFilho"),
        enteadoDeclaradoIR: v("tipoBeneficiario") === "ENTEADO" ? "SIM" : "",
        situacaoSindical: "ASSOCIADO", canal: "EMAIL",
        tipoDocumentoVinculo: ({ DECLARACAO_ESCOLA: "DECLARACAO_RH", CTPS: "CTPS" })[v("comprovanteVinculo")] || "CONTRACHEQUE",
        observacoes: obs, aprovar: true
      }, tokenSessao);
      if (!cria || !cria.ok) {
        reg.ERRO = (cria && cria.mensagem) || "Falha ao criar a solicitação.";
        vpeGravar_(reg);
        return { ok: false, mensagem: reg.ERRO, duplicado: !!(cria && cria.duplicado) };
      }
      protocolo = cria.protocolo;
      reg.PROTOCOLO = protocolo;
      reg.ERRO = "";
      vpeGravar_(reg);
      vpeGuardarDocumentos_(reg, protocolo, v("cpf"), v("nome"));
      try {
        var solH = voucherLinhaPorProtocolo_(SpreadsheetApp.openById(PLANILHA_ID), VOUCHER_ABA_SOLICITACOES, protocolo);
        registrarHistoricoVoucher_(solH ? solH.ID_SOLICITACAO : "", v("cpf"), "PEDIDO_POR_EMAIL", quem, obs, protocolo);
      } catch (eH) { Logger.log("Histórico do pedido não gravado: " + eH.message); }
    }
    else {
      /* Já criada numa prévia anterior: o que foi corrigido na tela vai para a MESMA solicitação
         (voucherEditarSolicitacao: só as células que mudaram, histórico por campo, mesma trava de
         duplicidade). O percentual é recalculado pela regra da convenção. */
      var ed = vpeCamposParaEdicao_(v, quem);
      if (pctManual) {
        var solAntes = voucherLinhaPorProtocolo_(SpreadsheetApp.openById(PLANILHA_ID), VOUCHER_ABA_SOLICITACOES, protocolo);
        pctAntes = solAntes ? Number(solAntes.PERCENTUAL_APLICADO) : null;
        ed.percentual = pctManual.valor;
      }
      var edr = voucherEditarSolicitacao(protocolo, ed, {}, tokenSessao);
      if (!edr || !edr.ok) {
        reg.ERRO = (edr && edr.mensagem) || "Não consegui aplicar a correção na solicitação.";
        vpeGravar_(reg);
        return { ok: false, protocolo: protocolo, mensagem: reg.ERRO, duplicado: !!(edr && edr.duplicado) };
      }
      reg.ERRO = "";
      vpeGravar_(reg);
    }

    if (pctManual) {
      var solP = voucherLinhaPorProtocolo_(SpreadsheetApp.openById(PLANILHA_ID), VOUCHER_ABA_SOLICITACOES, protocolo);
      var gravado = solP ? Number(solP.PERCENTUAL_APLICADO) : null;
      if (pctAntes === null) pctAntes = gravado;   // recém-criada: o que a criação calculou
      if (gravado !== pctManual.valor) {
        var edp = voucherEditarSolicitacao(protocolo, { percentual: pctManual.valor }, {}, tokenSessao);
        if (!edp || !edp.ok) return { ok: false, protocolo: protocolo, mensagem: (edp && edp.mensagem) || "Não consegui gravar o percentual alterado." };
      }
      if (pctAntes !== pctManual.valor) {   // prévia repetida com o mesmo valor não anota de novo
        var pctConv = vpeCamposParaEdicao_(v, quem).percentual;
        voucherHistoricoAnotar_(protocolo, "PERCENTUAL_MANUAL", quem, "Percentual alterado à mão para " + pctManual.valor + "%" +
          (pctConv ? " (convenção: " + pctConv + "%)" : "") + ". Motivo: " + pctManual.motivo);
      }
    }

    /* ── 2. a prévia (nada é emitido nem enviado) ── */
    var pv = gerarDocumentoVoucher(protocolo, "PREVIA", { rg: v("rg"), observacao: obs });
    if (!pv || !pv.ok) {
      return { ok: false, protocolo: protocolo, mensagem: "Solicitação " + protocolo + " criada, mas a prévia falhou: " + ((pv && pv.mensagem) || "") };
    }
    return { ok: true, reg: reg, protocolo: protocolo, html: pv.html, percentual: pv.percentual };
  } catch (e) {
    Logger.log("vpePrepararPrevia_: " + e.message);
    return { ok: false, mensagem: e.message };
  }
}

/** A tela chama no "Ver prévia". Devolve o HTML do certificado (sem emitir) e o protocolo já criado. */
function voucherPedidosPrevia(id, campos, opcoes, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    var e = vpePrepararPrevia_(id, campos, opcoes || {}, sessao, tokenSessao);
    if (!e.ok) return e;
    return { ok: true, protocolo: e.protocolo, html: e.html, percentual: e.percentual,
             mensagem: "Prévia gerada. Nada foi emitido nem enviado." };
  } catch (err) {
    return { ok: false, mensagem: err.message };
  }
}

/**
 * REGRAS AO VIVO ANTES DE EMITIR — as mesmas da Nova solicitação, só leitura (nada é gravado).
 * Cada linha: { tipo: "ok" | "aviso" | "erro", texto }. Quem decide é a Secretaria; a tela só mostra.
 */
function voucherPedidosRegras(id, campos, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    var reg = vpeExigirPedido_(id, sessao);
    campos = campos || {};
    function v(k) { var x = campos[k]; return x === undefined || x === null ? "" : String(x).trim(); }
    var tipo = (v("tipoBeneficiario") || "TITULAR").toUpperCase();
    var linhas = [];
    var idade = v("idade");
    if (!idade && v("dataNascimento")) {
      var d = String(v("dataNascimento")).match(/^(\d{2})\/(\d{2})\/(\d{4})$/) || String(v("dataNascimento")).match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (d) {
        var ano = d[3].length === 4 ? Number(d[3]) : Number(d[1]);
        var mes = d[3].length === 4 ? Number(d[2]) : Number(d[2]);
        var dia = d[3].length === 4 ? Number(d[1]) : Number(d[3]);
        var hoje = new Date();
        var anos = hoje.getFullYear() - ano - ((hoje.getMonth() + 1 < mes || (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)) ? 1 : 0);
        if (anos >= 0 && anos < 120) idade = String(anos);
      }
    }
    if (tipo !== "TITULAR") {
      if (idade !== "") linhas.push({ tipo: "ok", texto: "Idade do beneficiário: " + idade + " anos." });
    }
    var regra = calcularRegraVoucher_({
      modalidade: v("modalidade"), areaCurso: v("area"), curso: v("curso"), tipoBeneficiario: tipo,
      ordemFilho: v("ordemFilho"), enteadoDeclaradoIR: tipo === "ENTEADO" ? "SIM" : "", situacaoSindical: "ASSOCIADO"
    }, idade === "" ? "" : Number(idade));
    if (regra && regra.apto && regra.percentual) {
      linhas.push({ tipo: "ok", texto: "Percentual " + regra.percentual + "% pela convenção" +
        (tipo === "FILHO" || tipo === "ENTEADO" ? (v("ordemFilho") ? " (" + v("ordemFilho") + "º dependente)" : "") : "") + "." });
    } else {
      linhas.push({ tipo: "erro", texto: (regra && regra.observacao) || "A convenção não prevê desconto para estes dados." });
    }
    if (tipo === "ENTEADO") {
      linhas.push({ tipo: "aviso", texto: "Enteado: confira nos documentos que ele consta como dependente na declaração do Imposto de Renda." });
    }
    if (tipo !== "TITULAR" && v("cpf") && typeof voucherPeriodoDependentesNaJanela_ === "function") {
      var jaTem = voucherPeriodoDependentesNaJanela_({
        cpf: v("cpf"), regime: v("regime") || "SEMESTRAL", periodo: v("periodo")
      });
      var nomeBen = (v("nomeBeneficiario") || "").toUpperCase();
      var jaEsta = jaTem.nomes.some(function (n) { return String(n || "").trim().toUpperCase() === nomeBen; });
      if (!jaEsta && jaTem.total >= VOUCHER_MAX_DEPENDENTES_) {
        linhas.push({ tipo: "erro", texto: "Este associado já tem " + jaTem.total + " dependentes com bolsa neste período (" +
          jaTem.nomes.join(", ") + "). O máximo é " + VOUCHER_MAX_DEPENDENTES_ + "." });
      } else {
        linhas.push({ tipo: "ok", texto: "Dependentes com bolsa neste período: " + jaTem.total + " de " + VOUCHER_MAX_DEPENDENTES_ + "." });
      }
    }
    if (v("cpf") && v("periodo") && typeof voucherPeriodoHistorico_ === "function") {
      var h = voucherPeriodoHistorico_({
        cpf: v("cpf"), nome: v("nome"), beneficiario: v("nomeBeneficiario") || v("nome"),
        modalidade: v("modalidade"), curso: v("curso"), regime: v("regime") || "SEMESTRAL", periodo: v("periodo"),
        protocoloAtual: String(reg.PROTOCOLO || "")
      });
      if (h && h.bloqueado && h.bloqueio) {
        linhas.push({ tipo: "erro", texto: "Já existe voucher para esta pessoa neste período: " + h.bloqueio.protocolo +
          " (" + h.bloqueio.status + "). Um voucher por pessoa, por curso, por janela." });
      } else {
        linhas.push({ tipo: "ok", texto: "Nenhum voucher anterior ocupa este período." });
      }
    }
    /* 14/12/2026 (usuário: "tem que alterar ou permitir que eu altere"): o percentual do alto da tela acompanha os campos. */
    var base = [v("modalidade"), v("modalidade").toUpperCase() === "GRADUACAO" ? v("area") : "", tipo]
      .filter(String).map(function (x) {
        var k = x.toUpperCase();
        return ({ GRADUACAO: "graduação", SAUDE: "saúde", CONJUGE: "cônjuge", TECNICO: "técnico", EDUCACAO_INFANTIL: "educação infantil",
                  ENSINO_MEDIO: "ensino médio", POS_GRADUACAO: "pós-graduação" })[k] || x.toLowerCase().replace(/_/g, " ");
      }).join(" · ");
    return { ok: true, linhas: linhas, percentual: regra && regra.apto && regra.percentual ? Number(regra.percentual) : "", base: base };
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}
