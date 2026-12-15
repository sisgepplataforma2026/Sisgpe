// ============================================================================
// ARQUIVO: VoucherPedidosJuntar.gs
// A CONFERÊNCIA OLHA TODOS OS E-MAILS DA MESMA PESSOA (15/12/2026).
//
// O usuário, 15/12/2026: "Tem que verificar todos os emails da mesma pessoa
// para alimentar os campos da conferência", "identificar se é titular e
// dependente" e "buscar as informações para conferência" — e o "Sim, pode
// fazer" para mexer na avaliação do pedido. Caso real: a Marina mandou num
// e-mail "meu filho Eduardo, 6º ano/2027" + contracheque e, em OUTRO e-mail,
// a escola, a CNH e a certidão do Eduardo. Cada e-mail era avaliado sozinho e
// os dois ficavam incompletos.
//
// O QUE FAZ: antes de avaliar um pedido (vpeAvaliar_, que NÃO muda), junta o
// que falta nele com o que os outros e-mails da MESMA PESSOA trouxeram:
//  • mesma pessoa = mesmo CPF; sem CPF de um dos lados, o mesmo e-mail de quem
//    mandou. CPFs diferentes nunca juntam. Só nome nunca junta.
//  • só e-mails em ABERTO (de até 120 dias): pedido concluído ou emitido não
//    empresta documento a pedido novo — o que ele ensinou está na memória;
//  • do titular (CPF, nome, telefone, contracheque, declaração, carteira, RG/CNH
//    no nome e CPF dele): de qualquer e-mail aberto da pessoa;
//  • do beneficiário (titular ou dependente, nome, nascimento, curso,
//    instituição, semestre, documentos dele): só dos e-mails sobre o MESMO
//    beneficiário. Filhos diferentes nunca se misturam. O que a equipe
//    corrigiu no outro e-mail vale mais que o que foi lido nele.
//  • os outros e-mails discordam (2027/1 num, 2026/2 noutro): não adivinha.
//  • e-mail com CPF em conflito não empresta nada; documento com outro CPF
//    não entra (o do filho, sim).
//  • titular ou dependente: o que o e-mail diz manda. Se não diz, vale o
//    documento (nome do filho num anexo deste e-mail) ou, havendo um só
//    beneficiário nos outros e-mails abertos, esse — com "confira".
//  • o que veio de outro e-mail aparece com a origem "do e-mail de dd/mm".
//  • a extração guardada de cada e-mail continua a DELE (nada é gravado
//    misturado); a junção é refeita a cada avaliação, lendo a aba na hora.
//  • ao ler um e-mail novo, os outros pedidos abertos da pessoa são
//    reavaliados — o que este e-mail resolve some de lá também. Pedido em
//    "aguardando" só sai de lá se ficar pronto.
// Nada é enviado, emitido ou travado aqui: a duplicidade e a emissão são as
// de sempre. Desvio de 1 linha em vpeProcessarThread_ e em vpeReavaliar_.
// Teste: tests/e2e/t358-juntar-emails-pessoa.js.
// ============================================================================

var VPJ_ATUAL = {};        // ID_PEDIDO → { reg, ext, campos, pend } do pedido que está sendo avaliado agora (ainda não gravado)
var VPJ_CASCATA = false;
var VPJ_DIAS = 120;

/* Lido sempre da aba (sem cache: uma correção feita na tela nunca fica velha), só as colunas que a junção usa. */
function vpjLinhas_(sh) {
  if (VPJ_LINHAS_FIXAS) return VPJ_LINHAS_FIXAS.concat(Object.keys(VPJ_ATUAL).map(function (id) { return VPJ_ATUAL[id].reg; })
    .filter(function (a) { return !VPJ_LINHAS_FIXAS.some(function (o) { return String(o.ID_PEDIDO) === String(a.ID_PEDIDO); }); }));
  sh = sh || vpeAba_();
  var out = [], n = sh.getLastRow() - 1;
  if (n > 0) {
    var cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (c) { return String(c || "").trim(); });
    var cols = ["ID_PEDIDO", "THREAD_ID", "ESTADO", "REMETENTE_EMAIL", "RECEBIDO_EM", "PENDENCIAS_JSON", "DADOS_JSON"], vals = {};
    cols.forEach(function (c) { var i = cab.indexOf(c); vals[c] = i > -1 ? sh.getRange(2, i + 1, n, 1).getValues() : null; });
    for (var l = 0; l < n; l++) {
      var o = { __linha: l + 2 };
      cols.forEach(function (c) { o[c] = vals[c] ? vals[c][l][0] : ""; });
      if (o.ID_PEDIDO) out.push(o);
    }
  }
  Object.keys(VPJ_ATUAL).forEach(function (id) {
    if (!out.some(function (o) { return String(o.ID_PEDIDO) === id; })) out.push(VPJ_ATUAL[id].reg);
  });
  return out;
}

