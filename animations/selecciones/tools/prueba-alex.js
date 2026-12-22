// Pruebas de la escena «alex» con shot.mjs: --mod tools/prueba-alex.js --fn film --t 1,5,9 (con --opts '{"free":1}' manda --cam)
import { crear } from '../alex/alex.js';
export async function film(E, o = {}) {
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; const g = cv.getContext('2d');
  const campo = (g, w, h, k) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0a1230'); s.addColorStop(.4, '#24407a'); s.addColorStop(.41, '#1c6b2c'); s.addColorStop(1, '#2f9a3d'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffffcc'; g.lineWidth = w / 200; g.beginPath(); g.moveTo(0, h * .62); g.lineTo(w, h * .62); g.stroke(); g.beginPath(); g.ellipse(w / 2, h * .62, w * .16, h * .09, 0, 0, 7); g.stroke(); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#d21f2b' : '#f4c430'; g.fillRect(w * (.12 + i * .09 + .02 * Math.sin(k + i)), h * (.5 + .16 * Math.sin(i * 2.3)), w * .018, h * .09); } g.fillStyle = '#fff'; g.beginPath(); g.arc(w * (.3 + .04 * k), h * .7, w * .008, 0, 7); g.fill(); };
  campo(g, 1280, 720, 0); let foto = () => null; if (o.foto) { const im = new Image(); im.src = o.foto; await im.decode(); foto = () => im; }
  const tele = ({ n = 16, w = 256, h = 144, cols = 4 } = {}) => { const c = document.createElement('canvas'); c.width = w * cols; c.height = h * Math.ceil(n / cols); const x = c.getContext('2d'); for (let i = 0; i < n; i++) { x.save(); x.translate((i % cols) * w, Math.floor(i / cols) * h); x.beginPath(); x.rect(0, 0, w, h); x.clip(); campo(x, w, h, i); x.restore(); } return c; };
  const D = await crear({ E, t: 5, canvas: cv, tele, foto, people: [], equipos: [], ctx: { url: (k) => '/media/' + k }, M: { frame() {} } }); E.scene.add(D.root); D.entra(5, 'alex');
  return { update(t, dt) { D.paso(t, dt, 5); if (!o.free) Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0, up: [0, 1, 0] }, D.camara(t, 5)); } };
}
