/**
 * TESTE — PAINEL DA ESCOLA (360), só leitura (EscolasPainel360.gs)
 * Prova por execução: casa por CNPJ, nunca por nome; fonte ausente vira
 * "não conferido" (nunca 0); não grava nada; exige o módulo escolas.
 */
const b = require("./base");
const { g } = b.subir({});
b.seedUsuarios(g);
const ESC = b.logar(g, "joscimar");
const FIN = b.logar(g, "rogerio");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
function aba(nome, cab, linhas) {
  let sh = ss.getSheetByName(nome); if (sh) ss.deleteSheet(sh);
  sh = ss.insertSheet(nome);
  sh.getRange(1, 1, 1 + linhas.length, cab.length).setValues([cab].concat(linhas));
}
const CNPJ = "11222333000181", OUTRO = "22333444000181";
aba(g.PLANILHA_REGISTRO, ["Número do Ofício", "TIPO", "Data envio ofício", "Status", "CNPJ", "Escola (Razão Social)"], [
  ["1/2026", "Filiação", "01/11/2026", "ENVIADO", "11.222.333/0001-81", "Alfa"],
  ["2/2026", "Desfiliação", "02/12/2026", "ENVIADO", CNPJ, "Alfa"],
  ["3/2026", "Filiação", "03/12/2026", "ENVIADO", OUTRO, "Alfa"] /* mesmo nome, outro CNPJ */
]);
aba("COBRANCA_RELACAO_NOMINAL", ["ID", "ESCOLA_CNPJ", "STATUS", "COMPETENCIA"], [
  ["1", CNPJ, "RECEBIDA", "10/2026"], ["2", CNPJ, "PENDENTE", "11/2026"], ["3", OUTRO, "PENDENTE", "11/2026"]
]);
aba("Associados", ["Nome", "Nome fantasia"], [["Fulano", "Alfa"]]);
const antes = JSON.stringify(ss.getSheetByName(g.PLANILHA_REGISTRO).getDataRange().getValues());

b.fluxo("PAINEL 360 DA ESCOLA");
let r = g.escolaPainel360(CNPJ, "ESC-000001", ESC);
b.ok(r.ok && r.oficios.ok && r.oficios.total === 2, "ofícios casam por CNPJ (mesmo com máscara) e não pelo nome", JSON.stringify(r.oficios));
b.ok(r.cobranca.ok && r.cobranca.total === 2 && r.cobranca.porStatus.PENDENTE === 1, "cobrança por CNPJ", JSON.stringify(r.cobranca));
b.ok(r.associados.ok === false && /ainda não existe/.test(r.associados.motivo), "Associados sem coluna EscolaID = não conferido, não 0", JSON.stringify(r.associados));
aba("Associados", ["Nome", "EscolaID"], [["Fulano", ""], ["Beltrano", ""]]);
r = g.escolaPainel360(CNPJ, "ESC-000001", ESC);
b.ok(r.associados.ok === false && /não foi preenchida/.test(r.associados.motivo), "coluna vazia = não conferido", JSON.stringify(r.associados));
aba("Associados", ["Nome", "EscolaID"], [["Fulano", "ESC-000001"], ["Beltrano", ""]]);
r = g.escolaPainel360(CNPJ, "esc-000001", ESC);
b.ok(r.associados.ok && r.associados.total === 1, "coluna preenchida conta só quem tem o ID", JSON.stringify(r.associados));
r = g.escolaPainel360("", "", ESC);
b.ok(!r.oficios.ok && !r.cobranca.ok && !r.associados.ok, "sem CNPJ/ID nada é adivinhado");
ss.deleteSheet(ss.getSheetByName("COBRANCA_RELACAO_NOMINAL"));
r = g.escolaPainel360(CNPJ, "ESC-000001", ESC);
b.ok(!r.cobranca.ok && /não existe/.test(r.cobranca.motivo), "aba ausente = não conferido");
b.ok(JSON.stringify(ss.getSheetByName(g.PLANILHA_REGISTRO).getDataRange().getValues()) === antes, "não gravou nada na aba Controle");
b.bloqueia(() => g.escolaPainel360(CNPJ, "", FIN), "nega quem não tem o módulo escolas");
b.bloqueia(() => g.escolaPainel360(CNPJ, "", "token-falso"), "nega sessão inválida");
b.naoTestavel("a tela no navegador com dados reais da produção", "só o usuário no ar");
b.resumo();
