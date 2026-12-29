/**
 * t378 — NÍVEL E SÉRIE NO MESMO PADRÃO EM TODA TELA DE VOUCHER (18/12/2026). Usuário: "Temos somente essa opção: Educação
 * Infantil (creche), Ensino Fundamental (1º ao 9º ano), Ensino Médio (1ª, 2ª, 3ª série), Pré-vestibular, Graduação e
 * Pós-graduação"; "tem que usar o mesmo padrão, seja nova solicitação, seja pela caixa de entrada, pela relação nominal".
 * Prova (jsdom): Nova solicitação (beneficiário e cartão de dependente), Editar solicitação (registro antigo abre sem
 * mudar nada), Portal do associado e a cópia do padrão no Portal igual ao arquivo.
 * NÃO prova: a aparência no Apps Script.
 */
process.env.TZ = "America/Sao_Paulo";
const fs = require("fs"), path = require("path");
const b = require("./base");
const dom = require("./dom");
if (!dom.jsdomDisponivel()) { b.naoTestavel("telas", "jsdom não instalado"); b.resumo(); process.exit(0); }
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();
const RAIZ = path.join(__dirname, "..", "..");

(async function () {
  b.fluxo("a cópia do padrão no Portal é igual ao arquivo");
  const arq = fs.readFileSync(path.join(RAIZ, "VoucherNivelPadrao.html"), "utf8").replace("<script>", "").replace("</script>", "").trim();
  const portal = fs.readFileSync(path.join(RAIZ, "PortalVoucher.html"), "utf8");
  b.ok(portal.indexOf(arq) > -1, "PortalVoucher.html tem a mesma cópia de VoucherNivelPadrao.html");
  b.ok(/include\('VoucherNivelPadrao'\)/.test(fs.readFileSync(path.join(RAIZ, "index.html"), "utf8")), "o painel inclui o padrão");

  b.fluxo("Nova solicitação");
  const t = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html"], { token: TOKEN });
  const win = t.win, doc = t.doc, el = id => doc.getElementById(id);
  win.initCertificadoAdmin(); await t.assentar(60);
  t.clicar("#certBtnNova"); await t.assentar(40);
  const visiveis = Array.from(el("certNvModalidade").options).filter(o => !o.hidden).map(o => o.textContent);
  b.igual(visiveis.join("|"), "—|Educação Infantil (creche)|Ensino Fundamental|Ensino Médio|Pré-Vestibular|Graduação|Pós-Graduação", "Modalidade: os 6 níveis");
  const muda = (x, v) => { x.value = v; x.dispatchEvent(new win.Event("change", { bubbles: true })); };
  const cu = el("certNvCurso"), boxC = cu.parentNode, serie = () => cu.__sisgepSerie;
  muda(el("certNvModalidade"), "ENSINO_MEDIO"); await t.assentar(20);
  b.ok(serie() && serie().style.display !== "none" && cu.style.display === "none", "médio: a série vira lista");
  b.igual(Array.from(serie().options).map(o => o.value).join("|"), "|1ª série|2ª série|3ª série", "1ª, 2ª e 3ª série");
  b.igual(boxC.querySelector("label").textContent, "Série / ano", "rótulo Série / ano");
  b.ok(el("certNvArea").parentNode.style.display === "none", "sem Área");
  muda(serie(), "2ª série");
  b.igual(cu.value, "2ª série", "escolher na lista grava no campo de sempre");
  muda(el("certNvModalidade"), "ENSINO_FUNDAMENTAL"); await t.assentar(20);
  b.igual(serie().options.length, 10, "fundamental: 1º ao 9º ano");
  muda(el("certNvModalidade"), "EDUCACAO_INFANTIL"); await t.assentar(20);
  b.ok(boxC.style.display === "none" && cu.value === "Educação Infantil", "infantil: sem série (o curso leva o nome do nível)", cu.value);
  muda(el("certNvModalidade"), "GRADUACAO"); await t.assentar(20);
  b.ok(boxC.style.display !== "none" && cu.style.display !== "none" && serie().style.display === "none", "graduação: Curso livre");
  b.ok(el("certNvArea").parentNode.style.display !== "none", "graduação: Área aparece");
  b.igual(boxC.querySelector("label").textContent, "Curso", "rótulo Curso");

  b.fluxo("Nova solicitação · cartão de dependente");
  t.clicar("#certNvBenefAdd"); await t.assentar(20);
  const c2 = Array.from(doc.querySelectorAll(".js-curso")).pop();
  c2.value = "1º série Ensino Médio";
  muda(Array.from(doc.querySelectorAll(".js-modalidade")).pop(), "ENSINO_MEDIO"); await t.assentar(20);
  b.ok(c2.__sisgepSerie && c2.__sisgepSerie.value === "1ª série" && c2.value === "1ª série", "veio \"1º série Ensino Médio\": fica 1ª série na lista", c2.value);
  const m2 = Array.from(doc.querySelectorAll(".js-modalidade")).pop();
  b.ok(Array.from(m2.options).filter(o => !o.hidden).length === 7, "o cartão tem os mesmos 6 níveis");
  muda(m2, "PRE_VESTIBULAR"); await t.assentar(20);
  b.ok(c2.parentNode.style.display === "none", "pré-vestibular: sem série no cartão");

  b.fluxo("Editar solicitação: registro antigo abre sem mudar nada");
  const ra = g.voucherCriarSolicitacao({ situacaoSindical: "ASSOCIADO", cpf: "52998224725", nome: "ANA ANTIGA", email: "ana@exemplo.com",
    escola: "COLEGIO ALFA", modalidade: "CRECHE", curso: "Maternal II", periodo: "2027", regime: "ANUAL",
    tipoBeneficiario: "FILHO", ordemFilho: "1", beneficiario: "BIA ANTIGA", aprovar: true }, TOKEN);
  b.ok(ra && ra.ok, "registro antigo (Creche) criado", ra && ra.mensagem);
  const t2 = dom.montar(g, ["VoucherNivelPadrao.html", "Scripts_Certificado.html"], { token: TOKEN });
  const d2 = t2.doc, e2 = id => d2.getElementById(id);
  t2.win.initCertificadoAdmin(); await t2.assentar(150);
  const tr = d2.querySelector('#certTbody tr[data-prot="' + ra.protocolo + '"]');
  t2.clicar(tr.querySelector(".cert-btn-editar")); await t2.assentar(200);
  const em = e2("certEd_modalidade"), ec = e2("certEd_curso");
  b.ok(em && em.value === "CRECHE", "a modalidade antiga (Creche) continua marcada", em && em.value);
  b.igual(ec && ec.value, "Maternal II", "o curso gravado não muda ao abrir");
  b.ok(!Array.from(d2.querySelectorAll("#certEditCampos [data-orig]")).some(x => String(x.value).trim() !== String(x.getAttribute("data-orig")).trim()),
    "nada conta como alterado só por abrir");
  b.ok(Array.from(em.options).map(o => o.textContent).indexOf("Educação Infantil (creche)") > -1, "a lista é a dos 6 níveis");

  b.fluxo("Portal do associado");
  const p = dom.montar(g, ["PortalVoucher.html"], { token: "" });
  const pw = p.win || p.window || p, pd = pw.document;
  const ini = g.getPortalVoucherInitData();
  const pm = pd.getElementById("modalidade");
  if (pw.preencherSelect && ini) pw.preencherSelect("modalidade", ini.modalidades);
  else (ini || { modalidades: [] }).modalidades.forEach(m => { const o = pd.createElement("option"); o.value = m.value; o.textContent = m.label; pm.appendChild(o); });
  b.igual(ini && ini.modalidades.map(m => m.label).join("|"), "Educação Infantil (creche)|Ensino Fundamental|Ensino Médio|Pré-Vestibular|Graduação|Pós-Graduação", "o menu do Portal vem com os 6");
  await p.assentar(200);
  const mudaP = async v => { pm.value = v; pm.dispatchEvent(new pw.Event("change", { bubbles: true })); pw.ajustarCamposVoucher();   /* é o que o ouvinte do Portal chama ao mudar a modalidade */ await p.assentar(30); };
  await mudaP("ENSINO_MEDIO");
  const pc = pd.getElementById("curso");
  b.ok(pc.__sisgepSerie && pc.style.display === "none" && pc.__sisgepSerie.options.length === 4, "Portal, médio: série numa lista");
  await mudaP("EDUCACAO_INFANTIL");
  b.ok(pc.parentNode.style.display === "none" && pc.value === "Educação Infantil", "Portal, infantil: sem série (o campo exigido vai com o nome do nível)");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
