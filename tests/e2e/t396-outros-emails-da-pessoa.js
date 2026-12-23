/**
 * TESTE — OUTROS E-MAILS DA MESMA PESSOA NO SEMESTRE (VoucherPedidosOutrosEmails.gs + ...UI.html)
 *
 * Usuário (23/12/2026, caso Cristiane): "Tem que buscar todos os e-mails da pessoa no referente de semestre"; "Cada semestre o seu".
 * PROVA (emulador + jsdom): a consulta ao Gmail da secretaria@ é só do mesmo endereço, do semestre do pedido (pasta do semestre +
 * caixa de entrada 60 dias, nunca a pasta do semestre vizinho); a própria conversa do pedido não aparece como "outra"; só anexos de
 * quem escreveu de fora; "usar" só grava auditoria e não altera o pedido; sem sessão não abre; a tela mostra a caixa, abre anexo,
 * marca e risca a pendência. NÃO PROVA: o Gmail real, o leitor publicado e a aparência.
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
  const abre = (caso, cpf, nome, email) => {
    shA.appendRow([cpf, nome, "SIM", email, "27999990001", "COLEGIO ALFA"]);
    EXTRACOES[caso] = base({ titular: { nome: nome, cpf: cpf }, curso: "Educação Física", area: "HUMANAS",
      anexos: [CC(nome, cpf, b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, nome, cpf)] });
    novaThread("Voucher", email, "Voucher Educação Física 2027/1. CASO:" + caso, [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
    SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
    return g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email);
  };
  const ped = abre("A", "11144477735", "CRIS EXEMPLO TESTE", "cris@exemplo.com");
  const consultas = [];
  let respostaBuscar = [];
  g.cxgLigada_ = () => true;
  g.cxgApi_ = function (op, args) {
    if (op === "buscar") { consultas.push(args.q); return respostaBuscar; }
    if (op === "anexo") return { nome: "rg.jpg", tipo: "image/jpeg", b64: "QUJD" };
    throw new Error("op inesperada " + op);
  };
  const minhaThread = String(ped.THREAD_ID).replace(/^S:/, "");
  respostaBuscar = [
    { id: minhaThread, msgs: [{ id: "m0", de: "cris@exemplo.com", assunto: "o próprio pedido", data: "2026-12-22T15:12:00Z", anexos: [{ nome: "x.pdf", tipo: "application/pdf", tamanho: 100 }] }] },
    { id: "T-MAR", msgs: [{ id: "m9", de: "cris@exemplo.com", assunto: "e-mail antigo de março", data: "2026-03-19T14:29:00Z", anexos: [{ nome: "velho.pdf", tipo: "application/pdf", tamanho: 100 }] }] },
    { id: "T-NOV", msgs: [
      { id: "m1", de: "Cris <cris@exemplo.com>", assunto: "Voucher - bolsa de estudo", data: "2026-11-09T12:00:00Z",
        anexos: [{ nome: "cf1.jpg", tipo: "image/jpeg", tamanho: 200000 }, { nome: "2.jpg", tipo: "image/jpeg", tamanho: 300000 }, { nome: "contr.pdf", tipo: "application/pdf", tamanho: 9000000 }] },
      { id: "m2", de: "secretaria@sindeducacao.com", assunto: "Re: Voucher", data: "2026-11-10T12:00:00Z", anexos: [{ nome: "nosso.pdf", tipo: "application/pdf", tamanho: 50 }] }] }
  ];

  b.fluxo("servidor: busca só do semestre, só da pessoa");
  let r = g.voucherPedidosOutrosEmails(ped.ID_PEDIDO, TOKEN);
  b.ok(r.ok && r.ligada, "responde", r.mensagem);
  b.ok(/from:cris@exemplo\.com/.test(consultas[0]) && /label:CERTIFICADO-2027-1/.test(consultas[0]) && /in:inbox newer_than:60d/.test(consultas[0]), "consulta: o endereço dela, a pasta do semestre e a caixa de entrada de 60 dias", consultas[0]);
  b.ok(!/2026-2/.test(consultas[0]), "a pasta do semestre vizinho (2026-2) NÃO entra");
  b.ok(/after:2026\/10\/01/.test(consultas[0]), "a consulta só pede e-mail a partir de 01/10/2026 (abertura de 2027/1)", consultas[0]);
  b.ok(!r.conversas.some(x => x.id === "T-MAR"), "e-mail de março (antes do semestre) NÃO aparece");
  b.igual(r.conversas.length, 1, "a própria conversa do pedido não conta como 'outra'");
  const c = r.conversas[0];
  b.ok(c.id === "T-NOV" && c.anexos.length === 3, "traz só os anexos de quem escreveu de fora (não os da secretaria)", c.anexos.map(a => a.nome).join());
  b.ok(c.anexos[2].grande === true && !c.anexos[0].grande, "marca o anexo grande demais");
  b.igual(c.mensagens, 2, "conta as mensagens da conversa");
  const antes = JSON.stringify(g.vpeLinhas_().find(x => x.ID_PEDIDO === ped.ID_PEDIDO));
  const u = g.voucherPedidosUsarDeOutroEmail(ped.ID_PEDIDO, [{ como: "IDENTIDADE", nome: "cf1.jpg", data: "2026-11-09T12:00:00Z" }], TOKEN);
  b.ok(u.ok && u.registrados === 1, "usar registra", u.mensagem);
  b.igual(JSON.stringify(g.vpeLinhas_().find(x => x.ID_PEDIDO === ped.ID_PEDIDO)), antes, "o pedido NÃO é alterado");
  const x = g.voucherPedidosOutroEmailAnexo("m1", 0, TOKEN);
  b.ok(x.ok && x.b64 === "QUJD", "abre o anexo");
  b.ok(!g.voucherPedidosOutrosEmails(ped.ID_PEDIDO, "token-falso").ok, "sem sessão válida não abre");
  b.ok(!g.voucherPedidosOutrosEmails("PED_INEXISTENTE", TOKEN).ok, "pedido inexistente: erro claro");
  g.cxgLigada_ = () => false;
  const off = g.voucherPedidosOutrosEmails(ped.ID_PEDIDO, TOKEN);
  b.ok(off.ok && off.ligada === false && !off.conversas.length, "caixa da secretaria não ligada: some, sem erro");
  g.cxgLigada_ = () => true;
  b.igual(amb.outbox.length, 0, "nenhum e-mail saiu");

  b.fluxo("tela: caixa no pedido, abrir, usar, riscar a pendência");
  if (!dom.jsdomDisponivel()) { b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
  const usos = [];
  g.voucherPedidosUsarDeOutroEmail = function (id, itens) { usos.push({ id, itens }); return { ok: true, registrados: itens.length }; };
  const t = dom.montar(g, ["Helpers.html", "VoucherPedidosOutrosEmailsUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, wait = ms => new Promise(res => setTimeout(res, ms));
  let abertos = [];
  win.URL.createObjectURL = () => "blob:x"; win.open = u => { abertos.push(u); };
  doc.body.insertAdjacentHTML("beforeend", "<div id='vpeModal' class='of-modal-overlay'><div id='vpeMTitulo'>Carregando o pedido…</div><div id='vpeMAnexos'></div>" +
    "<div id='vpeMPend'><div>Documento de identidade (RG ou CNH) não anexado.</div><div>Documento do(a) filho(a) não anexado.</div></div></div>");
  await wait(700);
  const modal = doc.getElementById("vpeModal");
  modal.classList.add("aberto"); modal.setAttribute("data-pedido", ped.ID_PEDIDO); doc.getElementById("vpeMTitulo").textContent = "CRIS";
  await wait(500);
  const box = doc.getElementById("vpoeBox");
  b.ok(box && box.style.display !== "none" && /Outros e-mails desta pessoa neste semestre \(1\)/.test(box.textContent), "a caixa aparece com a contagem", box && box.textContent.slice(0, 90));
  b.ok(/cf1\.jpg/.test(box.textContent) && /Voucher - bolsa de estudo/.test(box.textContent), "lista o e-mail de novembro e os anexos");
  box.querySelector("[data-vpoe='ver']").click(); await wait(200);
  b.igual(abertos.length, 1, "Ver abre o anexo");
  box.querySelector("[data-vpoe='usar']").click(); await wait(300);
  b.ok(usos.length === 1 && usos[0].itens[0].como === "IDENTIDADE" && usos[0].itens[0].nome === "cf1.jpg", "Usar chama o servidor com o tipo escolhido", JSON.stringify(usos[0] && usos[0].itens));
  const pend = doc.getElementById("vpeMPend").children;
  b.ok(/conferido no e-mail de 09\/11\/2026/.test(pend[0].textContent) && !/conferido/.test(pend[1].textContent), "a pendência de identidade ganha o ✓ com a origem; a do filho não", pend[0].textContent);
  b.ok(/usado como/.test(doc.getElementById("vpoeBox").textContent), "o anexo aparece como usado");
  doc.getElementById("vpeMTitulo").textContent = "Carregando o pedido…"; await wait(400);
  b.ok(doc.getElementById("vpoeBox").style.display === "none", "ao abrir outro pedido a caixa some até carregar");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
