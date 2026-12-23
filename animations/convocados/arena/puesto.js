// El puesto de kebab de Jordi, pintado como el resto de la partida. El modelo lleva el texto del cartel, así que no va en el repo:
// se lee de media/convocados/jordi/puesto.glb (animations/convocados/jordi en la rama de los personajes). Si no está, zona.js deja el de planta.js.
//   const p = await leePuesto(url);  await creaPuesto(k, p, { pos, giro, talla })
import { PARTIDA } from './partida.wgsl.js';
import { AMBIENTE } from './arena.wgsl.js';

const FOTOS = ['carne', 'precios', 'madera', 'cartel', 'pintada'];
export async function leePuesto(url) {
  const r = await fetch(url); if (!r.ok) return null; const b = await r.arrayBuffer(), d = new DataView(b); if (d.getUint32(0, true) !== 0x46546c67) return null;
  const n = d.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), base = 28 + n;
  const lee = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], de = base + (v.byteOffset || 0) + (a.byteOffset || 0); return new T(b.slice(de, de + a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type] * T.BYTES_PER_ELEMENT)); };
  const partes = j.nodes.flatMap((x) => j.meshes[x.mesh].primitives.map((p) => ({ gira: x.name === 'Pincho', en: x.translation || [0, 0, 0], m: p.material, p: lee(p.attributes.POSITION), n: lee(p.attributes.NORMAL), uv: 'TEXCOORD_0' in p.attributes && lee(p.attributes.TEXCOORD_0), i: lee(p.indices) })));
  const nv = partes.reduce((s, p) => s + p.p.length / 3, 0), vb = new Float32Array(nv * 9), ib = new Uint32Array(partes.reduce((s, p) => s + p.i.length, 0)), ma = new Float32Array(32 * 4); let o = 0, q = 0;
  for (const p of partes) { const c = p.p.length / 3; for (let e = 0; e < c; e++) { const w = (o + e) * 9; for (let h = 0; h < 3; h++) { vb[w + h] = p.p[e * 3 + h] + (p.gira ? 0 : p.en[h]); vb[w + 3 + h] = p.n[e * 3 + h]; } if (p.uv) { vb[w + 6] = p.uv[e * 2]; vb[w + 7] = p.uv[e * 2 + 1]; } vb[w + 8] = p.m; } for (let e = 0; e < p.i.length; e++) ib[q + e] = p.i[e] + o; o += c; q += p.i.length; }
  // tipo: 0 color liso, 1 acero, 2 bombilla, 3 brasa; de 10 en adelante, foto
  j.materials.forEach((m, i) => { const f = FOTOS.indexOf(m.name === 'marco' ? 'madera' : m.name); ma.set([...(m.pbrMetallicRoughness.baseColorFactor || [1, 1, 1]).slice(0, 3), f >= 0 ? 10 + f : { inox: 1, bombilla: 2, brasa: 3 }[m.name] || 0], i * 4); });
  const fotos = await Promise.all(FOTOS.map((nombre) => { const t = j.textures[j.materials.find((m) => m.name === nombre).pbrMetallicRoughness.baseColorTexture.index], v = j.bufferViews[j.images[t.extensions?.EXT_texture_webp?.source ?? t.source].bufferView]; return createImageBitmap(new Blob([b.slice(base + (v.byteOffset || 0), base + (v.byteOffset || 0) + v.byteLength)], { type: 'image/webp' }), { resizeWidth: 1024, resizeHeight: 512, resizeQuality: 'high', premultiplyAlpha: 'none' }); }));
  return { vb, ib, ma, fotos, pincho: partes.find((p) => p.gira).en };
}

