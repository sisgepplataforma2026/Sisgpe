/**
 * t149 — FICHAS · A FALHA DO REENVIO NÃO PODE APARECER COMO "REENVIADO"
 *
 * ACHADO — auditoria de padronização, 02/12/2026
 *
 * `reenviarOficio` (EmailOficios.gs) devolve `{ erro: true, mensagem }` em
 * todos os 13 caminhos de falha e `{ erro: false, mensagem }` no sucesso. Ele
 * nunca devolve a chave `ok`.
 *
 * A tela das Fichas (`fsaReenviarOficio`, FichasSindicaisAdmin.html) decidia
 * a falha assim: `if (r && r.ok === false)`. Como a chave `ok` não existe na
 * resposta do servidor, a condição nunca era verdadeira: a falha caía no
 * caminho de sucesso — toast verde "Ofício N reenviado — mesmo número." — e a
 * tela recarregava a fila como se tivesse dado certo.
 *
 * É o sintoma que o CLAUDE.md descreve como o pior deste projeto: a tela
 * responde, nada dá erro, e o trabalho não aconteceu. Ofício é a única
 * operação viva do sindicato.
 *
 * A TELA PRINCIPAL DE OFÍCIOS (OficiosScripts.html) trata certo (`!r.erro`).
 * Só a tela das Fichas estava errada — duas telas consumiam a mesma função com
 * premissas diferentes sobre o formato da resposta.
 *
 * POR QUE OS TESTES EXISTENTES NÃO PEGARAM
 *
 * t134 confere por regex que a tela CHAMA `reenviarOficio` e que leva o token.
 * t144 chama `g.reenviarOficio` direto, sem a tela. Nenhum dos dois põe a
 * resposta de falha do servidor dentro do tratador da tela. É o que este faz:
 * monta a tela num DOM real, liga o google.script.run no backend REAL, e olha
 * o que a tela AVISA e o que ela FAZ depois.
 *
 * O QUE ESTE TESTE NÃO PROVA (REGRA Nº -1): aparência, cor do toast, CSS, nem o
 * Apps Script de verdade. Prova a lógica: que mensagem a tela dá e se ela
 * recarrega a fila.
 */
const b = require("./base");
const dom = require("./dom");
const { fluxo, passo, ok, igual, naoTestavel, resumo } = b;

if (!dom.jsdomDisponivel()) {
  naoTestavel("a tela das Fichas diante da falha do reenvio",
    "jsdom não está instalado (npm ci)");
  resumo();
  process.exit(0);
}

const { g, amb } = b.subir({});
b.seedUsuarios(g);
const TOKEN = b.logar(g, "wanderson");
const ss = g.SpreadsheetApp.openById(g.PLANILHA_ID);

/* ── cenário do SUCESSO: o ofício existe no registro, com e-mail válido ── */
function semearRegistro() {
  const reg = ss.insertSheet(g.PLANILHA_REGISTRO);
  reg.getRange(1, 1, 1, 7).setValues([[
    "Número do Ofício", "Tipo", "Escola", "E-mail (principal)",
    "E-mails (todos)", "Link Ficha", "Status"
  ]]);
  reg.getRange(2, 1, 1, 7).setValues([[
    "144/2026", "Filiação", "FAESA", "thalia.ferreira@faesa.br",
    "thalia.ferreira@faesa.br", "", "FALHA_ENTREGA"
  ]]);
}

const OFICIO = {
  numero: "144/2026", escola: "FAESA", tipo: "Filiação",
  url: "https://drive.google.com/file/d/ARQ-OFICIO-144/view",
  emails: "thalia.ferreira@faesa.br"
};

/** Sobe a tela e prepara o estado que o clique do usuário encontraria. */
function montarTela() {
  const tela = dom.montar(g, ["FichasSindicaisAdmin.html"], { token: TOKEN });
  const w = tela.win;
  w.FSA_DADOS = { fichas: [{ ID_FICHA: "F1" }] };
  w.fsaOficioDa = function () { return OFICIO; };
  w.prompt = function () { return ""; };              /* "usar só o do cadastro" */
  const recargas = { n: 0 };
  w.carregarFichasPendentes = function () { recargas.n++; };
  tela.recargas = recargas;
  return tela;
}

/** Aperta "Reenviar" e devolve o que a tela avisou ao usuário depois da resposta. */
async function reenviar(tela) {
  const antes = tela.avisos.length;
  tela.win.fsaReenviarOficio("F1");
  await tela.assentar(80);
  return tela.avisos.slice(antes);
}

