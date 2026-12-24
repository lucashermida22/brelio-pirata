// Trazador de caminos: dragon, montañas, bruma y cielo. El mismo fichero compila en Metal y, con sombra.h, en C++ para probarlo sin gráfica.
#ifdef __METAL_VERSION__
#include <metal_stdlib>
using namespace metal; using namespace raytracing;
#endif

struct Marco {
  float4 ojo, ex, ey, ez;      // cámara: sitio; ejes ya escalados por la tangente del campo; ex.w radio de lente, ez.w distancia de foco
  float4 sol, esol;            // hacia el sol, coseno del radio del disco; irradiancia
  float4 aire;                 // bruma: densidad a la altura 0, altura de escala, Rayleigh, giro del cielo (rad)
  float4 m0, m1, m2;           // filas de la matriz del dragon
  float4 pose;                 // fotograma, huesos, triángulo donde empieza el ala, altitud del origen
  float4 ajuste;               // exposición, tope por muestra, ángulo de un píxel, rebotes
  float4 orto;                 // foto aérea: esquina oeste y norte, 1/lado, fuerza
  uint4 num;                   // ancho, alto, muestra, muestras ya acumuladas
};
struct Ve { packed_float3 p; float u; packed_float3 n; float v; float4 t; uint j0, j1, w0, w1; };
struct Vp { packed_float3 p; uint n; packed_float3 t; uint uv; };   // vértice del dragon ya colocado
struct Vt { packed_float3 p; uint n; };                              // terreno: normal x,z a 12 bits y nieve a 8
struct Antes { float4 ojo, ex, ey, ez; float4 tiembla; };             // la cámara de la imagen anterior; desvío del rayo dentro del píxel (x, y) y rayos por píxel del dragón
struct Toque { float t; float2 b; uint tri; uint que; };             // que: 0 nada, 1 dragon, 2 terreno

constant float PI = 3.14159265f;
inline float2 f2(float a, float b) { float2 r; r.x = a; r.y = b; return r; }
inline float3 f3(float a, float b, float c) { float3 r; r.x = a; r.y = b; r.z = c; return r; }
inline float4 f4(float3 a, float b) { float4 r; r.xyz = a; r.w = b; return r; }
inline float3 f3(float a) { return f3(a, a, a); }
inline float3 tope3(float3 a, float b) { return f3(min(a.x, b), min(a.y, b), min(a.z, b)); }
inline float sat(float x) { return clamp(x, 0.f, 1.f); }
inline float lum(float3 c) { return dot(c, f3(.2126f, .7152f, .0722f)); }
inline uint pcg(thread uint &s) { uint x = s; s = x * 747796405u + 2891336453u; uint w = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return (w >> 22u) ^ w; }
inline float azar(thread uint &s) { return float(pcg(s) >> 8u) / 16777216.f; }
inline uint mezcla(uint a, uint b) { a ^= b * 0x9E3779B9u; a ^= a >> 16u; a *= 0x7feb352du; a ^= a >> 15u; a *= 0x846ca68bu; return a ^ (a >> 16u); }

// ---- el dragon en su postura: un vértice por hilo
kernel void postura(uint i [[thread_position_in_grid]], constant Marco &M [[buffer(0)]], device const Ve *V [[buffer(1)]], device const float4 *Hu [[buffer(2)]], device Vp *S [[buffer(3)]]) {
  device const Ve &e = V[i]; uint nh = uint(M.pose.y), a = uint(M.pose.x) * nh; float k = fract(M.pose.x);
  float4 r0 = float4(0.f), r1 = float4(0.f), r2 = float4(0.f);
  uint J[4] = { e.j0 & 65535u, e.j0 >> 16u, e.j1 & 65535u, e.j1 >> 16u }; uint W[4] = { e.w0 & 65535u, e.w0 >> 16u, e.w1 & 65535u, e.w1 >> 16u };
  for (int c = 0; c < 4; c++) { float w = float(W[c]) / 65535.f; if (w <= 0.f) continue; uint o = (a + J[c]) * 3u, q = o + nh * 3u;
    r0 += w * mix(Hu[o], Hu[q], k); r1 += w * mix(Hu[o + 1u], Hu[q + 1u], k); r2 += w * mix(Hu[o + 2u], Hu[q + 2u], k); }
  float4 p = f4(float3(e.p), 1.f), n = f4(float3(e.n), 0.f), t = f4(e.t.xyz, 0.f);
  p = f4(f3(dot(r0, p), dot(r1, p), dot(r2, p)), 1.f); n = f4(f3(dot(r0, n), dot(r1, n), dot(r2, n)), 0.f); t = f4(f3(dot(r0, t), dot(r1, t), dot(r2, t)), 0.f);
  S[i].p = packed_float3(f3(dot(M.m0, p), dot(M.m1, p), dot(M.m2, p)));
  float3 N = normalize(f3(dot(M.m0, n), dot(M.m1, n), dot(M.m2, n)));
  S[i].n = uint((N.x * .5f + .5f) * 2047.f + .5f) | (uint((N.y * .5f + .5f) * 2047.f + .5f) << 11u) | (uint((N.z * .5f + .5f) * 1023.f + .5f) << 22u);
  S[i].t = packed_float3(normalize(f3(dot(M.m0, t), dot(M.m1, t), dot(M.m2, t))) * (e.t.w < 0.f ? 1.f : 2.f));   // el largo guarda el signo
  S[i].uv = uint(sat(fract(e.u)) * 65535.f + .5f) | (uint(sat(fract(e.v)) * 65535.f + .5f) << 16u);
}
inline float3 abre(uint n) { return normalize(f3(float(n & 2047u) / 2047.f, float((n >> 11u) & 2047u) / 2047.f, float(n >> 22u) / 1023.f) * 2.f - f3(1.f)); }

