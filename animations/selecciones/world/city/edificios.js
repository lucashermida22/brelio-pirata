// Edificios: prototipos de manzana instanciados. La altura de cada casa la decide el shader con la semilla de la manzana,
// así con pocas mallas no hay dos manzanas iguales. Fachadas, balcones, persianas, tiendas e interiores son procedurales.
import { Malla, azar } from './malla.js';
import { GLSL, nivel } from './plano.js';

const PB = 4.2, PISO = 3.15, MAXP = 8;
// tipos de cara
const CALLE = 0, PATIO = 1, AZOTEA = 2, MEDIANERA = 3, OBRA = 4, BALCON = 5, LOSA = 6, TEJADO = 7, CHAPA = 8, MURO_CORTINA = 11;

class Manzana extends Malla {
  // vértice: id de casa, si cuelga del techo, planta (balcones) y nº de huecos
  w(x, y, z, n, u, v, L, tipo, id, top, planta = 0, vanos = 0) { this.col = [id, top ? 255 : 0, planta, vanos]; return this.v(x, y, z, n[0], n[1], n[2], u, v, L, tipo); }
  q(P, n, U, L, tipo, id, tops, planta = 0, vanos = 0) {
    const o = this.nv; P.forEach((p, k) => this.w(p[0], p[1], p[2], n, U[k][0], U[k][1], L, tipo, id, tops[k], planta, vanos)); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  pared(a, b, y0, y1, tipo, id, t0 = 0, t1 = 1, vanos = 0, u0 = 0) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    this.q([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [-dz, 0, dx], [[u0, 0], [u0 + L, 0], [u0 + L, 1], [u0, 1]], L, tipo, id, [t0, t0, t1, t1], 0, vanos);
  }
  tapa(pts, y, tipo, id, top = 1) {
    const o = this.nv; for (const p of pts) this.w(p[0], y, p[1], [0, 1, 0], p[0], p[1], 0, tipo, id, top); for (let k = 1; k < pts.length - 1; k++) this.i.push(o, o + k, o + k + 1);
  }
  bulto(x, z, w, h, d, tipo, id, y = 0, ry = 0) { // caja sobre la azotea
    const c = Math.cos(ry), s = Math.sin(ry), e = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([a, b]) => [x + c * a + s * b, z - s * a + c * b]);
    for (let k = 0; k < 4; k++) this.pared(e[k], e[(k + 1) % 4], y, y + h, tipo, id, 1, 1); this.tapa(e, y + h, tipo, id);
  }
  // edificio de planta convexa: pts y tipo de cada lado
  casa(id, pts, tipos, R, { fino = 1, tejado = 0, balcones = 1 } = {}) {
    const n = pts.length; let cx = 0, cz = 0; for (const p of pts) { cx += p[0] / n; cz += p[1] / n; }
    const peto = tejado ? 0 : .95;
    for (let k = 0; k < n; k++) {
      const a = pts[k], b = pts[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = tipos[k], van = t === CALLE || t === PATIO ? Math.max(1, Math.round(L / (2.5 + R() * 1.1))) : 0;
      this.pared(a, b, 0, peto, t, id, 0, 1, van);
      if (fino && peto) { const q = p => [p[0] + (cx - p[0]) * .025, p[1] + (cz - p[1]) * .025]; this.pared(q(b), q(a), 0, peto, OBRA, id, 1, 1); }
      if (fino && t === CALLE && balcones && L > 5) {
        const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz, nz = dx, s = .95, A = [a[0] + nx * s, a[1] + nz * s], B = [b[0] + nx * s, b[1] + nz * s];
        for (let p = 0; p < MAXP; p++) {
          const U = [[0, 0], [L, 0], [L, 1.12], [0, 1.12]], T = [0, 0, 0, 0];
          this.q([[A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], 1.12, B[1]], [A[0], 1.12, A[1]]], [nx, 0, nz], U, L, BALCON, id, T, p + 1, van);
          this.q([[A[0], .05, A[1]], [B[0], .05, B[1]], [b[0], .05, b[1]], [a[0], .05, a[1]]], [0, 1, 0], [[0, s], [L, s], [L, 0], [0, 0]], L, LOSA, id, T, p + 1, van);
          this.q([[a[0], 0, a[1]], [b[0], 0, b[1]], [B[0], 0, B[1]], [A[0], 0, A[1]]], [0, -1, 0], [[0, 0], [L, 0], [L, s], [0, s]], L, LOSA, id, T, p + 1, van);
        }
      }
    }
    if (tejado) { // a dos aguas, cumbrera paralela al primer lado
      const h = tejado, [a, b, c, d] = pts, m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], e = m(b, c), f = m(a, d), al = .35;
      const fal = (p, q, r, s) => { // p,q alero; r,s cumbrera
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), W = Math.hypot(s[0] - p[0], s[1] - p[1]), dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L, nx = -dz * h, nz = dx * h, l = Math.hypot(nx, W, nz), o = [-dz * al, dx * al];
        this.q([[p[0] + o[0], -.1, p[1] + o[1]], [q[0] + o[0], -.1, q[1] + o[1]], [r[0], h, r[1]], [s[0], h, s[1]]], [nx / l, W / l, nz / l], [[0, 0], [L, 0], [L, W], [0, W]], L, TEJADO, id, [1, 1, 1, 1]);
      };
      fal(a, b, e, f); fal(c, d, f, e);
      for (const [p, q, r] of [[b, c, e], [d, a, f]]) { const o = this.nv, l = Math.hypot(q[0] - p[0], q[1] - p[1]), N = [-(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l]; this.w(p[0], 0, p[1], N, 0, 0, l, MEDIANERA, id, 1); this.w(q[0], 0, q[1], N, l, 0, l, MEDIANERA, id, 1); this.w(r[0], h, r[1], N, l / 2, 0, l, MEDIANERA, id, 1); this.i.push(o, o + 1, o + 2); }
      if (fino) this.bulto(cx + (R() - .5) * 3, cz + (R() - .5) * 2, .7, 1.4, .6, OBRA, id, h - .5);
    } else {
      this.tapa(pts, 0, AZOTEA, id);
      if (fino) {
        const g = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]), y = () => (R() - .5) * 7;
        this.bulto(cx + (R() - .5) * 4, cz + (R() - .5) * 4, 3.2 + R() * 2, 2.7, 3 + R() * 2.4, OBRA, id, 0, -g);
        for (let k = 0; k < 3; k++) { const x = cx + y(), z = cz + y(); if (R() < .75) this.bulto(x, z, 1.1, .95, .55, CHAPA, id, .15, -g + (R() < .5 ? 0 : 1.57)); }
        if (R() < .4) { const x = cx + y() * .7, z = cz + y() * .7; this.bulto(x, z, 1.5, 1.6, 1.5, CHAPA, id, 1.1, .4); }
        for (let k = 0; k < 2; k++) if (R() < .8) this.antena(cx + y() * .8, cz + y() * .8, 3 + R() * 3.5, id, R() * 3);
      }
    }
  }
  antena(x, z, h, id, g) {
    const c = Math.cos(g), s = Math.sin(g), r = .045, tira = (a, b, ya, yb, e) => this.q([[a[0], ya - e, a[1]], [b[0], yb - e, b[1]], [b[0], yb + e, b[1]], [a[0], ya + e, a[1]]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 1, CHAPA, id, [1, 1, 1, 1]);
    this.q([[x - r, 0, z], [x + r, 0, z], [x + r, h, z], [x - r, h, z]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 1, CHAPA, id, [1, 1, 1, 1]);
    this.q([[x, 0, z - r], [x, 0, z + r], [x, h, z + r], [x, h, z - r]], [1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 1, CHAPA, id, [1, 1, 1, 1]);
    tira([x - c * .9, z - s * .9], [x + c * .9, z + s * .9], h - .3, h - .3, r); for (let k = -1; k < 2; k++) tira([x + c * k * .7 - s * .4, z + s * k * .7 + c * .4], [x + c * k * .7 + s * .4, z + s * k * .7 - c * .4], h - .3, h - .3, r * .8);
  }
}

const giro = (p, k) => { for (let i = 0; i < k; i++) p = [p[1], -p[0]]; return p; };
function ensanche(seed, fino) {
  const m = new Manzana(), R = azar(seed), B = 49, D = 27, C = 34; let id = 1;
  for (let k = 0; k < 4; k++) {
    const g = p => giro(p, k), n = fino ? 3 + (R() < .5 ? 1 : 0) : 2, c = [-D]; let s = 0; const w = Array.from({ length: n }, () => .75 + R() * .6); for (const v of w) s += v; let a = -D; for (const v of w) c.push(a += v / s * 2 * D);
    for (let j = 0; j < n; j++) { const f = D - 1 + R() * 5, x0 = c[j], x1 = c[j + 1]; m.casa(id++, [[x0, B], [x1, B], [x1, f], [x0, f]].map(g), [CALLE, MEDIANERA, PATIO, MEDIANERA], R, { fino }); }
    m.casa(id++, [[D, B], [C, B], [B, C], [B, D], [D, D]].map(g), [CALLE, CALLE, CALLE, MEDIANERA, MEDIANERA], R, { fino });
  }
  // nave baja en el patio de manzana
  const e = [[-15, 12], [13, 12], [13, -14], [-15, -14]]; for (let k = 0; k < 4; k++) m.pared(e[k], e[(k + 1) % 4], 0, 4.4, MEDIANERA, 0, 0, 0); m.tapa(e, 4.4, AZOTEA, 0, 0);
  return m;
}
function viejo(seed, fino) {
  const m = new Manzana(), R = azar(seed), X = 32, Z = 25; let id = 1;
  for (const k of [0, 2]) { let x = -X; while (x < X - 4) { let w = 6.5 + R() * 6; if (X - x - w < 6) w = X - x; const f = 1.5 + R() * 5, z = Z - (R() < .3 ? R() * 1.2 : 0), t = R() < .72 ? 1.7 + R() * 1.1 : 0; m.casa(id++, [[x, z], [x + w, z], [x + w, f], [x, f]].map(p => giro(p, k)), [CALLE, x + w > X - 1 ? CALLE : MEDIANERA, PATIO, x < 1 - X ? CALLE : MEDIANERA], R, { fino, tejado: t, balcones: R() < .6 }); x += w; } }
  return m;
}
function moderno(seed, fino) {
  const m = new Manzana(), R = azar(seed), v = seed % 3; let id = 1; const c = (x, z, w, d) => m.casa(id++, [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]], [CALLE, CALLE, CALLE, CALLE], R, { fino, balcones: fino });
  if (v === 0) for (const z of [-28, 0, 28]) c((R() - .5) * 14, z, 74, 13); else if (v === 1) for (const x of [-32, 0, 32]) for (const z of [-22, 22]) c(x, z, 21, 21); else { c(-36, 0, 14, 70); c(4, 27, 54, 14); c(8, -24, 24, 24); c(38, -22, 17, 26); }
  return m;
}
function suelto(seed, fino) {
  const m = new Manzana(), R = azar(seed), w = 13 + R(), d = 11 + R() * 2, x = seed % 2 ? 4 : 0;
  m.casa(1, [[-w, d], [x, d], [x, -d], [-w, -d]], [CALLE, MEDIANERA, CALLE, CALLE], R, { fino }); m.casa(2, [[x, d], [w, d], [w, -d + 2], [x, -d + 2]], [CALLE, CALLE, CALLE, MEDIANERA], R, { fino, tejado: seed % 3 ? 0 : 2 });
  return m;
}
export const PROTOS = { ensanche, viejo, moderno, suelto };
// a partir de 900 m del vuelo, cajas peladas: la fachada la sigue pintando el mismo shader
const crujia = (m, R) => (id, x0, x1, z0, z1, k, lados) => m.casa(id, [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(p => giro(p, k)), lados, R, { fino: 0 });
export const LEJOS = {
  ensanche() { const m = new Manzana(), c = crujia(m, azar(3)); for (let k = 0; k < 4; k++) c(k + 1, -49, 32, 32, 49, k, [CALLE, MEDIANERA, PATIO, CALLE]); return m; },
  moderno() { const m = new Manzana(), c = crujia(m, azar(4)); [[-34, 3], [0, -4], [34, 2]].forEach(([z, x], i) => c(i + 1, x - 37, x + 37, z - 7, z + 7, 0, [CALLE, CALLE, CALLE, CALLE])); return m; },
  suelto() { const m = new Manzana(); crujia(m, azar(5))(1, -13, 13, -11, 11, 0, [CALLE, CALLE, CALLE, CALLE]); return m; },
};

// torres de oficinas sueltas: [x, z, lado, alto, giro, afinado]
export const TORRES = [[196, -865, 40, 236, .4, .82], [286, -905, 38, 249, .1, .7], [208, -965, 42, 224, .8, 1], [296, -985, 37, 208, .5, .9], [-655, -575, 34, 128, .3, .9], [-618, -538, 26, 92, 1, 1]];
export function torres() {
  const m = new Manzana(); let id = 100;
  for (const [x, z, a, h, g, af] of TORRES) {
    const y = nivel(Math.hypot(x, z)), c = Math.cos(g), s = Math.sin(g), pl = k => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([p, q]) => [x + (c * p + s * q) * a / 2 * k, z + (-s * p + c * q) * a / 2 * k]);
    const N = 6; for (let i = 0; i < N; i++) { const A = pl(1 + (af - 1) * i / N), B = pl(1 + (af - 1) * (i + 1) / N), y0 = y + h * i / N, y1 = y + h * (i + 1) / N;
      for (let k = 0; k < 4; k++) { const a0 = A[k], a1 = A[(k + 1) % 4], b0 = B[k], b1 = B[(k + 1) % 4], L = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), nx = -(a1[1] - a0[1]) / L, nz = (a1[0] - a0[0]) / L; m.q([[a0[0], y0, a0[1]], [a1[0], y0, a1[1]], [b1[0], y1, b1[1]], [b0[0], y1, b0[1]]], [nx, 0, nz], [[0, 0], [L, 0], [L, 1], [0, 1]], h, MURO_CORTINA, id, [0, 0, 0, 0]); } }
    const T = pl(af), Q = pl(af * .6); m.tapa(T, y + h, OBRA, id, 0); for (let k = 0; k < 4; k++) m.pared(Q[k], Q[(k + 1) % 4], y + h, y + h + 9, CHAPA, id, 0, 0); id++;
  }
  return m;
}

