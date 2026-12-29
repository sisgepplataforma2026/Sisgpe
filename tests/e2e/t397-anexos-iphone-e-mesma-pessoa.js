/**
 * t397 — 28/12/2026, caso John Campos: "Mas não vejo, não aparece" → "Pode ajustar".
 *  A) o LEITOR (o de verdade) copia as fotos e os PDFs que o iPhone põe dentro do texto, sem logo de assinatura;
 *  B) os e-mails já lidos são recuperados uma vez, sem mudar o que já estava gravado;
 *  C) os documentos mandados depois, em outro e-mail da mesma pessoa, entram no pedido aberto — e o RH que pede para vários não mistura.
 * NÃO PROVA: a API do Gmail de verdade (aqui é simulada), a leitura das fotos reais, a tela.
 */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base");
const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
g.PropertiesService.getScriptProperties().setProperty("ANTHROPIC_API_KEY", "chave-de-teste");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
const CPF_J = "11144477735", CPF_R1 = "52998224725", CPF_R2 = "39053344705";
shA.appendRow([CPF_J, "JOAO EXEMPLO TESTE", "SIM", "joao@icloud.com", "27999990001", "COLEGIO ALFA"]);
shA.appendRow([CPF_R1, "RITA EXEMPLO UM", "SIM", "r1@exemplo.com", "27999990002", "COLEGIO ALFA"]);
shA.appendRow([CPF_R2, "RAUL EXEMPLO DOIS", "SIM", "r2@exemplo.com", "27999990003", "COLEGIO ALFA"]);
const SIM = require("./vpe-simulador").instalar(g, amb), { EXTRACOES, novaThread, responder, CC, RG, base, dentro, pdf } = SIM;
const L = SIM.leitor, PL = L.PropertiesService.getScriptProperties();
PL.setProperty("EMBUTIDOS_CURSOR_2", "FEITO");   // a recuperação é testada à parte
const linha = (aba, th) => g.vpeLinhas_(SIM.aba(aba)).find(r => r.THREAD_ID === th.id);
const anexosDe = (aba, th) => JSON.parse(linha(aba, th).ANEXOS_JSON);
const pedidoDa = th => g.vpeLinhas_().find(r => r.THREAD_ID === th.id);
const ler = () => { SIM.ciclo(); g.voucherPedidosLerCaixaAgendado(); };

b.fluxo("A) o leitor traz o que vem dentro do texto");
EXTRACOES.J = () => base({ titular: { nome: "", cpf: "" }, beneficiario: { tipo: "TITULAR", nome: "", data_nascimento: "" }, curso: "Pedagogia" });
const t1 = novaThread("Voucher 2027/1", "João Exemplo <joao@icloud.com>", "Quero o voucher de Pedagogia. CASO:J",
  [dentro("image0.jpeg"), dentro("contracheque.pdf", "application/pdf", 90), pdf("separado.pdf"),
   dentro("image001.png", "image/png", 30), dentro("cfd3625a.png", "image/png", 80), dentro("emoji.gif", "image/gif", 40), dentro("icone.png", "image/png", 3)]);
SIM.ciclo();
let ax = anexosDe("Entrada", t1);
b.igual(ax.map(a => a.nome).join(","), "separado.pdf,image0.jpeg,contracheque.pdf", "o separado continua na 1ª posição; foto e PDF do iPhone entram; logo, figurinha e ícone não");
b.ok(ax.every(a => a.fileId), "todos guardados no Drive");
b.igual(L.leitorEhEnfeite_("image001.jpg", "image/jpeg", 900 * 1024), false, "imagem grande colada pelo Outlook é documento: fica");
b.igual(L.leitorEhEnfeite_("logo-contracheque.pdf", "application/pdf", 9000), false, "PDF nunca é tratado como logo");

b.fluxo("a API do Gmail fora do ar não para o leitor");
const get0 = L.Gmail.Users.Messages.get;
L.Gmail.Users.Messages.get = () => { throw new Error("serviço indisponível"); };
const mm = L.leitorAnexosDaMensagem_(t1.msgs[0]);
b.igual(mm.map(a => a.getName().replace(/^T1_M1_\d+_/, "")).join(","), ax.map(a => a.nome).join(","), "mesma lista pelo caminho de reserva", mm.map(a => a.getName()).join(","));
L.Gmail.Users.Messages.get = get0;

b.fluxo("abrir a conversa e baixar o anexo ao vivo (API da Caixa) usam a mesma posição");
const conv = L.CAIXA_API_OPS.conversa({ id: t1.id });
b.igual(conv.msgs[0].anexos.length, 3, "a conversa aberta mostra os 3");
b.igual(L.CAIXA_API_OPS.anexo({ msgId: t1.msgs[0].getId(), pos: 2 }).nome, conv.msgs[0].anexos[2].nome, "a posição 2 abre o 3º da lista");

