/**
 * CANHOTOS DA URNA — A PLANILHA VEM DO DRIVE + CANHOTOS EM BRANCO (15/12/2026)
 *
 * Usuário: "ao invés de eu anexar a planilha dentro do SISGEP, ele já busca lá no Drive a planilha
 * atualizada"; "repetido não pode ir para canhoto"; "preciso de vários canhotos em branco ... que eu
 * consiga escrever com caneta"; "a numeração é continuação". Desenho aprovado ("Pode implementar").
 *
 * O QUE ESTE TESTE GUARDA
 *   1. servidor (CompassoCanhotosDrive.gs): lê a planilha padrão sem anexo; linha sem data e hora vai
 *      para o FIM, na ordem da planilha (e o cabeçalho colado no meio não vira inscrição); repetido por
 *      CPF ou nome continua fora; "novos desde a última leitura"; trocar planilha recusa link ruim;
 *      sem o módulo Eventos, não lê; a planilha não é gravada.
 *   2. tela: lê sozinha ao abrir a seção (e não com a seção escondida); ④ canhotos em branco numerados
 *      em continuação (o início acompanha a lista, e a pessoa pode mudar); "Gerar só os em branco";
 *      Nome e Escola na coluna da esquerda.
 *
 * NÃO TESTADO (REGRA Nº -1): a leitura real da planilha pelo Apps Script (aqui compassoImp_abrir_ e o
 * DriveApp são injetados) e a aparência impressa.
 */
const b = require("./base");
const dom = require("./dom");

const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
const TOKEN_SEM = b.logar(g, "joscimar");

const CAB = ["Carimbo de data/hora", "E-mail do associado(a):", "Nome completo do associado(a):",
  "CPF (Cadastro de Pessoa Física):", "Escola / Instituição onde trabalha:", "Cidade onde trabalha:",
  "Telefone (WhatsApp) do associado(a):", "TERMO DE COMPROMISSO DIGITAL"];
const SIM = "✅ Sim, li, compreendi e concordo.";
const d = (dia, h) => new Date(2026, 9, dia, h, 0, 0);
const L = (data, nome, cpf, escola) => [data, "x@x.com", nome, cpf, escola, "Vitória", "27999990000", SIM];

/* Como a planilha real: em ordem A–Z, com inscrições digitadas à mão (sem data) no meio e no fim. */
const GRID = [CAB,
  L(d(5, 10), "Ana Clara", "111.111.111-11", "Escola A"),
  L("", "Beatriz Mão", "121.111.111-11", "Escola B"),          /* sem data, no meio */
  L(d(1, 9), "Caio Lopes", "222.222.222-22", "Escola C"),
  L(d(3, 9), "Ana Clara", "333.333.333-33", "Escola A"),       /* mesmo nome: fica fora */
  L(d(4, 9), "Davi Reis", "222.222.222-22", "Escola D"),       /* mesmo CPF: fica fora */
  CAB.slice(),                                                 /* cabeçalho colado */
  L(" ", "Zeca Final", "131.111.111-11", "Escola Z"),          /* sem data (só espaço), no fim */
  L("/", "Yara Fim", "141.111.111-11", "Escola Y")             /* sem data ("/"), no fim */
];

let abriu = null, gravou = false;
g.compassoImp_abrir_ = (origem, aba) => { abriu = origem; return { grid: GRID, nomeAba: "Respostas ao formulário 1", abas: ["Respostas ao formulário 1"] }; };
g.DriveApp = { getFileById: (id) => ({ getName: () => "Festa (respostas)", getLastUpdated: () => new Date(2026, 11, 15, 9, 30) }) };
const ssOrig = g.SpreadsheetApp;

b.fluxo("CANHOTOS — a planilha do Drive, no servidor");
b.passo("1. lê a planilha padrão sem anexo");
b.bloqueia(() => g.compassoCanhotos_lerDrive(TOKEN_SEM), "sem o módulo Eventos, não lê");
const r = g.compassoCanhotos_lerDrive(TOKEN);
b.ok(r && r.ok, "leu", r && r.erro);
b.igual(abriu && abriu.url, "1UdsJBtcReWgotFFjw0Lp4dTho9MoUsM_W1dL85i2PeQ", "abre a planilha das ~610 inscrições (a padrão)");
const nums = r.participantes.map(p => p.numero + " " + p.nome).join(" | ");
b.igual(nums, "0001 CAIO LOPES | 0002 ANA CLARA | 0003 BEATRIZ MÃO | 0004 ZECA FINAL | 0005 YARA FIM",
  "pelo formulário por data; os sem data no FIM, na ordem da planilha; repetidos fora");