const GL = GLSL + `
uniform float uBrillo;
float cPisos(float id, vec4 I){ return clamp(floor(I.y+(cH(vec2(id*7.31+1.,I.x*913.7))-.45)*I.z+.5),2.,18.); }
`;
const VERT = `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){
  float id=floor(aCol.r*255.+.5), pl=floor(aCol.b*255.+.5), k=aUV2.y;
  if(k<10.5){
    float n=cPisos(id,iData);
    if(pl>.5){ if(pl>n+.5||(id<.5)) P=vec3(0.,-9.,0.); else P.y+=${PB}+(pl-1.)*${PISO}; }
    else if(aCol.g>.5) P.y+=${PB}+n*${PISO};
    if(k<1.5||(k>2.5&&k<4.5)) uv.y=P.y;
  } else uv.y=P.y;
}`;
const SURF = `
vec3 cPared(vec3 h,float st){
  vec3 c = h.x<.22?vec3(.52,.40,.25): h.x<.42?vec3(.60,.53,.42): h.x<.56?vec3(.50,.30,.20): h.x<.70?vec3(.62,.60,.56): h.x<.84?vec3(.30,.115,.065): vec3(.36,.35,.33);
  if(st>1.5) c=mix(c,vec3(.42,.40,.37),.55);
  return c*(.75+.4*h.y);
}
// interior de una habitación visto a través de la ventana (caja con paredes, techo, suelo y una lámpara)
vec3 cCuarto(vec3 p,vec3 d,float w,vec3 h,vec3 luz){
  vec3 lim=vec3(d.x>0.?w:-w, d.y>0.?2.75:0., 4.2);
  vec3 t=(lim-p)/(abs(d)+1e-4)*vec3(d.x>0.?1.:-1.,d.y>0.?1.:-1.,1.);
  float k=min(t.x,min(t.y,t.z)); vec3 q=p+d*k;
  vec3 mur=mix(vec3(.62,.55,.45),vec3(.45,.55,.58),step(.7,h.x)); mur=mix(mur,vec3(.6,.32,.22),step(.88,h.y));
  vec3 c = k==t.y ? (d.y>0.?vec3(.8):vec3(.28,.17,.09)) : mur;
  if(k==t.z){ float x=q.x/w; c*=1.-.55*cBox(q.y,1.1,1.9,.05)*cBox(x,h.z-.75,h.z-.15,.05); c*=1.-.6*step(q.y,.85)*cBox(x,-h.x,.8*h.y,.04); }
  vec3 L=vec3(0.,2.35,2.); float dd=dot(q-L,q-L);
  return luz*c*(1.7/(.7+dd));
}
void surf(inout Surface s){
  float id=floor(vCol.r*255.+.5), k=floor(vUV2.y+.5), L=vUV2.x, van=max(1.,floor(vCol.a*255.+.5));
  vec4 I=vInst; float st=floor(I.w), luz=fract(I.w); vec2 uv=vUV, fw=max(fwidth(uv),vec2(1e-4)); float dist=length(vWP-uCam);
  vec3 h=cH3(vec2(id*3.17+2.,I.x*517.3)); vec3 wall=cPared(h,st);
  vec3 farola=mix(cSodio,cLed,step(.45,luz));
  s.rough=.86; s.metal=0.;
  float detalle=1.-smoothstep(140.,420.,dist);
  if(k<1.5){                                                   // fachada
    float pisos=cPisos(id,I), H=${PB}+pisos*${PISO}, bay=L/van;
    float y=uv.y-${PB}; vec2 c=vec2(floor(uv.x/bay),floor(y/${PISO})), f=vec2(fract(uv.x/bay)*bay,fract(y/${PISO})*${PISO});
    float puerta=step(.35,h.z)*step(k,.5), ww=mix(.5,.8,h.y)+(st>1.5?.25:0.), y0=mix(.95,.12,puerta), y1=2.45;
    float sucio=cF(uv*vec2(.35,.12)+id); wall*=.78+.4*sucio; wall*=1.-.25*exp(-max(H-uv.y,0.)*1.5)*cN(vec2(uv.x*2.,1.));
    float grano=detalle*(cN(uv*9.)-.5); wall*=1.+.18*grano;
    vec3 em=vec3(0.);
    vec3 hw=cH3(c*vec2(1.37,7.91)+vec2(id*13.1+k*31.,I.x*311.));
    float prob=(.17+.22*h.y)*(st>1.5?1.2:1.); 
    if(uv.y>${PB}&&uv.y<H-.02){
      float m=cBox(f.x,bay*.5-ww,bay*.5+ww,fw.x)*cBox(f.y,y0,y1,fw.y);
      float marco=cBox(f.x,bay*.5-ww-.13,bay*.5+ww+.13,fw.x)*cBox(f.y,y0-.12,y1+.16,fw.y)-m;
      float on=step(hw.x,prob); vec3 tono=hw.y<.68?vec3(1.,.60,.27):hw.y<.86?vec3(1.,.80,.55):vec3(.78,.90,1.);
      if(hw.y>.965) tono=vec3(.35,.5,1.)*(.7+.5*cN(vec2(uTime*5.+id,c.x)));    // la tele
      float per=hw.z<.45?0.:(hw.z-.45)*1.75; per=on>.5?min(per,.72):per; float cierre=step(y1-per*(y1-y0),f.y);   // persiana
      float slat=.75+.25*sin(f.y*48.)*step(fw.y,.05);
      vec3 vid=vec3(.012,.014,.018);
      vec3 dentro=tono*mix(1.2,.8,hw.z);
      if(dist<330.){
        vec3 T=normalize(cross(vec3(0.,1.,0.),vN)), V=normalize(vWP-uCam); vec3 d=vec3(dot(V,T),V.y,max(-dot(V,vN),.02));
        vec3 r=cCuarto(vec3(f.x-bay*.5,f.y,0.),d,bay*.5,cH3(c+id*3.+hw.xy),tono*3.6);
        float cort=smoothstep(ww*.35,ww*.55,abs(f.x-bay*.5)+.1*sin(f.y*2.+hw.z*9.))*step(.4,hw.y); r=mix(r,tono*.62*(.85+.15*sin(f.x*60.)),cort*.8);
        dentro=mix(r,dentro,smoothstep(200.,330.,dist));
      }
      float parte=1.-.85*(cBox(f.x,bay*.5-.035,bay*.5+.035,fw.x)); 
      vec3 cv=mix(dentro*on*parte*1.35,vec3(0.),cierre);
      vec3 av=mix(vid,vec3(.33,.31,.27)*slat,cierre);
      // de lejos, promedio con chispas para que no parpadee
      float lej=smoothstep(.45,1.3,max(fw.x/bay,fw.y/${PISO})); float area=2.*ww*(y1-y0)/(bay*${PISO});
      vec2 g=floor(c/vec2(3.,2.)); float chispa=pow(cH(g+id*7.+I.x*91.),3.)*3.6;
      em+=mix(cv*m,vec3(1.,.66,.36)*prob*area*1.0*chispa,lej);
      s.albedo=mix(wall,wall*1.25,marco*step(h.x,.6)); s.albedo=mix(s.albedo,av,mix(m,area,lej));
      s.rough=mix(.86,mix(.08,.6,cierre),m*(1.-lej)); s.ao=1.-.35*m;
      s.albedo*=1.-.3*cBox(f.y,3.0,3.15,fw.y)*step(.3,h.y);        // imposta
      if(puerta>.5&&dist>260.) { float b=cBox(f.y,0.,1.05,fw.y)*cBox(f.x,bay*.5-ww-.3,bay*.5+ww+.3,fw.x); em*=1.-.45*b*(1.-lej); s.albedo*=1.-.4*b*(1.-lej); }
      // rótulo vertical de neón: bares, bingos y pensiones
      if(h.x>.93&&k<.5){ vec2 q=uv-vec2(1.3,6.6); float ma=step(abs(q.x),.34)*step(abs(q.y),1.75); vec3 ne=h.y<.4?vec3(2.6,.12,.7):h.y<.7?vec3(2.4,.9,.08):vec3(.1,.9,2.6); em=mix(em,ne*(.10+.9*step(.42,cN(vec2(q.x*9.+id,q.y*4.6)))*step(abs(q.x),.24))*(.55+.45*step(.12,fract(uTime*.7+h.z*5.))),ma); }
    } else if(uv.y<=${PB}&&k<.5){                                  // locales a pie de calle
      float nl=max(1.,floor(L/6.5)), a=L/nl, x=fract(uv.x/a)*a, n=floor(uv.x/a); vec3 q=cH3(vec2(n*3.7+id,I.x*77.)); 
      float vit=cBox(x,.5,a-.5,fw.x)*cBox(uv.y,.45,2.9,fw.y), rot=cBox(x,.4,a-.4,fw.x)*cBox(uv.y,3.05,3.75,fw.y), ab=step(q.x,.42);
      vec3 ct=q.y<.5?vec3(1.,.78,.5):q.y<.8?vec3(.9,.95,1.):vec3(1.,.45,.3);
      float cosas=.55+.45*cN(vec2(x*3.,uv.y*4.)+q.xy*40.); float per2=.7+.3*sin(uv.y*38.)*step(fw.y,.06);
      em+=vit*ab*ct*1.5*cosas*(.6+.5*smoothstep(.4,2.9,uv.y)); s.albedo=mix(wall*.55,mix(vec3(.2)*per2*(.6+.8*cF(uv*1.3+q.xy*9.)),vec3(.02),ab),vit);
      vec3 cr=.5+.5*cos(6.283*(q.z+vec3(0.,.33,.67))); float letra=step(.45,cN(vec2(x*5.+q.z*50.,uv.y*2.)))*cBox(uv.y,3.2,3.6,fw.y)*cBox(x,1.,a-1.,fw.x);
      em+=rot*step(q.x,.6)*mix(cr*cr*.9,vec3(2.2),letra*step(.02,1.-fw.x)); s.albedo=mix(s.albedo,vec3(.08),rot);
      s.rough=mix(.8,.12,vit*ab);
    } else s.albedo=wall*.9;
    float sube=exp(-max(uv.y-4.5,0.)/5.5)*smoothstep(-1.,3.,uv.y);
    em+=s.albedo*farola*sube*(.8+1.5*pow(.5+.5*cos(uv.x*.2618+id),2.))*(k<.5?1.3:.16);
    s.emissive=em*uBrillo;
  } else if(k<2.5){                                               // azotea
    float n=cF(uv*.4+id*3.); vec3 c=h.y<.4?vec3(.27,.105,.06):h.y<.75?vec3(.20,.19,.18):vec3(.34,.33,.30);
    float jun=detalle*max(cBox(fract(uv.x*2.),0.,.06,fw.x*2.),cBox(fract(uv.y*2.),0.,.06,fw.y*2.)); s.albedo=c*(.55+.8*n)*(1.-.35*jun);
    float ch=smoothstep(.56,.64,n); s.rough=mix(.8,.07,ch*.9); s.albedo*=1.-.5*ch; 
    vec3 q=cH3(vec2(id*5.3,I.x*177.)); 
    if(q.x<.07&&st<2.5&&id>.5){ float r=length((uv-(q.yz-.5)*14.)/vec2(5.,3.)); float p=1.-smoothstep(.0,.02,max(abs(uv.x-(q.y-.5)*40.)-4.,abs(uv.y-(q.z-.5)*40.)-2.)); s.emissive=p*vec3(.03,.55,.62)*(.8+.35*cN(uv*1.7+uTime*.6)); }
    else if(q.x<.2) s.emissive=s.albedo*vec3(1.,.6,.28)*1.3*cPozo(dot(uv-(q.yz-.5)*60.,uv-(q.yz-.5)*60.),3.);
    s.emissive*=uBrillo;
  } else if(k<3.5){                                               // medianera
    float ld=detalle*.25*max(cBox(fract(uv.y*3.),0.,.16,fw.y*3.),cBox(fract(uv.x*1.6+.5*floor(uv.y*3.)),0.,.08,fw.x*1.6));
    s.albedo=mix(wall*.8,vec3(.24,.115,.07),step(.5,h.z))*(.6+.6*cF(uv*.5+id))*(1.-ld);
    vec2 c=floor(uv/vec2(5.,3.15)),f=fract(uv/vec2(5.,3.15)); vec3 q=cH3(c+id*9.+I.x*70.); float m=cBox(f.x,.4,.54,fw.x/5.)*cBox(f.y,.35,.68,fw.y/3.15)*step(q.x,.3)*step(uv.y,cPisos(id,I)*3.15+3.);
    s.albedo=mix(s.albedo,vec3(.02),m); s.emissive=m*step(q.y,.45)*vec3(1.,.72,.42)*.8*uBrillo;
  } else if(k<4.5) s.albedo=mix(vec3(.45,.43,.4),wall,.5)*(.6+.6*cF(uv+id));
  else if(k<5.5){                                                 // barandilla
    float bay=L/van, x=fract(uv.x/bay)*bay-bay*.5, ww=mix(.5,.8,h.y)+(st>1.5?.25:0.)+.42; float corr=step(h.y,.3);
    if(h.z<.35||(corr<.5&&abs(x)>ww)) discard;
    float ob=step(.72,h.x); float b=max(max(step(1.02,uv.y),step(uv.y,.14)),step(abs(fract(uv.x*7.5)-.5),.13)); b=max(b,step(ww-.05,abs(x))*(1.-corr));
    if(ob<.5){ if(dist<230.){ if(b<.5) discard; } else if(b<.5&&fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))<.62) discard; s.albedo=uv.y<.14?wall:vec3(.025); s.rough=.5; } else s.albedo=wall;
    s.emissive=s.albedo*farola*exp(-max(vWP.y-4.5,0.)/5.5)*.4*uBrillo;
  } else if(k<6.5){
    float bay=L/van, x=fract(uv.x/bay)*bay-bay*.5, ww=mix(.5,.8,h.y)+(st>1.5?.25:0.)+.42; if(h.z<.35||(h.y>.3&&abs(x)>ww)) discard;
    s.albedo=wall*.8; float ab=step(vN.y,0.); s.emissive=s.albedo*farola*exp(-max(vWP.y-4.5,0.)/6.)*.9*ab*uBrillo;
    vec3 hw=cH3(vec2(floor(uv.x/bay),floor(vCol.b*255.+.5)-1.)*vec2(1.37,7.91)+vec2(id*13.1,I.x*311.)); float on=step(hw.x,(.17+.22*h.y)*(st>1.5?1.2:1.))*step(hw.z,.85); s.emissive+=(1.-ab)*on*s.albedo*vec3(1.,.6,.3)*.55*uBrillo;
  } else if(k<7.5){                                               // teja árabe
    float cerca=1.-smoothstep(.06,.16,fw.x); float o=uv.x*28.5+.6*step(.5,fract(uv.y*1.25))*0.; float a=sin(o); vec2 c=floor(vec2(uv.x*4.54,uv.y*2.5));
    s.albedo=mix(vec3(.31,.115,.052),vec3(.40,.20,.10),cH(c+id)*cerca+.5*(1.-cerca))*(.55+.75*cF(uv*.7+id*5.))*(1.-cerca*.45*smoothstep(.2,-1.,a))*(1.-cerca*.4*cBox(fract(uv.y*2.5),0.,.14,fw.y*2.5));
    vec3 T=normalize(cross(vec3(0.,1.,0.),vec3(vN.x,0.,vN.z)+1e-4)); s.normal=normalize(vN+T*cos(o)*.55*cerca); s.rough=.72;
  } else if(k<8.5){ s.albedo=vec3(.34,.35,.36); s.rough=.45; s.metal=.6; }
  else {                                                          // muro cortina
    float H=L; vec2 g=vec2(1.5,3.9); vec2 c=floor(uv/g), f=fract(uv/g)*g; vec3 q=cH3(vec2(floor(c.x/5.),c.y)*vec2(3.1,1.7)+id*7.), pl=cH3(vec2(c.y,id*3.+floor(dot(vN,vec3(3.,0.,5.)))));
    float on=step(q.x,.16+.5*step(pl.x,.2)), lam=cBox(f.y,2.3,2.9,fw.y); float lej=smoothstep(.4,1.4,fw.y/g.y);
    float mon=max(cBox(f.x,0.,.09,fw.x),cBox(f.y,0.,.75,fw.y)); vec3 t=q.y<.6?vec3(.85,.93,1.):vec3(1.,.8,.55);
    s.albedo=mix(vec3(.012,.016,.022),vec3(.09),mon); s.rough=mix(.06,.35,mon); s.metal=0.;
    s.emissive=on*t*mix((.22+.9*lam)*(1.-mon),.34,lej)*(.6+.6*q.z);
    s.emissive+=vec3(1.,.86,.66)*1.6*smoothstep(H-9.,H-8.,uv.y)*step(uv.y,H)*(.55+.45*sin(uv.x*2.1))*step(.5,fract(id*.5+.1));
    s.emissive*=uBrillo;
  }
  // claridad del cielo de una ciudad: tenue, fría por arriba y tostada por los lados
  s.emissive+=s.albedo*(mix(vec3(.10,.062,.042),vec3(.050,.062,.10),clamp(s.normal.y*.8+.2,0.,1.))+vec3(.05,.065,.09)*max(dot(s.normal,vec3(.503,.30,-.811)),0.))*(.25+.75*uBrillo);
}`;
export const matEdificios = E => E.mat({ name: 'ciudad', roughness: .85, uniforms: { uBrillo: 1 }, glsl: GL, vert: VERT, surf: SURF, cast: false });
