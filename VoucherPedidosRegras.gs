// ============================================================================
// ARQUIVO: VoucherPedidosRegras.gs
// LER O PEDIDO DE VOUCHER SEM IA — OCR do Drive + regras fixas (11/12/2026).
//
// O usuário, 11/12/2026: os créditos da API acabaram ("não quero gastar mais
// com isso") — e autorizou ("Faça") o desvio de UMA linha em
// vpeProcessarThread_ para que o motor seja escolhido por propriedade:
//
//   VOUCHER_PEDIDOS_MOTOR = "REGRAS"  → este arquivo (custo zero)
//   VOUCHER_PEDIDOS_MOTOR = "IA" ou vazia → vpeChamarIA_ de sempre (nada muda)
//
// O QUE ESTE ARQUIVO DEVOLVE: o MESMO JSON que a IA devolve (o formato de
// vpePromptExtracao_). Daí para a frente é tudo igual — vpeNormalizarExtracao_
// e vpeAvaliar_ decidem o estado, como sempre. Regra não adivinha: o que não
// for achado fica "" e o pedido cai em "Precisa você" para a Secretaria.
//
// OCR: docIA_ocrParaTexto_ (IA_DocumentosSindicalizacao.gs) — o OCR GRATUITO
// do Google Drive. O documento não sai do Google do sindicato.
//
// ILEGÍVEL (usuário, 11/12/2026: "mesmo se a leitura não estiver legível, a
// gente pode solicitar um novo documento"): anexo cujo OCR não achou o que
// um documento daquele tipo precisa ter volta com legivel:false — não conta
// como entregue e entra no pedido de complemento como documento a reenviar.
// ============================================================================

/** O ponto de desvio. Mesmo retorno de vpeChamarIA_(vpePromptExtracao_(...), blocos). */
function vpeExtrairPedido_(texto, lista, abertos, blocos) {
  var motor = "";
  try { motor = String(PropertiesService.getScriptProperties().getProperty("VOUCHER_PEDIDOS_MOTOR") || ""); } catch (e) {}
  if (motor.toUpperCase() === "REGRAS") return vpeRegrasExtrair_(texto, lista, abertos, blocos);
  return vpeChamarIA_(vpePromptExtracao_(texto, lista, abertos), blocos);
}

/* LIGAR/DESLIGAR PELO EDITOR (14/12/2026): projeto com mais de 50 propriedades deixa a tela de
   Propriedades do script só de leitura. Escolha a função na lista do editor e clique em Executar.
   TRAVA: só vale rodando no EDITOR pelo dono do projeto — no app publicado o visitante é anônimo
   (getActiveUser vazio) e nada muda. */
function vpeMotorSoNoEditor_() {
  var ativo = "", dono = "";
  try { ativo = String(Session.getActiveUser().getEmail() || "").toLowerCase(); } catch (e) {}
  try { dono = String(Session.getEffectiveUser().getEmail() || "").toLowerCase(); } catch (e) {}
  if (!ativo || ativo !== dono) throw new Error("Rode pelo editor do Apps Script, logado como o dono do projeto.");
}
function voucherLigarMotorSemIA() {
  vpeMotorSoNoEditor_();
  PropertiesService.getScriptProperties().setProperty("VOUCHER_PEDIDOS_MOTOR", "REGRAS");
  Logger.log("VOUCHER_PEDIDOS_MOTOR = " + PropertiesService.getScriptProperties().getProperty("VOUCHER_PEDIDOS_MOTOR") +
    " — os pedidos de voucher por e-mail passam a ser lidos SEM IA (regras + OCR do Drive).");
}
function voucherDesligarMotorSemIA() {
  vpeMotorSoNoEditor_();
  PropertiesService.getScriptProperties().deleteProperty("VOUCHER_PEDIDOS_MOTOR");
  Logger.log("VOUCHER_PEDIDOS_MOTOR apagada — os pedidos voltam a ser lidos pela IA.");
}

