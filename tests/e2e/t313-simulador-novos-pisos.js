/**
 * NEGOCIAÇÃO COLETIVA · SIMULADOR DE NOVOS PISOS SALARIAIS (30/11/2026).
 * Prova (emulador + jsdom): os 35 enquadramentos conferidos VALOR POR VALOR contra o trecho da cláusula TERCEIRA da CCT 2026/2027 (ES000256/2026) guardado em
 * tests/fixtures; as contagens por alínea; o cálculo (o exemplo do usuário: INPC 4,4% + ganho real 5% = 9,62% com piso mínimo de R$ 2.000); a prioridade linha → grupo → geral;
 * R$ na linha vira %; arredondamento antes da diferença; redução destacada; gratificação D2; cenários (salvar, listar, sobrescrever, excluir sem apagar) e o acesso por módulo;
 * a tela (computador): 35 linhas, digitar atualiza, filtros, ordem, salvar/comparar, CSV, e a cópia do cálculo da tela dando o MESMO resultado do servidor.
 * NÃO PROVA: o visual real, a impressão e o celular (jsdom não aplica CSS) — ver as capturas; e NÃO PROVA que não houve aditivo posterior a 16/06/2026 (Mediador não acessível daqui).
 */
const fs = require("fs"), path = require("path");
const b = require("./base");
const dom = require("./dom");
const { g } = b.subir({});
b.seedUsuarios(g);
const ADM = b.logar(g, "wanderson");
const FIN = b.logar(g, "rogerio");   // financeiro + rh — não tem o módulo negociacao
const CCT = fs.readFileSync(path.join(__dirname, "..", "fixtures", "cct-2026-2027-clausula-terceira.txt"), "utf8");

b.fluxo("SIMULADOR DE PISOS · base de 35 enquadramentos");
b.passo("1. A base tem 35 linhas, cada valor está escrito na CCT e na alínea/inciso certos");
const BASE = g.NEGPISO_BASE;
b.igual(BASE.length, 35, "35 enquadramentos (alíneas A a Q, todos os incisos)");
const semAncora = BASE.filter((l) => CCT.indexOf("R$ " + l.ancora) === -1);
b.ok(semAncora.length === 0, "todo valor aparece no trecho da CCT", semAncora.map((l) => l.id + " " + l.ancora).join(" | "));
const numerico = BASE.filter((l) => Number(l.ancora.replace(/\./g, "").replace(",", ".")) !== l.valor);
b.ok(numerico.length === 0, "o número da tabela é o do texto (sem erro de vírgula)", numerico.map((l) => l.id).join(","));
const porGrupo = {}; BASE.forEach((l) => { porGrupo[l.grupo] = (porGrupo[l.grupo] || 0) + 1; });
b.igual(JSON.stringify(porGrupo), JSON.stringify({ A: 4, B: 1, C: 3, D: 4, E: 2, F: 2, G: 1, H: 1, I: 4, J: 1, K: 1, L: 1, M: 1, N: 1, O: 1, P: 1, Q: 6 }), "contagem por alínea igual à do instrumento");
b.igual(new Set(BASE.map((l) => l.id)).size, 35, "nenhum id repetido (linhas de valor igual NÃO foram fundidas)");
b.ok(BASE.filter((l) => l.valor === 4796.42).length === 2 && BASE.filter((l) => l.valor === 3721.87).length === 2 && BASE.filter((l) => l.valor === 2175.89).length === 2, "A.I/A.II, E.I/E.II e F.I/F.II (valores iguais) continuam linhas separadas");
b.ok(BASE.some((l) => l.id === "I.II" && l.valor === 1849.33), "I.II (R$ 1.849,33) está na base — o resumo de CCTCore.gs não tinha");
b.ok(BASE.filter((l) => l.conferir).map((l) => l.id).join(",") === "G.I,I.I", "só G.I e I.I (jornada em horas diárias) levam 'conferir'");
b.ok(CCT.indexOf("ES000256/2026") > -1 && g.NEGPISO_CCT.registro === "ES000256/2026", "a base aponta para o registro ES000256/2026");