// ---- ruido
inline float hs(int3 p) { uint h = uint(p.x) * 0x8da6b343u ^ uint(p.y) * 0xd8163841u ^ uint(p.z) * 0xcb1ab31fu; h ^= h >> 13u; h *= 0x5bd1e995u; h ^= h >> 15u; return float(h & 0xffffffu) / 16777215.f; }
inline float ruido(float3 p) {
  float3 q = floor(p), f = p - q; f = f * f * (f3(3.f) - 2.f * f); int3 i; i.x = int(q.x); i.y = int(q.y); i.z = int(q.z); float v[8];
  for (int k = 0; k < 8; k++) { int3 c = i; c.x += k & 1; c.y += (k >> 1) & 1; c.z += k >> 2; v[k] = hs(c); }
  return mix(mix(mix(v[0], v[1], f.x), mix(v[2], v[3], f.x), f.y), mix(mix(v[4], v[5], f.x), mix(v[6], v[7], f.x), f.y), f.z);
}
inline float fbm(float3 p, int n) { float s = 0.f, a = .5f, k = 0.f; for (int i = 0; i < n; i++) { s += a * ruido(p); k += a; a *= .5f; p = p * 2.03f + f3(17.3f, 5.1f, 9.7f); } return s / k; }

inline void base(float3 n, thread float3 &a, thread float3 &b) { float s = n.z >= 0.f ? 1.f : -1.f, k = -1.f / (s + n.z), c = n.x * n.y * k; a = f3(1.f + s * n.x * n.x * k, s * c, -s * n.x); b = f3(c, s + n.y * n.y * k, -n.y); }
inline float3 cono(float3 d, float cosm, float2 u) { float c = 1.f - u.x * (1.f - cosm), s = sqrt(max(0.f, 1.f - c * c)), f = 2.f * PI * u.y; float3 a, b; base(d, a, b); return normalize(a * (cos(f) * s) + b * (sin(f) * s) + d * c); }
inline float3 coseno(float3 n, float2 u) { float r = sqrt(u.x), f = 2.f * PI * u.y; float3 a, b; base(n, a, b); return normalize(a * (r * cos(f)) + b * (r * sin(f)) + n * sqrt(max(0.f, 1.f - u.x))); }

struct Mat { float3 col; float rug; float3 N; float3 tr; float f0; float3 tono; };   // tono: color del reflejo, blanco salvo en los metales
struct Guia { Mat m; Toque h; float3 p, V; };                         // lo primero que ve el píxel: guía para limpiar el grano

struct Escena {
  constant Marco &M;
  device const Vp *D; device const uint *Di; device const Vt *T; device const uint *Ti;
#ifdef __METAL_VERSION__
  primitive_acceleration_structure ad, at;
#else
  void *ad, *at;
#endif
  texture2d<float> cC, cN, cO, aC, aN, aO, roca, nieve, cielo, orto;

#ifdef __METAL_VERSION__
  Toque choca(float3 o, float3 d, float tmax) const {
    Toque h; h.que = 0u; h.t = tmax; intersector<triangle_data> I; I.assume_geometry_type(geometry_type::triangle); I.force_opacity(forced_opacity::opaque);
    ray r; r.origin = o; r.direction = d; r.min_distance = 0.f; r.max_distance = tmax;
    auto a = I.intersect(r, ad); if (a.type == intersection_type::triangle) { h.que = 1u; h.t = a.distance; h.b = a.triangle_barycentric_coord; h.tri = a.primitive_id; r.max_distance = a.distance; }
    auto b = I.intersect(r, at); if (b.type == intersection_type::triangle) { h.que = 2u; h.t = b.distance; h.b = b.triangle_barycentric_coord; h.tri = b.primitive_id; }
    return h;
  }
  bool tapa(float3 o, float3 d, float tmax) const {
    intersector<> I; I.assume_geometry_type(geometry_type::triangle); I.force_opacity(forced_opacity::opaque); I.accept_any_intersection(true);
    ray r; r.origin = o; r.direction = d; r.min_distance = 0.f; r.max_distance = tmax;
    if (I.intersect(r, ad).type != intersection_type::none) return true; return I.intersect(r, at).type != intersection_type::none;
  }
#else
  Toque choca(float3 o, float3 d, float tmax) const; bool tapa(float3 o, float3 d, float tmax) const;
#endif

  // el aspecto va en las centenas de los rebotes: 0 real, 1 dragón de oro, 2 dibujo a tinta, 3 distancia al dragón (para las ondas)
  int aspecto() const { return M.ajuste.w < 0.f ? 0 : int(M.ajuste.w) / 100; }
  // 4 es el fuego: el sitio de la boca y los segundos que lleva viajan en esol, y hacia dónde sopla, en aire.xyz; sol y bruma quedan fijos
  bool arde() const { return aspecto() == 4; }
  float3 sol() const { return arde() ? f3(4.14f, 3.70f, 2.386f) : M.esol.xyz; }
  float agua_() const { return arde() ? 2.2e-5f : M.aire.x; } float capa() const { return arde() ? 700.f : M.aire.y; } float limpio() const { return arde() ? 1.f : M.aire.z; }

  float largo() const { return .5f * smoothstep(0.f, .45f, M.esol.w) + max(0.f, M.esol.w - .45f) * 14.f; }
  float3 brasa(float x) const { return mix(mix(f3(1.f, .07f, .004f), f3(1.f, .17f, .012f), sat(x * 2.f)), f3(1.f, .36f, .05f), sat(x * 2.f - 1.f)); }
  // lo que brilla y lo que tapa la llamarada en un punto
  float llama(float3 p, thread float &alto) const {
    float3 v = p - M.esol.xyz, D = M.aire.xyz; float L = largo(), x = dot(v, D), r = length(v - D * x), R = .10f + .20f * max(x, 0.f) + .012f * x * x; alto = 0.f; if (x < -.3f || x > L || r > R * 1.5f) return 0.f;
    float t = M.esol.w, k = 1.f / (.35f + .10f * x); float3 q = (v - D * (t * 19.f)) * k; float n = fbm(q * 2.2f, 5), m = fbm(q * 5.5f + f3(n * 2.f), 3);
    float b = 1.f - r / R + (n - .5f) * 4.2f + (m - .5f) * 1.8f; b *= smoothstep(-.3f, .1f, x) * (1.f - smoothstep(.72f, 1.f, x / max(L, .1f))); b = sat(b * 1.25f); alto = b; return b * smoothstep(0.f, .35f, t);
  }
  float3 fuego(float3 o, float3 d, float tmax, thread uint &s, thread float3 &T) const {
    float3 c = M.esol.xyz + M.aire.xyz * (largo() * .5f); float ra = largo() * .5f + .8f + largo() * .22f; float3 oc = o - c; float b = dot(oc, d), q = b * b - dot(oc, oc) + ra * ra; T = f3(1.f); if (q <= 0.f) return f3(0.f);
    q = sqrt(q); float t0 = max(0.f, -b - q), t1 = min(tmax, -b + q); if (t1 <= t0) return f3(0.f); const int N = 30; float dt = (t1 - t0) / float(N), u = azar(s); float3 S = f3(0.f); float tr = 1.f;
    for (int i = 0; i < N && tr > .02f; i++) { float h, e = llama(o + d * (t0 + (float(i) + u) * dt), h); if (e <= 0.f) continue; float a = 1.f - exp(-e * 2.2f * dt); S += brasa(h) * (tr * a * (.04f + 2.5f * h * h * h * h)); tr *= 1.f - a; }
    T = f3(tr); return S;
  }

