/**
 * PEÇAS COMUNS DOS ROBÔS DE INGRESSOS (14/11/2026): Drive (pasta privada), arquivos JSON de
 * fila/resultado e leitura da tabela do TickOne. Usado por excluir.js e emitir.js.
 * Para teste (sem Drive): o chamador passa um arquivo local.
 */
const fs = require("fs");
const PASTA = "SISGEP — Ingressos (robô)";
const dig = s => String(s || "").replace(/\D/g, "");

let _tkCache = null;   // 04/12/2026: um token por execução (antes: um por arquivo gravado → estourava a cota do Drive por minuto)
async function tokenGoogle() {
  if (_tkCache && Date.now() - _tkCache.em < 45 * 60 * 1000) return _tkCache.v;
  const v = await tokenGoogle_();
  _tkCache = { v, em: Date.now() }; return v;
}
async function tokenGoogle_() {
  const rc = JSON.parse(process.env.CLASPRC_JSON || "{}"); const toks = rc.tokens || {}; const t = toks.default || Object.values(toks)[0] || rc.token || {};
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: t.client_id || "", client_secret: t.client_secret || "", refresh_token: t.refresh_token || "", grant_type: "refresh_token" }) });
  const j = await r.json(); if (!j.access_token) throw new Error("token Google: " + (j.error || r.status)); return j.access_token;
}
/* Cota do Drive ("Units per minute per user", 403/429) e erro 5xx: espera e tenta de novo, em vez de derrubar o ingresso. */
async function drive(tk, metodo, url, corpo, tipo, bruto) {
  let esp = 2000;
  for (let t = 0; ; t++) {
    try { return await drive_(tk, metodo, url, corpo, tipo, bruto); }
    catch (e) {
      const m = String(e.message || "");
      if (t >= 5 || !/Drive (429|5\d\d)|Drive 403[^\n]*(Quota|rateLimit|userRateLimit)/i.test(m)) throw e;
      await new Promise(r => setTimeout(r, esp + Math.floor(Math.random() * 1000))); esp *= 2;
    }
  }
}
async function drive_(tk, metodo, url, corpo, tipo, bruto) {
  const r = await fetch(url, { method: metodo, headers: { Authorization: "Bearer " + tk, ...(tipo ? { "Content-Type": tipo } : {}) }, body: corpo });
  const txt = await r.text();
  if (!r.ok) { let m = ""; try { const j = JSON.parse(txt); m = ((j.error && (j.error.message || "")) + " " + ((j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || "")).trim(); } catch (e) {} throw new Error("Drive " + r.status + (m ? " — " + m.slice(0, 200) : "") + " [" + metodo + " " + String(url).replace(/\?.*$/, "").replace(/[0-9A-Za-z_-]{20,}/g, "<id>") + "]"); }
  return bruto ? txt : (txt ? JSON.parse(txt) : {});
}
const q = s => encodeURIComponent(s);
let _pastaCache = null;
async function pastaId(tk) {
  if (_pastaCache) return _pastaCache;
  return (_pastaCache = await pastaId_(tk));
}
async function pastaId_(tk) {
  const f = (await drive(tk, "GET", "https://www.googleapis.com/drive/v3/files?q=" + q(`name = '${PASTA}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`) + "&fields=files(id)")).files[0];
  if (!f) throw new Error("pasta do robô não existe no Drive"); return f.id;
}
async function arquivoId(tk, pid, nome) {
  return ((await drive(tk, "GET", "https://www.googleapis.com/drive/v3/files?q=" + q(`name = '${nome}' and '${pid}' in parents and trashed = false`) + "&fields=files(id)")).files[0] || {}).id;
}
async function lerJson(nome, local, criarSeAusente) {
  if (local) return fs.existsSync(local) ? JSON.parse(fs.readFileSync(local, "utf8")) : null;
  const tk = await tokenGoogle(), id = await arquivoId(tk, await pastaId(tk), nome);
  if (id) return JSON.parse(await drive(tk, "GET", "https://www.googleapis.com/drive/v3/files/" + id + "?alt=media", null, null, true));
  /* O robô só consegue ler arquivo que ELE criou (acesso drive.file). Por isso a FILA nasce aqui, vazia; o SISGEP só atualiza o conteúdo. */
  if (criarSeAusente) { const vazio = { atualizadoEm: new Date().toISOString(), itens: [] }; await gravarJson(nome, vazio, null); return vazio; }
  return null;
}
async function gravarJson(nome, obj, local) {
  const texto = JSON.stringify(obj);
  if (local) { fs.writeFileSync(local, texto); return; }
  const tk = await tokenGoogle(), pid = await pastaId(tk), id = await arquivoId(tk, pid, nome);
  if (id) { await drive(tk, "PATCH", "https://www.googleapis.com/upload/drive/v3/files/" + id + "?uploadType=media", texto, "application/json"); return; }
  const lim = "x" + Date.now();
  await drive(tk, "POST", "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
    `--${lim}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nome, parents: [pid], mimeType: "application/json" })}\r\n--${lim}\r\nContent-Type: application/json\r\n\r\n${texto}\r\n--${lim}--`,
    "multipart/related; boundary=" + lim);
}

/** Grava um arquivo BINÁRIO (PDF) na pasta privada do robô. Teste: `dirLocal` grava numa pasta do disco. */
async function gravarBinario(nome, buf, dirLocal, mime) {
  mime = mime || "application/pdf";
  if (dirLocal) { fs.mkdirSync(dirLocal, { recursive: true }); fs.writeFileSync(require("path").join(dirLocal, nome), buf); return; }
  const tk = await tokenGoogle(), pid = await pastaId(tk), id = await arquivoId(tk, pid, nome);
  if (id) { await drive(tk, "PATCH", "https://www.googleapis.com/upload/drive/v3/files/" + id + "?uploadType=media", buf, mime); return; }
  const lim = "x" + Date.now();
  const corpo = Buffer.concat([
    Buffer.from(`--${lim}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nome, parents: [pid], mimeType: mime })}\r\n--${lim}\r\nContent-Type: ${mime}\r\n\r\n`), buf, Buffer.from(`\r\n--${lim}--`)]);
  await drive(tk, "POST", "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", corpo, "multipart/related; boundary=" + lim);
}

/** Entra no TickOne com o login dos Secrets. Devolve true se entrou. */
async function entrar(pg, base, usuario, senha) {
  await pg.goto(base, { waitUntil: "domcontentloaded", timeout: 45000 });
  const campo = await pg.$("input[name=password]");
  if (campo) {
    await (await pg.$("input[name=username]")).fill(usuario); await campo.fill(senha);
    const btn = (await campo.evaluateHandle(e => e.form && e.form.querySelector("button[type=submit]"))).asElement();
    await Promise.all([pg.waitForLoadState("domcontentloaded").catch(() => {}), btn.click()]); await pg.waitForTimeout(2500);
    if (await pg.$("input[name=password]")) return false;
  }
  if (!/evt_id=/.test(pg.url())) { await pg.goto(base, { waitUntil: "domcontentloaded" }); await pg.waitForTimeout(1500); }
  return true;
}

/* As linhas da tabela de ingressos (cpf, código, ref) e os check-ins, lidos na própria página. */
async function ler(pg) {
  return pg.evaluate(() => {
    const dg = s => String(s || "").replace(/\D/g, "");
    const tabs = [...document.querySelectorAll("table")];
    const t = tabs.find(x => /Cliente/.test(x.innerText) && /Código/.test(x.innerText));
    const c = tabs.find(x => /Check-in/.test(x.innerText));
    if (!t) return null;
    const cab = [...t.querySelectorAll("thead th, tr:first-child th")].map(h => (h.innerText || "").trim().toLowerCase());
    const iCpf = cab.indexOf("cpf"), iCod = cab.indexOf("código"); const iNome = cab.indexOf("cliente"); const iTel = cab.indexOf("telefone"), iTipo = cab.indexOf("tipo");
    const linhas = [...t.querySelectorAll("tbody tr")].map((tr, i) => { const td = [...tr.children].map(x => (x.innerText || "").trim()); const rm = tr.querySelector("a[href*='page=ticket']"); let ref = ""; try { ref = rm ? new URL(rm.href, location.href).searchParams.get("ref") || "" : ""; } catch (e) {} return { i, nome: iNome >= 0 ? (td[iNome] || "") : "", cpf: dg(td[iCpf]), codigo: (td[iCod] || "").trim(), ref, tel: iTel >= 0 ? (td[iTel] || "") : "", tipo: iTipo >= 0 ? (td[iTipo] || "") : "" }; });
    const checkins = c ? [...c.querySelectorAll("tbody tr")].map(tr => [...tr.children].map(x => (x.innerText || "").trim())) : [];
    return { linhas, checkins: checkins.map(r => ({ cpf: dg(r[1]), ingresso: (r[2] || "").trim() })) };
  });
}


/** CPF vindo de planilha perde o zero da frente (vira número): 085... vira 8538104780. Completa com zeros até 11 dígitos. */
function cpf11(s) { let d = String(s || "").replace(/\D/g, ""); if (d.length >= 9 && d.length < 11) d = d.padStart(11, "0"); return d; }
function cpfValido(c) {
  const d = String(c || "").replace(/\D/g, ""); if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (let t = 9; t < 11; t++) { let s = 0; for (let i = 0; i < t; i++) s += Number(d[i]) * (t + 1 - i); if ((s * 10) % 11 % 10 !== Number(d[t])) return false; }
  return true;
}
module.exports = { fs, dig, cpf11, cpfValido, lerJson, gravarJson, gravarBinario, entrar, ler };
