/**
 * TESTE — MOTOR DE REGRAS: "bolsa para NOME" e "iniciará no segundo semestre" (23/12/2026, autorizado: "Pode editar").
 * PROVA: só PREENCHE o vazio; nome pelo "para …" (maiúsculo ou misto, com e sem sobrenome); semestre sem ano pelo único
 * semestre aberto que termina em /1 ou /2 e só com fala de INÍCIO (curso em andamento não conta); casos que já funcionavam
 * não mudam. NÃO PROVA: texto real de e-mail além destes, nem foto/OCR.
 */
const b = require("./base");
const { g } = b.subir({});
const ex = (t, abertos) => g.vpeRegrasExtrair_(t, [], abertos || ["2026/2", "2027/1"], []);

b.fluxo("regras: nome depois de 'para'");
let r = ex("Bolsa dependente para NATHAN MEDEIROS SALDANHA. Curso de Sistema de informação, 7º período.");
b.igual(r.beneficiario.nome, "NATHAN MEDEIROS SALDANHA", "nome em maiúsculas lido de 'para …'");
b.ok(/lido de "para/.test(r.resumo), "o resumo diz de onde veio o nome", r.resumo);
b.igual(ex("Segue bolsa dependente para Nathan Medeiros Saldanha, curso de Direito.").beneficiario.nome, "NATHAN MEDEIROS SALDANHA", "nome com iniciais maiúsculas");
b.igual(ex("Bolsa dependente para NATHAN, curso de Direito").beneficiario.nome, "NATHAN", "só o primeiro nome (a conferência pede o resto)");
b.igual(ex("voucher para meu filho Pedro Silva, 3º semestre, 2027/1").beneficiario.nome, "PEDRO SILVA", "caso que já funcionava continua igual");
b.igual(ex("quero o voucher para mim, graduação em Direito").beneficiario.nome, "", "'para mim' não vira nome");
b.igual(ex("preciso do voucher para o curso de Direito").beneficiario.nome, "", "'para o curso' não vira nome");

b.fluxo("regras: semestre sem ano");
b.igual(ex("curso pretendido Psicologia que iniciará no segundo semestre.").periodo, "2026/2", "segundo semestre → único aberto que termina em /2");
b.igual(ex("o curso vai iniciar no primeiro semestre").periodo, "2027/1", "primeiro semestre → /1");
b.igual(ex("estou no 2º semestre de Direito e preciso do voucher").periodo, "", "'estou no 2º semestre' (curso em andamento) NÃO é o semestre do voucher");
b.igual(ex("vai iniciar no segundo semestre", ["2026/2", "2027/2"]).periodo, "", "dois abertos terminando em /2: não escolhe");
b.igual(ex("alterem para 2026/02 que será quando vou iniciar o curso").periodo, "2026/2", "com ano escrito continua como era");
b.resumo();