  float3 firmamento(float3 d) const { constexpr sampler s(filter::linear, s_address::repeat, t_address::clamp_to_edge);
    float az = (atan2(d.z, d.x) - M.aire.w) / (2.f * PI) + .5f, el = asin(clamp(d.y, -1.f, 1.f)); float3 c = cielo.sample(s, f2(fract(az), clamp(.5f - el / PI, .0005f, .496f)), level(0.f)).xyz;
    // la foto acaba en el horizonte del mar; por debajo, la calima de esa parte del cielo, para que no baje a rayas detrás de los montes
    float k = 1.f - smoothstep(.012f, .06f, el); if (k > 0.f) { float3 q = f3(0.f); for (int i = -4; i <= 4; i++) q += cielo.sample(s, f2(fract(az + float(i) * .012f), .487f), level(0.f)).xyz / 9.f; c = mix(c, q, k); }
    return c; }

  // para la luz rebotada, sin el resplandor pegado al sol: esa energía va sumada al propio sol, y así no salpica puntos blancos
  float3 suave(float3 d) const { float3 c = firmamento(d); return c * min(1.f, 8.f / max(lum(c), 1e-4f)); }

  // bruma: dispersión del aire (Rayleigh) y de la humedad del valle (Mie), que se adelgazan con la altura
  float3 sigR(float y) const { return f3(5.8f, 13.5f, 33.1f) * (1e-6f * limpio()) * exp(-(y + M.pose.w) / 8000.f); }
  float sigM(float y) const { return agua_() * exp(-y / capa()); }
  float opt(float y0, float dy, float t, float H) const { float k = dy * t / H; return exp(-y0 / H) * t * (abs(k) < 1e-3f ? 1.f - k * .5f : (1.f - exp(-k)) / k); }
  float3 pasa(float3 o, float3 d, float t) const { float r = opt(o.y + M.pose.w, d.y, t, 8000.f), m = opt(o.y, d.y, t, capa()); return exp(-(f3(5.8f, 13.5f, 33.1f) * (1e-6f * limpio()) * r + f3(agua_() * m * 1.05f))); }
  float3 bruma(float3 o, float3 d, float t, thread uint &s) const {
    // un punto del aire al azar, repartido según lo que dispersa
    float3 R = f3(5.8f, 13.5f, 33.1f) * (1e-6f * limpio()); float a = .3f / max(t, 1.f) + 2e-5f, u = azar(s), e = 1.f - exp(-a * t), x = -log(1.f - u * e) / a, pdf = a * exp(-a * x) / e;
    float3 p = o + d * x; float3 sr = sigR(p.y); float sm = sigM(p.y); float c = dot(d, M.sol.xyz), fr = 3.f / (16.f * PI) * (1.f + c * c), g = .76f, fm = (1.f - g * g) / (4.f * PI * pow(1.f + g * g - 2.f * g * c, 1.5f));
    float3 L = f3(0.f); if (!tapa(p, cono(M.sol.xyz, M.sol.w, f2(azar(s), azar(s))), 6e4f)) L = sol() * (sr * fr + f3(sm * (fm * .85f + .15f / (4.f * PI))));
    float3 w = cono(f3(0.f, 1.f, 0.f), -.15f, f2(azar(s), azar(s)));                 // el cielo, desde un lado cualquiera
    L += (sr + f3(sm)) * suave(w) * (w.y > 0.f ? .575f : .4f) * 1.35f; (void)R;  // 1,35: lo que rebota la nieve y el propio aire
    return L * pasa(o, d, x) / pdf;
  }

  Mat piel(Toque h, float3 d, float lod, thread float3 &p, thread float3 &Ng) const {
    uint a = Di[h.tri * 3u], b = Di[h.tri * 3u + 1u], c = Di[h.tri * 3u + 2u]; float3 w = f3(1.f - h.b.x - h.b.y, h.b.x, h.b.y); bool ala = float(h.tri) >= M.pose.z;
    float3 pa = float3(D[a].p), pb = float3(D[b].p), pc = float3(D[c].p); p = pa * w.x + pb * w.y + pc * w.z; Ng = normalize(cross(pb - pa, pc - pa));
    float3 n = normalize(abre(D[a].n) * w.x + abre(D[b].n) * w.y + abre(D[c].n) * w.z); float3 ta = float3(D[a].t); float3 t = ta * w.x + float3(D[b].t) * w.y + float3(D[c].t) * w.z; float sg = length(ta) > 1.5f ? 1.f : -1.f;
    float2 uv = f2(float(D[a].uv & 65535u), float(D[a].uv >> 16u)) * w.x + f2(float(D[b].uv & 65535u), float(D[b].uv >> 16u)) * w.y + f2(float(D[c].uv & 65535u), float(D[c].uv >> 16u)) * w.z; uv = uv / 65535.f;
    constexpr sampler s(filter::linear, mip_filter::linear, address::repeat); Mat m; float4 c4; float3 nn, o;
    if (dot(n, Ng) < 0.f) Ng = -Ng;
    if (ala) { c4 = aC.sample(s, uv, level(lod)); nn = aN.sample(s, uv, level(lod)).xyz; o = aO.sample(s, uv, level(lod)).xyz; }
    else { c4 = cC.sample(s, uv, level(lod)); nn = cN.sample(s, uv, level(lod)).xyz; o = cO.sample(s, uv, level(lod)).xyz; }
    nn = nn * 2.f - f3(1.f); t = normalize(t - n * dot(n, t)); float3 bt = cross(n, t) * sg; m.N = normalize(t * nn.x + bt * nn.y + n * max(nn.z, .2f));
    if (dot(Ng, d) > 0.f) { Ng = -Ng; if (ala) m.N = -m.N; }
    m.col = tope3((c4.xyz * c4.xyz * (c4.xyz * .305f + f3(.682f)) + c4.xyz * .0125f) * (ala ? 1.5f : 1.75f), .8f); m.rug = clamp(o.y, .16f, 1.f); m.f0 = .045f; m.tr = f3(0.f);
    if (ala) { float k = max(max(m.col.x, max(m.col.y, m.col.z)), .02f); m.tr = m.col / k * f3(.85f, .36f, .16f) * (c4.w * .42f); }
    m.col = m.col * mix(1.f, o.x, .5f); m.tono = f3(1.f);
    if (aspecto() == 1) { m.f0 = .96f; m.tono = f3(1.f, .71f, .29f) * mix(.8f, 1.12f, o.x); m.col = f3(0.f); m.tr = f3(0.f); m.rug = ala ? .30f : clamp(o.y * .42f, .14f, .34f); m.N = normalize(mix(n * (dot(n, m.N) < 0.f ? -1.f : 1.f), m.N, .8f)); }
    return m;
  }

