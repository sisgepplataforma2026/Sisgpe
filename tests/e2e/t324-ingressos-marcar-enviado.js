/**
 * INGRESSOS · "MARCAR COMO ENVIADO" NO MENU ⋯ (02/12/2026; desenho aprovado: docs/mock-ingressos-marcar-enviado.png). Pedido do usuário: "só quero ter a opção de alterar a mensagem para enviados" — os
 * PDFs foram baixados e enviados por fora. Prova (emulador + jsdom; base do TickOne FALSA): (1) servidor: grava uma linha com canal "Manual", quem e quando; repetir não duplica; código inexistente é
 * recusado; sem o módulo é barrado; não envia nada; (2) tela: a opção aparece no ⋯ só de quem falta enviar; um clique troca "Falta enviar" por "Enviado" e atualiza os contadores; quem já foi enviado não tem a opção.
 * NÃO PROVA: o visual real nem o TickOne.
 */
const b = require("./base");
const dom = require("./dom");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
let SEM_MODULO = null; try { SEM_MODULO = b.logar(g, "rogerio"); } catch (e) {}
const agora = new Date().toISOString();
const BASE = { lidoEm: agora, evento: "No Compasso da Vida", total: 3, linhas: [
  { nome: "Maria Exemplo da Silva", cpf: "52998224725", tel: "(27) 99999-0001", codigo: "AAAA-0001", tipo: "Associado", escola: "Escola Modelo", cidade: "Vitória", ref: "REF1", zap: 0 },
  { nome: "João Teste Souza", cpf: "11144477735", tel: "(27) 99999-0002", codigo: "AAAA-0002", tipo: "Convite", escola: "", cidade: "Serra", ref: "REF2", zap: 0 },
  { nome: "Ana Demonstração", cpf: "39053344705", tel: "(27) 98888-0003", codigo: "AAAA-0003", tipo: "Acompanhante Associado", escola: "Escola Modelo", cidade: "Vila Velha", ref: "REF3", zap: 0 }] };
g.cingLerBase_ = () => { const d = JSON.parse(JSON.stringify(BASE)); d.linhas = d.linhas.map((l) => ({ ...l, cpf: String(l.cpf).replace(/\D/g, "") })); return d; };
g.cingPdfs_ = () => ({});
g.compasso_dadosDaFesta_ = () => ({ data: "2026-12-19", horaInicio: "20h", local: "Local", endereco: "Endereço" });
g.compasso_dataPorExtenso_ = () => "sábado, 19 de dezembro de 2026";

b.fluxo("INGRESSOS · marcar como enviado (servidor)");
const antes = amb.outbox.length;
const r = g.compassoIngressos_marcarEnviado("AAAA-0001", TOKEN);
b.ok(r.ok && r.enviado.vezes === 1 && r.enviado.quem !== "", "marca como enviado, com quando e quem", JSON.stringify(r));
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID), sh = ss.getSheetByName(g.CING_ABA_ENVIOS);
const linha = sh.getRange(sh.getLastRow(), 1, 1, 6).getValues()[0];
b.igual(String(linha[0]) + "|" + String(linha[3]), "AAAA-0001|Manual", "a linha gravada tem o código e o canal 'Manual'");
const r2 = g.compassoIngressos_marcarEnviado("AAAA-0001", TOKEN);
b.ok(r2.ok && r2.enviado.vezes === 1 && sh.getLastRow() === 2, "marcar de novo NÃO duplica a linha", "linhas: " + sh.getLastRow());
b.igual(g.compassoIngressos_marcarEnviado("NAO-EXISTE", TOKEN).ok, false, "código inexistente é recusado");
if (SEM_MODULO) { let barrou = false; try { barrou = g.compassoIngressos_marcarEnviado("AAAA-0002", SEM_MODULO).ok === false; } catch (e) { barrou = true; } b.ok(barrou, "quem não tem o módulo Eventos é barrado"); }
b.igual(amb.outbox.length, antes, "não enviou nada (nem e-mail)");
b.igual(g.compassoIngressos_estado(TOKEN).enviados, 1, "o contador de enviados subiu para 1");

if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
const t = dom.montar(g, ["CompassoIngressos.html"], { token: TOKEN });
const doc = t.doc, win = t.win;
const linhaDe = (nome) => Array.from(doc.querySelectorAll("#ciLista .ci-linha")).filter((x) => x.textContent.indexOf(nome) > -1)[0];
(async function () {
  win.cingCarregar(); await t.assentar(300);
  b.fluxo("INGRESSOS · marcar como enviado (tela)");
  const joao = linhaDe("João Teste Souza"), maria = linhaDe("Maria Exemplo");
  b.ok(joao && /Falta enviar/.test(joao.textContent), "João aparece como 'Falta enviar'");
  b.ok(joao.querySelector('[data-ci="marcarEnv"]'), "e tem a opção 'Marcar como enviado' no menu ⋯");
  b.ok(!maria.querySelector('[data-ci="marcarEnv"]') && /Enviado/.test(maria.textContent), "quem já foi enviado (Maria) NÃO tem a opção");
  t.clicar(joao.querySelector('[data-ci="marcarEnv"]')); await t.assentar(500);
  const joao2 = linhaDe("João Teste Souza");
  b.ok(joao2 && /Enviado/.test(joao2.textContent) && !/Falta enviar/.test(joao2.textContent), "um clique: a linha vira 'Enviado'", joao2 && joao2.textContent.replace(/\s+/g, " ").slice(0, 160));
  b.ok(!joao2.querySelector('[data-ci="marcarEnv"]'), "e a opção some dessa linha");
  b.igual(g.compassoIngressos_estado(TOKEN).enviados, 2, "o contador do servidor foi para 2");
  b.igual(doc.getElementById("ciEnv").textContent + "/" + doc.getElementById("ciFalta").textContent, "2/1", "o quadro do topo mostra 2 enviados e 1 falta enviar")
  b.resumo(); process.exit(process.exitCode || 0);
})();
