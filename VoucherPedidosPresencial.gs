/**
 * VoucherPedidosPresencial.gs — orientação "solicitação presencial" do pedido de voucher
 * por e-mail (usuário, 09/12/2026). Código NOVO: não altera função existente além do ponto
 * de assinatura (vpeSessaoAssinaturaPedido_).
 *
 * Quem decide se a pessoa é associada é a Secretaria, na tela do pedido (como na Nova
 * solicitação): base e contracheque são só pista. Marcou "Não associado" → um clique envia
 * este texto, que é do usuário, palavra por palavra. Só mudam sozinhos: a saudação (turno
 * do envio) e o trecho do período, que segue o pedido (semestral, anual ou os períodos abertos).
 */

/** Pedido da caixa SECRETARIA sai SEMPRE com a assinatura padrão da Secretaria, não a de
 *  quem está logado (usuário, 09/12/2026). Sessão nula faz vpeAssinatura* usarem a da caixa. */
function vpeSessaoAssinaturaPedido_(caixa, sessao) {
  return String(caixa || "").toUpperCase() === "SECRETARIA" ? null : sessao;
}

/** Bom dia (5h às 11h59) / Boa tarde (12h às 17h59) / Boa noite (18h às 4h59), no horário de Brasília. */
function vpeSaudacaoTurno_(agora) {
  var h = Number(Utilities.formatDate(agora || new Date(), "America/Sao_Paulo", "H"));
  return (h >= 5 && h < 12) ? "Bom dia" : (h >= 12 && h < 18 ? "Boa tarde" : "Boa noite");
}

/** O trecho "(…)" do período, conforme o pedido. */
function vpePeriodoNoTextoPresencial_(campos, agora) {
  campos = campos || {};
  var regime = String(campos.regime || "").toUpperCase();
  var per = (typeof vpePeriodo_ === "function") ? String(vpePeriodo_(campos.periodo) || "") : String(campos.periodo || "");
  var ano = per.match(/^(20\d{2})/);
  if (regime === "ANUAL") {
    var a = ano ? ano[1] : String(vpePeriodosOferecidos_()[0] || "").substring(0, 4);
    return { rotulo: "o ano desejado", valor: a ? "(" + a + ")" : "" };
  }
  if (per && /^20\d{2}\/[12]$/.test(per)) return { rotulo: "o semestre desejado", valor: "(" + per + ")" };
  return { rotulo: "o semestre desejado", valor: "(" + vpePeriodosAbertos_(agora).join(" ou ") + ")" };
}

/* 18/12/2026 (usuário): recesso de 21/12/2026 a 20/01/2027. Até o fim do recesso sai o texto do recesso, ditado pelo
   usuário palavra por palavra (só a saudação segue a hora e o semestre segue o pedido); depois, a mensagem padrão. */
var VPE_RECESSO = { fim: new Date(2027, 0, 20, 23, 59, 59) };

/* 18/12/2026 (usuário): "desejar um feliz Natal e próspero Ano Novo (ajustando no tempo); após janeiro de 2027 a mensagem
   finalizada". Até 25/12: Natal e Ano Novo; 26 a 31/12: Ano Novo; janeiro de 2027: feliz 2027; depois, nada. */
function vpeVotoFestas_(agora) {
  var d = agora || new Date(), t = d.getTime();
  if (t > new Date(2027, 0, 31, 23, 59, 59).getTime() || t < new Date(2026, 11, 1).getTime()) return "";
  if (t <= new Date(2026, 11, 25, 23, 59, 59).getTime()) return "Desejamos a você e à sua família um Feliz Natal e um próspero Ano Novo!";
  if (t <= new Date(2026, 11, 31, 23, 59, 59).getTime()) return "Desejamos a você e à sua família um próspero Ano Novo!";
  return "Desejamos a você e à sua família um feliz e próspero 2027!";
}

