
/* Públicas e lendo a aba de associados: só administrador, ou o dono no editor
   (t151). Sem token, vale a conta Google do dono do projeto. */
function listarColunasAssociados_TEMP(tokenSessao) {
  exigirAdminOuSessao_(tokenSessao, "config", "Teste — colunas de Associados", true);
  var ss = planilhaSisgep_(); // ambiente configurado; antes era o ID de producao escrito aqui
  var aba = ss.getSheetByName('Associados'); // <- agora com o nome certo
  if (!aba) {
    Logger.log('Aba não encontrada. Abas disponíveis: ' + ss.getSheets().map(function(s){return s.getName();}).join(' | '));
    return;
  }
  var cabecalhos = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0];
  cabecalhos.forEach(function(nome, i){ Logger.log((i+1) + ' → ' + nome); });
}
function verFiliado_TEMP(tokenSessao) {
  exigirAdminOuSessao_(tokenSessao, "config", "Teste — amostra de Filiado", true);
  var ss = planilhaSisgep_(); // ambiente configurado; antes era o ID de producao escrito aqui
  var aba = ss.getSheetByName('Associados');
  var v = aba.getRange(2, 4, 5, 1).getValues(); // coluna "Filiado", 5 primeiras linhas
  Logger.log('Exemplos de "Filiado": ' + JSON.stringify(v));
}
function abrirEmissaoTeste() {
  var html = HtmlService.createHtmlOutputFromFile('EventoPainel').setWidth(780).setHeight(700);
  return html;
}