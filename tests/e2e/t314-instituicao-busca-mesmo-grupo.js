/**
 * VOUCHER · BUSCA DA INSTITUIÇÃO DE ENSINO COM AS ESCOLAS DO MESMO GRUPO (01/12/2026, pedido e desenho aprovados).
 * Relato: titular trabalha num CNPJ, o filho estuda em outro CNPJ do mesmo grupo, e os dados da escola onde ele estuda não vinham. Causa medida: o campo principal só olhava a memória
 * de instituições já usadas e o campo do cartão do dependente não tinha busca nenhuma. Prova (emulador + jsdom): a lista nominal em três blocos (mesmo grupo = mesma raiz de CNPJ e
 * CNPJ diferente; cadastro de Escolas; já usadas), sem duplicar; escolher preenche nome, CNPJ e e-mail com a origem à vista; o mesmo no cartão do dependente, indo no payload; digitar
 * de novo invalida o que veio da lista; nada é preenchido sem o clique. NÃO PROVA: o visual real.
 */
const b = require("./base");
const dom = require("./dom");
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
let sh = ss.getSheetByName("Escolas") || ss.insertSheet("Escolas"); sh.clear();
sh.getRange(1, 1, 1, 7).setValues([["EscolaID", "Escola (Razão Social)", "NOME_FANTASIA", "CNPJ", "E-mail (principal)", "Cidade", "UF"]]);
sh.getRange(2, 1, 4, 7).setValues([
  ["ESC-0001", "REDE EXEMPLO UNIDADE CENTRO LTDA", "EXEMPLO CENTRO", "12345678000101", "centro@exemplo.com.br", "Vitória", "ES"],
  ["ESC-0002", "REDE EXEMPLO UNIDADE PRAIA LTDA", "EXEMPLO PRAIA", "12345678000272", "praia@exemplo.com.br", "Vila Velha", "ES"],
  ["ESC-0003", "REDE EXEMPLO UNIDADE SERRA LTDA", "EXEMPLO SERRA", "12345678000353", "serra@exemplo.com.br", "Serra", "ES"],
  ["ESC-0004", "EXEMPLO EDUCACIONAL S.A.", "", "98765432000110", "contato@exemplo.edu.br", "Cariacica", "ES"]
]);
g.invalidarCacheEscolas_();
g.voucherInstLembrar_({ nome: "EXEMPLO FACULDADE", cnpj: "11222333000181", email: "sec@faculdade.edu.br", percentual: 50, quem: "teste" });
g.voucherInstLembrar_({ nome: "REDE EXEMPLO UNIDADE PRAIA LTDA", cnpj: "12345678000272", email: "praia@exemplo.com.br", percentual: 50, quem: "teste" });

b.fluxo("INSTITUIÇÃO · busca no servidor");
b.passo("1. Os três blocos, na ordem, sem repetir");
const r = g.voucherInstituicaoBuscar("EXEMPLO", "12.345.678/0001-01", TOKEN);
b.ok(r.ok && r.temGrupo, "achou, e há unidades do mesmo grupo");
const fontes = r.itens.map((x) => x.fonte + ":" + x.cnpj);
b.igual(fontes.join("|"), ["GRUPO:12345678000272", "GRUPO:12345678000353", "CADASTRO:12345678000101", "CADASTRO:98765432000110", "MEMORIA:11222333000181"].join("|"), "mesmo grupo (Praia e Serra, CNPJ diferente do da escola de trabalho) → cadastro → já usadas; Praia não repete na memória", fontes.join(" | "));
const praia = r.itens[0];
b.ok(praia.nome === "REDE EXEMPLO UNIDADE PRAIA LTDA" && praia.email === "praia@exemplo.com.br" && praia.cidade === "Vila Velha" && praia.escolaId === "ESC-0002", "cada item traz nome, e-mail, cidade e id do cadastro");
b.ok(r.itens.filter((x) => x.cnpj === "12345678000101")[0].fonte === "CADASTRO", "a própria escola de trabalho (mesmo CNPJ) NÃO é 'mesmo grupo' — para ela já existia o botão 'mesma da escola'");

