const fs=require('fs');const D=process.argv[2];
const A=fs.readFileSync(D+'/inventario-arquivos.csv','utf8').split('\n').slice(1).map(l=>l.split(','));
const F=fs.readFileSync(D+'/inventario-funcoes.csv','utf8').split('\n').slice(1).filter(Boolean).map(l=>l.split(','));
const modOf={};A.forEach(r=>modOf[r[0]]=r[2]);
const M={};
for(const r of A){const m=M[r[2]]=M[r[2]]||{gs:0,html:0,lin:0,fn:0,pub:0,sem:0,sheet:0,trig:0,inl:0,imp:0,onc:0,dlg:0,vcss:0,run:0,hdr:0,gsN:0};
 r[1]==='gs'?(m.gs++,m.gsN++):m.html++;m.lin+=+r[3];m.fn+=+r[4]||0;m.pub+=+r[5]||0;m.sem+=+r[6]||0;m.sheet+=+r[7]||0;m.trig+=+r[8]||0;m.imp+=+r[10]||0;m.inl+=+r[11]||0;m.onc+=+r[12]||0;m.dlg+=+r[13]||0;m.vcss+=+r[14]||0;m.run+=+r[15]||0;
 if(r[1]==='gs'){const t=fs.readFileSync(r[0],'utf8').split('\n').slice(0,6).join('\n');if(/^\s*(\/\/|\/\*)/.test(t))m.hdr++;}}
const FT={};for(const f of F){const m=FT[modOf[f[0]]]=FT[modOf[f[0]]]||{n:0,t:0,sr:0};m.n++;if(+f[5]>0)m.t++;if(f[7])m.sr++;}
const pct=(a,b)=>b?Math.round(100*a/b):null;
const cls=(v,hi,mid)=>v===null?'Não aplicável':v>=hi?'Padronizado':v>=mid?'Parcial':'Não padronizado';
let md='| Módulo | Arq .gs/.html | Linhas | Funções | Públicas | Seg. (públicas com sinal de auth) | CSS (inline+!important por 100 lin.) | JS (diálogo nativo + onclick) | Dados (acesso direto a planilha) | Testes (funções citadas em teste) | Doc. (.gs com cabeçalho) | Sem referência | Recomendação |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|\n';
const rows=Object.entries(M).sort((a,b)=>b[1].lin-a[1].lin);
for(const [k,m] of rows){const ft=FT[k]||{n:0,t:0,sr:0};
 const seg=pct(m.pub-m.sem,m.pub);const css=m.html?+(100*(m.inl+m.imp)/Math.max(1,m.lin)).toFixed(1):null;
 const tst=pct(ft.t,ft.n);const doc=pct(m.hdr,m.gsN);
 const segC=seg===null?'Não aplicável':seg>=90?'Padronizado':seg>=70?'Parcial':'Não padronizado';
 const cssC=css===null?'Não aplicável':css<1?'Padronizado':css<5?'Parcial':'Não padronizado';
 const dadosC=m.sheet===0?'Padronizado':(k.startsWith('Eventos')||k==='Financeiro')?'Parcial':'Não padronizado';
 const tstC=tst===null?'Não aplicável':tst>=60?'Padronizado':tst>=25?'Parcial':'Não padronizado';
 const docC=doc===null?'Não aplicável':doc>=90?'Padronizado':doc>=60?'Parcial':'Não padronizado';
 const bad=[segC,cssC,dadosC,tstC].filter(x=>x==='Não padronizado').length;
 const rec=bad>=3?'Refatorar':bad>=1?'Corrigir':'Manter';
 md+=`| ${k} | ${m.gs}/${m.html} | ${m.lin} | ${ft.n} | ${m.pub} | ${segC} (${seg===null?'-':seg+'%'}) | ${cssC} (${css===null?'-':css}) | ${m.dlg+m.onc} | ${dadosC} (${m.sheet}) | ${tstC} (${tst===null?'-':tst+'%'}) | ${docC} (${doc===null?'-':doc+'%'}) | ${ft.sr} | ${rec} |\n`;}
fs.writeFileSync(D+'/matriz.md',md);console.log(md);
