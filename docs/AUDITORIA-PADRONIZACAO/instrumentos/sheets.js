const fs=require('fs');const D=JSON.parse(fs.readFileSync(process.argv[2]));const F=D.fns;
const A=fs.readFileSync('docs/AUDITORIA-PADRONIZACAO/inventario-arquivos.csv','utf8').split('\n').slice(1).map(l=>l.split(','));const mod={};A.forEach(r=>mod[r[0]]=r[2]);
// resolução do nome da aba
let tot=0,res={lit:0,id:0,mem:0,idUnres:0,memUnres:0,other:0};const unres=[];
const MAP=JSON.parse(fs.readFileSync(process.argv[2].replace('facts.json','abasmap.json')));const NOMEADO={};for(const f of fs.readdirSync('.').filter(x=>x.endsWith('.gs'))){for(const m of fs.readFileSync(f,'utf8').matchAll(/^(?:var|const|let)\s+(\w+)\s*=\s*getNomeAba\(\s*["'](\w+)["']\s*\)/gm))NOMEADO[m[1]]=MAP[m[2]];}
const resolve=(d,dep=0)=>{if(dep>5)return null;if(d.k==='lit')return d.v;if(d.k==='id'){if(NOMEADO[d.v])return NOMEADO[d.v];const c=D.consts[d.v];if(c&&c.length){return c[0].v;}const a=D.aliases[d.v];if(a&&a.length)return resolve(a[0].d,dep+1);return null;}if(d.k==='mem'){const [o,p]=d.v.split('.');const oc=D.objconsts[o];if(oc&&oc[0].o[p])return oc[0].o[p];const a=D.aliases[o];return null;}return null;};
const byS={};
for(const f of F)for(const d of f.sheets){tot++;const n=resolve(d);if(n){res[d.k]=(res[d.k]||0)+1;const e=byS[n]=byS[n]||{files:new Set(),mods:new Set(),fnsRef:new Set(),fnsWr:new Set(),n:0};e.files.add(f.f);e.mods.add(mod[f.f]);e.fnsRef.add(f.name);e.n++;if(f.wr.sheet>0)e.fnsWr.add(f.name+'@'+mod[f.f]);}else{unres.push(f.f+':'+f.name+' '+d.k+' '+d.v);}}
const un=tot-Object.values(res).reduce((a,b)=>a+b,0);
console.log('chamadas getSheetByName:',tot,'| nome da aba RESOLVIDO:',tot-un,'('+(100*(tot-un)/tot).toFixed(1)+'%) | não resolvido:',un);
console.log('  não resolvidos por tipo:',JSON.stringify(unres.reduce((a,x)=>{const k=x.split(' ')[1];a[k]=(a[k]||0)+1;return a},{})));
console.log('abas distintas resolvidas:',Object.keys(byS).length);
const rows=Object.entries(byS).map(([n,e])=>({n,mods:e.mods.size,files:e.files.size,fns:e.fnsRef.size,wmods:new Set([...e.fnsWr].map(x=>x.split('@')[1])).size,m:[...e.mods]})).sort((a,b)=>b.mods-a.mods||b.fns-a.fns);
console.log('abas tocadas por 1 módulo:',rows.filter(r=>r.mods===1).length,'| por 2:',rows.filter(r=>r.mods===2).length,'| por 3+:',rows.filter(r=>r.mods>=3).length);
console.log('\nABAS COMPARTILHADAS (3+ módulos)  [funções que referenciam | módulos que ESCREVEM*]');rows.filter(r=>r.mods>=3).forEach(r=>console.log('  '+r.n.padEnd(34),'mods',r.mods,'fn',String(r.fns).padStart(3),'escrevem*',r.wmods,'|',r.m.slice(0,6).join(', ')));
fs.writeFileSync(process.argv[3],JSON.stringify(rows));
console.log('\namostra de não resolvidos:',unres.slice(0,10).join(' || '));
