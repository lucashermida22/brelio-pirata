// Escenas que no van en el motor común, sino en three.js: cada una con su lienzo. Todas dan lo mismo:
//   await ESCENAS.x(lienzo, { ancho, alto, dpr }) → { tam(w, h, dpr), pinta(s, dt), fuera() }, ya calentada y lista para salir
// Desde la película se usan con aparte(nombre): lo mismo, pero en otro hilo (otros.obrero.js), para que prepararlas no pare la imagen
const PUNTOS = 3.7e6;      // más puntos que estos no se notan en la tele y ahogan la gráfica
const justa = (w, h, dpr) => Math.min(dpr, Math.sqrt(PUNTOS / (w * h)));
const FIGURAS = '/media/convocados/figuras/';      // los amigos no van al repo: si faltan, la escena sale en negro

async function alvaro(lienzo, { ancho, alto, dpr }) {
  const { crea } = await import('../alvaro/three/escena.js'), e = await crea({ canvas: lienzo, webgpu: true });
  const tam = (w, h, d) => e.tam(w, h, justa(w, h, d)); tam(ancho, alto, dpr); await e.calienta();
  return { tam, pinta: (s, dt, cam) => e.pinta(Math.min(s, 8.99), cam), fuera: () => e.fuera(), espera: () => e.Rr.backend.device?.queue.onSubmittedWorkDone() };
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
  const tam = (w, h, d) => e.tam(w, h, justa(w, h, d)); tam(ancho, alto, dpr); for (const s of [0, 3, 8]) e.pinta(s);
  return { tam, pinta: (s) => e.pinta(s), fuera() { e.R.dispose(); e.R.forceContextLoss(); } };
}

export const ESCENAS = { alvaro, todos, lucas, jordi };

export const aparte = (nombre) => (lienzo, { ancho, alto, dpr }) => new Promise((bien, mal) => {
  const o = new Worker(new URL('./otros.obrero.js', import.meta.url), { type: 'module' }); let fallo = null; const cae = (m) => { fallo = new Error(m); mal(fallo); };
  const e = {
    tam: (...tam) => o.postMessage({ tam }), pinta(s, dt, cam) { if (fallo) throw fallo; o.postMessage({ pinta: [s, dt, cam] }); },
    fuera() { o.postMessage({ fuera: true }); setTimeout(() => o.terminate(), 3000); },
  };
  o.onmessage = ({ data: d }) => { if (d.listo) bien(e); else if (d.error) cae(d.error); }; o.onerror = (x) => cae(x.message || 'no arranca su hilo');
  const fuera = lienzo.transferControlToOffscreen(); fuera.width = ancho; fuera.height = alto; o.postMessage({ monta: nombre, lienzo: fuera, ancho, alto, dpr }, [fuera]);
});

// Estas dos van en el hilo de la página: el grupo es un dibujo, y el juego cutre necesita al lado la cascada del motor común, que se la presta el director
export const grupo = async (lienzo, m) => (await import('./grupo.js')).grupo(lienzo, m);
// Es la misma escena para el principio y para el final («se ha desconectado»): sus segundos, desde FINAL
export const FINAL = 100;
export const cutre = async (lienzo, m) => {
  const { crea } = await import('../cambio/cambio.js'); let toca = 'arenita'; const e = await crea({ canvas: lienzo, ancho: m.ancho, alto: m.alto, dpr: m.dpr, guion: toca, real: m.presta('cascada') });
  return { tam: e.tam, fuera: e.fuera, pinta(s, dt) { const va = s < FINAL ? 'arenita' : 'desconectado'; if (va !== toca) { toca = va; e.guion(va); } e.pinta(s < FINAL ? s : s - FINAL, dt); } };
};
