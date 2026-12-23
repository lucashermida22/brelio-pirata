// «Convocados»: el tráiler entero (98,5 s) corriendo en vivo, escena detrás de escena, con su sonido. Cómo está montado, en vivo/LEEME.md
export default {
  label: 'Convocados · La película',
  order: 101,
  needsWebGL: false, gl: true, three: false, webAudio: true,
  title: 'CONVOCADOS', winTitle: 'CONVOCADOS', sub: '', btn: 'Salir del cine',
  pops: [], hold: 6000,
  warm: () => import('./vivo/play.js'),
  async play(ctx) { return (await import('./vivo/play.js')).play(ctx); },
};
