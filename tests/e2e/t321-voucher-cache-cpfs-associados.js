/**
 * VOUCHER · CACHE DE 10 MIN DA COLUNA DE CPF DE ASSOCIADOS (01/12/2026, pedido do usuário: "guardar a lista de CPFs de Associados por 10 minutos, de modo que só o primeiro salvar do período
 * pague os 1,4 s"). Prova (emulador): (1) mesmo resultado do corpo original para achado, sem escola e ausente; (2) 2ª "execução" (memória da execução zerada) não relê a coluna de CPF;
 * (3) linha inserida no topo (aba mudou de lugar) NÃO serve escola errada; (4) CPF novo aparece quando o cache passa de 60 s; (5) CPF ausente não refaz a leitura dentro de 60 s;
 * (6) falha do cache cai no corpo original. NÃO PROVA o ganho em segundos (só a produção mede).
 */
const gas = require("./gas.js");
const b = require("./base");
const lidas = { Associados: 0 };
const getV = gas.Range.prototype.getValues;
gas.Range.prototype.getValues = function () { const n = this.sheet && (this.sheet.name || this.sheet._name); if (n === "Associados") lidas.Associados++; return getV.call(this); };
const { g } = b.subir({});
b.seedUsuarios(g);
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const sa = ss.getSheetByName("Associados") || ss.insertSheet("Associados"); sa.clear();
sa.getRange(1, 1, 1, 4).setValues([["Matrícula", "Nome", "CPF", "Nome fantasia"]]);
const linhas = [];
for (let i = 0; i < 3200; i++) linhas.push([String(1000 + i), "ASSOCIADO " + i, String(20000000000 + i * 7919).slice(0, 11), "ESCOLA " + i]);
linhas.push(["9001", "PAI UM", "52998224725", "COLEGIO ALFA"], ["9002", "PAI DOIS", "11144477735", ""], ["9003", "PAI TRES", "39053344705", "COLEGIO GAMA"]);
sa.getRange(2, 1, linhas.length, 4).setValues(linhas);
const novaExecucao = () => { g.VOUCHER_ESC_NOME_CAD_MEMO_ = {}; };
const cache = () => g.CacheService.getScriptCache();
cache().remove("vescn_meta");

b.fluxo("CACHE DE CPFs · resultado igual ao original");
novaExecucao(); lidas.Associados = 0;
b.igual(g.voucherEscolaNomeNoCadastro_("52998224725"), "COLEGIO ALFA", "achado: escola do titular");
b.igual(g.voucherEscolaNomeNoCadastro_("52998224725"), g.voucherEscolaNomeNoCadastroLer_("52998224725"), "idêntico ao corpo original (achado)");
b.igual(g.voucherEscolaNomeNoCadastro_("11144477735"), "", "achado sem nome de escola: vazio, como o original");
b.igual(g.voucherEscolaNomeNoCadastro_("00000000191"), "", "ausente: vazio");
b.ok(lidas.Associados >= 1, "a 1ª execução leu a coluna (e gravou o cache)", "leituras: " + lidas.Associados);

b.fluxo("CACHE DE CPFs · 2ª execução não relê a coluna");
novaExecucao(); lidas.Associados = 0;
b.igual(g.voucherEscolaNomeNoCadastro_("39053344705"), "COLEGIO GAMA", "outro titular, em outra execução");
b.igual(lidas.Associados, 0, "NENHUMA leitura em lote da aba Associados (só células soltas para conferir)", "leituras: " + lidas.Associados);
novaExecucao(); lidas.Associados = 0;
b.igual(g.voucherEscolaNomeNoCadastro_("00000000191"), "", "ausente dentro de 60 s do cache");
b.igual(lidas.Associados, 0, "CPF ausente NÃO refaz a leitura dentro de 60 s");

b.fluxo("CACHE DE CPFs · a aba mudou de lugar");
sa.insertRowBefore(2); sa.getRange(2, 1, 1, 4).setValues([["0", "NOVO NO TOPO", "00000000191", "ESCOLA DO TOPO"]]);
novaExecucao();
b.igual(g.voucherEscolaNomeNoCadastro_("52998224725"), "COLEGIO ALFA", "linha inserida no topo: continua a escola CERTA (cache descartado e refeito)");
novaExecucao();
b.igual(g.voucherEscolaNomeNoCadastro_("00000000191"), "ESCOLA DO TOPO", "e o CPF novo do topo é achado");

b.fluxo("CACHE DE CPFs · CPF novo depois de 60 s");
sa.appendRow(["9004", "PAI QUATRO", "74589012349", "COLEGIO DELTA"]);
novaExecucao(); lidas.Associados = 0;
b.igual(g.voucherEscolaNomeNoCadastro_("74589012349"), "", "dentro de 60 s do cache: ainda não aparece (limite declarado)");
const meta = JSON.parse(cache().get("vescn_meta")); meta.em = Date.now() - 120000; cache().put("vescn_meta", JSON.stringify(meta), 600);
novaExecucao();
b.igual(g.voucherEscolaNomeNoCadastro_("74589012349"), "COLEGIO DELTA", "com o cache de mais de 60 s: relê e aparece");

b.fluxo("CACHE DE CPFs · falha do cache");
const orig = g.CacheService.getScriptCache;
g.CacheService.getScriptCache = function () { throw new Error("cache indisponível"); };
novaExecucao();
b.igual(g.voucherEscolaNomeNoCadastro_("39053344705"), "COLEGIO GAMA", "sem cache: cai no corpo original e responde igual");
g.CacheService.getScriptCache = orig;
b.resumo(); process.exit(process.exitCode || 0);
