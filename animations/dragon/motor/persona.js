// Pieza: una persona de cuerpo entero (los GLB de animations/convocados/personajes), con su clip, en cualquier zona.
//   const p = await leePersona(url, { pos: [x, y, z], giro, dur, clip: 'escena' });      // al cargar
//   await creaPersona(k, p, { ambiente, luces, pantalla })                                 // al montar
//     ambiente   WGSL con ambiente(p, N) y reflejo(p, d, rug, momento), el mismo que pide el dragón
//                y, si trae remata(p, N, Nlisa, V, color, sol, oclusión, piel), pinta con ella: así entra un dibujo
//     luces      { color: [r, g, b], sitios: [[x, y, z, fuerza], …] }: las cuatro que más cerca tiene. Reparten la luz cálida, no la suman
//     sol        1 si le da el sol de la zona: con su luz y su sombra, propia y ajena (0 si no se dice). La sombra cabe donde llegue f.foco
//     pantalla   { p: [x, y, z], n: [x, y, z], color }: lo que alumbra de verdad el portátil, en metros del mundo
//                o (t) => { p, n, color }, si se mueve
//   En leePersona, sitio: (t) => ({ pos, giro }) o null, si no está siempre en el mismo; cerca: el punto del que salen sus luces, si no es pos; mojado: (t) => 0 a 1; y hora: (t) => segundo del clip, y mueve: (de, t) => {…}, que retoca huesos: de('Head').rotation = […]
import { dragon as lee, enCorte } from './carga.js';
import { descanso } from '../../../motor/webgpu/descanso.js';
import { POSE, remate } from './escena.wgsl.js';

// pos y giro también pueden ir por fotogramas, y `plano` lleva lo que carga.js sabe retocar (hora, gesto, lleva, talla)
export async function leePersona(url, { pos, giro = 0, dur, clip = 'escena', fps = 30, plano = {}, hora, mueve, sitio, cerca, mojado }, cuenta) {
  const n = Math.round(dur * fps) + 2, anda = Array.isArray(pos[0]), g = (i) => (Array.isArray(giro) ? giro[i] : giro), { talla, ...mas } = plano, S = Array.from({ length: n }, (_, i) => sitio?.(i / fps) || { pos: anda ? pos[i] : pos, giro: g(i) });
  if (hora) mas.hora = hora; if (mueve) mas.mueve = mueve;
  return { ...(await lee(url, { ...mas, fps, clip, dragon: { talla, pos: anda && !sitio ? pos : S.map((s) => s.pos), quat: S.map(({ giro: a }) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)]) } }, cuenta)), fps, pos: cerca || (anda ? pos.at(-1) : pos), sitio, mojado };
}