function vpeTextoPresencialRecesso_(campos, agora) {
  var p = vpePeriodoNoTextoPresencial_(campos, agora);
  return [
    vpeSaudacaoTurno_(agora) + "!",
    "",
    "Informamos que o SINDEDUCAÇÃO-ES estará em recesso no período de 21/12/2026 a 20/01/2027, não havendo atendimento presencial durante esse período. As atividades serão retomadas em 21/01/2027.",
    "",
    "Verificamos que você não consta como associado(a) ao SINDEDUCAÇÃO-ES. Nesse caso, a solicitação do voucher de bolsa de estudos deverá ser realizada presencialmente na sede do sindicato, a partir de 21/01/2027, no horário de atendimento das 9h às 10h ou das 15h às 16h.",
    "",
    "Para a solicitação, deverão ser apresentados os seguintes documentos e informações:",
    "",
    "• Último contracheque oficial e atualizado;",
    "• Documento de identificação do titular (RG ou CNH);",
    "• Nome da instituição de ensino;",
    "• Nome do curso ou série escolar;",
    "• Semestre ou ano letivo pretendido" + (p.valor ? " " + p.valor : "") + ".",
    "",
    "Caso o benefício seja destinado a um dependente, será necessário apresentar também:",
    "",
    "• Filho(a): RG, certidão de nascimento ou CNH. O benefício é concedido a filhos menores de idade ou declarados como dependentes no Imposto de Renda;",
    "• Cônjuge: certidão de casamento.",
    "",
    "O prazo para retirada do voucher é de até 15 dias úteis, contados a partir da solicitação presencial.",
    "",
    "Permanecemos à disposição para esclarecimentos.",
    "",
    vpeVotoFestas_(agora),
    "",
    "Atenciosamente,",
    "Marcelha Aline",
    "Administrativo / Secretaria",
    "SINDEDUCAÇÃO-ES",
    "📞 (27) 99735-8900",
    "✉️ secretaria@sindeducacao.com"
  ].join("\n");
}

function vpeTextoPresencial_(campos, agora) {
  var p = vpePeriodoNoTextoPresencial_(campos, agora);
  if ((agora || new Date()).getTime() <= VPE_RECESSO.fim.getTime()) return vpeTextoPresencialRecesso_(campos, agora);
  return [
    vpeSaudacaoTurno_(agora) + "!",
    "",
    "Verificamos que você não consta como associado ao SINDEDUCAÇÃO-ES. Nesse caso, solicite o voucher de bolsa de " +
      "estudos presencialmente na sede do sindicato, no horário de atendimento das 9h às 10h ou das 15h às 16h.",
    "",
    "Para o atendimento, leve seu último contracheque e RG ou CNH. Informe também o nome do curso e " + p.rotulo +
      (p.valor ? " " + p.valor : "") + ".",
    "",
    "Se o voucher for para um filho ou filha, apresente também o RG, a certidão de nascimento ou a CNH do dependente. " +
      "O benefício é concedido a filhos menores de idade ou declarados como dependentes no Imposto de Renda. " +
      "Se for para o cônjuge, apresente a certidão de casamento.",
    "",
    "O prazo para retirada do voucher é de até 15 dias úteis, a partir da solicitação presencial.",
    "",
    vpeVotoFestas_(agora) ? vpeVotoFestas_(agora) + "\n" : null,
    VPE_ASSINATURA
  ].filter(function (l) { return l !== null; }).join("\n");
}

/** A tela chama quando a pessoa marca "Não associado": devolve o texto para conferir/editar.
 *  O envio é o voucherPedidosResponder(id, "SEDE", …) de sempre. */
function voucherPedidosTextoPresencial(id, campos, tokenSessao) {
  try {
    var sessao = exigirModulo_(tokenSessao, "beneficios", false);
    vpeExigirPedido_(id, sessao);
    return { ok: true, texto: vpeTextoPresencial_(campos || {}, new Date()) };
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}
