/**
 * VOUCHER · SALVAR NÃO RELÊ A ABA ASSOCIADOS POR DEPENDENTE (01/12/2026, a pedido do usuário: "está demorando a salvar"). Medido no emulador com 8.000 associados: um pedido com 3
 * dependentes lia a coluna de CPF da aba Associados 3 vezes (6 leituras, ~24 mil células) para chegar sempre ao mesmo titular. Prova: (1) o resultado é o MESMO de antes — a escola
 * do titular vem do cadastro, com a origem; (2) a aba Associados é lida uma vez, não por dependente; (3) CPFs diferentes não se misturam; (4) o diagnóstico novo não grava nada e
 * não imprime dado pessoal. NÃO PROVA o ganho em segundos (só a produção mede — rodar diagnosticoSalvamentoVoucherSISGEP).
 */
const gas = require("./gas.js");
const b = require("./base");
const lidas = { Associados: 0 };
const getV = gas.Range.prototype.getValues;
gas.Range.prototype.getValues = function () { const n = this.sheet && (this.sheet.name || this.sheet._name); if (n === "Associados") lidas.Associados++; return getV.call(this); };
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);

let sa = ss.getSheetByName("Associados") || ss.insertSheet("Associados"); sa.clear();
sa.getRange(1, 1, 1, 4).setValues([["Matrícula", "Nome", "CPF", "Nome fantasia"]]);
const linhas = [];
for (let i = 0; i < 3000; i++) linhas.push([String(1000 + i), "ASSOCIADO " + i, String(20000000000 + i * 7919).slice(0, 11), "OUTRA ESCOLA " + i]);
linhas.push(["9001", "PAI UM", "52998224725", "COLEGIO ALFA UNIDADE 1"], ["9002", "PAI DOIS", "11144477735", "COLEGIO GAMA UNIDADE 2"]);
sa.getRange(2, 1, linhas.length, 4).setValues(linhas);
let se = ss.getSheetByName("Escolas") || ss.insertSheet("Escolas"); se.clear();
se.getRange(1, 1, 1, 7).setValues([["EscolaID", "Escola (Razão Social)", "NOME_FANTASIA", "CNPJ", "E-mail (principal)", "Cidade", "UF"]]);
se.getRange(2, 1, 2, 7).setValues([
  ["ESC-A1", "COLEGIO ALFA UNIDADE 1", "", "12345678000101", "alfa@exemplo.com.br", "Vitória", "ES"],
  ["ESC-G2", "COLEGIO GAMA UNIDADE 2", "", "98765432000110", "gama@exemplo.com.br", "Serra", "ES"]]);
g.invalidarCacheEscolas_();

const dep = (cpf, nome, i) => ({ situacaoSindical: "ASSOCIADO", cpf, nome, email: "p@x.com", escola: "", instituicao: "COLEGIO " + i, tipoBeneficiario: "FILHO", beneficiario: nome + " FILHO " + i,
  ordemFilho: String(i), modalidade: "ENSINO_FUNDAMENTAL", curso: "F", percentual: 100, regime: "SEMESTRAL", periodo: "2027/1", aprovar: true });

b.fluxo("VOUCHER · salvar com dependentes");
b.passo("1. Pedido com 3 dependentes do mesmo titular");
lidas.Associados = 0;
const r = g.voucherCriarSolicitacoesEmLote({ comuns: dep("52998224725", "PAI UM", 1), beneficiarios: [dep("52998224725", "PAI UM", 1), dep("52998224725", "PAI UM", 2), dep("52998224725", "PAI UM", 3)] }, TOKEN);
b.ok(r && r.ok !== false, "o lote gravou", JSON.stringify(r).slice(0, 160));
const lista = g.listarSolicitacoesCertBolsa(TOKEN).filter((x) => /PAI UM/.test(x.nome));
b.igual(lista.length, 3, "três solicitações criadas");
b.ok(lista.every((x) => x.escola === "COLEGIO ALFA UNIDADE 1"), "todas com a escola do titular vinda do cadastro (resultado igual ao de antes)", JSON.stringify(lista.map((x) => x.escola)));
b.ok(lidas.Associados <= 3, "a aba Associados foi lida uma vez (cabeçalho + coluna do CPF + a célula da escola), não por dependente", "leituras da aba Associados: " + lidas.Associados);

b.passo("2. Outro titular não herda a escola do primeiro");
lidas.Associados = 0;
const r2 = g.voucherCriarSolicitacoesEmLote({ comuns: dep("11144477735", "PAI DOIS", 1), beneficiarios: [dep("11144477735", "PAI DOIS", 1), dep("11144477735", "PAI DOIS", 2)] }, TOKEN);
const l2 = g.listarSolicitacoesCertBolsa(TOKEN).filter((x) => /PAI DOIS/.test(x.nome));
b.ok(r2 && r2.ok !== false && l2.length === 2 && l2.every((x) => x.escola === "COLEGIO GAMA UNIDADE 2"), "o segundo titular fica com a escola dele (a memória é por CPF)", JSON.stringify(l2.map((x) => x.escola)));
b.ok(lidas.Associados <= 3, "e também com uma leitura só da aba Associados", "leituras: " + lidas.Associados);

b.passo("3. A função da escola no cadastro devolve o mesmo que o corpo original");
b.igual(g.voucherEscolaNomeNoCadastro_("52998224725"), g.voucherEscolaNomeNoCadastroLer_("52998224725"), "com memória ou sem, a resposta é a mesma");
b.igual(g.voucherEscolaNomeNoCadastro_("00000000191"), "", "CPF que não está no cadastro: vazio (e a ausência também fica guardada)");

b.passo("4. O diagnóstico novo: só leitura, sem dado pessoal, sem devolver conteúdo");
const antes = ss.getSheetByName("Voucher_Solicitacoes").getLastRow(), abasAntes = ss.getSheets().length;
const logs = []; const logOrig = g.Logger.log; g.Logger.log = function (t) { logs.push(String(t)); };
const ret = g.diagnosticoSalvamentoVoucherSISGEP();
g.Logger.log = logOrig;
const texto = logs.join("\n");
b.ok(ret === undefined, "não devolve nada a quem chama (o resultado só vai para o Registro)");
b.ok(ss.getSheetByName("Voucher_Solicitacoes").getLastRow() === antes && ss.getSheets().length === abasAntes, "não gravou linha nem criou aba");
b.ok(/Voucher_Solicitacoes: \d+ × \d+/.test(texto) && /Associados: \d+ × \d+/.test(texto) && /INTEIRA/.test(texto), "mede o tamanho das abas e a leitura inteira da aba de solicitações", texto.slice(0, 200));
b.ok(!/PAI UM|PAI DOIS|52998224725|11144477735|@/.test(texto), "não imprime nome, CPF nem e-mail");
b.resumo(); process.exit(process.exitCode || 0);