const PUESTO = AMBIENTE + PARTIDA + /* wgsl */`
@group(1) @binding(0) var pF: texture_2d_array<f32>; @group(1) @binding(1) var<uniform> Pq: array<vec4f, 34>;      // sitio y talla; giro, eje del pincho; materiales: color y tipo
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) uv: vec2f, @location(4) @interpolate(flat) m: u32, @location(5) o: vec3f };
fn da(v: vec3f, a: f32) -> vec3f { return vec3f(v.x * cos(a) + v.z * sin(a), v.y, v.z * cos(a) - v.x * sin(a)); }
fn vuelta(t: f32) -> f32 { return 12.67 + .65 * t; }      // el segundo 0 de la zona es el tajo: ahí el pincho realista lleva este ángulo y esta velocidad
fn en(p: vec3f, c: bool, t: f32) -> vec3f { return Pq[0].xyz + da(select(p, da(p, vuelta(t)) + Pq[1].yzw, c), Pq[1].x) * Pq[0].w; }
fn carne(m: u32) -> bool { return Pq[2u + m].w == 10.; }
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) u: vec3f) -> V { let m = u32(u.z + .5); let c = carne(m); var v: V; v.p = en(p, c, M.t.x); v.q = en(p, c, M.t.x - M.t.z); v.n = da(select(n, da(n, vuelta(M.t.x)), c), Pq[1].x); v.uv = u.xy; v.m = m; v.o = p; v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) u: vec3f) -> @builtin(position) vec4f { return M.draVP * vec4f(en(p, carne(u32(u.z + .5)), M.t.x), 1.); }
@fragment fn fs(v: V) -> Sale {
  let k = Pq[2u + v.m]; let foto = textureSampleBias(pF, sRep, v.uv, i32(max(k.w - 10., 0.)), M.jit.z); let mov = vec4f(vel(v.p, v.q), 0., 1.); let V0 = normalize(M.cam.xyz - v.p); var N = normalize(v.n); if (dot(N, V0) < 0.) { N = -N; } let g = grano(v.s.xy); let br = brocha(v.o * 2.);
  if (k.w == 2.) { return Sale(vec4f(pantalla(mix(hex(0xFFB84Au), vec3f(1.12, 1.02, .74), smoothstep(.2, .7, dot(N, V0)))), 1.), mov); }
  if (k.w == 3.) { return Sale(vec4f(pantalla(mix(hex(0xFF6A24u), vec3f(1.12, .86, .46), smoothstep(.18, .08, abs(fract(v.o.y * 7.) - .5)))), 1.), mov); }
  if (k.w == 14. && foto.a < .5) { discard; }
  var c = k.rgb; var so = solMontana(v.p + N * .04, .0012, g) * solDragon(v.p + N * .05, .001, g, .0008);
  if (k.w == 1.) { let r = reflect(-V0, N); c = mix(hex(0x66708Eu), hex(0xDCE6F0u), smoothstep(-.3, .7, r.y + (br - .5) * .5)); c = mix(c, vec3f(1., .97, .9), smoothstep(.72, .8, dot(r, normalize(vec3f(-.4, .8, .45))))); c = pow(c, vec3f(2.2)) * .5; }
  else if (k.w == 10.) { let l = lum(foto.rgb); c = mix(mix(hex(0x6E2A18u), hex(0xC8642Eu), smoothstep(.03, .14, l)), hex(0xF4B468u), smoothstep(.20, .42, l)); c = pow(c, vec3f(2.2)); }
  else if (k.w == 12.) { let l = lum(foto.rgb); c = mix(hex(0x5E3322u), mix(hex(0xA9643Au), hex(0xD0894Eu), br), smoothstep(.02, .10, l)); c = pow(c, vec3f(2.2)); }
  else if (k.w == 11. || k.w == 13.) { return Sale(vec4f(pantalla(pow(foto.rgb, vec3f(1. / 2.2)) * mix(1.02, 1.15, br)), 1.), mov); }
  else if (k.w > 10.) { c = foto.rgb; } else { c = pinceladas(v.o * 3., c); }
  return Sale(vec4f(remata(v.p, N, N, V0, c, so, 1., 0.), 1.), mov);
}`;
export async function creaPuesto(k, pu, { pos, giro, talla }) {
  const { bufer, forma, grupo, capa, pinta, L0 } = k, U = GPUBufferUsage, D = new Float32Array(34 * 4); D.set([...pos, talla, giro, ...pu.pincho]); D.set(pu.ma, 8);
  const Lp = forma('a b', 3), gP = grupo(Lp, [k.pila(pu.fotos, 'rgba8unorm-srgb').createView({ dimension: '2d-array' }), bufer(D, U.UNIFORM)]), vb = bufer(pu.vb, U.VERTEX), ib = bufer(pu.ib, U.INDEX), buffers = [{ arrayStride: 36, attributes: [0, 12, 24].map((offset, shaderLocation) => ({ format: 'float32x3', offset, shaderLocation })) }];
  const [ve, so] = await Promise.all([pinta(PUESTO, capa(L0, Lp), { n: 'puesto', pro: 'si', buffers }), pinta(PUESTO, capa(L0, Lp), { n: 'puesto sombra', vs: 'vsSol', sin: 1, pro: 'si', buffers })]);
  const traza = (q, p) => { q.setPipeline(p); q.setBindGroup(1, gP); q.setVertexBuffer(0, vb); q.setIndexBuffer(ib, 'uint32'); q.drawIndexed(pu.ib.length); };
  return { nombre: 'puesto', sombra: (q) => traza(q, so), opaco(q, f) { traza(q, ve); f.cuenta(pu.ib.length / 3); } };
}
