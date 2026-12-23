// Cambio de estilo en tiempo real: de foto a dibujo, entero o por partes. Contrato en docs/MOTOR-WEBGPU.md, "Estilos".
// El plano lo lleva escrito (plano.estilos) y sale del segundo t; a mano, m.estilo({ mundo, dragon, frente, dura, ... }).
import { v } from './mates.js';

export const NOMBRES = ['foto', 'anime', 'jojo', 'manga', 'grabado', 'cubos'];
const FRENTES = { corte: 0, onda: 1, cortina: 2 }, FOTO = { mundo: 'foto', dragon: 'foto', agua: 'foto', paleta: 0, rayas: 0, letras: 0 };
const num = (e) => { const i = NOMBRES.indexOf(e); if (i < 0) throw new Error(`Estilo desconocido: ${e}. Hay: ${NOMBRES.join(', ')}`); return i; };
// lo que no se dice se hereda del cambio anterior; el lago, si no se dice, va con el mundo
const sigue = (a, k) => { const n = { ...a, ...k }; if (k.todo) n.mundo = n.dragon = n.agua = k.todo; else if (k.mundo && !k.agua) n.agua = k.mundo; for (const c of ['mundo', 'dragon', 'agua']) num(n[c]); return n; };
const suave = (x) => x * x * (3 - 2 * x);

// ゴ, la letra que retumba: dibujada aquí, sin tipografía. Rojo, relleno; verde, borde.
function letra() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const trazos = [[[34, 72], [186, 54], [178, 210], [146, 214], [150, 96], [40, 108]], [[24, 186], [196, 172], [204, 206], [30, 222]], [[186, 22], [204, 16], [216, 52], [200, 58]], [[216, 12], [234, 6], [246, 42], [230, 48]]];
  const pinta = (g, color) => { x.lineJoin = 'miter'; x.miterLimit = 3; x.fillStyle = x.strokeStyle = color; x.lineWidth = g; for (const t of trazos) { x.beginPath(); t.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.closePath(); x.fill(); if (g) x.stroke(); } };
  pinta(18, '#0f0'); pinta(0, '#f00'); return c;
}

export function crea({ G, plano, enT, dr, nf }) {
  const D = new Float32Array(28), u = G.createBuffer({ size: D.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const X = GPUTextureUsage, tLet = G.createTexture({ size: [256, 256], format: 'rgba8unorm', usage: X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT });
  G.queue.copyExternalImageToTexture({ source: letra() }, { texture: tLet }, [256, 256]);
  let lista = []; const escribe = (l) => { let ant = FOTO; lista = [...l].sort((a, b) => a.t - b.t).map((k) => ({ t: k.t, de: ant, a: (ant = sigue(ant, k)), k })); }; escribe(plano.estilos || []);
  const punto = (c, t) => (Array.isArray(c) ? c : c?.piel >= 0 ? dr.pose(c.piel, Math.min(nf - 1.01, Math.max(0, t * plano.fps)) | 0) : enT(plano.dragon.pos, t));
  let mano = null;       // { de, a, k, x }: a mano manda el tiempo real, también en pausa
  const avance = (k, x) => k.avance ?? (k.dura > 0 ? Math.min(k.hasta ?? 1, x / k.dura) : 1);
  return {
    u, tLet, activo: false, dibujo: 0, linea: escribe,
    pon(k) { if (!k) { mano = null; return; } const de = mano ? (mano.p >= 0.5 ? mano.a : mano.de) : (this.actual || FOTO); mano = { de: k.de ? sigue(FOTO, k.de) : de, a: sigue({ ...de, zona: null }, k), k, x: 0, p: 0 }; },
    mueve(p) { if (mano) mano.k = { ...mano.k, avance: p }; },
    // devuelve si hay algo que dibujar; deja escrito el uniforme
    prepara(t, dt, cam, asp, expo) {
      let s = null; if (mano) { mano.x += dt; s = { ...mano, p: avance(mano.k, mano.x), t0: null }; mano.p = s.p; } else for (const q of lista) if (q.t <= t) s = { ...q, p: avance(q.k, t - q.t), t0: q.t };
      if (!s) { this.actual = FOTO; this.activo = false; this.dibujo = 0; D.fill(0); D[17] = -1; D[21] = expo; G.queue.writeBuffer(u, 0, D); return false; }
      const { de, a, k, p } = s; this.actual = p >= 0.5 ? a : de;
      const z = a.zona, cen = k.frente === 'onda' ? punto(k.centro, s.t0 ?? t) : [0, 0, 0], q = enT(plano.dragon.pos, t), r = v.menos(q, cam.pos), zz = Math.max(v.punto(r, cam.f), 1);
      const fx = v.punto(r, cam.r) / (zz * cam.tx) * 0.5 + 0.5, fy = 0.5 - v.punto(r, cam.u) / (zz * cam.ty) * 0.5, m = suave(p), en = (x) => (de[x] || 0) + ((a[x] || 0) - (de[x] || 0)) * m, zc = z ? punto(z.centro, t) : [0, 0, 0];
      D.set([num(de.mundo), num(a.mundo), num(de.dragon), num(a.dragon), num(de.agua), num(a.agua), p >= 0.5 ? a.paleta : de.paleta, en('rayas'),
        FRENTES[k.frente || 'corte'], p, k.angulo || 0, Math.floor((mano ? mano.x + t : t) * 12) % 997, ...cen, k.radio || 700, ...zc, z ? z.radio : 0, z ? num(z.estilo) : 0, expo, en('letras'), asp, Math.min(1.2, Math.max(-0.2, fx)), Math.min(1.2, Math.max(-0.2, fy)), Math.min(0.5, 7 / (zz * cam.ty) * 0.5), z && !z.todo ? 1 : 0]);
      G.queue.writeBuffer(u, 0, D);
      const foto = [de.mundo, de.dragon, de.agua].every((e) => e === 'foto'), hecho = [a.mundo, a.dragon, a.agua].every((e) => e === 'foto');
      this.activo = !!z || !((p <= 0 && foto) || (p >= 1 && hecho) || (foto && hecho)); this.dibujo = (de.mundo === 'foto' ? 0 : 1 - m) + (a.mundo === 'foto' ? 0 : m);
      return this.activo;
    },
    fuera() { u.destroy(); tLet.destroy(); },
  };
}