b.fluxo("SIMULADOR DE PISOS · cálculo");
const calc = (p) => g.negpiso_calcular_(p);
const L = (r, id) => r.linhas.filter((x) => x.id === id)[0];
b.passo("2. O exemplo do usuário: INPC 4,4% + ganho real 5% = 9,62%, piso mínimo R$ 2.000");
const ex = calc({ inpc: "4,4", ganhoReal: "5", pisoMinimo: "2000" });
b.igual(ex.geralPct, 9.62, "reajuste geral acumulado 9,62%");
const esperado = { "K.I": [2000, 19.03], "P.I": [2000, 13.6], "M.I": [2000, 13.45], "L.I": [2000, 13.29], "O.I": [2000, 13.11], J: [2000, 12.66], "N.I": [2000, 11.35], "Q.VI": [2018.25, 9.62], "Q.V": [2231.29, 9.62], "F.I": [2385.21, 9.62] };
Object.keys(esperado).forEach((id) => { const r = L(ex, id); b.ok(r.proposto === esperado[id][0] && r.aumentoPct === esperado[id][1], id + ": R$ " + esperado[id][0] + " / " + esperado[id][1] + "%", JSON.stringify(r)); });
b.ok(L(ex, "N.I").subiuAoMinimo && !L(ex, "Q.VI").subiuAoMinimo, "quem subiu ao piso mínimo é marcado; quem já passava, não");
b.ok(ex.linhas.length === 35 && L(ex, "A.IV").proposto === 7992.7, "o reajuste vale sobre as 35 linhas (A.IV: 7.291,28 → 7.992,70)", String(L(ex, "A.IV").proposto));

b.passo("3. Tudo zerado: a proposta é o piso vigente");
const zero = calc({});
b.ok(zero.linhas.every((r) => r.proposto === r.vigente && r.aumentoReais === 0 && !r.reducao && !r.subiuAoMinimo), "nada muda e nada é marcado");

b.passo("4. Prioridade: linha (R$ > %) → grupo → geral");
const pr = calc({ inpc: 3, ganhoReal: 0, grupos: { A: 6 }, linhas: { "A.II": { pct: 10 }, "A.III": { valor: 4500 }, "A.IV": { pct: 10, valor: 7000 } } });
b.igual(L(pr, "A.I").origem, "grupo", "A.I segue o grupo A");
b.igual(L(pr, "A.I").proposto, 5084.21, "A.I: 4.796,42 × 1,06 = 5.084,21");
b.igual(L(pr, "A.II").origem, "linha-pct", "A.II: o % da linha vence o do grupo");
b.igual(L(pr, "A.II").proposto, 5276.06, "A.II: 4.796,42 × 1,10 = 5.276,06");
b.ok(L(pr, "A.III").origem === "linha-valor" && L(pr, "A.III").proposto === 4500 && L(pr, "A.III").aumentoPct === 7.04, "A.III: valor em R$ → % calculado sobre o vigente (7,04%)", JSON.stringify(L(pr, "A.III")));
b.ok(L(pr, "A.IV").origem === "linha-valor" && L(pr, "A.IV").proposto === 7000, "R$ na linha vale mais que % na mesma linha");
b.igual(L(pr, "B").origem, "geral", "B (sem grupo nem linha) usa o reajuste geral");
b.igual(L(pr, "B").proposto, 7444.87, "B: 7.228,03 × 1,03 = 7.444,87");

b.passo("5. Redução destacada; arredondamento em centavos antes da diferença; piso mínimo × valor digitado");
b.ok(L(pr, "A.IV").reducao && L(pr, "A.IV").aumentoReais === -291.28 && L(pr, "A.IV").aumentoPct === -3.99, "A.IV: R$ 7.000 < 7.291,28 → redução de −291,28 (−3,99%)", JSON.stringify(L(pr, "A.IV")));
const arr = calc({ linhas: { "K.I": { valor: "1.700,555" } } });
b.ok(L(arr, "K.I").proposto === 1700.56 && L(arr, "K.I").aumentoReais === 20.25, "1.700,555 → 1.700,56 e a diferença sai de 1.680,31 → 20,25 (arredonda antes)", JSON.stringify(L(arr, "K.I")));
const mi = calc({ inpc: 0, pisoMinimo: 1900, linhas: { "K.I": { valor: 1800 } } });
b.ok(L(mi, "K.I").proposto === 1800 && L(mi, "K.I").abaixoDoMinimo && !L(mi, "K.I").subiuAoMinimo, "valor digitado abaixo do piso mínimo prevalece e ganha aviso (não é corrigido em silêncio)");
b.ok(L(mi, "P.I").proposto === 1900 && L(mi, "P.I").subiuAoMinimo, "linha automática abaixo do mínimo sobe a ele");

