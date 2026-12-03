/**
 * t154 — DIAGNÓSTICOS DE FILA/LATÊNCIA EXIGEM ADMINISTRADOR; RECIBO NÃO QUEIMA NÚMERO
 *
 * (auditoria de padronização, 03/12/2026 — homologação)
 *  1. diagnosticoFilaOficiosSISGEP, diagnosticoLatenciaSISGEP e diagnosticoCaminhosSISGEP eram
 *     públicas e sem guarda. Agora: só administrador com sessão ou o dono no editor.
 *     (pingSISGEP fica como está: devolve só Date.now() e serve para medir o custo de partida.)
 *  2. gerarNumeroReciboSeguro e gerarPDFRecibo eram públicas: uma chamada anônima gastava o
 *     SEQ_RECIBO (41→42). Agora terminam em "_" (privadas) e continuam sendo chamadas por dentro.
 * NÃO PROVA: Apps Script real nem a publicação do app (REGRA Nº -1).
 */
const fs = require("fs");
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;
const { g } = b.subir({});
b.seedUsuarios(g);
const TOKEN_ADMIN = b.logar(g, "wanderson");
const TOKEN_COMUM = b.logar(g, "rogerio");
g.PropertiesService.getScriptProperties().setProperty("SISGEP_AMBIENTE", "homologacao");
const DONO = g.__donoDoProjetoEmail;
function como(email, fn) {
  const antes = g.__usuarioAtivoEmail; g.__usuarioAtivoEmail = email;
  try { return { ok: true, valor: fn() }; } catch (e) { return { ok: false, erro: String(e && e.message || e) }; }
  finally { g.__usuarioAtivoEmail = antes; }
}
function aberturas(fn) {
  const SS = g.SpreadsheetApp, o1 = SS.openById, o2 = SS.getActiveSpreadsheet; let n = 0;
  SS.openById = function (id) { n++; return o1.call(SS, id); };
  SS.getActiveSpreadsheet = function () { n++; return o2.call(SS); };
  try { fn(); return n; } finally { SS.openById = o1; SS.getActiveSpreadsheet = o2; }
}
const F = ["diagnosticoFilaOficiosSISGEP", "diagnosticoLatenciaSISGEP", "diagnosticoCaminhosSISGEP"];
fluxo("DIAGNÓSTICOS · quem é recusado");
F.forEach(nome => {
  passo(nome);
  ok(!como("", () => g[nome](undefined)).ok, nome + ": anônimo recusado");
  ok(!como("alguem@gmail.com", () => g[nome](undefined)).ok, nome + ": conta de fora recusada");
  ok(!como("", () => g[nome](TOKEN_COMUM)).ok, nome + ": usuário comum recusado");
  ok(!como("", () => g[nome]("token-inventado")).ok, nome + ": token inventado recusado");
  igual(aberturas(() => como("", () => g[nome](undefined))), 0, nome + ": recusa antes de abrir planilha");
});
fluxo("DIAGNÓSTICOS · quem passa pela porta");
F.forEach(nome => {
  const adm = como("", () => g[nome](TOKEN_ADMIN));
  ok(adm.ok || !/Sess[aã]o inv[aá]lida|permiss|administrador/i.test(adm.erro || ""), nome + ": administrador passa pela porta", adm.ok ? "" : adm.erro);
  const dono = como(DONO, () => g[nome](undefined));
  ok(dono.ok || !/Sess[aã]o inv[aá]lida|permiss|administrador/i.test(dono.erro || ""), nome + ": dono no editor passa pela porta", dono.ok ? "" : dono.erro);
});
fluxo("RECIBO · número não se gasta por chamada externa");
passo("as duas funções são privadas e continuam sendo usadas por dentro");
const src = fs.readFileSync(require("path").join(__dirname, "..", "..", "Recibo.gs"), "utf8");
ok(/function gerarNumeroReciboSeguro_\(/.test(src) && /function gerarPDFRecibo_\(/.test(src), "declaradas com sufixo _");
ok(!/function gerarNumeroReciboSeguro\(/.test(src) && !/function gerarPDFRecibo\(/.test(src), "não existe mais versão pública");
ok(/gerarNumeroReciboSeguro_\(\)/.test(src) && (src.match(/gerarPDFRecibo_\(/g) || []).length >= 3, "chamadas internas atualizadas");
resumo();