b.fluxo("B) recuperar os e-mails já lidos antes da correção");
const shE = SIM.aba("Entrada"), rw = linha("Entrada", t1);
const soSeparado = JSON.parse(rw.ANEXOS_JSON).slice(0, 1);
rw.ANEXOS_JSON = JSON.stringify(soSeparado); L.leitorGravar_(shE, rw);
g.voucherPedidosLerAgora(TOKEN);
b.igual(JSON.parse(pedidoDa(t1).ANEXOS_JSON).length, 1, "o pedido só via o separado");
const tAlheio = novaThread("Relação nominal", "escola@colegio.com.br", "Segue. TIPO:FINANCEIRO", [dentro("foto.jpeg")]);
SIM.ciclo();
const ra = linha("Caixa", tAlheio); ra.ANEXOS_JSON = "[]"; L.leitorGravar_(SIM.aba("Caixa"), ra);
const antesE = linha("Entrada", t1);
PL.deleteProperty("EMBUTIDOS_CURSOR_2");
const rec = L.leitorRecuperarEmbutidos_();
b.igual(rec.recuperados, 2, "dois recuperados", JSON.stringify(rec));
const depoisE = linha("Entrada", t1);
b.igual(JSON.stringify(JSON.parse(depoisE.ANEXOS_JSON)[0]), JSON.stringify(soSeparado[0]), "o que já estava copiado não mudou");
b.ok(String(depoisE.ATUALIZADO_EM) === String(antesE.ATUALIZADO_EM) && depoisE.MENSAGENS_JSON === antesE.MENSAGENS_JSON, "data e texto iguais");
b.igual(linha("Caixa", tAlheio).ANEXOS_JSON, "[]", "e-mail de quem não pediu voucher não é mexido");
b.igual(PL.getProperty("EMBUTIDOS_CURSOR_2"), "FEITO", "marcou como feito"); b.igual(L.leitorRecuperarEmbutidos_(), null, "e nunca mais roda");

b.fluxo("o pedido é relido com o que foi recuperado");
const envios0 = amb.outbox.length;
g.voucherPedidosLerCaixaAgendado();
let pj = pedidoDa(t1);
b.igual(JSON.parse(pj.ANEXOS_JSON).length, 3, "o pedido agora lista os 3", pj.ANEXOS_JSON);
const ia0 = SIM.chamadasIA.length;
g.voucherPedidosLerCaixaAgendado();
b.igual(SIM.chamadasIA.length, ia0, "na leitura seguinte não relê de novo");

b.fluxo("C) o documento mandado depois, em outro e-mail, entra no pedido");
EXTRACOES.J = () => base({ titular: { nome: "João Exemplo Teste", cpf: CPF_J }, curso: "Pedagogia",
  anexos: [CC("JOAO EXEMPLO TESTE", CPF_J, b.mes(-1), "COLEGIO ALFA"), Object.assign(RG(4, "JOAO EXEMPLO TESTE", CPF_J), {})] });
const t2 = novaThread("Documento que faltaram", "João Exemplo <joao@icloud.com>", "Enviado do meu iPhone", [dentro("image0.jpeg", "image/jpeg", 300), dentro("image1.jpeg", "image/jpeg", 310)]);
ler();
b.igual(linha("Caixa", t2).TIPO, "OUTRO", "o leitor não reconhece como voucher (só a foto)");
pj = pedidoDa(t1);
let an = JSON.parse(pj.ANEXOS_JSON);
b.igual(an.length, 5, "os 2 do outro e-mail entraram no pedido", pj.ANEXOS_JSON);
b.ok(/^\d\d\/\d\d · image0\.jpeg$/.test(an[3].nome) && an[3].fora.thread === t2.id, "com a data do e-mail na frente", an[3].nome);
b.igual(pj.ESTADO, "PRONTO", "e contam na conferência", pj.PENDENCIAS_JSON);
b.igual(pj.ULTIMA_MENSAGEM_ID, t1.msgs[0].getId(), "a última mensagem lida continua a da conversa do pedido");
b.ok(!pedidoDa(t2), "nenhum pedido repetido foi criado");
const ab = g.voucherPedidosAnexo(pj.ID_PEDIDO, an[3].indice, TOKEN);
b.ok(ab.ok && ab.tipo === "image/jpeg" && ab.driveUrl.indexOf(an[3].fora.fileId) > -1, "abre o anexo de outro e-mail (o arquivo certo do Drive)", JSON.stringify(ab).slice(0, 200));
const own = g.voucherPedidosAnexo(pj.ID_PEDIDO, an[0].indice, TOKEN);
b.ok(own.ok, "e o do próprio e-mail", own.mensagem);
g.Utilities.zip = (bs, n) => ({ getBytes: () => Buffer.from(bs.map(x => x.getName()).join("|")) });
const z = g.voucherPedidosAnexosZip(pj.ID_PEDIDO, TOKEN);
b.ok(z.ok && z.quantos === 5 && !z.faltou.length, "\"Baixar todos\" leva os 5", JSON.stringify({ m: z.mensagem }));
const ia1 = SIM.chamadasIA.length; g.voucherPedidosLerCaixaAgendado();
b.igual(SIM.chamadasIA.length, ia1, "estável: não relê a cada 15 minutos");

