// Adaptación del guion que conserva las curvas de cámara y los tiempos locales de los mundos.
import alvaro from './rave.json' with {type:'json'};
export const voz = 34.6;
export const golpes = [3.23,5.38,6.58,6.8,7.06,8.15,8.8,9.0,9.23];
export function ultima(g) {
  let t=0;
  const origen={};
  for(const e of g.escenas){origen[e.id]=t;t+=e.accion+e.pausa}
  const E=Object.fromEntries(g.escenas.map(e=>[e.id,structuredClone(e)]));
  E.alvaro=alvaro;
  Object.assign(E.grupo,{accion:45,letras:[]});
  E.ojo.letras=[];delete E.ojo.cambio;delete E.cascada.cambio;
  E.jordi.letras=[];
  E.contodo.pausa=0;E.contodo.accion=5.5;E.contodo.letras=[];delete E.contodo.cambio;
  E.ocho.letras=[['JORDI SE HA CONECTADO',8.5,10.8]];E.ocho.carta.titulo='Tancat';
  E.anillo.letras=[];
  const escenas='grupo negro ojo cascada nubes desierto pueblo alex cubos pol joan ana alvaro mati lucas jordi arena contodo ocho anillo'.split(' ').map(k=>E[k]);
  escenas.push({id:'fin',accion:6,pausa:0});
  t=0; const desfase={};
  for(const e of escenas){desfase[e.id]=t-origen[e.id];t+=e.accion+e.pausa}
  const llamadas=g.llamadas.filter(l=>Number.isFinite(desfase[l.quien])).map(l=>({...l,de:l.de+desfase[l.quien],a:l.a+desfase[l.quien]}));
  return {escenas,llamadas};
}

export const mensajes = [
  ['jordi',17.6,'No puc…'], ['jordi',18.5,'Estic fent feina!'],
  ['alex',20.5,'va jordi'], ['pol',21.7,'vente'], ['ana',22.7,'jordiii'],
  ['mati',23.5,'una y ya'], ['lucas',24.2,'la última del año'],
  ['alvaro',24.8,'va'], ['joan',25.3,'va jordi vente'], ['pol',25.7,'VA'],
  ['ana',26,'JORDI'], ['alex',26.27,'VA'], ['mati',26.5,'VENTE'],
  ['lucas',26.7,'VA'], ['alvaro',26.88,'JORDIIII'],
];
