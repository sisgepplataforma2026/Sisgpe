/* t367 — Canhotos: o nome e a escola saem INTEIROS, nunca cortados (16/12/2026).
   Usuário: "coloca o nome inteiro no canhoto e tem que ajustar"; "não pode cortar";
   "olhas as letras maiúscula e minúscula". Antes, abaixo de 55% da fonte o ajuste cortava
   com reticências ("ADNA DE JESUS VIEIRA SI..."). Agora o ajuste (JS_AJUSTE de
   CompassoCanhotos.html) escolhe entre uma e duas linhas o que deixa a letra maior.
   Roda o JS_AJUSTE REAL num Chromium, em caixas do tamanho medido no canhoto de verdade.
   Nomes e escolas INVENTADOS (LGPD). */
const fs = require("fs"), path = require("path");
const b = require("./base");

(async () => {
  const raiz = path.resolve(__dirname, "..", "..");
  const src = fs.readFileSync(path.join(raiz, "CompassoCanhotos.html"), "utf8");

  b.passo("1. O código do ajuste não corta e a escola sai em maiúsculas");
  const m = src.match(/var JS_AJUSTE=\s*([\s\S]*?);\n/);
  b.ok(!!m, "JS_AJUSTE encontrado");
  const JS = m ? eval(m[1]) : "";
  b.ok(!/\.\.\.|…|textOverflow|text-overflow|ellipsis/.test(JS), "o ajuste não usa reticências nem corta texto");
  b.ok(/\.cv-in\.nome\{[^}]*text-transform:uppercase/.test(src), "nome do canhoto em maiúsculas");
  b.ok(/\.cv-in\.escola\{[^}]*text-transform:uppercase/.test(src), "escola do canhoto em maiúsculas (igual ao nome)");
  b.ok(/td\.nm \.es\{[^}]*text-transform:uppercase/.test(src), "escola da lista da mesa em maiúsculas");

  let pw; try { pw = require(require.resolve("playwright", { paths: [process.env.NODE_PATH || "", raiz].filter(Boolean) })); } catch (e) {}
  if (!pw) { b.naoTestavel("o ajuste no navegador", "playwright/Chromium não disponível aqui"); b.resumo(); return; }

  const NOMES = [
    "ANA", "JOSÉ DA SILVA",
    "MARIA APARECIDA DOS SANTOS OLIVEIRA PEREIRA",
    "FRANCISCO DE ASSIS NASCIMENTO CAVALCANTI DE ALBUQUERQUE",
    "Josefina Maximiliana Bittencourt Vasconcelos de Andrade Figueiredo",
    "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW"
  ];
  const ESCOLAS = ["CEI", "ESCOLA MODELO", "Centro Educacional Inventado de Educação Infantil e Fundamental Ltda"];
  const caixa = (cls, txt, alt, p0) =>
    '<div class="cv cx" style="width:380px;height:' + alt + 'px"><span class="rot">' + (cls === "nome" ? "Nome" : "Escola") +
    '</span><span class="cv-in fit ' + cls + '" style="font-size:' + p0 + 'pt">' + txt + '</span></div>';
  const html = '<!doctype html><html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,sans-serif;margin:0}' +
    '.cv{position:relative;display:flex;align-items:center;white-space:nowrap;overflow:hidden;line-height:1;margin:4px;gap:4px;padding:0 4px}' +
    '.cv-in{display:flex;align-items:center;flex:1;min-width:0;height:100%;white-space:nowrap;overflow:hidden}' +
    '.cv-in.nome{font-weight:700;text-transform:uppercase}.cv-in.escola{font-weight:600;text-transform:uppercase}' +
    '</style></head><body>' +
    NOMES.map(n => caixa("nome", n, 93, 37)).join("") + ESCOLAS.map(e => caixa("escola", e, 79, 30)).join("") +
    '<script>' + JS + 'ajustar();window.__ok=1;<\/script></body></html>';

  const br = await pw.chromium.launch(); const p = await br.newPage();
  await p.setContent(html); await p.waitForFunction(() => window.__ok === 1);
  const r = await p.evaluate(() => [...document.querySelectorAll(".fit")].map(e => ({
    txt: e.textContent, fonte: parseFloat(e.style.fontSize), duas: e.style.whiteSpace === "normal",
    sobraL: e.scrollWidth - e.clientWidth, sobraA: e.scrollHeight - e.clientHeight,
    /* maior fonte que caberia numa linha só, para comparar */
    umaLinha: (() => { const c = e.cloneNode(true); c.style.whiteSpace = "nowrap"; c.style.lineHeight = ""; e.parentNode.appendChild(c); e.style.display = "none";
      let f = 40; while (f > 2) { c.style.fontSize = f + "pt"; if (c.scrollWidth <= c.clientWidth + .5) break; f -= .25; } c.remove(); e.style.display = ""; return f; })()
  })));
  await br.close();

  b.passo("2. No navegador: nada passa da caixa e o texto fica inteiro");
  const todos = NOMES.concat(ESCOLAS);
  r.forEach((x, i) => {
    b.igual(x.txt, todos[i], "texto inteiro: " + todos[i].slice(0, 30));
    b.ok(x.sobraL <= 1 && x.sobraA <= 1, "cabe na caixa (" + todos[i].slice(0, 30) + ", " + x.fonte.toFixed(1) + "pt" + (x.duas ? ", 2 linhas" : "") + ")");
  });

  b.passo("3. Nome curto fica no tamanho cheio e numa linha; nome longo vai para duas linhas em vez de encolher demais");
  b.igual(r[0].fonte, 37, "ANA fica em 37pt");
  b.ok(!r[0].duas && !r[1].duas, "nome curto numa linha só");
  b.ok(r[3].duas, "nome comprido em duas linhas");
  [2, 3, 4, 8].forEach(i => b.ok(!r[i].duas || r[i].fonte > r[i].umaLinha,
    "duas linhas só quando a letra fica maior: " + todos[i].slice(0, 25) + " (" + r[i].fonte.toFixed(1) + "pt em 2 linhas × " + r[i].umaLinha.toFixed(1) + "pt numa)"));

  b.resumo(); process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
