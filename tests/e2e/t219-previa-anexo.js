/**
 * PRÉVIA DE ANEXO NA TELA — 30/10/2026.
 *
 * O usuário mandou o print do teste em HML: o PDF do anexo aparecia como
 * ícone de arquivo quebrado (o leitor de PDF do navegador não abre dentro
 * do iframe do Google). Agora o PDF é desenhado pelo pdf.js e, se isso
 * falhar, ficam "Abrir em nova aba" e "Abrir no Google Drive".
 *
 * Prova (jsdom, pdf.js substituído por um dublê): imagem aparece direto;
 * PDF vira páginas desenhadas; PDF com defeito ou pdf.js fora do ar mostra
 * o aviso com os dois links; o link do Drive só aparece quando existe.
 *
 * NÃO PROVA: o pdf.js de verdade baixando do cdnjs e desenhando dentro do
 * iframe do Apps Script — isso só se vê no navegador, em HML.
 */
const b = require("./base");
const dom = require("./dom");
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
if (!dom.jsdomDisponivel()) {
  b.naoTestavel("a prévia de anexo", "jsdom não instalado");
  b.resumo();
  process.exit(process.exitCode || 0);
}
const t = dom.montar(g, ["VoucherPedidosEmailUI.html"], { token: TOKEN });
const doc = t.doc, win = t.win;
win.URL.createObjectURL = () => "blob:teste";
const PDF64 = Buffer.from("%PDF-1.4 teste").toString("base64");
const caixa = () => { const d = doc.createElement("div"); doc.body.appendChild(d); return d; };
const links = c => Array.from(c.querySelectorAll("a")).map(a => a.textContent + "|" + a.getAttribute("href"));