const PERSONA = POSE.replaceAll('M.pose', 'Pe[0]') + /* wgsl */`
@group(1) @binding(2) var<storage, read> To: array<f32>; @group(1) @binding(3) var<uniform> Pe: array<vec4f, 9>;      // sombra de contacto por vértice; fotograma, anterior, huesos; color cálido; cuatro luces; pantalla: sitio, cara y color
@group(2) @binding(0) var pC: texture_2d<f32>; @group(2) @binding(1) var pN: texture_2d<f32>; @group(2) @binding(2) var pO: texture_2d<f32>; @group(2) @binding(3) var<uniform> Ma: array<vec4f, 2>;      // color, y si se moja; aspereza, metal, luz propia, piel
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec4f, @location(4) uv: vec2f, @location(5) o: f32, @location(6) k: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let e = Vs[i]; let m = matriz(e, Pe[0].x); var v: V; v.p = aplica(m, vec4f(e.p, 1.)); v.q = aplica(matriz(e, Pe[0].y), vec4f(e.p, 1.)); v.n = aplica(m, vec4f(e.n, 0.)); let pin = e.t.w > 1.5; v.k = select(vec3f(1.), e.t.xyz, pin); v.t = select(vec4f(aplica(m, vec4f(e.t.xyz, 0.)), e.t.w), vec4f(.8, .1, .6, 1.), pin); v.uv = vec2f(e.u, e.v); v.o = To[i]; v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let e = Vs[i]; return M.draVP * vec4f(aplica(matriz(e, Pe[0].x), vec4f(e.p, 1.)), 1.); }
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let tc = textureSampleBias(pC, sRep, v.uv, M.jit.z + select(MANO * .5, 0., Ma[1].w > 1.5)); let tn = textureSampleBias(pN, sRep, v.uv, M.jit.z).xyz * 2. - 1.; let to = textureSampleBias(pO, sRep, v.uv, M.jit.z); let g = grano(v.s.xy); if (tc.a < .35 + .3 * g) { discard; }
  var N0 = normalize(v.n); let T = normalize(v.t.xyz - N0 * dot(N0, v.t.xyz)); let B = cross(N0, T) * v.t.w; var N = normalize(T * tn.x + B * tn.y + N0 * max(tn.z, .2)); if (!cara) { N = -N; N0 = -N0; }
  let V0 = normalize(M.cam.xyz - v.p); let moja = Pe[1].w * Ma[0].w; let c = tc.rgb * Ma[0].rgb * v.k * (1. - .38 * moja); let rug = clamp(to.g * Ma[1].x * (1. - .68 * moja), .06, 1.); let met = Ma[1].y; let piel = Ma[1].w; let oc = v.o;
  let F0 = mix(vec3f(.04), c, met); let dif = c * (1. - met);
  // la luz cálida llega de los faroles que tiene cerca: se reparte según hacia dónde mira cada punto
  var a = .06; var b = .06; var e = vec3f(0.); for (var i = 2; i < 6; i++) { let d = Pe[i].xyz - v.p; let r2 = dot(d, d); let l = d / sqrt(r2); let w = Pe[i].w / (r2 + .3); a += w * mix(sat(dot(N, l)), sat((dot(N, l) + .35) / 1.35), piel); b += w * .45; e += brillo(N, V0, l, max(rug, .14), F0) * w; }
  let cal = Pe[1].rgb * aire(v.p + N0 * .4).y; var L = dif * oc * (ambiente(v.p, N) + cal * (min(a / b, 2.4) - 1.) * .85) + e / b * cal * .3 * oc;
  var sol = 0.; if (SOL > 0.) {      // la piel deja pasar algo de sol más allá del borde de la sombra propia
    let S = M.sol.xyz; let nl = dot(N, S); let so = SOL * solPared(v.p, N0, .001, g) * solDragon(v.p + N0 * .03 + S * .02, .0011, g, .0008); let pasa = mix(vec3f(sat(nl)), vec3f(sat((nl + .3) / 1.3), sat((nl + .12) / 1.12), sat((nl + .08) / 1.08)), piel);
    sol = so; L += ESOL * (dif * pasa + brillo(N, V0, S, max(rug, .16), F0) * step(0., dot(N0, S))) * so;
  }
  // pantalla encendida
  let d = Pe[6].xyz - v.p; let r2 = dot(d, d); let l = d / sqrt(r2); let w = sat(dot(-l, Pe[7].xyz)) / (r2 + .03); L += Pe[8].rgb * w * (dif * sat(dot(N, l)) + brillo(N, V0, l, max(rug, .2), F0)) * oc;
  let R = reflect(-V0, N); let F = fresnel(F0, sat(dot(N, V0))) * mix(pow(1. - rug, 1.5), 1., met); L += reflejo(v.p, R, rug, 0.) * F * oc;
  L += piel * dif * vec3f(1., .35, .2) * cal * pow(1. - sat(dot(N, V0)), 2.) * .25 * oc; L += tc.rgb * Ma[1].z;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); L = conBruma(L, v.s.xy * M.tam.zw, z); if (REMATA) { L = remata(v.p, N, N0, V0, c, sol, oc, piel); } return Sale(vec4f(L, 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

export async function creaPersona(k, pe, { ambiente, luces = { color: [0, 0, 0], sitios: [] }, pantalla, sol = 0 }) {
  const { G, forma, grupo, bufer, tex, pila, pinta, capa, L0 } = k, U = GPUBufferUsage, Lp = forma('r r r b', 3), Lm = forma('t t t b', 2), D = new Float32Array(36);
  let de = null; const alumbra = (p) => { if (p === de) return; de = p; luces.sitios.map((l) => [l, l[3] / (1 + (l[0] - p[0]) ** 2 + (l[1] - p[1]) ** 2 + (l[2] - p[2]) ** 2)]).sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([l], i) => D.set(l, 8 + i * 4)); };
  const enciende = (x) => D.set([...x.p, 0, ...x.n, 0, ...x.color, 0], 24), donde = (t) => (pe.sitio?.(t)?.base || pe.pos);
  D.set([0, 0, pe.nh, 0, ...luces.color, 0]); alumbra(pe.pos); if (pantalla && typeof pantalla !== 'function') enciende(pantalla);
  const bD = bufer(D, U.UNIFORM), gP = grupo(Lp, [bufer(new Float32Array(pe.vb), U.STORAGE), bufer(pe.H, U.STORAGE), bufer(pe.tono, U.STORAGE), bD]), bI = bufer(pe.ib, U.INDEX);
  const liso = (c) => { const t = tex(1, 1, 'rgba8unorm', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST); G.queue.writeTexture({ texture: t }, new Uint8Array(c), { bytesPerRow: 4 }, [1, 1]); return t; };
  const dibujo = ambiente.includes('fn remata(');      // al dibujar, la foto de la cara (piel 2) se queda como es
  const pausa = descanso(), partes = []; for (const p of pe.partes) { if (p.fotos.color || p.fotos.normal || p.fotos.orm) await pausa.foto(); const r = p.mat.pbrMetallicRoughness || {}, f = p.fotos; partes.push({ i: p.i, n: p.n, g: grupo(Lm, [f.color ? pila([f.color], 'rgba8unorm-srgb') : liso([255, 255, 255, 255]), f.normal ? pila([f.normal], 'rgba8unorm') : liso([128, 128, 255, 255]), f.orm ? pila([f.orm], 'rgba8unorm') : liso([255, 255, 255, 255]), bufer(new Float32Array([...p.color.slice(0, 3), /^(bata|obi|piel|pelo)/.test(p.nombre) ? 1 : 0, r.roughnessFactor ?? 1, r.metallicFactor ?? 1, p.mat.emissiveFactor ? 0.55 : 0, p.nombre === 'careta' && dibujo ? 2 : p.nombre === 'piel' ? 1 : 0]), U.UNIFORM)]) }); }
  const code = `const SOL = ${sol.toFixed(3)};\n` + remate(ambiente) + ambiente + PERSONA, disposicion = capa(L0, Lp, Lm), [piel, sombra] = await Promise.all([pinta(code, disposicion, { n: 'persona', pro: 'si' }), sol ? pinta(code, disposicion, { n: 'persona sombra', vs: 'vsSol', sin: 1, pro: 'si' }) : null]);
  const traza = (q, p) => { q.setPipeline(p); q.setBindGroup(1, gP); q.setIndexBuffer(bI, 'uint32'); for (const x of partes) { q.setBindGroup(2, x.g); q.drawIndexed(x.n, 1, x.i); } };
  const cuadro = (t) => enCorte(Math.min(pe.nf - 1.01, Math.max(0, t * pe.fps)), pe);
  return {
    prepara(f) { D[0] = cuadro(f.t); D[1] = cuadro(f.tAnt); D[7] = pe.mojado?.(f.t) || 0; alumbra(donde(f.t)); if (typeof pantalla === 'function') enciende(pantalla(f.t)); G.queue.writeBuffer(bD, 0, D); },
    ...(sol ? { sombra: (q) => traza(q, sombra) } : {}),
    opaco(q, f) { traza(q, piel); f.cuenta(pe.ib.length / 3); },
  };
}