b.passo("6. Coordenador Chefe de Turno: gratificação mínima de 15% sobre os pisos D, à parte");
const g1 = calc({ inpc: 5 });
b.ok(g1.gratificacaoD2.length === 4 && g1.gratificacaoD2.map((x) => x.id).join(",") === "D.I,D.II,D.III,D.IV", "uma gratificação para cada piso D");
b.ok(g1.gratificacaoD2[0].vigente === 369.66 && g1.gratificacaoD2[0].proposta === 388.15 && g1.gratificacaoD2[0].totalProposto === 2975.79, "D.I: 15% de 2.464,42 = 369,66; sobre o proposto 2.587,64 = 388,15", JSON.stringify(g1.gratificacaoD2[0]));
b.ok(L(g1, "D.I").proposto === 2587.64, "e a gratificação não entra no piso D.I proposto");

b.passo("7. Entradas ruins não derrubam o cálculo");
const ruim = calc({ inpc: "abc", ganhoReal: "", pisoMinimo: "x", grupos: { A: "" }, linhas: { "A.I": { pct: "zzz" } } });
b.ok(ruim.linhas.every((r) => r.proposto === r.vigente), "texto inválido vale como vazio");

b.fluxo("SIMULADOR DE PISOS · endpoint, acesso e cenários");
b.passo("8. Acesso: só quem tem o módulo negociacao");
let negou = ""; try { g.negpisoApi("base", {}, FIN); } catch (e) { negou = String(e.message || e); }
b.ok(/não tem acesso ao módulo/i.test(negou), "usuário sem o módulo é barrado", negou);
let semSessao = ""; try { g.negpisoApi("base", {}, ""); } catch (e) { semSessao = String(e.message || e); }
b.ok(/Sess/i.test(semSessao), "sem sessão, nada é devolvido", semSessao);
const base = g.negpisoApi("base", {}, ADM);
b.ok(base.ok && base.linhas.length === 35 && base.grupos.length === 17 && base.cct.registro === "ES000256/2026", "administrador recebe 35 linhas, 17 grupos e a versão da CCT");

b.passo("9. Cenários: salvar, listar, sobrescrever, excluir (só marca)");
const dados = { nome: "Proposta inicial", inpc: "4,4", ganhoReal: "5", pisoMinimo: "2000", grupos: { A: "6", ZZ: "9" }, linhas: { "A.II": { valor: "5200" }, "XX.1": { pct: 5 } } };
const s1 = g.negpisoApi("salvar", dados, ADM);
b.ok(s1.ok && s1.resultado.id && !s1.resultado.atualizado, "salva o cenário", JSON.stringify(s1));
const l1 = g.negpisoApi("listar", {}, ADM).cenarios;
b.ok(l1.length === 1 && l1[0].nome === "Proposta inicial" && l1[0].cctRegistro === "ES000256/2026" && l1[0].inpc === 4.4 && l1[0].pisoMinimo === 2000, "volta na lista, vinculado à CCT ES000256/2026", JSON.stringify(l1[0]));
b.ok(JSON.stringify(l1[0].grupos) === '{"A":6}' && JSON.stringify(l1[0].linhas) === '{"A.II":{"valor":5200}}', "grupo e linha inexistentes são descartados");
const rec = calc({ inpc: l1[0].inpc, ganhoReal: l1[0].ganhoReal, pisoMinimo: l1[0].pisoMinimo, grupos: l1[0].grupos, linhas: l1[0].linhas });
b.ok(L(rec, "A.II").proposto === 5200 && L(rec, "A.I").proposto === 5084.21, "o cenário salvo recalcula igual");
const s2 = g.negpisoApi("salvar", { ...dados, inpc: "3" }, ADM);
b.ok(!s2.ok && s2.jaExiste, "mesmo nome pede confirmação para sobrescrever", JSON.stringify(s2));
const s3 = g.negpisoApi("salvar", { ...dados, inpc: "3", sobrescrever: true }, ADM);
b.ok(s3.ok && s3.resultado.atualizado && g.negpisoApi("listar", {}, ADM).cenarios[0].inpc === 3, "sobrescrever atualiza o mesmo cenário");
g.negpisoApi("salvar", { nome: "Alternativa para negociação", inpc: 2, ganhoReal: 3 }, ADM);
b.igual(g.negpisoApi("listar", {}, ADM).cenarios.length, 2, "dois cenários nomeados");
b.ok(!g.negpisoApi("salvar", { nome: "  " }, ADM).ok, "sem nome não salva");
b.ok(!g.negpisoApi("salvar", { nome: "x", inpc: 500 }, ADM).ok, "INPC fora do intervalo não salva");
const idEx = g.negpisoApi("listar", {}, ADM).cenarios[1].id;
b.ok(g.negpisoApi("excluir", { id: idEx }, ADM).ok, "excluir");
b.igual(g.negpisoApi("listar", {}, ADM).cenarios.length, 1, "sai da lista");
const sh = g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName("Negociacao_Cenarios");
b.ok(sh.getLastRow() === 3 && String(sh.getRange(3, 14).getValue()) !== "", "mas a linha continua na planilha, só marcada (nada é apagado)");
b.ok(!g.negpisoApi("nada", {}, ADM).ok, "ação desconhecida é recusada");