(async function () {
  b.fluxo("PRÉVIA DE ANEXO");
  b.passo("1. Imagem aparece direto, com 'Abrir em nova guia'");
  const c1 = caixa();
  win.sisgepPreviaAnexo(c1, { nome: "rg.jpg", tipo: "image/jpeg", dataUrl: "data:image/jpeg;base64,AAAA", driveUrl: "" });
  b.ok(c1.querySelector("img"), "a imagem está na tela");
  b.ok(links(c1).some(l => /Abrir em nova guia\|#/.test(l)), "com 'Abrir em nova guia'", links(c1).join(" ; "));
  b.ok(!links(c1).some(l => /Drive/.test(l)), "sem link do Drive quando não há");

  b.passo("1b. Nova guia sempre à mão (14/12/2026: \"todos os documentos tem que ter uma opção de nova guia\")");
  const barra1 = c1.querySelector(".sisgep-prev-barra");
  b.ok(barra1 && barra1.style.position === "sticky" && barra1.style.top === "0px", "a barra fica presa no topo da prévia (não some ao rolar)");
  const bNova = Array.from(c1.querySelectorAll("a")).find(a => /Abrir em nova guia/.test(a.textContent));
  b.ok(bNova && /btn-navy/.test(bNova.className), "'↗ Abrir em nova guia' é o botão principal");
  b.ok(!/blob:/.test(c1.innerHTML), "sem endereço 'blob:' (no ar o navegador recusava abrir em guia nova; o Drive abria)");
  b.ok(/Clique na página para abrir em nova guia/.test(c1.textContent), "com a dica de clicar na página");
  const abertos = []; let guia = null;
  const novaGuia = () => ({ document: win.document.implementation.createHTMLDocument(""), close() { this.fechada = true; } });
  win.open = (u, alvo) => { abertos.push(u + "|" + alvo); guia = novaGuia(); return guia; };
  c1.querySelector("img").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
  b.igual(abertos.join(","), "|_blank", "clicar na imagem abre uma guia nova (vazia, no clique — o navegador não bloqueia)");
  const imgGuia = guia.document.querySelector("#sisgepPg img");
  b.ok(imgGuia && /^data:image\/jpeg/.test(imgGuia.getAttribute("src")), "e o documento é desenhado DENTRO da guia", guia.document.body.innerHTML.slice(0, 120));
  b.igual(guia.document.title, "rg.jpg", "com o nome do arquivo no título da guia");
  abertos.length = 0;
  const ev = new win.MouseEvent("click", { bubbles: true, cancelable: true });
  bNova.dispatchEvent(ev);
  b.ok(abertos.length === 1 && ev.defaultPrevented, "o botão '↗ Abrir em nova guia' faz o mesmo (e não segue o link)");
  b.passo("1c. Se o navegador não deixar abrir a guia: tela cheia dentro do SISGEP");
  win.open = () => null;
  c1.querySelector("img").dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  const visor = doc.getElementById("sisgepVisorTC");
  b.ok(visor && visor.querySelector(".sisgep-pg img") && /rg\.jpg/.test(visor.textContent), "abre o documento em tela cheia, com o nome");
  t.clicar(visor.querySelector("[data-sisgep-fechar-visor]"));
  b.ok(!doc.getElementById("sisgepVisorTC"), "e '✕ Fechar' volta para o pedido");
  win.open = (u, alvo) => { abertos.push(u + "|" + alvo); guia = novaGuia(); return guia; };

  b.passo("2. PDF é desenhado na página (pdf.js)");
  let renderizadas = 0;
  win.HTMLCanvasElement.prototype.getContext = () => ({});
  win.HTMLCanvasElement.prototype.toDataURL = () => "data:image/jpeg;base64,AA";
  win.pdfjsLib = { getDocument: () => ({ promise: Promise.resolve({ numPages: 7,
    getPage: () => Promise.resolve({ getViewport: () => ({ width: 100, height: 140 }),
      render: () => { renderizadas++; return { promise: Promise.resolve() }; } }) }) }) };
  const c2 = caixa();
  win.sisgepPreviaAnexo(c2, { nome: "cnh.pdf", tipo: "application/pdf", dataUrl: "data:application/pdf;base64," + PDF64,
    driveUrl: "https://drive.google.com/file/d/ABC/view" });
  await t.assentar(80);
  b.igual(c2.querySelectorAll("canvas").length, 5, "até 5 páginas desenhadas");
  b.igual(renderizadas, 5, "cada uma renderizada");
  b.ok(/Mostrando 5 de 7/.test(c2.textContent), "e avisa que tem mais páginas");
  b.ok(links(c2).some(l => /Google Drive\|https:\/\/drive\.google\.com\/file\/d\/ABC\/view/.test(l)), "com 'Abrir no Google Drive'");
  abertos.length = 0;
  c2.querySelector("canvas").dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await t.assentar(80);
  b.igual(abertos.join(","), "|_blank", "clicar na página do PDF abre uma guia nova");
  b.igual(guia.document.querySelectorAll("#sisgepPg img").length, 7, "com TODAS as páginas (7), não só as 5 da prévia");
  b.ok(/7 páginas/.test(guia.document.getElementById("sisgepSt").textContent), "e diz quantas páginas são");
  b.ok(/nova guia para ver todas/.test(c2.textContent), "o aviso de páginas a mais manda para a nova guia");

  b.passo("3. PDF com defeito: aviso e os dois links, nada de ícone quebrado");
  win.pdfjsLib = { getDocument: () => ({ promise: Promise.reject(new Error("corrompido")) }) };
  const c3 = caixa();
  win.sisgepPreviaAnexo(c3, { nome: "x.pdf", tipo: "application/pdf", dataUrl: "data:application/pdf;base64," + PDF64,
    driveUrl: "https://drive.google.com/file/d/XYZ/view" });
  await t.assentar(80);
  b.ok(/Não deu para desenhar este PDF/.test(c3.textContent), "avisa");
  b.igual(links(c3).length, 2, "e oferece nova aba e Drive");
  b.ok(!c3.querySelector("iframe,embed,object"), "sem iframe/embed (o que quebrava)");

  b.passo("4. pdf.js fora do ar: aviso com os links");
  delete win.pdfjsLib;
  const origAppend = doc.head.appendChild.bind(doc.head);
  doc.head.appendChild = n => { const r = origAppend(n); if (n.tagName === "SCRIPT") setTimeout(() => n.onerror && n.onerror(), 0); return r; };
  const c4 = caixa();
  win.sisgepPreviaAnexo(c4, { nome: "y.pdf", tipo: "application/pdf", dataUrl: "data:application/pdf;base64," + PDF64, driveUrl: "" });
  await t.assentar(80);
  b.ok(/A prévia de PDF não carregou/.test(c4.textContent), "avisa que a prévia não carregou");
  b.ok(links(c4).some(l => /nova guia/.test(l)), "e deixa abrir em nova guia");

  b.passo("4b. Pedido aberto chama o pdf.js várias vezes: baixa uma vez só");
  let scripts = 0;
  doc.head.appendChild = n => { if (n.tagName === "SCRIPT") { scripts++; setTimeout(() => { win.pdfjsLib = { GlobalWorkerOptions: {} }; n.onload(); }, 0); } return n; };
  let prontos = 0;
  win.sisgepCarregarPdfJs_(); win.sisgepCarregarPdfJs_(() => prontos++); win.sisgepCarregarPdfJs_(() => prontos++);
  await t.assentar(40);
  b.igual(scripts, 1, "um download só");
  b.igual(prontos, 2, "e todos que esperavam foram atendidos");
  win.sisgepCarregarPdfJs_(() => prontos++);
  b.igual(scripts, 1, "depois de carregado, não baixa de novo");

  b.passo("5. Outro formato: diz que não tem prévia, mas deixa abrir");
  const c5 = caixa();
  win.sisgepPreviaAnexo(c5, { nome: "a.docx", tipo: "application/msword", dataUrl: "data:application/msword;base64,AAAA", driveUrl: "" });
  b.ok(/Formato sem prévia/.test(c5.textContent) && links(c5).length === 1, "aviso e link");
  b.ok(c5.querySelector("a[download]") && /Baixar arquivo/.test(c5.textContent), "o link é '⬇ Baixar arquivo' (baixa, não tenta abrir guia)");
  b.ok(!/Clique na página/.test(c5.textContent), "sem página desenhada, sem a dica de clicar na página");

  b.fluxo("MENSAGEM E ANEXO NO FORMATO NOVO (mockup aprovado em 30/10/2026)");
  b.passo("6. O remetente que veio em minúsculo, como no print do usuário");
  const box = caixa();
  box.innerHTML = win.sisgepMsgHtml({ de: "wanderson nascimento castelo <wandersoncastelo39@gmail.com>", data: "29/10/2026 22:09",
    corpo: "  Quero o voucher de Pedagogia para 2027/1.\nWanderson  " });
  b.igual(box.querySelector(".sg-quem b").textContent, "Wanderson Nascimento Castelo", "nome com iniciais maiúsculas");
  b.igual(box.querySelector(".sg-quem span").textContent, "wandersoncastelo39@gmail.com", "e-mail separado, embaixo");
  b.igual(box.querySelector(".sg-av").textContent, "W", "a inicial no círculo");
  b.ok(/29\/10\/2026/.test(box.querySelector(".sg-data").textContent) && /22:09/.test(box.querySelector(".sg-data").textContent), "data e hora à direita");
  b.igual(win.sisgepNomeBonito("MARIA DAS DORES DE SOUZA"), "Maria das Dores de Souza", "de/das ficam minúsculos");
  b.igual(win.sisgepNomeBonito("Maria McAllister"), "Maria McAllister", "nome já escrito à mão não é mexido");
  box.innerHTML = win.sisgepMsgHtml({ de: "x", corpo: "<script>alert(1)</script>" });
  b.ok(!box.querySelector("script"), "texto do e-mail não vira código na tela");

  b.passo("7. Anexo: ícone pelo tipo, nome legível, etiqueta");
  box.innerHTML = win.sisgepAnexoHtml({ indice: 0, nome: "CNH-e.pdf (22).pdf" }, { attr: "data-vpe", etiqueta: "cnh", pessoa: "wanderson castelo" }) +
    win.sisgepAnexoHtml({ indice: 1, nome: "foto.JPG" }, { attr: "data-vpe", etiqueta: "CONTRACHEQUE" }) +
    win.sisgepAnexoHtml({ indice: 2, nome: "grande.zip" }, { attr: "data-cxs", ver: false, nota: "grande demais" });
  const ics = Array.from(box.querySelectorAll(".sg-ic")).map(x => x.className + ":" + x.textContent);
  b.igual(ics.join(" | "), "sg-ic pdf:PDF | sg-ic img:IMG | sg-ic :ZIP", "PDF vermelho, imagem verde, outro cinza");
  b.igual(Array.from(box.querySelectorAll(".sg-chip")).map(x => x.textContent).join(","), "CNH,Contracheque", "etiquetas legíveis");
  b.ok(/Wanderson Castelo/.test(box.textContent), "nome da pessoa no documento");
  b.igual(box.querySelectorAll("button").length, 2, "anexo grande demais fica sem 'Ver'");
  win.sisgepMarcarAnexo(box, 1);
  b.igual(box.querySelector(".sel").getAttribute("data-anexo"), "1", "o anexo da prévia fica destacado");
  b.igual(win.sisgepAnexoPrincipal([{ indice: 0, classificacao: "CNH" }, { indice: 1, classificacao: "CONTRACHEQUE" }]).indice, 1,
    "a prévia abre primeiro a prova de vínculo");
  b.igual(win.sisgepAnexoPrincipal([{ indice: 0, disponivel: false }, { indice: 1 }]).indice, 1, "e pula o que não dá para abrir");

  b.naoTestavel("o pdf.js real dentro do iframe do Apps Script", "só no navegador, em HML");
  b.resumo();
  process.exit(process.exitCode || 0);
})();