b.passo("2. Sem a escola de trabalho, ou sem o termo");
const sem = g.voucherInstituicaoBuscar("EXEMPLO", "", TOKEN);
b.ok(sem.ok && !sem.temGrupo && sem.itens.every((x) => x.fonte !== "GRUPO") && sem.itens.length >= 4, "sem escola de trabalho não há destaque de grupo, mas a lista nominal vem do cadastro");
b.igual(g.voucherInstituicaoBuscar("E", "12345678000101", TOKEN).itens.length, 0, "menos de 2 letras: nada");
b.ok(g.voucherInstituicaoBuscar("PRAIA", "98765432000110", TOKEN).itens.every((x) => x.fonte !== "GRUPO"), "escola de outra raiz de CNPJ: Praia aparece, só que no cadastro, sem destaque");
let barrou = ""; try { g.voucherInstituicaoBuscar("EXEMPLO", "", ""); } catch (e) { barrou = String(e.message || e); }
b.ok(/Sess/i.test(barrou), "sem sessão, nada é devolvido", barrou);
b.ok(g.voucherInstituicoesSugerir("PRAIA", TOKEN).instituicoes.length === 1 && g.voucherInstituicoesSugerir("SERRA", TOKEN).instituicoes.length === 0, "a busca antiga (memória) segue igual: só conhece o que já foi usado — por isso a Serra não vinha");

