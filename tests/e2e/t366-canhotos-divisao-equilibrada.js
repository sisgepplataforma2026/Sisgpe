/**
 * CANHOTOS — "DIVIDIR AUTOMÁTICO" EQUILIBRADO (16/12/2026)
 *
 * Usuário: "não possa ficar um item maior do que o outro, com muita gente ... de A a C tem 100, de D a G tem
 * 30"; "Sim, melhora o dividir automático e publica em produção". O corte pela soma acumulada deixava, com a
 * planilha real de 16/12 (588 pessoas), 7 mesas com L–M = 115 ao lado de D–E = 67. canhDividirAuto
 * (CompassoCanhotos.html) passou a testar todas as divisões: menor MAIOR mesa e, entre essas, menor diferença.
 *
 * O teste usa a QUANTIDADE por letra da planilha real (nomes inventados — nada pessoal no repositório) e
 * compara com uma busca exaustiva feita aqui, independente do código da tela.
 */
const b = require("./base");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "..", "CompassoCanhotos.html"), "utf8");
const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const src = html.slice(html.indexOf("function letraDe("), html.indexOf("/* \"A-B, C-F, G-L\""));
const { canhDividirAuto, letraDe } = new Function("LETRAS", src + "; return { canhDividirAuto, letraDe };")(LETRAS);

/* Quantidade por letra na planilha real (16/12/2026). */
const REAL = { A:52,B:13,C:33,D:30,E:37,F:20,G:34,H:7,I:15,J:53,K:16,L:55,M:60,N:14,O:2,P:17,Q:0,R:48,S:30,T:14,U:1,V:21,W:4,X:0,Y:4,Z:8 };
const montar = q => { const l = []; for (const k of LETRAS) for (let i = 0; i < (q[k] || 0); i++) l.push({ nome: k + "nome " + i }); return l; };
const contar = l => { const c = LETRAS.split("").map(() => 0); l.forEach(p => c[LETRAS.indexOf(letraDe(p.nome))]++); return c; };
const somas = (c, fx) => fx.map(f => { let s = 0; for (let i = LETRAS.indexOf(f.de); i <= LETRAS.indexOf(f.ate); i++) s += c[i]; return s; });

/* busca exaustiva, independente: menor maior mesa; empate → maior menor mesa */
function exaustivo(c, n) {
  let best = null;
  (function rec(ini, k, acc) {
    if (k === 1) { let s = 0; for (let i = ini; i < 26; i++) s += c[i]; const p = acc.concat([s]);
      const mx = Math.max(...p), mn = Math.min(...p);
      if (!best || mx < best.mx || (mx === best.mx && mn > best.mn)) best = { mx, mn }; return; }
    let s = 0; for (let e = ini; e <= 25 - (k - 1); e++) { s += c[e]; rec(e + 1, k - 1, acc.concat([s])); }
  })(0, n, []);
  return best;
}
function valida(lista, n, nome) {
  const c = contar(lista), fx = canhDividirAuto(lista, n), s = somas(c, fx);
  let ok = fx.length === Math.min(n, 26) && fx[0].de === "A" && fx[fx.length - 1].ate === "Z";
  for (let i = 1; i < fx.length; i++) ok = ok && LETRAS.indexOf(fx[i].de) === LETRAS.indexOf(fx[i - 1].ate) + 1;
  b.ok(ok, nome + ": " + n + " faixas seguidas, de A a Z, sem buraco nem sobreposição");
  b.igual(s.reduce((a, x) => a + x, 0), lista.length, nome + ": ninguém fica sem faixa nem aparece em duas");
  return { fx, s, c };
}

b.passo("1. a planilha real, com 7 mesas: a divisão que foi mostrada ao usuário");
const real = montar(REAL);
const r7 = valida(real, 7, "real");
b.igual(r7.fx.map(f => f.de + "-" + f.ate).join(" "), "A-C D-F G-J K-L M-N O-R S-Z", "A–C, D–F, G–J, K–L, M–N, O–R, S–Z");
b.igual(r7.s.join(" "), "98 87 109 71 74 67 82", "98 · 87 · 109 · 71 · 74 · 67 · 82 (antes: L–M 115 ao lado de D–E 67)");

b.passo("2. com 6 mesas");
const r6 = valida(real, 6, "real");
b.igual(Math.max(...r6.s), 121, "a maior mesa é a menor possível com letra inteira (121; antes M–R 141)");

b.passo("3. para 1 a 12 mesas (o que a tela aceita), igual à busca exaustiva");
for (let n = 1; n <= 12; n++) {
  const r = valida(real, n, "real"), e = exaustivo(r.c, n);
  b.ok(Math.max(...r.s) === e.mx && Math.min(...r.s) === e.mn,
    n + " mesas: maior " + Math.max(...r.s) + " / menor " + Math.min(...r.s) + " = melhor possível " + e.mx + " / " + e.mn);
}

b.passo("4. casos de borda");
valida([], 5, "lista vazia");
const r1 = valida(montar({ M: 10 }), 3, "todo mundo na mesma letra");
b.ok(r1.s.filter(x => x > 0).length === 1, "fica numa faixa só (as vazias a tela já esconde)");
valida(montar({ A: 3, Z: 3 }), 26, "26 mesas");
valida(real, 40, "mais mesas que letras");

b.resumo(); process.exit(process.exitCode || 0);
