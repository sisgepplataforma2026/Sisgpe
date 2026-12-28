/**
 * TESTE — NOVA ENTRADA: abas de estado, filtros (idade, data, escola, associado, ordem), antigos fora, lote só com marcados
 * (usuário, 28/12/2026: "Pode implementar a nova tela da Entrada"; desenhos aprovados: abas + filtros em uma linha + barra com marcados).
 * PROVA (jsdom, dados montados à mão, sem servidor real): semestre corrente por padrão; pedido anterior a 01/10/2026 fica de fora
 * com aviso e botão Mostrar; cada filtro; chips com ✕; "Mostrando N de M"; Limpar; ordem; barra de ações só com marcados e só
 * do que está marcado; "⋯ Mais" com os botões raros; idade colorida. NÃO PROVA: a aparência, nem o servidor real.
 */
const b = require("./base");
const dom = require("./dom");
(async function () {
  const { g } = b.subir({});
  if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(0); }
  const DIA = 86400000, agora = Date.now();
  const it = (id, nome, o) => Object.assign({ id, nome, chave: id, pessoa: "P" + id, remetente: nome.toLowerCase().replace(/\W/g, "") + "@x.com", cpfMascarado: "***.***.***-00",
    estado: "FALTA_DOC", pendente: true, periodo: "2027/1", escola: "Escola Alfa", curso: "Pedagogia", tipoBenef: "TITULAR", nomeBenef: nome, pendencias: ["X|RG não anexado"],
    textoFalta: "Falta o RG para o voucher.", associadoNome: nome, recebidoEm: "10/12 10:00", diasParado: 5, ultimoTs: agora - 5 * DIA }, o);
  const ITENS = [
    it("a1", "ANA NOVA", { diasParado: 3, ultimoTs: agora - 3 * DIA }),
    it("b2", "BIA MEDIA", { escola: "Colégio Beta", diasParado: 40, ultimoTs: agora - 40 * DIA, associadoNome: "" }),
    it("c3", "CAIO VELHO", { diasParado: 80, ultimoTs: agora - 80 * DIA, estado: "NAO_ENCONTRADO", associadoNome: "" }),
    it("d4", "DUDA ANTIGA", { diasParado: 278, ultimoTs: new Date(2026, 2, 19).getTime(), recebidoEm: "19/03 14:29" }),
    it("e5", "EVA ESCOLA", { diasParado: 10, ultimoTs: agora - 10 * DIA, pendencias: ["E|No cadastro do associado a escola é EMESCAM; o documento é de OUTRA — pode ter mudado de escola."] }),
    it("f6", "FABI PRONTA", { estado: "PRONTO", diasParado: 2, ultimoTs: agora - 2 * DIA, pendencias: [] })
  ];
  g.voucherPedidosRelacao = () => ({ ok: true, caixa: "SECRETARIA", itens: ITENS, diasParado: 5, acerto: { total: 0, semCorrecao: 0 }, periodosAbertos: ["2026/2", "2027/1"] });
  const t = dom.montar(g, ["Scripts_Certificado.html", "VoucherPedidosEmailUI.html", "VoucherPedidosRelacaoUI.html", "VoucherPedidosArquivarMarcadosUI.html"], { token: "T" });
  const doc = t.doc, win = t.win;
  await t.assentar(150);
  win.VPR.modo("lista"); await t.assentar(400);
  const nomes = () => [...doc.querySelectorAll("#vprTab tr[data-ids]")].map(tr => tr.querySelector("b").textContent);
  const ev = (id, v, tipo) => { const e = doc.getElementById(id); e.value = v; e.dispatchEvent(new win.Event(tipo || "change")); };

  b.fluxo("padrão: semestre corrente, sem os pedidos antigos");
  b.igual(doc.getElementById("vprPer").value, "2027/1", "abre no semestre corrente (2027/1)");
  b.ok(!nomes().includes("DUDA ANTIGA"), "o pedido de março (antes de 01/10/2026) não está na lista", nomes().join());
  b.ok(/1 pedido\(s\) antigos \(antes de 01\/10\/2026\) ficam fora da lista/.test(doc.getElementById("vprInfo").textContent), "avisa quantos antigos ficaram fora", doc.getElementById("vprInfo").textContent);
  b.ok(/Mostrando 5 de 5/.test(doc.getElementById("vprInfo").textContent), "diz 'Mostrando 5 de 5'");
  doc.querySelector("#vprInfo [data-ant='1']").click(); await t.assentar(100);
  b.ok(nomes().includes("DUDA ANTIGA"), "'Mostrar' traz o antigo de volta");
  doc.querySelector("#vprInfo [data-ant='0']").click(); await t.assentar(100);
  b.ok(!nomes().includes("DUDA ANTIGA"), "'Esconder' tira de novo");

  b.fluxo("abas de estado com contagem");
  const K = () => Object.fromEntries([...doc.querySelectorAll("#vprK button")].map(x => [x.getAttribute("data-f"), x.querySelector("b").textContent]));
  b.igual(JSON.stringify([K().PEND, K().PRONTO, K().FALTA_DOC, K().NAO_ENCONTRADO]), JSON.stringify(["5", "1", "3", "1"]), "contagens das abas (sem o antigo)", JSON.stringify(K()));
  doc.querySelector("#vprK [data-f='PRONTO']").click(); await t.assentar(100);
  b.igual(nomes().join(), "FABI PRONTA", "aba Prontos mostra só a Fabi");
  doc.querySelector("#vprK [data-f='PEND']").click(); await t.assentar(100);

  b.fluxo("filtros");
  ev("vprIdade", "30"); await t.assentar(80);
  b.igual(nomes().sort().join(), "EVA ESCOLA", "idade 8 a 30 dias: só a Eva (10 dias)");
  ev("vprIdade", "31"); await t.assentar(80);
  b.igual(nomes().sort().join(), "BIA MEDIA,CAIO VELHO", "idade mais de 30 dias: Bia (40) e Caio (80)");
  ev("vprIdade", "60"); await t.assentar(80);
  b.igual(nomes().join(), "CAIO VELHO", "idade mais de 60 dias: só o Caio");
  b.ok(/Mais de 60 dias ✕/.test(doc.getElementById("vprInfo").textContent), "o filtro aparece como etiqueta com ✕");
  doc.querySelector("#vprInfo [data-x='vprIdade']").click(); await t.assentar(80);
  b.igual(doc.getElementById("vprIdade").value, "", "clicar no ✕ tira o filtro");
  ev("vprEsc", "Colégio Beta"); await t.assentar(80);
  b.igual(nomes().join(), "BIA MEDIA", "escola: só a Bia (Colégio Beta)");
  ev("vprEsc", ""); await t.assentar(80);
  ev("vprAss", "ESC"); await t.assentar(80);
  b.igual(nomes().join(), "EVA ESCOLA", "associado 'escola diferente do cadastro': só a Eva");
  ev("vprAss", "NAO"); await t.assentar(80);
  b.igual(nomes().join(), "CAIO VELHO", "associado 'não associado': só o Caio");
  ev("vprAss", ""); await t.assentar(80);
  const dia = n => { const d = new Date(agora - n * DIA); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
  ev("vprDe", dia(12)); ev("vprAte", dia(4)); await t.assentar(80);
  b.igual(nomes().sort().join(), "EVA ESCOLA,FABI PRONTA".split(",").filter(n => n === "EVA ESCOLA").join(), "data de 12 a 4 dias atrás: só a Eva (10 dias)");
  ev("vprBusca", "ana", "input"); await t.assentar(80);
  b.igual(nomes().length, 0, "busca 'ana' dentro do intervalo de datas: ninguém (a Ana tem 3 dias)");
  doc.getElementById("vprLimpar").click(); await t.assentar(120);
  b.ok(nomes().length === 5 && doc.getElementById("vprBusca").value === "" && doc.getElementById("vprDe").value === "" && doc.getElementById("vprPer").value === "2027/1", "Limpar filtros volta ao padrão", nomes().join());

  b.fluxo("ordem e idade colorida");
  ev("vprOrd", "ANTIGO"); await t.assentar(80);
  b.igual(nomes()[0], "CAIO VELHO", "mais antigo primeiro: o Caio (80 dias)");
  ev("vprOrd", "NOVO"); await t.assentar(80);
  b.igual(nomes()[0], "FABI PRONTA", "mais novo primeiro: a Fabi (2 dias)");
  ev("vprOrd", "NOME"); await t.assentar(80);
  b.igual(nomes().join(), "ANA NOVA,BIA MEDIA,CAIO VELHO,EVA ESCOLA,FABI PRONTA", "A–Z");
  const cls = nome => [...doc.querySelectorAll("#vprTab tr[data-ids]")].find(tr => tr.querySelector("b").textContent === nome).querySelector(".idc").className;
  b.ok(/ v$/.test(cls("ANA NOVA")) && / a$/.test(cls("BIA MEDIA")) && / r$/.test(cls("CAIO VELHO")), "idade verde (3d), amarela (40d) e vermelha (80d)", [cls("ANA NOVA"), cls("BIA MEDIA"), cls("CAIO VELHO")].join(" | "));

  b.fluxo("ações em lote só com marcados");
  b.ok(doc.getElementById("vprAcoes").style.display === "none", "sem marcados: a barra (aprovar/pedir/lembrar) não aparece");
  const cx = nome => [...doc.querySelectorAll("#vprTab tr[data-ids]")].find(tr => tr.querySelector("b").textContent === nome).querySelector(".vpam-cx");
  const marcar = (nome, v) => { const c = cx(nome); c.checked = v; c.dispatchEvent(new win.Event("change", { bubbles: true })); };
  marcar("ANA NOVA", true); marcar("BIA MEDIA", true); await t.assentar(120);
  b.ok(doc.getElementById("vprAcoes").style.display === "flex" && /2 marcado/.test(doc.getElementById("vprNMarc").textContent), "marcando 2, a barra aparece", doc.getElementById("vprNMarc").textContent);
  b.ok(/Pedir o que falta \(2\)/.test(doc.getElementById("vprBtFalta").textContent) && doc.getElementById("vprBtAprovar").style.display === "none", "conta só os 2 marcados e esconde 'aprovar' (nenhum pronto marcado)", doc.getElementById("vprBtFalta").textContent);
  doc.querySelector("#vprInfo [data-todos]").click(); await t.assentar(150);
  b.ok(/5 marcado/.test(doc.getElementById("vprNMarc").textContent) && /Aprovar e enviar os prontos \(1\)/.test(doc.getElementById("vprBtAprovar").textContent), "'Marcar todos' marca os 5 e o pronto entra na conta", doc.getElementById("vprNMarc").textContent);

  doc.getElementById("vprLimpar").click(); await t.assentar(120);
  [...doc.querySelectorAll("#vprTab .vpam-cx")].forEach(c => { c.checked = false; c.dispatchEvent(new win.Event("change", { bubbles: true })); });
  ev("vprOrd", "ANTIGO"); await t.assentar(60);
  marcar("CAIO VELHO", true); marcar("BIA MEDIA", true); await t.assentar(150);
  b.fluxo("⋯ Mais");
  b.ok(!!doc.getElementById("vprMaisMenu"), "existe o menu ⋯ Mais");
  const mais = doc.getElementById("vprMaisMenu").textContent;
  b.ok(/Exportar/.test(mais) && /Imprimir/.test(mais), "Exportar e Imprimir moraram no menu", mais);
  if (process.env.VPR_HTML) require("fs").writeFileSync(process.env.VPR_HTML, "<!doctype html>" + doc.documentElement.outerHTML);
  b.resumo();
  process.exit(process.exitCode || 0);
})();