function vpjDe_(r) {
  var d = vpeJson_(r.DADOS_JSON, {}) || {}, atual = VPJ_ATUAL[String(r.ID_PEDIDO)];
  var ext = atual ? atual.ext : d.extracao, c = (atual ? atual.campos : d.campos) || {}, ed = d.editados || {};
  if (!ext) return null;
  function v(k) { return ed[k] !== undefined && String(ed[k]).trim() !== "" ? String(ed[k]) : c[k] ? String(c[k].valor || "") : ""; }
  var b = ext.beneficiario || {};
  var tipo = String(ed.tipoBeneficiario || b.tipo || "").toUpperCase();
  var conflito = (atual ? atual.pend : vpeJson_(r.PENDENCIAS_JSON, [])).some(function (p) { return p.tipo === "CONFLITO" && /CPF/.test(p.texto || ""); });
  return { r: r, ext: ext, ed: ed, campos: c, conflito: conflito && !vpeCpf_(ed.cpf), cpf: vpeCpf_(v("cpf")), mail: String(r.REMETENTE_EMAIL || "").toLowerCase(),
    tipo: tipo, nomeBen: tipo && tipo !== "TITULAR" ? (ed.nomeBeneficiario || b.nome || v("nomeBeneficiario")) : "",
    nomeTit: v("nome") || (ext.titular || {}).nome || "",
    data: r.RECEBIDO_EM ? Utilities.formatDate(new Date(r.RECEBIDO_EM), "America/Sao_Paulo", "dd/MM") : "",
    ts: r.RECEBIDO_EM ? new Date(r.RECEBIDO_EM).getTime() : 0,
    aberto: [VPE_ESTADOS.CONCLUIDO, VPE_ESTADOS.EMITIDO, VPE_ESTADOS.IGNORADO].indexOf(String(r.ESTADO)) === -1 };
}

