/**
 * t155 — ROTINAS DE EDITOR EXIGEM ADMINISTRADOR; TRES FUNCOES VIRARAM PRIVADAS (03/12/2026, homologacao)
 * Guarda: copiarUsuariosParaHomologacao, gerarMatriculasEmLote, importarHistoricoParqueChina.
 * Privadas (so o sufixo _): gerarPDFFichaSindicalizacao_, registrarOuAtualizarCadastroVoucher_.
 * NAO PROVA: Apps Script real (REGRA Nº -1).
 */
const fs = require("fs"), path = require("path");
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;
const { g } = b.subir({});
b.seedUsuarios(g);
const ADM = b.logar(g, "wanderson"), COMUM = b.logar(g, "rogerio");
const DONO = g.__donoDoProjetoEmail;
function como(email, fn) {
  const a = g.__usuarioAtivoEmail; g.__usuarioAtivoEmail = email;
  try { return { ok: true, v: fn() }; } catch (e) { return { ok: false, erro: String(e && e.message || e) }; }
  finally { g.__usuarioAtivoEmail = a; }
}
function aberturas(fn) {
  const S = g.SpreadsheetApp, o = S.openById; let n = 0;
  S.openById = function (id) { n++; return o.call(S, id); };
  try { fn(); return n; } finally { S.openById = o; }
}
const PORTA = /Sess[aã]o inv[aá]lida|permiss|administrador|acesso/i;
fluxo("ROTINAS DE EDITOR · quem é recusado");
["copiarUsuariosParaHomologacao", "gerarMatriculasEmLote", "importarHistoricoParqueChina"].forEach(n => {
  passo(n);
  ok(!como("", () => g[n](undefined)).ok, n + ": anônimo recusado");
  ok(!como("alguem@gmail.com", () => g[n](undefined)).ok, n + ": conta de fora recusada");
  ok(!como("", () => g[n](COMUM)).ok, n + ": usuário comum recusado");
  igual(aberturas(() => como("", () => g[n](undefined))), 0, n + ": recusa antes de abrir qualquer planilha");
  const d = como(DONO, () => g[n](undefined));
  ok(d.ok || !PORTA.test(d.erro || ""), n + ": o dono no editor passa pela porta", d.ok ? "" : d.erro);
});
fluxo("PRIVADAS · só o nome mudou");
const lerSrc = f => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
const todos = fs.readdirSync(path.join(__dirname, "..", "..")).filter(f => /\.(gs|html)$/.test(f)).map(lerSrc).join("\n");
["gerarPDFFichaSindicalizacao", "registrarOuAtualizarCadastroVoucher"].forEach(n => {
  ok(new RegExp("function " + n + "_\\(").test(todos), n + "_ declarada");
  ok(!new RegExp("\\b" + n + "\\(").test(todos), "nenhuma chamada ao nome público antigo " + n);
  ok(typeof g[n] === "undefined", n + " deixou de existir como função pública no emulador");
});
resumo();
