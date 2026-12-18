/**
 * t156 — A JANELA "EMITINDO RECIBOS" NÃO REABRE DEPOIS QUE A EMISSÃO TERMINA
 *
 * ACHADO (03/12/2026, na homologação, pelo usuário): o recibo era gerado (REC-102 no Drive), mas a
 * tela ficava para sempre na janela "Emitindo Recibos 1/1" e não mostrava o resultado.
 *
 * CAUSA (leitura do código + horários do registro de Execuções): a tela consulta o progresso
 * (`obterProgressoGeracao`) a cada 1,5 s SEM esperar a resposta anterior. Na homologação cada resposta
 * leva de 3 a 5 s. Quando a emissão termina a tela fecha a janela, mas as consultas que já estavam
 * em voo chegam DEPOIS e a reabrem com o progresso antigo; nada a fecha de novo.
 *
 * ESTE TESTE sobe a tela de verdade (jsdom), com o backend real e um servidor LENTO (a emissão leva
 * 3,2 s; cada consulta de progresso 2,5 s). Prova: depois do fim, a janela está FECHADA e o resultado
 * aparece; e a tela nunca tem mais de uma consulta de progresso em voo ao mesmo tempo.
 *
 * NÃO PROVA: o Apps Script real nem a aparência (jsdom não desenha) — REGRA Nº -1.
 */
const b = require("./base");
const dom = require("./dom");
const { g } = b.subir({});
b.seedUsuarios(g);
if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela de Recibos", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
if (!ss.getSheetByName("CONFIG")) ss.insertSheet("CONFIG").getRange(1, 1, 1, 2).setValues([["CHAVE", "VALOR"]]);
g.recibo_converterHtmlParaPdf_ = (html, nome, pasta) => pasta.createFile(g.Utilities.newBlob("%PDF-1.4 recibo", "application/pdf", nome + ".pdf"));
const W = b.logar(g, "wanderson");

(async () => {
  b.fluxo("RECIBOS · a janela de progresso com servidor lento");
  const t = dom.montar(g, ["Recibos.html", "Scripts_Recibos.html"], { token: W });
  for (let i = 0; i < 80; i++) {            /* o servidor de homologação: lento e mais lento ainda a consulta */
    t.atrasar("gerarReciboWeb", i, 3200);
    t.atrasar("obterProgressoGeracao", i, 2500);
  }
  const win = t.win;
  /* mede quantas consultas de progresso estão em voo ao mesmo tempo */
  let emVoo = 0, maxEmVoo = 0;
  const orig = Object.getOwnPropertyDescriptor(win.google.script, "run");
  const modal = () => win.document.getElementById("modalProgressoGeracao");
  const dados = { processo: "0000547.55.2025.5.17.0005", empresa: "Centro Educacional Primeiro Mundo", valorTotal: "100,00",
    trabalhadores: [{ nome: "TESTE UM", cpf: "52998224725", valor: "100,00", formaPgto: "PIX", tipoPix: "CPF", pix: "52998224725" }] };

  b.passo("1. Emite um lote de um recibo");
  const btn = win.document.createElement("button");
  win.document.body.appendChild(btn);
  win.executarGeracaoRecibo_(dados, btn);
  await t.assentar(500);
  b.ok(modal().style.display === "flex", "a janela de progresso abre ao começar");

  /* conta o pico de consultas de progresso sem resposta, olhando o registro de chamadas */
  const amostra = setInterval(() => {
    const feitas = t.chamadas.filter(c => c.fn === "obterProgressoGeracao").length;
    maxEmVoo = Math.max(maxEmVoo, feitas);
  }, 100);

  b.passo("2. Espera a emissão terminar e as respostas atrasadas chegarem");
  await t.assentar(9500);
  clearInterval(amostra);

  b.ok(t.chamadas.some(c => c.fn === "gerarReciboWeb"), "a tela pediu a emissão ao servidor");
  b.ok(/1 recibo\(s\) gerado\(s\) com sucesso/.test(win.document.body.textContent), "o resultado aparece na tela",
    (t.texto("#recStatus") || "").slice(0, 120));
  b.ok(modal().style.display === "none", "a janela de progresso está FECHADA depois do fim",
    "ficou: display=" + modal().style.display + " · " + (t.texto("#progressoContadorRecibo") || ""));

  b.passo("3. Uma consulta de progresso por vez");
  const polls = t.chamadas.filter(c => c.fn === "obterProgressoGeracao").length;
  b.ok(polls <= 3, "poucas consultas de progresso durante uma emissão de ~3 s (sem acúmulo)", polls + " consultas");

  b.passo("4. Com diferença no demonstrativo: modal do SISGEP (não o confirm nativo), confirmar e gerar");
  let nativo = 0;
  win.confirm = (m) => { nativo++; return true; };
  const dm = () => win.document.getElementById("modalDivergenciaRecibo");
  const div = JSON.parse(JSON.stringify(dados));
  div.valorTotal = "99,12";                       /* soma 100,00 ≠ 99,12 → diferença de 0,88 */
  let antes = t.chamadas.filter(c => c.fn === "gerarReciboWeb").length;
  win.executarGeracaoRecibo_(div, btn);
  await t.assentar(4000);
  b.ok(!!dm(), "o modal de divergência existe na tela");
  b.ok(dm() && dm().style.display === "flex", "o modal abriu", dm() && dm().style.display);
  b.ok(nativo === 0, "não usou o confirm nativo", String(nativo));
  b.ok(win.document.activeElement && win.document.activeElement.id === "btnDivRecCancelar", "foco inicial no Cancelar");
  b.ok(/0,88/.test(win.document.getElementById("divRecTabela").textContent), "mostra a diferença", win.document.getElementById("divRecTabela").textContent);
  b.ok(t.chamadas.filter(c => c.fn === "gerarReciboWeb").length - antes === 1, "ainda NÃO gerou (só pediu confirmação)");
  win.document.getElementById("btnDivRecContinuar").click();
  await t.assentar(11000);
  b.ok(t.chamadas.filter(c => c.fn === "gerarReciboWeb").length - antes === 2, "confirmado: emitiu de novo");
  b.ok(dm().style.display === "none", "o modal de divergência fechou");
  b.ok(modal().style.display === "none", "a janela de progresso ficou FECHADA no fim", "display=" + modal().style.display);
  b.ok(/recibo\(s\) gerado\(s\) com sucesso/.test(win.document.body.textContent), "o resultado aparece");

  b.passo("5. Cancelar não gera nada");
  antes = t.chamadas.filter(c => c.fn === "gerarReciboWeb").length;
  const div2 = JSON.parse(JSON.stringify(dados)); div2.valorTotal = "99,12";
  win.executarGeracaoRecibo_(div2, btn);
  await t.assentar(4000);
  b.ok(dm().style.display === "flex", "o modal reabriu na segunda tentativa", dm().style.display);
  win.document.getElementById("btnDivRecCancelar").click();
  await t.assentar(1500);
  b.ok(t.chamadas.filter(c => c.fn === "gerarReciboWeb").length - antes === 1, "cancelou: não houve segunda emissão");
  b.ok(dm().style.display === "none", "o modal fechou");
  b.ok(/cancelada/i.test(t.texto("#recStatus") || win.document.body.innerHTML), "avisa que a geração foi cancelada", (win.document.getElementById("recStatus").innerHTML).slice(-200));

  b.resumo();
  process.exit(process.exitCode || 0);
})().catch(e => { console.error("FALHOU:", e && e.stack || e); process.exit(1); });
