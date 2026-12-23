// Cambio de estilo en tiempo real: de foto a dibujo, entero o por partes. Contrato en docs/MOTOR-WEBGPU.md, "Estilos".
// El plano lo lleva escrito (plano.estilos) y sale del segundo t; a mano, m.estilo({ mundo, criatura, frente, dura, ... }); 'dragon' vale por 'criatura'.
import { v } from '../mates.js';
import { COMUN } from '../comun.wgsl.js';
import { BASE_REVELA } from '../acabado.wgsl.js';
import { ESTILO, TINTA, PINCEL, REVELA_E } from './estilo.wgsl.js';

export const NOMBRES = ['foto', 'anime', 'jojo', 'manga', 'grabado', 'cubos', 'neon'];
const FRENTES = { corte: 0, onda: 1, cortina: 2 }, FOTO = { mundo: 'foto', dragon: 'foto', agua: 'foto', paleta: 0, rayas: 0, letras: 0 };
// Paletas propias del JoJo: [mundo cálido, mundo frío, dragón cálido, dragón frío] × [sombra, medio, luz]
const PALETAS = [
  [[0.16, 0.03, 0.30], [0.62, 0.12, 0.50], [1, 0.80, 0.16], [0.10, 0.05, 0.34], [0.30, 0.22, 0.72], [1, 0.93, 0.62], [0.45, 0.02, 0.20], [1, 0.27, 0.30], [1, 0.78, 0.30], [0.02, 0.13, 0.24], [0.05, 0.58, 0.55], [0.62, 1, 0.72]],
  [[0.02, 0.16, 0.22], [0.05, 0.52, 0.50], [0.98, 0.62, 0.70], [0.04, 0.10, 0.28], [0.13, 0.42, 0.70], [0.99, 0.86, 0.86], [0.30, 0.05, 0.38], [0.72, 0.24, 0.80], [1, 0.72, 0.92], [0.30, 0.06, 0.04], [0.98, 0.50, 0.10], [1, 0.94, 0.42]],
  [[0.24, 0.02, 0.06], [0.86, 0.14, 0.12], [1, 0.66, 0.20], [0.20, 0.02, 0.12], [0.70, 0.10, 0.26], [1, 0.86, 0.52], [0.05, 0.12, 0.34], [0.18, 0.48, 0.92], [0.70, 0.95, 1], [0.12, 0.05, 0.26], [0.46, 0.30, 0.82], [0.92, 0.86, 1]],
].map((p) => p.flatMap((c) => [...c, 0]));
const num = (e) => { const i = NOMBRES.indexOf(e); if (i < 0) throw new Error(`Estilo desconocido: ${e}. Hay: ${NOMBRES.join(', ')}`); return i; };
// lo que no se dice se hereda del cambio anterior; el lago, si no se dice, va con el mundo
const sigue = (a, { criatura, ...k }) => { if (criatura) k.dragon = criatura; const n = { ...a, ...k }; if (k.todo) n.mundo = n.dragon = n.agua = k.todo; else if (k.mundo && !k.agua) n.agua = k.mundo; for (const c of ['mundo', 'dragon', 'agua']) num(n[c]); if ((k.todo || k.mundo) && !k.franjas) n.franjas = null; n.franjas?.forEach(num); if (k.personajes) n.personajes = { ...a.personajes, ...k.personajes }; else if (k.todo) n.personajes = {}; Object.values(n.personajes || {}).forEach(num); return n; };
const suave = (x) => x * x * (3 - 2 * x);

// ゴ, la letra que retumba: dibujada aquí, sin tipografía. Rojo, relleno; verde, borde.
function letra() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const trazos = [[[34, 72], [186, 54], [178, 210], [146, 214], [150, 96], [40, 108]], [[24, 186], [196, 172], [204, 206], [30, 222]], [[186, 22], [204, 16], [216, 52], [200, 58]], [[216, 12], [234, 6], [246, 42], [230, 48]]];
  const pinta = (g, color) => { x.lineJoin = 'miter'; x.miterLimit = 3; x.fillStyle = x.strokeStyle = color; x.lineWidth = g; for (const t of trazos) { x.beginPath(); t.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.closePath(); x.fill(); if (g) x.stroke(); } };
  pinta(18, '#0f0'); pinta(0, '#f00'); return c;
}

