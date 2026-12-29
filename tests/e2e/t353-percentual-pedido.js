/**
 * PEDIDOS POR E-MAIL · PERCENTUAL QUE ACOMPANHA OS CAMPOS (A) E PERCENTUAL À MÃO COM MOTIVO (B) — 14/12/2026.
 *
 * O usuário: o pedido leu "Psicologia" (Saúde, 50%); ele corrigiu para Marketing / Humanas e o alto da tela
 * continuou em 50%, enquanto a linha de baixo dizia 70%. "Ele tem que alterar ou permitir que eu altere
 * manualmente" — escolheu A + B.
 * Backend real (gas.js) + DOM real (jsdom). Prova: as regras devolvem o percentual e a base; o alto da tela
 * muda junto com os campos; "✏️ Alterar" pede o motivo; a prévia grava o percentual à mão na solicitação e
 * anota no histórico quem alterou, o motivo e o da convenção (uma vez só); o voucher emitido sai com ele;
 * "Voltar ao da convenção" e corrigir de novo voltam à regra.
 * NÃO prova: o PDF de verdade, a aparência no Apps Script.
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
shA.appendRow(["11144477735", "ANA MARIA SOUZA", "SIM", "ana@exemplo.com", "27999990001", "COLEGIO ALFA"]);
const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread, CC, RG, base } = SIM;
EXTRACOES.ANA = base({ titular: { nome: "Ana Maria Souza", cpf: "11144477735" }, curso: "Psicologia", area: "SAUDE",
  anexos: [CC("ANA MARIA SOUZA", "11144477735", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "ANA MARIA SOUZA", "11144477735")] });
novaThread("Voucher", "ana@exemplo.com", "Voucher Psicologia 2027/1. CASO:ANA", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
const ped = () => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "ana@exemplo.com");
const sol = prot => g.buscarSolicitacaoPorProtocolo_(prot).registro;
const hist = prot => { const sh = ss.getSheetByName("Voucher_Historico"); if (!sh) return [];
  return sh.getDataRange().getValues().filter(l => String(l[3]) === prot && l[6] === "PERCENTUAL_MANUAL"); };

(async function () {
  b.fluxo("A · as regras devolvem o percentual de agora");
  const id = ped().ID_PEDIDO;
  const d0 = g.voucherPedidosDetalhe(id, TOKEN), c0 = {};
  Object.keys(d0.campos).forEach(k => { c0[k] = d0.campos[k].valor; });
  b.igual(String(d0.percentual && d0.percentual.valor), "50", "lido como Psicologia: 50% (Saúde), como no caso do usuário");
  const cH = Object.assign({}, c0, { curso: "Marketing", area: "HUMANAS" });
  let R = g.voucherPedidosRegras(id, cH, TOKEN);
  b.igual(R.percentual, 70, "corrigido para Marketing / Humanas: 70", JSON.stringify(R));
  b.igual(R.base, "graduação · humanas · titular", "com a base do cálculo, como no desenho");
  R = g.voucherPedidosRegras(id, Object.assign({}, c0, { modalidade: "MESTRADO" }), TOKEN);
  b.igual(R.percentual, "", "sem desconto na convenção (mestrado): sem percentual");

  b.fluxo("B · percentual à mão, com motivo");
  b.passo("1. Recusas");
  let r = g.voucherPedidosPrevia(id, cH, { percentualManual: 80, motivoPercentual: "" }, TOKEN);
  b.ok(!r.ok && /motivo/.test(r.mensagem), "sem motivo, recusa", r.mensagem);
  r = g.voucherPedidosPrevia(id, cH, { percentualManual: 150, motivoPercentual: "acordo da diretoria" }, TOKEN);
  b.ok(!r.ok && /entre 1 e 100/.test(r.mensagem), "acima de 100, recusa", r.mensagem);
  b.ok(!ped().PROTOCOLO, "e nada foi criado");
  b.passo("2. A prévia grava o percentual à mão e anota o motivo");
  r = g.voucherPedidosPrevia(id, cH, { percentualManual: 80, motivoPercentual: "acordo da diretoria" }, TOKEN);
  b.ok(r.ok, "a prévia sai", r.mensagem);
  b.igual(String(sol(r.protocolo).PERCENTUAL_APLICADO), "80", "a solicitação fica com 80%");
  b.ok(/80/.test(String(r.html)), "e a prévia do certificado mostra 80%");
  let h = hist(r.protocolo);
  b.igual(h.length, 1, "uma anotação no histórico do voucher");
  b.ok(h[0] && /80%/.test(h[0][8]) && /convenção: 70%/.test(h[0][8]) && /acordo da diretoria/.test(h[0][8]) && h[0][7],
    "com o valor, o da convenção, o motivo e quem alterou", h[0] && h[0].join(" | "));
  r = g.voucherPedidosPrevia(id, cH, { percentualManual: 80, motivoPercentual: "acordo da diretoria" }, TOKEN);
  b.igual(hist(r.protocolo).length, 1, "ver a prévia de novo com o mesmo valor não anota de novo");
  b.passo("3. Sem o valor à mão, volta à convenção");
  r = g.voucherPedidosPrevia(id, cH, {}, TOKEN);
  b.igual(String(sol(r.protocolo).PERCENTUAL_APLICADO), "70", "corrigir sem percentual à mão: 70% da convenção");
  r = g.voucherPedidosPrevia(id, cH, { percentualManual: 85, motivoPercentual: "caso especial aprovado" }, TOKEN);
  b.igual(String(sol(r.protocolo).PERCENTUAL_APLICADO), "85", "e à mão de novo: 85%");
  b.igual(hist(r.protocolo).length, 2, "nova anotação, porque o valor mudou");
  b.passo("4. Emitir e enviar sai com o percentual à mão");
  const e = g.voucherPedidosValidarEnviar(id, cH, {}, TOKEN);
  b.ok(e.ok, "emitiu", e.mensagem);
  const emi = g.voucherLinhaEmitido_(r.protocolo);
  const cp = emi && emi.cab.indexOf("PERCENTUAL");
  b.igual(emi && cp > -1 ? String(emi.sh.getRange(emi.linha, cp + 1).getValue()) : "", "85", "o voucher emitido tem 85%");

  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
  b.fluxo("TELA · o alto acompanha e o ✏️ Alterar");
  EXTRACOES.BIA = base({ titular: { nome: "Beatriz Lima", cpf: "52998224725" }, curso: "Psicologia", area: "SAUDE",
    anexos: [CC("BEATRIZ LIMA", "52998224725", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "BEATRIZ LIMA", "52998224725")] });
  shA.appendRow(["52998224725", "BEATRIZ LIMA", "SIM", "bia@exemplo.com", "27999990002", "COLEGIO ALFA"]);
  novaThread("Voucher", "bia@exemplo.com", "Voucher Psicologia 2027/1. CASO:BIA", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
  SIM.ciclo(); g.voucherPedidosLerAgora(TOKEN);
  const idB = g.vpeLinhas_().find(x => x.REMETENTE_EMAIL === "bia@exemplo.com").ID_PEDIDO;
  const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
  const doc = t.doc, win = t.win, el = x => doc.getElementById(x);
  const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
  win.VPE.abrir(idB); await t.assentar(60);
  b.ok(/50%/.test(t.texto("#vpeMPctLinha")), "abre com 50% (lido como Psicologia)", t.texto("#vpeMPctLinha"));
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']"); await t.assentar(80);
  const muda = (k, v) => { const x = doc.querySelector("#vpeMCampos [data-k='" + k + "']"); x.value = v; x.dispatchEvent(new win.Event("change", { bubbles: true })); };
  muda("curso", "Marketing"); muda("area", "HUMANAS");
  await t.assentar(500);
  b.ok(/70%/.test(t.texto("#vpeMPctLinha")) && /recalculado/.test(t.texto("#vpeMPctLinha")), "trocou para Humanas: o alto vira 70% (recalculado)", t.texto("#vpeMPctLinha"));
  b.ok(/Percentual 70%/.test(t.texto("#vpeMRegras")), "igual à linha de baixo");
  t.clicar("[data-vpe='alterarPct']");
  b.ok(el("vpeMPctValor") && el("vpeMPctValor").value === "70", "✏️ Alterar abre o campo com o da convenção");
  b.ok(!/alterado à mão/.test(t.texto("#vpeMPctLinha")) && el("vpeMPctAviso").style.display === "none",
    "com o mesmo valor da convenção (70), não diz 'alterado à mão' nem 'fora da convenção'", t.texto("#vpeMPctLinha"));
  t.digitar(el("vpeMPctValor"), "80");
  b.ok(/Fora da convenção \(70%\)\. Fica registrado quem alterou\./.test(t.texto("#vpeMPctMan")) && el("vpeMPctAviso").style.display !== "none",
    "digitou 80: aparece o aviso (motivo opcional desde 18/12/2026)");
  b.ok(/80%/.test(t.texto("#vpeMPctLinha")) && /alterado à mão/.test(t.texto("#vpeMPctLinha")), "o alto mostra 80% alterado à mão", t.texto("#vpeMPctLinha"));
  t.marcar("#vpeMConferi", true);
  const n0 = t.chamadas.filter(c => c.fn === "voucherPedidosPrevia").length;
  t.clicar(botao("👁 Ver prévia do certificado")); await t.assentar(60);
  /* 18/12/2026 (usuário): "quando alterar ele deve aceitar e ajustar e salvar sempre" — sem motivo, segue assim mesmo. */
  const ch0 = t.chamadas.filter(c => c.fn === "voucherPedidosPrevia");
  b.ok(ch0.length === n0 + 1 && ch0[ch0.length - 1].args[2].percentualManual === 80 && /alterado na confer/i.test(ch0[ch0.length - 1].args[2].motivoPercentual),
    "sem motivo, a prévia é pedida assim mesmo (registra 'alterado na conferência')", ch0.length && JSON.stringify(ch0[ch0.length - 1].args[2]));
  t.clicar(botao("← Corrigir dados")); await t.assentar(80);
  t.digitar(el("vpeMPctMotivo"), "acordo da diretoria");
  t.clicar(botao("👁 Ver prévia do certificado")); await t.assentar(150);
  const ch = t.chamadas.filter(c => c.fn === "voucherPedidosPrevia").pop();
  b.ok(ch && ch.args[2].percentualManual === 80 && ch.args[2].motivoPercentual === "acordo da diretoria", "a prévia vai com 80% e o motivo", ch && JSON.stringify(ch.args[2]));
  const protB = g.vpeLinhas_().find(x => x.REMETENTE_EMAIL === "bia@exemplo.com").PROTOCOLO;
  b.igual(String(sol(protB).PERCENTUAL_APLICADO), "80", "e a solicitação ficou com 80%");
  t.clicar(botao("← Corrigir dados")); await t.assentar(80);
  t.clicar("[data-vpe='pctConvencao']");
  b.ok(!el("vpeMPctValor") && /70%/.test(t.texto("#vpeMPctLinha")), "Voltar ao da convenção: some o campo, volta 70%");
  t.clicar(botao("👁 Ver prévia do certificado")); await t.assentar(150);
  const ch2 = t.chamadas.filter(c => c.fn === "voucherPedidosPrevia").pop();
  b.ok(ch2 && ch2.args[2].percentualManual === undefined, "a prévia vai sem percentual à mão");
  b.igual(String(sol(protB).PERCENTUAL_APLICADO), "70", "e a solicitação volta a 70%");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
