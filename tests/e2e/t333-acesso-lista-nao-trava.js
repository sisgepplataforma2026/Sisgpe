/** ACESSO · A LISTA NÃO PODE TRAVAR (03/12/2026). Defeito real: na produção a lista ficou em "Carregando..." porque dependia da função que traz
 *  "online agora". Agora a lista vem da função de sempre e o estado é opcional. Aqui a função de estado falha e a lista tem que aparecer. */
const b = require("./base"); const dom = require("./dom");
const esperar = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { g } = b.subir({}); b.seedUsuarios(g); const TOKEN = b.logar(g, "wanderson");
  const abrir = () => { const t = dom.montar(g, ["index.html"], { token: TOKEN }); t.win.SISGEP_TOKEN_SESSAO = TOKEN; return t; };
  b.fluxo("ACESSO · lista com tudo funcionando");
  let t = abrir(); await esperar(1500); t.win.spIr("config"); await esperar(800); t.win.cfgAba("usuarios"); await esperar(2000);
  let txt = t.win.document.getElementById("acLista").textContent;
  b.ok(/Wanderson Castelo/.test(txt) && /Rogério/.test(txt) && /online agora/.test(txt), "lista com os usuários e o 'online agora'", txt.slice(0, 80));
  b.fluxo("ACESSO · a função de estado falha: a lista continua");
  const original = g.acessoListarUsuariosComEstado;
  g.acessoListarUsuariosComEstado = function () { throw new Error("Ocorreu um erro no servidor durante a leitura do armazenamento. Código do erro: INTERNAL."); };
  t = abrir(); await esperar(1500); t.win.spIr("config"); await esperar(800); t.win.cfgAba("usuarios"); await esperar(2000);
  txt = t.win.document.getElementById("acLista").textContent;
  b.ok(/Wanderson Castelo/.test(txt) && /Rogério/.test(txt) && !/Carregando/.test(txt), "a lista aparece mesmo sem o estado (sem 'online agora')", txt.slice(0, 80));
  b.ok(!/online agora/.test(txt), "e não inventa 'online agora'");
  g.acessoListarUsuariosComEstado = original;
  b.fluxo("ACESSO · a lista de sempre falha: aparece o erro, não 'Carregando...'");
  const origLista = g.acessoListarUsuarios;
  g.acessoListarUsuarios = function () { throw new Error("falha simulada"); };
  t = abrir(); await esperar(1500); t.win.spIr("config"); await esperar(800); t.win.cfgAba("usuarios"); await esperar(2000);
  txt = t.win.document.getElementById("acLista").textContent;
  b.ok(/falha simulada/.test(txt) && !/Carregando/.test(txt), "mostra o erro em vez de ficar carregando", txt.slice(0, 80));
  g.acessoListarUsuarios = origLista;
  b.fluxo("ACESSO · dado inesperado quebra o desenho: aparece o erro, não 'Carregando...' (04/12/2026)");
  g.acessoListarUsuarios = function () { return { ok: true, usuarios: [{ usuario: "x", nome: "X", status: "ATIVO", todos: false }] }; };   // sem 'modulos'
  t = abrir(); await esperar(1500); t.win.spIr("config"); await esperar(800); t.win.cfgAba("usuarios"); await esperar(2000);
  txt = t.win.document.getElementById("acLista").textContent;
  b.ok(/Erro ao desenhar a lista/.test(txt) && !/Carregando/.test(txt), "mostra 'Erro ao desenhar a lista' com o motivo", txt.slice(0, 90));
  g.acessoListarUsuarios = origLista;
  b.resumo(); process.exit(process.exitCode || 0);
})();
