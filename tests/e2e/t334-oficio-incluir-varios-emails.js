/** OFÍCIO · "+ Incluir" do modal de envio aceita vários e-mails colados (04/12/2026, pedido do usuário; "sim, pode alterar o incluir").
 *  Defeito: o campo conferia o texto inteiro como UM endereço e recusava a lista com ";". Roda o script REAL do OficiosConferencia.html. */
const b = require("./base"); const fs = require("fs"); const path = require("path");
const { JSDOM } = require("jsdom");
const html = fs.readFileSync(path.join(__dirname, "../../OficiosConferencia.html"), "utf8");
const bloco = html.split("<script>").map(x => x.split("</script>")[0]).find(x => x.indexOf("modalEnvioMontarSeletor") > -1);
function montar(emails) {
  const d = new JSDOM('<div id="modalEnvioSeletor"></div><button id="btnModalEnviarOficioAgora"></button>', { runScripts: "outside-only" });
  const avisos = []; d.window.toast = (m, t) => avisos.push(t + ":" + m);
  d.window.eval(bloco); d.window.modalEnvioMontarSeletor("", emails);
  const incluir = txt => { d.window.document.getElementById("modalEnvioNovoEmail").value = txt; d.window.document.getElementById("modalEnvioAddBtn").onclick(); };
  return { d, avisos, incluir, escolhidos: () => d.window.modalEnvioDestinatariosEscolhidos(), campo: () => d.window.document.getElementById("modalEnvioNovoEmail").value };
}
b.fluxo("OFÍCIO · incluir e-mails no modal de envio");
let t = montar("contabilidade@multivix.edu.br");
t.incluir("natalia.souza@multivix.edu.br;dp.corporativo@multivix.edu.br");
b.ok(t.escolhidos().length === 3 && t.escolhidos().indexOf("dp.corporativo@multivix.edu.br") > -1, "dois e-mails colados com ';' entram, marcados", t.escolhidos().join(","));
b.ok(t.campo() === "" && /2 e-mails incluídos/.test(t.avisos.join("|")), "campo limpo e aviso de 2 incluídos", t.avisos.join("|"));
t = montar("a@x.com");
t.incluir("novo@x.com"); b.ok(t.escolhidos().length === 2, "um e-mail por vez continua igual");
t.incluir("novo@x.com"); b.ok(t.escolhidos().length === 2 && /já está na lista/.test(t.avisos.join("|")), "repetido é ignorado e avisa");
t = montar("a@x.com");
t.incluir("b@x.com, c@x.com  d@x.com A@X.com");
b.ok(t.escolhidos().length === 4, "vírgula e espaço separam; repetido com outra caixa é ignorado", t.escolhidos().join(","));
t = montar("a@x.com");
t.incluir("bom@x.com; ruim; outro@x.com");
b.ok(t.escolhidos().length === 3 && t.campo() === "ruim" && /inválido: ruim/.test(t.avisos.join("|")), "os certos entram; o errado fica no campo e é avisado", t.campo() + " | " + t.avisos.join("|"));
t = montar("a@x.com"); t.incluir("   "); b.ok(t.escolhidos().length === 1 && !t.avisos.length, "campo vazio não faz nada");
b.resumo(); process.exit(process.exitCode || 0);
