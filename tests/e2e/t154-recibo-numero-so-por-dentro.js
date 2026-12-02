/**
 * t154 — O NÚMERO OFICIAL DE RECIBO SÓ SAI POR DENTRO DE UMA EMISSÃO PROTEGIDA
 *
 * `gerarNumeroReciboSeguro` e `gerarPDFRecibo` eram públicas e sem guarda.
 * Medido em 02/12/2026, como visitante anônimo: a primeira devolveu
 * "REC-042/2026" e moveu o contador oficial SEQ_RECIBO de 41 para 42; a
 * segunda também consumiu o número (e, no Apps Script de verdade, geraria o
 * PDF e o guardaria no Drive). Número gasto não volta: fica buraco na
 * numeração oficial. As duas têm UM chamador cada, interno, em funções que já
 * exigem sessão. Viraram privadas (sufixo `_`). O que NÃO se prova aqui: a
 * regra do sufixo `_` é da plataforma.
 */
const fs = require("fs"), path = require("path");
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;
const { g } = b.subir({});
const RAIZ = path.resolve(__dirname, "..", "..");

fluxo("RECIBO · nenhuma porta pública para o número");
passo("1. os nomes públicos antigos não existem");
igual(typeof g.gerarNumeroReciboSeguro, "undefined", "gerarNumeroReciboSeguro não é mais pública");
igual(typeof g.gerarPDFRecibo, "undefined", "gerarPDFRecibo não é mais pública");
ok(typeof g.gerarNumeroReciboSeguro_ === "function" && typeof g.gerarPDFRecibo_ === "function", "as versões privadas existem");

passo("2. nada no projeto chama os nomes antigos");
{
  const re = /\b(gerarNumeroReciboSeguro|gerarPDFRecibo)\(/g, achados = [];
  fs.readdirSync(RAIZ).filter(f => /\.(gs|html)$/.test(f)).forEach(f =>
    fs.readFileSync(path.join(RAIZ, f), "utf8").split("\n").forEach((l, i) => {
      const t = l.trim(); if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
      if (re.test(l)) achados.push(f + ":" + (i + 1)); re.lastIndex = 0;
    }));
  igual(achados.length, 0, "ninguém chama o nome público", achados.join(", "));
}
passo("3. por dentro, a numeração continua andando de um em um");
{
  const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);
  const cfg = ss.getSheetByName("CONFIG") || ss.insertSheet("CONFIG");
  cfg.getRange(1, 1, 2, 2).setValues([["ANO_RECIBO", String(new Date().getFullYear())], ["SEQ_RECIBO", 41]]);
  const n1 = g.gerarNumeroReciboSeguro_(), n2 = g.gerarNumeroReciboSeguro_();
  ok(/042\//.test(n1) && /043\//.test(n2), "REC-042 e depois REC-043", n1 + " · " + n2);
}
resumo();