  Mat monte(Toque h, float3 d, float dist, thread float3 &p, thread float3 &Ng) const {
    uint a = Ti[h.tri * 3u], b = Ti[h.tri * 3u + 1u], c = Ti[h.tri * 3u + 2u]; float3 w = f3(1.f - h.b.x - h.b.y, h.b.x, h.b.y);
    float3 pa = float3(T[a].p), pb = float3(T[b].p), pc = float3(T[c].p); p = pa * w.x + pb * w.y + pc * w.z; Ng = normalize(cross(pb - pa, pc - pa)); if (Ng.y < 0.f) Ng = -Ng;
    float3 n = f3(0.f); float nv = 0.f; uint q[3] = { T[a].n, T[b].n, T[c].n };
    for (int k = 0; k < 3; k++) { float x = float(q[k] & 4095u) / 4095.f * 2.f - 1.f, z = float((q[k] >> 12u) & 4095u) / 4095.f * 2.f - 1.f; n += f3(x, sqrt(max(0.f, 1.f - x * x - z * z)), z) * w[k]; nv += float(q[k] >> 24u) / 255.f * w[k]; }
    n = normalize(n); constexpr sampler s(filter::linear, mip_filter::linear, address::repeat); float pix = dist * M.ajuste.z; Mat m; m.tr = f3(0.f); m.tono = f3(1.f);
    // roca: la misma foto a tres tamaños, proyectada por el lado que mira la pared
    float3 A = abs(n); A = A * A * A; A = A / (A.x + A.y + A.z); float2 gr = f2(0.f, 0.f); float l1 = 1.f, l2 = 1.f; float3 bump = f3(0.f); float tam[3] = { 23.f, 97.f, 410.f };
    for (int k = 0; k < 3; k++) { float lod = max(0.f, log2(pix / (tam[k] / 2048.f)));  if (lod > 9.f) continue; float g = k == 0 ? 1.f : (k == 1 ? .8f : .45f);
      float2 u1 = f2(p.z, -p.y) / tam[k] + f2(.37f, .11f) * float(k), u2 = f2(p.x, -p.y) / tam[k] + f2(.13f, .57f) * float(k);
      float4 r1 = roca.sample(s, u1, level(lod)), r2 = roca.sample(s, u2, level(lod)); float ax = A.x / (A.x + A.z + 1e-4f); float4 r = r1 * ax + r2 * (1.f - ax);
      l1 *= mix(1.f, r.z * 2.f, g); l2 *= mix(1.f, r.w * 2.f, g); bump += (f3(0.f, r1.y * 2.f - 1.f, r1.x * 2.f - 1.f) * ax + f3(r2.x * 2.f - 1.f, r2.y * 2.f - 1.f, 0.f) * (1.f - ax)) * g; } (void)gr;
    // la foto aérea del sitio: dibujo real de grietas y repisas, y el tinte de cada roca
    float2 uo = f2((p.x - M.orto.x) * M.orto.z, (p.z - M.orto.y) * M.orto.z); float bo = min(min(uo.x, uo.y), min(1.f - uo.x, 1.f - uo.y)), wo = sat(bo * 16.f) * M.orto.w, dib = 0.f; float3 tinte = f3(1.f);
    if (wo > 0.f) { constexpr sampler so(filter::linear, mip_filter::linear, address::clamp_to_edge); float lo = max(0.f, log2(pix * M.orto.z * 8192.f)), e = exp2(lo) / 8192.f; float4 t0 = orto.sample(so, uo, level(lo)); dib = (t0.w - .5f) * 5.2f * wo; tinte = mix(f3(1.f), t0.xyz * 2.f, wo * .45f);
      float gx = orto.sample(so, uo + f2(e, 0.f), level(lo)).w - t0.w, gz = orto.sample(so, uo + f2(0.f, e), level(lo)).w - t0.w; bump = bump * (1.f - wo * .45f) + f3(-gx, 0.f, -gz) * (wo * 3.2f); }
    float mancha = fbm(p * .0042f, 4), veta = ruido(f3(p.x * .004f, (p.y + p.x * .22f + p.z * .13f) * .055f, p.z * .004f));
    float3 rc = mix(f3(.075f, .074f, .077f), f3(.205f, .19f, .175f), sat(mancha * 1.7f - .35f)); rc = mix(rc, f3(.16f, .105f, .07f), sat(veta * 2.2f - 1.15f) * .55f); float gota = fbm(f3(p.x * .05f, p.y * .006f, p.z * .05f), 3); rc = rc * clamp(l1 * .75f + l2 * .35f - .08f, .25f, 1.9f) * mix(.55f, 1.2f, smoothstep(.3f, .62f, gota));   // chorreras oscuras
    rc = rc * tinte * clamp(1.f + dib * .30f, .3f, 1.75f);
    // nieve: el mapa dice dónde aguanta; el grano fino, sus bordes
    float fino = 0.f, am = .5f, fr = .9f; for (int k = 0; k < 6; k++) { float ve = sat(1.6f - pix * fr * 1.4f); if (ve > 0.f) fino += (ruido(p * fr) - .5f) * am * ve; fr *= .43f; am *= 1.12f; }
    float x = nv + fino * .20f + (l1 - 1.f) * -.10f + (n.y - .70f) * .50f - dib * .085f; x += smoothstep(.80f, .93f, n.y) * .16f; float nie = smoothstep(.47f, .56f, x);
    float ls = max(0.f, log2(pix / (31.f / 2048.f))); float4 sn = nieve.sample(s, f2(p.x, p.z) / 31.f, level(ls)), sn2 = nieve.sample(s, f2(p.z, p.x) / 143.f, level(max(0.f, ls - 2.2f)));
    float3 nb = f3((sn.x + sn2.x) * 2.f - 2.f, 0.f, 2.f - (sn.y + sn2.y) * 2.f) * .38f;
    float polvo = sat((x - .36f) * 4.f) * .35f;                                       // nieve espolvoreada sobre la roca
    float3 blanco = f3(.90f, .925f, .95f) * (.93f + .07f * sat(sn.z));
    m.col = mix(mix(rc, blanco * .8f, polvo * sat(n.y * 2.f)), blanco, nie); m.N = normalize(n + mix(bump * .62f, nb, nie)); m.rug = mix(.8f, .55f, nie); m.f0 = mix(.035f, .02f, nie); if (dot(m.N, d) > -.02f) m.N = normalize(m.N - d * (dot(m.N, d) + .02f)); return m;
  }

