// Banco de las insignias de «No vendemos galletas». --t va en segundos desde que empieza el plano (0 a 5,15; más allá sigue la escena «mochila», con lo que va saliendo)
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-insignias.js --fn insignias --t 0,1.4,3.6 --size 960x540 --n 3 --out /tmp/i.jpg
// --opts '{"pos":[x,y,z],"mira":[x,y,z],"fov":30}' cámara a mano, en metros de la mochila · {"solo":1} sin Ana · {"todo":1} todas ya cosidas y sin aguja
import { buildJaca } from '../ana/jaca.js';
import { buildCampamento } from '../galletas/campamento.js';
import { buildInsignias } from '../galletas/insignias.js';
import { buildAna } from '../galletas/ana.js';
import { cargaScout } from '../galletas/scout.js';
import TIEMPOS from '../galletas/tiempos.json';
export async function insignias(E, o = {}) {
  const [Jc, T] = await Promise.all([buildJaca(E, { q: 1 }), cargaScout(E)]), K = await buildCampamento(E, { Jc, scout: T }), N = o.solo ? null : await buildAna(E, { url: (f) => '/media/' + f, T }), X = await buildInsignias(E, { K, scout: T, N }), L = K.look, root = E.group(); root.add(Jc.root, K.root, X.root); if (N) root.add(N.root); E.scene.add(root); E.lights = L.lights; E.points = [...L.points, ...K.luces, ...X.luces]; E.halos = L.halos; E.ambient = L.ambient; E.envSpec = L.envSpec; E.envDiff = L.envDiff; Object.assign(E.fog, L.fog); E.clear = L.clear; Object.assign(E.post, L.post); E.shadowFocus = L.shadowFocus; console.log('dura', X.DURA, 'golpes', X.GOLPES.map((v) => v.toFixed(3)).join(' '), 'agarra', X.AGARRA.toFixed(3), 'abre', X.ABRE.toFixed(3));
  let foto = false; const still = E.still, frame = E.frame, t0 = TIEMPOS.escenas.mochila[0] - X.DURA;
  const pon = (w) => { if (!foto) { foto = true; K.root.visible = false; Jc.update(0); K.camara(62); E.setEnv('studio'); E.captureEnv(K.mundo([0, 2.2, 5.5]), 'galletas-campamento'); E.setEnv('galletas-campamento'); K.root.visible = true; } Jc.update(t0 + w); K.pon(t0 + w); X.pon(w); Object.assign(E.cam, w > X.DURA ? K.camara(t0 + w) : X.camara(w)); if (o.todo) { X.pon(3.72); X.limpia(); } if (o.pos) { const m = K.trastos.mochila.pos, a = (p) => K.mundo([m[0] + p[0], m[1] + p[1], m[2] + p[2]]); E.cam.pos = a(o.pos); E.cam.target = a(o.mira); E.cam.fov = o.fov || 40; E.cam.focus = o.foco || 0; E.cam.aperture = o.foco ? .0016 : 0; E.cam.near = .02; } };
  E.still = (t, q) => { pon(t); still(t, q); }; E.frame = (t) => { pon(t); frame(t); }; return { root, update() {} };
}
