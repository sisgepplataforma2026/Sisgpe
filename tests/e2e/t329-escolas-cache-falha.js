/**
 * BUSCA DE ESCOLA · LEITURA DO CACHE FALHANDO (03/12/2026). Sintoma real em produção: "Nova solicitação de bolsa" sem sugestões de escola.
 * Quando CacheService.getAll falha (INTERNAL do Google), listarEscolasCadastro_interno_ caía no catch externo e devolvia [] sem avisar.
 * Agora o erro do cache é registrado e a função lê a planilha. Este teste derruba a leitura do cache e exige que a busca ainda ache a escola.
 */
const b = require("./base");
const { g } = b.subir({}); b.seedUsuarios(g); const T = b.logar(g, "wanderson"); g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const se = ss.getSheetByName("Escolas") || ss.insertSheet("Escolas"); se.clear();
se.getRange(1,1,1,7).setValues([["EscolaID","Escola (Razão Social)","NOME_FANTASIA","CNPJ","E-mail (principal)","Cidade","UF"]]);
se.getRange(2,1,2,7).setValues([["E1","COLEGIO MODELO LTDA","Colégio Modelo","12345678000190","a@a.com","Vitória","ES"],["E2","COLEGIO BATISTA DE ARACRUZ","Batista","98765432000110","b@b.com","Aracruz","ES"]]);
const nomes = (r) => (r.escolas || []).map(e => e.nome).sort().join(" | ");
b.fluxo("BUSCA DE ESCOLA · cache de leitura falhando");
g.invalidarCacheEscolas_();
b.ok(nomes(g.voucherBuscarEscola("colegio", T)) === "COLEGIO BATISTA DE ARACRUZ | COLEGIO MODELO LTDA", "cache normal: acha as duas escolas");
g.cacheEscolasLerFatias_ = function () { throw new Error("Código do erro: INTERNAL."); };
const r = g.voucherBuscarEscola("colegio", T);
b.ok(nomes(r) === "COLEGIO BATISTA DE ARACRUZ | COLEGIO MODELO LTDA", "cache falhando (INTERNAL): a busca ainda acha as duas escolas, lendo a planilha", nomes(r) || "(vazio)");
b.resumo(); process.exit(process.exitCode || 0);
