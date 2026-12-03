const acorn=require(process.argv[2]+'/node_modules/acorn');const fs=require('fs');
const html=fs.readdirSync('.').filter(f=>f.endsWith('.html')),gs=fs.readdirSync('.').filter(f=>f.endsWith('.gs'));
function W(n,cb,par){if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(x=>W(x,cb,par));return;}if(n.type)cb(n,par);for(const k in n)if(k!=='type'&&n[k]&&typeof n[k]==='object')W(n[k],cb,n);}
const clean=t=>t.replace(/<\?!?=[\s\S]*?\?>/g,'null').replace(/<\?[\s\S]*?\?>/g,'');
// --- front: google.script.run.<fn>
const calledFrom={},dynamic=[],unparsed=[];let nscripts=0;
for(const f of html){const t=fs.readFileSync(f,'utf8');
 for(const m of t.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)){nscripts++;let ast;try{ast=acorn.parse(clean(m[1]),{ecmaVersion:'latest',allowReturnOutsideFunction:true});}catch(e){unparsed.push(f);continue;}
  W(ast,n=>{if(n.type!=='CallExpression'||n.callee.type!=='MemberExpression')return;
   // sobe a cadeia até a base
   let c=n.callee,hasRun=false,name=n.callee.computed?null:n.callee.property.name,dyn=n.callee.computed;
   let b=c.object;while(b){if(b.type==='MemberExpression'&&!b.computed&&b.property.name==='run'&&b.object.type==='MemberExpression'&&b.object.property&&b.object.property.name==='script'){hasRun=true;break;}
     if(b.type==='CallExpression')b=b.callee;else if(b.type==='MemberExpression')b=b.object;else break;}
   if(!hasRun)return;if(dyn){dynamic.push(f);return;}
   if(/^with(Success|Failure|UserObject)Handler$|^withUserObject$/.test(name))return;
   (calledFrom[name]=calledFrom[name]||new Set()).add(f);});}}
console.log('scripts HTML:',nscripts,'| não parseados:',unparsed.length,unparsed.join(','),'| google.script.run dinâmico (computed):',dynamic.length,[...new Set(dynamic)].join(','));
console.log('funções de servidor chamadas pelo front:',Object.keys(calledFrom).length);
// --- back
const fns={};const trig=new Set();
for(const f of gs){const s=fs.readFileSync(f,'utf8');const ast=acorn.parse(s,{ecmaVersion:'latest'});
 for(const n of ast.body)if(n.type==='FunctionDeclaration'){const calls=new Set();W(n.body,x=>{if(x.type==='CallExpression'){const c=x.callee;if(c.type==='Identifier')calls.add(c.name);else if(c.type==='MemberExpression'&&!c.computed)calls.add('.'+c.property.name);}});
   // referências por string a nomes de função (gatilhos, mapas)
   const strs=new Set();W(n.body,x=>{if(x.type==='Literal'&&typeof x.value==='string'&&/^[A-Za-z_]\w*$/.test(x.value))strs.add(x.value);});
   fns[n.id.name]={f,calls,strs,line:s.slice(0,n.start).split('\n').length,params:n.params.map(p=>p.name||'?')};}}
const names=new Set(Object.keys(fns));
for(const [k,v] of Object.entries(fns))for(const x of v.strs)if(names.has(x)&&/Trigger|trigger|instalar/.test(k))trig.add(x);
for(const f of gs){const s=fs.readFileSync(f,'utf8');for(const m of s.matchAll(/newTrigger\(\s*['"](\w+)['"]/g))trig.add(m[1]);}
// guardas: raízes = leem a sessão/identidade; fecho transitivo pelas chamadas
const ROOT=new Set(['getSessaoUsuario','.getActiveUser','.getEffectiveUser']);
const guard=new Set();let ch=true;const isG=f=>[...fns[f].calls].some(c=>ROOT.has(c)||guard.has(c));
while(ch){ch=false;for(const k of names)if(!guard.has(k)&&isG(k)){guard.add(k);ch=true;}}
// quem chama quem (para saber se pública é só auxiliar de outra)
const calledByBack={};for(const [k,v] of Object.entries(fns))for(const c of v.calls)if(names.has(c)&&c!==k)(calledByBack[c]=calledByBack[c]||new Set()).add(k);
const rows=[];
for(const [k,v] of Object.entries(fns)){if(k.endsWith('_'))continue;
 const front=calledFrom[k]?[...calledFrom[k]].join('|'):'';const tg=trig.has(k);const back=calledByBack[k]?calledByBack[k].size:0;
 const g=guard.has(k);const kind=/^(doGet|doPost|onOpen|onInstall|onStartup)$/.test(k)?'rota':/^(teste|testar|test|diagn|smoke)/i.test(k)||/Teste|Diagnostic|SmokeTest/.test(v.f)?'teste/diag':/^(instalar|remover|configurar|setup|inicializar|criar.*Aba|garantir)/i.test(k)?'setup':'';
 rows.push({fn:k,file:v.f,line:v.line,guard:g,front,trig:tg,back,kind,params:v.params.join(',')});}
fs.writeFileSync(process.argv[3],JSON.stringify(rows));
const pub=rows.length,gd=rows.filter(r=>r.guard).length;
console.log('públicas',pub,'| com caminho até leitura de sessão/identidade',gd,'| sem',pub-gd);
const sem=rows.filter(r=>!r.guard);
const cat=(r)=>r.kind||(r.trig?'gatilho':r.front?'chamada pelo front':r.back?'só chamada por outra função':'ninguém chama');
const t={};sem.forEach(r=>t[cat(r)]=(t[cat(r)]||0)+1);console.log('sem guarda, por quem as usa:',JSON.stringify(t));