var VPR_MESES_ = ["JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO", "JULHO",
  "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];

/** Texto do e-mail + blocos de anexo → JSON no formato da IA. */
function vpeRegrasExtrair_(texto, lista, abertos, blocos) {
  var t = String(texto || "");
  var tn = vpeNorm_(t);

  /* Os blocos só existem para os anexos lidos; "lista" numera todos. */
  var lidos = [];
  (lista || []).forEach(function (l) {
    var m = String(l).match(/^Anexo (\d+): (.*) \(([^)]*)\)\s*$/);
    if (m) lidos.push({ indice: +m[1], nome: m[2], mime: m[3] });
  });
  var anexos = lidos.map(function (a, i) {
    var b = (blocos || [])[i];
    var ocr = "";
    try { if (b && b.source && b.source.data) ocr = String(docIA_ocrParaTexto_(b.source.data, a.nome, a.mime) || ""); }
    catch (e) { ocr = ""; }
    return vprLerDocumento_(ocr, a.nome, a.indice);
  });
  (lista || []).forEach(function (l) {
    var m = String(l).match(/^Anexo (\d+): (.*) \(([^)]*)\) — NÃO enviado/);
    if (m) anexos.push({ indice: +m[1], tipo: vprTipoPeloNome_(m[2]), nome_pessoa: "", cpf: "", rg: "",
      data_nascimento: "", competencia: "", empregador: "", cnpj_empregador: "", legivel: false });
  });
  anexos.sort(function (a, b) { return a.indice - b.indice; });

  /* Titular: CPF do e-mail; se não houver, o do RG/CNH. */
  var cpfEmail = vprCpfs_(t)[0] || "";
  var docsId = anexos.filter(function (a) { return a.legivel && (a.tipo === "RG" || a.tipo === "CNH"); });
  var cc = anexos.filter(function (a) { return a.legivel && a.tipo === "CONTRACHEQUE"; })[0];
  var nomeTit = (cc && cc.nome_pessoa) || "";

  /* Beneficiário: dependente se o e-mail fala em filho/enteado/cônjuge ou veio certidão. */
  var certs = anexos.filter(function (a) { return a.legivel && a.tipo === "CERTIDAO_NASCIMENTO"; });
  var tipoBen = /\bENTEAD/.test(tn) ? "ENTEADO"
    : /\b(ESPOSA|ESPOSO|MARIDO|CONJUGE|COMPANHEIR)/.test(tn) ? "CONJUGE"
    : (/\bFILH[OA]S?\b|\bDEPENDENTE/.test(tn) || certs.length) ? "FILHO"
    : (/\bPARA MIM\b|\bPRA MIM\b|\bMEU CURSO\b|\bMINHA GRADUACAO\b|\bMINHA POS\b/.test(tn) ? "TITULAR" : "");
  var nomeBen = "", nascBen = "";
  if (tipoBen && tipoBen !== "TITULAR") {
    var docBen = certs[0] || docsId.filter(function (d) {
      return d.nome_pessoa && (!nomeTit || !vpeNomeBate_(d.nome_pessoa, nomeTit)) && d.cpf !== cpfEmail;
    })[docsId.length > 1 ? 0 : 1];
    if (docBen) { nomeBen = docBen.nome_pessoa; nascBen = docBen.data_nascimento; }
    if (!nomeBen) nomeBen = vprNomeDepoisDe_(t, /(?:meu|minha)?\s*(?:filh[oa]|enteado|enteada|dependente)\s*[,:\-]?\s*/i);
  }

  var curso = vprCurso_(t, tn);
  /* Ensino básico (creche ao médio) é sempre de dependente: quem trabalha não está no 7º ano. */
  if (!tipoBen && /CRECHE|EDUCACAO_INFANTIL|ENSINO_FUNDAMENTAL|ENSINO_MEDIO/.test(curso.modalidade)) tipoBen = "FILHO";
  if (tipoBen && tipoBen !== "TITULAR" && !nomeBen) nomeBen = vprNomeSoltoNoCorpo_(t);
  var nomeDePara = false;
  if (tipoBen && tipoBen !== "TITULAR" && !nomeBen) { nomeBen = vprNomeParaDe_(t); nomeDePara = !!nomeBen; }   /* 23/12/2026: "bolsa para NOME" */
  var periodo = vpePeriodo_(t);
  if (!periodo) {
    var ano = tn.match(/\b(?:ANO LETIVO|LETIVO|ANO|PARA|EM|MATRICULA|REMATRICULA)\s*(?:DE\s*)?(20\d{2})\b/) ||
      /* um ano só, do atual em diante ("matrícula 2027") */
      (function () { var anos = (tn.match(/\b20\d{2}\b/g) || []).filter(function (a) { return +a >= new Date().getFullYear(); });
        anos = anos.filter(function (a, k) { return anos.indexOf(a) === k; }); return anos.length === 1 ? [anos[0], anos[0]] : null; })();
    if (ano) {
      var ab = (abertos || []).filter(function (p) { return p.indexOf(ano[1]) === 0; });
      periodo = ab[0] || "";
    }
  }
  if (!periodo) periodo = vprPeriodoPorSemestre_(tn, abertos);   /* 23/12/2026: "iniciará no segundo semestre" */
  var ordem = tn.match(/\b(1|2|3|PRIMEIR|SEGUND|TERCEIR)[OA]?\s*(?:O\s*)?FILH/);
  var ordemFilho = !ordem ? "" : ({ PRIMEIR: "1", SEGUND: "2", TERCEIR: "3" }[ordem[1]] || ordem[1]);

  var achados = [];
  if (docsId.length) achados.push(docsId[0].tipo);
  if (cc) achados.push("contracheque" + (cc.competencia ? " " + cc.competencia : ""));
  if (certs.length) achados.push("certidão");
  if (nomeDePara) achados.push("nome do beneficiário lido de \"para …\"");
  var ileg = anexos.filter(function (a) { return !a.legivel; }).length;

  return {
    eh_pedido_voucher: /VOUCHER|BOLSA|CERTIFICADO|DESCONTO|DECLARACAO|MATRICULA/.test(tn),
    titular: { nome: nomeTit, cpf: cpfEmail || (docsId[0] && docsId[0].cpf) || "", telefone: vprTelefone_(t) },
    beneficiario: { tipo: tipoBen, nome: nomeBen, data_nascimento: nascBen },
    curso: curso.curso,
    cursos_na_conversa: curso.cursosNaConversa,
    modalidade: curso.modalidade,
    area: curso.area,
    instituicao_ensino: vprInstituicao_(t),
    email_instituicao: "",
    periodo: periodo,
    regime: curso.modalidade ? (/GRADUACAO|POS_GRADUACAO|TECNICO|PRE_VESTIBULAR/.test(curso.modalidade) ? "SEMESTRAL" : "ANUAL") : "",
    ordem_filho: ordemFilho,
    anexos: anexos,
    resumo: "Leitura por regras (sem IA)" + (achados.length ? ": " + achados.join(", ") : "") +
      (ileg ? " · " + ileg + " anexo(s) ilegível(is) ou não lido(s)" : "") + "."
  };
}

