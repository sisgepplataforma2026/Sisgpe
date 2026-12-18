/**
 * NOVA SOLICITAÇÃO · ORDEM DO FILHO SUGERIDA PELA IDADE (15/12/2026).
 *
 * Usuário: "Está verificando via email ou via nova solicitação?" → "Ajuste" → desenho aprovado ("Pode",
 * docs/mock-nova-ordem.png). Na Nova solicitação a pessoa escolhe 1º/2º/3º filho de cabeça; agora a tela mostra,
 * abaixo do "Beneficiário", a ordem pela idade (regra da CCT no ensino básico: 1º e 2º = 100%, 3º = 60% — o mais
 * novo fica com 60%) e avisa se a escolhida é outra. NÃO troca sozinho: a escolha continua da pessoa ("Usar …").
 *
 * Conta: os filhos/enteados desta solicitação (o de cima e os cards "+ Adicionar") no ensino básico + os vouchers
 * já emitidos do mesmo CPF (memória por pessoa, VoucherMemoriaPessoa.gs) no ensino básico do mesmo ano (o ano
 * escrito no período, com ou sem semestre — a bolsa anual grava só "2027"). Mais de 3, ou sem a data de
 * nascimento de alguém: não sugere e diz por quê. Mesmo nome = mesma pessoa (vpeNomeBate_).
 * Código NOVO (REGRA Nº -3): só lê; não grava nada e não muda a Nova solicitação nem o cálculo do percentual.
 * Teste: tests/e2e/t361-nova-solicitacao-ordem-filho.js.
 */
function voucherNovaOrdemFilho(dados, tokenSessao) {
  try {
    exigirModulo_(tokenSessao, "beneficios", false);
    return vnoSugerir_(dados || {}, new Date());
  } catch (e) {
    return { ok: false, mensagem: e.message };
  }
}

function vnoSugerir_(d, hoje) {
  var ano = (String(d.periodo || "").match(/20\d{2}/) || [""])[0];
  var meus = (d.filhos || []).filter(function (f) {
    return ["FILHO", "ENTEADO"].indexOf(f.tipo) > -1 && VPJ_BASICO.indexOf(String(f.mod || "").toUpperCase()) > -1;
  });
  if (!meus.length || !ano) return { ok: true, mostrar: false };
  var filhos = [];
  function por(nome, nasc, de, chave, f) {
    var ja = nome ? filhos.filter(function (x) { return x.nome && vpeNomeBate_(x.nome, nome); })[0] : null;
    if (ja) { if (!ja.nasc && nasc) ja.nasc = nasc; if (chave !== undefined) { ja.chave = chave; ja.f = f; ja.de = de; } return; }
    filhos.push({ nome: nome, nasc: nasc, de: de, chave: chave, f: f });
  }
  meus.forEach(function (f) { por(String(f.nome || "").trim(), f.nasc, "esta solicitação", String(f.k), f); });
  var mem = null;
  try { mem = vmpCriarBusca_()(vpeCpf_(d.cpf), d.email); } catch (e) { mem = null; }
  ((mem && mem.vouchers) || []).forEach(function (m) {
    if (["FILHO", "ENTEADO"].indexOf(m.tipo) === -1 || VPJ_BASICO.indexOf(m.modalidade) === -1 ||
        (String(m.periodo || "").match(/20\d{2}/) || [""])[0] !== ano) return;
    por(m.beneficiario, m.nascimento, "voucher " + m.protocolo);
  });
  if (filhos.length > 3) return vnoHtml_({ ok: true, mostrar: true, titulo: "Ordem não sugerida: " + filhos.length + " filhos no ensino básico em " + ano + " — a equipe decide" });
  var sem = filhos.filter(function (f) { return !vpeData_(f.nasc); });
  if (sem.length) return vnoHtml_({ ok: true, mostrar: true, titulo: "Ordem não sugerida: falta a data de nascimento de " +
    sem.map(function (f) { return f.nome || "um filho desta solicitação"; }).join(", ") });
  filhos.sort(function (a, b) { return vpeData_(a.nasc).getTime() - vpeData_(b.nasc).getTime(); });
  var ordens = {}, avisos = [], linhas = [], doForm = [];
  filhos.forEach(function (f, i) {
    var n = String(i + 1);
    linhas.push(n + "º · " + f.nome + " · " + vpeIdade_(vpeData_(f.nasc), hoje) + " anos · " + f.de);
    if (f.chave === undefined) return;
    doForm.push(n);
    if (f.f.tipo !== "FILHO") return;
    ordens[f.chave] = n;
    if (f.f.ordem && f.f.ordem !== n) avisos.push("⚠ Você marcou " + f.f.ordem + "º filho (" + vnoPct_(f.f.ordem) + "%), mas pela idade " +
      f.nome + " é " + n + "º filho (" + vnoPct_(n) + "%). Pode manter, se estiver certo.");
  });
  var um = doForm.length === 1;
  return vnoHtml_({
    ok: true, mostrar: true, ordens: ordens, avisos: avisos,
    titulo: "Sugerido pela idade" + (um ? ": " + doForm[0] + "º filho" : "") + " — " +
      (filhos.length === 1 ? "1 filho" : filhos.length + " filhos") + " em " + ano +
      (filhos.length === 3 ? ", o mais novo fica com 60%" : "") + " · confira",
    linhas: linhas,
    botao: Object.keys(ordens).length ? (um ? "Usar " + doForm[0] + "º filho" : "Usar esta ordem") : ""
  });
}

/** O quadro já montado (a página do SISGEP está no limite de tamanho — o HTML sai daqui, escapado). */
function vnoHtml_(r) {
  function esc(t) { return String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  var t = String(r.titulo || "").split(" — "), cab = t.shift();
  r.html = '<div class="cert-nv-ordem"><b>' + esc(cab) + "</b>" + (t.length ? esc(" — " + t.join(" — ")) : "") +
    (r.linhas || []).map(function (l) { return "<br>" + esc(l); }).join("") +
    (r.botao ? '<br><button type="button" class="cert-btn cert-btn-navy cert-btn-sm">' + esc(r.botao) + "</button>" : "") + "</div>" +
    (r.avisos || []).map(function (a) { return '<div class="cert-nv-nasc-msg alerta">' + esc(a) + "</div>"; }).join("");
  return r;
}

/** CCT, ensino básico: 1º e 2º filho 100%, 3º 60%. */
function vnoPct_(n) { return String(n) === "3" ? 60 : 100; }
