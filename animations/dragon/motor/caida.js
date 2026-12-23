// Plano: el dragón cae, el tiempo se para y de una chispa sale una esfera de tinta que lo dibuja todo. Muerde la chispa y vuelve lo real.
import { cascada } from './cascada.js';
import { PINTADO } from './escena.wgsl.js';

const PARA = 1.2, SIGUE = 5.8, MUERDE = 5.93;

/** Lo que el plano no trae escrito: el tiempo parado, por dónde va la chispa y los cambios de estilo. La cámara, en tools/caida_camara.py. */
export function guion(plano, dr) {
  const nf = plano.dragon.pos.length, F = new Float32Array(dr.vb); let morro = 0; for (let i = 1; i < dr.nv; i++) if (F[i * 16 + 2] > F[morro * 16 + 2]) morro = i;      // el dragón mira a +z
  const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  plano.ritmo = Array.from({ length: nf }, (_, i) => { const t = i / plano.fps; return 1 - suave(PARA - 0.12, PARA + 0.12, t) + suave(SIGUE - 0.03, SIGUE + 0.03, t); });
  plano.chispa ??= Array.from({ length: nf }, (_, i) => {      // 3 m por delante del morro; al morder, dentro
    const [x, y, z, w] = plano.dragon.quat[i], m = dr.pose(morro, i), va = 3 * (1 - suave(SIGUE, MUERDE, i / plano.fps)) + 0.1; return [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)].map((d, k) => m[k] + d * va);
  });
  plano.estilos = [
    { t: PARA, todo: 'jojo', paleta: 0, rayas: 0.5, letras: 1, frente: 'onda', centro: (t) => plano.chispa[Math.round(t * plano.fps)], radio: 60, dura: 1.5 },
    { t: 3.5, paleta: 2 }, { t: 4.4, paleta: 1 }, { t: 5.2, paleta: 0, rayas: 0.95 }, { t: SIGUE, todo: 'foto' },
  ];
}

// La chispa: un punto de oro que deslumbra, con cuatro puntas
const CHISPA = PINTADO + /* wgsl */`
struct Ch { a: vec4f, b: vec4f }; @group(2) @binding(0) var<uniform> C: Ch;      // dónde está y cuánto brilla; dónde estaba y segundo
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f, @location(1) z: f32 };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let p = C.a.xyz + (normalize(M.r.xyz) * q.x + normalize(M.u.xyz) * q.y) * 1.9; return V(M.vp * vec4f(p, 1.), q, dot(p - M.cam.xyz, M.f.xyz)); }
@fragment fn fs(v: V) -> Sale {
  let fr = lejos(textureLoad(tPro, vec2i(v.s.xy), 0)); if (fr < v.z - .3) { discard; } let l = length(v.q); let te = .85 + .15 * sin(C.b.w * 31.) * sin(C.b.w * 17.);
  let nu = smoothstep(.095, .06, l); let pu = exp(-abs(v.q.x) * 60. - abs(v.q.y) * 4.5) + exp(-abs(v.q.y) * 60. - abs(v.q.x) * 4.5); let ha = exp(-l * 8.) * .55; let bo = sat((1. - l) * 4.);
  if (estiloDe(2., C.a.xyz, v.s.xy * M.tam.zw).e > 0) {      // dibujada: una estrella plana con su contorno, que salta a 12 por segundo
    let gi = floor(C.b.w * 12.) * .4; let q = mat2x2f(cos(gi), sin(gi), -sin(gi), cos(gi)) * v.q; let e = pow(pow(abs(q.x), .62) + pow(abs(q.y), .62), 1.61) / .62; if (e > 1.) { discard; }
    let d = select(select(vec3f(1., .62, .05), vec3f(1., .97, .8), e < .42), vec3f(.02, .005, .03), e > .78); return Sale(vec4f(d / Es.mas.y, 1.), vec4f(vel(C.a.xyz, C.b.xyz), 2., 1.)); }
  let c = (vec3f(1., .86, .55) * nu * 60. + vec3f(1., .62, .18) * (pu * 10. + ha * 7.) * bo) * C.a.w * te; return Sale(vec4f(c, nu * C.a.w), vec4f(vel(C.a.xyz, C.b.xyz) * nu, 0., nu * C.a.w));
}`;
async function chispa(k) {
  const { G, plano, enT, forma, grupo, bufer, pinta, capa, L0, Lpin } = k, L = forma('b', 3), u = bufer(new Float32Array(8), GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST), g = grupo(L, [u]), p = await pinta(CHISPA, capa(L0, Lpin, L), { n: 'chispa', tira: 1, mezcla: 1 });
  let hay = 0; const D = new Float32Array(8);
  return {
    prepara(f) { hay = f.t < MUERDE ? 1 : 0; D.set([...enT(plano.chispa, f.t), hay, ...enT(plano.chispa, f.tAnt), f.t]); G.queue.writeBuffer(u, 0, D); },
    agua(q) { if (!hay) return; q.setPipeline(p); q.setBindGroup(2, g); q.draw(4); },
  };
}

// La cortina de puntos, en el segundo del agua: se para con el tiempo y nunca llega al momento en que el otro plano la rompe
const agua = async () => { const { crea } = await import('./agua.js'); return { crea: async (k) => { const p = await crea(k); return { ...p, medio: (e, f) => p.medio(e, Object.create(f, { t: { value: f.ta } })) }; } }; };

export const caida = (base) => cascada(base, {
  id: 'caida', carpeta: 'caida/', diafragma: [[0, 0.7], [1.3, 0.7], [2.7, 1.1], [5.79, 1.1], [5.8, 0.7], [7, 0.7]],
  piezas: [() => import('./plantas.js'), async () => ({ crea: chispa }), agua],
});