/** Um anexo: texto do OCR → tipo, dados e se está legível. */
function vprLerDocumento_(ocr, nomeArquivo, indice) {
  var tn = vpeNorm_(ocr);
  var tipo = vprTipoPeloTexto_(tn) || "";
  /* 14/12/2026 (caso real, Marista Colatina): documento com texto mas de tipo que as regras não conhecem
     (declaração de matrícula, ficha do colégio…) contava como ILEGÍVEL. Ilegível é só o que o OCR não leu. */
  var legivel = tn.length >= 40;
  if (!tipo) tipo = vprTipoPeloNome_(nomeArquivo);
  var cpfs = vprCpfs_(ocr);
  var out = { indice: indice, tipo: tipo, nome_pessoa: "", cpf: cpfs[0] || "", rg: "", data_nascimento: "",
    competencia: "", empregador: "", cnpj_empregador: "", legivel: legivel };
  if (!legivel) return out;

  if (tipo === "CONTRACHEQUE" || tipo === "DECLARACAO_ESCOLA" || tipo === "CTPS") {
    out.competencia = vprCompetencia_(tn);
    var cnpj = String(ocr).match(/\d{2}\.?\d{3}\.?\d{3}\s*\/?\s*\d{4}\s*-?\s*\d{2}/);
    if (cnpj) out.cnpj_empregador = cnpj[0].replace(/\D/g, "");
    out.nome_pessoa = vprNomeAposRotulo_(ocr, /^(NOME( DO)? (FUNCIONARIO|EMPREGADO|SERVIDOR|COLABORADOR)|FUNCIONARIO|EMPREGADO|COLABORADOR)\b/);
    if (tipo === "CONTRACHEQUE" && !out.competencia) out.legivel = false;
  } else {
    out.nome_pessoa = vprNomeAposRotulo_(ocr, /^NOME\b/);
    out.data_nascimento = vprNascimento_(ocr, tn);
    if (tipo === "CERTIDAO_NASCIMENTO" && !out.data_nascimento) out.legivel = false;
    if ((tipo === "RG" || tipo === "CNH") && !out.cpf && !out.nome_pessoa) out.legivel = false;
  }
  return out;
}

