/** SUSPENSÃO DE ACESSO (03/12/2026): inativa dois usuários, apaga só as sessões deles, recusa ambiguidade e quem não é o dono. */
const b = require("./base");
const { g } = b.subir({}); b.seedUsuarios(g);
const aba = g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName(g.ABA_USUARIOS_LOGIN);
aba.getRange(5, 1, 2, 8).setValues([
  ["marcelia", "x", "Marcélia Gomes", "secretaria@sindeducacao.com", "USUARIO", "ATIVO", "NAO", ""],
  ["josimar", "x", "Josimar Silva", "josimar@sindeducacao.com", "USUARIO", "ATIVO", "NAO", ""]]);
const st = (l) => String(aba.getRange(l, 6).getValue());
const TW = b.logar(g, "wanderson"), TR = b.logar(g, "rogerio");
// sessões dos dois alvos, criadas como o login cria
const sMar = g.salvarSessaoUsuario_({ usuario: "marcelia", nome: "Marcélia Gomes", email: "secretaria@sindeducacao.com" });
const sJos = g.salvarSessaoUsuario_({ usuario: "josimar", nome: "Josimar Silva", email: "josimar@sindeducacao.com" });
b.fluxo("SUSPENSÃO · trava do dono");
g.Session = { getActiveUser: () => ({ getEmail: () => "visitante@x.com" }), getEffectiveUser: () => ({ getEmail: () => "dono@x.com" }), getScriptTimeZone: () => "America/Sao_Paulo" };
b.ok(g.suspenderAcessoAplicar().ok === false && st(5) === "ATIVO", "quem não é o dono é recusado e nada muda");
g.Session = { getActiveUser: () => ({ getEmail: () => "dono@x.com" }), getEffectiveUser: () => ({ getEmail: () => "dono@x.com" }), getScriptTimeZone: () => "America/Sao_Paulo" };
b.fluxo("SUSPENSÃO · simular não grava");
const sim = g.suspenderAcessoSimular();
b.ok(sim.ok && sim.sessoes === 2 && st(5) === "ATIVO" && !!g.getSessaoUsuario(sMar), "simulação acha as 2 pessoas e 2 sessões e não grava nada");
b.fluxo("SUSPENSÃO · aplicar");
const ap = g.suspenderAcessoAplicar();
b.ok(ap.ok && st(5) === "INATIVO" && st(6) === "INATIVO", "os dois ficam INATIVO");
b.ok(!g.getSessaoUsuario(sMar) && !g.getSessaoUsuario(sJos), "as sessões abertas dos dois caem");
b.ok(!!g.getSessaoUsuario(TW) && !!g.getSessaoUsuario(TR), "a sessão de OUTROS usuários continua viva");
b.ok(g.autenticarUsuario("marcelia", "x").ok === false, "o login dela é recusado");
b.fluxo("SUSPENSÃO · desfazer");
g.suspenderAcessoDesfazer();
b.ok(st(5) === "ATIVO" && st(6) === "ATIVO", "desfazer volta os dois para ATIVO");
b.fluxo("SUSPENSÃO · ambiguidade");
aba.getRange(7, 1, 1, 8).setValues([["josimar2", "x", "Josimar", "outro@x.com", "USUARIO", "ATIVO", "NAO", ""]]);
aba.getRange(8, 1, 1, 8).setValues([["josimar3", "x", "Josimar", "outro2@x.com", "USUARIO", "ATIVO", "NAO", ""]]);
const am = g.suspenderAcessoAplicar();
b.ok(am.ok === false && st(5) === "ATIVO", "dois 'Josimar' iguais: para e não grava nada");
b.resumo(); process.exit(process.exitCode || 0);
