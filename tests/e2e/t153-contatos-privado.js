/**
 * t153 — O MÓDULO DE CONTATOS NÃO TEM NENHUMA FUNÇÃO PÚBLICA
 *
 * contatos.gs tinha 12 funções públicas (alcançáveis por google.script.run) e
 * nenhuma checava sessão: uma chamada anônima de adicionarContato GRAVOU um
 * contato, e organizarListasWhatsApp anônima gerou as listas (medido em
 * 02/12/2026). O usuário confirmou que o módulo não está em uso, e nenhuma
 * tela nem outro arquivo o chama. Ficou no projeto (REGRA Nº 1: nada se
 * apaga), mas as 12 viraram PRIVADAS (sufixo `_`): o Apps Script não expõe
 * função assim a google.script.run. Reabrir o módulo é renomear.
 *
 * O que ESTE teste prova: (1) nenhuma função pública sobrou no arquivo;
 * (2) nada no projeto ainda chama os nomes antigos; (3) o módulo continua
 * funcionando por dentro (adicionar, buscar, atualizar, excluir).
 * O que NÃO prova: a regra do sufixo `_` é da plataforma, não deste teste.
 */
const fs = require("fs"), path = require("path");
const b = require("./base");
const { fluxo, passo, ok, igual, resumo } = b;
const { g } = b.subir({});
const RAIZ = path.resolve(__dirname, "..", "..");
const NOMES = ["adicionarContato", "excluirContato", "atualizarContato", "buscarContatos", "buscarContatosFiltrados",
  "obterDashboardContatos", "obterContatoPorId", "excluirContatos", "listarListasTransmissao",
  "listarListasTransmissaoDisponiveis", "organizarListasWhatsApp", "buscarListaWhatsApp"];

fluxo("CONTATOS · nenhuma porta pública");
passo("1. as 12 funções antigas não existem mais como públicas");
NOMES.forEach(n => {
  igual(typeof g[n], "undefined", n + " não é mais função pública");
  ok(typeof g[n + "_"] === "function", n + "_ existe (privada)");
});
passo("2. contatos.gs não declara função pública nenhuma");
{
  const src = fs.readFileSync(path.join(RAIZ, "contatos.gs"), "utf8");
  const publicas = (src.match(/^function ([A-Za-z0-9]+)\(/gm) || []);
  igual(publicas.length, 0, "todas as funções de contatos.gs terminam em _", publicas.join(", "));
}
passo("3. nada no projeto ainda chama os nomes antigos");
{
  const re = new RegExp("\\b(" + NOMES.join("|") + ")\\(", "g");
  const achados = [];
  fs.readdirSync(RAIZ).filter(f => /\.(gs|html)$/.test(f)).forEach(f => {
    fs.readFileSync(path.join(RAIZ, f), "utf8").split("\n").forEach((l, i) => {
      const t = l.trim();
      if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
      if (re.test(l)) achados.push(f + ":" + (i + 1));
      re.lastIndex = 0;
    });
  });
  igual(achados.length, 0, "ninguém chama o nome público antigo", achados.join(", "));
}
fluxo("CONTATOS · o módulo continua funcionando por dentro");
passo("4. adicionar → buscar → filtrar → dashboard → atualizar → excluir");
{
  const NOVO = { nome: "Maria Teste Contato", telefone: "(27) 99999-1234", email: "maria.teste@exemplo.com", escola: "EMEF Teste" };
  const add = g.adicionarContato_(NOVO);
  ok(add && add.erro === false, "adiciona", JSON.stringify(add));
  const meu = (g.buscarContatos_() || []).filter(c => c.nome === NOVO.nome)[0];
  ok(!!meu && !!meu.id, "busca e acha, com id gerado");
  ok(JSON.stringify(g.buscarContatosFiltrados_({ termo: "maria" })).indexOf(NOVO.nome) > -1, "filtra pelo termo");
  ok(g.obterDashboardContatos_().total >= 1, "o dashboard conta");
  const upd = g.atualizarContato_({ id: meu.id, nome: "Maria Atualizada Contato", telefone: NOVO.telefone, email: NOVO.email });
  ok(upd && upd.erro === false, "atualiza", JSON.stringify(upd));
  igual(g.obterContatoPorId_(meu.id).contato.nome, "Maria Atualizada Contato", "e a atualização foi gravada");
  ok(g.excluirContato_({ id: meu.id }).erro === false, "exclui");
  ok(!(g.buscarContatos_() || []).some(c => c.id === meu.id), "e some da busca");
}
resumo();