function vprTipoPeloTexto_(tn) {
  if (/CERTIDAO DE CASAMENTO/.test(tn)) return "CERTIDAO_CASAMENTO";
  if (/CERTIDAO DE NASCIMENTO|REGISTRO CIVIL DAS PESSOAS NATURAIS/.test(tn) && /NASC/.test(tn)) return "CERTIDAO_NASCIMENTO";
  if (/CARTEIRA NACIONAL DE HABILITACAO|PERMISSAO PARA DIRIGIR|\bDETRAN\b|SENATRAN|DENATRAN/.test(tn)) return "CNH";
  if (/REGISTRO GERAL|CARTEIRA DE IDENTIDADE|SECRETARIA DE (ESTADO DA )?SEGURANCA|INSTITUTO DE IDENTIFICACAO/.test(tn)) return "RG";
  if (/CARTEIRA DE TRABALHO|\bCTPS\b/.test(tn) && /CONTRATO|ADMISSAO|EMPREGADOR/.test(tn)) return "CTPS";
  if (/(DEMONSTRATIVO|RECIBO) DE PAGAMENTO|CONTRA ?CHEQUE|HOLERITE|FOLHA DE PAGAMENTO|\bPROVENTOS\b|\bVENCIMENTOS\b/.test(tn) &&
      /LIQUIDO|DESCONTOS|TOTAL/.test(tn)) return "CONTRACHEQUE";
  if (/DECLARA(MOS)?\b/.test(tn) && /FUNCIONARI|COLABORADOR|EMPREGAD|CONTRATAD|ADMITID|TRABALHA/.test(tn)) return "DECLARACAO_ESCOLA";
  if (/IMPOSTO (SOBRE A )?RENDA|DECLARACAO DE AJUSTE/.test(tn)) return "IMPOSTO_RENDA";
  return "";
}

function vprTipoPeloNome_(nome) {
  var n = vpeNorm_(nome);
  if (/CONTRA ?CHEQUE|CONRACHEQUE|HOLERITE|PAGAMENTO|FOLHA/.test(n)) return "CONTRACHEQUE";
  if (/\bCNH\b|HABILITA/.test(n)) return "CNH";
  if (/\bRG\b|IDENTIDADE/.test(n)) return "RG";
  if (/CERTID|NASCIMENTO/.test(n)) return "CERTIDAO_NASCIMENTO";
  if (/DECLARA/.test(n)) return "DECLARACAO_ESCOLA";
  if (/CTPS|CARTEIRA DE TRABALHO/.test(n)) return "CTPS";
  return "OUTRO";
}

/** CPFs válidos (dígito verificador) — telefone de 11 dígitos não passa. */
function vprCpfs_(texto) {
  var out = [];
  (String(texto || "").match(/\d{3}\.?\s?\d{3}\.?\s?\d{3}\s?-?\s?\d{2}/g) || []).forEach(function (c) {
    var d = vpeCpf_(c);
    if (d && out.indexOf(d) < 0) out.push(d);
  });
  return out;
}

