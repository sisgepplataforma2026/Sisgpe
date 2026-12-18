// =============================================================================
// ARQUIVO: Voucher.gs
// Núcleo do módulo de Bolsas/Voucher
// Mantém helpers, setup, regras, escolas, documentos, listagens e dashboard
// =============================================================================

/* ================= CONFIG ================= */

/* PADRÃO DE PRODUÇÃO — não leia esta constante para gravar arquivo.
   A pasta em uso sai de getRecursoId_("VOUCHER_DOCUMENTOS")
   (AmbienteRecursos.gs), que troca por ambiente. */
const PASTA_VOUCHER_DOCUMENTOS_ID = "1PyMA0bm0FZuyYONlY4dNNo3pgJRiI63n";

/* A LOGO É LIDA DO DRIVE E EMBUTIDA EM base64 — não é buscada por URL.
 *
 * O endereço abaixo continua aqui só como registro de qual arquivo é. Quem
 * monta o documento chama `logoSindicatoVoucher_()` (VoucherPdf.gs), que faz
 * o mesmo que já se faz com a assinatura do presidente.
 *
 * POR QUÊ: `getAs(MimeType.PDF)` renderiza o HTML num processo do Google que
 * não carrega imagem por URL externa de forma confiável — às vezes vem, às
 * vezes o PDF sai com o quadrado vazio no lugar do brasão, e não há erro
 * nenhum no log. Foi por isso que a assinatura virou base64 em 12/08/2026; a
 * logo tinha o mesmo risco e ficou de fora naquele dia.
 *
 * O sintoma é traiçoeiro: na prévia, que é HTML no navegador, a imagem
 * aparece — o navegador busca a URL sem problema. Só no PDF é que some. Ou
 * seja, conferir pela prévia não prova nada sobre a logo. */
const LOGO_VOUCHER_FILE_ID = "1c-RHfb0W-wl_ZK1xlMjNRs9DS4ep2ov7";
const LOGO_VOUCHER        = "https://lh3.googleusercontent.com/d/1c-RHfb0W-wl_ZK1xlMjNRs9DS4ep2ov7";
const PRESIDENTE_VOUCHER  = "Leonil Dias da Silva";
const CARGO_PRESIDENTE_V  = "Presidente Sindeducação-ES";
const ENDERECO_SIND_V     = "AV. NOSSA SENHORA DOS NAVEGANTES, 755, ED PALÁCIO DA PRAIA S 707, ENSEADA DO SUÁ, VITÓRIA, ES";
const TELEFONE_SIND_V     = "Tel.: 27 3222-2706 / 27 3223-8866";
const SITE_SIND_V         = "www.sindeducacao.com · secretaria@sindeducacao.com";
const CCT_TEXTO_V         = "Convenção Coletiva de Trabalho 2026/2027";
/* Fundamento do voucher na CCT registrada no MTE (ES000256/2026): Cláusula 12ª
   — Do Incentivo ao Aprimoramento, § 3º, que incorpora o Convênio Educacional
   Sinepe-ES x SindEducação-ES. Valia "Cláusula 5ª, § 4º", que no registro é
   prazo de pagamento de salário. O certificado (VoucherPdf.gs) cita a cláusula
   pelo nome e não lê esta constante; ela fica correta para quem vier a ler. */
const CCT_CLAUSULA_V      = "Cláusula 12ª, § 3º";

/* Assinatura do presidente, em imagem.
 *
 * MESMO ARQUIVO já usado pelo ofício de documentação fiscal
 * (Despesas_Oficio_Fiscal.gs:133), onde o id está escrito direto no meio da
 * função. Aqui ele vira constante nomeada. Os dois pontos deveriam usar uma
 * função só — fica registrado como consolidação a fazer em commit separado,
 * porque mexer no ofício fiscal para acrescentar assinatura ao voucher é
 * misturar duas coisas. */
const ASSINATURA_FILE_ID_V = "1hktAmOL6c9XjU8ckAyJ3Y4cn39ILpsoe";

/* ================= HELPERS GERAIS ================= */

function normalizarCPF_(cpf) {
  return String(cpf || "").replace(/\D/g, "");
}

/**
 * CPF formatado, devolvendo o zero à esquerda que a planilha comeu.
 *
 * O CASO REAL (12/08/2026): o certificado saiu com "8538104780" cru, dez
 * dígitos. Não era CPF errado no cadastro — era a planilha guardando a
 * coluna como NÚMERO, e número não tem zero à esquerda. O CPF verdadeiro
 * começa com 0, e o Sheets o descartou na gravação.
 *
 * A versão anterior desistia (`if (d.length !== 11) return cpf`) e imprimia
 * o número cru no documento oficial. Silenciosa e feia: quem lê o
 * certificado vê um CPF que não existe.
 *
 * COMO SE COMPLETA SEM CHUTAR
 *
 * Zeros só somem da ESQUERDA, e só na quantidade que falta para 11. Então a
 * reconstrução é determinística: 10 dígitos = faltou um zero, 9 = faltaram
 * dois. Mas completar não basta — é preciso PROVAR que o resultado é um CPF
 * de verdade, e para isso existe o dígito verificador. `cpfValido`
 * (Utils.gs:269) confere os dois dígitos.
 *
 * Se o CPF completado não passar na conferência, o número não era um CPF com
 * zero perdido — era outra coisa. Aí devolve como veio, sem inventar. Um
 * documento com o dado cru é ruim; um documento com um CPF fabricado que
 * pertence a outra pessoa é muito pior.
 */