b.fluxo("SIMULADOR DE PISOS · é submódulo de Negociação Coletiva (30/11/2026)");
b.passo("9b. Menu, seção e inicialização no index.html; a página da CCT não leva mais o simulador");
const idx = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8");
const adm = fs.readFileSync(path.join(__dirname, "..", "..", "NegociacaoAdmin.html"), "utf8");
b.ok(/data-mod="negociacao" data-acordeao="negociacaoSubMenuSidebar"/.test(idx) && /data-subs="negociacao,negociacaoSimulador"/.test(idx), "Negociação Coletiva abre uma lista de submódulos (acordeão)");
b.ok(/data-sub-mod="negociacao" onclick="spIr\('negociacao',null\)">📖 Convenção \(CCT\)/.test(idx) && /data-sub-mod="negociacaoSimulador" onclick="spIr\('negociacaoSimulador',null\)">🧮 Simulador de pisos/.test(idx), "dois submódulos no menu: Convenção (CCT) e Simulador de pisos");
b.ok(/negociacaoSimulador:\["mNegociacaoSimulador",/.test(idx) && /id="mNegociacaoSimulador" class="spM"[^>]*>\s*<\?!= include\('NegociacaoSimuladorPisos'\); \?>/.test(idx), "o simulador tem tela própria (seção registrada no MODS)");
b.ok(/if\(mod==="negociacaoSimulador"\)\{\s*setTimeout\(function\(\)\{ callFn\("negpisoIniciar"\);/.test(idx), "abrir o submódulo inicia o simulador");
b.ok(adm.indexOf("NegociacaoSimuladorPisos") === -1 && adm.indexOf("negpiso") === -1 && adm.indexOf('id="negPiso"') === -1, "a página da CCT (NegociacaoAdmin) não tem mais nada do simulador");
b.ok((idx.match(/include\('NegociacaoSimuladorPisos'\)/g) || []).length === 1, "o simulador é incluído uma única vez (um id negPiso só)");

if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
(async function () {
  b.fluxo("SIMULADOR DE PISOS · tela (computador)");
  const t = dom.montar(g, ["NegociacaoSimuladorPisos.html"], { token: ADM });
  const doc = t.doc, win = t.win, el = (id) => doc.getElementById(id);
  const digitar = (e, v) => { e.value = v; e.dispatchEvent(new win.Event("input", { bubbles: true })); };
  win.negpisoIniciar(); await t.assentar(60);
  const txt = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : "");
  const linhasTela = () => Array.from(doc.querySelectorAll("#negpCorpo tr.np-l"));
  const lin = (id) => doc.querySelector('#negpCorpo tr.np-l[data-id="' + id + '"]');

  b.passo("10. Abre com 35 linhas e tudo zerado (o 4,4% / 5% / 2.000 do exemplo NÃO são padrão)");
  b.igual(linhasTela().length, 35, "35 enquadramentos na tela");
  b.ok(el("negpInpcN").value === "" && el("negpGanhoN").value === "" && el("negpPisoMin").value === "", "INPC, ganho real e piso mínimo começam vazios");
  b.igual(txt(el("negpGeral")), "0,00 %", "reajuste acumulado 0,00 %");
  b.ok(/SIMULAÇÃO PARA NEGOCIAÇÃO COLETIVA/.test(txt(el("negpAviso"))) && /ES000256\/2026/.test(txt(el("negpAviso"))), "aviso 'simulação' e a versão da CCT à vista");
  b.ok(/R\$\s*4\.796,42/.test(txt(lin("A.I").children[2])) && /R\$\s*4\.796,42/.test(txt(lin("A.II").children[2])), "A.I e A.II aparecem separadas, cada uma com o piso vigente");

  b.passo("11. Digitar atualiza na hora, sem recriar os campos");
  const campoPct = lin("A.I").querySelector('[data-k="pct"]');
  digitar(el("negpInpcN"), "4,4"); digitar(el("negpGanhoN"), "5"); digitar(el("negpPisoMin"), "2000");
  b.igual(txt(el("negpGeral")), "9,62 %", "reajuste geral acumulado 9,62 %");
  b.ok(/R\$\s*2\.000,00/.test(txt(lin("K.I").querySelector(".np-prop"))) && /19,03 %/.test(txt(lin("K.I").querySelector(".np-dp"))), "Pessoal de apoio: R$ 2.000,00 / 19,03 %", txt(lin("K.I").querySelector(".np-prop")));
  b.ok(/sobe ao piso mínimo/.test(txt(lin("K.I").querySelector(".np-prop"))), "marca 'sobe ao piso mínimo'");
  b.ok(/R\$\s*2\.385,21/.test(txt(lin("F.I").querySelector(".np-prop"))), "Administrativo geral: R$ 2.385,21");
  b.ok(lin("A.I").querySelector('[data-k="pct"]') === campoPct, "os campos da linha não foram recriados");
  digitar(el("negpInpcN"), ""); digitar(el("negpGanhoN"), ""); digitar(el("negpPisoMin"), "");

  b.passo("12. Ajuste por grupo e por linha (% e R$)");
  digitar(doc.querySelector('#negpCorpo input[data-g="A"]'), "6");
  b.ok(/R\$\s*5\.084,21/.test(txt(lin("A.I").querySelector(".np-prop"))), "grupo A +6%: A.I vira 5.084,21");
  digitar(lin("A.II").querySelector('[data-k="valor"]'), "5200");
  b.ok(/R\$\s*5\.200,00/.test(txt(lin("A.II").querySelector(".np-prop"))) && /8,41 %/.test(txt(lin("A.II").querySelector(".np-dp"))), "R$ 5.200 na linha: 8,41 % calculado sobre o vigente");
  digitar(lin("A.II").querySelector('[data-k="pct"]'), "10");
  b.ok(lin("A.II").querySelector('[data-k="valor"]').value === "" && /R\$\s*5\.276,06/.test(txt(lin("A.II").querySelector(".np-prop"))), "digitar % na linha limpa o R$ dela");
  digitar(lin("A.IV").querySelector('[data-k="valor"]'), "7000");
  b.ok(lin("A.IV").classList.contains("np-red") && /redução/.test(txt(lin("A.IV").querySelector(".np-prop"))) && /−/.test(txt(lin("A.IV").querySelector(".np-dr"))), "valor abaixo do vigente: linha destacada, 'redução' e diferença negativa");
  b.ok(/Coordenador Chefe de Turno/.test(txt(el("negpD2"))) && /15%/.test(txt(el("negpD2"))), "a gratificação do Coordenador Chefe de Turno aparece à parte, junto do grupo D");

  b.passo("13. A cópia do cálculo da tela dá o MESMO resultado do servidor");
  const cenarios = [
    { inpc: 4.4, ganhoReal: 5, pisoMinimo: 2000, grupos: {}, linhas: {} },
    { inpc: 3.1, ganhoReal: 0, pisoMinimo: 0, grupos: { A: 6, K: -2 }, linhas: { "A.II": { pct: 10 }, "K.I": { valor: 1700.555 }, "P.I": { valor: 1500 } } },
    { inpc: 7.77, ganhoReal: 1.33, pisoMinimo: 1999.99, grupos: { Q: 2.5 }, linhas: { "Q.I": { valor: 3000 } } },
    { inpc: 0, ganhoReal: 0, pisoMinimo: 2500, grupos: { D: 12.5 }, linhas: {} }
  ];
  let iguais = true, qual = "";
  cenarios.forEach((c, i) => { const a = JSON.stringify(win.negpisoCalcular(c)), s = JSON.stringify(calc(c)); if (a !== s) { iguais = false; qual = String(i); } });
  b.ok(iguais, "4 cenários de teste: servidor e tela concordam em tudo (incluindo gratificação)", qual);

  b.passo("14. Filtros e ordem");
  el("negpFGrupo").value = "D"; el("negpFGrupo").dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(10);
  b.igual(linhasTela().length, 4, "grupo D: 4 linhas");
  el("negpFGrupo").value = ""; el("negpFSeg").value = "Informática"; el("negpFSeg").dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(10);
  b.igual(linhasTela().length, 4, "segmento Informática: 4 linhas");
  el("negpFSeg").value = ""; digitar(el("negpFBusca"), "cozinheira"); await t.assentar(10);
  b.igual(linhasTela().length, 1, "função 'cozinheira': 1 linha");
  digitar(el("negpFBusca"), "");
  el("negpOrdem").value = "menor"; el("negpOrdem").dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(10);
  b.ok(linhasTela()[0].getAttribute("data-id") === "K.I" && linhasTela().length === 35, "menor piso primeiro: Pessoal de apoio (1.680,31) no topo, ainda 35 linhas");
  el("negpOrdem").value = ""; el("negpOrdem").dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(10);

  b.passo("15. Salvar, abrir e comparar cenários");
  digitar(el("negpNome"), "Alternativa para negociação"); digitar(el("negpInpcN"), "3"); digitar(el("negpGanhoN"), "2");
  el("negpSalvar").click(); await t.assentar(40);
  b.ok(Array.from(el("negpCenarioSel").options).some((o) => /Alternativa para negociação/.test(o.textContent)), "o cenário salvo aparece na lista");
  el("negpCenarioSel").value = ""; el("negpCenarioSel").dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(10);
  b.ok(el("negpInpcN").value === "" && el("negpNome").value === "", "'novo' limpa a tela");
  const idAlt = Array.from(el("negpCenarioSel").options).filter((o) => /Alternativa/.test(o.textContent))[0].value;
  el("negpCenarioSel").value = idAlt; el("negpCenarioSel").dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(10);
  b.ok(el("negpInpcN").value === "3" && el("negpGanhoN").value === "2" && /5,06 %/.test(txt(el("negpGeral"))) && /ES000256\/2026/.test(txt(el("negpSub"))), "abrir o cenário traz INPC 3, ganho real 2 (5,06%) e a CCT vinculada");
  el("negpComparar").click(); await t.assentar(10);
  const cmpTab = el("negpCmpTab");
  b.ok(!!cmpTab && cmpTab.querySelectorAll("tbody tr").length === 35, "comparar: 35 linhas lado a lado com o vigente");

  b.passo("16. CSV e impressão levam o aviso de simulação");
  const csv = win.negpisoCsvTexto();
  b.ok(/SIMULAÇÃO PARA NEGOCIAÇÃO COLETIVA/.test(csv) && /ES000256\/2026/.test(csv) && csv.split("\r\n").length >= 6 + 35, "CSV com cabeçalho de simulação, CCT e as 35 linhas");
  b.ok(/;"?4\.?796,42/.test(csv.replace(/"/g, "")) || /4796,42/.test(csv), "valores em reais no formato brasileiro");
  b.resumo(); process.exit(process.exitCode || 0);
})();