/** MM/AAAA de referência: "COMPETÊNCIA 11/2026", "NOVEMBRO/2026", "NOVEMBRO DE 2026". */
function vprCompetencia_(tn) {
  var cand = [];
  var re = /\b(0?[1-9]|1[0-2])\s+(20\d{2})\b/g, m;   // vpeNorm_ troca "/" por espaço
  while ((m = re.exec(tn))) cand.push({ mes: +m[1], ano: +m[2], i: m.index });
  var reM = new RegExp("\\b(" + VPR_MESES_.join("|") + ")\\s+(?:DE\\s+)?(20\\d{2})\\b", "g");
  while ((m = reM.exec(tn))) cand.push({ mes: VPR_MESES_.indexOf(m[1]) + 1, ano: +m[2], i: m.index });
  if (!cand.length) return "";
  var hoje = new Date(), limite = hoje.getFullYear() * 12 + hoje.getMonth() + 2;
  var rot = tn.search(/COMPETENCIA|REFERENCIA|MES REF|PERIODO|MES ANO/);
  cand = cand.filter(function (c) { return c.ano * 12 + c.mes <= limite; });
  if (!cand.length) return "";
  if (rot > -1) {
    var perto = cand.filter(function (c) { return c.i >= rot && c.i - rot < 80; })[0];
    if (perto) return ("0" + perto.mes).slice(-2) + "/" + perto.ano;
  }
  cand.sort(function (a, b) { return (b.ano * 12 + b.mes) - (a.ano * 12 + a.mes); });
  return ("0" + cand[0].mes).slice(-2) + "/" + cand[0].ano;
}

/** Data de nascimento: a que vem depois de "NASC", senão a única data plausível. */
function vprNascimento_(ocr, tn) {
  var s = String(ocr || "");
  var datas = [], re = /\b(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})\b/g, m;
  while ((m = re.exec(s))) {
    var d = +m[1], mm = +m[2], a = +m[3];
    if (d >= 1 && d <= 31 && mm >= 1 && mm <= 12 && a > 1930 && a <= new Date().getFullYear()) {
      datas.push({ txt: ("0" + d).slice(-2) + "/" + ("0" + mm).slice(-2) + "/" + a, i: m.index });
    }
  }
  var reExt = new RegExp("\\b(\\d{1,2})\\s+DE\\s+(" + VPR_MESES_.join("|") + ")\\s+DE\\s+(\\d{4})\\b", "g");
  var extenso = [];
  while ((m = reExt.exec(tn))) extenso.push(("0" + m[1]).slice(-2) + "/" + ("0" + (VPR_MESES_.indexOf(m[2]) + 1)).slice(-2) + "/" + m[3]);
  var pos = s.toUpperCase().search(/NASC/);
  if (pos > -1) {
    var depois = datas.filter(function (x) { return x.i > pos && x.i - pos < 120; })[0];
    if (depois) return depois.txt;
  }
  if (datas.length === 1) return datas[0].txt;
  if (extenso.length) return extenso[0];
  return "";
}

/** O nome que vem na mesma linha ou na linha de baixo de um rótulo ("NOME"). */
function vprNomeAposRotulo_(ocr, reRotulo) {
  var linhas = String(ocr || "").split(/\r?\n/).map(function (l) { return l.trim(); });
  for (var i = 0; i < linhas.length; i++) {
    var n = vpeNorm_(linhas[i]);
    if (!reRotulo.test(n) || /FILIACAO|\bPAI\b|\bMAE\b|SOCIAL|EMPRESA|FANTASIA/.test(n)) continue;
    var resto = n.replace(reRotulo, "").replace(/^\W+/, "").trim();
    var cand = vprPareceNome_(resto) ? resto : (i + 1 < linhas.length && vprPareceNome_(vpeNorm_(linhas[i + 1])) ? vpeNorm_(linhas[i + 1]) : "");
    if (cand) return cand;
  }
  return "";
}

function vprPareceNome_(n) {
  var p = String(n || "").split(" ").filter(String);
  return p.length >= 2 && p.length <= 8 && !/\d/.test(n) &&
    !/\b(DATA|NASCIMENTO|CPF|REGISTRO|CERTIDAO|CARTEIRA|VALIDA|ASSINATURA|REPUBLICA|BRASIL|ESTADO)\b/.test(n);
}

/** Nome com iniciais maiúsculas logo depois de um padrão ("minha filha Ana Souza"). */
function vprNomeDepoisDe_(texto, reAntes) {
  var re = new RegExp(reAntes.source + "([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\\s+(?:d[aeo]s?\\s+)?[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+){1,5})");
  var m = String(texto || "").match(re);
  return m ? vpeNorm_(m[1]) : "";
}

