const acorn=require(process.argv[2]+'/node_modules/acorn');const fs=require('fs');
function W(n,cb){if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(x=>W(x,cb));return;}if(n.type)cb(n);for(const k in n)if(k!=='type'&&n[k]&&typeof n[k]==='object')W(n[k],cb);}
const fns={};for(const f of fs.readdirSync('.').filter(x=>x.endsWith('.gs'))){const s=fs.readFileSync(f,'utf8');for(const n of acorn.parse(s,{ecmaVersion:'latest'}).body)if(n.type==='FunctionDeclaration'){const c=new Set();let thr=false;W(n.body,x=>{if(x.type==='CallExpression'){const cl=x.callee;if(cl.type==='Identifier')c.add(cl.name);else if(cl.type==='MemberExpression'&&!cl.computed)c.add('.'+cl.property.name);}if(x.type==='ThrowStatement')thr=true;});fns[n.id.name]={f,c,thr,line:s.slice(0,n.start).split('\n').length};}}
const ID=c=>c==='getSessaoUsuario'||c==='.getActiveUser'||c==='.getEffectiveUser';
const gate=new Set();
// raiz de gate: lê identidade E lança erro, OU nome indica exigência
for(const [k,v] of Object.entries(fns)){if(/^(exigir|.*[Ee]xigir[A-Z_]|eiaAcessoAutorizado_)/.test(k)||( [...v.c].some(ID)&&v.thr&&/exig|valid|autoriz|permit|admin|sessao/i.test(k)))gate.add(k);}
let ch=true;while(ch){ch=false;for(const [k,v] of Object.entries(fns)){if(gate.has(k))continue;if([...v.c].some(c=>gate.has(c))&&v.thr){gate.add(k);ch=true;}}}
// pública guardada se chama um gate (direto) ou chama função que chama gate (fecho de chamadas, mesmo sem throw próprio)
const guarded=new Set(gate);ch=true;while(ch){ch=false;for(const [k,v] of Object.entries(fns)){if(guarded.has(k))continue;if([...v.c].some(c=>guarded.has(c))){guarded.add(k);ch=true;}}}
const P=JSON.parse(fs.readFileSync('tests/e2e/exposicao-detalhe.json','utf8'));const exp=new Set(P.expostas.map(e=>e.nome));
const pub=Object.keys(fns).filter(k=>!k.endsWith('_'));
let m={ee:0,eN:0,ne:0,nn:0};const A=[],B=[];
for(const k of pub){const e=exp.has(k),g=guarded.has(k);if(e&&g){m.ee++;A.push(k)}else if(e&&!g)m.eN++;else if(!e&&!g){m.ne++;B.push(k)}else m.nn++;}
console.log('gates identificados:',gate.size,'| públicas guardadas (estrito):',pub.filter(k=>guarded.has(k)).length,'de',pub.length);
console.log('matriz vs comportamento do projeto →  exposta&guardada:',m.ee,' exposta&sem:',m.eN,' não-exposta&sem:',m.ne,' não-exposta&guardada:',m.nn);
const concord=(m.eN+m.nn)/pub.length;console.log('concordância:',(100*concord).toFixed(1)+'%','| (instrumento anterior concordava em',((152+689)/975*100).toFixed(1)+'%)');
fs.writeFileSync(process.argv[3],JSON.stringify({A,B,gates:[...gate]}));
console.log('exposta&guardada (instrumento diz guardada, anônimo recebeu dado):',A.slice(0,30).join(' '));
