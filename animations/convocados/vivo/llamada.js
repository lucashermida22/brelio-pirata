import {voz,golpes} from '../ultima.js';

const palabras='DRAGÓN REÚNE A LOS OCHO TONTOS DE LOS COJONES'.split(' ');
export function cartel(caja,fotos={}){
  const scene=document.createElement('div');
  scene.className='invoca';
  caja.append(scene);
  let prev='';
  const cards=['alex','pol','joan','ana','alvaro','mati','lucas','jordi'].map((id,i)=>'<div style="--i:'+i+';--r:'+(i%2?6:-5)+'deg">'+(i===7?'?':fotos[id]?'<img src="'+fotos[id].toDataURL()+'">':id)+'</div>').join('');
  return (t,fin=false)=>{
    const x=t-voz, i=golpes.findLastIndex(s=>s<=x);
    const k=fin?'fin':t<27.2||t>=48?'off':t<31.6?'pares':x<0?'off':i<0?'opcion':t>=45?'negro':String(i);
    if(k===prev)return;prev=k;scene.hidden=k==='off';
    scene.className='invoca '+(i>=0&&!fin?'guerra ':'')+k;
    scene.innerHTML=({off:'',negro:'',pares:'<div class="duos">'+cards+'</div><b>Somos siete.</b>',opcion:'<b>Solo queda una opción.</b>',fin:'<strong>ARENITA</strong><b>TONTOS DE LOS COJONES</b><small>La última Arenita del año</small>'})[k]??'<strong>'+palabras[i]+'</strong>';
  };
}