b.fluxo("pedido que já saiu (concluído) não é reaberto pelo que foi juntado");
pj = pedidoDa(t1); pj.ESTADO = "CONCLUIDO"; pj.PROTOCOLO = "BOLSA-2026-000999"; g.vpeGravar_(pj);
g.voucherPedidosLerCaixaAgendado();
b.igual(pedidoDa(t1).ESTADO, "CONCLUIDO", "continua concluído");

b.fluxo("quem NÃO mistura: o RH que pede para várias pessoas");
EXTRACOES.R1 = () => base({ titular: { nome: "Rita Exemplo Um", cpf: CPF_R1 }, anexos: [] });
EXTRACOES.R2 = () => base({ titular: { nome: "Raul Exemplo Dois", cpf: CPF_R2 }, anexos: [] });
const h1 = novaThread("Voucher Rita", "RH <rh.escola@gmail.com>", "Voucher para Rita. CASO:R1", []);
const h2 = novaThread("Voucher Raul", "RH <rh.escola@gmail.com>", "Voucher para Raul. CASO:R2", []);
novaThread("Documentos", "RH <rh.escola@gmail.com>", "segue", [dentro("image0.jpeg", "image/jpeg", 222)]);
ler(); ler();
b.ok([h1, h2].every(t => JSON.parse(pedidoDa(t).ANEXOS_JSON).length === 0), "documento de RH com 2 CPFs não entra em nenhum");
EXTRACOES.U = () => base({ titular: { nome: "Rita Exemplo Um", cpf: CPF_R1 }, anexos: [] });
const u1 = novaThread("Voucher", "Secretaria da Escola <contato@colegioalfa.com.br>", "Voucher. CASO:U", []);
novaThread("Relação", "Secretaria da Escola <contato@colegioalfa.com.br>", "segue. TIPO:FINANCEIRO", [pdf("relacao-nominal.pdf")]);
ler();
b.igual(pedidoDa(u1).ANEXOS_JSON, "[]", "endereço de escola: a relação nominal não entra no pedido");

EXTRACOES.P = () => base({ titular: { nome: "Paulo Exemplo", cpf: "" }, anexos: [] });
const p1 = novaThread("Bolsa", "Paulo Exemplo <paulo@colegioalfa.com.br>", "Voucher. CASO:P", []);
novaThread("Sindicalização de outra pessoa", "Paulo Exemplo <paulo@colegioalfa.com.br>", "segue ficha. TIPO:FILIACAO", [pdf("ficha-de-outro.pdf")]);
novaThread("Meu contracheque", "Paulo Exemplo <paulo@colegioalfa.com.br>", "segue", [pdf("meu-contracheque.pdf")]);
ler();
b.igual(JSON.parse(pedidoDa(p1).ANEXOS_JSON).map(a => a.nome.slice(8)).join(), "meu-contracheque.pdf", "funcionário do RH pedindo para si: entra o dele, não a ficha de outra pessoa");

b.fluxo("aguardando documento: o que já tinha sido mandado antes não tira de lá; e-mail novo tira");
EXTRACOES.K = () => base({ titular: { nome: "Kelly Exemplo", cpf: "" }, curso: "", anexos: [] });
const k1 = novaThread("Voucher", "Kelly <kelly@gmail.com>", "Voucher. CASO:K", []);
ler();
let pk = pedidoDa(k1); pk.ESTADO = "AGUARDANDO"; pk.ATUALIZADO_EM = new Date(); g.vpeGravar_(pk);
novaThread("foto", "Kelly <kelly@gmail.com>", "segue", [dentro("image0.jpeg", "image/jpeg", 150)]);
ler();
pk = pedidoDa(k1);
b.ok(pk.ESTADO === "AGUARDANDO" && JSON.parse(pk.ANEXOS_JSON).length === 1, "juntou e continua aguardando", pk.ESTADO + pk.ANEXOS_JSON);
SIM.datarAgora();
pk.ATUALIZADO_EM = new Date(Date.now() - 3600e3); g.vpeGravar_(pk);
novaThread("mais uma", "Kelly <kelly@gmail.com>", "segue", [dentro("image0.jpeg", "image/jpeg", 151)]);
ler();
pk = pedidoDa(k1);
b.ok(pk.ESTADO !== "AGUARDANDO" && JSON.parse(pk.ANEXOS_JSON).length === 2, "a pessoa respondeu: volta para a equipe", pk.ESTADO);
b.igual(amb.outbox.length, envios0, "nenhum e-mail saiu em nenhum momento");
b.resumo(); process.exit(0);
