/**
 * CONFIGURAÇÕES EM ABAS (03/12/2026). Estático: trava o desenho aprovado. NÃO prova a tela real (isso foi medido no Chromium à parte).
 * Um título só; abas Visão geral / Usuários e acesso / Auditoria do Portal; sem as 4 preferências que não faziam nada;
 * Inativar chama a função nova que derruba a sessão; o painel vazio de Benefícios e o cartão "Sessão" saíram.
 */
const b = require("./base"); const fs = require("fs"), path = require("path");
const ler = (f) => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
const cfg = ler("ConfigAdmin.html"), ac = ler("AcessoAdmin.html"), idx = ler("index.html");
b.fluxo("CONFIGURAÇÕES · abas e limpeza");
b.ok(/cfgAba\('visao'\)/.test(cfg) && /cfgAba\('usuarios'\)/.test(cfg) && /cfgAba\('auditoria'\)/.test(cfg), "as três abas existem");
b.ok(!/Preferências locais|sisgep_config_local_v1|cfgToggle/.test(cfg), "as 4 preferências que não faziam nada saíram");
b.ok(!/class="cfg-title">Configurações/.test(cfg), "o cabeçalho duplicado saiu (o título é o da barra do sistema)");
b.ok(/cfgPainelAuditoria/.test(idx) && /include\('PortalAuditoriaAdmin'\)/.test(idx), "a Auditoria do Portal virou painel de aba");
b.ok(!/id="spLogout"/.test(idx) && /id="spMenuSair"/.test(idx), "o cartão Sessão saiu; o Sair continua no menu do perfil");
b.ok(!/benefSubConfiguracoes/.test(idx) && !/configuracoes:/.test(idx), "o painel vazio de Benefícios e seus mapeamentos saíram");
b.fluxo("CONFIGURAÇÕES · inativar e desconectar");
b.ok(/acessoAlternarUsuarioComSessao/.test(ac) && !/\.acessoAlternarUsuario\(/.test(ac), "o botão chama a função nova (que derruba a sessão)");
b.ok(/Inativar e desconectar/.test(ac) && /é desconectada na hora/.test(ac), "texto aprovado na confirmação e no botão");
b.ok(/online agora/.test(ac) && /inativo'\+\(u\.inativoEm/.test(ac), "cartão mostra online agora e inativo desde/por quem");
b.resumo(); process.exit(process.exitCode || 0);