  float3 refleja(Mat m, float3 V, float3 L) const {   // GGX más difusa, por el coseno
    float nl = dot(m.N, L), nv = max(dot(m.N, V), .02f); if (nl <= 0.f) return f3(0.f);
    float3 H = normalize(V + L); float a = m.rug * m.rug, a2 = a * a, nh = sat(dot(m.N, H)), q = nh * nh * (a2 - 1.f) + 1.f, F = m.f0 + (1.f - m.f0) * pow(1.f - sat(dot(V, H)), 5.f);
    float g = .5f / max(nl * sqrt(nv * nv * (1.f - a2) + a2) + nv * sqrt(nl * nl * (1.f - a2) + a2), 1e-5f); return (m.col * ((1.f - F) / PI) + m.tono * (a2 / (PI * q * q) * g * F)) * nl;
  }

  // la maqueta: solo la malla, con el dragón pintado por la orientación de cada cara y sus triángulos a la vista
  float3 maqueta(float3 o, float3 d) const {
    Toque h = choca(o, d, 6e4f); if (h.que == 0u) return f3(.012f, .014f, .02f);
    float3 p[3], n; if (h.que == 1u) { uint a = Di[h.tri * 3u], b = Di[h.tri * 3u + 1u], c = Di[h.tri * 3u + 2u]; p[0] = float3(D[a].p); p[1] = float3(D[b].p); p[2] = float3(D[c].p); n = normalize(abre(D[a].n) * (1.f - h.b.x - h.b.y) + abre(D[b].n) * h.b.x + abre(D[c].n) * h.b.y); }
    else { p[0] = float3(T[Ti[h.tri * 3u]].p); p[1] = float3(T[Ti[h.tri * 3u + 1u]].p); p[2] = float3(T[Ti[h.tri * 3u + 2u]].p); n = normalize(cross(p[1] - p[0], p[2] - p[0])); }
    if (dot(n, d) > 0.f) n = -n;
    float w[3] = { 1.f - h.b.x - h.b.y, h.b.x, h.b.y }, ar = length(cross(p[1] - p[0], p[2] - p[0])), pix = h.t * M.ajuste.z, raya = 0.f;
    for (int k = 0; k < 3; k++) { float al = ar / max(length(p[(k + 1) % 3] - p[(k + 2) % 3]), 1e-6f); raya = max(raya, (1.f - smoothstep(.4f, 1.1f, w[k] * al / pix)) * sat(al / pix * .16f - .3f)); }
    float luz = .25f + .75f * sat(-dot(n, d)); float3 c = h.que == 1u ? (n * .62f + f3(.42f)) * luz * .5f : f3(.055f, .06f, .072f) * luz;
    return mix(c, h.que == 1u ? f3(1.f, 1.f, 1.f) * .95f : f3(.16f, .30f, .42f), raya * (h.que == 1u ? .5f : .3f));
  }

