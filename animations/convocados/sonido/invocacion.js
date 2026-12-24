import {voz,golpes,mensajes} from '../ultima.js';
export function adapta(g) {
  g.toques=g.toques.filter(q=>(q.e!=='grupo'||q.t<17.5)&&!['voz-contodo','voz-feina','mas-cebolla','vibra-tapada','tono-tapado','torre-cae','pulgar'].includes(q.toma)&&!(q.e==='contodo'&&q.t>=g.tiempos.escenas.contodo+5.5));
  g.fuentes.narrador={grupo:'voz',plana:true,centro:true};
  g.fuentes.golpes={grupo:'efectos',plana:true};
  const pon=(t,toma,vol=0,fuente='golpes')=>g.toques.push({t,toma,vol,fuente,clavado:true});
  for (const [i,[,t]] of mensajes.entries()) pon(t,i<2?'mensaje':'va'+(1+i%5),i<2?0:-3);
  pon(30.8,'latido',0);pon(33.05,'aros',-3);pon(33.35,'boton',1);pon(33.4,'tono',1);
  pon(voz,'invocacion',1,'narrador');
  golpes.forEach((s,i)=>pon(voz+s-.026,'tambor',i===8?1:i===0?-1:-6));
  pon(45.65,'tono-hondo',2);pon(g.tiempos.dur-6,'golpe-hondo',6);
  return g;
}
