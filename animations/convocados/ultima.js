// Adaptación del guion que conserva las curvas de cámara y los tiempos locales de los mundos.
import alvaro from './rave.json' with {type:'json'};
export const clip = {inicio:30, desde:17.33, duracion:9.02, url:'/media/convocados/llamada.mp4'};
export const voz = clip.inicio + clip.duracion + .55;
export const golpes = [3.23,5.38,6.58,6.8,7.06,8.15,8.8,9.0,9.23];
export function ultima(g) {
  let t=0;
  const origen={};
  for(const e of g.escenas){origen[e.id]=t;t+=e.accion+e.pausa}
  const E=Object.fromEntries(g.escenas.map(e=>[e.id,structuredClone(e)]));
  E.alvaro=alvaro;
  Object.assign(E.grupo,{accion:voz+10.9,letras:[]});
  delete E.cascada.cambio;
  E.jordi.letras=[];
  E.contodo.pausa=0;E.contodo.accion=5.5;E.contodo.letras=[];delete E.contodo.cambio;
  E.ocho.letras=[['JORDI SE HA CONECTADO',8.5,10.8]];E.ocho.carta.titulo='Tancat';
  E.anillo.letras=[];
  const escenas='grupo cascada nubes desierto pueblo alex cubos pol joan ana alvaro mati lucas jordi arena contodo ocho anillo'.split(' ').map(k=>E[k]);
  escenas.push({id:'fin',accion:5,pausa:0},E.negro,E.ojo);
  t=0; const desfase={};
  for(const e of escenas){desfase[e.id]=t-origen[e.id];t+=e.accion+e.pausa}
  const llamadas=g.llamadas.filter(l=>l.quien!=='grupo'&&Number.isFinite(desfase[l.quien])).map(l=>({...l,de:l.de+desfase[l.quien],a:l.a+desfase[l.quien]}));
  return {escenas,llamadas};
}

export const mensajes = [
  ['jordi',17.6,'No puc'], ['jordi',18.6,'Estic fent feina!'],
  ['alex',20.2,'va jordi vente'], ['pol',21.3,'la última del año'],
  ['jordi',22.7,'Que no puc!'],
  ['ana',24.3,'pues que vaya'], ['ana',25.2,'el dragón a por él'],
];