  // cómic: colores planos, tramas de puntos y rayado, y la línea de tinta donde cambian la cosa, la hondura o la cara
  float3 cara(Toque h) const { uint a, b, c; float3 w = f3(1.f - h.b.x - h.b.y, h.b.x, h.b.y);
    if (h.que == 1u) { a = Di[h.tri * 3u]; b = Di[h.tri * 3u + 1u]; c = Di[h.tri * 3u + 2u]; return normalize(abre(D[a].n) * w.x + abre(D[b].n) * w.y + abre(D[c].n) * w.z); }
    a = Ti[h.tri * 3u]; b = Ti[h.tri * 3u + 1u]; c = Ti[h.tri * 3u + 2u]; float3 n = normalize(cross(float3(T[b].p) - float3(T[a].p), float3(T[c].p) - float3(T[a].p))); return n.y < 0.f ? -n : n; }
  float3 tinta(float3 o, float3 d, float2 q) const { float3 c = dibujo(o, d, q); float g = lum(c); c = f3(g) + (c - f3(g)) * 1.25f; return f3(max(c.x, 0.f), max(c.y, 0.f), max(c.z, 0.f)) * .62f; }
  float3 dibujo(float3 o, float3 d, float2 q) const {
    Toque h = choca(o, d, 6e4f); float2 z = f2(q.x * 16.f / 9.f, q.y); float linea = 0.f; float3 n = h.que == 0u ? f3(0.f) : cara(h); if (dot(n, d) > 0.f && h.que == 1u) n = -n;
    float g = h.que == 1u ? 3.6f : 2.2f;                                               // grueso del trazo, en píxeles de 1440
    float3 u = normalize(M.ex.xyz), v = normalize(M.ey.xyz); float e = g * length(M.ex.xyz) * 2.f / 2560.f;
    for (int k = 0; k < 4; k++) { float a = PI * (.25f + .5f * float(k)); Toque i = choca(o, normalize(d + (u * cos(a) + v * sin(a)) * e), 6e4f);
      if (i.que != h.que) linea = 1.f; else if (h.que != 0u) { float dz = abs(i.t - h.t) / min(i.t, h.t); float3 ni = cara(i); if (h.que == 1u && dot(ni, d) > 0.f) ni = -ni; float caida = max(-dot(n, d), .08f);
        if (h.que == 1u ? dz > .012f / caida || dot(ni, n) < .55f : dz > .05f / caida) linea = 1.f; } }
    float2 r1 = f2(z.x * .8f + z.y * .6f, z.y * .8f - z.x * .6f) * 48.f, c1 = f2(fract(r1.x) - .5f, fract(r1.y) - .5f); float punto = sqrt(c1.x * c1.x + c1.y * c1.y); float raya = abs(fract((z.x + z.y) * 38.f) - .5f) * 2.f;
    if (h.que == 0u) { // el cielo: rayos que salen del dragón y trama que se abre hacia arriba
      float3 p0 = f3(M.m0.w, M.m1.w, M.m2.w) - o; float zc = dot(p0, M.ez.xyz); float2 c = f2(dot(p0, M.ex.xyz) / dot(M.ex.xyz, M.ex.xyz) / zc * 16.f / 9.f, dot(p0, M.ey.xyz) / dot(M.ey.xyz, M.ey.xyz) / zc), w = z - c; float a = atan2(w.y, w.x) / (2.f * PI) + .5f;
      float ray = fract(a * 22.f) < .5f ? 1.f : 0.f; float3 col = mix(f3(1.f, .62f, .03f), f3(1.f, .34f, .02f), ray); return punto < sat(d.y * 1.6f + .05f) * .75f ? f3(.85f, .05f, .10f) : col; }
    if (linea > 0.f) return f3(.004f, .002f, .010f);
    float3 p, Ng; Mat m; if (h.que == 1u) m = piel(h, d, 2.5f, p, Ng); else m = monte(h, d, h.t * 2.f, p, Ng);
    float3 N = h.que == 1u ? normalize(n + m.N * .9f) : m.N; float l = dot(N, M.sol.xyz); if (l > 0.f && tapa(p + Ng * (.02f + h.t * 2e-5f), M.sol.xyz, 6e4f)) l = 0.f;
    if (h.que == 1u) { bool ala = float(h.tri) >= M.pose.z; if (ala && m.tr.x > .02f && l <= 0.f) l = .30f;
      float3 a = ala ? f3(1.f, .10f, .28f) : f3(.02f, .72f, .52f), b = ala ? f3(.34f, .01f, .30f) : f3(.02f, .10f, .42f); if (pow(sat(dot(N, normalize(M.sol.xyz - d))), 24.f) > .45f && l > 0.f) return f3(1.f, .95f, .60f);
      if (l > .42f) return a; if (l > .10f) return raya < .38f ? b : a; return raya < .22f ? f3(.004f, .002f, .010f) : b; }
    bool nieva = lum(m.col) > .42f; float3 b = f3(.13f, .10f, .62f), a = nieva ? f3(1.7f, 1.6f, 1.35f) : f3(.42f, .20f, .62f); float le = exp(-h.t / 9000.f); b = mix(f3(.62f, .22f, .55f), b, le);
    if (l > .16f) return nieva || raya > .3f ? a : b; if (l > .03f) return punto < .42f ? b : a; return nieva ? b : mix(b, f3(.01f, .005f, .05f), le * .8f);
  }

  float3 camino(float3 o, float3 d, thread uint &s, thread Guia &G) const {
    float3 L = f3(0.f), P = f3(1.f); float rec = 0.f; int nb = int(M.ajuste.w) % 100;
    for (int b = 0; b <= nb; b++) {
      Toque h = choca(o, d, 6e4f);
      if (b == 0) { G.h = h; G.V = -d; }
      if (b == 0 && arde()) { float3 T; L += fuego(o, d, h.que == 0u ? 100.f : h.t, s, T); P = P * T; }
      if (h.que == 0u) { float3 c = b > 0 ? suave(d) : firmamento(d); if (b == 0 && dot(d, M.sol.xyz) > M.sol.w) c += sol() / (2.f * PI * (1.f - M.sol.w)); L += P * c; break; }
      if (b == 0 || h.t > 300.f) L += P * bruma(o, d, h.t, s);
      P = P * pasa(o, d, h.t); rec += h.t; float3 p, Ng; Mat m;
      if (h.que == 1u) m = piel(h, d, max(0.f, log2(rec * M.ajuste.z / .0052f)), p, Ng); else m = monte(h, d, rec * (b == 0 ? 1.f : 4.f), p, Ng);
      if (b == 0) { G.m = m; G.p = p; if (h.que == 2u && nb == 3) nb = 2; }   // en vuelo, la montaña rebota una vez menos que el dragón
      float eps = h.que == 1u ? .004f : .02f + h.t * 2e-5f; float3 V = -d, pf = p + Ng * eps, pd = p - Ng * eps;
      float3 l = cono(M.sol.xyz, M.sol.w, f2(azar(s), azar(s))); float cg = dot(Ng, l); float3 f = f3(0.f);
      if (cg > 0.f) f = refleja(m, V, l); else if (m.tr.x > 0.f) f = m.tr / PI * (-cg);
      if (lum(f) > 0.f && !tapa(cg > 0.f ? pf : pd, l, 6e4f)) { float3 c = P * f * sol(); if (b > 0) c = c * min(1.f, M.ajuste.y / max(lum(c), 1e-4f)); L += c; }
      if (arde()) {   // la llamarada alumbra: un punto suyo al azar
        float k = largo(); float3 q = M.esol.xyz + M.aire.xyz * (.15f + azar(s) * k * .7f) - p; float r2 = dot(q, q), r = sqrt(r2); q = q / r; if (dot(Ng, q) > 0.f || m.tr.x > 0.f) { float cq = dot(Ng, q); float3 g = cq > 0.f ? refleja(m, V, q) : m.tr / PI * (-cq);
          if (lum(g) > 0.f && !tapa(cq > 0.f ? pf : pd, q, r * .98f)) { float3 c = P * g * f3(1.f, .30f, .045f) * (smoothstep(0.f, .4f, M.esol.w) * (5.f + 9.f * min(k, 8.f)) * (.85f + .3f * ruido(f3(M.esol.w * 17.f, 0.f, 0.f))) / (r2 + .12f)); L += c * min(1.f, 6.f / max(lum(c), 1e-4f)); } } }
      if (b == nb) break;
      // siguiente rebote
      float F = m.f0 + (1.f - m.f0) * pow(1.f - sat(dot(V, m.N)), 5.f) * (1.f - m.rug * .7f), ps = m.f0 > .5f ? 1.f : clamp(F * 2.f, .08f, .6f), pt = lum(m.tr) > 0.f ? .35f * (1.f - ps) : 0.f, u = azar(s);
      if (u < ps) { float a = m.rug * m.rug, x = azar(s), y = azar(s), c = sqrt((1.f - x) / (1.f + (a * a - 1.f) * x)), sn = sqrt(max(0.f, 1.f - c * c)); float3 A, B; base(m.N, A, B); float3 H = A * (cos(2.f * PI * y) * sn) + B * (sin(2.f * PI * y) * sn) + m.N * c; d = reflect(d, H);
        float nl = dot(m.N, d), nv = max(dot(m.N, V), .02f), vh = sat(dot(V, H)); if (nl <= 0.f || dot(Ng, d) <= 0.f) break; float a2 = a * a, g = .5f / max(nl * sqrt(nv * nv * (1.f - a2) + a2) + nv * sqrt(nl * nl * (1.f - a2) + a2), 1e-5f);
        P = P * m.tono * ((m.f0 + (1.f - m.f0) * pow(1.f - vh, 5.f)) * g * nl * 4.f * vh / max(c, 1e-3f) / ps); o = pf; }
      else if (u < ps + pt) { d = coseno(-Ng, f2(azar(s), azar(s))); P = P * m.tr / pt; o = pd; }
      else { d = coseno(m.N, f2(azar(s), azar(s))); if (dot(Ng, d) <= 0.f) break; P = P * m.col * ((1.f - F) / (1.f - ps - pt)); o = pf; }
      float k = max(P.x, max(P.y, P.z)); if (k > 6.f) P = P * (6.f / k);
      if (b > 1) { float q = clamp(k, .05f, .97f); if (azar(s) > q) break; P = P / q; }
    }
    return L;
  }

