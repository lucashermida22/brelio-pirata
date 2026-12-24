import {clip} from '../ultima.js';
import {rutaLocal} from './privados.js';

export function llamada(caja, ac, volumen) {
  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'auto';
  video.hidden = true;
  video.className = 'papel';
  video.style.background = 'black';
  video.src = rutaLocal(clip.url);
  video.currentTime = clip.desde;
  caja.append(video);
  const salida = ac.createGain();
  volumen(salida, .92);
  ac.createMediaElementSource(video).connect(salida).connect(ac.destination);
  const fin = document.createElement('div');
  fin.className = 'invoca fin';
  fin.hidden = true;
  fin.innerHTML = '<strong>ARENITA</strong><b>TONTOS DE LOS COJONES</b><small>La última Arenita del año</small>';
  caja.append(fin);
  let activo = false;
  function pinta(t, escena, corre) {
    fin.hidden = escena !== 'fin';
    const s = t - clip.inicio;
    if (s < 0 || s >= clip.duracion) {
      if (activo) video.pause();
      activo = false;
      video.hidden = true;
      return;
    }
    video.hidden = false;
    const objetivo = clip.desde + s;
    if (Math.abs(video.currentTime-objetivo) > (activo && corre ? .09 : .025)) video.currentTime = objetivo;
    activo = true;
    if (!corre) video.pause();
    else if (video.paused && !video.ended) video.play().catch(e => {
      if (e.name !== 'AbortError') console.warn('Clip', e.message);
    });
  }
  return { pinta, pausa: () => video.pause(), fuera() {
    video.pause();
    salida.disconnect();
    if (video.src.startsWith('blob:')) URL.revokeObjectURL(video.src);
    video.removeAttribute('src');
    video.load();
  }};
}