b.ok(!/DAVI REIS/.test(nums) && (nums.match(/ANA CLARA/g) || []).length === 1, "repetido (CPF ou nome) não vai para o canhoto — só um");
const av = r.avisos.find(a => a.tipo === "sem_data");
b.ok(av && av.itens.length === 3 && av.itens.map(i => i.nome).join(",") === "BEATRIZ MÃO,ZECA FINAL,YARA FIM",
  "aviso diz quem estava sem data (e o cabeçalho colado não entra)", av && JSON.stringify(av.itens));
b.ok(r.avisos.some(a => a.tipo === "repetido"), "o repetido continua virando aviso");
b.igual(GRID[2][0], "", "a planilha lida não é alterada (a data entra só na cópia)");
b.ok(r.planilha && r.planilha.nome === "Festa (respostas)" && /15\/12\/2026 às 09:30/.test(r.planilha.alteradaEm), "diz o nome e quando foi alterada no Drive");
b.igual(r.novos, null, "primeira leitura: não fala em novos");
b.ok(!/111\.111|@x\.com|27999990000/.test(JSON.stringify(r)), "CPF, e-mail e telefone não saem para a tela");

b.passo("2. inscrições novas desde a última leitura");
GRID.push(L(d(20, 9), "Nina Nova", "151.111.111-11", "Escola N"));
const r2 = g.compassoCanhotos_lerDrive(TOKEN);
b.ok(r2.novos && r2.novos.quantos === 1, "avisa 1 inscrição nova", JSON.stringify(r2.novos));
b.igual(r2.participantes.filter(p => p.nome === "CAIO LOPES")[0].numero, "0001", "quem já estava com data mantém o número");
b.igual(r2.participantes.length, 6, "agora 6");

b.passo("3. trocar planilha");
b.bloqueia(() => g.compassoCanhotos_trocarPlanilha("https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit", TOKEN_SEM), "sem o módulo, não troca");
const rr = g.compassoCanhotos_trocarPlanilha("isto não é link", TOKEN);
b.ok(rr && rr.ok === false, "link que não é de planilha é recusado", JSON.stringify(rr));
g.SpreadsheetApp = Object.assign(Object.create(ssOrig), { openById: () => { throw new Error("sem permissão"); } });
const rp = g.compassoCanhotos_trocarPlanilha("https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit", TOKEN);
b.ok(rp && rp.ok === false && /não consegue abrir/.test(rp.erro), "planilha que a conta não abre é recusada e a padrão continua");
b.igual(g.PropertiesService.getScriptProperties().getProperty("CANHOTOS_PLANILHA_ID"), null, "nada foi guardado");
g.SpreadsheetApp = Object.assign(Object.create(ssOrig), { openById: () => ({}) });
const rt = g.compassoCanhotos_trocarPlanilha("https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit", TOKEN);
b.ok(rt.ok && abriu.url === "1AbCdEfGhIjKlMnOpQrStUvWxYz", "com acesso, guarda e já lê a nova");
g.SpreadsheetApp = ssOrig;
g.PropertiesService.getScriptProperties().deleteProperty("CANHOTOS_PLANILHA_ID");
GRID.pop();

