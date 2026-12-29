const fs=require('fs'),path=require('path');
const R='.';/* rodar da raiz do repositório: node docs/AUDITORIA-PADRONIZACAO/gerar-inventario.js docs/AUDITORIA-PADRONIZACAO */const out=process.argv[2];
const gs=fs.readdirSync(R).filter(f=>f.endsWith('.gs')).sort();
const html=fs.readdirSync(R).filter(f=>f.endsWith('.html')).sort();
const rd=f=>fs.readFileSync(f,'utf8');
const T={};[...gs,...html].forEach(f=>T[f]=rd(f));
const testFiles=fs.readdirSync('tests/e2e').filter(f=>f.endsWith('.js')).map(f=>'tests/e2e/'+f);
const TESTS=testFiles.map(rd).join('\n')+fs.readdirSync('tests/fixtures').map(x=>x).join('\n');
const ALL=Object.values(T).join('\n');
const count=(re,s)=>(s.match(re)||[]).length;
// módulos por prefixo
const MOD=[[/^(Oficio|Oficios|FilaOficios|HistoricoOficios|MonitoramentoOficios|RastreamentoOficios|DashboardOficios|EmailOficios|HelperOficios|RelatoriosOficios|Despesas_Oficio|Sindicalizacao.*Oficio)/,'Ofícios'],
[/^(Recibo|Recibos|ReciboDiversos|RecibosHistorico|Reciboshistorico|Scripts_(Recibo|HistoricoRecibos|ReciboDiversos)|RHEventosRecibo)/,'Recibos'],
[/^(Eventos|Evento|Compasso|Ingresso)/,'Eventos/Compasso'],
[/^(Bingo)/,'Bingo'],[/^(Voucher|PortalVoucher|Beneficio|BeneficiosAdmin)/,'Voucher/Benefícios'],
[/^(Escola|CadastroEscolas|BuscaEscola|IA_AgentEscolas|SofiaEscolas)/,'Escolas'],
[/^(Sindicaliza|Ficha|IA_DocumentosSind|Fichas)/,'Sindicalização/Fichas'],
[/^(Associados|Titulares|Carteirinha|Aprovacao|Aprovacaocadastro|PrevencaoDuplicata|Portalassociado|PortalAssociado)/,'Associados/Portal'],
[/^(CadastroPrestadores|Taxa|Mensalidade|Cobranca|GuiasPagamento|Receita|Pagamentos|Conciliacao|Financeiro|CentralFinanceira|Despesas|Verbas|Comprovantes|PubNF|PubContabil|Scripts_Despesas)/,'Financeiro'],
[/^(RH|Patrimonio)/,'RH/Patrimônio'],[/^(Juridico|Negociacao|CCTCore|EstatutoCore|Assembleias)/,'Jurídico/Negociação/Assembleias'],
[/^(Parque|Reserva|ChinaPark|Importarhistoricoparquechina|Parquechina)/i,'Parque do China'],[/^(AgendOftalm|Scripts_AgendOftalmo|AgendaOftalmo)/,'Oftalmologia'],
[/^(Visitas)/,'Visitas'],[/^(IA_|IACore|ChatIA|ChatSISGEP|Sofia|Memoria|DialogoSISGEP|CentralEmail|CentralemailIA|CentralEmailIA)/,'IA/Sofia/Central e-mail'],
[/^(Auditoria|Portal.*Auditoria|Governanca|Lgpd|Privacidade|Incidentes|Compartilhamentos|Documentos(Seguranca)?|DocumentosSeguranca|ArquivoDrive|Lixeira|Relatorio|Scripts_Relatorios|blocoRelatorios)/,'Auditoria/Governança/LGPD/Relatórios'],
[/^(Login|Sessao|AcessoModulos|AcessoAdmin|Config|SistemaConfig|SistemaExportacao|AmbienteRecursos|TravaSisgep|Limpeza|Code|index|Helpers|Utils|PlanilhaSisgep|EmailCore|FirebaseCore|Cockpit|InicioResumo|DiagnosticoSISGEP|Teste|Scripts_Dash|Scripts_Certificado|OficiosStyles|contatos|Radio|Pendencias)/,'Núcleo/Infra/Config']];
const modOf=f=>{for(const [re,n] of MOD) if(re.test(f)) return n;return 'NÃO CLASSIFICADO'};
const rows=[];const fnrows=[];
// funções globais (todas) e referências
const fnDefs=[];
for(const f of gs){const t=T[f];const re=/^function +([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/gm;let m;
 while((m=re.exec(t))){const start=m.index,end=t.indexOf('\n}\n',start);const body=t.slice(start,end<0?start+6000:end);fnDefs.push({f,name:m[1],args:m[2],body});}}
const AUTH=/exigir[A-Z]\w*|Autorizad[oa]\w*\(|getSessaoUsuario|Session\.getActiveUser|Session\.getEffectiveUser|tokenSessao|validarToken|ehAdmin|isAdmin/;
const occ={};
// contagem de ocorrências por nome no projeto (1 passada)
const names=new Set(fnDefs.map(d=>d.name));
for(const m of ALL.matchAll(/[A-Za-z_$][\w$]*/g)){const w=m[0];if(names.has(w))occ[w]=(occ[w]||0)+1;}
const tocc={};for(const m of TESTS.matchAll(/[A-Za-z_$][\w$]*/g)){const w=m[0];if(names.has(w))tocc[w]=(tocc[w]||0)+1;}
const trig=new Set([...ALL.matchAll(/newTrigger\(['"]([\w$]+)['"]/g)].map(m=>m[1]));
const byFile={};
for(const d of fnDefs){const pub=!d.name.endsWith('_');const auth=AUTH.test(d.body)||AUTH.test(d.args);
 const refs=(occ[d.name]||1)-1; const tests=tocc[d.name]||0;
 const sem=refs===0&&!trig.has(d.name)&&!/^(doGet|doPost|onOpen|onInstall|onStartup|onEdit)$/.test(d.name);
 fnrows.push([d.f,d.name,pub?'publica':'privada',auth?'auth':'sem-sinal',refs,tests,trig.has(d.name)?'gatilho':'',sem?'SEM-REFERENCIA':'',d.body.split('\n').length]);
 (byFile[d.f]=byFile[d.f]||[]).push(fnrows[fnrows.length-1]);}
for(const f of [...gs,...html]){const t=T[f];const isgs=f.endsWith('.gs');const lines=t.split('\n').length;
 const base=f.replace(/\.(gs|html)$/,'');
 let refd='';
 if(!isgs){const re=new RegExp("['\"]"+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+"['\"]");let n=0;for(const g in T){if(g!==f&&re.test(T[g]))n++;}refd=n;}
 else{const fs_=byFile[f]||[];refd=fs_.filter(r=>r[4]>0||r[6]).length+'/'+fs_.length;}
 rows.push([f,isgs?'gs':'html',modOf(base),lines,isgs?(byFile[f]||[]).length:'',isgs?(byFile[f]||[]).filter(r=>r[2]==='publica').length:'',
  isgs?(byFile[f]||[]).filter(r=>r[2]==='publica'&&r[3]==='sem-sinal').length:'',
  isgs?count(/getSheetByName|openById/g,t):'',isgs?count(/newTrigger/g,t):'',
  !isgs?count(/<style/g,t):'',!isgs?count(/!important/g,t):'',!isgs?count(/style="/g,t):'',!isgs?count(/onclick=/g,t):'',!isgs?count(/\b(alert|confirm|prompt)\(/g,t):'',!isgs?count(/var\(--/g,t):'',
  !isgs?count(/google\.script\.run/g,t):'',refd,(TESTS.includes(base)||TESTS.includes(f))?'cita-em-teste':'']);}
const H='arquivo,tipo,modulo,linhas,funcoes,publicas,publicas_sem_sinal_auth,acesso_planilha,triggers,style_blocos,important,style_inline,onclick,dialogo_nativo,var_css,gas_run,referenciado_por|funcs_vivas,citado_nos_testes';
fs.writeFileSync(out+'/inventario-arquivos.csv',H+'\n'+rows.map(r=>r.join(',')).join('\n'));
fs.writeFileSync(out+'/inventario-funcoes.csv','arquivo,funcao,visibilidade,auth,refs_fora_da_definicao,ocorr_nos_testes,gatilho,sem_referencia,linhas\n'+fnrows.map(r=>r.join(',')).join('\n'));
// agregados
const mods={};for(const r of rows){const m=mods[r[2]]=mods[r[2]]||{gs:0,html:0,linhas:0,fn:0,pub:0,sem:0};r[1]==='gs'?m.gs++:m.html++;m.linhas+=r[3];m.fn+=+r[4]||0;m.pub+=+r[5]||0;m.sem+=+r[6]||0;}
console.log(JSON.stringify({arquivos:rows.length,gs:gs.length,html:html.length,funcoesGlobais:fnrows.length,publicas:fnrows.filter(r=>r[2]==='publica').length,
 publicasSemSinal:fnrows.filter(r=>r[2]==='publica'&&r[3]==='sem-sinal').length,
 funcoesComTeste:fnrows.filter(r=>r[5]>0).length,funcoesSemReferencia:fnrows.filter(r=>r[7]).length,
 semRefENaoTeste:fnrows.filter(r=>r[7]&&!r[5]).length,gatilhos:trig.size}));
console.log('NAO CLASSIFICADOS:',rows.filter(r=>r[2]==='NÃO CLASSIFICADO').map(r=>r[0]).join(' '));
console.table(Object.fromEntries(Object.entries(mods).sort((a,b)=>b[1].linhas-a[1].linhas)));
console.log('HTML sem referencia:',rows.filter(r=>r[1]==='html'&&r[16]===0).map(r=>r[0]).join(' '));
console.log('GS cujas funcoes nenhuma é referenciada:',rows.filter(r=>r[1]==='gs'&&/^0\//.test(r[16])).map(r=>r[0]).join(' '));