  float3 pixel(uint2 g, thread uint &s) const {
    float jx = azar(s) + azar(s) - .5f, jy = azar(s) + azar(s) - .5f;                 // filtro de tienda
    float2 q = f2((float(g.x) + jx) / float(M.num.x) * 2.f - 1.f, 1.f - (float(g.y) + jy) / float(M.num.y) * 2.f);
    float3 d = M.ez.xyz + M.ex.xyz * q.x + M.ey.xyz * q.y; float r = sqrt(azar(s)) * M.ex.w, f = 2.f * PI * azar(s);
    float3 u = normalize(M.ex.xyz), v = normalize(M.ey.xyz), k = u * (r * cos(f)) + v * (r * sin(f)); if (M.ajuste.w < 0.f) return maqueta(M.ojo.xyz, normalize(d));
    if (aspecto() == 2) return tinta(M.ojo.xyz, normalize(d), q);
    if (aspecto() == 3) { Toque h = choca(M.ojo.xyz, normalize(d), 6e4f); return f3(h.que == 0u ? 1.f : min(log2(1.f + length(M.ojo.xyz + normalize(d) * h.t - f3(M.m0.w, M.m1.w, M.m2.w)) * .5f) / 15.f, .99f)); }
    Guia G; return camino(M.ojo.xyz + k, normalize(d * M.ez.w - k), s, G);
  }
};

// en vuelo: un rayo por píxel y, con él, las guías que MetalFX necesita para limpiarlo y ampliarlo
inline float2 cae(float3 v, float4 ex, float4 ey, float4 ez, float2 tam) { float z = max(dot(v, ez.xyz), 1e-4f); return f2(dot(v, ex.xyz) / dot(ex.xyz, ex.xyz) / z * .5f + .5f, .5f - dot(v, ey.xyz) / dot(ey.xyz, ey.xyz) / z * .5f) * tam; }
struct Salida { float3 luz, mate, brillo, cara; float2 mueve; float hondo, rugoso; };
inline Salida otea(thread const Escena &E, uint2 g, constant Antes &A, device const Vp *Da) {
  constant Marco &M = E.M; device const uint *Di = E.Di;
  uint s = mezcla(g.y * M.num.x + g.x, M.num.z); float2 tam = f2(float(M.num.x), float(M.num.y)), q = f2((float(g.x) + .5f + A.tiembla.x) / tam.x * 2.f - 1.f, 1.f - (float(g.y) + .5f + A.tiembla.y) / tam.y * 2.f);
  float3 d = normalize(M.ez.xyz + M.ex.xyz * q.x + M.ey.xyz * q.y); Guia G; float3 c = f3(0.f); int n = 1;
  for (int k = 0; k < n; k++) { float3 e = E.camino(M.ojo.xyz, d, s, G); if (!(lum(e) >= 0.f && lum(e) < 1e6f)) e = f3(0.f); c += e * min(1.f, 12.f / max(lum(e), 1e-4f)); if (k == 0 && G.h.que == 1u) n = max(1, int(A.tiembla.z)); }
  c = c / float(n); float3 v = d, va = d, N = -d, dif = f3(1.f), esp = f3(0.f); float z = 0.f, rug = 1.f;   // el cielo está en el infinito: solo cuenta el giro
  if (G.h.que != 0u) {
    float3 p = G.p, pa = p; if (G.h.que == 1u) { uint a = Di[G.h.tri * 3u], b = Di[G.h.tri * 3u + 1u], e = Di[G.h.tri * 3u + 2u]; pa = float3(Da[a].p) * (1.f - G.h.b.x - G.h.b.y) + float3(Da[b].p) * G.h.b.x + float3(Da[e].p) * G.h.b.y; }
    v = p - M.ojo.xyz; va = pa - A.ojo.xyz; z = 1.f / max(dot(v, M.ez.xyz), 1.f); N = G.m.N; rug = G.m.rug; dif = tope3(G.m.col + G.m.tr, 1.f); esp = f3(G.m.f0 + (1.f - G.m.f0) * pow(1.f - sat(dot(N, G.V)), 5.f) * (1.f - rug * .7f)); }
  float2 mv = cae(va, A.ex, A.ey, A.ez, tam) - cae(v, M.ex, M.ey, M.ez, tam);
  Salida r; r.luz = c; r.mate = dif; r.brillo = esp; r.cara = N; r.mueve = mv; r.hondo = z; r.rugoso = rug; return r;
}