function formatarCpfVoucher_(cpf) {
  var d = normalizarCPF_(cpf);

  if (d.length > 0 && d.length < 11 && d.length >= 9) {
    var completo = ("00" + d).slice(-11);
    var passa = true;
    try { passa = (typeof cpfValido === "function") ? cpfValido(completo) : true; } catch (e) {}
    if (passa) {
      Logger.log("CPF recuperado: a planilha guardou " + d.length +
                 " dígitos (zero à esquerda perdido por estar como número).");
      d = completo;
    }
  }

  if (d.length !== 11) return String(cpf || "");
  return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function normalizarTextoVoucher_(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function calcularIdade_(dataNascimento) {
  if (!dataNascimento) return "";

  const data = new Date(dataNascimento);
  if (isNaN(data.getTime())) return "";

  const hoje = new Date();
  let idade = hoje.getFullYear() - data.getFullYear();
  const mes = hoje.getMonth() - data.getMonth();

  if (mes < 0 || (mes === 0 && hoje.getDate() < data.getDate())) {
    idade--;
  }

  return idade;
}

function gerarIdPadrao_(prefixo) {
  const data = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMddHHmmss");
  const aleatorio = Math.floor(Math.random() * 900 + 100);
  return prefixo + "_" + data + "_" + aleatorio;
}

/* PROTOCOLO SEQUENCIAL (usuário, 26/11/2026: "daqui em diante sequencial"; antes valia só de 01/2027). Bolsas NOVAS: BOLSA-<ano>-000001, 000002…,
 * recomeçando a cada ano. Os números antigos (sorteados, 6 dígitos ≥ 100000) NÃO mudam e não entram na conta: o sequencial só olha números < 100000,
 * então não colide com eles. Próximo = maior entre o contador guardado e o maior sequencial já gravado na planilha, + 1, sob a trava do script.
 * Pedido que falha depois de pegar o número deixa um buraco (esperado). O ramo sorteado (ano < o abaixo) fica só para datas anteriores.
 * `jaTrancado`: quem já segura a trava (VoucherNovaSolicitacao) passa true. `agora`: só para teste. */
const PROTOCOLO_SEQUENCIAL_A_PARTIR_DE_ = 2026;

function gerarNumeroProtocolo_(jaTrancado, agora) {
  const ano = Number(Utilities.formatDate(agora || new Date(), Session.getScriptTimeZone(), "yyyy"));
  if (ano < PROTOCOLO_SEQUENCIAL_A_PARTIR_DE_) {
    const aleatorio = Math.floor(Math.random() * 900000 + 100000);
    return "BOLSA-" + ano + "-" + aleatorio;
  }
  return "BOLSA-" + ano + "-" + proximoSequencialProtocolo_(ano, !!jaTrancado);
}

function proximoSequencialProtocolo_(ano, jaTrancado) {
  var lock = null;
  if (!jaTrancado) {
    lock = LockService.getScriptLock();
    lock.waitLock(20000);   // não consegue a trava em 20 s: levanta erro e NÃO devolve número (melhor falhar que repetir)
  }
  try {
    var props = PropertiesService.getScriptProperties();
    var chave = "VOUCHER_PROTOCOLO_SEQ_" + ano;
    var guardado = parseInt(props.getProperty(chave) || "0", 10) || 0;
    var proximo = Math.max(guardado, maiorSequencialProtocoloNaPlanilha_(ano)) + 1;
    props.setProperty(chave, String(proximo));
    return String(proximo).padStart(6, "0");
  } finally {
    if (lock) lock.releaseLock();
  }
}

/** O maior número sequencial JÁ gravado na planilha para aquele ano (0 se não houver). Só olha BOLSA-<ano>-<dígitos> abaixo de 100000: os sorteados antigos (≥ 100000) ficam de fora. */
function maiorSequencialProtocoloNaPlanilha_(ano) {
  try {
    var sh = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName("Voucher_Solicitacoes");
    if (!sh || sh.getLastRow() < 2) return 0;
    var idx = obterHeaders_(sh).indexOf("NUMERO_PROTOCOLO");
    if (idx < 0) return 0;
    var vals = sh.getRange(2, idx + 1, sh.getLastRow() - 1, 1).getValues();
    var re = new RegExp("^BOLSA-" + ano + "-(\\d{1,6})$"), maior = 0;
    vals.forEach(function (v) { var m = re.exec(String(v[0] || "").trim()); if (m) { var n = parseInt(m[1], 10); if (n < 100000 && n > maior) maior = n; } });
    return maior;
  } catch (e) { return 0; }
}

function gerarCodigoValidacaoVoucher_() {
  return "VAL-" +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMddHHmmss") +
    "-" +
    Math.floor(Math.random() * 9000 + 1000);
}

function formatDateInput_(valor) {
  if (!valor) return "";

  if (Object.prototype.toString.call(valor) === "[object Date]" && !isNaN(valor.getTime())) {
    return Utilities.formatDate(valor, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }

  const txt = String(valor).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(txt)) return txt;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(txt)) {
    const p = txt.split("/");
    return p[2] + "-" + p[1] + "-" + p[0];
  }

  const data = new Date(txt);
  if (isNaN(data.getTime())) return "";

  return Utilities.formatDate(data, Session.getScriptTimeZone(), "yyyy-MM-dd");
}

/**
 * Lê uma data de onde ela vier: objeto Date, texto brasileiro ou ISO.
 * Devolve um Date válido, ou null quando não dá para entender o valor.
 *
 * POR QUE ISTO EXISTE (medido em 18/08/2026)
 *
 * As quatro funções de data do voucher faziam `new Date(valor)` no texto
 * cru. O JavaScript lê texto com barra no formato AMERICANO — mês primeiro.
 * O resultado, medido:
 *
 *   "12/08/2026 10:30"  →  8 de DEZEMBRO de 2026   (dia e mês trocados)
 *   "25/08/2026"        →  Date inválida            (não existe mês 25)
 *
 * Os dois estragos são diferentes e o segundo é o que o usuário viu:
 *
 *   - Dia até 12: a data SAI, e sai ERRADA. O certificado vai para a
 *     instituição de ensino com outra data, e ninguém percebe, porque
 *     08/12/2026 é uma data plausível.
 *   - Dia de 13 em diante: a data não sai. Na lista fica em branco; no
 *     documento saía "Vitória/ES, NaN de undefined de NaN.".
 *
 * O estrago pegava também a ORDENAÇÃO da lista: ela ordena por
 * timestampSeguroVoucher_ aplicado ao texto já formatado, então toda linha
 * com dia acima de 12 virava timestamp 0 e afundava para o fim.
 *
 * A ordem de leitura é deliberada: Date primeiro, depois o formato
 * brasileiro, e só então o Date nativo. O brasileiro vem ANTES porque é o
 * formato que este sistema grava e mostra — deixar o nativo tentar antes
 * seria reintroduzir a troca de dia e mês.
 */
function voucherDataDeQualquerCoisa_(valor) {
  if (valor === null || valor === undefined || valor === "") return null;

  if (Object.prototype.toString.call(valor) === "[object Date]") {
    return isNaN(valor.getTime()) ? null : valor;
  }

  const texto = String(valor).trim().replace(/^'/, "");
  if (!texto) return null;

  /* Formato brasileiro: dd/MM/yyyy, com hora opcional. Aceita barra ou
     traço como separador, porque as duas coisas aparecem em planilha. */
  const m = texto.match(
    /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const dia = Number(m[1]), mes = Number(m[2]), ano = Number(m[3]);
    const hh = Number(m[4] || 0), mi = Number(m[5] || 0), ss = Number(m[6] || 0);
    if (mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31) {
      const dt = new Date(ano, mes - 1, dia, hh, mi, ss);
      /* Confere que a data existe de verdade: 31/02 vira 03/03 em
         JavaScript, e uma data que "escorregou" de mês não é a data que
         estava escrita na célula. */
      if (dt.getFullYear() === ano && dt.getMonth() === mes - 1 && dt.getDate() === dia) {
        return dt;
      }
      return null;
    }
    return null;
  }

  /* Só ISO daqui para baixo, e conferido por formato antes de converter.
     O Date nativo aceita coisa demais: medido, `new Date("período 2026/2")`
     devolve 1º de fevereiro de 2026 sem reclamar. Como o campo
     PERIODO_REFERENCIA deste módulo é literalmente "2026/2", deixar o
     nativo tentar qualquer texto seria transformar período em data — o
     mesmo tipo de erro silencioso que esta função existe para impedir. */
  if (!/^\d{4}-\d{2}-\d{2}([T\s]\d{2}:\d{2}(:\d{2})?)?/.test(texto)) return null;

  const nativo = new Date(texto);
  return isNaN(nativo.getTime()) ? null : nativo;
}

function formatarDataBrVoucher_(data) {
  const dt = voucherDataDeQualquerCoisa_(data);
  if (!dt) return "";

  return Utilities.formatDate(dt, Session.getScriptTimeZone(), "dd/MM/yyyy");
}

function formatarDataHoraBrVoucher_(data) {
  const dt = voucherDataDeQualquerCoisa_(data);
  if (!dt) return "";

  return Utilities.formatDate(dt, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
}

function timestampSeguroVoucher_(valor) {
  const dt = voucherDataDeQualquerCoisa_(valor);
  return dt ? dt.getTime() : 0;
}

function valorSeguroVoucher_(valor) {
  return String(valor || "").trim();
}

function inferirTipoDocumentoVinculo_(payload) {
  const informado = String(payload && payload.tipoDocumentoVinculo || "").trim().toUpperCase();

  if (informado) return informado;
  if (payload && payload.contracheque && payload.contracheque.base64) return "CONTRACHEQUE";

  return "DECLARACAO_RH";
}

function sanitizarNomeArquivoVoucher_(nome) {
  return String(nome || "arquivo")
    .replace(/[\\\/:*?"<>|#%{}~]/g, "_")
    .replace(/\s+/g, " ")
    .trim();
}

function obterUsuarioAtualVoucher_() {
  try {
    if (typeof getSessaoUsuario === "function") {
      const sessao = getSessaoUsuario();
      if (sessao && (sessao.nome || sessao.usuario)) {
        return sessao.nome || sessao.usuario;
      }
    }
  } catch(e) {}

  try {
    return Session.getActiveUser().getEmail() || "SISTEMA";
  } catch(e) {
    return "SISTEMA";
  }
}

function percentualPorExtensoVoucher_(n) {
  const mapa = {
    100: "cem por cento",
    90: "noventa por cento",
    80: "oitenta por cento",
    70: "setenta por cento",
    60: "sessenta por cento",
    50: "cinquenta por cento",
    40: "quarenta por cento",
    30: "trinta por cento"
  };

  return mapa[n] || n + " por cento";
}

/**
 * A linha de local e data do documento: "Vitória/ES, 12 de Agosto de 2026.".
 *
 * Lê pelo voucherDataDeQualquerCoisa_ e NUNCA imprime NaN. Antes, uma célula
 * com "25/08/2026" — texto brasileiro com dia acima de 12 — saía no
 * certificado como "Vitória/ES, NaN de undefined de NaN.". O documento ia
 * assim para a instituição de ensino.
 *
 * Quando a data não é legível de jeito nenhum, cai para hoje — que é o mesmo
 * que já acontecia com célula vazia. ATENÇÃO: numa REEMISSÃO de certificado
 * antigo isso data o documento com o dia de hoje. Vale rever se aparecer
 * reemissão de documento antigo na operação.
 */
function dataExtensoVoucher_(data) {
  /* MINÚSCULA no mês — em português nome de mês não é nome próprio.
     E COM PONTO NO FIM: os dois modelos marcados pelo usuário em 23/09/2026
     escrevem "Vitória/ES, 23 de setembro de 2026." A versão anterior desta
     função dizia que era sem ponto, lendo os certificados de 18/08; os
     modelos de agora mostram o ponto nos dois, e a regra dita em 23/09 é
     "o texto tem que ser idêntico quando for emitido". */
  const meses = [
    "janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
  ];

  const dt = voucherDataDeQualquerCoisa_(data) || new Date();

  return "Vitória/ES, " +
    String(dt.getDate()).padStart(2, "0") +
    " de " +
    meses[dt.getMonth()] +
    " de " +
    dt.getFullYear() +
    ".";
}

/**
 * O SEXO DO ASSOCIADO, para o certificado flexionar "portador/portadora".
 *
 * Ordem de busca, da mais confiável para a menos: o que já está gravado na
 * própria solicitação, depois a ficha de sindicalização daquele CPF. Nunca
 * se deduz do nome — "Darci", "Valdeci" e mil outros não dizem nada, e errar
 * o gênero de alguém num documento oficial com o nome da pessoa é pior do
 * que a forma neutra.
 *
 * @return {string} "M", "F" ou "" quando não se sabe.
 */
function sexoAssociadoVoucher_(cpf, jaGravado) {
  var direto = String(jaGravado || "").trim().toUpperCase().charAt(0);
  if (direto === "M" || direto === "F") return direto;

  var doc = String(cpf || "").replace(/\D/g, "");
  if (!doc) return "";

  try {
    var ss = SpreadsheetApp.openById(PLANILHA_ID);
    var aba = ss.getSheetByName(typeof SINDICALIZACAO_ABA !== "undefined"
      ? SINDICALIZACAO_ABA : "SISGEP_Sindicalizacao");
    if (!aba || aba.getLastRow() < 2) return "";

    var cab = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0]
      .map(function (c) { return String(c || "").trim(); });
    var iCpf = cab.indexOf("CPF");
    var iSexo = cab.indexOf("SEXO");
    if (iCpf < 0 || iSexo < 0) return "";

    var linhas = aba.getRange(2, 1, aba.getLastRow() - 1, aba.getLastColumn()).getValues();
    for (var i = 0; i < linhas.length; i++) {
      if (String(linhas[i][iCpf] || "").replace(/\D/g, "") === doc) {
        var v = String(linhas[i][iSexo] || "").trim().toUpperCase().charAt(0);
        if (v === "M" || v === "F") return v;
      }
    }
  } catch (e) {
    /* Ficha inacessível não impede a emissão: o texto cai na forma neutra. */
    Logger.log("sexoAssociadoVoucher_: " + e.message);
  }

  return "";
}

function escHtmlVoucher_(t) {
  return String(t || "")
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;");
}

/* ================= HELPERS SHEETS ================= */

function getOrCreateSheet_(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  return sh;
}

/**
 * Garante que a aba tenha todas as colunas da lista canônica.
 *
 * ⚠ ESTA FUNÇÃO JÁ DESTRUIU CABEÇALHO DE PLANILHA COM DADO REAL (12/08/2026).
 *
 * A versão anterior fazia isto:
 *
 *     headers.forEach(function (header, idx) {
 *       if (existingHeaders.indexOf(header) === -1) {
 *         sheet.getRange(1, idx + 1).setValue(header);   // ← posição CANÔNICA
 *       }
 *     });
 *
 * Ou seja: achou um nome faltando, escreveu ele na posição que ele ocupa na
 * LISTA — por cima do nome que já estava naquela coluna. O dado embaixo não
 * se mexe. Resultado: três colunas perdem o nome e passam a ser lidas com o
 * rótulo errado, e `mapRowToObject_` devolve o valor de uma coluna sob o nome
 * de outra. Foi assim que a data de nascimento de um beneficiário apareceu no
 * certificado como "Instituição de ensino", e a idade (11) como "CNPJ".
 *
 * E PIORAVA A CADA EXECUÇÃO. Os três nomes atropelados sumiam da aba, então
 * na rodada seguinte eles é que estavam "faltando" — e eram reescritos nas
 * posições canônicas deles, atropelando outros três. Medido no emulador:
 * rodada 1 perde 3 nomes, rodada 2 perde outros 3, e na 3ª estabiliza com a
 * linha de cabeçalho inteira deslocada em relação ao dado. Como
 * setupVoucherModuleFase1() é chamada de nove lugares, vários deles em
 * caminho de LEITURA (VoucherPdf.gs:8, Voucher.gs:981...), bastava abrir a
 * prévia para rodar mais uma volta.
 *
 * A REGRA AGORA: em aba que já tem cabeçalho, coluna nova entra SEMPRE NO
 * FIM. A ordem da lista canônica é a ordem desejada para uma aba nova — nunca
 * uma instrução para reposicionar coluna de aba existente. Todo o sistema lê
 * por NOME (mapRowToObject_/obterHeaders_), então a posição não importa; o
 * que importa é que nome e dado continuem na mesma coluna.
 *
 * Reordenar coluna de aba com dado é operação de migração: move o dado junto,
 * com backup antes, em função própria e com pedido explícito. Não é algo que
 * um "ensure" faz de passagem.
 */
function ensureHeaders_(sheet, headers) {
  const currentLastCol = Math.max(sheet.getLastColumn(), 1);
  const existing = sheet.getRange(1, 1, 1, currentLastCol).getValues()[0];
  const hasContent = existing.some(function(v) {
    return String(v).trim() !== "";
  });

  // Aba nova ou sem cabeçalho: aí sim vale a ordem canônica inteira.
  if (!hasContent) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    return;
  }

  const existingHeaders = existing.map(function(v) {
    return String(v).trim();
  });

  const faltando = headers.filter(function(h) {
    return existingHeaders.indexOf(h) === -1;
  });
  if (!faltando.length) return;

  // No fim, na ordem em que aparecem na lista canônica. Nenhuma coluna
  // existente é tocada — o dado de ninguém muda de rótulo.
  sheet.getRange(1, currentLastCol + 1, 1, faltando.length).setValues([faltando]);

  Logger.log("ensureHeaders_ — " + sheet.getName() + ": " + faltando.length +
             " coluna(s) acrescentada(s) NO FIM: " + faltando.join(", "));
}

function formatHeader_(sheet, numCols) {
  sheet.getRange(1, 1, 1, numCols)
    .setFontWeight("bold")
    .setBackground("#d9eaf7")
    .setHorizontalAlignment("center");
}

function autoResizeSafe_(sheet, numCols) {
  for (let i = 1; i <= numCols; i++) {
    try {
      sheet.autoResizeColumn(i);
    } catch(e) {}
  }
}

function obterHeaders_(sheet) {
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
}

function mapRowToObject_(headers, row) {
  const obj = {};

  headers.forEach(function(h, i) {
    obj[h] = row[i];
  });

  return obj;
}

/* ================= SETUP ================= */

/**
 * A lista canônica de colunas de Voucher_Solicitacoes, em UM lugar só.
 *
 * Estava inline dentro de setupVoucherModuleFase1, e o diagnóstico precisava
 * da mesma lista para dizer o que está faltando na aba. Duas cópias de uma
 * lista de 40 nomes divergem — e a que ia divergir era justamente a que
 * responde "a planilha está certa?".
 */
function VOUCHER_COLUNAS_SOLICITACOES_() {
  return [
        "ID_SOLICITACAO",
        "DATA_SOLICITACAO",
        "DATA_SOLICITACAO_TEXTO",
        "CPF_SOLICITANTE",
        "NOME_SOLICITANTE",
        "EMAIL",
        "TELEFONE",
        "ESCOLA_SELECIONADA",
        "UNIDADE_ESCOLA",
        "CNPJ_ESCOLA",
        "CIDADE_ESCOLA",
        /* O NOME FANTASIA, ao lado da razão social que já estava em
         * ESCOLA_SELECIONADA. O certificado real precisa dos dois na mesma
         * frase — "instituição MULTIVIX – VITÓRIA, mantida pela Empresa
         * Brasileira de Ensino... EMBRAE" — e com um campo só a frase perdia
         * metade. Os dois já existem no cadastro de Escolas; o que faltava
         * era a solicitação guardar o par. */
        "ESCOLA_FANTASIA",
        /* A INSTITUIÇÃO DE ENSINO É OUTRA EMPRESA.
         *
         * ESCOLA_SELECIONADA é onde o associado TRABALHA; estas duas são onde
         * ele ESTUDA. No documento em uso desde sempre elas aparecem
         * separadas — "empregado(a) da empresa MULTIVIX" e "junto à empresa
         * educacional IESES, CNPJ 02.213.188/0001-81" — e o cadastro tinha um
         * campo só. Apontado pelo usuário em 12/08/2026, ao comparar o modelo
         * gerado com o certificado real da associada.
         *
         * Guardar as duas importa além do texto: quando o voucher for ligado
         * ao escolaId da Fase 4, é preciso saber QUAL das duas é a escola da
         * base — e com um campo só a resposta era ambígua. */
        "INSTITUICAO_ENSINO",
        "CNPJ_INSTITUICAO",
        /* Para onde o certificado é enviado em cópia. Guardado na
         * solicitação, e não só buscado na hora, porque a instituição de
         * ensino pode não estar no cadastro de Escolas — muitas faculdades
         * não são base do sindicato — e porque quem emite pode corrigir o
         * endereço no modal sem alterar o cadastro da escola inteira. */
        "EMAIL_INSTITUICAO",
        "SITUACAO_SINDICAL",
        "STATUS_VALIDACAO_SINDICAL",
        "TIPO_BENEFICIARIO",
        "NOME_BENEFICIARIO",
        "DATA_NASCIMENTO_BENEFICIARIO",
        "IDADE_BENEFICIARIO",
        "NOME_TITULAR_ASSOCIADO",
        "PARENTESCO",
        "ENTEADO_DECLARADO_IR",
        "MODALIDADE",
        "CURSO",
        "AREA_CURSO",
        "ORDEM_FILHO",
        "REGIME",
        "PERIODO_REFERENCIA",
        "PERCENTUAL_APLICADO",
        "TIPO_DOCUMENTO_VINCULO",
        "LINK_CONTRACHEQUE",
        "LINK_DOC_PESSOAL",
        "STATUS_SOLICITACAO",
        "CANAL_ENTRADA",
        "USUARIO_CADASTRO",
        "USUARIO_VALIDACAO",
        "DATA_VALIDACAO",
        "DATA_EMISSAO",
        "OBSERVACOES",
        "NUMERO_PROTOCOLO",
        /* PRIMEIRA_VEZ ou RENOVACAO — deduzido na gravação a partir do que já
         * existe para a mesma pessoa no mesmo curso (VoucherPeriodo.gs), nunca
         * perguntado a quem digita. Fica gravado porque a dedução depende de
         * linhas que podem ser recusadas ou canceladas depois: relida meses
         * adiante, a mesma conta daria outra resposta. */
        /* O RG DO TITULAR, guardado.
         * Ele era digitado no modal na hora de emitir e ia embora com a tela:
         * reemitir o mesmo certificado exigia digitar de novo, e o do ano
         * seguinte também. Pior — quem esquecesse emitiria um documento sem a
         * oração da identidade, sem aviso, porque omitir é o comportamento
         * certo quando o dado não existe. Gravado na primeira emissão, a
         * próxima já vem preenchida. */
        "RG_SOLICITANTE",
        "TIPO_SOLICITACAO",
        /* Preenchida SÓ quando um administrador autorizou uma exceção à trava
         * de "um por período" — guarda o protocolo da bolsa anterior. Existe
         * como coluna, e não apenas como texto na observação, para a pergunta
         * "quantas exceções foram autorizadas e quais" ter resposta por
         * filtro. O que sai da regra é o que mais precisa ser encontrável. */
        "EXCECAO_DUPLICIDADE",
        /* QUANDO O ASSOCIADO PEDIU × QUANDO A SECRETARIA DIGITOU — 30/09/2026,
         * pedido seu: "na observação tem que constar a data da solicitação e a
         * informação".
         *
         * Aqui havia UMA data só. `DATA_SOLICITACAO` recebia `new Date()` no
         * instante da gravação, o que numa solicitação manual é o momento em
         * que a secretaria transcreve — e não quando o associado pediu. O
         * pedido chegou por e-mail dias antes.
         *
         * Isso não era detalhe de registro: a DATA_SOLICITACAO existe desde
         * 22/09 para medir o PRAZO DE ATENDIMENTO, a distância até a
         * DATA_EMISSAO. Com as duas nascendo do mesmo clique, esse prazo dava
         * sempre perto de zero. O número existia e mentia, que é pior do que
         * não existir.
         *
         * Agora `DATA_SOLICITACAO` é a data do PEDIDO, digitável para trás
         * pela secretaria, e `DATA_REGISTRO` é o instante da digitação. Quem
         * digitou já estava em USUARIO_CADASTRO. */
        "DATA_REGISTRO",
        "DATA_REGISTRO_TEXTO",
        /* O QUE FOI PEDIDO NA COMPLEMENTAÇÃO — 22/09/2026.
         *
         * "Essa complementação eu deveria informar quais documentos estariam
         * pendentes" — o usuário, depois de clicar no botão e ver a
         * solicitação seguir sem que ninguém dissesse o que falta.
         *
         * Fica em COLUNA, e não só no texto da observação, por duas razões:
         * quando o associado responder, a Secretaria precisa conferir item a
         * item o que foi pedido; e "quantas complementações pediram
         * contracheque" só tem resposta por filtro se o dado for estruturado.
         * A lista vai separada por " | ", que é o mesmo separador já usado nas
         * observações automáticas do módulo. */
        "DOCUMENTOS_PENDENTES",
        "DATA_COMPLEMENTACAO",
        /* O SEXO DO TITULAR, e ele existe por causa de uma palavra do
         * certificado — 23/09/2026, "flexibiliza no sexo".
         *
         * Os dois modelos do sindicato escrevem "portadora do CPF nº" quando
         * a associada é mulher e "portador" quando é homem. Sem este dado o
         * documento trataria toda associada no masculino, num papel que leva
         * o nome dela e vai para a escola.
         *
         * Guardado NA SOLICITAÇÃO, e não buscado na hora de emitir: a ficha
         * de sindicalização pode ser corrigida, arquivada ou não existir, e o
         * certificado reemitido daqui a um ano tem que sair igual ao de hoje.
         * Vazio é resposta legítima — aí o texto usa a forma neutra. */
        "SEXO_SOLICITANTE"
  ];
}

/** Assinatura das colunas canônicas: muda quando o código ganha/perde coluna. */
function voucherAssinaturaEstrutura_(sheets) {
  const txt = sheets.map(function(d) { return d.name + ":" + d.headers.join(","); }).join("|");
  let h = 0;
  for (let i = 0; i < txt.length; i++) h = ((h * 31) + txt.charCodeAt(i)) | 0;
  return "v1_" + sheets.length + "_" + txt.length + "_" + (h >>> 0);
}

/** True só se a marca do cache bate com a assinatura E as 7 abas existem. */
function voucherEstruturaJaGarantida_(ss, sheets, assinatura) {
  try {
    if (CacheService.getScriptCache().get("VOUCHER_ESTRUTURA_OK") !== assinatura) return false;
    const existentes = {};
    ss.getSheets().forEach(function(sh) { existentes[sh.getName()] = true; });
    return sheets.every(function(d) { return existentes[d.name] === true; });
  } catch (e) {
    return false;   // na dúvida, roda a volta completa — o comportamento de sempre
  }
}

function voucherMarcarEstruturaGarantida_(assinatura) {
  try { CacheService.getScriptCache().put("VOUCHER_ESTRUTURA_OK", assinatura, 21600); } catch (e) {}
}

function setupVoucherModuleFase1() {
  const ss = SpreadsheetApp.openById(PLANILHA_ID);

  const sheets = [
    {
      name: "Voucher_Cadastros",
      headers: [
        "ID_CADASTRO",
        "DATA_CADASTRO",
        "DATA_ULTIMA_ATUALIZACAO",
        "CPF",
        "NOME",
        "DATA_NASCIMENTO",
        "IDADE",
        "TELEFONE",
        "EMAIL",
        "ENDERECO",
        "ESCOLA_ATUAL",
        "UNIDADE_ESCOLA",
        "CNPJ_ESCOLA",
        "CIDADE_ESCOLA",
        "CARGO_FUNCAO",
        "SITUACAO_VINCULO",
        "SITUACAO_SINDICAL",
        "ORIGEM_CADASTRO",
        "STATUS_CADASTRO",
        "OBSERVACOES"
      ]
    },
    {
      name: "Voucher_Solicitacoes",
      headers: VOUCHER_COLUNAS_SOLICITACOES_()
    },
    {
      name: "Voucher_Protocolos",
      headers: [
        "NUMERO_PROTOCOLO",
        "DATA_GERACAO",
        "ID_SOLICITACAO",
        "CPF",
        "NOME",
        "ESCOLA",
        "UNIDADE_ESCOLA",
        "CNPJ_ESCOLA",
        "CIDADE_ESCOLA",
        "STATUS_PROTOCOLO",
        "RESPONSAVEL",
        "OBSERVACOES"
      ]
    },
    {
      name: "Voucher_Emitidos",
      headers: [
        "ID_EMISSAO",
        "DATA_EMISSAO",
        "PROTOCOLO",
        "ID_SOLICITACAO",
        "NOME_SOLICITANTE",
        "CPF",
        "ESCOLA",
        "TIPO_DOCUMENTO",
        "CODIGO_VALIDACAO",
        "LINK_ARQUIVO",
        "PERCENTUAL",
        "USUARIO",
        /* PARA QUEM FOI O VOUCHER, E DE QUANDO ERA O PEDIDO — 22/09/2026,
           pedido do usuário: "tem que salvar a data da solicitação, e colocar
           a informação para quem".

           A aba guardava só o NOME_SOLICITANTE, que numa bolsa de dependente é
           o pai. Olhando o histórico de emissões não havia como saber se o
           voucher saiu para o Guilherme ou para o Bernardo — e o CPF é o mesmo
           nas duas linhas. Sem o nome do beneficiário, o registro de emissão
           não responde a pergunta para a qual ele existe.

           A DATA_SOLICITACAO é outra coisa que a DATA_EMISSAO: uma diz quando
           o associado pediu, a outra quando a secretaria emitiu. A distância
           entre as duas é o prazo de atendimento, e sem guardar as duas não há
           como medi-lo.

           Entram no FIM da lista de propósito: ensureHeaders_ acrescenta
           coluna que falta sem tocar nas que existem, então a aba em produção
           ganha as três sem nenhuma linha antiga mudar de lugar. */
        "NOME_BENEFICIARIO",
        "TIPO_BENEFICIARIO",
        "DATA_SOLICITACAO",
        /* 29/10/2026: a data IMPRESSA no certificado, quando ele é refeito
           no dia do envio ou da impressão (VoucherLote.gs). Vazia = a da
           emissão. Também no fim, pelo mesmo motivo das três acima. */
        "DATA_DOCUMENTO"
      ]
    },
    {
      name: "Voucher_Historico",
      headers: [
        "ID_EVENTO",
        "DATA_HORA",
        "ID_SOLICITACAO",
        "NUMERO_PROTOCOLO",
        "CPF",
        "NOME",
        "ACAO",
        "USUARIO_RESPONSAVEL",
        "OBSERVACOES"
      ]
    },
    {
      name: "Voucher_Documentos",
      headers: [
        "ID_DOCUMENTO",
        "ID_SOLICITACAO",
        "CPF",
        "TIPO_DOCUMENTO",
        "NOME_ARQUIVO",
        "LINK_ARQUIVO",
        "ID_ARQUIVO_DRIVE",
        "DATA_ENVIO",
        "VALIDADO",
        "VALIDADOR",
        "DATA_VALIDACAO",
        "OBSERVACOES"
      ]
    },
    {
      name: "Voucher_Regras",
      headers: [
        "ID_REGRA",
        "TIPO_REGRA",
        "MODALIDADE",
        "AREA_CURSO",
        "ORDEM_FILHO",
        "TIPO_BENEFICIARIO",
        "IDADE_MAXIMA",
        "PERCENTUAL",
        "REGIME",
        "ATIVO",
        "OBSERVACOES"
      ]
    }
  ];

  /* GUARDA DE DESEMPENHO — 23/11/2026.
   *
   * Esta função é chamada de ~13 lugares, a maioria em caminho de LEITURA
   * (listagem, prévia, emissão). Cada chamada refazia a estrutura inteira:
   * 7 abas, ~160 `autoResizeColumn` (só a de solicitações tem ~85 colunas),
   * formatação e congelamento de linha — e o `autoResizeColumn` lê a coluna
   * inteira, então o custo cresce com as linhas. Na produção as listagens
   * levavam 17 s e a emissão 18–21 s.
   *
   * A estrutura só precisa ser garantida UMA vez por versão do código. A
   * marca no cache leva a ASSINATURA das colunas: coluna nova no código muda
   * a assinatura e força uma volta completa; aba apagada à mão também força
   * (confere os nomes). O que a guarda NÃO faz mais: consertar cabeçalho
   * alterado à mão antes de a marca vencer (até 6 h). Leitura é por nome, então
   * uma coluna apagada aparece como vazia, não como dado trocado. */
  const assinatura = voucherAssinaturaEstrutura_(sheets);
  if (voucherEstruturaJaGarantida_(ss, sheets, assinatura)) {
    return { ok: true, mensagem: "Módulo Voucher já inicializado.", pulado: true };
  }

  sheets.forEach(function(def) {
    const sh = getOrCreateSheet_(ss, def.name);
    ensureHeaders_(sh, def.headers);
    formatHeader_(sh, def.headers.length);
    sh.setFrozenRows(1);
    autoResizeSafe_(sh, def.headers.length);
  });

  seedVoucherRules_();
  voucherMarcarEstruturaGarantida_(assinatura);

  Logger.log("Estrutura do módulo Voucher criada com sucesso!");

  return {
    ok: true,
    mensagem: "Módulo Voucher inicializado."
  };
}

/* ================= REGRAS BASE ================= */

function seedVoucherRules_() {
  const ss = SpreadsheetApp.openById(PLANILHA_ID);
  const sh = ss.getSheetByName("Voucher_Regras");

  if (!sh) return;

  const existingData = sh.getDataRange().getValues();

  if (existingData.length > 1) return;

  /* AS REGRAS DA CONVENÇÃO COLETIVA — ditadas pelo usuário em 12/08/2026.
   *
   * ENSINO BÁSICO (infantil, fundamental, médio, técnico), por ordem do filho:
   *   1º filho 100% · 2º filho 100% · 3º filho 60%
   *
   * O 3º FILHO É 60%, E ISSO FOI CONFERIDO. Na conversa de 12/08/2026 o
   * usuário disse 50%, o que divergia dos 60% que já estavam semeados desde
   * o início do módulo. Perguntei antes de mexer — percentual é dinheiro do
   * sindicato — e ele confirmou: "o semeado está correto, eu errei".
   * Registrado aqui para ninguém "corrigir" de volta para 50 lendo só o
   * histórico da conversa.
   *
   * GRADUAÇÃO, por área:
   *   Humanas 70% · Saúde 50% · Engenharia/Exatas 60%
   *
   * PÓS-GRADUAÇÃO: 70%
   *
   * MESTRADO e DOUTORADO: NÃO HÁ BENEFÍCIO. Entram aqui com percentual 0 e
   * ATIVO = SIM de propósito — uma regra explícita que concede zero é
   * diferente de regra ausente. Sem ela, o mestrado cairia no vazio e o
   * sistema deixaria o campo em branco, e campo em branco alguém preenche
   * na mão. Com ela, a tela pode dizer "esta modalidade não tem desconto
   * em convenção" — que é a informação verdadeira.
   *
   * ATENÇÃO A QUEM FOR MEXER: este seed só roda em aba VAZIA (a linha
   * `if (existingData.length > 1) return;` logo acima). Alterar percentual
   * de planilha que já opera é mudança de dinheiro e exige migração
   * própria, com prévia — nunca de passagem por um seed. */
  const BASICO = ["EDUCACAO_INFANTIL", "CRECHE", "ENSINO_FUNDAMENTAL",
                  "ENSINO_MEDIO", "PRE_VESTIBULAR", "TECNICO"];
  const POR_ORDEM = { "1": 100, "2": 100, "3": 60 };
  const AREAS = { "HUMANAS": 70, "SAUDE": 50, "ENGENHARIA": 60 };
  const PARENTES = ["TITULAR", "CONJUGE", "FILHO", "ENTEADO"];

  const rows = [];
  let n = 0;
  function id() { n++; return "REG" + ("00" + n).slice(-3); }

  BASICO.forEach(function (mod) {
    ["1", "2", "3"].forEach(function (ordem) {
      rows.push([id(), "PERCENTUAL_POR_ORDEM", mod, "", ordem, "FILHO", "24",
                 String(POR_ORDEM[ordem]), "ANUAL", "SIM", ordem + "º filho"]);
    });
  });

  Object.keys(AREAS).forEach(function (area) {
    PARENTES.forEach(function (quem) {
      rows.push([id(), "PERCENTUAL_POR_AREA", "GRADUACAO", area, "", quem,
                 (quem === "FILHO" || quem === "ENTEADO") ? "24" : "",
                 String(AREAS[area]), "SEMESTRAL", "SIM", "Graduação " + area]);
    });
  });

  PARENTES.forEach(function (quem) {
    rows.push([id(), "PERCENTUAL_FIXO", "POS_GRADUACAO", "", "", quem,
               (quem === "FILHO" || quem === "ENTEADO") ? "24" : "",
               "70", "ANUAL", "SIM", "Pós-graduação"]);
  });

  /* Mestrado e doutorado: regra explícita de ZERO, não ausência de regra. */
  ["MESTRADO", "DOUTORADO"].forEach(function (mod) {
    PARENTES.forEach(function (quem) {
      rows.push([id(), "SEM_BENEFICIO", mod, "", "", quem, "", "0", "ANUAL", "SIM",
                 "Não há desconto em convenção para " + mod.toLowerCase()]);
    });
  });

  sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  autoResizeSafe_(sh, sh.getLastColumn());
}

/* ================= REGRAS DE NEGÓCIO ================= */

/* O CANAL DE ATENDIMENTO, QUE NÃO SE CONFUNDE COM O DIREITO.
 *
 * Todo mundo tem o MESMO benefício — o percentual da convenção não olha
 * para a carteirinha. O que muda entre associado e não associado é por
 * ONDE o pedido entra e por onde o voucher sai:
 *
 *   associado      → portal ou balcão · voucher por e-mail
 *   não associado  → só balcão, em papel · retirada presencial
 *
 * ISTO CORRIGE UMA REGRA MINHA, DE 12/08/2026. Naquele dia foi escrito aqui
 * "só associado tem direito ao benefício", e a recusa acabou em QUATRO
 * lugares: este cálculo, a aprovação, a emissão e o portal. O usuário
 * corrigiu em 14/08: "hoje todos tem o mesmo benefício, mas o não associado
 * a solicitação do voucher e a retirada é presencial".
 *
 * O efeito medido da versão errada era pior do que uma recusa a mais: o
 * portal mandava a pessoa até a sede, ela chegava com o papel na mão, e o
 * sistema recusava na aprovação E na emissão. O caminho presencial existia
 * no nome dos status e terminava numa parede. Confirmado no emulador, com
 * os dois `false` em sequência.
 *
 * Por que um invólucro em vez de apagar o `if`: a regra da convenção tem
 * oito pontos de retorno, e o canal precisa aparecer em todos. Anotar num
 * lugar só é o que garante que nenhum caminho devolva a bolsa sem dizer
 * como ela vai ser entregue. */
var VOUCHER_CANAL_PRESENCIAL_ = "PRESENCIAL";
var VOUCHER_CANAL_REMOTO_ = "REMOTO";

function voucherEhNaoAssociado_(situacaoSindical) {
  var s = String(situacaoSindical || "").trim().toUpperCase();
  /* Em branco NÃO é "não associado": quem ainda não escolheu o campo não
   * declarou nada. Só o valor explícito conta. */
  return !!s && s !== "ASSOCIADO";
}

/* A ÁREA DEDUZIDA DO NOME DO CURSO.
 *
 * A área é o que decide o percentual da graduação — Saúde 50, Engenharia 60,
 * Humanas 70 —, e até 17/08/2026 ela era escolhida à mão num seletor. Quem
 * marcasse "Humanas" para Medicina recebia 70% sem nenhum aviso, porque a
 * regra obedece ao que foi marcado e não sabe o que é Medicina.
 *
 * Isso é a REGRA Nº 0.6: o sistema TEM como saber. Deixar a pessoa classificar
 * curso por curso, todo semestre, é pedir para errar num campo que vale
 * dinheiro — e o erro sai impresso num documento que a escola aceita.
 *
 * SUGERE, NÃO IMPÕE. Devolve a área e o motivo; quem chama decide se preenche
 * um campo vazio ou se apenas avisa uma divergência. Curso que não casa com
 * nenhuma lista devolve vazio, e aí a escolha continua sendo humana — inventar
 * área para curso desconhecido seria trocar um erro visível por um invisível.
 *
 * A lista cobre o que aparece no dia a dia do sindicato, não o catálogo do MEC.
 * Cobrir 90% dos casos e admitir os outros 10% é melhor do que fingir 100%. */
function voucherAreaDoCurso_(curso) {
  var c = normalizarTextoVoucher_(curso);
  if (!c) return { area: "", motivo: "" };

  var mapa = [
    /* 11/12/2026 (usuário): Educação Física é 70% = HUMANAS. Vem ANTES de SAUDE e de ENGENHARIA ("fisica"). */
    { area: "HUMANAS", termos: [ "educacao fisica",
      /* 18/12/2026: "Edução Física", "Ed. Física", "Educ. Física" caíam em ENGENHARIA ("fisica"). Usuário: "Educação Física é 70%". */
      "educao fisica", "ed. fisica", "ed fisica", "educ. fisica", "educ fisica" ] },
    { area: "SAUDE", termos: [
      "medicina", "enfermagem", "odontolog", "farmacia", "fisioterapia",
      "nutricao", "psicolog", "biomedicina", "veterinaria", "fonoaudiolog",
      "terapia ocupacional", "estetica", "radiolog",
      "biolog", "obstetr" ] },
    { area: "ENGENHARIA", termos: [
      "engenharia", "arquitetura", "computacao", "sistemas de informacao",
      "analise e desenvolvimento", "ciencia da computacao", "redes de computadores",
      "matematica", "fisica", "quimica", "estatistica", "agronomia",
      "tecnologia da informacao", "mecatronica", "eletrotecnica" ] },
    { area: "HUMANAS", termos: [
      "direito", "pedagog", "administrac", "contabe", "contabilidade",
      "letras", "historia", "geografia", "filosofia", "sociolog",
      "servico social", "jornalismo", "publicidade", "comunicacao",
      "marketing", "recursos humanos", "gestao", "turismo", "teolog",
      "musica", "artes", "design", "secretariado", "economia",
      "relacoes internacionais", "logistica" ] }
  ];

  for (var i = 0; i < mapa.length; i++) {
    for (var j = 0; j < mapa[i].termos.length; j++) {
      if (c.indexOf(mapa[i].termos[j]) > -1) {
        return {
          area: mapa[i].area,
          motivo: "deduzida do curso “" + String(curso).trim() + "”"
        };
      }
    }
  }

  return { area: "", motivo: "" };
}

function calcularRegraVoucher_(dados, idadeBeneficiario) {
  var regra = calcularRegraVoucherConvencao_(dados, idadeBeneficiario);
  var naoAssociado = voucherEhNaoAssociado_(dados && dados.situacaoSindical);

  regra.canal = naoAssociado ? VOUCHER_CANAL_PRESENCIAL_ : VOUCHER_CANAL_REMOTO_;
  regra.presencial = naoAssociado;

  /* A observação é acrescentada, nunca substitui a da convenção: se a regra
   * recusou por idade ou por ordem de filho, esse motivo continua sendo o
   * que a pessoa precisa ler primeiro. */
  if (naoAssociado && regra.apto) {
    regra.observacao = (regra.observacao ? regra.observacao + " " : "") +
      "Não associado: mesmo benefício, solicitação em papel e retirada " +
      "presencial na sede — o voucher não é enviado por e-mail.";
  }

  return regra;
}

function calcularRegraVoucherConvencao_(dados, idadeBeneficiario) {
  const modalidade       = String(dados.modalidade || "").trim().toUpperCase();
  const areaCurso        = String(dados.areaCurso || "").trim().toUpperCase();
  const tipoBeneficiario = String(dados.tipoBeneficiario || "").trim().toUpperCase();
  const ordemFilho       = String(dados.ordemFilho || "").trim();
  const enteadoIR        = String(dados.enteadoDeclaradoIR || "").trim().toUpperCase();

  /* ATÉ TRÊS FILHOS — mesma conversa.
   *
   * A convenção prevê 1º, 2º e 3º. Do quarto em diante não há benefício, e
   * a versão anterior devolvia "Ordem do filho inválida para a modalidade
   * informada" — mensagem que faz quem lê procurar erro na MODALIDADE,
   * quando o problema é a ordem. Recusar é certo; explicar errado custa
   * uma ligação para o sindicato. */
  if (tipoBeneficiario === "FILHO" || tipoBeneficiario === "ENTEADO") {
    const n = parseInt(ordemFilho, 10);
    if (ordemFilho && (isNaN(n) || n > 3)) {
      return {
        apto: false, percentual: "", regime: "",
        observacao: "A convenção prevê desconto até o 3º filho. Informado: " +
                    ordemFilho + "º."
      };
    }
  }

  /* IDADE MÁXIMA: 24 ANOS — e "até 24" inclui os 24.
   *
   * O código dizia `>= 24`, ou seja RECUSAVA quem tem 24 — e a mensagem ao
   * lado dizia "até 24 anos". As duas coisas no mesmo bloco, uma negando a
   * outra. Um dependente de 24 anos era recusado por um erro de um ano, com
   * uma explicação que afirmava o contrário do que o código fazia; quem
   * ligasse para o sindicato ouviria que tinha direito.
   *
   * Confirmado pelo usuário em 12/08/2026: "a idade máxima de solicitação é
   * 24 anos". Agora recusa a partir de 25. */
  if (tipoBeneficiario === "FILHO" && (idadeBeneficiario === "" || Number(idadeBeneficiario) > 24)) {
    return {
      apto: false,
      percentual: "",
      regime: "",
      observacao: idadeBeneficiario === ""
        ? "Informe a idade do beneficiário — o limite é 24 anos."
        : "Beneficiário com " + idadeBeneficiario +
          " anos: o limite da convenção é 24 anos."
    };
  }

  if (tipoBeneficiario === "ENTEADO") {
    /* Mesmo erro de um ano, mesma correção — enteado segue o limite do filho. */
    if (idadeBeneficiario === "" || Number(idadeBeneficiario) > 24) {
      return {
        apto: false,
        percentual: "",
        regime: "",
        observacao: idadeBeneficiario === ""
          ? "Informe a idade do beneficiário — o limite é 24 anos."
          : "Beneficiário enteado com " + idadeBeneficiario +
            " anos: o limite da convenção é 24 anos."
      };
    }

    if (enteadoIR !== "SIM") {
      return {
        apto: false,
        percentual: "",
        regime: "",
        observacao: "Enteado exige comprovação em declaração de Imposto de Renda."
      };
    }
  }

  /* MESTRADO E DOUTORADO NÃO TÊM DESCONTO EM CONVENÇÃO.
   *
   * Isto precisa vir ANTES de tudo, e a razão é um defeito que estava aqui:
   * o bloco `if (tipoBeneficiario === "TITULAR")` lá embaixo é alcançado
   * quando NENHUMA modalidade casa, e concede 100%. Ou seja, um titular
   * pedindo bolsa de mestrado — modalidade sem regra — saía com desconto
   * integral. O oposto exato do que a convenção diz.
   *
   * Recusar explicitamente é diferente de não ter regra: a resposta abaixo
   * explica o motivo, em vez de deixar o campo em branco para alguém
   * preencher na mão. */
  if (["MESTRADO", "DOUTORADO"].indexOf(modalidade) > -1) {
    return {
      apto: false,
      percentual: "",
      regime: "",
      observacao: "Não há desconto previsto em convenção para " +
                  modalidade.toLowerCase() + "."
    };
  }

  /* ENSINO_MEDIO ESTAVA FALTANDO NESTA LISTA.
   *
   * `getPortalVoucherInitData` oferece "Ensino Médio (15–17 anos)" no menu
   * de modalidades, e quem escolhesse caía no "Modalidade não reconhecida
   * nas regras do voucher" lá no fim — pedido recusado por um buraco no
   * código, não por regra da convenção. Segue os mesmos 100/100/60 das
   * demais modalidades do ensino básico. */
  /* PRE_VESTIBULAR entra aqui junto com as demais do ensino básico —
     confirmado pelo usuário em 17/09/2026: mesma regra, 100/100/60 por ordem
     do filho, e contando no teto de três por associado. */
  if (["EDUCACAO_INFANTIL", "CRECHE", "ENSINO_FUNDAMENTAL",
       "ENSINO_MEDIO", "PRE_VESTIBULAR", "TECNICO"].indexOf(modalidade) > -1) {
    let percentual = "";

    if (ordemFilho === "1" || ordemFilho === "2") percentual = "100";
    if (ordemFilho === "3") percentual = "60";

    if (!percentual) {
      return {
        apto: false,
        percentual: "",
        regime: "ANUAL",
        observacao: "Ordem do filho inválida para a modalidade informada."
      };
    }

    return {
      apto: true,
      percentual: percentual,
      regime: "ANUAL",
      observacao: "Solicitação enquadrada por ordem do filho."
    };
  }

  if (modalidade === "GRADUACAO") {
    /* A ÁREA MARCADA MANDA, MAS A DEDUZIDA PREENCHE E CONFERE.
     *
     * Duas situações, e as duas vinham de um certificado real de Medicina
     * que saiu com 70% (o de Humanas) em 17/08/2026:
     *
     *   1. Área em BRANCO → a regra recusava com "área inválida", e alguém
     *      escolhia no chute para destravar. Agora o curso responde sozinho.
     *   2. Área MARCADA ERRADA → passava calada. Agora a divergência entre o
     *      que foi marcado e o que o curso diz vira aviso escrito.
     *
     * O marcado continua vencendo: pode haver caso legítimo que a lista de
     * termos não conhece, e sobrescrever a escolha de quem analisou seria
     * trocar um erro por outro. O que não pode é a divergência ser muda. */
    var deduzida = voucherAreaDoCurso_(dados.curso);
    var areaUsada = areaCurso || deduzida.area;
    var avisoArea = "";

    if (!areaCurso && deduzida.area) {
      avisoArea = " Área " + deduzida.area.toLowerCase() + " " + deduzida.motivo + ".";
    } else if (areaCurso && deduzida.area && deduzida.area !== areaCurso) {
      avisoArea = " ATENÇÃO: a área marcada é " + areaCurso.toLowerCase() +
                  ", mas o curso “" + String(dados.curso || "").trim() +
                  "” costuma ser " + deduzida.area.toLowerCase() +
                  " — confira antes de emitir.";
    }

    let percentualGrad = "";

    if (areaUsada === "ENGENHARIA") percentualGrad = "60";
    if (areaUsada === "HUMANAS")    percentualGrad = "70";
    if (areaUsada === "SAUDE")      percentualGrad = "50";

    if (!percentualGrad) {
      return {
        apto: false,
        percentual: "",
        regime: "SEMESTRAL",
        observacao: "Informe a área do curso para a graduação — ela é o que " +
                    "define o percentual (saúde 50%, engenharia 60%, humanas 70%)."
      };
    }

    return {
      apto: true,
      percentual: percentualGrad,
      regime: "SEMESTRAL",
      areaDeduzida: deduzida.area || "",
      observacao: "Solicitação enquadrada por área do curso." + avisoArea
    };
  }

  if (modalidade === "POS_GRADUACAO") {
    return {
      apto: true,
      percentual: "70",
      regime: "ANUAL",
      observacao: "Solicitação enquadrada como pós-graduação."
    };
  }

  if (tipoBeneficiario === "TITULAR") {
    return {
      apto: true,
      percentual: "100",
      regime: "ANUAL",
      observacao: "Titular — desconto integral."
    };
  }

  return {
    apto: false,
    percentual: "",
    regime: "",
    observacao: "Modalidade não reconhecida nas regras do voucher."
  };
}

/* ================= ESCOLAS ================= */

/**
 * A ABA DO CADASTRO DE ESCOLAS — e por que ela precisa de um resolvedor.
 *
 * 23/09/2026, você: "acho que deve buscar da aba Controle". Estava certo, e
 * isso explica um sintoma que eu vinha atribuindo a dado faltando.
 *
 * Na planilha de produção o cadastro das escolas vive na aba **Controle**,
 * com as colunas "Escola (Razão Social)", "CNPJ", "Unidade" e "Cidade" — os
 * mesmos nomes que este módulo já procura. Só que ele procurava só numa aba
 * chamada "Escolas". Quando ela não existe, a busca devolve vazio SEMPRE: a
 * solicitação nasce sem CNPJ, a observação recebe "Escola não localizada no
 * cadastro de escolas" e o certificado sai sem a mantenedora e sem o CNPJ —
 * sem erro em lugar nenhum, porque "não achei" é resposta válida.
 *
 * Outros módulos do sistema já caíam para "Controle" (TaxaAssistencial,
 * BuscaEscola, RelatoriosOficios). O de Bolsas ficou de fora, e ninguém
 * percebeu porque a falha é silenciosa.
 *
 * A ordem tenta os nomes mais específicos primeiro e só então o Controle,
 * que é a aba de registro geral: onde existir uma aba dedicada, ela ganha.
 */
function abaEscolasVoucher_(ss) {
  const nomes = ["Escolas", "ESCOLAS", "escolas"];
  for (let i = 0; i < nomes.length; i++) {
    const sh = ss.getSheetByName(nomes[i]);
    if (sh) return sh;
  }
  /* PLANILHA_REGISTRO é "Controle" (SistemaConfig.gs). Referenciado por
     typeof para o módulo não depender da ordem de carga dos arquivos. */
  const registro = (typeof PLANILHA_REGISTRO !== "undefined" && PLANILHA_REGISTRO)
    ? PLANILHA_REGISTRO : "Controle";
  return ss.getSheetByName(registro) || null;
}

/**
 * ACHA A COLUNA PELO NOME, TOLERANDO COMO ELA FOI DIGITADA.
 *
 * 23/09/2026. A busca de escola procurava a coluna por nome EXATO
 * (`headers.indexOf("Escola (Razão Social)")`). Isso quebra com qualquer
 * diferença que ninguém enxerga numa planilha: caixa alta ("ESCOLA"), til
 * faltando ("Razao Social"), um espaço a mais, ou o rótulo escrito de forma
 * um pouco diferente.
 *
 * E quebra do pior jeito: a coluna não é encontrada, a função devolve vazio
 * para TODA escola, e nada indica erro — "não achei" é resposta válida. O
 * sintoma aparece três passos adiante, num certificado sem CNPJ.
 *
 * A comparação agora é sem acento, sem caixa e por conteúdo, na ordem em que
 * os nomes forem passados — o primeiro que casar ganha, então o chamador
 * continua controlando a precedência. É a mesma tolerância que
 * TaxaAssistencial.gs já usa neste sistema.
 */
function acharColunaVoucher_(headers, nomes) {
  const norm = (typeof normalizarTextoVoucher_ === "function")
    ? normalizarTextoVoucher_
    : function (t) { return String(t || "").trim().toLowerCase(); };

  const cab = (headers || []).map(function (h) { return norm(h); });

  /* Primeiro a igualdade exata (já normalizada): "Escola" não deve casar com
     "Escola (Razão Social)" quando as duas colunas existem. */
  for (let i = 0; i < nomes.length; i++) {
    const alvo = norm(nomes[i]);
    if (!alvo) continue;
    const pos = cab.indexOf(alvo);
    if (pos > -1) return pos;
  }

  /* Só então o conteúdo parcial, para "ESCOLA (RAZAO SOCIAL)" achar
     "Escola (Razão Social)" e variações de pontuação. */
  for (let i = 0; i < nomes.length; i++) {
    const alvo = norm(nomes[i]);
    if (!alvo) continue;
    for (let j = 0; j < cab.length; j++) {
      if (cab[j] && (cab[j].indexOf(alvo) > -1 || alvo.indexOf(cab[j]) > -1)) return j;
    }
  }

  return -1;
}

function buscarEscolaPorNome_(nomeEscola) {
  try {
    const ss = SpreadsheetApp.openById(PLANILHA_ID);
    const sh = abaEscolasVoucher_(ss);

    if (!sh || !nomeEscola) {
      return {
        unidade: "",
        escola: nomeEscola || "",
        cnpj: "",
        cidade: ""
      };
    }

    const dados = sh.getDataRange().getValues();

    if (dados.length < 2) {
      return {
        unidade: "",
        escola: nomeEscola,
        cnpj: "",
        cidade: ""
      };
    }

    const headers = dados[0].map(function(h) {
      return String(h).trim();
    });

    /* Tolerante a caixa, acento e pontuação — ver acharColunaVoucher_. */
    function findCol() {
      return acharColunaVoucher_(headers, Array.prototype.slice.call(arguments));
    }

    const idxUnidade = findCol("Unidade", "CodigoInterno", "Campus");
    const idxEscola  = findCol("NomeEscola", "Escola (Razão Social)", "Escola");
    const idxCnpj    = findCol("CNPJ");
    const idxCidade  = findCol("Municipio", "Município", "Cidade");

    if (idxEscola === -1) {
      return {
        unidade: "",
        escola: nomeEscola,
        cnpj: "",
        cidade: ""
      };
    }

    const busca = normalizarTextoVoucher_(nomeEscola);

    function montar(linha) {
      return {
        escola:  String(linha[idxEscola] || "").trim(),
        unidade: idxUnidade > -1 ? String(linha[idxUnidade] || "") : "",
        cnpj:    idxCnpj > -1 ? String(linha[idxCnpj] || "") : "",
        cidade:  idxCidade > -1 ? String(linha[idxCidade] || "") : ""
      };
    }

    /* PRIMEIRA PASSADA: igualdade ou um nome contido no outro. É o que já
       existia, e resolve a maioria. */
    for (let i = 1; i < dados.length; i++) {
      const nome = normalizarTextoVoucher_(dados[i][idxEscola]);
      if (!nome) continue;

      if (nome === busca || nome.indexOf(busca) > -1 || busca.indexOf(nome) > -1) {
        return montar(dados[i]);
      }
    }

    /* SEGUNDA PASSADA: AS MESMAS PALAVRAS, EM OUTRA ORDEM — 23/09/2026.
     *
     * ESTE É O DEFEITO DO CASO DO BERNARDO, e ele só apareceu com a aba real
     * na mão. A solicitação guarda "UVV - VILA VELHA"; a aba Escolas guarda
     * "Sociedade Educacao e Gestao de Excelencia I Vila Velha S.a - UVV".
     * Nenhum dos dois está contido no outro — a sigla está no fim de um e no
     * começo do outro —, então a busca devolvia vazio, a solicitação nascia
     * sem CNPJ, e o certificado saía sem a mantenedora e sem o CNPJ. Sem erro
     * nenhum: "não achei" é resposta válida.
     *
     * A regra aqui é conservadora de propósito: TODAS as palavras do que foi
     * digitado precisam aparecer no nome cadastrado. "UVV VILA VELHA" acha a
     * UVV; não acha a "Canadian School Vila Velha", que não tem "uvv".
     * Palavras de até duas letras e conectores ficam de fora porque não
     * distinguem nada ("de", "da", "e", "i", "s", "a").
     *
     * Quando mais de uma linha satisfaz, ganha a de nome MAIS CURTO: ela é a
     * que tem menos palavra sobrando, ou seja, a mais específica para o que
     * se procurou. */
    const CONECTORES = { "de": 1, "da": 1, "do": 1, "das": 1, "dos": 1,
                         "e": 1, "em": 1, "ltda": 1, "sa": 1, "s": 1, "a": 1,
                         "me": 1, "epp": 1, "eireli": 1 };

    function palavras(txt) {
      return String(txt || "").split(/[^a-z0-9]+/)
        .filter(function (t) { return t.length > 2 && !CONECTORES[t]; });
    }

    const tokensBusca = palavras(busca);
    let melhor = null;
    let melhorTam = Infinity;

    if (tokensBusca.length) {
      for (let i = 1; i < dados.length; i++) {
        const nome = normalizarTextoVoucher_(dados[i][idxEscola]);
        if (!nome) continue;

        const tokensNome = palavras(nome);
        if (!tokensNome.length) continue;

        const cabem = tokensBusca.every(function (t) {
          return tokensNome.indexOf(t) > -1;
        });

        if (cabem && nome.length < melhorTam) {
          melhor = dados[i];
          melhorTam = nome.length;
        }
      }
    }

    if (melhor) return montar(melhor);

    return {
      unidade: "",
      escola: nomeEscola,
      cnpj: "",
      cidade: ""
    };

  } catch(e) {
    return {
      unidade: "",
      escola: nomeEscola || "",
      cnpj: "",
      cidade: ""
    };
  }
}

function listarEscolasVoucher_() {
  const ss = SpreadsheetApp.openById(PLANILHA_ID);
  const sh = abaEscolasVoucher_(ss);

  if (!sh || sh.getLastRow() < 2) return [];

  const dados = sh.getDataRange().getValues();
  const headers = dados[0].map(function(h) {
    return String(h).trim();
  });

  /* Tolerante a caixa, acento e pontuação — ver acharColunaVoucher_. */
  function findCol() {
    return acharColunaVoucher_(headers, Array.prototype.slice.call(arguments));
  }

  const idxEscola  = findCol("NomeEscola", "Escola (Razão Social)", "Escola");
  const idxUnidade = findCol("Unidade", "CodigoInterno");
  const idxCnpj    = findCol("CNPJ");
  const idxCidade  = findCol("Municipio", "Município", "Cidade");

  if (idxEscola === -1) return [];

  const vistas = new Set();

  return dados.slice(1)
    .map(function(linha) {
      return {
        escola:  String(linha[idxEscola] || "").trim(),
        unidade: idxUnidade > -1 ? String(linha[idxUnidade] || "").trim() : "",
        cnpj:    idxCnpj > -1 ? String(linha[idxCnpj] || "").trim() : "",
        cidade:  idxCidade > -1 ? String(linha[idxCidade] || "").trim() : ""
      };
    })
    .filter(function(item) {
      if (!item.escola || vistas.has(item.escola)) return false;
      vistas.add(item.escola);
      return true;
    })
    .sort(function(a, b) {
      return a.escola.localeCompare(b.escola, "pt-BR");
    });
}

/* ================= HISTÓRICO ================= */

function registrarHistoricoVoucher_(idSolicitacao, cpf, acao, usuario, observacoes, protocolo) {
  try {
    const ss = SpreadsheetApp.openById(PLANILHA_ID);
    const sh = ss.getSheetByName("Voucher_Historico");

    if (!sh) return;

    sh.appendRow([
      gerarIdPadrao_("HIS"),
      new Date(),
      idSolicitacao || "",
      protocolo || "",
      cpf || "",
      "",
      acao || "",
      usuario || obterUsuarioAtualVoucher_(),
      observacoes || ""
    ]);

  } catch(e) {
    Logger.log("registrarHistoricoVoucher_ erro: " + e.message);
  }
}

/* ================= DOCUMENTOS NO DRIVE ================= */

function obterPastaVoucherDocumentos_() {
  /* A pasta sai de getRecursoId_ (AmbienteRecursos.gs), que troca por ambiente
     e trava a gravação se a homologação cair na pasta de produção.
     PASTA_VOUCHER_DOCUMENTOS_ID, acima, é só o padrão de produção. */
  const pastaId = String(getRecursoId_("VOUCHER_DOCUMENTOS") || "").trim();

  if (!pastaId) {
    throw new Error("Pasta de documentos do Voucher não configurada.");
  }

  return DriveApp.getFolderById(pastaId);
}

function salvarDocumentoVoucher_(idSolicitacao, cpf, arquivo, tipoDocumento, observacoes, nomeSolicitante) {
  if (!arquivo || !arquivo.base64) return null;

  try {
    const pasta = obterPastaVoucherDocumentos_();
    const nomeOriginal = sanitizarNomeArquivoVoucher_(arquivo.nome || (tipoDocumento + ".bin"));
    const nomePessoa = sanitizarNomeArquivoVoucher_(nomeSolicitante || cpf);
    /* A DATA ENTRA NO NOME — 22/09/2026, seu pedido: "inclui a data tb".
     *
     * Todos os anexos de todas as bolsas caem na MESMA pasta do Drive, e o
     * nome do arquivo era a única coisa que os separava: pessoa, tipo, CPF e
     * o ID da solicitação. O ID ninguém decora, e sem data não dava para
     * responder "o que chegou esta semana?" nem distinguir o contracheque
     * deste semestre do que a mesma pessoa mandou no semestre passado —
     * mesma pessoa, mesmo tipo, mesmo CPF, nomes praticamente iguais.
     *
     * yyyy-MM-dd, não dd/MM/yyyy: a barra é separador de pasta e o Drive a
     * recusa, e o formato ISO ordena certo quando alguém ordena por nome.
     * O fuso é o do script, o mesmo das outras datas do módulo. */
    let dataArquivo = "";
    try {
      dataArquivo = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    } catch (eData) {
      /* Nunca deixar a falta da data impedir a gravação do documento: o
         arquivo do associado vale muito mais que o rótulo dele. */
      dataArquivo = "";
    }

    const nomeFinal = [
      "Voucher",
      nomePessoa,
      String(tipoDocumento || "").toUpperCase(),
      dataArquivo,
      cpf,
      idSolicitacao,
      nomeOriginal
    ].filter(function (p) { return String(p || "").trim() !== ""; }).join(" - ");

    const bytes = Utilities.base64Decode(arquivo.base64);
    const blob = Utilities.newBlob(bytes, arquivo.tipo || MimeType.PDF, nomeFinal);
    const file = pasta.createFile(blob);

    try {
      arquivoAplicarPolitica_(file, "Voucher.gs");
    } catch(e) {}

    const ss = SpreadsheetApp.openById(PLANILHA_ID);
    const sh = ss.getSheetByName("Voucher_Documentos");

    if (sh) {
      sh.appendRow([
        gerarIdPadrao_("DOC"),
        idSolicitacao,
        cpf,
        String(tipoDocumento || "").toUpperCase(),
        nomeOriginal,
        file.getUrl(),
        file.getId(),
        new Date(),
        "NAO",
        "",
        "",
        observacoes || ""
      ]);
    }

    registrarHistoricoVoucher_(
      idSolicitacao,
      cpf,
      "DOCUMENTO_ENVIADO",
      "SISTEMA",
      "Documento: " + String(tipoDocumento || "").toUpperCase()
    );

    return {
      idArquivo: file.getId(),
      nomeArquivo: nomeOriginal,
      linkArquivo: file.getUrl(),
      tipoDocumento: String(tipoDocumento || "").toUpperCase()
    };

  } catch(e) {
    Logger.log("salvarDocumentoVoucher_ erro: " + e.message);
    return null;
  }
}

function registrarDocumentosPayloadVoucher_(idSolicitacao, cpf, payload) {
  const documentos = [];
  const tipoVinculo = inferirTipoDocumentoVinculo_(payload);
  const nomeSolicitante = valorSeguroVoucher_(payload && payload.nome);

  if (payload && payload.contracheque && payload.contracheque.base64) {
    const doc = salvarDocumentoVoucher_(
      idSolicitacao,
      cpf,
      payload.contracheque,
      tipoVinculo,
      "Documento de vínculo.",
      nomeSolicitante
    );

    if (doc) documentos.push(doc);
  }

  if (payload && payload.docPessoal && payload.docPessoal.base64) {
    const doc = salvarDocumentoVoucher_(
      idSolicitacao,
      cpf,
      payload.docPessoal,
      "DOCUMENTO_PESSOAL",
      "Documento pessoal.",
      /* O DOCUMENTO PESSOAL É DE QUEM RECEBE A BOLSA, não de quem pede.
         Nas solicitações de dependente o arquivo saía com o nome do titular
         no rótulo — "Voucher - WANDERSON - DOCUMENTO_PESSOAL - … - ana.pdf" —
         e quem abre a pasta do Drive para conferir o documento da Ana lê o
         nome do pai. O contracheque continua no nome do titular, porque é
         dele que ele é. */
      valorSeguroVoucher_(payload && payload.nomeBeneficiario) || nomeSolicitante
    );

    if (doc) documentos.push(doc);
  }

  return documentos;
}

/* ================= BUSCA INTERNA ================= */

function buscarSolicitacaoPorId_(idSolicitacao) {
  const ss = SpreadsheetApp.openById(PLANILHA_ID);
  const sh = ss.getSheetByName("Voucher_Solicitacoes");

  if (!sh || sh.getLastRow() < 2) return null;

  const headers = obterHeaders_(sh);
  const idxId = headers.indexOf("ID_SOLICITACAO");
  const dados = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();

  for (let i = 0; i < dados.length; i++) {
    if (String(dados[i][idxId] || "") === String(idSolicitacao || "")) {
      return {
        linha: i + 2,
        headers: headers,
        registro: mapRowToObject_(headers, dados[i])
      };
    }
  }

  return null;
}

function buscarSolicitacaoPorProtocolo_(protocolo) {
  const ss = SpreadsheetApp.openById(PLANILHA_ID);
  const sh = ss.getSheetByName("Voucher_Solicitacoes");

  if (!sh || sh.getLastRow() < 2) return null;

  const headers = obterHeaders_(sh);
  const idxProt = headers.indexOf("NUMERO_PROTOCOLO");
  const dados = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();

  for (let i = 0; i < dados.length; i++) {
    if (String(dados[i][idxProt] || "") === String(protocolo || "")) {
      return {
        linha: i + 2,
        headers: headers,
        registro: mapRowToObject_(headers, dados[i])
      };
    }
  }

  return null;
}

/* ================= PORTAL — DADOS INICIAIS ================= */

function getPortalVoucherInitData() {
  /* O LOGO VAI EMBUTIDO, NÃO LINKADO — 22/09/2026, a pedido do usuário:
     "acho que falta a logo do SindEducação aqui".

     É o mesmo motivo do QR e da assinatura no certificado: imagem do Drive
     apontada por URL depende de o navegador de QUEM ABRE conseguir baixá-la,
     e o portal é público — quem entra não está logado em conta nenhuma do
     sindicato. Linkar daria um cabeçalho que funciona na máquina de quem
     testou e mostra ícone quebrado para o associado.

     `logoSindicatoVoucher_()` já resolve isso e guarda em cache por 6 horas,
     então o custo é de uma leitura a cada seis horas, não por visita.

     E FALHAR AQUI NÃO PODE DERRUBAR O PORTAL: sem logo o cabeçalho continua
     de pé com o nome do sindicato. Um formulário de bolsa que não abre por
     causa de uma figura seria péssimo negócio. */
  var logo = "";
  try { logo = logoSindicatoVoucher_() || ""; }
  catch (eLogo) { Logger.log("Logo do portal não carregou: " + eLogo.message); }

  return {
    logo: logo,
    escolas: listarEscolasVoucher_(),
    modalidades: [
      { value: "EDUCACAO_INFANTIL",  label: "Educação Infantil (4–5 anos)" },
      { value: "CRECHE",             label: "Creche (0–3 anos)" },
      { value: "ENSINO_FUNDAMENTAL", label: "Ensino Fundamental (6–14 anos)" },
      { value: "ENSINO_MEDIO",       label: "Ensino Médio (15–17 anos)" },
      /* PRÉ-VESTIBULAR FALTAVA NO MENU — 17/09/2026, apontado pelo usuário:
         "tem pré-vestibular também". Ele existia numa tabela de percentual do
         painel (100%) e em lugar nenhum mais: não estava aqui, então ninguém
         conseguia pedir, e não estava na regra, então quem pedisse por outro
         caminho levaria "Modalidade não reconhecida".

         É o MESMO defeito que o Ensino Médio teve, e que está documentado
         vinte linhas abaixo em calcularRegraVoucherConvencao_. Duas vezes a
         mesma falha: uma modalidade que existe num lugar do sistema e não
         existe nos outros dois. */
      { value: "PRE_VESTIBULAR",     label: "Pré-Vestibular (17–18 anos)" },
      { value: "TECNICO",            label: "Técnico (15–25 anos)" },
      { value: "GRADUACAO",          label: "Graduação" },
      { value: "POS_GRADUACAO",      label: "Pós-Graduação" }
    ],
    areas: [
      { value: "ENGENHARIA", label: "Engenharia e Tecnologia" },
      { value: "HUMANAS",    label: "Ciências Humanas e Sociais" },
      { value: "SAUDE",      label: "Ciências Biológicas e da Saúde" }
    ],
    beneficiarios: [
      { value: "TITULAR", label: "Titular (eu mesmo)" },
      { value: "CONJUGE", label: "Cônjuge / Companheiro(a)" },
      { value: "FILHO",   label: "Filho(a)" },
      { value: "ENTEADO", label: "Enteado(a)" }
    ],
    parentescos: [
      { value: "TITULAR",     label: "Titular" },
      { value: "CONJUGE",     label: "Cônjuge" },
      { value: "COMPANHEIRO", label: "Companheiro(a)" },
      { value: "FILHO",       label: "Filho(a)" },
      { value: "ENTEADO",     label: "Enteado(a)" }
    ]
  };
}

/* ================= LISTAGEM (PAINEL ADMIN) ================= */

function listarSolicitacoesVoucher() {
  try {
    setupVoucherModuleFase1();

    const ss = SpreadsheetApp.openById(PLANILHA_ID);
    const sh = ss.getSheetByName("Voucher_Solicitacoes");

    if (!sh || sh.getLastRow() < 2) return [];

    const headers = obterHeaders_(sh).map(function(h) {
      return String(h || "").trim();
    });

    const dados = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();

    /* QUEM EMITIU O CERTIFICADO — 30/09/2026, "controle de quem fez o voucher".
     *
     * Quem REGISTROU e quem APROVOU estão na própria linha da solicitação
     * (USUARIO_CADASTRO e USUARIO_VALIDACAO). Quem EMITIU não: mora em
     * Voucher_Emitidos, porque a emissão é outro evento — pode haver mais de
     * uma para o mesmo protocolo, e a reemissão tem autor próprio.
     *
     * A aba é lida UMA vez e vira mapa, em vez de uma busca por linha. Com
     * uma busca por linha, 300 solicitações dariam 300 varreduras da aba de
     * emissões — e este painel já foi lento por leitura repetida uma vez
     * nesta semana (o cache das escolas, em 24/09). A última emissão vence:
     * é a que vale, e é a que o certificado no Drive reflete. */
    const quemEmitiu = {};
    try {
      const shEmi = ss.getSheetByName("Voucher_Emitidos");
      if (shEmi && shEmi.getLastRow() > 1) {
        const cabEmi = obterHeaders_(shEmi).map(function (h) { return String(h || "").trim(); });
        const iProt = cabEmi.indexOf("PROTOCOLO");
        const iUsu  = cabEmi.indexOf("USUARIO");
        const iData = cabEmi.indexOf("DATA_EMISSAO");
        if (iProt > -1) {
          shEmi.getRange(2, 1, shEmi.getLastRow() - 1, shEmi.getLastColumn()).getValues()
            .forEach(function (le) {
              const prot = String(le[iProt] || "").trim();
              if (!prot) return;
              quemEmitiu[prot] = {
                usuario: iUsu  > -1 ? String(le[iUsu] || "").trim() : "",
                data:    iData > -1 ? le[iData] : ""
              };
            });
        }
      }
    } catch (eEmi) { Logger.log("[listarSolicitacoesVoucher] emitidos: " + eEmi); }

    function idx() {
      for (let i = 0; i < arguments.length; i++) {
        const nome = String(arguments[i] || "").trim();
        const pos = headers.indexOf(nome);

        if (pos > -1) return pos;
      }

      return -1;
    }

    function val(linha) {
      for (let i = 1; i < arguments.length; i++) {
        const pos = idx(arguments[i]);

        if (
          pos > -1 &&
          linha[pos] !== undefined &&
          linha[pos] !== null &&
          String(linha[pos]).trim() !== ""
        ) {
          return linha[pos];
        }
      }

      return "";
    }

    return dados.map(function(l) {
      const dataSolicitacao = val(l, "DATA_SOLICITACAO");
      const dataTexto = val(l, "DATA_SOLICITACAO_TEXTO");

      return {
        id: String(val(l, "ID_SOLICITACAO", "ID", "ID_SOL", "SOLICITACAO_ID") || ""),
        protocolo: String(val(l, "NUMERO_PROTOCOLO", "PROTOCOLO", "Nº PROTOCOLO", "NUMERO DO PROTOCOLO", "NÚMERO_PROTOCOLO") || ""),
        nome: String(val(l, "NOME_SOLICITANTE", "NOME", "NOME COMPLETO", "SOLICITANTE", "NOME_ASSOCIADO") || ""),
        /* FORMATADO, NÃO CRU — 16/09/2026.
         *
         * A planilha guarda CPF_SOLICITANTE como NÚMERO, e número não tem
         * zero à esquerda: o CPF 085.381.047-80 virou "8538104780" na célula.
         * O certificado e o e-mail já saíam certos, porque passam por
         * `formatarCpfVoucher_` — que completa os zeros e PROVA o resultado
         * pelo dígito verificador antes de aceitar. A lista do painel era o
         * único lugar que ainda mostrava o número cru.
         *
         * Isso não era só feio: a busca por solicitante procura no nome E no
         * CPF, e quem digitasse o CPF de verdade (com o zero, ou pontuado)
         * não achava a solicitação. */
        cpf: (typeof formatarCpfVoucher_ === "function"
          ? formatarCpfVoucher_(val(l, "CPF_SOLICITANTE", "CPF", "CPF_ASSOCIADO", "DOCUMENTO"))
          : String(val(l, "CPF_SOLICITANTE", "CPF", "CPF_ASSOCIADO", "DOCUMENTO") || "")),

        email: String(val(l, "EMAIL", "E-MAIL", "E_MAIL") || ""),
        telefone: String(val(l, "TELEFONE", "WHATSAPP", "CELULAR") || ""),
        escola: String(val(l, "ESCOLA_SELECIONADA", "ESCOLA", "ESCOLA_ATUAL", "INSTITUICAO") || ""),
        cnpjEscola: String(val(l, "CNPJ_ESCOLA", "CNPJ") || ""),

        situacaoSindicalDeclarada: String(val(l, "SITUACAO_SINDICAL", "SITUAÇÃO_SINDICAL", "SITUACAO SINDICAL") || ""),
        statusValidacaoSindical: String(val(l, "STATUS_VALIDACAO_SINDICAL", "STATUS_VALIDAÇÃO_SINDICAL", "VALIDACAO_SINDICAL") || ""),

        tipoBeneficiario: String(val(l, "TIPO_BENEFICIARIO", "BENEFICIARIO", "TIPO BENEFICIÁRIO") || ""),
        nomeBeneficiario: String(val(l, "NOME_BENEFICIARIO", "NOME DO BENEFICIARIO", "NOME_BENEF") || ""),
        /* A IDADE VIAJA ATÉ O PAINEL — 16/09/2026.
         *
         * Era medida na entrada, gravada na planilha, e parava ali: a tela de
         * análise não tinha o número. Quem conferia via o status
         * BLOQUEADA_POR_REGRA e precisava abrir a observação para descobrir
         * que o motivo era idade. O pedido do usuário é o contrário — "o
         * sistema automaticamente tem que informar: dependente fora da
         * idade". Informar exige o dado do lado de cá. */
        idade: String(val(l, "IDADE_BENEFICIARIO", "IDADE") || ""),

        nivel: String(val(l, "MODALIDADE", "NIVEL", "NÍVEL") || ""),
        modalidade: String(val(l, "MODALIDADE", "NIVEL", "NÍVEL") || ""),
        curso: String(val(l, "CURSO") || ""),
        areaCurso: String(val(l, "AREA_CURSO", "ÁREA_CURSO", "AREA", "ÁREA") || ""),
        ordemFilho: String(val(l, "ORDEM_FILHO", "ORDEM DO FILHO") || ""),
        /* Normalizado, nunca cru: o Sheets guarda o período como Date e
         * `String(Date)` vira "Thu Jan 01 2026 05:00:00 GMT-0300 (...)"
         * — 55 caracteres numa coluna de 8, e o semestre perdido.
         * Ver o cabeçalho de voucherPeriodoTexto_. */
        periodoReferencia: (typeof voucherPeriodoTexto_ === "function"
          ? voucherPeriodoTexto_(val(l, "PERIODO_REFERENCIA", "PERÍODO_REFERENCIA", "PERIODO", "PERÍODO"))
          : String(val(l, "PERIODO_REFERENCIA", "PERÍODO_REFERENCIA", "PERIODO", "PERÍODO") || "")),
        percentual: String(val(l, "PERCENTUAL_APLICADO", "PERCENTUAL", "% DESCONTO", "DESCONTO") || ""),
        regime: String(val(l, "REGIME") || ""),
        /* PRIMEIRA_VEZ ou RENOVACAO, gravado na criação (VoucherPeriodo.gs).
         * Linha antiga vem vazia — e vazio não vira "primeira vez" aqui: a
         * etiqueta só aparece quando o dado existe, porque afirmar "primeira
         * vez" sobre uma bolsa que já foi renovada três vezes é pior que não
         * dizer nada. */
        rg: String(val(l, "RG_SOLICITANTE", "RG") || ""),
        tipoSolicitacao: String(val(l, "TIPO_SOLICITACAO", "TIPO_SOLICITAÇÃO") || ""),

        status: String(val(l, "STATUS_SOLICITACAO", "STATUS_SOLICITAÇÃO", "STATUS") || "PENDENTE"),
        data: String(dataTexto || formatarDataBrVoucher_(dataSolicitacao) || ""),
        observacao: String(val(l, "OBSERVACOES", "OBSERVAÇÕES", "OBS") || ""),

        /* QUEM FEZ CADA ETAPA — 30/09/2026, pedido seu.
         *
         * Os três já eram GRAVADOS; nenhum aparecia na tela. O painel
         * mostrava o que foi pedido e não mostrava quem atendeu — e "quem
         * aprovou essa bolsa de 70%?" só tinha resposta abrindo a planilha.
         *
         * Vão vazios quando a etapa não aconteceu, e a tela some com a linha:
         * "Aprovado por —" numa solicitação pendente afirmaria uma aprovação
         * que não houve. */
        registradoPor: String(val(l, "USUARIO_CADASTRO", "USUARIO_CRIACAO") || ""),
        dataRegistro: String(val(l, "DATA_REGISTRO_TEXTO") ||
                             formatarDataBrVoucher_(val(l, "DATA_REGISTRO")) || ""),
        aprovadoPor: String(val(l, "USUARIO_VALIDACAO") || ""),
        dataAprovacao: String(formatarDataBrVoucher_(val(l, "DATA_VALIDACAO")) || ""),
        emitidoPor: String((quemEmitiu[String(val(l, "NUMERO_PROTOCOLO") || "").trim()] || {}).usuario || ""),
        dataEmissao: String(formatarDataBrVoucher_(val(l, "DATA_EMISSAO")) || ""),
        /* QUANDO FOI EMITIDO (24/11/2026), com hora, da aba de emissões — a da última emissão, que é a que vale.
         * Vazio quando o voucher nunca foi emitido: a tela não afirma uma emissão que não houve. */
        emitidoEm: (typeof voucherDataTexto_ === "function")
          ? voucherDataTexto_((quemEmitiu[String(val(l, "NUMERO_PROTOCOLO") || "").trim()] || {}).data) : "",

        linkContracheque: String(val(l, "LINK_CONTRACHEQUE", "CONTRACHEQUE", "LINK DOCUMENTO VINCULO") || ""),
        linkDocPessoal: String(val(l, "LINK_DOC_PESSOAL", "DOC_PESSOAL", "DOCUMENTO_PESSOAL") || ""),

        _ts: timestampSeguroVoucher_(dataSolicitacao)
      };
    })
    .filter(function(item) {
      return item.id || item.protocolo || item.nome || item.cpf;
    })
    .sort(function(a, b) {
      return (b._ts || 0) - (a._ts || 0);
    })
    .map(function(item) {
      delete item._ts;
      return item;
    });

  } catch(e) {
    throw new Error("Erro ao listar solicitações: " + e.message);
  }
}

function listarSolicitacoesCertBolsa(tokenSessao) {
  exigirModulo_(tokenSessao, "beneficios", false);
  var lista = listarSolicitacoesVoucher();
  /* "Enviado em / por" (31/10/2026): o último envio de cada protocolo, do
     histórico permanente (VoucherHistoricoEnvio.gs). */
  try {
    voucherHistoricoConfirmarSaidas_();
    var env = voucherUltimosEnvios_();
    lista.forEach(function (s) { var e = env[String(s.protocolo || "")]; if (e) s.envio = e; });
  } catch (e) { Logger.log("Envios na lista de solicitações: " + e.message); }
  return lista;
}

/* ================= DASHBOARD (PAINEL ADMIN) ================= */

function dashboardVoucher() {
  try {
    setupVoucherModuleFase1();

    const lista = listarSolicitacoesVoucher();

    let total = 0;
    let pendentes = 0;
    let analise = 0;
    let aprovadas = 0;
    let emitidos = 0;
    let bloqueadas = 0;
    let validacaoCadastral = 0;
    let naoAssociados = 0;

    lista.forEach(function(s) {
      total++;

      const st = String(s.status || "").toUpperCase();

      if (st === "PENDENTE") pendentes++;
      if (st === "ANALISE") analise++;
      if (st === "APROVADO") aprovadas++;
      if (st === "EMITIDO") emitidos++;
      if (st === "BLOQUEADA_POR_REGRA") bloqueadas++;
      if (st === "AGUARDANDO_VALIDACAO_CADASTRAL") validacaoCadastral++;

      if (
        st === "INDEFERIDO_NAO_ASSOCIADO" ||
        st === "NAO_ASSOCIADO" ||
        st === "AGUARDANDO_ATENDIMENTO_PRESENCIAL"
      ) {
        naoAssociados++;
      }
    });

    const recentes = lista.slice(0, 3).map(function(s) {
      return s.protocolo + " — " + s.nome;
    });

    const pendLista = lista.filter(function(s) {
      const st = String(s.status || "").toUpperCase();
      return st === "PENDENTE" || st === "ANALISE" || st === "AGUARDANDO_VALIDACAO_CADASTRAL";
    }).slice(0, 3).map(function(s) {
      return s.protocolo + " — " + s.nome;
    });

    const aprLista = lista.filter(function(s) {
      return String(s.status || "").toUpperCase() === "APROVADO";
    }).slice(0, 3).map(function(s) {
      return s.protocolo + " — " + s.nome;
    });

    return {
      total: total,
      pendentes: pendentes + analise + validacaoCadastral,
      aprovadas: aprovadas,
      emitidos: emitidos,
      bloqueadas: bloqueadas,
      validacaoCadastral: validacaoCadastral,
      naoAssociados: naoAssociados,
      resumoRecentes: recentes.length ? recentes.join(" | ") : "Nenhuma solicitação recente.",
      resumoPendencias: pendLista.length ? pendLista.join(" | ") : "Nenhuma pendência no momento.",
      resumoAprovacoes: aprLista.length ? aprLista.join(" | ") : "Nenhuma aprovação recente."
    };

  } catch(e) {
    throw new Error("Erro ao montar dashboard: " + e.message);
  }
}

function dashboardCertBolsa() {
  return dashboardVoucher();
}

/* ================= LISTAGENS AUXILIARES ================= */

function listarProtocolosCertBolsa() {
  try {
    setupVoucherModuleFase1();

    const ss = SpreadsheetApp.openById(PLANILHA_ID);
    const sh = ss.getSheetByName("Voucher_Protocolos");

    if (!sh || sh.getLastRow() < 2) return [];

    const headers = obterHeaders_(sh);
    const dados = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();

    function idx(n) {
      return headers.indexOf(n);
    }

    return dados.map(function(l) {
      return {
        protocolo: String(l[idx("NUMERO_PROTOCOLO")] || ""),
        nome: String(l[idx("NOME")] || ""),
        escola: String(l[idx("ESCOLA")] || ""),
        data: formatarDataHoraBrVoucher_(l[idx("DATA_GERACAO")]),
        situacao: String(l[idx("STATUS_PROTOCOLO")] || "PENDENTE"),
        responsavel: String(l[idx("RESPONSAVEL")] || "")
      };
    }).sort(function(a, b) {
      return timestampSeguroVoucher_(b.data) - timestampSeguroVoucher_(a.data);
    });

  } catch(e) {
    throw new Error("Erro ao listar protocolos: " + e.message);
  }
}

function listarHistoricoCertBolsa() {
  try {
    setupVoucherModuleFase1();

    const ss = SpreadsheetApp.openById(PLANILHA_ID);
    const sh = ss.getSheetByName("Voucher_Historico");

    if (!sh || sh.getLastRow() < 2) return [];

    const headers = obterHeaders_(sh);
    const dados = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();

    function idx(n) {
      return headers.indexOf(n);
    }

    return dados.map(function(l) {
      return {
        data: formatarDataHoraBrVoucher_(l[idx("DATA_HORA")]),
        protocolo: String(l[idx("NUMERO_PROTOCOLO")] || ""),
        nome: String(l[idx("NOME")] || ""),
        movimentacao: String(l[idx("ACAO")] || ""),
        usuario: String(l[idx("USUARIO_RESPONSAVEL")] || ""),
        observacao: String(l[idx("OBSERVACOES")] || "")
      };
    }).sort(function(a, b) {
      return timestampSeguroVoucher_(b.data) - timestampSeguroVoucher_(a.data);
    });

  } catch(e) {
    throw new Error("Erro ao listar histórico: " + e.message);
  }
}

function listarEmitidosCertBolsa() {
  try {
    setupVoucherModuleFase1();

    const ss = SpreadsheetApp.openById(PLANILHA_ID);
    const sh = ss.getSheetByName("Voucher_Emitidos");

    if (!sh || sh.getLastRow() < 2) return [];

    const headers = obterHeaders_(sh);
    const dados = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();

    function idx(n) {
      return headers.indexOf(n);
    }

    function get(linha, nomes) {
      for (let i = 0; i < nomes.length; i++) {
        const pos = idx(nomes[i]);

        if (
          pos > -1 &&
          linha[pos] !== undefined &&
          linha[pos] !== null &&
          String(linha[pos]).trim() !== ""
        ) {
          return linha[pos];
        }
      }

      return "";
    }

    return dados.map(function(l) {
      return {
        data: formatarDataHoraBrVoucher_(get(l, ["DATA_EMISSAO"])),
        protocolo: String(get(l, ["PROTOCOLO", "NUMERO_PROTOCOLO"]) || ""),
        nome: String(get(l, ["NOME_SOLICITANTE", "NOME"]) || ""),
        tipoDocumento: String(get(l, ["TIPO_DOCUMENTO"]) || ""),
        codigoValidacao: String(get(l, ["CODIGO_VALIDACAO"]) || ""),
        linkArquivo: String(get(l, ["LINK_ARQUIVO"]) || "")
      };
    }).sort(function(a, b) {
      return timestampSeguroVoucher_(b.data) - timestampSeguroVoucher_(a.data);
    });

  } catch(e) {
    throw new Error("Erro ao listar emitidos: " + e.message);
  }
}

/* ================= EXCLUSÃO ================= */

function excluirSolicitacaoVoucher(idSolicitacao) {
  try {
    const ss = SpreadsheetApp.openById(PLANILHA_ID);
    const sh = ss.getSheetByName("Voucher_Solicitacoes");

    if (!sh || sh.getLastRow() < 2) {
      return {
        ok: false,
        mensagem: "Nenhuma solicitação encontrada."
      };
    }

    const headers = obterHeaders_(sh);
    const idxId = headers.indexOf("ID_SOLICITACAO");
    const idxProt = headers.indexOf("NUMERO_PROTOCOLO");
    const dados = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();

    for (let i = 0; i < dados.length; i++) {
      if (String(dados[i][idxId] || "") === String(idSolicitacao || "")) {
        const protocolo = String(dados[i][idxProt] || "");

        lixeiraMover_(sh, i + 2, { origem: "excluirSolicitacaoVoucher" });

        registrarHistoricoVoucher_(
          idSolicitacao,
          "",
          "SOLICITACAO_EXCLUIDA",
          obterUsuarioAtualVoucher_(),
          "Registro excluído manualmente.",
          protocolo
        );

        return {
          ok: true,
          mensagem: "Solicitação excluída."
        };
      }
    }

    return {
      ok: false,
      mensagem: "Solicitação não encontrada."
    };

  } catch(e) {
    return {
      ok: false,
      mensagem: "Erro ao excluir: " + e.message
    };
  }
}

/* ================= INICIALIZAÇÃO PÚBLICA ================= */

function inicializarModuloCertBolsa() {
  return setupVoucherModuleFase1();
}

function inicializarModuloCert() {
  return setupVoucherModuleFase1();
}

/* ================= TESTES ================= */

function testeSetupVoucher() {
  const res = setupVoucherModuleFase1();
  Logger.log(JSON.stringify(res));
}

function testeSalvarPortalVoucher() {
  const res = salvarCadastroESolicitacaoVoucher({
    cpf: "08538104780",
    dataNascimento: "1987-01-01",
    nome: "Wanderson Nascimento Castelo",
    telefone: "(27) 99999-9999",
    email: "wanderson@teste.com",
    endereco: "Vitória/ES",
    escolaAtual: "Centro Educacional Infantil - Abc do Saber LTDA",
    cargoFuncao: "Administrativo",
    situacaoVinculo: "ATIVO",
    situacaoSindicalDeclarada: "ASSOCIADO",
    tipoBeneficiario: "FILHO",
    nomeBeneficiario: "Fulano de Tal",
    dataNascimentoBeneficiario: "2015-02-10",
    nomeTitularAssociado: "Wanderson Nascimento Castelo",
    parentesco: "FILHO",
    enteadoDeclaradoIR: "NAO",
    modalidade: "EDUCACAO_INFANTIL",
    curso: "Educação Infantil",
    areaCurso: "",
    ordemFilho: "1",
    periodoReferencia: "2026"
  });

  Logger.log(JSON.stringify(res, null, 2));
}

function testeDashboardVoucher() {
  Logger.log(JSON.stringify(dashboardVoucher(), null, 2));
}

function testeListarSolicitacoes() {
  const lista = listarSolicitacoesVoucher();

  Logger.log("Total: " + lista.length);

  if (lista.length) {
    Logger.log(JSON.stringify(lista[0], null, 2));
  }
}

function testeAprovarVoucher() {
  const lista = listarSolicitacoesVoucher();

  if (!lista.length) {
    Logger.log("Sem solicitações.");
    return;
  }

  Logger.log(JSON.stringify(
    aprovarSolicitacaoVoucher(lista[0].protocolo, "Aprovado em teste."),
    null,
    2
  ));
}

/**
 * DIAGNÓSTICO DO CABEÇALHO — só leitura, não escreve uma célula.
 *
 * Existe para responder uma pergunta específica depois do estrago do
 * ensureHeaders_ antigo (ver o comentário dele acima): QUAIS colunas de
 * Voucher_Solicitacoes estão com o nome trocado em relação ao dado?
 *
 * O jeito de descobrir é olhar o valor embaixo de cada nome e perguntar se
 * ele tem cara do que o nome promete. Uma data sob "INSTITUICAO_ENSINO" e um
 * "11" sob "CNPJ_INSTITUICAO" não deixam dúvida.
 *
 * O que é dado pessoal sai MASCARADO. Este log vai parar em print, e print
 * vai parar em conversa — CPF e e-mail inteiros não precisam estar aqui para
 * a coluna ser identificada.
 */
function voucherDiagnosticoColunas(tokenSessao) {
  exigirAdminOuSessao_(tokenSessao, "beneficios", "Diagnóstico de colunas do Voucher", true);

  var ss = SpreadsheetApp.openById(PLANILHA_ID);
  var sh = ss.getSheetByName("Voucher_Solicitacoes");
  if (!sh) {
    Logger.log("A aba Voucher_Solicitacoes não existe.");
    return { ok: false, mensagem: "Aba Voucher_Solicitacoes não encontrada." };
  }

  var nCols = sh.getLastColumn();
  var nLinhas = sh.getLastRow();
  var cab = sh.getRange(1, 1, 1, nCols).getValues()[0];
  var amostra = nLinhas >= 2 ? sh.getRange(2, 1, 1, nCols).getValues()[0] : [];

  function mascarar(nome, v) {
    var s = v instanceof Date ? v.toString() : String(v == null ? "" : v);
    if (!s) return "(vazio)";
    var n = String(nome || "").toUpperCase();
    if (n.indexOf("CPF") > -1) return s.replace(/\d(?=\d{2})/g, "*");
    if (n.indexOf("EMAIL") > -1 && s.indexOf("@") > 0) {
      return s.charAt(0) + "***@" + s.split("@")[1];
    }
    if (n.indexOf("TELEFONE") > -1) return s.replace(/\d(?=\d{4})/g, "*");
    return s.length > 42 ? s.slice(0, 42) + "…" : s;
  }

  /* O tipo aparente é o que denuncia o desalinhamento: o nome diz uma coisa,
   * o formato do valor diz outra. */
  function cara(v) {
    if (v instanceof Date) return "DATA";
    if (v === "" || v === null || v === undefined) return "vazio";
    if (typeof v === "number") return "número";
    var s = String(v);
    if (/^\d{14}$/.test(s.replace(/\D/g, "")) && s.replace(/\D/g, "").length === 14) return "CNPJ?";
    if (s.indexOf("@") > 0) return "e-mail";
    return "texto";
  }

  Logger.log("═══ Voucher_Solicitacoes — " + nCols + " colunas · " +
             Math.max(nLinhas - 1, 0) + " solicitações ═══");
  Logger.log("");
  Logger.log("col  CABEÇALHO                          tipo      1ª linha");
  Logger.log("───────────────────────────────────────────────────────────────────");

  var linhas = [];
  for (var i = 0; i < nCols; i++) {
    var nome = String(cab[i] || "(sem nome)");
    var v = amostra.length ? amostra[i] : "";
    var txt = ("" + (i + 1)).padStart(3) + "  " + (nome + "                                   ").slice(0, 34) +
              " " + (cara(v) + "        ").slice(0, 9) + " " + mascarar(nome, v);
    Logger.log(txt);
    linhas.push({ coluna: i + 1, cabecalho: nome, tipo: cara(v) });
  }

  /* Duplicata é a marca registrada do estrago: o nome foi escrito por cima de
   * outro, e agora existe duas vezes ou sumiu de vez. */
  var vistos = {}, repetidos = [];
  cab.forEach(function (c) {
    var n = String(c || "").trim();
    if (!n) return;
    if (vistos[n]) { if (repetidos.indexOf(n) === -1) repetidos.push(n); }
    vistos[n] = true;
  });

  var canonicas = VOUCHER_COLUNAS_SOLICITACOES_();
  var ausentes = canonicas.filter(function (h) { return !vistos[h]; });

  Logger.log("");
  Logger.log("cabeçalhos REPETIDOS ..... " + (repetidos.length ? repetidos.join(", ") : "nenhum"));
  Logger.log("cabeçalhos AUSENTES ...... " + (ausentes.length ? ausentes.join(", ") : "nenhum"));
  Logger.log("");
  Logger.log(ausentes.length || repetidos.length
    ? "⚠ A aba está desalinhada. NÃO emitir certificado antes de corrigir."
    : "✓ Nenhum nome ausente nem repetido.");

  return { ok: true, colunas: linhas, repetidos: repetidos, ausentes: ausentes };
}

/**
 * PRÉVIA SEGURA — gera o documento sem emitir, sem salvar PDF e SEM ENVIAR
 * e-mail. Serve para conferir o modelo com dado real antes de valer.
 *
 * POR QUE ELA EXISTE, tendo testeGerarDocumentoVoucher logo abaixo
 *
 * Aquela chama com "CERTIFICADO", e esse caminho não é teste: gera o PDF,
 * grava em Voucher_Emitidos e dispara enviarVoucherAssociado_ e
 * enviarVoucherEscola_ — ou seja, manda e-mail para o associado e para a
 * escola. O nome diz "teste", o efeito é emissão. Rodar por curiosidade
 * custa um voucher indevido na caixa de entrada de alguém.
 *
 * Aqui o tipo é "PREVIA", que retorna o HTML antes de salvar e antes de
 * enviar. Nada sai, nada é gravado.
 *
 * NÃO GRAVAR NÃO É NÃO VAZAR. Escrevi esta função sem trava nenhuma, para
 * rodar pelo botão Run do editor, e o teste de exposição (t6) apontou na
 * mesma hora: ela era a 216ª função que um anônimo alcançava sem login, e o
 * que ela devolve é o documento inteiro de um associado real — nome,
 * protocolo, instituição de ensino. Prévia é leitura, e leitura de dado
 * pessoal também precisa de porta.
 *
 * A trava é a porta dupla: token do SISGEP quando vem da tela, conta Google
 * do dono/administrador quando vem do editor (o botão Run não passa
 * argumento). Anônimo não passa.
 */
function voucherPreviaSegura(tokenSessao) {
  exigirAdminOuSessao_(tokenSessao, "beneficios", "Prévia de voucher", false);

  var lista = listarSolicitacoesVoucher() || [];
  if (!lista.length) {
    Logger.log("Nenhuma solicitação cadastrada. Sem protocolo, não há o que pré-visualizar.");
    return { ok: false, mensagem: "Nenhuma solicitação cadastrada." };
  }

  var s = lista[0];
  Logger.log("Pré-visualizando o protocolo " + s.protocolo +
             "  (status: " + (s.status || "sem status") + ")");

  var r = gerarDocumentoVoucher(s.protocolo, "PREVIA", { percentual: 70 });

  if (!r || r.ok !== true) {
    Logger.log("✗ " + ((r && r.mensagem) || "falhou sem mensagem"));
    return r;
  }

  var h = String(r.html || "");
  Logger.log("═══ PRÉVIA GERADA — NADA FOI EMITIDO NEM ENVIADO ═══");
  Logger.log("tamanho do documento .......... " + h.length + " caracteres");
  Logger.log("assinatura do presidente ...... " + (h.indexOf("height:56px") > -1 ? "presente" : "AUSENTE"));
  Logger.log("instituição de ensino ......... " + (/Instituição de ensino/.test(h) ? "presente" : "vazia no cadastro"));
  Logger.log("documentos conferidos ......... " +
             (/Documentos conferidos/.test(h) ? "APARECENDO — não deveria, na via do aluno" : "oculto (correto)"));
  Logger.log("página A4 em milímetros ....... " + (/min-height:262mm/.test(h) ? "sim" : "NÃO"));
  Logger.log("");
  Logger.log("Para ver o documento: copie o HTML abaixo e abra num navegador.");
  Logger.log(h);
  return r;
}

/* ⚠ ISTO NÃO É TESTE — É EMISSÃO.
 *
 * Chama com "CERTIFICADO", e nesse caminho o código gera o PDF, grava em
 * Voucher_Emitidos e DISPARA E-MAIL para o associado e para a escola. O nome
 * engana. Para conferir o modelo, use voucherPreviaSegura() acima. */
function testeGerarDocumentoVoucher() {
  const lista = listarSolicitacoesVoucher().filter(function(s) {
    return String(s.status || "").toUpperCase() === "APROVADO";
  });

  if (!lista.length) {
    Logger.log("Nenhuma solicitação aprovada.");
    return;
  }

  const res = gerarDocumentoVoucher(lista[0].protocolo, "CERTIFICADO", {
    rg: "1234567",
    percentual: 70,
    documentos: ["Carteira de Identidade", "Contra - cheque"]
  });

  Logger.log("Ok: " + res.ok);
  Logger.log("Código: " + res.codigoValidacao);
  Logger.log("Link: " + res.linkPdf);
}
