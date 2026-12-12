const fs=require('fs');const D=JSON.parse(fs.readFileSync(process.argv[2]));const F={};D.fns.forEach(f=>F[f.name]=f);
const E=JSON.parse(fs.readFileSync(process.argv[3]));const pub=new Set(E.map(r=>r.fn));
const A=fs.readFileSync('docs/AUDITORIA-PADRONIZACAO/inventario-arquivos.csv','utf8').split('\n').slice(1).map(l=>l.split(','));const mod={};A.forEach(r=>mod[r[0]]=r[2]);
// sumidouros de auditoria: nome sugere trilha E grava em planilha
const SINK=new Set(D.fns.filter(f=>/(^auditar|audit.*(registrar|gravar|log)|registrar.*audit|registrarLog|logSistema|registrarEvento|registrarAcao|registrarHistorico|salvarHistorico|lixeiraMover|emailCore_registrarLog)/i.test(f.name)&&!/(consultar|listar|painel|filtros|relatorio|status|ler|obter|estado|alvos|contar|somar)/i.test(f.name)).map(f=>f.name));
const memo=new Map();
const reach=(n,pred,seen=new Set())=>{if(seen.has(n)||!F[n])return false;seen.add(n);const f=F[n];if(pred(f))return true;return f.calls.some(c=>F[c]&&reach(c,pred,seen));};
const mutates=n=>reach(n,f=>f.wr.sheet>0||f.wr.drive>0||f.mails.length>0);
const trail=n=>reach(n,f=>SINK.has(f.name));
const locked=n=>reach(n,f=>f.lock);
const rows=[];for(const f of D.fns){if(f.name.endsWith('_'))continue;if(!mutates(f.name))continue;rows.push({fn:f.name,f:f.f,line:f.line,mod:mod[f.f],trail:trail(f.name),lock:locked(f.name),seqid:f.getLastRow&&f.wr.sheet>0,front:(E.find(r=>r.fn===f.name)||{}).front||''});}
console.log('sumidouros de auditoria identificados:',SINK.size);
console.log('funções PÚBLICAS que gravam (planilha/Drive/e-mail), direto ou por cadeia:',rows.length);
console.log('  com caminho até um sumidouro de auditoria:',rows.filter(r=>r.trail).length,'| sem:',rows.filter(r=>!r.trail).length);
console.log('  com LockService na cadeia:',rows.filter(r=>r.lock).length,'| sem:',rows.filter(r=>!r.lock).length);
const sq=rows.filter(r=>r.seqid);console.log('  que usam getLastRow E gravam (padrão de ID/linha sequencial): ',sq.length,'| desses sem lock:',sq.filter(r=>!r.lock).length);
const by={};rows.filter(r=>!r.trail).forEach(r=>by[r.mod]=(by[r.mod]||0)+1);console.log('  sem trilha, por módulo:',JSON.stringify(by));
fs.writeFileSync(process.argv[4],JSON.stringify(rows));