/** Os outros e-mails da mesma pessoa e, entre eles, os do mesmo beneficiário. */
function vpjIrmaos_(ext, ctx, reg, sh) {
  var ed = ctx.camposEditados || {}, d0 = vpeJson_(reg.DADOS_JSON, {}) || {}, c0 = d0.campos || {};
  var cc = (ext.anexos || []).filter(function (a) { return a.tipo === "CONTRACHEQUE" && vpeCpf_(a.cpf); })[0];
  var eu = { cpf: vpeCpf_(ed.cpf) || vpeCpf_((ext.titular || {}).cpf) || vpeCpf_(cc && cc.cpf) || vpeCpf_(c0.cpf && c0.cpf.valor),
    mail: String(reg.REMETENTE_EMAIL || ctx.remetenteEmail || "").toLowerCase() };
  var b = ext.beneficiario || {};
  eu.tipo = String(ed.tipoBeneficiario || b.tipo || "").toUpperCase();
  eu.nome = ed.nomeBeneficiario || b.nome || "";
  var ref = reg.RECEBIDO_EM ? new Date(reg.RECEBIDO_EM).getTime() : Date.now();
  var pessoa = [];
  vpjLinhas_(sh).forEach(function (r) {
    if (String(r.ID_PEDIDO) === String(reg.ID_PEDIDO) || (reg.THREAD_ID && String(r.THREAD_ID) === String(reg.THREAD_ID))) return;
    if ([VPE_ESTADOS.CONCLUIDO, VPE_ESTADOS.EMITIDO, VPE_ESTADOS.IGNORADO].indexOf(String(r.ESTADO)) > -1) return;
    var s = vpjDe_(r);
    if (!s || s.conflito || Math.abs(ref - s.ts) > VPJ_DIAS * 864e5) return;
    var mesma = eu.cpf && s.cpf ? eu.cpf === s.cpf : !!(eu.mail && eu.mail === s.mail);
    if (mesma) pessoa.push(s);
  });
  pessoa.sort(function (a, b2) { return b2.ts - a.ts; });
  var abertos = pessoa.filter(function (s) { return s.aberto && s.tipo; });
  var dep = function (t) { return t && t !== "TITULAR"; };
  function nomesDe(lista) {
    var n = [];
    lista.forEach(function (s) { if (s.nomeBen && !n.some(function (x) { return vpeNomeBate_(x, s.nomeBen); })) n.push(s.nomeBen); });
    return n;
  }
  var mesmo = [], adotado = false;
  if (eu.tipo === "TITULAR") {
    mesmo = abertos.filter(function (s) { return s.tipo === "TITULAR"; });
  } else if (dep(eu.tipo)) {
    var doTipo = abertos.filter(function (s) { return s.tipo === eu.tipo; }), nomes = nomesDe(doTipo);
    var alvo = eu.nome || (nomes.length === 1 ? nomes[0] : "");
    if (alvo && nomes.every(function (n) { return vpeNomeBate_(n, alvo); })) mesmo = doTipo;
    else if (alvo) mesmo = doTipo.filter(function (s) { return s.nomeBen && vpeNomeBate_(s.nomeBen, alvo); });
    else if (!nomes.length) mesmo = doTipo;
  } else {
    /* O e-mail não diz se é titular ou dependente: o nome do filho num anexo deste e-mail decide; senão,
       um beneficiário só nos outros e-mails abertos (e este e-mail sem curso próprio), com "confira". */
    var porDoc = abertos.filter(function (s) {
      return s.nomeBen && (ext.anexos || []).some(function (a) { return a.nomePessoa && vpeNomeBate_(a.nomePessoa, s.nomeBen); });
    });
    var bens = [];
    abertos.forEach(function (s) {
      var k = s.tipo + "|" + (s.nomeBen ? vpeNorm_(s.nomeBen) : "");
      if (!bens.some(function (x) { return x.tipo === s.tipo && (x.k === k || (s.nomeBen && x.nome && vpeNomeBate_(x.nome, s.nomeBen))); }))
        bens.push({ k: k, tipo: s.tipo, nome: s.nomeBen });
    });
    if (porDoc.length && nomesDe(porDoc).length === 1) mesmo = porDoc;
    else if (bens.length === 1 && !ext.curso) { mesmo = abertos; adotado = true; }
  }
  return { pessoa: pessoa, mesmo: mesmo, adotado: adotado, cpf: eu.cpf };
}