#ifdef __METAL_VERSION__
kernel void traza(uint2 g [[thread_position_in_grid]], constant Marco &M [[buffer(0)]], device const Vp *D [[buffer(1)]], device const uint *Di [[buffer(2)]], device const Vt *T [[buffer(3)]], device const uint *Ti [[buffer(4)]],
  primitive_acceleration_structure ad [[buffer(5)]], primitive_acceleration_structure at [[buffer(6)]], device float4 *suma [[buffer(7)]],
  texture2d<float> cC [[texture(0)]], texture2d<float> cN [[texture(1)]], texture2d<float> cO [[texture(2)]], texture2d<float> aC [[texture(3)]], texture2d<float> aN [[texture(4)]], texture2d<float> aO [[texture(5)]],
  texture2d<float> roca [[texture(6)]], texture2d<float> nieve [[texture(7)]], texture2d<float> cielo [[texture(8)]], texture2d<float> orto [[texture(9)]]) {
  Escena E { M, D, Di, T, Ti, ad, at, cC, cN, cO, aC, aN, aO, roca, nieve, cielo, orto };
  uint i = g.y * M.num.x + g.x, s = mezcla(i, M.num.z); float3 c = E.pixel(g, s); if (!(lum(c) >= 0.f && lum(c) < 1e6f)) c = f3(0.f);
  suma[i] = (M.num.w == 0u ? float4(0.f) : suma[i]) + f4(c, 1.f);
}

kernel void vuela(uint2 g [[thread_position_in_grid]], constant Marco &M [[buffer(0)]], device const Vp *D [[buffer(1)]], device const uint *Di [[buffer(2)]], device const Vt *T [[buffer(3)]], device const uint *Ti [[buffer(4)]],
  primitive_acceleration_structure ad [[buffer(5)]], primitive_acceleration_structure at [[buffer(6)]], constant Antes &A [[buffer(7)]], device const Vp *Da [[buffer(8)]],
  texture2d<float> cC [[texture(0)]], texture2d<float> cN [[texture(1)]], texture2d<float> cO [[texture(2)]], texture2d<float> aC [[texture(3)]], texture2d<float> aN [[texture(4)]], texture2d<float> aO [[texture(5)]],
  texture2d<float> roca [[texture(6)]], texture2d<float> nieve [[texture(7)]], texture2d<float> cielo [[texture(8)]], texture2d<float> orto [[texture(9)]],
  texture2d<float, access::write> luz [[texture(10)]], texture2d<float, access::write> hondo [[texture(11)]], texture2d<float, access::write> mueve [[texture(12)]], texture2d<float, access::write> mate [[texture(13)]],
  texture2d<float, access::write> brillo [[texture(14)]], texture2d<float, access::write> cara [[texture(15)]], texture2d<float, access::write> rugoso [[texture(16)]]) {
  Escena E { M, D, Di, T, Ti, ad, at, cC, cN, cO, aC, aN, aO, roca, nieve, cielo, orto };
  Salida r = otea(E, g, A, Da);
  luz.write(f4(r.luz, 1.f), g); hondo.write(float4(r.hondo), g); mueve.write(float4(r.mueve.x, r.mueve.y, 0.f, 0.f), g); mate.write(f4(r.mate, 1.f), g); brillo.write(f4(r.brillo, 1.f), g); cara.write(f4(r.cara, 0.f), g); rugoso.write(float4(r.rugoso), g);
}

// los triángulos del abanico de montañas: siempre los mismos, así que no viajan en el fichero
kernel void indices(uint2 g [[thread_position_in_grid]], constant uint &nc [[buffer(0)]], device uint *I [[buffer(1)]]) {
  uint a = g.y * nc + g.x, b = g.y * nc + (g.x + 1u) % nc, k = a * 6u; I[k] = a; I[k + 1u] = b; I[k + 2u] = a + nc; I[k + 3u] = b; I[k + 4u] = b + nc; I[k + 5u] = a + nc;
}

// de luz a imagen: respuesta de película (ACES, ajuste de Stephen Hill)
inline float4 pelicula(float3 c) {
  float3 v = f3(dot(c, f3(.59719f, .35458f, .04823f)), dot(c, f3(.076f, .90834f, .01566f)), dot(c, f3(.0284f, .13383f, .83777f)));
  v = (v * (v + f3(.0245786f)) - f3(.000090537f)) / (v * (v * .983729f + f3(.432951f)) + f3(.238081f));
  c = f3(dot(v, f3(1.60475f, -.53108f, -.07367f)), dot(v, f3(-.10208f, 1.10813f, -.00605f)), dot(v, f3(-.00327f, -.07276f, 1.07602f)));
  return f4(pow(clamp(c, f3(0.f), f3(1.f)), f3(1.f / 2.2f)), 1.f);
}
kernel void revela(uint2 g [[thread_position_in_grid]], constant Marco &M [[buffer(0)]], device const float4 *suma [[buffer(1)]], texture2d<float, access::write> sale [[texture(0)]]) {
  if (g.x >= sale.get_width() || g.y >= sale.get_height()) return; float4 a = suma[g.y * M.num.x + g.x]; sale.write(pelicula(a.xyz / max(a.w, 1.f) * M.ajuste.x), g);
}
kernel void revela_vuelo(uint2 g [[thread_position_in_grid]], constant Marco &M [[buffer(0)]], texture2d<float> luz [[texture(0)]], texture2d<float, access::write> sale [[texture(1)]]) {
  if (g.x >= sale.get_width() || g.y >= sale.get_height()) return; sale.write(pelicula(max(luz.read(g).xyz, f3(0.f)) * M.ajuste.x), g);
}
#endif
