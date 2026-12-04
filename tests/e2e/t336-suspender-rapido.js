/** CONFIGURAÇÕES · SUSPENDER ACESSO RÁPIDO (04/12/2026): inativa e derruba a sessão pelo NOME, sem depender da lista de usuários. */
const b = require("./base"); const dom = require("./dom");
const esperar = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { g } = b.subir({}); b.seedUsuarios(g);
  const aba = g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName(g.ABA_USUARIOS_LOGIN);
  const st = l => String(aba.getRange(l, 6).getValue());
  const TW = b.logar(g, "wanderson"), TR = b.logar(g, "rogerio"), TJ = b.logar(g, "joscimar");
  b.fluxo("SUSPENDER RÁPIDO · servidor");
  let r = g.acessoSuspenderBuscar("Rogério", TW);
  b.ok(r.ok && r.usuario === "rogerio" && r.nome === "Rogério" && !r.jaInativo, "acha pelo nome e mostra quem é", JSON.stringify(r));
  b.ok(g.acessoSuspenderBuscar("joscimar@sindeducacao.com", TW).usuario === "joscimar", "acha pelo e-mail");
  b.ok(g.acessoSuspenderBuscar("Wanderson", TW).usuario === "wanderson", "acha por parte do nome quando só uma pessoa casa");
  r = g.acessoSuspenderBuscar("ninguem", TW);
  b.ok(r.ok === false && /Ninguém encontrado/.test(r.mensagem), "nome que não existe: não faz nada", r.mensagem);
  aba.appendRow(["rogeria", "x", "Rogério Dois", "rogeria@x.com", "USUARIO", "ATIVO"]);
  r = g.acessoSuspenderBuscar("Rog", TW);
  b.ok(r.ok === false && /Mais de uma pessoa/.test(r.mensagem), "mais de uma pessoa casa: não escolhe por ninguém", r.mensagem);
  let negou = false; try { negou = g.acessoSuspenderBuscar("Rogério", TJ).ok === false; } catch (e) { negou = true; }
  b.ok(negou, "usuário comum não consegue nem buscar");
  let negou2 = false; try { negou2 = g.acessoSuspenderConfirmar("rogerio", TJ).ok === false; } catch (e) { negou2 = true; }
  b.ok(negou2 && st(3) === "ATIVO", "usuário comum não consegue inativar");
  r = g.acessoSuspenderConfirmar("rogerio", TW);
  b.ok(r.ok && r.sessoesDerrubadas === 1 && st(3) === "INATIVO" && !g.getSessaoUsuario(TR), "inativa, derruba a sessão e o login é recusado", r.mensagem);
  b.ok(g.autenticarUsuario("rogerio", "Senha@2026").ok === false, "o login dele é recusado");
  const eu = g.acessoSuspenderConfirmar("wanderson", TW);
  b.ok(eu.ok === false && st(2) === "ATIVO" && !!g.getSessaoUsuario(TW), "o administrador não inativa a si mesmo");
  b.fluxo("SUSPENDER RÁPIDO · tela (Visão geral, sem abrir a lista)");
  const t = dom.montar(g, ["index.html"], { token: TW }); t.win.SISGEP_TOKEN_SESSAO = TW;
  await esperar(1500); t.win.spIr("config"); await esperar(1500);
  const d = t.win.document;
  b.ok(!!d.getElementById("cfgSuspNome") && !!d.getElementById("cfgSuspBtn"), "o bloco aparece na Visão geral");
  let pergunta = ""; t.win.confirm = m => { pergunta = m; return true; };
  d.getElementById("cfgSuspNome").value = "Joscimar"; d.getElementById("cfgSuspBtn").onclick ? d.getElementById("cfgSuspBtn").onclick() : t.win.cfgSuspender();
  await esperar(1500);
  b.ok(/Inativar Joscimar \(joscimar/.test(pergunta), "pergunta antes, com nome e login", pergunta.slice(0, 70));
  b.ok(st(4) === "INATIVO" && !g.getSessaoUsuario(TJ), "inativou e derrubou a sessão pela tela");
  b.ok(/Joscimar/.test(d.getElementById("cfgSuspMsg").textContent) && d.getElementById("cfgSuspNome").value === "", "mostra o resultado e limpa o campo", d.getElementById("cfgSuspMsg").textContent.slice(0, 80));
  b.resumo(); process.exit(process.exitCode || 0);
})();