export function creaEstilo({ G, L0, HDR, fin, modulo, forma, grupo, capa }) {
  const D = new Float32Array(96), u = G.createBuffer({ size: D.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const X = GPUTextureUsage, tLet = G.createTexture({ size: [256, 256], format: 'rgba8unorm', usage: X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT });
  G.queue.copyExternalImageToTexture({ source: letra() }, { texture: tLet }, [256, 256]);
  const Ltin = forma('t p t', 2), Lrev = forma('b t t t s p t t', 2), tubo = (code, l, format) => { const m = modulo(COMUN + ESTILO + code, 'estilo'); return G.createRenderPipelineAsync({ layout: capa(L0, l), vertex: { module: m }, fragment: { module: m, entryPoint: 'fs', targets: [{ format }] } }); };
  let pTin, pPin, pRev, gTin, gPin, gRev; const lista = Promise.all([tubo(TINTA, Ltin, HDR), tubo(PINCEL, Ltin, HDR), tubo(BASE_REVELA.replaceAll('@group(0)', '@group(1)') + REVELA_E, Lrev, fin)]).then((p) => { [pTin, pPin, pRev] = p; });
  lista.catch(() => {});      // quien espera a lista ya se entera

  let plan = [], actual = FOTO, mano = null;       // mano { de, a, k, x, p }: a mano manda el tiempo real, también en pausa
  const linea = (l = []) => { let ant = FOTO; mano = null; plan = [...l].sort((a, b) => a.t - b.t).map((k) => ({ t: k.t, de: ant, a: (ant = sigue(ant, k)), k })); };
  const avance = (k, x) => k.avance ?? (k.dura > 0 ? Math.min(k.hasta ?? 1, x / k.dura) : 1);
  const pasada = (e, vista, p, g0, g1, mas) => { const q = e.beginRenderPass({ colorAttachments: [{ view: vista.createView(), loadOp: 'clear', storeOp: 'store' }], ...mas }); q.setPipeline(p); q.setBindGroup(0, g0); q.setBindGroup(1, g1); q.draw(3); q.end(); };
  const yo = {
    u, lista, dibujo: 0, pincel: false, linea,      // pincel: si la pasada de pinceladas tiene algo que pintar
    pon(k) { if (!k) { mano = null; return; } const de = mano ? (mano.p >= 0.5 ? mano.a : mano.de) : actual; mano = { de: k.de ? sigue(FOTO, k.de) : de, a: sigue({ ...de, zona: null, franjas: null }, k), k, x: 0, p: 0 }; },
    mueve(p) { if (mano) mano.k = { ...mano.k, avance: p }; },
    ata({ col, tin, mov, pro, his, bri, uR, s, rap }) { gTin = grupo(Ltin, [col, pro, mov]); gPin = grupo(Ltin, [tin, pro, mov]); gRev = his.map((h) => grupo(Lrev, [uR, h, mov, bri, s, pro, rap, tLet])); },
    // f: el fotograma, con f.foco (la criatura) y f.luz ya puestos. Devuelve si hay algo que dibujar
    prepara(f) {
      const { t, dt, cam } = f, expo = f.luz.exposicion, asp = f.W / f.H, criatura = f.foco.pos;
      let s = null; if (mano) { mano.x += dt; mano.p = avance(mano.k, mano.x); s = mano; } else for (const q of plan) if (q.t <= t) s = { ...q, p: avance(q.k, t - q.t), t0: q.t };
      D.fill(0); D[17] = -1; D[21] = expo; D.fill(-1, 36);
      if (!s) { actual = FOTO; yo.dibujo = 0; G.queue.writeBuffer(u, 0, D); return false; }
      const { de, a, k, p } = s, punto = (c) => (Array.isArray(c) ? c : typeof c === 'function' ? c(s.t0 ?? t) : criatura); actual = p >= 0.5 ? a : de;
      const z = a.zona, cen = k.frente === 'onda' ? punto(k.centro) : [0, 0, 0], zc = z ? (typeof z.centro === 'function' ? z.centro(t) : punto(z.centro)) : [0, 0, 0];
      const rz = z ? (typeof z.radio === 'function' ? z.radio(t) : z.radio) : 0, r = v.menos(criatura, cam.pos), zz = Math.max(v.punto(r, cam.f), 1), fx = v.punto(r, cam.r) / (zz * cam.tx) * 0.5 + 0.5, fy = 0.5 - v.punto(r, cam.u) / (zz * cam.ty) * 0.5, m = suave(p), en = (x) => (de[x] || 0) + ((a[x] || 0) - (de[x] || 0)) * m, dentro = (x) => Math.min(1.2, Math.max(-0.2, x));
      const fr = a.franjas, b0 = de.franjas ? de.bordes : a.bordes;
      D.set([num(de.mundo), num(a.mundo), num(de.dragon), num(a.dragon), num(de.agua), num(a.agua), p >= 0.5 ? a.paleta : de.paleta, en('rayas'),
        fr ? 3 : FRENTES[k.frente || 'corte'], p, k.angulo || 0, Math.floor((mano ? mano.x + t : t) * 12) % 997, ...cen, k.radio || 700, ...zc, rz, z ? num(z.estilo) : 0, expo, en('letras'), asp,
        ...(fr ? [0, 1, 2, 3].map((i) => num(fr[Math.min(i, fr.length - 1)])) : [0, 0, 0, 0]), ...(fr ? [0, 1, 2].map((i) => { const x = a.bordes[i] ?? 1, y = b0[i] ?? 1; return y + (x - y) * m; }) : [0, 0, 0]), a.inclina || 0,
        dentro(fx), dentro(fy), Math.min(0.5, (0.41 * f.foco.radio) / (zz * cam.ty) * 0.5), z && !z.todo ? 1 : 0,
        ...Array.from({ length: 8 }, (_, i) => { const x = de.personajes?.[i], y = a.personajes?.[i]; return x || y ? num(x || de.dragon) * 8 + num(y || a.dragon) : -1; }), 0, 0, 0, 0, ...PALETAS[Math.round(p >= 0.5 ? a.paleta : de.paleta) % 3]]);
      const usa = [de, a].flatMap((x) => [...(x.franjas || []), x.mundo, x.dragon, x.agua, ...Object.values(x.personajes || {})]).concat(z ? z.estilo : []).map(num), suelo = [de, a].flatMap((x) => x.franjas || [x.mundo, x.agua]).concat(z ? z.estilo : []).map(num);
      D[44] = usa.includes(5) ? 1 : 0; yo.pincel = suelo.some((e) => e > 0 && e < 5);
      G.queue.writeBuffer(u, 0, D);
      const foto = (e) => (e.franjas || [e.mundo, e.dragon, e.agua, ...Object.values(e.personajes || {})]).every((x) => x === 'foto'), A = foto(de), F = foto(a);
      yo.dibujo = (A ? 0 : 1 - m) + (F ? 0 : m);
      return rz > 0 || !(F && (A || p >= 1 || !!fr)) && !(A && p <= 0 && !fr);
    },
    entinta: (e, sale, g0, mas) => pasada(e, sale, pTin, g0, gTin, mas),
    pinta: (e, sale, g0, mas) => pasada(e, sale, pPin, g0, gPin, mas),
    revela: (e, sale, g0, i, mas) => pasada(e, sale, pRev, g0, gRev[i], mas),
  };
  return yo;
}
