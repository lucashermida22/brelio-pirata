// Equilibrio del pulso contra Mati: un jugador simulado prueba cada asalto a distintos ritmos y tras 0-3 derrotas. node scripts/pulso.mjs
import {pulso,AVISO,DIANA} from '../app/chuleta/pulso-reglas.js';
function juega(a,flojo,tps,h){const P=pulso(a,{flojo});let s=0,acc=0;const dt=1/60;let azar=()=>Math.random();let rea=.28+.1*azar(),cl=null;while(!P.fin&&s<90){const m=P.momento;let mash=true;
 if(m?.tipo=='quieto'){mash=h.pica? true: m.t<rea}
 if(m?.tipo=='clava'){mash=false;if(cl==null)cl=(DIANA[0]+DIANA[1])/2+(azar()-.5)*h.err;if(m.t>=cl&&m.t-dt<cl)P.toca()}else cl=null;
 if(mash){acc+=dt*tps*(.8+.4*azar());while(acc>=1){acc--;P.toca()}} P.paso(dt);s+=dt}return[P.fin,s]}
for(const a of[0,1,2])for(const f of[0,1,2,3])console.log('asalto',a+1,'derrotas',f,[2,3,4,5,6,7,8,10].map(t=>{let g=0,d=0;for(let i=0;i<150;i++){const r=juega(a,f,t,{err:.6});g+=r[0]=='gana';d+=r[1]}return t+'/s:'+Math.round(g/1.5)+'% '+(d/150).toFixed(0)+'s'}).join('  '));