/** Avalia o pedido com o que os outros e-mails da mesma pessoa trouxeram. Mesmo retorno de vpeAvaliar_. */
function vpjAvaliar_(ext, ctx, reg, sh) {
  ext = ext || {};
  reg = reg || {};
  var g;
  try { g = ext.ehPedido === false ? null : vpjIrmaos_(ext, ctx || {}, reg, sh); } catch (e) { g = null; }
  if (!g || (!g.pessoa.length)) return vpjCascata_(vpjComOrdem_(ext, ctx, null), ext, reg, sh);

  var x = JSON.parse(JSON.stringify(ext));
  x.titular = x.titular || {}; x.beneficiario = x.beneficiario || {}; x.anexos = x.anexos || [];
  var deOnde = {}, confira = g.adotado ? " — confira" : "";
  /* o que a equipe corrigiu no outro e-mail vale mais que o que foi lido nele */
  function ve(s, k, kExt) { var e = s.ed[k]; return e !== undefined && String(e).trim() !== "" ? String(e) : s.ext[kExt || k]; }
  function encher(alvo, k, lista, pega, campos) {
    if (String(alvo[k] || "").trim()) return;
    /* os outros e-mails discordam (ex.: um diz 2027/1, outro 2026/2): não adivinha — fica para a equipe */
    var vs = [];
    lista.forEach(function (s) { var w = vpeNorm_((pega(s) || {}).valor); if (w && vs.indexOf(w) === -1) vs.push(w); });
    if (vs.length > 1) return;
    for (var i = 0; i < lista.length; i++) {
      var v = pega(lista[i]);
      if (v && String(v.valor || "").trim()) {
        alvo[k] = v.valor;
        (v.junto || []).forEach(function (j) { var w = ve(lista[i], j); if (!String(x[j] || "").trim() && w) x[j] = w; });
        campos.forEach(function (c) { deOnde[c] = lista[i].data + (v.corr ? ", corrigido pela equipe" : ""); });
        return;
      }
    }
  }
  /* titular: de qualquer e-mail da pessoa */
  ["cpf", "nome", "telefone"].forEach(function (k) {
    encher(x.titular, k, g.pessoa, function (s) { return { valor: s.ed[k] || (s.ext.titular || {})[k] }; }, [k]);
  });
  /* beneficiário: só dos e-mails do mesmo beneficiário */
  var m = g.mesmo, b = x.beneficiario;
  if (m.length) {
    encher(b, "tipo", m, function (s) { return { valor: s.tipo }; }, ["tipoBeneficiario"]);
    if (b.tipo !== "TITULAR") {
      encher(b, "nome", m, function (s) { return { valor: s.nomeBen }; }, ["nomeBeneficiario"]);
      encher(b, "dataNascimento", m, function (s) { return { valor: s.ed.dataNascimento || (s.ext.beneficiario || {}).dataNascimento }; }, ["dataNascimento"]);
    }
    encher(x, "curso", m, function (s) {
      return { valor: ve(s, "curso"), corr: !!s.ed.curso, junto: ["modalidade", "area", "regime"] };
    }, ["curso", "modalidade", "area", "regime"]);
    encher(x, "instituicao", m, function (s) {
      return { valor: ve(s, "instituicao"), corr: !!s.ed.instituicao, junto: ["emailInstituicao"] };
    }, ["instituicao", "emailInstituicao"]);
    encher(x, "periodo", m, function (s) { return { valor: ve(s, "periodo"), corr: !!s.ed.periodo }; }, ["periodo"]);
    encher(x, "ordemFilho", m, function (s) { return { valor: ve(s, "ordemFilho") }; }, ["ordemFilho"]);
  }
  /* documentos: do titular de qualquer e-mail da pessoa; os demais só do mesmo beneficiário */
  var chaves = x.anexos.map(vpjChaveDoc_), n = 0;
  g.pessoa.forEach(function (s) {
    var doMesmo = m.indexOf(s) > -1;
    (s.ext.anexos || []).forEach(function (a) {
      var dele = ["CONTRACHEQUE", "DECLARACAO_ESCOLA", "CTPS"].indexOf(a.tipo) > -1 ||
        ((a.tipo === "RG" || a.tipo === "CNH") && a.nomePessoa && s.nomeTit && vpeNomeBate_(a.nomePessoa, s.nomeTit));
      var doBen = doMesmo && !((a.tipo === "RG" || a.tipo === "CNH") && !a.nomePessoa);
      var cpfDoc = vpeCpf_(a.cpf), cpfP = g.cpf || s.cpf;
      var doDep = doBen && b.tipo !== "TITULAR" && (/^CERTIDAO/.test(a.tipo) || (b.nome && a.nomePessoa && vpeNomeBate_(a.nomePessoa, b.nome)));
      if (a.legivel === false || !(dele || doBen) || (cpfDoc && cpfP && cpfDoc !== cpfP && !doDep)) return;
      var k = vpjChaveDoc_(a);
      if (chaves.indexOf(k) > -1) return;
      chaves.push(k);
      var c = JSON.parse(JSON.stringify(a));
      c.indice = 1000 + (++n); c.doEmail = s.data;
      x.anexos.push(c);
    });
  });

  var aval = vpjComOrdem_(x, ctx, g);
  vpjOrigens_(aval, ext, x, deOnde, confira);
  return vpjCascata_(aval, ext, reg, sh);
}

/* ═══ ORDEM DO FILHO SUGERIDA PELA IDADE (15/12/2026) ═══
   O usuário: no ensino básico a convenção dá 100% ao 1º e ao 2º filho e 60% ao 3º — "o mais novo fica com 60%";
   "eu posso alterar"; "Sim, pode implementar". O e-mail quase nunca diz a ordem, e sem ela não há percentual.
   Conta os filhos/enteados da mesma pessoa no ensino básico no MESMO ANO: os pedidos em aberto de outros filhos e
   os vouchers da memória. Ordena pela data de nascimento (mais velho = 1º). Não sugere quando falta a data de
   algum, quando são mais de 3 ou quando o e-mail/a equipe já disse a ordem. Só sugere: o campo continua editável. */
var VPJ_BASICO = ["EDUCACAO_INFANTIL", "CRECHE", "ENSINO_FUNDAMENTAL", "ENSINO_MEDIO", "PRE_VESTIBULAR", "TECNICO"];