/** Curso, modalidade e área pelo que está escrito. Área só quando inequívoca. */
/* CURSO (14/12/2026, caso Jhuly: "no corpo do e-mail está dizendo Marketing e na conferência fala Psicologia").
   1. Reconhece os cursos do dia a dia (a mesma família de voucherAreaDoCurso_, que dá a área).
   2. Procura primeiro no texto da mensagem MAIS RECENTE de quem pediu; depois nas anteriores; assinatura e
      assunto por último.
   3. Dois cursos diferentes na conversa: não escolhe — devolve vazio e a lista, e a tela pede para escolher. */
var VPR_CURSOS_ = ["PEDAGOGIA", "LETRAS", "DIREITO", "ADMINISTRACAO", "CIENCIAS CONTABEIS", "CONTABILIDADE", "PSICOLOGIA",
  "ENFERMAGEM", "MEDICINA", "MEDICINA VETERINARIA", "ODONTOLOGIA", "FISIOTERAPIA", "NUTRICAO", "FARMACIA", "BIOMEDICINA",
  "EDUCACAO FISICA", "ENGENHARIA [A-Z]+", "ARQUITETURA E URBANISMO", "ARQUITETURA", "CIENCIA DA COMPUTACAO",
  "SISTEMAS DE INFORMACAO", "ANALISE E DESENVOLVIMENTO DE SISTEMAS", "PUBLICIDADE E PROPAGANDA", "JORNALISMO", "HISTORIA",
  "GEOGRAFIA", "MATEMATICA", "SERVICO SOCIAL", "GESTAO [A-Z]+", "RADIOLOGIA", "FONOAUDIOLOGIA", "MARKETING",
  "RECURSOS HUMANOS", "TURISMO", "TEOLOGIA", "MUSICA", "ARTES VISUAIS", "DESIGN GRAFICO", "DESIGN DE INTERIORES",
  "DESIGN DE MODA", "DESIGN", "SECRETARIADO EXECUTIVO", "SECRETARIADO", "CIENCIAS ECONOMICAS", "ECONOMIA",
  "RELACOES INTERNACIONAIS", "LOGISTICA", "FILOSOFIA", "SOCIOLOGIA", "CIENCIAS SOCIAIS", "COMUNICACAO SOCIAL",
  "ESTETICA E COSMETICA", "TERAPIA OCUPACIONAL", "CIENCIAS BIOLOGICAS", "BIOLOGIA", "QUIMICA", "FISICA", "ESTATISTICA",
  "AGRONOMIA", "TECNOLOGIA DA INFORMACAO", "REDES DE COMPUTADORES"];
/* O mais comprido primeiro: "MEDICINA VETERINARIA" antes de "MEDICINA", "EDUCACAO FISICA" antes de "FISICA". */
var VPR_CURSOS_RE_ = new RegExp("\\b(" + VPR_CURSOS_.slice().sort(function (a, b) { return b.length - a.length; }).join("|") + ")\\b", "g");
function vprCursosEm_(tn) {
  var achou = [], m;
  VPR_CURSOS_RE_.lastIndex = 0;
  while ((m = VPR_CURSOS_RE_.exec(String(tn || "")))) if (achou.indexOf(m[1]) < 0) achou.push(m[1]);
  return achou;
}
/* A conversa ("--- Mensagem de ... ---", da mais antiga para a mais nova) → partes, da MAIS NOVA para a mais antiga:
   { assunto, corpo, assinatura }. A assinatura começa na despedida, na primeira imagem [cid:] ou na linha só com um nome. */
