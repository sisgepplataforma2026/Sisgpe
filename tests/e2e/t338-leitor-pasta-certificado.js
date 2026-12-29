/**
 * O LEITOR TAMBÉM LÊ A PASTA "CERTIFICADO 2027-1" — 09/12/2026.
 * O usuário: "pode incluir a pasta certificados 2027-1" (só tem pedido de
 * voucher). A Marcela tira o pedido da caixa de entrada e o põe nessa etiqueta;
 * o leitor só buscava a caixa de entrada dos últimos 60 dias.
 *
 * Prova, com o leitor de verdade e o Gmail simulado: pedido só na etiqueta
 * entra na ponte; o que já tem resposta nossa NÃO volta como pendente; o que
 * está na caixa E na etiqueta não duplica; a caixa de entrada segue igual.
 */
const b = require("./base");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const SIM = require("./vpe-simulador").instalar(g, amb);
const { novaThread, EXTRACOES, base, pdf } = SIM;
const L = SIM.leitor;
const entrada = () => L.leitorLinhas_(SIM.aba("Entrada"));
const naPonte = th => entrada().some(r => String(r.THREAD_ID) === th.id);
const ROT = "CERTIFICADO 2027-1";
L.GmailApp.createLabel(ROT);

b.fluxo("LEITOR · pasta CERTIFICADO 2027-1");

b.passo("1. Pedido só na etiqueta (arquivado, fora da caixa) entra na ponte");
const thSo = novaThread("Voucher 2027/1", "ana@exemplo.com", "Quero o voucher de Pedagogia. CASO:ANA", [pdf("contracheque.pdf")]);
EXTRACOES.ANA = base({});
thSo.etiquetas.push(ROT); thSo.arquivada = true;
thSo.msgs[0].getDate = () => new Date(Date.now() - 90 * 86400000);   // além dos 60 dias
SIM.ciclo();
b.ok(naPonte(thSo), "o pedido da etiqueta, com 90 dias, foi copiado");
b.ok(SIM.consultas.some(q => /^label:CERTIFICADO-2027-1$/.test(q)), "a busca por etiqueta foi feita", SIM.consultas.join(" | "));

b.passo("2. Já respondido pela Secretaria (última mensagem nossa): não vira pendente");
const thResp = novaThread("Solicitação de voucher", "bia@exemplo.com", "Quero o voucher. CASO:BIA", [pdf("c.pdf")]);
EXTRACOES.BIA = base({});
SIM.responder(thResp, "Marcelha <secretaria@sindeducacao.com>", "Segue o certificado.", [pdf("certificado.pdf")]);
thResp.etiquetas.push(ROT); thResp.arquivada = true;
const ia = SIM.chamadasIALeitor.length;
SIM.ciclo();
b.ok(!naPonte(thResp), "conversa já respondida não foi para a ponte");
b.igual(SIM.chamadasIALeitor.length, ia, "e nem gastou IA");
SIM.ciclo();
b.ok(!naPonte(thResp), "no ciclo seguinte continua de fora");

b.passo("3. Se a pessoa escreve de novo depois da resposta, volta");
SIM.responder(thResp, "bia@exemplo.com", "Faltou o certificado da minha filha também. CASO:BIA");
SIM.ciclo();
b.ok(naPonte(thResp), "mensagem nova depois da nossa traz o pedido de volta");

b.passo("4. Na caixa de entrada E na etiqueta: uma linha só");
const thAmbos = novaThread("Voucher", "caio@exemplo.com", "Quero o voucher. CASO:CAIO", [pdf("c.pdf")]);
EXTRACOES.CAIO = base({});
thAmbos.etiquetas.push(ROT);
SIM.ciclo(); SIM.ciclo();
b.igual(entrada().filter(r => String(r.THREAD_ID) === thAmbos.id).length, 1, "sem duplicar");

b.passo("5. A etiqueta com problema não derruba a caixa de entrada");
const gs = L.GmailApp.search;
L.GmailApp.search = q => { if (/^label:/.test(q)) throw new Error("etiqueta inexistente"); return gs(q); };
const thNovo = novaThread("Voucher", "duda@exemplo.com", "Quero o voucher. CASO:DUDA", [pdf("c.pdf")]);
EXTRACOES.DUDA = base({});
SIM.ciclo();
L.GmailApp.search = gs;
b.ok(naPonte(thNovo), "o pedido da caixa de entrada foi copiado mesmo assim");

b.passo("6. Só o e-mail do semestre corrente (23/12/2026: a partir de 01/10/2026; março não entra)");
const thMar = novaThread("Voucher", "eva@exemplo.com", "Quero o voucher. CASO:EVA", [pdf("c.pdf")]);
EXTRACOES.EVA = base({});
thMar.etiquetas.push(ROT); thMar.arquivada = true;
thMar.msgs[0].getDate = () => new Date(2026, 2, 19, 14, 29);
SIM.ciclo();
b.ok(!naPonte(thMar), "conversa só com e-mail de março (antes de 01/10/2026) não vira pedido");
const thNov = novaThread("Voucher", "fabi@exemplo.com", "Quero o voucher. CASO:FABI", [pdf("c.pdf")]);
EXTRACOES.FABI = base({});
thNov.etiquetas.push(ROT); thNov.arquivada = true;
thNov.msgs[0].getDate = () => new Date(2026, 10, 9, 12, 0);
SIM.ciclo();
b.ok(naPonte(thNov), "e-mail de 09/11/2026 (dentro do semestre) entra normalmente");

b.resumo();
