const acorn=require(process.argv[2]+'/node_modules/acorn');const fs=require('fs');
const D=JSON.parse(fs.readFileSync(process.argv[3]));const F={};D.fns.forEach(f=>F[f.name]=f);
const html=fs.readdirSync('.').filter(f=>f.endsWith('.html'));const clean=t=>t.replace(/<\?!?=[\s\S]*?\?>/g,'null').replace(/<\?[\s\S]*?\?>/g,'');
function W(n,cb){if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(x=>W(x,cb));return;}if(n.type)cb(n);for(const k in n)if(k!=='type'&&n[k]&&typeof n[k]==='object')W(n[k],cb);}
const srvKeys=f=>{const ks=new Set();let opaque=false,hasObj=false;for(const r of f.returns){if(r.t==='obj'){hasObj=true;r.keys.forEach(k=>ks.add(k));}else if(r.t.startsWith('call:')||r.t==='other')opaque=true;}return{ks,opaque,hasObj};};
const KEYS=['ok','sucesso','success','erro','error','status','mensagem','message','dados','data'];
let sites=0,withHandler=0,analisaveis=0;const mism=[],ok=[],tally={};
for(const f of html){const t=fs.readFileSync(f,'utf8');
 for(const m of t.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)){let ast;try{ast=acorn.parse(clean(m[1]),{ecmaVersion:'latest',allowReturnOutsideFunction:true})}catch(e){continue}
  W(ast,n=>{if(n.type!=='CallExpression'||n.callee.type!=='MemberExpression'||n.callee.computed)return;
   const name=n.callee.property.name;let node=n.callee.object,hasRun=false,handler=null;
   while(node){if(node.type==='MemberExpression'&&!node.computed&&node.property.name==='run'&&node.object.type==='MemberExpression'&&node.object.property&&node.object.property.name==='script'){hasRun=true;break;}
    if(node.type==='CallExpression'){if(node.callee.type==='MemberExpression'&&node.callee.property.name==='withSuccessHandler')handler=node.arguments[0];node=node.callee.object;}else if(node.type==='MemberExpression')node=node.object;else break;}
   if(!hasRun||/^with/.test(name))return;sites++;
   if(!handler||!['FunctionExpression','ArrowFunctionExpression'].includes(handler.type)||!handler.params[0]||handler.params[0].type!=='Identifier')return;withHandler++;
   const p=handler.params[0].name;const read=new Set();W(handler.body,x=>{if(x.type==='MemberExpression'&&!x.computed&&x.object.type==='Identifier'&&x.object.name===p&&KEYS.includes(x.property.name))read.add(x.property.name);});
   const fn=F[name];if(!fn)return;const sk=srvKeys(fn);if(!sk.hasObj||sk.opaque)return;analisaveis++;
   // contrato: o que o front usa para decidir sucesso
   const frontTest=['ok','sucesso','success','erro','error'].filter(k=>read.has(k));if(!frontTest.length)return;
   const missing=frontTest.filter(k=>!sk.ks.has(k));
   const key=frontTest.join('+')+' x '+[...sk.ks].filter(k=>['ok','sucesso','success','erro','error'].includes(k)).join('+');tally[key]=(tally[key]||0)+1;
   if(missing.length===frontTest.length)mism.push({front:f,fn:name,line:fn.line,file:fn.f,frontReads:frontTest.join(','),serverKeys:[...sk.ks].join(',')});else ok.push(name);}
  );}}
console.log('chamadas google.script.run:',sites,'| com handler de sucesso inline lendo o resultado:',withHandler,'| função de servidor com retorno em objeto (analisável):',analisaveis);
console.log('contratos (front lê x servidor devolve):');Object.entries(tally).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>console.log('  ',String(v).padStart(4),k));
console.log('\nDESENCONTRO: front decide por chave que o servidor NUNCA devolve em objeto literal:',mism.length);
mism.slice(0,30).forEach(x=>console.log('  ',x.front.replace('.html','').padEnd(26),x.fn.padEnd(36),'front lê',x.frontReads.padEnd(12),'servidor devolve:',x.serverKeys.slice(0,50)));
fs.writeFileSync(process.argv[4],JSON.stringify(mism));