function vpjComOrdem_(x, ctx, g) {
  var aval = vpeAvaliar_(x, ctx), o = null;
  try { o = vpjOrdem_(aval, ctx || {}, g); } catch (e) { o = null; }
  if (!o) return aval;
  if (o.valor) aval = vpeAvaliar_(Object.assign({}, x, { ordemFilho: o.valor }), ctx);
  var c = aval.campos && aval.campos.ordemFilho;
  if (c && !/^editado/.test(c.origem || "")) c.origem = o.origem;
  return aval;
}

function vpjOrdem_(aval, ctx, g) {
  var c = aval && aval.campos;
  if (!c || !c.tipoBeneficiario || ["FILHO", "ENTEADO"].indexOf(String(c.tipoBeneficiario.valor)) === -1) return null;
  function v(k) { return c[k] ? String(c[k].valor || "") : ""; }
  if (VPJ_BASICO.indexOf(v("modalidade").toUpperCase()) === -1 || v("ordemFilho").trim()) return null;
  var ano = (vpePeriodo_(v("periodo")) || "").slice(0, 4);
  if (!ano) return { valor: "", origem: "não sugerido: sem o semestre não dá para contar os filhos do ano" };
  var filhos = [{ nome: v("nomeBeneficiario"), nasc: v("dataNascimento"), de: "este pedido", eu: true }];
  function por(nome, nasc, de) {
    if (!nome) return;
    var ja = filhos.filter(function (f) { return f.nome && vpeNomeBate_(f.nome, nome); })[0];
    if (ja) { if (!ja.nasc && nasc) ja.nasc = nasc; return; }
    filhos.push({ nome: nome, nasc: nasc, de: de });
  }
  ((g && g.pessoa) || []).forEach(function (s) {
    if (["FILHO", "ENTEADO"].indexOf(s.tipo) === -1) return;
    var cs = s.campos || {}, ed = s.ed || {};
    function w(k) { return ed[k] !== undefined && String(ed[k]).trim() !== "" ? String(ed[k]) : cs[k] ? String(cs[k].valor || "") : ""; }
    if (VPJ_BASICO.indexOf(w("modalidade").toUpperCase()) === -1 || (vpePeriodo_(w("periodo")) || "").slice(0, 4) !== ano) return;
    por(s.nomeBen || w("nomeBeneficiario"), w("dataNascimento"), "pedido em aberto (e-mail de " + s.data + ")");
  });
  var mem = null;
  try { mem = typeof ctx.memoriaPessoa === "function" ? ctx.memoriaPessoa(vpeCpf_(v("cpf")), ctx.remetenteEmail) : null; } catch (e) { mem = null; }
  ((mem && mem.vouchers) || []).forEach(function (m) {
    if (["FILHO", "ENTEADO"].indexOf(m.tipo) === -1 || VPJ_BASICO.indexOf(m.modalidade) === -1 || (String(m.periodo || "").match(/20\d{2}/) || [""])[0] !== ano) return; /* 15/12: aceita "'2027/1" e o anual "2027" */
    por(m.beneficiario, m.nascimento, "voucher " + m.protocolo + " (memória)");
  });
  if (filhos.length > 3) return { valor: "", origem: "não sugerido: " + filhos.length + " filhos no ensino básico em " + ano + " — a equipe decide" };
  var sem = filhos.filter(function (f) { return !vpeData_(f.nasc); });
  if (sem.length) return { valor: "", origem: "não sugerido: falta a data de nascimento de " + sem.map(function (f) { return f.nome || "deste filho"; }).join(", ") };
  filhos.sort(function (a, b) { return vpeData_(a.nasc).getTime() - vpeData_(b.nasc).getTime(); });
  var hoje = ctx.hoje || new Date(), pos = 0;
  var linhas = filhos.map(function (f, i) {
    if (f.eu) pos = i + 1;
    return (i + 1) + "º · " + f.nome + " · " + vpeIdade_(vpeData_(f.nasc), hoje) + " anos · " + f.de;
  });
  return { valor: String(pos), origem: "sugerido pela idade: " + (filhos.length === 1 ? "1 filho" : filhos.length + " filhos") + " em " + ano +
    (filhos.length === 3 ? " — o mais novo fica com 60%" : "") + " · confira\n" + linhas.join("\n") };
}

