// Las cascadas pequeñas: láminas de malla que caen con el agua, como la grande (../agua/laminas.js).
// La textura (assets/hilos.webp: r = hilos, g y b = relieve) va pegada a cada trozo de agua por el instante en que salió del
// labio, así que se estira sola al acelerar. La opacidad sale por umbral: huecos de borde nítido, no un velo.
export const COLS = 14, FILAS = 72, CAPAS = 3;
export const LAMINITAS = /* wgsl */`
@group(2) @binding(0) var hilos: texture_2d<f32>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) m: vec4f, @location(2) @interpolate(flat) i: vec2u };   // m = a lo ancho, metros caídos, instante en que salió, profundidad
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> V {
  let i = 1u + n / ${CAPAS}u; let k = n % ${CAPAS}u; let CA = CAIDAS; let c = CA[i]; let t = v / 6u; let e = array<vec2u, 6>(vec2u(0u, 0u), vec2u(1u, 0u), vec2u(0u, 1u), vec2u(0u, 1u), vec2u(1u, 0u), vec2u(1u, 1u))[v % 6u];
  let q = vec2f(f32(t % ${COLS}u + e.x) / ${COLS}., f32(t / ${COLS}u + e.y) / ${FILAS}.); let H = c.d.z; let d = H * q.y * mix(q.y, 1., .35); let dir = vec3f(c.d.x, 0., c.d.y); let la = vec3f(dir.z, 0., -dir.x);
  let x = (q.x - .5) * (c.p.w * (1. + .2 * q.y) + 1.); let tc = tCae(d); let nace = M.t.y - tc; let rom = smoothstep(1., 40., d);
  let r = textureSampleLevel(tRui, sRep, vec3f(x / 40. + f32(i) * .37, nace * .21, f32(k) * .19), 0.); let r2 = textureSampleLevel(tRui, sRep, vec3f(x / 13., nace * .7, f32(i) * .3 + f32(k) * .11), 0.);
  var o: V; o.p = vec3f(c.p.x, H - d + .25 * (1. - rom), c.p.z) + la * (x + (r.g - .5) * 3.5 * rom) + dir * (c.d.w * tc + .15 + (f32(k) - 1.) * .55 * rom + ((r.b - .5) * 3. + (r2.b - .5) * 1.1) * rom);
  o.s = M.vp * vec4f(o.p, 1.); o.m = vec4f(x, d, nace, o.s.w); o.i = vec2u(i, k); return o;
}
fn toma(x: f32, n: f32, tam: f32, o: vec2f, dx: vec2f, dy: vec2f) -> vec4f { return textureSampleGrad(hilos, sRep, vec2f(x, n * 16.) / tam + o, vec2f(dx.x, dx.y * 16.) / tam, vec2f(dy.x, dy.y * 16.) / tam); }
@fragment fn fs(v: V) -> Sale {
  let CA = CAIDAS; let c = CA[v.i.x]; let k = f32(v.i.y); let x = v.m.x; let d = v.m.y; let n = v.m.z; let o = vec2f(k * .317 + f32(v.i.x) * .23, k * .571); let dx = vec2f(dpdx(x), dpdx(n)); let dy = vec2f(dpdy(x), dpdy(n)); let ng0 = cross(dpdx(v.p), dpdy(v.p));
  let z = zEscena(v.s.xy); if (v.m.w > z) { discard; }
  let A = toma(x, n, 4.6, o, dx, dy); let B = toma(x, n, 1.7, o.yx + .2, dx, dy); let h = A.r * .66 + B.r * .34;
  // umbral: grumos que caen con el agua, chorros que manda la roca, bordes rotos y lo que se deshace al bajar
  let g = textureSampleLevel(tRui, sRep, vec3f(x / 11. + o.y, n * .55, o.x), 0.); let ch = textureSampleLevel(tRui, sRep, vec3f(x / 17. + o.x * .1, d / 210., f32(v.i.x) * .29), 0.); let orilla = c.p.w * .5 * (1. + .2 * d / c.d.z) - abs(x) + (g.a - .5) * 3.;
  let rom = smoothstep(2., 45., d); let u = mix(.02, .27, rom) + k * .12 + (.42 - g.r) * .8 * rom + (.42 - ch.r) * .6 + .1 * d / c.d.z + (1. - smoothstep(-.3, 1.6, orilla)) * .7;
  let pie = length(vec2f(length(dx), length(dy))); let fi = .08 + clamp(pie * 1.5, 0., .3); var al = smoothstep(u - fi * .3, u + fi, h) * smoothstep(0., .6, z - v.m.w) * smoothstep(.6, 2.5, v.m.w) * .95; if (al < .004) { discard; }
  let gr = smoothstep(u, u + .5, h); let V0 = normalize(v.p - M.cam.xyz); var ng = normalize(ng0); if (dot(ng, V0) > 0.) { ng = -ng; } let baja = vec3f(0., -1., 0.); let ta = normalize(cross(baja, ng));
  let pe = ((A.gb - .5) * 1.5 + (B.gb - .5) * 1.1); let nn = normalize(ng + ta * pe.x + baja * pe.y);
  let so = solMontana1(v.p) * solDragon1(v.p); let nl = clamp((dot(nn, M.sol.xyz) + .4) / 1.4, 0., 1.); let mu = max(dot(V0, M.sol.xyz), 0.);
  // la luz rebota muchas veces entre las burbujas: lo grueso es casi blanco y lo fino deja ver lo oscuro de detrás
  let blanco = mix(.16, .9, smoothstep(.25, .95, h) * .6 + gr * .4); let L = ESOL * so * blanco * (nl + 1.1 * mu * mu * mu * (1. - .5 * gr)) + luzMedia(v.p) * factorInd() * blanco * 1.6 * (.75 + .4 * nn.y);
  let bb = bruma(v.s.xy * M.tam.zw, v.m.w); return Sale(vec4f((L * bb.a + bb.rgb) * al, al), vec4f(vel(v.p, v.p + vec3f(0., vCae(d) * M.t.z, 0.)), 0., al));
}`;
