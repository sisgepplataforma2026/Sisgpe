/** PEDIDO DE VOUCHER · "VER" DE FOTO QUE CHEGA COMO "application/octet-stream" (15/12/2026). Usuário: "Não estou conseguindo
 *  abrir os arquivos em nova página pelo ver" — a foto do WhatsApp (".jpeg") vinha com o tipo genérico e a prévia só oferecia
 *  Baixar/Google Drive. Prova (backend real + a prévia de verdade em jsdom): com tipo genérico vale a extensão; tipo
 *  específico não é trocado; a prévia ganha "Abrir em nova guia" e a imagem. NÃO PROVA: a guia nova do navegador real. */
process.env.TZ = "America/Sao_Paulo";
const b = require("./base"); const dom = require("./dom");
const { g } = b.subir({}); b.seedUsuarios(g); const TOKEN = b.logar(g, "wanderson");
g.setupVoucherModuleFase1();

b.fluxo("o tipo de verdade do anexo");
const T = (t, n) => g.vpeTipoDoArquivo_(t, n);
b.igual(T("application/octet-stream", "WhatsApp Image 2026-01-05 at 15.21.01.jpeg"), "image/jpeg", "octet-stream + .jpeg → imagem");
b.igual(T("", "contracheque (1).PDF"), "application/pdf", "sem tipo + .PDF → PDF");
b.igual(T("application/x-download", "rg.png"), "image/png", "x-download + .png → imagem");
b.igual(T("image/jpg", "foto"), "image/jpeg", "image/jpg (fora do padrão) → image/jpeg");
b.igual(T("application/pdf", "foto.jpeg"), "application/pdf", "tipo específico não é trocado pela extensão");
b.igual(T("application/octet-stream", "planilha.xlsx"), "application/octet-stream", "extensão desconhecida: fica como veio");

b.fluxo("o \"Ver\" do pedido devolve o tipo certo");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
const shA = ss.getSheetByName("Associados") || ss.insertSheet("Associados");
shA.appendRow(["CPF", "Nome", "Filiado", "E-mail", "Celular", "Nome fantasia"]);
shA.appendRow(["14524365761", "JHULY SIMOES MIRANDA", "SIM", "jhuly@exemplo.com", "27999990001", "MULTIVIX"]);
const blocosIA = [];
g.vpeExtrairPedido_ = (texto, lista, abertos, blocos) => (blocosIA.push(blocos || []), { eh_pedido_voucher: true, titular: { nome: "Jhuly", cpf: "14524365761", telefone: "" }, beneficiario: { tipo: "TITULAR", nome: "", data_nascimento: "" },
  curso: "Psicologia", modalidade: "GRADUACAO", area: "HUMANAS", instituicao_ensino: "", email_instituicao: "", periodo: "", regime: "", ordem_filho: "", anexos: [] });
const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const foto = { getName: () => "WhatsApp Image 2026-01-05 at 15.21.01.jpeg", getContentType: () => "application/octet-stream", getBytes: () => bytes, getSize: () => bytes.length };
const msg = { getId: () => "M1", getFrom: () => "jhuly@exemplo.com", getReplyTo: () => "", getTo: () => "secretaria@sindeducacao.com", getCc: () => "", getSubject: () => "Voucher",
  getDate: () => new Date(2026, 11, 2, 15, 12), getPlainBody: () => "Solicito desconto. CPF 14524365761", getAttachments: () => [foto] };
const sh = g.vpeAba_();
const reg = g.vpeProcessarThread_({ getId: () => "T1" }, [msg], null, g.vpeCriarBuscaAssociado_(), sh);
g.vpeBlobAnexo_ = () => foto;   // a caixa simulada: devolve o mesmo anexo do e-mail
const r = g.voucherPedidosAnexo(reg.ID_PEDIDO, 1, TOKEN);
b.ok(r.ok, "o anexo abre", r.mensagem);
b.igual(r.tipo, "image/jpeg", "a foto do WhatsApp volta como imagem");
b.ok(/^data:image\/jpeg;base64,/.test(r.dataUrl), "e o conteúdo também");

b.fluxo("a IA recebe a foto (antes ficava \"ilegível\")");
b.ok(blocosIA[0].some(x => x.type === "image" && x.source.media_type === "image/jpeg"), "a foto vai para a leitura como imagem", JSON.stringify(blocosIA[0].map(x => x.type)));
const an = JSON.parse(g.vpeLinhaPor_(sh, "ID_PEDIDO", reg.ID_PEDIDO).ANEXOS_JSON);
b.ok(an[0].lidoPelaIA === true && an[0].tipo === "image/jpeg", "e o anexo fica marcado como lido pela IA", JSON.stringify(an[0]));

