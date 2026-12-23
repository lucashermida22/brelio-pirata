// Página de prueba: los amigos y el dragón sobre un suelo liso, para mirar la actuación sin esperar al escenario.
//   ?t=5.3 congela un segundo · ?solo=mati,lucas · ?sindragon · ?libre=x,y,z,mx,my,mz,fov pone la cámara
import { crea } from '../../../../motor/webgpu/index.js';
import { compas } from '../../../../motor/webgpu/compas.js';
import { dragon } from '../../../dragon/motor/carga.js';
import { creaDragon } from '../../../dragon/motor/dragon.js';
import { leeAmigos, creaAmigos, camara, planoDragon, DUR, CIRCULOS } from './index.js';

const q = new URLSearchParams(location.search), d = document.querySelector('#d'), c = document.querySelector('#c'), S = [0.55, 0.285, -0.82], l = Math.hypot(...S), L = S.map((x) => x / l), X = [L[2] / Math.hypot(L[0], L[2]), 0, -L[0] / Math.hypot(L[0], L[2])], Y = [L[1] * X[2] - L[2] * X[1], L[2] * X[0] - L[0] * X[2], L[0] * X[1] - L[1] * X[0]];
const COMUN = /* wgsl */`fn aire(p: vec3f) -> vec2f { return vec2f(1., 0.); }
fn cielito(d: vec3f) -> vec3f { let y = max(d.y, 0.); return mix(vec3f(.95, .62, .34), vec3f(.20, .34, .58), sqrt(y)) + vec3f(1.2, .6, .2) * pow(sat(dot(d, normalize(vec3f(${S})))), 12.); }\n`;
const AMBIENTE = /* wgsl */`fn ambiente(p: vec3f, N: vec3f) -> vec3f { return mix(vec3f(.62, .42, .26), vec3f(.62, .64, .72), N.y * .5 + .5) * 1.1; }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return select(vec3f(.5, .33, .2), cielito(d), d.y > 0.); }\n`;
const SUELO = /* wgsl */`struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { var v: V; let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; v.s = vec4f(p, 0., 1.); v.q = p; return v; }
struct O { @location(0) c: vec4f, @location(1) m: vec4f, @builtin(frag_depth) z: f32 };
@fragment fn fs(v: V) -> O { let d = M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w; var o: O; if (d.y > -.0005) { o.c = vec4f(cielito(normalize(d)), 1.); o.m = vec4f(0., 0., 0., 1.); o.z = 0.000001; return o; }
  let p = M.cam.xyz - d * M.cam.y / d.y; let g = grano(v.s.xy); let n = textureSampleLevel(tRui, sRep, vec3f(p.xz / 9., .3), 0.).b * .5 + textureSampleLevel(tRui, sRep, vec3f(p.xz / 1.3, .6), 0.).g * .5; var a = vec3f(.52, .36, .22) * (.75 + n * .5); var s = 0.;
  ${CIRCULOS.map(([x, , z]) => `s = max(s, smoothstep(.07, .02, abs(length(p.xz - vec2f(${x.toFixed(2)}, ${z.toFixed(2)})) - .8)));`).join(' ')} a = mix(a, vec3f(.95, .8, .5), s);
  let c = a * (vec3f(.6, .62, .7) + ESOL * M.sol.y * solDragon(p + vec3f(0., .03, 0.), .0012, g, .0012)); let q = M.vpN * vec4f(p, 1.); o.c = vec4f(mix(c, cielito(normalize(d * vec3f(1., 0., 1.))), 1. - exp(-length(p - M.cam.xyz) * .004)), 1.); o.m = vec4f(vel(p, p), 0., 1.); let e = M.vp * vec4f(p, 1.); o.z = e.z / e.w; return o; }`;

const zona = { id: 'prueba-amigos', base: location.href, async carga({ baja }) {
  const n = Math.round(DUR * 30) + 2, plano = { fps: 30, dur: DUR, ...planoDragon(), camara: { pos: Array.from({ length: n }, (_, i) => camara(i / 30).pos), target: Array.from({ length: n }, (_, i) => camara(i / 30).target), fov: Array(n).fill(40) } };
  const [gente, dr] = await Promise.all([leeAmigos({ cuenta: baja.cuenta, solo: q.get('solo')?.split(',') }), q.has('sindragon') ? null : dragon('/animations/dragon/assets/dragon.glb', plano, baja.cuenta)]);
  return { plano, gente, dr, sinSol: true, comun: COMUN, solar: { X, Y, L, x: [-60, 60], y: [-60, 60], z: [-80, 80] }, esol: [3.4, 2.3, 1.35], lejos: 900, diafragma: [[0, 0.9], [DUR, 0.9]] };
}, async monta(k) {
  const { G, datos: { gente, dr }, L0, capa, pinta } = k; { const e = G.createCommandEncoder(); e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: k.tSol.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } }).end(); G.queue.submit([e.finish()]); }
  const p = await pinta(SUELO, capa(L0), { n: 'suelo', pro: 'si' }), foco = { prepara(f) { f.foco = f.t < 32.8 ? { pos: [-4, 3, 4], radio: 20, fondo: 32 } : { pos: [7.2, 3, 3], radio: 20, fondo: 32 }; } };
  return [dr && await creaDragon(k, dr, { ambiente: AMBIENTE }), foco, { opaco(s) { s.setPipeline(p); s.draw(3); } }, ...await creaAmigos(k, gente, { ambiente: AMBIENTE, sol: 1, luces: { color: [0, 0, 0], sitios: [[0, 9, 9, 1], [0, 9, 9, 1], [0, 9, 9, 1], [0, 9, 9, 1]] } })];
} };
const lib = q.get('libre')?.split(',').map(Number), cam = (t) => (window.LIBRE || lib ? (([a, b, c2, x, y, z, fov = 40]) => ({ pos: [a, b, c2], target: [x, y, z], fov, near: 0.2, far: 3000 }))(window.LIBRE || lib) : camara(t));
try {
  const m = await crea({ canvas: c, zona, avisa: (x) => { d.textContent = x; }, escala: +q.get('escala') || 0, ajustes: q.has('ligera') ? { sombra: 512, sombraCriatura: 1024, bruma: [32, 16], textura: 512 } : {} }), pon = () => m.tam(innerWidth, innerHeight, +q.get('dpr') || Math.min(devicePixelRatio, 2)); pon(); addEventListener('resize', pon);
  window.m = m; window.paso = async (t, n = 1) => { for (let i = 0; i < n; i++) { while (m.cuadro(t, 1 / 60, cam(t)) === false) await new Promise((r) => setTimeout(r, 20)); } }; window.listo = true;
  if (!q.has('para')) { const toca = compas(), fijo = q.get('t'); let t0 = 0, s = 0; requestAnimationFrame(function gira(a) { requestAnimationFrame(gira); if (!toca(a)) return; t0 ||= a; const t = fijo ? +fijo : (a - t0) / 1000 % (DUR + 0.6); m.cuadro(Math.min(t, DUR), 1 / 60, cam(Math.min(t, DUR))); if (++s % 30 === 0) d.textContent = `${t.toFixed(1)} s`; }); }
} catch (e) { d.textContent = e.message; window.mal = String(e.stack || e); console.error(e); }
