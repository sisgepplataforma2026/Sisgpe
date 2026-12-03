/**
 * LISTA DE VOUCHERS · A TABELA NÃO PODE COLAPSAR (03/12/2026). Defeito real em produção: a regra "tabela adaptativa" (container-type:inline-size) sem largura
 * própria deixou o contêiner com largura 0 dentro do pai flex, e a lista inteira (cabeçalho e linhas) sumiu, com os cartões de contagem normais. Reproduzido no Chromium
 * (largura 0 → 1123/1614/794 px com a correção). Este teste é estático (o Chromium não roda na suíte): trava que o contêiner sempre declare largura própria.
 * NÃO PROVA o desenho na tela real; isso foi medido no Chromium à parte.
 */
const b = require("./base");
const fs = require("fs"), path = require("path");
const css = fs.readFileSync(path.join(__dirname, "..", "..", "Scripts_Certificado.html"), "utf8");
b.fluxo("LISTA DE VOUCHERS · contêiner da tabela");
const m = css.match(/\.cert-tabela-wrap\{[^}]*container-type:inline-size[^}]*\}/);
b.ok(!!m, "a regra do contêiner existe");
b.ok(m && /width:100%/.test(m[0]) && /min-width:0/.test(m[0]), "o contêiner declara width:100% e min-width:0 (sem isso colapsa a 0 num pai flex)", m && m[0]);
b.resumo(); process.exit(process.exitCode || 0);
