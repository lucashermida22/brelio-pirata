import {clip,voz,golpes,mensajes} from '../ultima.js';
export function adapta(g) {
  // El vídeo lleva su propia pista. Corta también la cola de la llamada.
  g.silencios.unshift([clip.inicio,voz-.08]);
  g.toques=g.toques.filter(q=>(q.e!=='grupo'||q.t<17.5)&&!['voz-contodo','voz-feina','mas-cebolla','vibra-tapada','tono-tapado'].includes(q.toma)&&!(q.e==='contodo'&&q.t>=g.tiempos.escenas.contodo+5.5));
  g.fuentes.narrador={grupo:'voz',plana:true,centro:true};
  g.fuentes.golpes={grupo:'efectos',plana:true};
  const pon=(t,toma,vol=0,fuente='golpes')=>g.toques.push({t,toma,vol,fuente,clavado:true});
  for (const [i,[,t]] of mensajes.entries()) pon(t,mensajes[i][0]==='jordi'?'mensaje':'va'+(1+i%5),i<2?0:-3);
  pon(26.6,'latido',0);pon(28.5,'aros',-3);pon(28.8,'boton',1);pon(28.85,'tono',1);
  pon(voz,'invocacion',1,'narrador');
  golpes.forEach((s,i)=>pon(voz+s-.026,'tambor',i===8?1:i===0?-1:-6));
  pon(g.tiempos.escenas.fin,'golpe-hondo',6);
  return g;
}
