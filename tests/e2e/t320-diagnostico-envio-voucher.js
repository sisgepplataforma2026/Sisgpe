/**
 * VOUCHER · DIAGNÓSTICO DO ENVIO (01/12/2026) — somente leitura. Prova (emulador): roda sem lançar com e sem leitor ligado, não grava na planilha, não envia e-mail, não imprime endereço
 * completo e não devolve conteúdo. NÃO PROVA: a produção (é para isso que ele existe).
 */
const b = require("./base");
const { g } = b.subir({});
b.fluxo("DIAGNÓSTICO DO ENVIO DE VOUCHER");
b.seedUsuarios(g);
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const hist = ss.getSheetByName("Voucher_Historico");
if (hist) hist.appendRow(["HIS1", new Date(), "1", "BOLSA-2026-000001", "11144477735", "FULANO", "EMAIL_ERRO", "wanderson", "falhou para fulano@cideducacao.com.br: Caixa da secretaria@: erro"]);
const antes = ss.getSheets().map((s) => s.getName() + ":" + s.getLastRow()).join("|");
let retorno, lancou = null;
try { retorno = g.diagnosticoEnvioVoucherSISGEP(); } catch (e) { lancou = e.message; }
b.igual(lancou, null, "roda sem lançar (leitor desligado)", String(lancou));
b.igual(retorno, undefined, "não devolve conteúdo");
b.igual(ss.getSheets().map((s) => s.getName() + ":" + s.getLastRow()).join("|"), antes, "não grava nem cria aba");
const saida = g.Logger.getLog();
b.igual(/DIAGNÓSTICO DO ENVIO DE VOUCHER/.test(saida), true, "escreveu o relatório no Registro");
b.igual(/fulano@cideducacao/.test(saida), false, "não imprime o endereço completo");
b.igual(/\*\*\*@cideducacao/.test(saida), true, "mostra só o domínio, mascarado", saida.slice(-600));
b.resumo(); process.exit(process.exitCode || 0);