(async function () {
  /* ───────────────────────────────────────────────────────────────── */
  fluxo("FICHAS · a falha REAL do servidor, dentro do tratador REAL da tela");
  passo("1. registro de ofícios inexistente: o servidor falha com { erro: true }");
  {
    /* Sem a aba de registro, o servidor recusa. É a resposta real, não uma
       imitação: o teste não escreve a resposta, o backend a produz. */
    const tela = montarTela();
    const resposta = g.reenviarOficio(Object.assign({}, OFICIO, { emailsExtras: "" }), TOKEN);
    ok(resposta && resposta.erro === true,
      "o servidor devolve { erro: true } quando não consegue reenviar",
      JSON.stringify(resposta));
    ok(!("ok" in resposta),
      "e essa resposta NÃO tem a chave `ok` — é o que a tela ignorava",
      "uma tela que só olha `ok === false` nunca vê esta falha");

    const avisos = await reenviar(tela);
    const sucesso = avisos.filter(a => a.tipo === "sucesso");
    const erro = avisos.filter(a => a.tipo === "erro");

    igual(sucesso.length, 0,
      "a tela NÃO diz que reenviou quando o servidor falhou");
    ok(erro.length >= 1, "a tela avisa o erro ao usuário",
      avisos.map(a => a.tipo + ": " + a.msg).join(" | "));
    ok(erro.some(a => a.msg.indexOf(resposta.mensagem) > -1),
      "e o aviso leva a mensagem do servidor, que diz o que fazer",
      erro.map(a => a.msg).join(" | "));
    igual(tela.recargas.n, 0,
      "e NÃO recarrega a fila como se tivesse dado certo");
  }

  /* ───────────────────────────────────────────────────────────────── */
  passo("2. o caminho que já funcionava continua funcionando: { ok: false }");
  {
    const tela = montarTela();
    const original = g.reenviarOficio;
    g.reenviarOficio = function () { return { ok: false, mensagem: "Falha com a chave ok." }; };
    try {
      const avisos = await reenviar(tela);
      igual(avisos.filter(a => a.tipo === "sucesso").length, 0,
        "{ ok: false } continua sendo falha");
      ok(avisos.some(a => a.tipo === "erro" && a.msg.indexOf("Falha com a chave ok.") > -1),
        "com a mensagem do servidor");
      igual(tela.recargas.n, 0, "sem recarregar a fila");
    } finally { g.reenviarOficio = original; }
  }

  passo("3. resposta vazia do servidor também é falha, não sucesso");
  {
    /* `null` nunca sai do servidor de verdade; entra aqui porque o tratador
       antigo o tratava como sucesso (`r && ...` falso → seguia adiante). */
    const tela = montarTela();
    const original = g.reenviarOficio;
    g.reenviarOficio = function () { return null; };
    try {
      const avisos = await reenviar(tela);
      igual(avisos.filter(a => a.tipo === "sucesso").length, 0,
        "resposta vazia não vira 'reenviado'");
      ok(avisos.some(a => a.tipo === "erro"), "e a tela avisa que não conseguiu");
      igual(tela.recargas.n, 0, "sem recarregar a fila");
    } finally { g.reenviarOficio = original; }
  }

  /* ───────────────────────────────────────────────────────────────── */
  fluxo("FICHAS · o sucesso REAL continua dizendo que reenviou");
  passo("4. com o ofício no registro, o servidor reenvia e a tela confirma");
  {
    semearRegistro();
    const tela = montarTela();
    amb.outbox.length = 0;
    const avisos = await reenviar(tela);

    ok(amb.outbox.length >= 1, "o e-mail saiu de verdade (caixa de saída do emulador)",
      amb.outbox.length + " e-mail(s)");
    const sucesso = avisos.filter(a => a.tipo === "sucesso");
    ok(sucesso.length === 1, "a tela avisa o sucesso, uma vez",
      avisos.map(a => a.tipo + ": " + a.msg).join(" | "));
    ok(sucesso.length === 1 && sucesso[0].msg.indexOf("144/2026") > -1,
      "citando o número do ofício, que é o MESMO — reenvio não queima número");
    igual(avisos.filter(a => a.tipo === "erro").length, 0,
      "e nenhum aviso de erro junto");
    igual(tela.recargas.n, 1, "e recarrega a fila exatamente uma vez");
  }

  resumo();
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
