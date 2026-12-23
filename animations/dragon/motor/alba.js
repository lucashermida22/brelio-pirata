// Plano: el valle al amanecer. La cascada, quieta, y por detrás del agua sube la sombra de un dragón.
import { cascada } from './cascada.js';
import { PINTADO, POSE } from './escena.wgsl.js';

const MANCHA = POSE + /* wgsl */`
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let e = Vs[i]; let p = aplica(matriz(e, M.pose.x), vec4f(e.p, 1.)); var s = M.vp * vec4f(M.boca.xyz + (p - M.boca.xyz) * 1.55, 1.);      // lo que cabe en el ancho del agua: cortado no se lee
  s.z = .5 * s.w; return s; }
@fragment fn fs() -> @location(0) vec4f { return vec4f(1.); }`;
// Lo que se ve a través del agua: la silueta con el borde blando, movida por lo que cae y rota por los hilos más blancos
const VELADA = PINTADO + /* wgsl */`
@group(2) @binding(0) var tM: texture_2d<f32>; @group(2) @binding(1) var<uniform> C: vec4f;      // C: cuánto se nota, z de la cortina, su centro en x
fn h2(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn n2(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2f(1., 0.)), u.x), mix(h2(i + vec2f(0., 1.)), h2(i + vec2f(1., 1.)), u.x), u.y); }
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return vec4f(q * 2. - 1., 0., 1.); }
@fragment fn fs(@builtin(position) s: vec4f) -> Sale {
  if (C.x <= 0.) { discard; } let uv = s.xy * M.tam.zw; let e = vec2f(uv.x * 2. - 1., 1. - uv.y * 2.); let d = M.f.xyz + M.r.xyz * e.x * M.r.w + M.u.xyz * e.y * M.u.w; let k = (C.y - M.cam.z) / d.z; let p = M.cam.xyz + d * k;
  let en = smoothstep(13.5, 11.5, abs(p.x - C.z)); if (en <= 0. || lejos(textureLoad(tPro, vec2i(s.xy), 0)) < k - 9.) { discard; }
  let y = p.y + M.t.y * 17.; let hilo = n2(vec2f(p.x * 1.7, y * .16)) * .6 + n2(vec2f(p.x * 4.3 + 9., y * .3)) * .4; let mueve = vec2f(n2(vec2f(p.x * .5, y * .21)) - .5, n2(vec2f(p.x * .6 + 40., y * .17)) - .5) * vec2f(.006, .014);
  var m = 0.; var w = 0.; let ra = vec2f(M.tam.y / M.tam.x, 1.); for (var i = 0; i < 24; i++) { let a = f32(i) * 2.39996; let r = sqrt((f32(i) + .5) / 24.); let g = exp(-r * r * 1.6); m += textureSampleLevel(tM, sFij, uv + mueve + vec2f(cos(a), sin(a)) * r * .0045 * ra, 0.).r * g; w += g; }
  let o = sat(m / w) * C.x * en * mix(1., .68, smoothstep(.45, .8, hilo)); return Sale(vec4f(vec3f(.010, .014, .020) * o, o), vec4f(0.));
}`;

async function silueta(k) {
  const { G, L0, Lpin, Lpose, gPose, dr, plano, forma, grupo, bufer, capa, pinta, modulo, comun } = k, X = GPUTextureUsage, L = forma('t b', 2), u = bufer(new Float32Array(4), GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST), ib = bufer(dr.ib, GPUBufferUsage.INDEX), m = modulo(comun + MANCHA, 'silueta');
  const [pM, pV] = await Promise.all([G.createRenderPipelineAsync({ layout: capa(L0, Lpose), vertex: { module: m }, fragment: { module: m, targets: [{ format: 'r8unorm' }] } }), pinta(VELADA, capa(L0, Lpin, L), { n: 'silueta tras el agua', mezcla: 1 })]);
  let t = null, g = null, cuanto = 0; const cv = plano.silueta, da = (s) => { const i = cv.findIndex((q) => q[0] > s); if (i < 0) return cv[cv.length - 1][1]; if (!i) return cv[0][1]; const [a, b] = [cv[i - 1], cv[i]], x = (s - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * x * x * (3 - 2 * x); };
  return {
    prepara(f) { cuanto = da(f.t); f.boca = [...k.enT(plano.dragon.pos, f.t), 0]; G.queue.writeBuffer(u, 0, new Float32Array([cuanto * (k.ajustes.silueta ?? 0.9), -427, -17.7, 0])); },
    medio(e, f) {
      if (!cuanto) return; const w = f.w >> 1, h = f.h >> 1; if (!t || t.width !== w || t.height !== h) { t?.destroy(); t = G.createTexture({ size: [w, h], format: 'r8unorm', usage: X.RENDER_ATTACHMENT | X.TEXTURE_BINDING }); g = grupo(L, [t, u]); }
      const q = e.beginRenderPass({ colorAttachments: [{ view: t.createView(), loadOp: 'clear', storeOp: 'store' }] }); q.setPipeline(pM); q.setBindGroup(0, f.g0); q.setBindGroup(1, gPose); q.setIndexBuffer(ib, 'uint32'); q.drawIndexed(dr.ib.length); q.end();
    },
    agua(q) { if (!cuanto || !g) return; q.setPipeline(pV); q.setBindGroup(2, g); q.draw(3); },
    fuera() { t?.destroy(); },
  };
}

// La misma cortina de puntos, antes de que nadie la rompa: el agua va a su propio ritmo y nunca llega a ese segundo
const agua = async () => { const { crea } = await import('./agua.js'); return { crea: async (k) => { const p = await crea(k); return { ...p, medio: (e, f) => p.medio(e, Object.create(f, { t: { value: f.ta } })) }; } }; };

const aire = async () => { const { crea } = await import('../../../motor/webgpu/particulas/index.js'); return { crea: (k) => crea(k, { suelo: k.va, lista: [{ tipo: 'polvo' }] }) }; };

export const alba = (base) => cascada(base, { id: 'alba', carpeta: 'alba/', propios: ['plano.json', 'valle.pack', 'acantilados.pack', 'plantas.pack'], prepara: null, oculto: true, diafragma: [[0, 1.25], [5, 1.25]], piezas: [() => import('./plantas.js'), agua, aire, async () => ({ crea: silueta })] });