function vpjChaveDoc_(a) {
  return [a.tipo, vpeNorm_(a.nomePessoa), String(a.cpf || "").replace(/\D/g, ""), a.competencia || ""].join("|");
}

/** "do e-mail de dd/mm" no que veio de outro e-mail. */
function vpjOrigens_(aval, ext, x, deOnde, confira) {
  var cs = aval && aval.campos || {};
  Object.keys(deOnde).forEach(function (k) {
    var c = cs[k];
    if (c && String(c.valor || "") && !/^editado/.test(c.origem || "") &&
        /escrito no e-mail|lido no e-mail|classificado pela IA|padrão/.test(c.origem || "")) {
      c.origem = "do e-mail de " + deOnde[k] + confira;
    }
  });
  var meus = {}, outros = {};
  function marcar(mapa, a, data) {
    [a.tipo, a.nomePessoa, a.cpf, a.rg, a.competencia, a.empregador, a.dataNascimento].forEach(function (v) {
      var n = vpeNorm_(v); if (n && !mapa[n]) mapa[n] = data || 1;
    });
  }
  (ext.anexos || []).forEach(function (a) { marcar(meus, a); });
  x.anexos.forEach(function (a) { if (a.doEmail) marcar(outros, a, a.doEmail); });
  Object.keys(cs).forEach(function (k) {
    var c = cs[k], n = vpeNorm_(c && c.valor);
    if (!n || /^editado|e-mail de/.test(c.origem || "") || !/lido n|anexo identificado/.test(c.origem || "")) return;
    if (outros[n] && !meus[n]) c.origem += " (e-mail de " + outros[n] + ")";
  });
}

/** Lendo a caixa: o e-mail novo também completa os outros pedidos abertos da pessoa. */
function vpjCascata_(aval, ext, reg, sh) {
  if (!sh || VPJ_CASCATA || !reg.ID_PEDIDO || !aval || aval.estado === VPE_ESTADOS.IGNORADO) return aval;
  VPJ_ATUAL[String(reg.ID_PEDIDO)] = { reg: reg, ext: ext, campos: aval.campos || {}, pend: aval.pendencias || [] };
  VPJ_CASCATA = true;
  try {
    var g = vpjIrmaos_(ext, { camposEditados: (vpeJson_(reg.DADOS_JSON, {}) || {}).editados || {} }, reg, sh);
    g.pessoa.forEach(function (s) { vpjReconferirUm_(s.r.ID_PEDIDO, sh); });
    /* a reconferência de uma vez dos pedidos já lidos (vpjReconferirAbertos_), aos poucos, até terminar */
    if (!VPJ_AUTO_RODOU) {
      VPJ_AUTO_RODOU = true;
      try { vpjReconferirAbertos_({ limiteMs: 45000, pular: String(reg.ID_PEDIDO) }); } catch (eA) { Logger.log("vpjReconferirAbertos_: " + eA.message); }
      try { vpaRelerFotos_({ pular: String(reg.ID_PEDIDO) }); } catch (eF) { Logger.log("vpaRelerFotos_: " + eF.message); } /* 15/12: fotos "octet-stream" */
    }
  } finally {
    VPJ_CASCATA = false;
    delete VPJ_ATUAL[String(reg.ID_PEDIDO)];
  }
  return aval;
}

/** Reconfere UM pedido aberto, lido agora da aba. Grava só se algo mudou. "Aguardando" só sai se ficar pronto. */
function vpjReconferirUm_(id, sh) {
  var r = vpeLinhaPor_(sh, "ID_PEDIDO", id);
  if (!r || [VPE_ESTADOS.CONCLUIDO, VPE_ESTADOS.EMITIDO, VPE_ESTADOS.IGNORADO].indexOf(String(r.ESTADO)) > -1) return false;
  if (!(vpeJson_(r.DADOS_JSON, {}) || {}).extracao) return false;
  var antes = [r.ESTADO, r.PENDENCIAS_JSON, r.RESPOSTA_SUGERIDA, r.DADOS_JSON, r.ATUALIZADO_EM];
  try {
    vpeReavaliar_(r, {}, "");
    if (antes[0] === VPE_ESTADOS.AGUARDANDO && r.ESTADO !== VPE_ESTADOS.PRONTO) { r.ESTADO = antes[0]; r.RESPOSTA_SUGERIDA = antes[2]; }
    if (r.ESTADO === antes[0] && r.PENDENCIAS_JSON === antes[1] &&
        JSON.stringify((vpeJson_(r.DADOS_JSON, {}) || {}).campos) === JSON.stringify((vpeJson_(antes[3], {}) || {}).campos)) return false;
    vpeGravar_(r, sh);
    return true;
  } catch (e) {
    Logger.log("vpjReconferirUm_ " + id + ": " + e.message);
    return false;
  }
}

