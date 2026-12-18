/**
 * TELA — Pedidos de voucher por e-mail (VoucherPedidosEmailUI.html).
 *
 * DOM real (jsdom), backend real (gas.js), cliques reais. A caixa e a IA são
 * as simuladas de vpe-simulador.js.
 *
 * O QUE ESTE ARQUIVO PROVA, em ordem de importância:
 *   1. Que "Validar e enviar" manda o que está NO CAMPO, com o token.
 *   2. Que validar COM pendência não sai no primeiro clique: pede a
 *      justificativa, e só o segundo clique envia — com ela junto.
 *   3. Que o pedido de complemento envia o texto EDITADO, não o sugerido.
 *   4. Que cada estado mostra só os botões que fazem sentido (não associado
 *      não tem "Validar"; concluído não tem ação nenhuma).
 *   5. Que a origem de cada campo aparece ao lado dele.
 *
 * NÃO PROVA, e continua "não testado" pela REGRA Nº -1: aparência, CSS (o
 * jsdom não aplica folha de estilo), a prévia do PDF no iframe e o
 * Apps Script de verdade.
 */
const b = require("./base");
const dom = require("./dom");

if (!dom.jsdomDisponivel()) {
  b.fluxo("PEDIDOS POR E-MAIL · Tela");
  b.naoTestavel("tela de pedidos por e-mail", "jsdom não instalado — rode: npm install jsdom");
  b.resumo();
  process.exit(process.exitCode || 0);
}

const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");

const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
shA.appendRow(["11144477735", "ANA MARIA SOUZA", "SIM", "ana@exemplo.com", "27999990001", "COLEGIO ALFA"]);
shA.appendRow(["52998224725", "BEATRIZ LIMA COSTA", "SIM", "bia@exemplo.com", "27999990002", "ESCOLA BETA"]);

const SIM = require("./vpe-simulador").instalar(g, amb);
const { EXTRACOES, novaThread, CC, RG, base } = SIM;

EXTRACOES.ANA = base({ titular: { nome: "Ana Maria Souza", cpf: "" },
  anexos: [CC("ANA MARIA SOUZA", "11144477735", b.mes(-1), "COLEGIO ALFA LTDA"), RG(2, "ANA MARIA SOUZA", "11144477735")] });
novaThread("Voucher", "ana@exemplo.com", "Voucher de Pedagogia 2027/1. CASO:ANA", [SIM.pdf("cc.pdf"), SIM.jpg("rg.jpg")]);
EXTRACOES.BIA = base({ titular: { nome: "Beatriz Lima Costa", cpf: "52998224725" }, curso: "Enfermagem", area: "SAUDE",
  anexos: [RG(1, "BEATRIZ LIMA COSTA", "52998224725")] });
novaThread("Bolsa", "bia@exemplo.com", "Voucher 2027/1 Enfermagem. CASO:BIA", [SIM.jpg("rg.jpg")]);
EXTRACOES.FORA = base({ titular: { nome: "Fulano Fora", cpf: "15350946056" },
  anexos: [CC("FULANO FORA", "15350946056", b.mes(-1), "ESCOLA Z"), RG(2, "FULANO FORA", "15350946056")] });
novaThread("voucher", "fulano@exemplo.com", "Voucher da faculdade. CASO:FORA", [SIM.pdf("a.pdf"), SIM.pdf("b.pdf")]);
novaThread("voucher", "josiane@exemplo.com", "Quero voucher. CASO:FALHA", []);   // a IA sem crédito
SIM.ciclo();                       // o leitor, na conta da Secretaria, copia para a ponte
g.voucherPedidosLerAgora(TOKEN);
/* Recebidos em dias diferentes, para a ordem e o "há X dias" terem o que mostrar. */
(function () {
  const sh = g.vpeAba_();
  const dias = { "ana@exemplo.com": 0, "bia@exemplo.com": 4, "fulano@exemplo.com": 1, "josiane@exemplo.com": 2 };
  g.vpeLinhas_(sh).forEach(r => {
    if (dias[r.REMETENTE_EMAIL] === undefined) return;
    r.RECEBIDO_EM = new Date(Date.now() - dias[r.REMETENTE_EMAIL] * 86400000 - 3600000);
    g.vpeGravar_(r, sh);
  });
})();
const idDe = email => g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === email).ID_PEDIDO;

