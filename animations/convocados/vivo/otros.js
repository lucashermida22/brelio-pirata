import { privados } from './privados.js';
// Escenas que no van en el motor común, sino en three.js: cada una con su lienzo. Todas dan lo mismo:
//   await ESCENAS.x(lienzo, { ancho, alto, dpr }) → { tam(w, h, dpr), pinta(s, dt), fuera() }, ya calentada y lista para salir
// Desde la película se usan con aparte(nombre): lo mismo, pero en otro hilo (otros.obrero.js), para que prepararlas no pare la imagen
const PUNTOS = 3.7e6;      // más puntos que estos no se notan en la tele y ahogan la gráfica
const justa = (w, h, dpr) => Math.min(dpr, Math.sqrt(PUNTOS / (w * h)));
const FIGURAS = '/media/convocados/figuras/';      // los amigos no van al repo: si faltan, la escena sale en negro

async function alvaro(lienzo, { ancho, alto, dpr }) {
  const { crea } = await import('../alvaro/three/escena.js'), e = await crea({ canvas: lienzo, webgpu: true });
  const tam = (w, h, d) => e.tam(w, h, justa(w, h, d)); tam(ancho, alto, dpr); await e.calienta();
  return { tam, pinta: (s, dt, cam) => e.pinta(Math.min(s, e.R.DURA - 0.01), cam), fuera: () => e.fuera(), espera: () => e.Rr.backend.device?.queue.onSubmittedWorkDone() };
}

async function todos(lienzo, { ancho, alto, dpr }) {
  const [{ crea }, { ESCENAS }] = await Promise.all([import('../../dragon/three/hecho.js'), import('../../dragon/three/hecho/escenas.js')]);
  const base = '/animations/dragon/three/hecho/valle/', { plano, opciones } = await ESCENAS.todos(base, FIGURAS);
  const e = await crea({ canvas: lienzo, base, plano, dragon: `${base}dragon.glb`, opciones: { ...opciones, tiempos: false, escala: 0.6 } });
  const tam = (w, h, d) => e.tam(w, h, justa(w, h, d)); tam(ancho, alto, dpr); await e.calienta();
  return { tam, pinta: (s, dt) => e.cuadro(Math.min(s, 6.95), dt), fuera: () => e.fuera() };
}

async function lucas(lienzo, { ancho, alto, dpr }) {
  const { crea } = await import('../orbita/escena-three.js'), e = await crea({ canvas: lienzo });
  const tam = (w, h, d) => e.tam(w, h, justa(w, h, d)); tam(ancho, alto, dpr); await e.calienta();
  return { tam, pinta: (s) => e.pinta(Math.min(s, 23.39)), fuera: () => e.fuera() };
}

async function jordi(lienzo, { ancho, alto, dpr }) {
  const { crea } = await import('../jordi/escena.js'), e = await crea({ lienzo });
  const tam = (w, h, d) => e.tam(w, h, justa(w, h, d)); tam(ancho, alto, dpr);
  return { tam, pinta: (s) => e.pinta(s), fuera() { e.fuera(); e.R.forceContextLoss(); } };
}

export const ESCENAS = { alvaro, todos, lucas, jordi };

export const aparte = (nombre) => (lienzo, { ancho, alto, dpr }) => new Promise((bien, mal) => {
  const o = new Worker(new URL('./otros.obrero.js', import.meta.url), { type: 'module' }); let fallo = null; const cae = (m) => { fallo = new Error(m); mal(fallo); };
  const e = {
    tam: (...tam) => o.postMessage({ tam }), pinta(s, dt, cam) { if (fallo) throw fallo; o.postMessage({ pinta: [s, dt, cam] }); },
    fuera() { o.postMessage({ fuera: true }); setTimeout(() => o.terminate(), 3000); },
  };
  o.onmessage = ({ data: d }) => { if (d.listo) bien(e); else if (d.error) cae(d.error); }; o.onerror = (x) => cae(x.message || 'no arranca su hilo');
  const fuera = lienzo.transferControlToOffscreen(); fuera.width = ancho; fuera.height = alto; o.postMessage({ monta: nombre, archivos: [...privados('cartas/'), ...(nombre==='jordi' ? privados('jordi/') : [])], lienzo: fuera, ancho, alto, dpr }, [fuera]);
});

// Este va en el hilo de la página: es un dibujo
export const grupo = async (lienzo, m) => (await import('../grupo/grupo.js')).grupo(lienzo, m);
