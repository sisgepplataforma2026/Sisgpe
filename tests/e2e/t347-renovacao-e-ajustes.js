/**
 * AJUSTES DE 11/12/2026 (pedidos do usuário): Educação Física = 70% (HUMANAS); e-mail da instituição vindo do pedido por e-mail;
 * renovação aponta para o semestre SEGUINTE ao último e fica no alto da tela; botão "Incluir relação" também na aba Solicitações;
 * tela de envio fecha sozinha depois do e-mail enviado. Prova: regra de área/percentual, campo do pedido, e a estrutura das telas
 * (texto do HTML). NÃO prova: a aparência no navegador, o envio real, nem a leitura da IA do e-mail da instituição.
 */
const fs = require("fs");
const b = require("./base");
const { g } = b.subir({});
const ler = (f) => fs.readFileSync(__dirname + "/../../" + f, "utf8");

b.fluxo("EDUCAÇÃO FÍSICA · 70%");
b.igual(g.voucherAreaDoCurso_("Educação Física").area, "HUMANAS", "Educação Física é humanas");
b.igual(g.voucherAreaDoCurso_("Licenciatura em Educação Física").area, "HUMANAS", "a licenciatura também");
b.igual(g.voucherAreaDoCurso_("Fisioterapia").area, "SAUDE", "Fisioterapia segue saúde");
b.igual(g.voucherAreaDoCurso_("Física").area, "ENGENHARIA", "Física segue engenharia");
const r = g.calcularRegraVoucher_({ modalidade: "GRADUACAO", curso: "Educação Física", areaCurso: "", tipoBeneficiario: "TITULAR", situacaoSindical: "ASSOCIADO" });
b.igual(String(r.percentual), "70", "sem área marcada, o curso dá 70%");

b.fluxo("PEDIDO POR E-MAIL · área pela regra e e-mail da instituição");
const ext = { titular: { nome: "A", cpf: "", telefone: "" }, beneficiario: { tipo: "TITULAR" }, curso: "Educação Física", modalidade: "GRADUACAO",
  area: "SAUDE", instituicao: "Faculdade X", emailInstituicao: "sec@faculdadex.edu.br", periodo: "2027/1", regime: "SEMESTRAL", anexos: [] };
const av = g.vpeAvaliar_(ext, { hoje: new Date(2026, 11, 11), buscarAssociado: () => null, buscarEscola: () => null, camposEditados: {} });
b.igual(av.campos.area.valor, "HUMANAS", "a regra do sistema vence o palpite da IA");
b.igual(av.percentual && av.percentual.valor, 70, "percentual mostrado = 70");
b.igual(av.campos.emailInstituicao.valor, "sec@faculdadex.edu.br", "o e-mail da instituição vira campo do pedido");
const av2 = g.vpeAvaliar_(ext, { hoje: new Date(2026, 11, 11), buscarAssociado: () => null, buscarEscola: () => null, camposEditados: { area: "SAUDE" } });
b.igual(av2.campos.area.valor, "SAUDE", "quem editou a área vence a regra");
b.igual(av2.percentual && av2.percentual.valor, 50, "e o percentual acompanha a edição");
const ui = ler("VoucherPedidosEmailUI.html"), gs = ler("VoucherPedidosEmail.gs");
b.ok(/\["emailInstituicao", "E-mail da instituição/.test(ui), "a tela do pedido mostra o campo");
b.ok(/instituicao: v\("instituicao"\), emailInstituicao: v\("emailInstituicao"\)/.test(gs), "a criação da solicitação leva o e-mail");

b.fluxo("RENOVAÇÃO · semestre seguinte e posição");
const html = ler("Scripts_Certificado.html");
const fn = html.match(/function nvPeriodoCorrente\(\)\{[\s\S]*?\n\}/)[0] + html.match(/function nvRenovProximoSem\(d\)\{[\s\S]*?\n\}/)[0];
const prox = new Function(fn + "; return nvRenovProximoSem;")();
b.igual(prox({ ultimoPeriodo: "2027/1" }), { ano: "2027", semestre: "2" }, "2027/1 → 2027/2");
b.igual(prox({ ultimoPeriodo: "2027/2" }), { ano: "2028", semestre: "1" }, "2027/2 → 2028/1");
b.ok(html.indexOf('id="certNvRenov"') < html.indexOf('id="certNvDataPedido"'), "a faixa de renovação vem antes da data do pedido (alto da tela)");
b.ok(html.indexOf('id="certNvRenov"') > html.indexOf('id="certNvTelefone"'), "e logo depois dos dados do associado");
b.ok(/_nvRenovConferir && !\(g\('certNvConferi'\)/.test(html), "o Salvar só libera depois do 'Conferi'");
b.ok(/nasc: d\.dataNascimento/.test(html), "a data de nascimento dos dependentes é copiada");
b.ok(/dataNascimento: \(function/.test(ler("VoucherInstituicoes.gs")), "o servidor devolve a data de nascimento de cada beneficiário");

b.fluxo("BOTÕES E TELA DE ENVIO");
b.ok(/id="certBtnIncluirRel" data-vre="incluir"/.test(html), "'Incluir relação' também na aba Solicitações");
b.ok(/envFechar\(\); if\(_solAtual && _solAtual\.protocolo === protocolo\) cert_fecharModal\(\)/.test(html), "depois do e-mail enviado a tela fecha sozinha");
b.fluxo("SALVAR E APROVAR · um clique só");
b.ok(/if\(aprovar && dados\.situacaoSindical === 'ASSOCIADO' && r\.protocolo && \/APROVAD\/i\.test\(String\(r\.status\|\|''\)\)\) nvEmitirDepoisDeAprovar\(r\.protocolo\)/.test(html), "aprovou + associado + um beneficiário: gera o certificado e abre o envio");
b.ok(/function nvEmitirDepoisDeAprovar[\s\S]*?envAbrir\(protocolo\)[\s\S]*?gerarDocumentoCertBolsaCompleto\(protocolo, 'CERTIFICADO', \{\}, certToken\(\)\)/.test(html), "usa a mesma geração do botão e abre o envio");
b.ok(!/nvEmitirDepoisDeAprovar\(/.test(html.slice(html.indexOf("var avisosLote"), html.indexOf("var avisosLote") + 400)), "o caminho com cartões extras não gera sozinho");
b.resumo();
