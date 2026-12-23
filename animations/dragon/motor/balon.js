// Pieza: el balón clásico, negro y blanco, que recorre plano.balon { pos, radio, visible }. Vale para cualquier zona cuyo plano lo traiga.
// Se apaga con ajustes.balon = false; con 'chispa', en su sitio va una brasa (particulas.js).
const LADOS = 40, ALTOS = 20, GIRO = 7.5;      // malla de la esfera; vueltas, en radianes por segundo del agua

const BALON = /* wgsl */`
struct Ba { p: vec4f, a: vec4f, e: vec4f };      // sitio y radio; sitio en el fotograma anterior y giro; eje del giro
@group(1) @binding(0) var<uniform> B: Ba;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) o: vec3f, @location(3) m: vec2f };
fn vuelta(v: vec3f, a: f32) -> vec3f { let e = B.e.xyz; return v * cos(a) + cross(e, v) * sin(a) + e * dot(e, v) * (1. - cos(a)); }
fn esfera(iv: u32) -> vec3f {
  let c = iv / 6u; let e = array<vec2u, 6>(vec2u(0u, 0u), vec2u(1u, 0u), vec2u(1u, 1u), vec2u(0u, 0u), vec2u(1u, 1u), vec2u(0u, 1u))[iv % 6u];
  let a = f32(c % ${LADOS}u + e.x) / ${LADOS}. * 2. * PI; let b = f32(c / ${LADOS}u + e.y) / ${ALTOS}. * PI; return vec3f(sin(b) * cos(a), cos(b), sin(b) * sin(a));
}
@vertex fn vs(@builtin(vertex_index) iv: u32) -> V {
  let o = esfera(iv); var v: V; v.o = o; v.n = vuelta(o, B.a.w); v.p = B.p.xyz + v.n * B.p.w; v.s = M.vp * vec4f(v.p, 1.); v.m = vel(v.p, B.a.xyz + vuelta(o, B.a.w - M.t.z * ${GIRO.toFixed(2)}) * B.p.w); return v;
}
@vertex fn vsSol(@builtin(vertex_index) iv: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(B.p.xyz + esfera(iv) * B.p.w, 1.); }

// Icosaedro truncado: 12 caras de cinco lados y 20 de seis. Manda la cara cuyo plano queda más cerca en esa dirección.
struct Cara { n: vec3f, m: vec3f, hueco: f32, cinco: bool };
fn cara(d: vec3f) -> Cara {
  var c: Cara; var x = -9.; var y = -9.;
  for (var i = 0u; i < 32u; i++) {
    let s = vec2f(select(-1., 1., (i & 1u) == 1u), select(-1., 1., (i & 2u) == 2u)); var q: vec3f; let cinco = i < 12u; var eje = i / 4u;
    if (cinco) { q = vec3f(0., s.x * .525731, s.y * .850651); } else if (i < 24u) { q = vec3f(0., s.x * .356822, s.y * .934172); eje -= 3u; } else { q = vec3f(s, select(-1., 1., (i & 4u) == 4u)) * .57735; eje = 0u; }
    if (eje == 1u) { q = q.yzx; } else if (eje == 2u) { q = q.zxy; }
    let v = dot(q, d) / select(2.267284, 2.327438, cinco); if (v > x) { y = x; c.m = c.n; x = v; c.n = q; c.cinco = cinco; } else if (v > y) { y = v; c.m = q; }
  }
  c.hueco = (x - y) * 2.3; return c;
}
@fragment fn fs(v: V) -> Sale {
  let o = normalize(v.o); let c = cara(o); let an = fwidth(c.hueco); let V0 = normalize(M.cam.xyz - v.p); let S = M.sol.xyz;
  let co = 1. - smoothstep(.006, .022 + an, c.hueco); let lejosNo = sat(1. - an * 9.);      // la costura; de lejos no se ve
  let bo = normalize(o + normalize(c.m - c.n) * exp(-c.hueco * 24.) * .32 * lejosNo); let N = normalize(vuelta(bo, B.a.w));      // cada pieza va un poco abombada
  var al = select(vec3f(.80, .79, .76), vec3f(.012, .012, .014), c.cinco); al = mix(al, vec3f(.03), co * lejosNo * .8);
  let so = solMontana(v.p + N * .1, .0006, .5) * solDragon1(v.p + (S * 1.2 + N * .35) * B.p.w); let nl = dot(N, S); let nv = sat(dot(N, V0));
  let am = mix(vec3f(.24, .25, .22), cielo(normalize(vec3f(N.x, max(N.y, .1), N.z)), 6.), .5 + .5 * N.y);
  var L = al * (am + ESOL * sat(nl) * so); let F = .04 + .96 * pow(1. - nv, 5.); let R = reflect(-V0, N);
  L += mix(vec3f(.10, .12, .11), cielo(normalize(vec3f(R.x, abs(R.y), R.z)), 2.5), smoothstep(-.15, .15, R.y)) * F * (1. - co * .7); L += brillo(N, V0, S, .16, vec3f(.045)) * ESOL * PI * so;      // charol
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(v.m, 0., 1.));
}`;

export async function crea({ plano, enT, G, forma, grupo, capa, pinta, L0, ajustes }) {
  const { balon } = plano; if (!balon || ajustes.balon === false || ajustes.balon === 'chispa') return {};
  const uB = G.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), Lb = forma('b', 3), g = grupo(Lb, [uB]), capas = capa(L0, Lb), N = LADOS * ALTOS * 6;
  const [piel, sombra] = await Promise.all([pinta(BALON, capas, { n: 'balón', pro: 'si', cara: 'none' }), pinta(BALON, capas, { n: 'balón sombra', vs: 'vsSol', sin: 1, pro: 'si' })]);
  let hay = false; const traza = (q, p) => { if (hay) { q.setPipeline(p); q.setBindGroup(1, g); q.draw(N); } };
  return {
    prepara(f) {
      hay = (balon.visible || [[0, plano.dur]]).some(([a, b]) => f.t >= a && f.t <= b); if (!hay) return;
      G.queue.writeBuffer(uB, 0, new Float32Array([...enT(balon.pos, f.t), balon.radio, ...enT(balon.pos, f.tAnt), (f.ta * GIRO) % (2 * Math.PI), 0.861, 0.215, 0.461, 0]));
    },
    sombra: (q) => traza(q, sombra), opaco: (q) => traza(q, piel), fuera: () => uB.destroy(),
  };
}