function vprPartesConversa_(t) {
  var blocos = String(t || "").split(/^--- Mensagem de [^\n]*---\s*$/m).filter(function (x) { return String(x).trim(); });
  return blocos.reverse().map(function (b) {
    var linhas = String(b).split(/\r?\n/), assunto = "", corpo = [], ass = [], naAssinatura = false, conteudo = 0;
    linhas.forEach(function (l) {
      var x = l.trim();
      if (!naAssinatura && /^Assunto:/i.test(x)) { assunto = x.replace(/^Assunto:\s*/i, ""); return; }
      if (!naAssinatura && x && (/^(atenciosamente|att\.?|obrigad|grat[ao]|cordialmente|abra[çc]os|sauda[çc][õo]es)/i.test(x) ||
          /^\[cid:/i.test(x) || /^(--|__)/.test(x) ||
          (conteudo > 0 && /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+(?:d[aeo]s?\s+|e\s+)?[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+){1,5}$/.test(x) &&
           !/^(Bom|Boa|Ol[áa]|Prezad|Caro|Cara|Senhor)/.test(x)))) naAssinatura = true;
      if (naAssinatura) ass.push(l); else { corpo.push(l); if (x) conteudo++; }
    });
    return { assunto: assunto, corpo: corpo.join("\n"), assinatura: ass.join("\n") };
  });
}
function vprCurso_(t, tn) {
  var r = { curso: "", modalidade: "", area: "", cursosNaConversa: [] };
  var m;
  if (/\bPOS GRADUACAO\b|\bPOS\b|\bMBA\b|ESPECIALIZACAO|MESTRADO|DOUTORADO/.test(tn)) r.modalidade = "POS_GRADUACAO";
  else if (/GRADUACAO|FACULDADE|\bPERIODO\b|BACHAREL|LICENCIATURA|TECNOLOG/.test(tn)) r.modalidade = "GRADUACAO";
  else if (/PRE VESTIBULAR|CURSINHO/.test(tn)) r.modalidade = "PRE_VESTIBULAR";
  else if (/CURSO TECNICO|\bTECNICO EM\b/.test(tn)) r.modalidade = "TECNICO";
  else if (/BERCARIO|\bCRECHE\b/.test(tn)) r.modalidade = "CRECHE";
  else if (/MATERNAL|EDUCACAO INFANTIL|\bINFANTIL\b|\bPRE ESCOLA\b|\bGRUPO [1-5]\b|\bG[1-5]\b|\bPRE [12]\b/.test(tn)) r.modalidade = "EDUCACAO_INFANTIL";
  else if (/\b[1-3] ?O? ANO (DO )?(ENSINO )?MEDIO\b|\bENSINO MEDIO\b|\b[1-3] ?O? (ANO|SERIE) (DO )?EM\b/.test(tn)) r.modalidade = "ENSINO_MEDIO";
  else if (/\b[1-9] ?O? ANO\b|FUNDAMENTAL|\bEFA[FI]\b|\b[1-9] ?A? SERIE\b/.test(tn)) r.modalidade = "ENSINO_FUNDAMENTAL";

  if (!r.modalidade || r.modalidade === "GRADUACAO" || r.modalidade === "POS_GRADUACAO") {
    var partes = vprPartesConversa_(t);
    if (!partes.length) partes = [{ assunto: "", corpo: String(t || ""), assinatura: "" }];
    /* Na ordem de confiança: corpos (do mais novo), assuntos, assinaturas. */
    var ordem = partes.map(function (p) { return p.corpo; })
      .concat(partes.map(function (p) { return p.assunto; }), partes.map(function (p) { return p.assinatura; }));
    var todos = [], escolhido = "";
    ordem.forEach(function (txt) {
      vprCursosEm_(vpeNorm_(txt)).forEach(function (c) {
        if (todos.indexOf(c) < 0) todos.push(c);
        if (!escolhido) escolhido = c;
      });
    });
    if (todos.length > 1) r.cursosNaConversa = todos;          // dúvida: quem escolhe é a pessoa
    else if (escolhido) r.curso = escolhido;
    if (todos.length && !r.modalidade) r.modalidade = "GRADUACAO";
  }
  if ((r.modalidade === "GRADUACAO" || r.modalidade === "POS_GRADUACAO" || r.modalidade === "TECNICO") && !r.curso && !r.cursosNaConversa.length) {
    m = String(t).match(/(?:curso de|gradua[çc][ãa]o em|p[óo]s[- ]gradua[çc][ãa]o em|t[ée]cnico em|cursar|curso:)\s*([A-Za-zÀ-ú ]{3,50}?)(?=[.,;\n]|\s+(?:na|no|da|do|pela|pelo|para|em|noturno|matutino|vespertino)\b|$)/i);
    if (m) r.curso = vpeNorm_(m[1]);
  }
  if (r.curso && (r.modalidade === "GRADUACAO" || r.modalidade === "POS_GRADUACAO" || r.modalidade === "TECNICO")) {
    var c = r.curso;
    try { if (typeof voucherAreaDoCurso_ === "function") r.area = String(voucherAreaDoCurso_(c).area || ""); } catch (eA) {}
    if (!r.area) {
      if (/ENGENHARIA|ARQUITETURA/.test(c)) r.area = "ENGENHARIA";
      else if (/ENFERMAGEM|MEDICINA|ODONTOLOGIA|FISIOTERAPIA|NUTRICAO|FARMACIA|BIOMEDICINA|FONOAUDIOLOGIA|RADIOLOGIA/.test(c)) r.area = "SAUDE";
      else if (/PEDAGOGIA|DIREITO|ADMINISTRACAO|LETRAS|HISTORIA|GEOGRAFIA|PUBLICIDADE|JORNALISMO|COMUNICACAO|CONTABEIS|SERVICO SOCIAL|GESTAO/.test(c)) r.area = "HUMANAS";
    }
  } else if (r.modalidade && !/GRADUACAO|TECNICO/.test(r.modalidade)) {
    m = tn.match(/\b(GRUPO [1-5]|G[1-5]|PRE [12]|MATERNAL ?I{0,3}|BERCARIO ?I{0,3}|[1-9] ?O? ANO( DO)?( ENSINO)?( FUNDAMENTAL| MEDIO)?( I{1,2})?|[1-9] ?A? SERIE)\b/);
    if (m) r.curso = m[1].replace(/\s+/g, " ").trim();
  }
  return r;
}

/** "Colégio São José", "Faculdade Multivix" — e as redes mais citadas. */
function vprInstituicao_(t) {
  var m = String(t || "").match(/\b([Cc]ol[ée]gio|[Ee]scola|[Ff]aculdade|[Uu]niversidade|[Cc]entro [Ee]ducacional|[Cc]entro de [Ee]duca[çc][ãa]o [Ii]nfantil|[Ii]nstituto|Rede)\s+((?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][\wÀ-ú'’\-]*|d[aeo]s?|e)(?:\s+(?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][\wÀ-ú'’\-]*|d[aeo]s?|e)){0,5})/);
  if (m) return (m[1].charAt(0).toUpperCase() + m[1].slice(1) + " " + m[2].replace(/\s+(d[aeo]s?|e)$/i, "")).trim();
  var r = vpeNorm_(t).match(/\b(MULTIVIX|UVV|FAESA|DOCTUM|SALESIANO|MARISTA|UNIVIX|EMESCAM|FDV|UNESC|PIO XII|CENTRO UNIVERSITARIO [A-Z]+)\b/);
  return r ? r[1] : "";
}

/** Nome completo sozinho numa linha do corpo ("Fabrícia Ronchetti de Souza"), antes da despedida.
    Só o corpo de quem escreveu: cabeçalho "--- Mensagem de", "Assunto:" e a assinatura ficam de fora. */
function vprNomeSoltoNoCorpo_(texto) {
  var linhas = String(texto || "").split(/\r?\n/).map(function (l) { return l.trim(); });
  for (var i = 0; i < linhas.length; i++) {
    var l = linhas[i];
    if (/^(atenciosamente|att\.?|obrigad|grat[ao]|cordialmente|abra[çc]os|sauda[çc][õo]es)/i.test(l)) break;
    if (!l || /^---|^Assunto:/i.test(l)) continue;
    if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+(?:d[aeo]s?\s+|e\s+)?[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+){1,5}$/.test(l) &&
        !/^(Bom|Boa|Ol[áa]|Prezad|Caro|Cara|Senhor)/.test(l)) return vpeNorm_(l);
  }
  return "";
}

function vprTelefone_(t) {
  var m = String(t || "").match(/\(?\b(2[78])\)?\s*9?\s?\d{4}[\s\-]?\d{4}\b/);
  return m ? m[0].replace(/\D/g, "") : "";
}
