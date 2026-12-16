const acorn=require(process.argv[2]+'/node_modules/acorn');const fs=require('fs');
const gs=fs.readdirSync('.').filter(f=>f.endsWith('.gs')).sort();
const dot=n=>{if(!n)return'?';if(n.type==='Identifier')return n.name;if(n.type==='ThisExpression')return'this';if(n.type==='MemberExpression')return dot(n.object)+(n.computed?'[]':'.'+n.property.name);if(n.type==='CallExpression')return dot(n.callee)+'()';return n.type;};
const desc=(n,src)=>{if(!n)return{k:'none'};if(n.type==='Literal')return{k:'lit',v:String(n.value)};if(n.type==='Identifier')return{k:'id',v:n.name};if(n.type==='MemberExpression')return{k:'mem',v:dot(n)};if(n.type==='CallExpression')return{k:'call',v:dot(n.callee)};if(n.type==='BinaryExpression'||n.type==='TemplateLiteral')return{k:'expr',v:src.slice(n.start,n.end).slice(0,50)};return{k:n.type};};
const consts={},objconsts={},aliases={};const fns=[];
function walk(n,cb,inFn){if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(x=>walk(x,cb,inFn));return;}if(n.type)cb(n);for(const k in n)if(k!=='type'&&n[k]&&typeof n[k]==='object')walk(n[k],cb,inFn);}
// returns do escopo próprio (sem descer em funções aninhadas)
function ownReturns(body){const out=[];(function w(n){if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(w);return;}if(n.type==='FunctionDeclaration'||n.type==='FunctionExpression'||n.type==='ArrowFunctionExpression')return;if(n.type==='ReturnStatement')out.push(n);for(const k in n)if(k!=='type'&&n[k]&&typeof n[k]==='object')w(n[k]);})(body);return out;}
for(const f of gs){const s=fs.readFileSync(f,'utf8');const ast=acorn.parse(s,{ecmaVersion:'latest'});
 for(const n of ast.body){
  if(n.type==='VariableDeclaration')for(const d of n.declarations){if(d.id.name&&d.init){if(d.init.type==='Literal'&&typeof d.init.value==='string')(consts[d.id.name]=consts[d.id.name]||[]).push({v:d.init.value,f});
    if(d.init.type==='MemberExpression'||d.init.type==='Identifier'||d.init.type==='CallExpression'||d.init.type==='LogicalExpression'||d.init.type==='ConditionalExpression'){(aliases[d.id.name]=aliases[d.id.name]||[]).push({d:desc(d.init.type==='LogicalExpression'?d.init.left:d.init.type==='ConditionalExpression'?d.init.consequent:d.init,s),f});}
    if(d.init.type==='ObjectExpression'){const o={};for(const p of d.init.properties)if(p.key&&p.value&&p.value.type==='Literal'&&typeof p.value.value==='string')o[p.key.name||p.key.value]=p.value.value;(objconsts[d.id.name]=objconsts[d.id.name]||[]).push({o,f});}}}
  if(n.type!=='FunctionDeclaration')continue;
  const F={f,name:n.id.name,line:s.slice(0,n.start).split('\n').length,len:n.end-n.start,params:n.params.map(p=>p.name||'?'),calls:[],sheets:[],openers:[],wr:{sheet:0,drive:0,mail:0},mails:[],pdfs:[],props:[],lock:false,getRangeCol:{lit:0,other:0},returns:[],throws:false,fmt:[],getLastRow:false,urlfetch:[]};
  walk(n.body,x=>{
   if(x.type==='ThrowStatement')F.throws=true;
   if(x.type!=='CallExpression')return;
   const c=x.callee;const full=dot(c);const last=c.type==='MemberExpression'&&!c.computed?c.property.name:(c.type==='Identifier'?c.name:'');
   F.calls.push(full);
   if(last==='getSheetByName')F.sheets.push(desc(x.arguments[0],s));
   if(/^SpreadsheetApp\.(openById|openByUrl|getActiveSpreadsheet|getActive)$/.test(full))F.openers.push({api:full.split('.')[1],arg:desc(x.arguments[0],s)});
   if(/^(setValue|setValues|appendRow|deleteRow|deleteRows|insertRowAfter|insertRowBefore|insertRows|clearContent|clear|setFormula|setFormulas|insertSheet|deleteSheet|moveRows|copyTo)$/.test(last))F.wr.sheet++;
   if(/^(createFile|createFolder|setTrashed|moveTo|addEditor|setSharing|makeCopy|removeFile|setContent)$/.test(last)||/^Drive\.Files\.(insert|update|remove|copy)/.test(full))F.wr.drive++;
   if(/^(MailApp\.sendEmail|GmailApp\.sendEmail)$/.test(full)||(last==='reply'||last==='replyAll'||last==='forward')&&/Gmail|msg|thread|mensagem/i.test(dot(c.object)))F.mails.push(full);
   if(/^GmailApp\.createDraft$/.test(full)||(last==='createDraftReply'))F.mails.push(full+'[rascunho]');
   if(last==='getAs'||last==='getBlob'&&false){const a=desc(x.arguments[0],s);if(/pdf/i.test(a.v||''))F.pdfs.push('getAs(pdf)');}
   if(/MimeType\.PDF/.test(s.slice(x.start,x.end))&&last==='getAs')F.pdfs.push('getAs(MimeType.PDF)');
   if(last==='getProperty'||last==='setProperty'||last==='deleteProperty'||last==='setProperties')F.props.push({m:last,k:desc(x.arguments[0],s)});
   if(/LockService|getScriptLock|getDocumentLock|tryLock|waitLock|travarSisgep_|pcComLock_|comLock/i.test(full))F.lock=true;
   if(last==='getRange'&&x.arguments.length>=2){const a=x.arguments[1];(a.type==='Literal'&&typeof a.value==='number')?F.getRangeCol.lit++:F.getRangeCol.other++;}
   if(last==='getLastRow')F.getLastRow=true;
   if(full==='Utilities.formatDate'&&x.arguments[2])F.fmt.push(desc(x.arguments[2],s));
   if(full==='UrlFetchApp.fetch')F.urlfetch.push(desc(x.arguments[0],s));
  });
  for(const r of ownReturns(n.body)){const a=r.argument;if(!a)F.returns.push({t:'void'});else if(a.type==='ObjectExpression')F.returns.push({t:'obj',keys:a.properties.map(p=>p.key?(p.key.name||p.key.value):'...')});else F.returns.push({t:a.type==='Literal'?'lit':a.type==='ArrayExpression'?'arr':a.type==='CallExpression'?'call:'+dot(a.callee):'other'});}
  fns.push(F);}}
fs.writeFileSync(process.argv[3],JSON.stringify({fns,consts,objconsts,aliases}));
console.log('funções',fns.length,'| constantes string',Object.keys(consts).length,'| objetos-constante',Object.keys(objconsts).length);
console.log('com acesso a planilha (getSheetByName):',fns.filter(f=>f.sheets.length).length,'| com opener:',fns.filter(f=>f.openers.length).length,'| com envio de e-mail:',fns.filter(f=>f.mails.length).length,'| com PDF:',fns.filter(f=>f.pdfs.length).length);
