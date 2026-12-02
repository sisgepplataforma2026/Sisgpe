/**
 * Retrato do sistema: abas e cabeçalhos, gatilhos e propriedades do script.
 *
 * SÓ ADMINISTRADOR (ou o dono do projeto rodando no editor, sem token). Esta
 * função é pública — alcançável por google.script.run — e antes não pedia nada.
 * O que ela devolve inclui o nome e os cabeçalhos de todas as abas e as
 * propriedades do script; entre elas, as sessões ficam em propriedades
 * `SESSAO_SISGEP_<token>`, com o token no NOME. Uma chamada sem credencial
 * devolvia o token de sessão de usuários logados (t151).
 *
 * @param {string=} tokenSessao  sessão de administrador; vazio só vale para o
 *                               dono do projeto no editor.
 */
function gerarDiagnosticoSISGEP(tokenSessao) {
  exigirAdminOuSessao_(tokenSessao, "config", "Diagnóstico do SISGEP", true);

  /* Planilha do ambiente configurado (PlanilhaSisgep.gs). Antes era o ID de
     producao escrito aqui, que ignorava a chave de ambiente. */
  var ss = planilhaSisgep_();

  var resultado = {
    geradoEm: new Date(),
    planilha: {
      nome: ss.getName(),
      id: ss.getId(),
      url: ss.getUrl()
    },
    abas: [],
    triggers: [],
    propriedades: {},
    modulosDeclarados: [
      "Login",
      "Ofícios",
      "Cadastro de Escolas",
      "Histórico de Ofícios",
      "Dashboard de Ofícios",
      "Mensalidade Sindical",
      "Relatórios",
      "Monitoramento"
    ],
    sugestoesIA: [
      "Gerar texto de ofício com base no tipo, escola e histórico",
      "Resumir histórico da escola",
      "Gerar resposta de e-mail",
      "Classificar pendências por risco",
      "Criar tarefa de acompanhamento",
      "Sugerir próximo passo operacional"
    ]
  };

  ss.getSheets().forEach(function(sheet) {
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();

    var headers = [];
    if (lastRow >= 1 && lastCol >= 1) {
      headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    }

    resultado.abas.push({
      nome: sheet.getName(),
      linhas: lastRow,
      colunas: lastCol,
      cabecalhos: headers
    });
  });

  ScriptApp.getProjectTriggers().forEach(function(t) {
    resultado.triggers.push({
      funcao: t.getHandlerFunction(),
      origem: String(t.getTriggerSource()),
      tipoEvento: String(t.getEventType())
    });
  });

  /* PROPRIEDADES — sem nenhum segredo, nem no valor nem no NOME.
     Duas regras, e a segunda é a que faltava:
       1. valor mascarado quando o nome sugere segredo (KEY, TOKEN, SECRET,
          SENHA, PASSWORD, HMAC, SALT, PRIVATE, CREDENCIAL);
       2. propriedade que carrega o token NO NOME (sessões `SESSAO_SISGEP_<token>`,
          links com UUID) não é listada: só se conta quantas há, por prefixo.
          Quem tem o nome tem o segredo — mascarar só o valor não adiantava. */
  var props = PropertiesService.getScriptProperties().getProperties();
  var PADRAO_SEGREDO_NO_VALOR = /KEY|TOKEN|SECRET|SENHA|PASSWORD|HMAC|SALT|PRIVATE|CREDENCIAL/;
  var UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  var SEGMENTO_LONGO = /(?:^|[_-])(?=[A-Za-z0-9]*[0-9])(?=[A-Za-z0-9]*[A-Za-z])[A-Za-z0-9]{20,}$/;
  var prefixoDe = function(nome) {
    return nome.replace(UUID, "").replace(SEGMENTO_LONGO, "") + "*";
  };
  resultado.sessoesAtivas = 0;
  resultado.propriedadesComTokenNoNome = {};
  Object.keys(props).forEach(function(k) {
    var nomeProp = String(k || "");
    if (nomeProp.indexOf("SESSAO_SISGEP_") === 0) {
      resultado.sessoesAtivas++;
      return;
    }
    if (UUID.test(nomeProp) || SEGMENTO_LONGO.test(nomeProp)) {
      var p = prefixoDe(nomeProp);
      resultado.propriedadesComTokenNoNome[p] = (resultado.propriedadesComTokenNoNome[p] || 0) + 1;
      return;
    }
    resultado.propriedades[k] = PADRAO_SEGREDO_NO_VALOR.test(nomeProp.toUpperCase())
      ? "***OCULTO***"
      : props[k];
  });

  Logger.log(JSON.stringify(resultado, null, 2));
  return resultado;
}