if (!dom.jsdomDisponivel()) { b.naoTestavel("a tela", "jsdom não instalado"); b.resumo(); process.exit(process.exitCode || 0); }
(async function () {
  const tela = dom.montar(g, ["Scripts_Certificado.html"], { token: TOKEN });
  if (tela.win.initCertificadoAdmin) tela.win.initCertificadoAdmin();
  await tela.assentar(80);
  const doc = tela.doc, win = tela.win, el = (id) => doc.getElementById(id);
  const txt = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : "");
  tela.clicar("#certBtnNova"); await tela.assentar(80);

  b.fluxo("INSTITUIÇÃO · campo principal");
  tela.digitar("#certNvEscola", "UNIDADE CENTRO"); await tela.assentar(700);
  tela.clicar("#certNvListaEscola .cert-nv-item"); await tela.assentar(80);
  b.ok(/12345678000101|12\.345\.678\/0001-01/.test(el("certNvCnpjEscola").value), "escola de trabalho escolhida (Centro, /0001)");
  b.igual(el("certNvInstituicao").value, "", "a instituição segue vazia — nada é preenchido sozinho");

  tela.digitar("#certNvInstituicao", "PRAIA"); await tela.assentar(700);
  const lista = el("certNvListaInst");
  b.ok(lista.classList.contains("ativo") && /Mesmo grupo da escola onde trabalha/.test(txt(lista)), "ao digitar o nome aparece a lista com o bloco 'Mesmo grupo da escola onde trabalha'", txt(lista).slice(0, 160));
  b.ok(/REDE EXEMPLO UNIDADE PRAIA LTDA/.test(txt(lista)) && /12\.345\.678\/0002-72/.test(txt(lista)) && /praia@exemplo\.com\.br/.test(txt(lista)), "relação nominal: nome, CNPJ pontuado e e-mail");
  b.igual(el("certNvCnpjInst").value, "", "ainda sem clique, nenhum campo foi preenchido");
  tela.clicar("#certNvListaInst .cert-nv-item"); await tela.assentar(40);
  b.igual(el("certNvInstituicao").value, "REDE EXEMPLO UNIDADE PRAIA LTDA", "escolher preenche o nome");
  b.igual(el("certNvCnpjInst").value, "12.345.678/0002-72", "o CNPJ da UNIDADE onde estuda (diferente do da escola de trabalho)");
  b.igual(el("certNvEmailInst").value, "praia@exemplo.com.br", "e o e-mail");
  b.ok(/mesmo grupo/.test(txt(el("certNvOrgInst"))) && /mesmo grupo/.test(txt(el("certNvOrgEmailInst"))), "a origem fica à vista: 'do cadastro de Escolas · mesmo grupo'", txt(el("certNvOrgInst")));
  b.ok(el("certNvCnpjEscola").value.replace(/\D/g, "") === "12345678000101", "e a escola de trabalho não foi tocada (o certificado continua com a do titular)");

  b.fluxo("INSTITUIÇÃO · cartão do dependente");
  tela.escolher("#certNvQuem", "FILHO_1"); await tela.assentar(20);
  tela.clicar("#certNvBenefAdd"); await tela.assentar(60);
  const cards = () => Array.from(doc.querySelectorAll("#certNvBenefLista .cert-nv-benef-card"));
  const card = cards()[0], inst = () => card.querySelector(".js-inst");
  b.ok(!!card && !!card.querySelector(".js-instLista"), "o cartão do dependente existe e agora tem lista de busca na instituição");
  b.ok(inst().getAttribute("data-auto") === "1" && /CENTRO/.test(inst().value), "por padrão nasce com a escola do titular (regra de 24/11, intacta)");

  inst().value = "SERRA"; inst().dispatchEvent(new win.Event("input", { bubbles: true })); await tela.assentar(700);
  const l2 = card.querySelector(".js-instLista");
  b.ok(l2.classList.contains("ativo") && /Mesmo grupo/.test(txt(l2)) && /REDE EXEMPLO UNIDADE SERRA LTDA/.test(txt(l2)), "digitar o nome da outra unidade lista a Serra no bloco do mesmo grupo");
  b.ok(!inst().hasAttribute("data-auto") && !inst().hasAttribute("data-cnpj"), "antes do clique o cartão não leva o CNPJ do titular (digitou: virou outra escola) nem CNPJ nenhum");
  l2.querySelector(".cert-nv-item").dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tela.assentar(40);
  b.igual(inst().value, "REDE EXEMPLO UNIDADE SERRA LTDA", "escolher preenche o nome");
  b.ok(inst().getAttribute("data-cnpj") === "12345678000353" && inst().getAttribute("data-email") === "serra@exemplo.com.br", "e guarda o CNPJ e o e-mail da unidade escolhida");
  b.ok(/mesmo grupo/.test(txt(card.querySelector(".js-instOrigem"))) && /12\.345\.678\/0003-53/.test(txt(card.querySelector(".js-instOrigem"))), "a origem e o CNPJ ficam à vista no cartão, com 'confira'", txt(card.querySelector(".js-instOrigem")));

  /* O QUE VAI AO SERVIDOR: salva e lê a chamada registrada (mesmo caminho do t287). */
  const q = (sel) => doc.querySelector(sel);
  q("#certNvCpf").value = "11144477735"; q("#certNvNome").value = "TITULAR"; q("#certNvBeneficiario").value = "PRIMEIRO";
  tela.escolher("#certNvModalidade", "ENSINO_FUNDAMENTAL"); q("#certNvCurso").value = "F";
  tela.escolher("#certNvPeriodoAno", String(new Date().getFullYear() + 1)); tela.escolher("#certNvPeriodoSem", "1");
  tela.escolher(card.querySelector(".js-quem"), "FILHO_2"); card.querySelector(".js-nome").value = "DEP";
  tela.escolher(card.querySelector(".js-modalidade"), "ENSINO_FUNDAMENTAL"); card.querySelector(".js-curso").value = "F";
  await tela.assentar(120);
  if (!q("#certNvSituacao").value) tela.escolher("#certNvSituacao", "ASSOCIADO");
  tela.clicar("#certNvSalvarAprovar"); await tela.assentar(400);
  const envio = tela.chamadas.filter((c) => c.fn === "voucherCriarSolicitacoesEmLote").pop();
  const dep = envio && envio.args[0].beneficiarios[1];
  b.ok(dep && dep.cnpjInstituicao === "12345678000353" && dep.emailInstituicao === "serra@exemplo.com.br" && dep.instituicao === "REDE EXEMPLO UNIDADE SERRA LTDA", "o envio leva o CNPJ e o e-mail da unidade onde ele estuda — não os do titular", dep ? JSON.stringify([dep.instituicao, dep.cnpjInstituicao, dep.emailInstituicao]) : "sem chamada");

  inst().value = "SERRA NOVA"; inst().dispatchEvent(new win.Event("input", { bubbles: true }));
  b.ok(!inst().hasAttribute("data-cnpj") && !inst().hasAttribute("data-email"), "digitar de novo invalida o que veio da lista (não leva CNPJ de outra escola)");
  b.resumo(); process.exit(process.exitCode || 0);
})();