b.fluxo("CANHOTOS — a tela");
if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); }
else (async function () {
  const muitos = [CAB];
  for (let i = 0; i < 60; i++) muitos.push(L(d(1 + (i % 28), 8), "ABCDEFGHIJKLMNOPRSTVZ"[i % 21] + "essoa " + "abcdefghij"[i % 10] + "abcdefghij"[Math.floor(i / 10)] + "son", String(10000000000 + i), "Escola " + (i % 5)));
  g.compassoImp_abrir_ = () => ({ grid: muitos, nomeAba: "Respostas", abas: ["Respostas"] });

  b.passo("4. seção escondida: não lê; ao aparecer, lê sozinha");
  const html = require("fs").readFileSync(require("path").join(dom.RAIZ, "CompassoCanhotos.html"), "utf8");
  const t = dom.montar(g, ["CompassoCanhotos.html"], { token: TOKEN,
    envolver: s => '<div class="ev-conteudo" id="conteudo-canhotos" hidden>' + s + '</div>' });
  const janelas = [];
  t.win.open = function () { const j = { html: "", document: { write(s) { j.html += s; }, open() { j.html = ""; }, close() {} }, close() {} }; janelas.push(j); return j; };
  await t.assentar(60);
  const lidas = () => t.chamadas.filter(c => c.fn === "compassoCanhotos_lerDrive").length;
  const sec = t.doc.getElementById("conteudo-canhotos");
  if (!sec) { b.ok(false, "o dom.montar não aceitou envolver a tela — ajustar o teste"); b.resumo(); return; }
  b.igual(lidas(), 0, "com a seção escondida, não lê");
  sec.hidden = false;
  await t.assentar(150);
  b.igual(lidas(), 1, "ao abrir a seção, lê a planilha do Drive sozinha");
  b.igual(t.texto("#canhTotal"), "60", "60 para a urna");
  b.ok(/Festa \(respostas\)/.test(t.texto("#canhDriveNome")), "mostra o nome da planilha");
  sec.hidden = true; await t.assentar(20); sec.hidden = false; await t.assentar(60);
  b.igual(lidas(), 1, "abrir de novo logo em seguida não relê (menos de 1 min)");
  t.clicar("#canhBtAtualizar"); await t.assentar(120);
  b.igual(lidas(), 2, "↻ Atualizar agora relê");

  b.passo("4b. seção já visível ao carregar: lê do mesmo jeito");
  const t2 = dom.montar(g, ["CompassoCanhotos.html"], { token: TOKEN,
    envolver: s => '<div class="ev-conteudo" id="conteudo-canhotos">' + s + '</div>' });
  await t2.assentar(150);
  b.igual(t2.chamadas.filter(c => c.fn === "compassoCanhotos_lerDrive").length, 1, "a seção aberta desde o início também lê sozinha");
  b.ok(/#compassoCanhotos \[hidden\]\{display:none!important\}/.test(html), "o que está escondido (caixa do link, novos, anexo) não aparece por causa do display do CSS");

  b.passo("5. ④ canhotos em branco, numeração em continuação");
  b.ok(!t.doc.getElementById("canhEtapaBranco").classList.contains("off"), "a etapa ④ aparece com a lista lida");
  b.igual(t.doc.getElementById("canhBrIni").value, "61", "começa do 61 (o último inscrito é o 60)");
  b.ok(/Sem número/.test(t.texto("#canhBrNota")) && !/0061/.test(t.texto("#canhBrNota")), "a nota diz que sai sem número (16/12/2026)", t.texto("#canhBrNota"));
  t.digitar("#canhBrQtd", "6");
  t.clicar("#canhBtBranco"); await t.assentar(120);
  const doc = (janelas[janelas.length - 1] || {}).html || "";
  const brancas = doc.match(/<section class="folha branco">[\s\S]*?<\/section>/g) || [];
  const ns = brancas.map(f => (f.match(/class="canh-arte cv-c"/g) || []).length).reduce((x, y) => x + y, 0);
  b.igual(ns, 6, "\"Gerar só os em branco\": 6 canhotos");
  b.ok(brancas.every(f => !/<td class="n">/.test(f)), "e sem número (16/12/2026)");
  b.igual((doc.match(/<section class="folha">/g) || []).length, 0, "e só eles (nenhuma folha de faixa)");
  b.ok(brancas.every(f => /Nome:<\/span><i/.test(f) && /Escola:<\/span><i/.test(f)), "a coluna da esquerda tem Nome: e Escola: com linha para escrever");
  b.ok(brancas.every(f => /class="canh-arte cv-c"/.test(f)), "e o canhoto da direita, no mesmo formato");
  b.ok(!/essoa /.test(brancas.join("")), "nenhum nome de inscrito nas em branco");
  b.ok(/window\.print\(\)/.test(doc), "pronta para imprimir");
  t.digitar("#canhBrIni", "700"); t.digitar("#canhBrQtd", "2");
  b.ok(/2 canhotos/.test(t.texto("#canhBrNota")), "a quantidade muda a nota", t.texto("#canhBrNota"));
  const toasts = []; t.win.toast = (m, tipo) => toasts.push(tipo + ":" + m);
  t.digitar("#canhBrQtd", "0");
  const nJan = janelas.length;
  t.clicar("#canhBtBranco"); await t.assentar(60);
  b.ok(janelas.length === nJan && toasts.some(x => /^erro:.*quantos canhotos em branco/i.test(x)), "zero em branco: avisa em vez de abrir folha vazia", toasts.join(" | "));
  b.naoTestavel("leitura real da planilha no Drive e a impressão", "só no SISGEP no ar");
  b.resumo();
})();