const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
const win = t.win, doc = t.doc;
/* 11/12/2026: a tela abre em "uma ficha por pessoa"; este teste cobre o modo "um cartão por e-mail" (o de antes). */
doc.getElementById("vpeFVer").value = "email";
/* A outra aba é a tela de Gestão de Bolsas (Scripts_Certificado). Aqui só o
   contêiner dela, para provar que a aba esconde e mostra. */
const solic = doc.createElement("div"); solic.id = "secCertificadoAdmin"; solic.textContent = "Gestão de Bolsas";
doc.body.appendChild(solic);
const el = id => doc.getElementById(id);
const botao = rot => Array.from(doc.querySelectorAll("#vpeMAcoes button")).find(x => x.textContent.trim() === rot);
/* Desenho de 09/12/2026: primeiro a Secretaria decide Associado / Não associado (sem pré-seleção),
   depois conferir e emitir. Estes ajudantes fazem o mesmo caminho do clique. */
const decidir = async (v, conferi) => {
  t.clicar("#vpeMSind [data-arg='" + v + "']");
  await t.assentar(60);
  if (conferi && doc.getElementById("vpeMConferi")) t.marcar("#vpeMConferi", true);
};
const rotulos = () => Array.from(doc.querySelectorAll("#vpeMAcoes button")).map(x => x.textContent.trim());