b.fluxo("releitura, uma vez, dos pedidos em aberto lidos antes da correção");
const velho = r2 => { const x = g.vpeLinhaPor_(sh, "ID_PEDIDO", r2.ID_PEDIDO); x.ANEXOS_JSON = JSON.stringify([{ indice: 1, nome: foto.getName(), tipo: "application/octet-stream", msg: 0, pos: 0, lidoPelaIA: false }]); g.vpeGravar_(x, sh); return x; };
const msg2 = Object.assign({}, msg, { getId: () => "M2" });
const reg2 = g.vpeProcessarThread_({ getId: () => "T2" }, [msg2], null, g.vpeCriarBuscaAssociado_(), sh);
const reg3 = g.vpeProcessarThread_({ getId: () => "T3" }, [Object.assign({}, msg, { getId: () => "M3" })], null, g.vpeCriarBuscaAssociado_(), sh);
velho(reg2); const x3 = velho(reg3); x3.ESTADO = "CONCLUIDO"; g.vpeGravar_(x3, sh);
b.ok(g.vpaPrecisaReler_(g.vpeLinhaPor_(sh, "ID_PEDIDO", reg2.ID_PEDIDO)), "o pedido em aberto com a foto não lida precisa reler");
b.ok(!g.vpaPrecisaReler_(g.vpeLinhaPor_(sh, "ID_PEDIDO", reg3.ID_PEDIDO)), "o concluído não");
g.vpeFonteConversa_ = id => ({ getId: () => id });
g.vpeEntrantes_ = () => [msg2];
b.igual(g.PropertiesService.getScriptProperties().getProperty("VPA_RELER"), "FEITO", "(a rotina já rodou sozinha na leitura acima, quando não havia nada para reler)");
g.PropertiesService.getScriptProperties().deleteProperty("VPA_RELER");   // no ar: os pedidos antigos já existem na 1ª leitura depois de publicar
const nIA = blocosIA.length;
const rr = g.vpaRelerFotos_({});
b.igual(rr.relidos, 1, "relê só o pedido em aberto", JSON.stringify(rr));
b.ok(blocosIA.length === nIA + 1 && blocosIA[nIA].some(x => x.type === "image"), "e desta vez a foto vai para a IA");
b.ok(JSON.parse(g.vpeLinhaPor_(sh, "ID_PEDIDO", reg2.ID_PEDIDO).ANEXOS_JSON)[0].lidoPelaIA, "o anexo agora consta como lido");
b.igual(g.PropertiesService.getScriptProperties().getProperty("VPA_RELER"), "FEITO", "terminou");
b.igual(g.vpaRelerFotos_({}).relidos, 0, "e não relê de novo");
b.igual(g.vpeLinhaPor_(sh, "ID_PEDIDO", reg3.ID_PEDIDO).ESTADO, "CONCLUIDO", "o concluído ficou como estava");

b.fluxo("o texto da conferência não sai quase branco");
const ui = require("fs").readFileSync(require("path").resolve(__dirname, "../../VoucherPedidosEmailUI.html"), "utf8");
b.ok(/#vpeModal \.of-modal-body,#vpeModal \.of-modal-foot\{color:#1e293b\}/.test(ui), "o corpo e o rodapé da janela têm cor escura própria (não herdam o #f8fafc do sistema)");

(async function () {
  b.fluxo("TELA · a prévia do \"Ver\"");
  if (!dom.jsdomDisponivel()) { b.naoTestavel("tela", "jsdom não instalado"); b.resumo(); return; }
  const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
  t.win.URL.createObjectURL = () => "blob:teste";   // o jsdom não tem; o navegador tem
  const cx = t.doc.createElement("div"); t.doc.body.appendChild(cx);
  t.win.sisgepPreviaAnexo(cx, r);
  b.ok(!!cx.querySelector("[data-sisgep-nova-guia]"), "aparece \"Abrir em nova guia\"", cx.innerHTML.slice(0, 200));
  b.ok(!!cx.querySelector("img"), "e a imagem na prévia");
  b.ok(!/Baixar arquivo/.test(cx.textContent), "não fica só o \"Baixar arquivo\"");
  const antes = Object.assign({}, r, { tipo: "application/octet-stream", dataUrl: r.dataUrl.replace("image/jpeg", "application/octet-stream") });
  const cx2 = t.doc.createElement("div"); t.doc.body.appendChild(cx2);
  t.win.sisgepPreviaAnexo(cx2, antes);
  b.ok(!cx2.querySelector("[data-sisgep-nova-guia]") && /Baixar arquivo/.test(cx2.textContent), "(o defeito: com o tipo genérico, só Baixar — o que o usuário viu)");
  b.resumo(); process.exit(process.exitCode || 0);
})();
