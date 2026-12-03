/** ACESSO · INATIVAR E DESCONECTAR (03/12/2026): inativa, derruba só a sessão da pessoa, guarda desde/por quem, mostra online, reativa. */
const b = require("./base");
const { g } = b.subir({}); b.seedUsuarios(g);
const aba = g.SpreadsheetApp.openById(g.PLANILHA_ID).getSheetByName(g.ABA_USUARIOS_LOGIN);
const st = (l) => String(aba.getRange(l, 6).getValue());
const TW = b.logar(g, "wanderson"), TR = b.logar(g, "rogerio");
const lista = () => g.acessoListarUsuariosComEstado(TW).usuarios.reduce((m, u) => (m[u.usuario] = u, m), {});
b.fluxo("ACESSO · lista com estado");
let L = lista();
b.ok(L.rogerio.sessoesAbertas === 1 && L.wanderson.sessoesAbertas === 1 && L.joscimar.sessoesAbertas === 0, "online agora: rogerio e wanderson têm 1 sessão; joscimar 0", JSON.stringify([L.rogerio.sessoesAbertas, L.wanderson.sessoesAbertas, L.joscimar.sessoesAbertas]));
let recusou = false; try { recusou = g.acessoListarUsuariosComEstado("token-falso").ok !== true; } catch (e) { recusou = /Sessão inválida/.test(e.message); }
b.ok(recusou, "sem token válido não lista");
b.fluxo("ACESSO · inativar e desconectar");
const r = g.acessoAlternarUsuarioComSessao("rogerio", false, TW);
b.ok(r.ok && r.sessoesDerrubadas === 1 && /derrubada/.test(r.mensagem), "inativa e derruba 1 sessão", r.mensagem);
b.ok(st(3) === "INATIVO", "STATUS virou INATIVO");
b.ok(!g.getSessaoUsuario(TR), "a sessão do rogerio caiu");
b.ok(!!g.getSessaoUsuario(TW), "a sessão do administrador continua viva");
b.ok(g.autenticarUsuario("rogerio", "Senha@2026").ok === false, "o login do rogerio é recusado");
L = lista();
b.ok(L.rogerio.inativoPor === "Wanderson Castelo" && /^\d\d\/\d\d\/\d{4} \d\d:\d\d$/.test(L.rogerio.inativoEm), "guarda desde quando e por quem", L.rogerio.inativoEm + " · " + L.rogerio.inativoPor);
b.fluxo("ACESSO · travas que já existiam continuam");
const eu = g.acessoAlternarUsuarioComSessao("wanderson", false, TW);
b.ok(eu.ok === false && st(2) === "ATIVO" && !!g.getSessaoUsuario(TW), "o administrador não consegue inativar a si mesmo, e a sessão dele não cai");
b.ok(g.acessoAlternarUsuarioComSessao("naoexiste", false, TW).ok === false, "usuário inexistente: recusa");
b.fluxo("ACESSO · reativar");
const re = g.acessoAlternarUsuarioComSessao("rogerio", true, TW);
b.ok(re.ok && st(3) === "ATIVO", "reativa");
L = lista();
b.ok(!L.rogerio.inativoEm, "o 'inativo desde' some ao reativar");
b.ok(g.autenticarUsuario("rogerio", "Senha@2026").ok === true, "o rogerio volta a entrar");
b.fluxo("ACESSO · quem não é administrador");
const TJ = b.logar(g, "joscimar");
let negou = false; try { const x = g.acessoAlternarUsuarioComSessao("rogerio", false, TJ); negou = x && x.ok === false; } catch (e) { negou = true; }
b.ok(negou && st(3) === "ATIVO", "usuário comum não inativa ninguém");
b.resumo(); process.exit(process.exitCode || 0);
