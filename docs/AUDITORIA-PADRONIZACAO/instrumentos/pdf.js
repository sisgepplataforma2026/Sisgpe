const acorn=require(process.argv[2]+'/node_modules/acorn');const fs=require('fs');
function W(n,cb){if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(x=>W(x,cb));return;}if(n.type)cb(n);for(const k in n)if(k!=='type'&&n[k]&&typeof n[k]==='object')W(n[k],cb);}
const A=fs.readFileSync('docs/AUDITORIA-PADRONIZACAO/inventario-arquivos.csv','utf8').split('\n').slice(1).map(l=>l.split(','));const mod={};A.forEach(r=>mod[r[0]]=r[2]);
const rows=[];let getAsTotal=0,getAsPdf=0;
for(const f of fs.readdirSync('.').filter(x=>x.endsWith('.gs'))){const s=fs.readFileSync(f,'utf8');const ast=acorn.parse(s,{ecmaVersion:'latest'});
 for(const n of ast.body){if(n.type!=='FunctionDeclaration')continue;const body=s.slice(n.start,n.end);let ga=0,gp=0,url=0,html=0,copy=0,doc=0;
  W(n.body,x=>{if(x.type==='CallExpression'&&x.callee.type==='MemberExpression'&&!x.callee.computed){const m=x.callee.property.name;
    if(m==='getAs'){ga++;const a=s.slice(x.arguments[0]?x.arguments[0].start:0,x.arguments[0]?x.arguments[0].end:0);if(/pdf/i.test(a))gp++;}
    if(m==='makeCopy')copy++;if(m==='createHtmlOutput'||m==='createHtmlOutputFromFile'||m==='evaluate')html++;}
   if(x.type==='Literal'&&typeof x.value==='string'&&/(export\?|exportFormat=|format=pdf)/i.test(x.value)&&/pdf/i.test(x.value))url++;
   if(x.type==='TemplateLiteral'&&/format=pdf|exportFormat=pdf/i.test(s.slice(x.start,x.end)))url++;
   if(x.type==='MemberExpression'&&x.object.name==='DocumentApp')doc++;});
  getAsTotal+=ga;getAsPdf+=gp;
  if(gp||url){rows.push({f,mod:mod[f],fn:n.id.name,line:s.slice(0,n.start).split('\n').length,via:[gp?'getAs(pdf)':'',url?'URL export':'',html?'HtmlService':'',copy?'makeCopy(template)':'',doc?'DocumentApp':''].filter(Boolean).join('+')});}}}
console.log('chamadas getAs (qualquer formato):',getAsTotal,'| destas, PDF:',getAsPdf,'| funções que PRODUZEM PDF (getAs pdf ou URL de exportação):',rows.length);
const by={};rows.forEach(r=>{by[r.via]=(by[r.via]||0)+1});console.log('rotas:',JSON.stringify(by));
const bm={};rows.forEach(r=>{bm[r.mod]=(bm[r.mod]||0)+1});console.log('por módulo:',JSON.stringify(bm));
console.log('arquivos distintos com produção de PDF:',new Set(rows.map(r=>r.f)).size);
// há um construtor compartilhado? quem é chamado por mais de um módulo
const F=JSON.parse(fs.readFileSync(process.argv[3])).fns;const callers={};F.forEach(f=>f.calls.forEach(c=>{(callers[c]=callers[c]||new Set()).add(mod[f.f]);}));
console.log('\nfunções que produzem PDF e são chamadas de 2+ módulos (candidatas a serviço compartilhado):');
rows.forEach(r=>{const c=callers[r.fn];if(c&&c.size>=2)console.log('  ',r.fn.padEnd(34),r.f+':'+r.line,'via',r.via,'| módulos chamadores:',c.size);});