(async function () {
  b.fluxo("PEDIDOS POR E-MAIL · Tela · 1. O painel");
  win.VPE.carregar();
  await t.assentar(60);

  b.passo("0. Com pedido esperando, abre na aba de Pedidos");
  b.ok(el("vpeSecao").style.display !== "none", "a aba de Pedidos está visível");
  b.igual(solic.style.display, "none", "e a Gestão de Bolsas fica escondida");
  b.igual(t.texto("#vpeAbaBadge"), "4", "a aba mostra quantos esperam");
  t.clicar(el("vpeAbaSolicitacoes"));
  b.ok(el("vpeSecao").style.display === "none" && solic.style.display === "", "a outra aba troca a tela");
  win.VPE.carregar(); await t.assentar(60);
  b.ok(solic.style.display === "", "e recarregar não desfaz a escolha de quem está usando");
  t.clicar(el("vpeAbaPedidos"));
  b.ok(el("vpeSecao").style.display !== "none", "e volta para Pedidos");

  b.passo("1. Os cards mostram a fila");
  const cards = Array.from(doc.querySelectorAll("#vpeCards .vpe-card")).map(c => c.textContent.replace(/\s+/g, " ").trim());
  b.igual(cards.length, 4, "só os 4 cards que pedem ação");
  b.ok(cards.some(c => /^1\D.*Prontos para validar/.test(c)), "1 pronto", cards.join(" | "));
  b.ok(cards.some(c => /^1\D.*Falta documento/.test(c)), "1 com falta de documento");
  b.ok(cards.some(c => /^1\D.*Não encontrado/.test(c)), "1 não encontrado");
  b.ok(/Aguardando associado: 0/.test(t.texto("#vpeMini")) && /Concluídos hoje: 0/.test(t.texto("#vpeMini")),
    "os dois informativos numa linha fina", t.texto("#vpeMini"));
  b.igual(doc.querySelectorAll("#vpeLista .vpe-item").length, 4, "e a lista traz os 4");

  b.passo("1a. A lista abre como caixa de entrada (mais recente primeiro); 'por situação' põe a urgência na frente");
  const nomesPadrao = Array.from(doc.querySelectorAll("#vpeLista .vpe-item-nome")).map(x => x.textContent);
  b.ok(/ANA/i.test(nomesPadrao[0]) && /FULANO/i.test(nomesPadrao[1]) && /BEATRIZ/i.test(nomesPadrao[3]),
    "por padrão: o recebido hoje (Ana) primeiro e o mais antigo (Bia, 4 dias) por último", nomesPadrao.join(" | "));
  el("vpeFOrdem").value = "situacao";
  el("vpeFOrdem").dispatchEvent(new win.Event("change", { bubbles: true }));
  await t.assentar(30);
  const nomes = Array.from(doc.querySelectorAll("#vpeLista .vpe-item-nome")).map(x => x.textContent);
  b.ok(/ANA/i.test(nomes[0]), "o pronto vem primeiro", nomes.join(" | "));
  b.ok(/josiane/i.test(nomes[1]) || /Y\b/.test(nomes[1]) || nomes[1].indexOf("⚪") > -1, "depois o que precisa de você");
  b.ok(/BEATRIZ|bia/i.test(nomes[2]), "depois o que falta documento");
  b.ok(/FULANO/i.test(nomes[3]), "por último o não encontrado");
  const itemBia = Array.from(doc.querySelectorAll("#vpeLista .vpe-item")).find(x => /bia@/.test(x.textContent));
  b.ok(/há 4 dias/.test(itemBia.textContent), "a Bia espera há 4 dias", itemBia.textContent.slice(0, 120));
  b.ok(itemBia.querySelector(".vpe-espera.longa"), "e, passados 3 dias, o tempo aparece em vermelho");

  b.passo("1b'. O erro da IA aparece UMA vez, dizendo o que vai acontecer");
  const itemJo = Array.from(doc.querySelectorAll("#vpeLista .vpe-item")).find(x => /josiane@/.test(x.textContent));
  b.ok(/será lido de novo sozinho/.test(itemJo.textContent), "diz que será relido", itemJo.textContent.slice(0, 200));
  b.igual((itemJo.textContent.match(/sobrecarga/g) || []).length, 1, "e o motivo aparece uma vez só");
  const itemAna = Array.from(doc.querySelectorAll("#vpeLista .vpe-item")).find(x => /ana@/.test(x.textContent));
  b.ok(/Tudo conferido/.test(itemAna.textContent), "o pronto diz em uma frase que está tudo conferido");
  b.ok(!/·\s*·/.test(itemJo.textContent), "sem separador solto quando falta dado", itemJo.textContent.slice(0, 120));
  b.ok(/2026\/2 e 2027\/1/.test(t.texto("#vpeSub")), "o topo diz os semestres abertos");
  b.ok(t.chamadas.some(c => c.fn === "voucherPedidosPainel" && c.args[c.args.length - 1] === TOKEN), "com o token de sessão");

  b.passo("1b. Leitura automática desligada: o administrador liga pela tela");
  const btnG = el("vpeBtnGatilho");
  b.ok(btnG && btnG.style.display !== "none", "o botão 'Ligar leitura automática' aparece para o administrador");
  t.clicar(btnG);
  await t.assentar(80);
  const lig = t.chamadas.filter(c => c.fn === "instalarGatilhoVoucherPedidosEmail").pop();
  b.ok(lig && lig.args[lig.args.length - 1] === TOKEN, "chama o instalador com o token de sessão");
  b.igual(amb.triggers.filter(x => x.fn === "voucherPedidosLerCaixaAgendado").length, 1, "e o gatilho foi criado");
  b.ok(el("vpeBtnGatilho").style.display === "none", "e o botão some depois de ligado");

  b.passo("2. Clicar num card filtra; clicar de novo desfaz");
  t.clicar(Array.from(doc.querySelectorAll("#vpeCards .vpe-card")).find(c => /Falta documento/.test(c.textContent)));
  b.igual(doc.querySelectorAll("#vpeLista .vpe-item").length, 1, "só o de falta de documento");
  t.clicar(Array.from(doc.querySelectorAll("#vpeCards .vpe-card")).find(c => /Falta documento/.test(c.textContent)));
  b.igual(doc.querySelectorAll("#vpeLista .vpe-item").length, 4, "e volta aos 4");

  b.fluxo("PEDIDOS POR E-MAIL · Tela · 2. O pedido pronto");
  b.passo("3. Abrir mostra a conversa, os anexos e a origem de cada campo");
  win.VPE.abrir(idDe("ana@exemplo.com"));
  await t.assentar(60);
  b.ok(el("vpeModal").classList.contains("aberto"), "o modal abriu");
  b.ok(/Pedagogia 2027\/1/.test(t.texto("#vpeMMensagens")), "a mensagem da associada aparece");
  b.igual(doc.querySelectorAll("#vpeMAnexos .sg-anexo").length, 2, "os 2 anexos listados");
  b.ok(/Contracheque/.test(t.texto("#vpeMAnexos")), "com o tipo que a IA identificou, como etiqueta");
  b.igual(t.texto("#vpeMAnexosTit"), "Anexos (2)", "e a contagem no título");
  b.ok(doc.querySelector("#vpeMMensagens .sg-quem b") && /ana@exemplo\.com/.test(t.texto("#vpeMMensagens .sg-quem b")),
    "sem nome no remetente, o cabeçalho mostra o e-mail");
  const cpfCampo = doc.querySelector("#vpeMCampos [data-k='cpf']");
  b.igual(cpfCampo.value, "11144477735", "CPF preenchido");
  b.ok(/lido no documento anexo/.test(cpfCampo.parentNode.textContent), "com a origem ao lado");
  b.ok(/70%/.test(t.texto("#vpeMPct")), "percentual pela regra da convenção");
  b.ok(/Tudo conferido/.test(t.texto("#vpeMPend")), "sem pendência, diz que está tudo conferido");
  b.ok(!botao("🎓 Emitir e enviar"), "sem decidir a situação sindical não há botão de emitir", rotulos().join(", "));
  b.ok(!doc.querySelector("#vpeMSind .on-assoc") && !doc.querySelector("#vpeMSind .on-nao"), "nenhuma opção vem pré-marcada");
  b.ok(/Base do sindicato: encontrada/.test(t.texto("#vpeMSind")), "a base aparece só como pista");
  await decidir("ASSOCIADO", false);
  b.ok(botao("👁 Ver prévia do certificado") && !botao("🎓 Emitir e enviar"), "associado: primeiro a prévia; emitir e enviar só depois dela", rotulos().join(", "));
  await t.assentar(60);
  b.ok(/Percentual 70%/.test(t.texto("#vpeMRegras")) && /Nenhum voucher anterior/.test(t.texto("#vpeMRegras")), "as regras ao vivo aparecem ao marcar Associado", t.texto("#vpeMRegras"));
  b.ok(/Conferi a leitura da IA/.test(t.texto("#vpeMAcoes")) && /ana@exemplo\.com/.test(t.texto("#vpeMAcoes")),
    "o aviso diz o que o clique significa e para quem vai");
  b.ok(!botao("Conferir e só emitir") && !botao("Salvar e reconferir") && !botao("Descartar") && !botao("Encaminhar à sede"),
    "sem os botões antigos (só emitir, salvar e reconferir, descartar, sede)");
  const _n0 = t.chamadas.filter(c => c.fn === "voucherPedidosPrevia").length;
  t.clicar(botao("👁 Ver prévia do certificado"));
  await t.assentar(30);
  b.igual(t.chamadas.filter(c => c.fn === "voucherPedidosPrevia").length, _n0, "sem marcar 'Conferi' o clique não cria nem mostra prévia");
  const nAnexo = () => t.chamadas.filter(c => c.fn === "voucherPedidosAnexo").length;
  b.igual(nAnexo(), 1, "a prévia abre sozinha ao abrir o pedido");
  const sel = doc.querySelector("#vpeMAnexos .sg-anexo.sel");
  b.ok(sel && /Contracheque/.test(sel.textContent), "com a prova de vínculo (contracheque), destacada", sel && sel.textContent);
  win.sisgepPreviaAnexo = (c, r) => { c.textContent = "PREVIA:" + r.nome; };
  t.clicar(sel.querySelector("[data-vpe='verAnexo']"));
  await t.assentar(60);
  b.igual(nAnexo(), 1, "'Ver' de novo no mesmo anexo não volta ao servidor (fica guardado)");
  const outro = Array.from(doc.querySelectorAll("#vpeMAnexos .sg-anexo")).find(x => x !== sel);
  t.clicar(outro.querySelector("[data-vpe='verAnexo']"));
  await t.assentar(60);
  b.igual(nAnexo(), 2, "'Ver' no outro anexo busca no servidor");
  b.ok(outro.classList.contains("sel") && !sel.classList.contains("sel"), "e o destaque passa para ele");
  b.ok(/^PREVIA:/.test(t.texto("#vpeMPrev")), "e mostra a prévia");

  const vis = k => doc.querySelector("#vpeMCampos [data-campo='" + k + "']").style.display !== "none";
  b.igual(doc.querySelector("#vpeMCampos [data-k='tipoBeneficiario']").value, "TITULAR", "voucher para a titular");
  b.ok(!vis("nomeBeneficiario") && !vis("dataNascimento") && !vis("ordemFilho"), "os campos do beneficiário não aparecem");
  const selB = doc.querySelector("#vpeMCampos [data-k='tipoBeneficiario']");
  selB.value = "FILHO"; selB.dispatchEvent(new win.Event("change", { bubbles: true }));
  b.ok(vis("nomeBeneficiario") && vis("dataNascimento") && vis("ordemFilho"), "trocou para FILHO: aparecem os três");
  selB.value = "CONJUGE"; selB.dispatchEvent(new win.Event("change", { bubbles: true }));
  b.ok(vis("nomeBeneficiario") && !vis("ordemFilho"), "cônjuge: nome e nascimento, sem ordem do filho");
  selB.value = "TITULAR"; selB.dispatchEvent(new win.Event("change", { bubbles: true }));
  b.ok(!vis("nomeBeneficiario"), "de volta a TITULAR: somem de novo");

  b.passo("4. Validar manda o que está NO CAMPO");
  t.digitar(doc.querySelector("#vpeMCampos [data-k='rg']"), "9.999.999");
  t.marcar("#vpeMConferi", true);
  t.clicar(botao("👁 Ver prévia do certificado"));
  await t.assentar(150);
  const prev = t.chamadas.filter(c => c.fn === "voucherPedidosPrevia").pop();
  b.ok(prev && prev.args[1].rg === "9.999.999", "a prévia sai com o RG corrigido na tela");
  b.ok(doc.getElementById("vpeMPreviaBox").style.display !== "none" && doc.getElementById("vpeMPreviaFrame").srcdoc.length > 100,
    "a prévia do certificado aparece no modal", String(doc.getElementById("vpeMPreviaFrame").srcdoc).slice(0, 60));
  b.ok(botao("🎓 Emitir e enviar") && botao("← Corrigir dados") && !botao("👁 Ver prévia do certificado"), "depois da prévia: emitir e enviar ou corrigir", rotulos().join(", "));
  b.ok(g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "ana@exemplo.com").PROTOCOLO, "a solicitação já existe (a prévia vem dela), ainda sem emitir");
  t.clicar(botao("🎓 Emitir e enviar"));
  await t.assentar(80);
  /* 15/12/2026 ("Esse é o padrão que deve sair no email"): Emitir e enviar gera o certificado e abre o envio da Nova
     solicitação (t364); o pedido é concluído quando o envio fica registrado. */
  const val = t.chamadas.filter(c => c.fn === "voucherPedidosSalvarAprovar").pop();
  b.ok(val, "a tela chamou voucherPedidosSalvarAprovar");
  b.igual(val && val.args[1].rg, "9.999.999", "com o RG corrigido na tela");
  b.ok(val && val.args[3] === TOKEN, "e o token");
  const protAna = g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "ana@exemplo.com").PROTOCOLO;
  b.igual(g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "ana@exemplo.com").ESTADO, "EMITIDO", "certificado gerado; o pedido espera o envio");
  b.ok(!el("vpeModal").classList.contains("aberto"), "e o modal fechou");
  g.voucherRegistrarEnvio_(protAna, "EMAIL", "ana@exemplo.com", { email: "secretaria@sindeducacao.com" });   // o Enviar da tela da Nova
  g.voucherPedidosConcluirEnviados(TOKEN);
  b.igual(g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "ana@exemplo.com").ESTADO, "CONCLUIDO", "enviado: o pedido foi concluído");

  b.fluxo("PEDIDOS POR E-MAIL · Tela · 3. Falta documento");
  b.passo("5. A resposta sugerida aparece e pode ser editada");
  win.VPE.abrir(idDe("bia@exemplo.com"));
  await t.assentar(60);
  b.ok(/último contracheque/.test(el("vpeMResposta").value), "a resposta pede o contracheque");
  b.ok(/Comprovante de vínculo não anexado/.test(t.texto("#vpeMPend")), "a pendência aparece");
  await decidir("ASSOCIADO", true);
  b.ok(botao("✉ Pedir o que falta") && botao("👁 Ver prévia do certificado"), "os dois caminhos", rotulos().join(", "));

  b.passo("5b. A lista do que falta: o sistema já marcou; marcar/desmarcar monta o texto");
  const chk = id => doc.querySelector("#vpeMFalta .vpe-falta-chk[data-id='" + id + "']");
  b.ok(el("vpeMFaltaBox").style.display !== "none", "a lista do que falta aparece");
  b.ok(chk("VINCULO") && chk("VINCULO").checked, "o comprovante de vínculo veio marcado pelo sistema");
  b.ok(chk("DOC_ID") && !chk("DOC_ID").checked, "o RG, que ela mandou, veio desmarcado");
  t.marcar("#vpeMFalta .vpe-falta-chk[data-id='CPF']", true);
  await t.assentar(10);
  b.ok(/• Número do CPF;/.test(el("vpeMResposta").value), "marcar CPF acrescenta o item no e-mail");
  b.ok(/Comprovante de vínculo/.test(el("vpeMResposta").value) && /Marcelha Aline/.test(el("vpeMResposta").value) && !/Wanderson N Castelo/.test(el("vpeMResposta").value),
    "o resto do modelo continua, com a assinatura padrão da Secretaria (09/12/2026), não a de quem está logado");
  t.marcar("#vpeMFalta .vpe-falta-chk[data-id='CPF']", false);
  await t.assentar(10);
  b.ok(!/Número do CPF/.test(el("vpeMResposta").value), "desmarcar tira");

  b.passo("5c. Editou o texto à mão: mudar os itens NÃO apaga a edição, só avisa");
  t.digitar("#vpeMResposta", el("vpeMResposta").value + "\nObs.: pode mandar foto legível.");
  await t.assentar(10);
  b.ok(el("vpeMTextoEditado").style.display !== "none", "aparece 'Texto alterado à mão'");
  t.marcar("#vpeMFalta .vpe-falta-chk[data-id='CURSO']", true);
  await t.assentar(10);
  b.ok(/pode mandar foto legível/.test(el("vpeMResposta").value), "a edição ficou");
  b.ok(el("vpeMTextoAviso").style.display !== "none", "e aparece o aviso para refazer pelos itens");
  t.clicar("#vpeMVoltarModelo");
  await t.assentar(10);
  b.ok(!/pode mandar foto legível/.test(el("vpeMResposta").value) && /• Nome do curso;/.test(el("vpeMResposta").value),
    "'Voltar ao modelo' refaz pelo modelo, com o item novo");
  t.marcar("#vpeMFalta .vpe-falta-chk[data-id='CURSO']", false);
  await t.assentar(10);

  b.passo("6. Validar com pendência pede justificativa antes");
  const antes = t.chamadas.filter(c => c.fn === "voucherPedidosPrevia").length;
  t.marcar("#vpeMConferi", true);
  t.clicar(botao("👁 Ver prévia do certificado"));
  await t.assentar(30);
  b.igual(t.chamadas.filter(c => c.fn === "voucherPedidosPrevia").length, antes, "o primeiro clique NÃO cria solicitação nem mostra prévia");
  b.ok(el("vpeMJustBox").style.display !== "none", "mostra o campo de justificativa");
  b.ok(/validar com pendência/.test(t.texto("#vpeMJustTitulo")), "perguntando por que validar");

  b.passo("7. O complemento envia o texto EDITADO");
  el("vpeMResposta").value = "Olá, Beatriz! Falta só o contracheque de setembro. Obrigada!";
  t.clicar(botao("✉ Pedir o que falta"));
  await t.assentar(80);
  const resp = t.chamadas.filter(c => c.fn === "voucherPedidosResponder").pop();
  b.igual(resp && resp.args[1], "COMPLEMENTO", "tipo complemento");
  b.igual(resp && resp.args[2], "Olá, Beatriz! Falta só o contracheque de setembro. Obrigada!", "com o texto editado");
  SIM.ciclo();                     // e o leitor envia o que ficou na fila
  const saiu = amb.outbox.filter(m => m.via === "reply" && m.to === "bia@exemplo.com").pop();
  b.ok(saiu && /contracheque de setembro/.test(saiu.htmlBody), "e foi isso que saiu no e-mail");
  b.ok(resp && resp.args[3] && Array.isArray(resp.args[3].sugeridos) && resp.args[3].sugeridos.indexOf("VINCULO") > -1,
    "a tela mandou junto o que o sistema tinha sugerido");
  const corr = JSON.parse(g.vpeLinhas_().find(r => r.REMETENTE_EMAIL === "bia@exemplo.com").CORRECOES_JSON || "[]").pop();
  b.ok(corr && corr.textoMudou === true, "fica registrado que o texto foi mudado à mão (para o sistema aprender)");
  b.ok(corr && corr.por, "e quem mudou", corr && corr.por);

  b.fluxo("PEDIDOS POR E-MAIL · Tela · 4. Não encontrado");
  b.passo("8. Não encontrado na base NÃO trava: a Secretaria decide");
  win.VPE.abrir(idDe("fulano@exemplo.com"));
  await t.assentar(60);
  b.ok(!botao("🎓 Emitir e enviar") && !botao("📍 Enviar orientação presencial"), "antes de decidir não há ação", rotulos().join(", "));
  b.ok(/Base do sindicato: não encontrada\. Isso não decide/.test(t.texto("#vpeMSind")), "a tela diz que não achar na base não decide");

  b.passo("8b. Marcar Associado num não encontrado registra a confirmação e libera a emissão");
  t.clicar("#vpeMSind [data-arg='ASSOCIADO']");
  await t.assentar(120);
  b.ok(t.chamadas.some(c => c.fn === "voucherPedidosConfirmarAssociado"), "a tela registrou a confirmação manual de associado");
  b.ok(/associado confirmado por/.test(t.texto("#vpeMSub")), "o pedido mostra quem confirmou", t.texto("#vpeMSub"));
  b.ok(doc.querySelector("#vpeMSind .on-assoc"), "e Associado continua marcado depois de reconferir");
  b.ok(botao("👁 Ver prévia do certificado"), "a emissão fica disponível (pela prévia)", rotulos().join(", "));

  b.passo("9. Não associado: um clique envia a orientação presencial (texto do usuário, saudação pelo turno)");
  g.VPE_RECESSO.fim = new Date(2000, 0, 1);   // 18/12/2026: aqui se confere a mensagem padrão; o recesso, no t380
  await decidir("NAO_ASSOCIADO", false);
  const txt = el("vpeMResposta").value;
  b.ok(/^(Bom dia|Boa tarde|Boa noite)!/.test(txt), "abre com a saudação do turno", txt.slice(0, 20));
  b.ok(/Verificamos que você não consta como associado ao SINDEDUCAÇÃO-ES/.test(txt) &&
    /das 9h às 10h ou das 15h às 16h/.test(txt) && /prazo para retirada do voucher é de até 15 dias úteis/.test(txt),
    "o texto é o aprovado");
  b.ok(/Marcelha Aline/.test(txt), "assinatura padrão da Secretaria");
  b.ok(botao("📍 Enviar orientação presencial") && !botao("🎓 Emitir e enviar"), "só o envio da orientação", rotulos().join(", "));
  b.ok(el("vpeMDados").style.display === "none", "os campos da emissão somem");
  b.ok(el("vpeMVoltarModelo").style.display === "none", "e o 'Voltar ao modelo' (do pedir o que falta) some, para não apagar a orientação");
  t.clicar(botao("📍 Enviar orientação presencial"));
  await t.assentar(80);
  const sede = t.chamadas.filter(c => c.fn === "voucherPedidosResponder").pop();
  b.ok(sede && sede.args[1] === "SEDE" && /Verificamos que você não consta/.test(sede.args[2]), "enviou como SEDE com esse texto");


  b.fluxo("PEDIDOS POR E-MAIL · Tela · 5. Concluído");
  b.passo("10. Pedido concluído não tem ação, e os campos ficam travados");
  win.VPE.abrir(idDe("ana@exemplo.com"));
  await t.assentar(60);
  b.igual(rotulos(), ["Voltar"], "só o botão de voltar");
  b.ok(doc.querySelector("#vpeMCampos [data-k='cpf']").disabled, "campos travados");

  b.naoTestavel("aparência, CSS e a prévia do PDF no iframe", "jsdom não desenha — conferir no navegador");
  b.resumo();
})();
