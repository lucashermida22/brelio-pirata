// Bruma en volumen: reparte la luz del sol por celdas y la suma desde la cámara. Cuánta hay en cada punto, densidad(p), lo dice la zona.
export const BRUMA = /* wgsl */`
@group(1) @binding(0) var sale: texture_storage_3d<rgba16float, write>; @group(1) @binding(1) var antes: texture_3d<f32>;
@compute @workgroup_size(4, 4, 4) fn inyecta(@builtin(global_invocation_id) g: vec3u) {
  let n = M.nie.xyz; let nf = M.sol.w % 256.;
  // cada celda con su propio desvío, que recorre la secuencia R3 fotograma a fotograma: con el mismo desvío para todas, la bruma entera parpadeaba
  let j = fract(azar(g.x + g.y * 521u + g.z * 262147u).xyz + nf * vec3f(.8191725, .6710436, .5497005)) - .5; let uvw = (vec3f(g) + .5 + j * vec3f(.95)) / n;
  let z = CERCA * pow(LEJOS / CERCA, uvw.z); let q = uvw.xy * vec2f(2., -2.) + vec2f(-1., 1.); let dir = M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; let p = M.cam.xyz + dir * z; let V = normalize(dir);
  var o = vec4f(0.);
  if (p.y > -1.) {
    let d = densidad(p) + densidadAmbiente(p); let so = solMontana1(p) * solDragon1(p); let mu = dot(V, M.sol.xyz); let ph = fase(mu, .72) * .62 + fase(mu, -.15) * .38;
    let abre = .32 + .68 * smoothstep(0., 170., p.y); let am = mix(vec3f(.34, .50, .74), vec3f(.50, .66, .95), sat(p.y / 160.)) * abre * .42; o = vec4f(polvo() * (mix(ESOL, vec3f(7.2) * fuerzaSol(), .4) * PI * ph * so * .6 + ambienteBruma(am, V) * .8) * d, d);
  }
  let z0 = CERCA * pow(LEJOS / CERCA, (f32(g.z) + .5) / n.z); let q0 = (vec2f(g.xy) + .5) / n.xy * vec2f(2., -2.) + vec2f(-1., 1.); let p0 = M.cam.xyz + (M.f.xyz + M.r.xyz * q0.x * M.r.w + M.u.xyz * q0.y * M.u.w) * z0; let c = M.vpP * vec4f(p0, 1.);
  if (c.w > CERCA) { let u = vec3f(c.xy / c.w * vec2f(.5, -.5) + .5, zBruma(c.w)); if (all(u > vec3f(0.)) && all(u < vec3f(1.))) { o = mix(o, textureSampleLevel(antes, sFij, u, 0.), M.nie.w); } }
  textureStore(sale, g, o);
}
@compute @workgroup_size(8, 8) fn integra(@builtin(global_invocation_id) g: vec3u) {
  let n = M.nie.xyz; let q = (vec2f(g.xy) + .5) / n.xy * vec2f(2., -2.) + vec2f(-1., 1.); let la = length(M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w); var a = vec4f(0., 0., 0., 1.); var z0 = CERCA;
  for (var k = 0u; k < u32(n.z); k++) { let z1 = CERCA * pow(LEJOS / CERCA, (f32(k) + 1.) / n.z); let m = textureLoad(antes, vec3u(g.xy, k), 0); let ex = max(m.a, 1e-7); let tr = exp(-ex * (z1 - z0) * la); a = vec4f(a.rgb + a.a * m.rgb / ex * (1. - tr), a.a * tr); textureStore(sale, vec3u(g.xy, k), a); z0 = z1; }
}`;
