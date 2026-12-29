/**
 * t375 — o pedido veio como TITULAR, sem nome de beneficiário (caso real da Débora, 17/12/2026): o 1º filho escrito no
 * texto vira o beneficiário 1 (FILHO, nome, nível e série dele) e o 2º vira cartão. Formato real: "Lucas …- *1º série
 * Ensino Médio*" (asteriscos, hífen colado) e a citação "> …" da resposta anterior. Também: "*Aluna: Alice … - Fundamental II*".
 */
/**
 * PEDIDOS POR E-MAIL · "SALVAR E APROVAR" COMO NA NOVA SOLICITAÇÃO, E O E-MAIL PADRÃO (15/12/2026).
 * Usuário: colou o e-mail da Nova solicitação — "Esse é o padrão que deve sair no email" → desenho
 * docs/mock-email-salvar-aprovar.png → "Sim, pode implementar e publica em produção".
 * Backend real (gas.js) + DOM real (jsdom). Prova: Salvar e aprovar cria a solicitação e gera o certificado sem
 * mandar nada; o envio da Nova solicitação manda o e-mail padrão (assunto nominal, "segue anexo", PDF); o pedido
 * só é concluído depois do envio; o percentual à mão vai junto; a tela mostra o botão, chama o servidor e abre o
 * envio da Nova; a resposta antiga (aba "Emitidos, aguardando envio") passa a dizer "segue anexo", com uma assinatura.
 * NÃO prova: o e-mail de verdade no Gmail, a aparência no Apps Script.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const dom = require("./dom");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
const draftOrig = g.GmailApp.createDraft;   // o envio da Nova solicitação sai pelo Gmail do projeto (o simulador bloqueia por padrão)
const SIM = require("./vpe-simulador").instalar(g, amb);
function enviarNova(prot) { const bk = g.GmailApp.createDraft; g.GmailApp.createDraft = draftOrig; try { return g.voucherEnviarPorEmail(prot, {}, TOKEN); } finally { g.GmailApp.createDraft = bk; } }
const { EXTRACOES, novaThread, CC, RG, base } = SIM;
function pedido(caso, cpf, nome, email, extra) {
  shA.appendRow([cpf, nome, "SIM", email, "27999990001", "COLEGIO ALFA"]);
  EXTRACOES[caso] = base(Object.assign({ titular: { nome: nome, cpf: cpf }, curso: "Marketing", area: "HUMANAS",
    anexos: [CC(nome, cpf, b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, nome, cpf)] }, extra || {}));
  novaThread("Voucher", email, "Voucher Marketing 2027/1. CASO:" + caso, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  return g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
}
const ped = email => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
const sol = prot => g.buscarSolicitacaoPorProtocolo_(prot).registro;
const saidas = () => { const sh = g.vpePonteAba_("Saida"); const v = sh.getDataRange().getValues(); return v.length < 2 ? [] : v.slice(1).map(l => { const o = {}; v[0].forEach((c, i) => { o[c] = l[i]; }); return o; }); };

(async function () {
  shA.appendRow(["52998224725", "DEBORA EXEMPLO MATHIELO", "SIM", "debora@exemplo.com", "27999990001", "CENTRO EDUCACIONAL ALFA"]);
  SIM.EXTRACOES["DEB"] = base({ titular: { nome: "DEBORA EXEMPLO MATHIELO", cpf: "52998224725" },
    beneficiario: { tipo: "TITULAR", nome: "" },
    curso: "Ensino Médio,Ensino Fundamental", modalidade: "ENSINO_MEDIO", instituicao_ensino: "Centro Educacional Alfa", regime: "ANUAL",
    anexos: [CC("DEBORA EXEMPLO MATHIELO", "52998224725", b.mes(-1), "CENTRO EDUCACIONAL ALFA"), RG(2, "DEBORA EXEMPLO MATHIELO", "52998224725")] });
  const TXT = "Seguem as documentações solicitadas para os meus dois filhos:\n\nMatrícula escolar para o ano de 2027 de:\n\n" +
    "Lucas Exemplo Mathielo- *1º série Ensino Médio*\nLiz Exemplo Mathielo- *3º ano Ensino Fundamental*\n\nAbraços\n\n" +
    "> Lucas Exemplo Mathielo- 1º série Ensino Médio\n> Liz Exemplo Mathielo- 3º ano Ensino Fundamental\n CASO:DEB";
  novaThread("SOLICITAÇÃO DE VOUCHER PARA MATRÍCULA", "debora@exemplo.com", TXT, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  const p = ped("debora@exemplo.com");
  b.ok(!!p, "o pedido entrou", p && p.ESTADO);

  b.fluxo("o servidor: sem beneficiário no pedido, o 1º filho do texto vira o beneficiário 1");
  const sug = g.voucherPedidosDependentesSugeridos(p.ID_PEDIDO, { nome: "DEBORA EXEMPLO MATHIELO", cpf: "52998224725", tipoBeneficiario: "TITULAR",
    nomeBeneficiario: "", __texto: TXT }, TOKEN);
  b.ok(sug.ok && sug.principal && sug.principal.troca, "troca o beneficiário 1", JSON.stringify(sug).slice(0, 400));
  b.igual(sug.principal.nomeBeneficiario, "LUCAS EXEMPLO MATHIELO", "o Lucas é o beneficiário 1");
  b.igual(sug.principal.tipoBeneficiario, "FILHO", "como filho");
  b.igual(sug.principal.modalidade, "ENSINO_MEDIO", "ensino médio");
  b.igual(sug.principal.curso, "1º série", "só a série, sem asteriscos");
  b.ok(sug.itens.length === 1 && sug.itens[0].nome === "LIZ EXEMPLO MATHIELO" && sug.itens[0].modalidade === "ENSINO_FUNDAMENTAL", "a Liz vira cartão, uma vez só (a citação não duplica)", JSON.stringify(sug.itens));
  const raph = g.vpdDoTexto_("Escola: Centro Educacional Linus Pauling\n\n*Aluna: Alice de Oliveira Portela - Fundamental II*\n*Marianne de Oliveira Portela - Fundamental I *");
  b.igual(raph.map(x => x.nome + "|" + x.modalidade).join(" / "), "Alice de Oliveira Portela|ENSINO_FUNDAMENTAL / Marianne de Oliveira Portela|ENSINO_FUNDAMENTAL", "\"*Aluna: …*\" também é lido");
  const titularMesmo = g.voucherPedidosDependentesSugeridos(p.ID_PEDIDO, { nome: "DEBORA EXEMPLO MATHIELO", cpf: "52998224725", tipoBeneficiario: "TITULAR", __texto: "Débora Exemplo Mathielo - graduação em Pedagogia" }, TOKEN);
  b.ok(!titularMesmo.principal, "se o nome do texto é a própria titular, nada muda", JSON.stringify(titularMesmo.principal));

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  b.fluxo("a tela: o beneficiário 1 vira o Lucas; a Liz em cartão; um clique gera os dois");
  const t = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html", "VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win;
  win.VPE.abrir(p.ID_PEDIDO); await t.assentar(200);
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(300);
  const v = k => (doc.querySelector("#vpeMCampos [data-k='" + k + "']") || {}).value;
  b.igual(v("tipoBeneficiario"), "FILHO", "Para quem é: FILHO");
  b.igual(v("nomeBeneficiario"), "LUCAS EXEMPLO MATHIELO", "nome do Lucas");
  b.igual(v("modalidade"), "ENSINO_MEDIO", "nível: ensino médio");
  b.igual(v("curso"), "1ª série", "sem os dois cursos juntos: 1ª série, da lista");
  const boxNome = doc.querySelector("#vpeMCampos [data-campo='nomeBeneficiario']");
  b.ok(boxNome && boxNome.style.display !== "none", "o campo do nome aparece");
  if (process.env.VPE_HTML) {   // a captura da tela: o valor digitado vai para o atributo (o outerHTML não leva .value)
    doc.querySelectorAll("input").forEach(x => x.setAttribute("value", x.value));
    doc.querySelectorAll("select").forEach(x => Array.from(x.options).forEach(o => { if (o.selected) o.setAttribute("selected", ""); else o.removeAttribute("selected"); }));
    require("fs").writeFileSync(process.env.VPE_HTML, "<!doctype html>" + doc.documentElement.outerHTML);
  }
  const cards = Array.from(doc.querySelectorAll("#vpeMDeps .vpe-cartao"));
  b.igual(cards.length, 1, "1 cartão: a Liz");
  b.igual(doc.querySelector("#vpeMDeps [data-dep='0'][data-f='nome']").value, "LIZ EXEMPLO MATHIELO", "com o nome dela");
  b.fluxo("nomes da tela (18/12/2026): Primeiro/Segundo dependente, ordem do filho numa lista");
  b.ok(/Primeiro dependente/.test(doc.getElementById("vpeMBenTit").textContent), "o 1º cartão se chama Primeiro dependente");
  b.ok(/Segundo dependente/.test(doc.querySelector("#vpeMDeps .vpe-cartao-tit").textContent), "o da Liz: Segundo dependente");
  const so = doc.querySelector("#vpeMCampos [data-k='ordemFilho']");
  b.ok(so && so.tagName === "SELECT" && Array.from(so.options).map(o => o.textContent).join("|") === "—|Primeiro filho|Segundo filho|Terceiro filho" && so.value === "1",
    "Ordem do filho: lista Primeiro/Segundo/Terceiro, marcada no Primeiro", so && Array.from(so.options).map(o => o.textContent + "=" + o.value).join(",") + " v=" + so.value);
  const sd = doc.querySelector("#vpeMDeps [data-dep='0'][data-f='ordemFilho']");
  b.ok(sd && sd.tagName === "SELECT" && sd.value === "2", "no cartão da Liz: Segundo filho", sd && sd.value);
  b.ok(!/ensino básico/i.test(doc.getElementById("vpeMCampos").textContent + doc.getElementById("vpeMDeps").textContent), "sem \"(ensino básico)\" no rótulo");
  b.ok(/Nome do dependente/.test(doc.getElementById("vpeMCampos").textContent), "Nome do dependente");
  b.fluxo("níveis e séries (18/12/2026): só os 6 níveis; médio 1ª–3ª série, fundamental 1º–9º ano, infantil sem série");
  const sm = doc.querySelector("#vpeMCampos [data-k='modalidade']");
  b.igual(Array.from(sm.options).map(o => o.textContent).join("|"), "—|Educação Infantil (creche)|Ensino Fundamental|Ensino Médio|Pré-Vestibular|Graduação|Pós-Graduação", "Nível do curso: as 6 opções do sindicato");
  const sc = doc.querySelector("#vpeMCampos [data-k='curso']");
  b.ok(sc.tagName === "SELECT" && Array.from(sc.options).map(o => o.value).join("|") === "|1ª série|2ª série|3ª série", "médio: Série numa lista 1ª/2ª/3ª", sc.tagName + " " + Array.from(sc.options || []).map(o => o.value).join("|"));
  const dc = doc.querySelector("#vpeMDeps [data-dep='0'][data-f='curso']");
  b.ok(dc.tagName === "SELECT" && dc.options.length === 10 && dc.value === "3º ano", "fundamental (Liz): lista 1º a 9º ano, marcado o 3º", dc.value);
  { const x = doc.querySelector("#vpeMDeps [data-dep='0'][data-f='modalidade']"); x.value = "EDUCACAO_INFANTIL"; x.dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(150); }
  b.ok(!doc.querySelector("#vpeMDeps [data-dep='0'][data-f='curso']"), "infantil (creche): sem série");
  { const x = doc.querySelector("#vpeMDeps [data-dep='0'][data-f='modalidade']"); x.value = "ENSINO_FUNDAMENTAL"; x.dispatchEvent(new win.Event("change", { bubbles: true })); await t.assentar(150); }
  b.fluxo("ensino básico: sem nome de curso (Série / ano) e sem Área; pré-vestibular sem curso; graduação com os dois");
  const lbl = sel => { const x = doc.querySelector(sel); return x ? x.parentNode.querySelector("label").textContent : null; };
  const vis = k => { const x = doc.querySelector("#vpeMCampos [data-campo='" + k + "']"); return !!x && x.style.display !== "none"; };
  b.igual(lbl("#vpeMCampos [data-k='curso']"), "Série / ano", "beneficiário 1 (médio): o campo é Série / ano");
  b.ok(!vis("area"), "beneficiário 1 (médio): a Área some");
  b.igual(lbl("#vpeMDeps [data-dep='0'][data-f='curso']"), "Série / ano", "cartão da Liz (fundamental): Série / ano");
  b.ok(!doc.querySelector("#vpeMDeps [data-dep='0'][data-f='area']"), "cartão da Liz: sem Área");
  const muda = (sel, v) => { const x = doc.querySelector(sel); x.value = v; x.dispatchEvent(new win.Event("change", { bubbles: true })); };
  muda("#vpeMDeps [data-dep='0'][data-f='modalidade']", "GRADUACAO"); await t.assentar(150);
  b.igual(lbl("#vpeMDeps [data-dep='0'][data-f='curso']"), "Curso", "cartão em graduação: volta a ser Curso");
  b.ok(!!doc.querySelector("#vpeMDeps [data-dep='0'][data-f='area']"), "cartão em graduação: a Área aparece");
  muda("#vpeMDeps [data-dep='0'][data-f='modalidade']", "PRE_VESTIBULAR"); await t.assentar(150);
  b.ok(!doc.querySelector("#vpeMDeps [data-dep='0'][data-f='curso']") && !doc.querySelector("#vpeMDeps [data-dep='0'][data-f='area']"), "cartão em pré-vestibular: sem curso e sem área");
  muda("#vpeMCampos [data-k='modalidade']", "GRADUACAO"); await t.assentar(150);
  b.ok(vis("curso") && vis("area") && lbl("#vpeMCampos [data-k='curso']") === "Curso", "beneficiário 1 em graduação: Curso e Área");
  muda("#vpeMCampos [data-k='modalidade']", "ENSINO_MEDIO"); await t.assentar(150);
  muda("#vpeMDeps [data-dep='0'][data-f='modalidade']", "ENSINO_FUNDAMENTAL"); await t.assentar(150);
  doc.querySelector("#vpeMDeps [data-dep='0'][data-f='curso']").value = "3º ano";
  doc.querySelector("#vpeMDeps [data-dep='0'][data-f='curso']").dispatchEvent(new win.Event("change", { bubbles: true }));
  b.igual(doc.querySelectorAll("#vpeMDeps .vpe-cartao").length, 1, "o cartão continua um só depois das trocas");
  doc.querySelector("#vpeMCampos [data-k='dataNascimento']").value = "10/05/2010";
  doc.querySelector("#vpeMDeps [data-dep='0'][data-f='dataNascimento']").value = "03/04/2017";
  doc.querySelector("#vpeMDeps [data-dep='0'][data-f='dataNascimento']").dispatchEvent(new win.Event("change", { bubbles: true }));
  await t.assentar(200);
  t.marcar("#vpeMConferi", true);
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  t.clicar(botao("✅ Salvar e aprovar")); await t.assentar(1200);
  const sols = g.voucherJaEmitidosDoCpf("52998224725", TOKEN).itens.map(x => x.beneficiario + ":" + x.status);
  b.ok(sols.length === 2 && sols.some(x => /LUCAS/.test(x)) && sols.some(x => /LIZ/.test(x)), "um clique: 2 certificados (Lucas e Liz)", sols.join(" | "));
  const regs = g.voucherJaEmitidosDoCpf("52998224725", TOKEN).itens.map(x => g.buscarSolicitacaoPorProtocolo_(x.protocolo).registro);
  b.ok(regs.every(r => r && !/,/.test(String(r.CURSO))) && regs.some(r => /1ª série/.test(r.CURSO)) && regs.some(r => /3º ano/.test(r.CURSO)),
    "no registro, cada um com a sua série (é o que o certificado imprime)", regs.map(r => r && (r.NOME_BENEFICIARIO || "") + "=" + r.CURSO + "/" + r.MODALIDADE).join(" | "));
  b.resumo();
  process.exit(process.exitCode || 0);
})();
