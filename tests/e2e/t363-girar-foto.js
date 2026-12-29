/** PRÉVIA DE ANEXO · BOTÃO ↻ GIRAR (15/12/2026). Usuário: "Tem como colocar um botão para girar a imagem" → desenho
 *  (mock-girar) → "Pode fazer o botão girar e publica em produção". Prova no Chromium de verdade (canvas real): o botão
 *  só aparece em foto; cada clique gira 90° a partir do ORIGINAL (4 cliques voltam ao começo); o arquivo não é tocado.
 *  NÃO PROVA: o uso no ar. */
const fs = require("fs"), path = require("path"), cp = require("child_process");
const b = require("./base");
(async () => {
  const raiz = (() => { try { return cp.execSync("npm root -g", { encoding: "utf8" }).trim(); } catch (e) { return ""; } })();
  let pw; try { pw = require(require.resolve("playwright", { paths: [process.env.NODE_PATH || "", raiz].filter(Boolean) })); } catch (e) {}
  if (!pw) { b.naoTestavel("o botão Girar", "playwright/Chromium não disponível aqui"); b.resumo(); return; }
  const s = fs.readFileSync(path.join(__dirname, "../../VoucherPedidosEmailUI.html"), "utf8");
  const i = s.indexOf("/* 15/12/2026 (usuário: \"botão para girar"), j = s.indexOf("</script>", i);
  b.ok(i > 0 && j > i, "o código do Girar está junto da prévia");
  const codigo = s.slice(i, j);
  const br = await pw.chromium.launch(); const p = await br.newPage();
  await p.setContent("<html><body></body></html>"); await p.addScriptTag({ content: codigo + ";window.sisgepAbrirNovaGuia_=function(){};window.sisgepCarregarPdfJs_=function(){};" });
  b.fluxo("foto: o botão aparece e gira");
  const r = await p.evaluate(async () => {
    const c = document.createElement("canvas"); c.width = 40; c.height = 20; const x = c.getContext("2d");
    x.fillStyle = "#f00"; x.fillRect(0, 0, 20, 20); x.fillStyle = "#00f"; x.fillRect(20, 0, 20, 20);   // esquerda vermelha, direita azul
    const url = c.toDataURL("image/png");
    const cx = document.createElement("div"); document.body.appendChild(cx);
    sisgepPreviaAnexo(cx, { dataUrl: url, tipo: "image/png", nome: "rg.png", driveUrl: "https://drive/x" });
    const bt = cx.querySelector("[data-sisgep-girar]"), im = cx.querySelector("img");
    const espera = () => new Promise(ok => { const t0 = Date.now(); const src0 = im.src; (function v() { if (im.src !== src0 && im.complete && im.naturalWidth) ok(); else if (Date.now() - t0 > 3000) ok(); else setTimeout(v, 20); })(); });
    const cor = (px, py) => { const k = document.createElement("canvas"); k.width = im.naturalWidth; k.height = im.naturalHeight; const y = k.getContext("2d"); y.drawImage(im, 0, 0); const d = y.getImageData(px, py, 1, 1).data; return d[0] > 150 ? "vermelho" : d[2] > 150 ? "azul" : "?"; };
    const out = { temBotao: !!bt, texto: bt && bt.textContent, depoisDrive: bt && bt.previousElementSibling && /Google Drive/.test(bt.previousElementSibling.textContent), passos: [] };
    for (let n = 1; n <= 4; n++) { bt.click(); await espera(); out.passos.push({ w: im.naturalWidth, h: im.naturalHeight, topo: cor(Math.floor(im.naturalWidth / 2), 2) }); }
    const pdf = document.createElement("div"); document.body.appendChild(pdf);
    sisgepPreviaAnexo(pdf, { dataUrl: "data:application/pdf;base64,JVBERi0=", tipo: "application/pdf", nome: "cc.pdf" });
    out.pdfSemBotao = !pdf.querySelector("[data-sisgep-girar]");
    return out;
  });
  await br.close();
  b.ok(r.temBotao && r.texto === "↻ Girar", "a foto ganha o botão ↻ Girar");
  b.ok(r.depoisDrive, "ele fica ao lado de \"Abrir no Google Drive\", como no desenho");
  b.ok(r.passos[0].w === 20 && r.passos[0].h === 40 && r.passos[0].topo === "vermelho", "1 clique: 90° no sentido do relógio (o lado esquerdo vai para cima)", JSON.stringify(r.passos[0]));
  b.ok(r.passos[1].w === 40 && r.passos[1].h === 20, "2 cliques: de cabeça para baixo vira certo (180°)", JSON.stringify(r.passos[1]));
  b.ok(r.passos[2].w === 20 && r.passos[2].h === 40 && r.passos[2].topo === "azul", "3 cliques: 270°", JSON.stringify(r.passos[2]));
  b.ok(r.passos[3].w === 40 && r.passos[3].h === 20, "4 cliques: volta ao original", JSON.stringify(r.passos[3]));
  b.fluxo("PDF: sem o botão");
  b.ok(r.pdfSemBotao, "PDF não tem ↻ Girar");
  b.resumo(); process.exit(process.exitCode || 0);
})();
