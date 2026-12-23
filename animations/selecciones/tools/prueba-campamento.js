// Banco del campamento de «No vendemos galletas». --t va en segundos del especial (45 a 58)
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-campamento.js --fn campamento --t 47.4,53.4 --size 960x540 --n 3 --out /tmp/c.jpg
// --opts '{"pos":[a,y,b],"mira":[a,y,b],"fov":30}' pone la cámara a mano, en metros del campamento · {"gente":1} mete a Ana de pie, para la escala
import { buildPilar } from '../ana/pilar.js';
import { buildCampamento } from '../galletas/campamento.js';
import { cargaScout } from '../galletas/scout.js';
export async function campamento(E, o = {}) {
  const [Pi, T] = await Promise.all([buildPilar(E), cargaScout(E)]), C = await buildCampamento(E, { Pi, scout: T }), L = Pi.look, root = E.group(); root.add(Pi.root, C.root); E.scene.add(root); E.lights = L.lights; E.points = [...L.points, ...C.luces]; E.halos = L.halos; E.ambient = L.ambient; E.envSpec = L.envSpec; E.envDiff = L.envDiff; Object.assign(E.fog, L.fog); E.clear = L.clear; Object.assign(E.post, L.post); E.shadowFocus = L.shadowFocus;
  let ana = null; if (o.gente) { const { buildPrologo } = await import('../ana/prologo.js'); ana = await buildPrologo(E, { url: (f) => '/media/' + f, scout: T }); root.add(ana.root); }
  if (o.cuenta) { const v = (n, d) => { const g = n.geo; if (g) console.log(`${d}${n.mat?.name || 'pack'}: ${Math.round((g.count ?? g.n ?? 0) / 3) * Math.max(1, n.count || 1)}`); n.children?.forEach((c) => v(c, d + ' ')); }; v(C.root, ''); }
  let foto = false; const still = E.still, frame = E.frame;
  const pon = (t) => { if (!foto) { foto = true; C.root.visible = false; if (ana) ana.root.visible = false; Pi.apunta(...Pi.spots.oro.pos, 17); E.setEnv('studio'); E.captureEnv(C.mundo([0, 2.2, 5.5]), 'pilar'); E.setEnv('pilar'); C.root.visible = true; if (ana) ana.root.visible = true; } C.pon(t); Object.assign(E.cam, C.camara(t)); if (ana) { const s = t < 51 ? C.sitios.portada.ana : C.sitios.mochila.ana; ana.root.pos = s.pos; ana.root.rot = [0, s.yaw, 0]; ana.root.dirty = true; ana.calma(t); } if (o.pos) { E.cam.pos = C.mundo(o.pos); E.cam.target = C.mundo(o.mira); E.cam.fov = o.fov || 40; E.cam.focus = E.cam.aperture = 0; } };
  E.still = (t, q) => { pon(t); still(t, q); }; E.frame = (t) => { pon(t); frame(t); }; return { root, update() {} };
}
