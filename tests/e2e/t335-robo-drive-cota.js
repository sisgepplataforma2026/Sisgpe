/** ROBÔ DE INGRESSOS · cota do Drive (04/12/2026). Defeito real: baixar-pdfs.js com 5 PDFs em paralelo estourou
 *  "Quota exceeded ... Units per minute per user" (403) e os ingressos novos não chegavam à pasta. Agora: token e pasta
 *  são reaproveitados, e a cota/5xx espera e tenta de novo. Aqui o fetch é simulado (sem Drive real). */
const b = require("./base");
(async () => {
  b.fluxo("ROBÔ · cota do Drive");
  const chamadas = []; let falhasRestantes = 2;
  global.fetch = async (url, op) => {
    chamadas.push(String(url).replace(/\?.*/, ""));
    const resp = (st, obj) => ({ ok: st < 300, status: st, text: async () => JSON.stringify(obj), json: async () => obj });
    if (/oauth2/.test(url)) return resp(200, { access_token: "T" });
    if (/googleapis.com\/drive\/v3\/files$/.test(String(url).replace(/\?.*/, "")) && /folder/.test(decodeURIComponent(url))) return resp(200, { files: [{ id: "PASTA" }] });
    if (/googleapis.com\/drive\/v3\/files$/.test(String(url).replace(/\?.*/, ""))) return resp(200, { files: [] });
    if (falhasRestantes-- > 0) return resp(403, { error: { message: "Quota exceeded for quota metric 'Total Query Cost'", errors: [{ reason: "rateLimitExceeded" }] } });
    return resp(200, { id: "novo" });
  };
  const realTO = global.setTimeout; global.setTimeout = (f) => realTO(f, 1);   // sem esperar de verdade
  process.env.CLASPRC_JSON = JSON.stringify({ tokens: { default: { client_id: "a", client_secret: "b", refresh_token: "c" } } });
  const c = require("../../tools/ingressos-robo/comum.js");
  await c.gravarBinario("TickOne - A.pdf", Buffer.from("%PDF" + "x".repeat(10)));
  b.ok(chamadas.filter(u => /oauth2/.test(u)).length === 1, "um único token para a execução");
  b.ok(chamadas.filter(u => /upload\/drive/.test(u)).length === 3, "a cota (403) esperou e tentou de novo até gravar", chamadas.filter(u => /upload/.test(u)).length + " tentativas");
  const antes = chamadas.length;
  await c.gravarBinario("TickOne - B.pdf", Buffer.from("%PDF" + "x".repeat(10)));
  b.ok(chamadas.slice(antes).filter(u => /oauth2/.test(u)).length === 0 && chamadas.slice(antes).filter(u => /googleapis.com\/drive\/v3\/files$/.test(u)).length === 1,
       "o segundo PDF não pede token nem procura a pasta de novo (só confere o nome)");
  global.setTimeout = realTO;
  b.resumo(); process.exit(process.exitCode || 0);
})();