/* ═══ RECONFERIR DE UMA VEZ OS PEDIDOS JÁ LIDOS (15/12/2026) ═══
   O usuário: "Sim, cria a rotina e publica em produção". Os pedidos lidos antes desta mudança (ex.: os
   dois e-mails da Marina) só juntariam com mensagem nova. Esta rotina reavalia, uma vez, cada pedido em
   aberto — só recalcula a conferência: não envia, não emite, não muda a extração nem o que a equipe
   editou. Roda sozinha na primeira leitura de e-mail de voucher depois da publicação (até 45 s por
   leitura) e continua de onde parou nas seguintes, até terminar (propriedade VPJ_RECONFERIR). Pelo
   editor: voucherReconferirPedidosAbertos (até ~4 min por execução). */
var VPJ_AUTO_RODOU = false;
var VPJ_LINHAS_FIXAS = null;

function vpjReconferirAbertos_(opcoes) {
  opcoes = opcoes || {};
  var props = PropertiesService.getScriptProperties();
  var marca = String(props.getProperty("VPJ_RECONFERIR") || "");
  if (marca === "FEITO" && !opcoes.deNovo) return { feito: true, revistos: 0, mudaram: 0, faltam: 0 };
  var cursor = opcoes.deNovo ? "" : marca, inicio = Date.now(), limite = opcoes.limiteMs || 240000;
  var sh = vpeAba_();
  var ids = vpjLinhas_(sh).filter(function (r) {
    return [VPE_ESTADOS.CONCLUIDO, VPE_ESTADOS.EMITIDO, VPE_ESTADOS.IGNORADO].indexOf(String(r.ESTADO)) === -1;
  }).map(function (r) { return String(r.ID_PEDIDO); }).sort().filter(function (id) { return id > cursor; });
  /* uma busca de associados e de escolas para a rotina inteira (vpeReavaliar_ cria uma por pedido) */
  var bA = vpeCriarBuscaAssociado_(), bE = vpeCriarBuscaEscola_(), oA = vpeCriarBuscaAssociado_, oE = vpeCriarBuscaEscola_;
  vpeCriarBuscaAssociado_ = function () { return bA; };
  vpeCriarBuscaEscola_ = function () { return bE; };
  VPJ_LINHAS_FIXAS = vpjLinhas_(sh);
  var r = { revistos: 0, mudaram: 0, faltam: 0 }, eraCascata = VPJ_CASCATA;
  VPJ_CASCATA = true;
  try {
    for (var i = 0; i < ids.length; i++) {
      if (Date.now() - inicio > limite) { r.faltam = ids.length - i; break; }
      if (ids[i] !== opcoes.pular && vpjReconferirUm_(ids[i], sh)) r.mudaram++;
      r.revistos++;
      cursor = ids[i];
    }
  } finally {
    vpeCriarBuscaAssociado_ = oA; vpeCriarBuscaEscola_ = oE;
    VPJ_LINHAS_FIXAS = null;
    VPJ_CASCATA = eraCascata;
    props.setProperty("VPJ_RECONFERIR", r.faltam ? cursor : "FEITO");
  }
  r.feito = !r.faltam;
  return r;
}

/** Pelo editor do Apps Script (Executar), se não quiser esperar a próxima leitura. Pode rodar de novo; continua de onde parou. */
function voucherReconferirPedidosAbertos() {
  vpeMotorSoNoEditor_();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) { Logger.log("A leitura da caixa está rodando — tente de novo em um minuto."); return; }
  try {
    var r = vpjReconferirAbertos_({ limiteMs: 240000, deNovo: PropertiesService.getScriptProperties().getProperty("VPJ_RECONFERIR") === "FEITO" });
    Logger.log("Pedidos em aberto reconferidos: " + r.revistos + " (" + r.mudaram + " mudaram)" +
      (r.faltam ? ". Faltam " + r.faltam + " — execute de novo." : ". Terminou."));
  } finally {
    lock.releaseLock();
  }
}
