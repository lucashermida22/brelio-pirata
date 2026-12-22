// Gente que llega al estadio, árboles y palmeras: instancias animadas en el vertex shader
import { Malla, azar, Copias } from './malla.js';
import { GLSL, GLSL_PLAZA, U_PLAZA, AVENIDAS, nivel, costa } from './plano.js';
import { RING, polar } from './feria.js';

// partes: 0 torso · 1/2 piernas · 3/4 brazos · 5 cabeza · 6 pelo · 7 bufanda en alto · 8 bandera y palo
function persona(fino) {
  const m = new Malla(), z = k => { m.col = [k, 0, 0, 255]; }, K = fino ? 8 : 3;
  z(0); m.torno(0, 0, 0, fino ? [[.13, .86], [.165, .96], [.15, 1.1], [.19, 1.32], [.185, 1.44], [.09, 1.52], [.055, 1.56]] : [[.14, .86], [.16, 1.1], [.19, 1.38], [.06, 1.55]], K + 2); for (let i = 0; i < m.nv; i++) m.p[i * 3 + 2] *= .66;
  for (const s of [-1, 1]) { z(s < 0 ? 1 : 2); m.barra([s * .085, .5, .01], [s * .09, .92, 0], .062, K, 0, .085).barra([s * .085, .08, -.02], [s * .085, .5, .01], .045, K, 0, .062); m.caja(s * .085, 0, .05, .095, .09, .27, fino ? 'b' : 'bt'); z(s < 0 ? 3 : 4); m.barra([s * .235, 1.14, 0], [s * .2, 1.43, 0], .042, K, 0, .055).barra([s * .245, .86, .06], [s * .235, 1.14, 0], .032, K, 0, .042); if (fino) m.bola(s * .247, .82, .07, .045, 5, 3); }
  z(5); m.bola(0, 1.67, .01, .105, fino ? 9 : 5, fino ? 7 : 3); z(6); m.torno(0, 1.66, -.02, fino ? [[.118, -.04], [.122, .04], [.09, .1], [0, .125]] : [[.12, -.03], [.1, .09], [0, .125]], fino ? 9 : 5);
  z(7); const n = fino ? 6 : 2; m.rejilla(2, n + 1, (i, j) => { const u = j / n - .5; return [u * 1.15, 1.98 - i * .2 - Math.sin((u + .5) * Math.PI) * .07, .06, j / n, i]; });
  z(8); m.barra([.28, 1.2, .1], [.42, 3.1, .1], .014, 4); m.rejilla(fino ? 5 : 3, fino ? 7 : 4, (i, j) => [.31 + .11 * (1 - i / (fino ? 4 : 2) * .5) + j / (fino ? 6 : 3) * 1.35, 3.05 - i / (fino ? 4 : 2) * .9, .1, j / (fino ? 6 : 3) + 1, i / (fino ? 4 : 2)]);
  return m.datos();
}
const COL = `
vec3 cEquipo(float h,float v){ int i=int(h*8.); // colores de aficiones: España, Argentina, Francia, Brasil, Alemania, Portugal, Italia, Países Bajos
  if(i==0) return v<.33||v>.66?vec3(.55,.01,.015):vec3(.85,.48,.01); if(i==1) return v<.33||v>.66?vec3(.16,.42,.80):vec3(.8); if(i==2) return v<.33?vec3(.01,.03,.28):v<.66?vec3(.8):vec3(.65,.01,.02); if(i==3) return v<.25||v>.75?vec3(.005,.26,.05):vec3(.86,.62,.01);
  if(i==4) return v<.33?vec3(.01):v<.66?vec3(.6,.01,.01):vec3(.85,.5,.0); if(i==5) return v<.4?vec3(.005,.17,.05):vec3(.6,.01,.015); if(i==6) return v<.33?vec3(.005,.24,.07):v<.66?vec3(.8):vec3(.55,.01,.02); return vec3(.85,.19,.005); }`;
const VERT = `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ float k=floor(aCol.r*255.+.5), s=iData.w, t=uTime; bool anda=iData.x>.1; float al=.93+.13*fract(s*7.7);
  if(k>8.5){ vec3 C=transpose(mat3(iMat))*(uCam-iMat[3].xyz); vec2 a=normalize(vec2(C.z,-C.x)); float d=anda?fract(iData.y+t*iData.z/iData.x)*iData.x:0.; P=vec3(a.x*P.x,P.y*al,a.y*P.x); P.z+=d; if(anda) P.x+=.35*sin(d*.35+s*30.); N=normalize(vec3(C.x,0.,C.z)); return; }
  float h=fract(s*3.71); if(k==7.&&(h>.14)){ P=vec3(0.,-9.,0.); return; } if(k==8.&&(h<.14||h>.20)){ P=vec3(0.,-9.,0.); return; }
  float w=anda?t*iData.z*4.6+s*40.:t*.9+s*40., sw=anda?.40*sin(w):.03*sin(w);
  if(k==1.||k==2.){ float a=(k==1.?sw:-sw), rod=anda?max(0.,sin(w+(k==1.?1.9:-1.24)))*.75:0.; if(P.y<.5){ vec2 q=P.yz-vec2(.5,0.); q=mat2(cos(rod),-sin(rod),sin(rod),cos(rod))*q; P.yz=q+vec2(.5,0.); } vec2 q=P.yz-vec2(.92,0.); P.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q+vec2(.92,0.); }
  if(k==3.||k==4.){ float a=(k==3.?-sw:sw)*.9; bool sube=h<.14||(h<.20&&k==4.); if(sube) a=2.75; vec2 q=P.yz-vec2(1.43,0.); P.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q+vec2(1.43,0.); if(sube&&h<.14) P.x*=1.0+.9*smoothstep(1.4,1.9,P.y); }
  if(k==8.&&uv.x>=1.){ float u=uv.x-1.; P.z+=sin(u*6.-t*7.+s*20.)*.16*u; P.y+=sin(u*4.-t*5.)*.07*u-.1*u; N=normalize(vec3(-cos(u*6.-t*7.+s*20.)*.7,.2,1.)); }
  P.y+=anda?abs(cos(w))*.035-.02:0.; P*=vec3(al*(.94+.2*fract(s*5.3)),al,al);
  if(anda){ float d=fract(iData.y+t*iData.z/iData.x)*iData.x; P.z+=d; P.x+=.35*sin(d*.35+s*30.); P*=vec3(1.); if(d>iData.x-1.) P.y-=9.; } }`;
function silueta() { const m = new Malla(); m.col = [9, 0, 0, 255]; m.quad([-.3, 0, 0], [.3, 0, 0], [.3, 1.78, 0], [-.3, 1.78, 0], [-1, 0, 1, 1]); return m.datos(); } // desde el helicóptero son cuatro píxeles: un cartelito
export function gente(E) {
  const mat = E.mat({ name: 'gente', roughness: .8, side: 'double', cast: false, uniforms: U_PLAZA(), glsl: GLSL + GLSL_PLAZA + COL, vert: VERT, surf: `void surf(inout Surface s){ s.ao=1.; float k=floor(vCol.r*255.+.5), h=vInst.w; vec3 q=cH3(vec2(h*91.7,3.)); if(k>8.5){ float y=vUV.y, x=abs(vUV.x); if(x>(y>.86?.36:y>.5?.95:.62)) discard; k=y>.93?6.:y>.86?5.:y>.5?0.:1.; } vec3 piel=mix(vec3(.52,.29,.18),vec3(.16,.075,.04),q.x*q.x); vec3 P=vOP;
    vec3 ropa=q.y<.55?cEquipo(fract(h*13.),fract(P.x*2.6+.5)):q.y<.7?vec3(.02):q.y<.82?vec3(.4):vec3(.03,.05,.12); vec3 pant=q.z<.5?vec3(.02,.035,.09):q.z<.75?vec3(.018):vec3(.16,.13,.09);
    s.rough=.85; s.albedo = k<.5?ropa: k<2.5?(P.y<.1?vec3(.35):q.z>.86&&P.y<.45?piel:pant): k<4.5?(P.y<1.2?piel:ropa): k<5.5?piel: k<6.5?mix(vec3(.012,.008,.006),vec3(.14,.07,.03),q.x): k<7.5?cEquipo(fract(h*13.),fract(vUV.x*6.)*.99): vUV.x<1.?vec3(.4):cEquipo(fract(h*13.),vUV.y*.99);
    s.sheen=k<4.5?.4:0.; vec3 l=cLuzVol(vWP,s.normal); s.emissive=s.albedo*l*1.25*uBrillo; }` });
  const R = azar(99), cerca = new Copias(), lejos = new Copias();
  const pon = (x, z, ry, L, v) => { const dx = Math.sin(ry), dz = Math.cos(ry), k = Math.min(L, Math.max(0, (36 - x) * dx + (201 - z) * dz)); if (Math.hypot(x + dx * k - 36, z + dz * k - 201) < 17) return;   // el primer plano es de aficion.js
     const c = Math.hypot(x - 20, z - 178) < 52 ? cerca : lejos; c.add(x, 0, z, ry, 1, L, R(), v, R()); };
  const borde = (a) => { const c = Math.cos(a), s = Math.sin(a); return Math.pow(Math.pow(Math.abs(c) / 149, 2.3) + Math.pow(Math.abs(s) / 126, 2.3), -1 / 2.3); };
  // riadas hacia las puertas; la principal baja por la avenida del sur
  for (let i = 0; i < 520; i++) { const sur = R() < .62, a = sur ? (90 + (R() + R() - 1) * 34) * Math.PI / 180 : R() * 6.283, g = a / Math.PI * 180; const r = 276 - R() * 14, b = a + (Math.PI / 2 - a) * (sur ? .3 : 0) + (R() - .5) * .1, x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, q = borde(b), x1 = Math.cos(b) * q, z1 = Math.sin(b) * q; if (g > 126 && g < 172) continue; pon(x0, z0, Math.atan2(x1 - x0, z1 - z0), Math.hypot(x1 - x0, z1 - z0), 1.1 + R() * .5); }
  // corros: puestos, camiones, feria, ring
  const corro = (x, z, n, r0, r1, mira) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, r = r0 + R() * (r1 - r0), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; pon(X, Z, mira ? Math.atan2(x - X, z - Z) + (R() - .5) * .6 : R() * 6.283, 0, 0); } };
  corro(RING[0], RING[1], 120, 6.6, 12, 1); for (const [r, a] of [[166, 118], [169, 110.5], [172, 103.5], [176, 64], [178, 56.5]]) { const [x, z] = polar(r, a); corro(x, z, 13, .3, 3.4, 0); }
  for (let i = 0; i < 230; i++) { const [x, z] = polar(178 + R() * 40 + (R() < .3 ? 30 : 0), 127 + R() * 42); if (R() < .5) pon(x, z, R() * 6.283, 0, 0); else pon(x, z, R() * 6.283, 14 + R() * 12, .9 + R() * .4); }
  for (let i = 0; i < 60; i++) pon((R() - .5) * 60 - 6, 134 + R() * 40, Math.PI + (R() - .5), 0, 0);
  const g = E.group(), pie = E.group(), todos = new Copias(); todos.m = cerca.m.concat(lejos.m); todos.d = cerca.d.concat(lejos.d); todos.n = cerca.n + lejos.n; const O = (geo, c) => E.obj({ geo: E.geo(geo), mat, instances: c.inst, inst: c.data, count: c.n, static: true, bounds: [0, 0, 0, 300] });
  const aire = O(silueta(), todos); pie.add(O(persona(1), cerca), O(persona(0), lejos)); g.add(pie, aire); g.n = todos.n; return { g, mats: [mat], calle: pie, aire };
}

export function arboles(E) {
  const R = azar(44), copa = new Malla(), palma = new Malla();
  copa.col = [0, 0, 0, 255]; copa.barra([0, 0, 0], [.1, 3.6, 0], .17, 4, 0, .1).barra([.1, 3.3, 0], [.6, 4.9, .3], .08, 3, 0, .03); copa.col = [255, 0, 0, 255];
  // hojas: racimos de tarjetas grandes orientadas hacia fuera
  for (let i = 0; i < 16; i++) { const a = i * 2.4 + R(), b = Math.acos(1 - 1.75 * (i + .5) / 16), r = 1.2 + R() * .6, n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], c = [n[0] * r * 1.1, 5.1 + n[1] * r, n[2] * r * 1.1], t = [-Math.sin(a + R()), (R() - .5) * .8, Math.cos(a + R())], l = Math.hypot(...t), T = t.map(v => v / l), B = [n[1] * T[2] - n[2] * T[1], n[2] * T[0] - n[0] * T[2], n[0] * T[1] - n[1] * T[0]], w = 1.55 + R() * .55, p = (u, v) => [0, 1, 2].map(k => c[k] + (T[k] * u + B[k] * v) * w); copa.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [i, 0, i + 1, 1], n); }
  palma.col = [0, 0, 0, 255]; let q = [0, 0, 0]; for (let i = 1; i <= 2; i++) { const p = [Math.sin(i * .76) * .35, i * 5.08, 0]; palma.barra(q, p, .2 - i * .016, 3, 0, .19 - i * .016); q = p; } palma.col = [255, 0, 0, 255];
  for (let i = 0; i < 13; i++) { const a = i * 2.4, el = .95 - (i / 13) * 1.4, L = 3 + R() * .8, S = 2; let pr = null; for (let k = 0; k <= S; k++) { const u = k / S, r = L * u * Math.cos(el * (1 - u * .3)), y = q[1] + L * (Math.sin(el) * u - .55 * u * u), w = .5 * Math.sin(Math.min(1, u * 1.25 + .12) * 2.6), c = [q[0] + Math.cos(a) * r, y, Math.sin(a) * r], s = [-Math.sin(a) * w, -.1 * w, Math.cos(a) * w], e = [[c[0] - s[0], c[1] + s[1], c[2] - s[2]], [c[0] + s[0], c[1] + s[1], c[2] + s[2]]]; if (pr) palma.quad(pr[0], pr[1], e[1], e[0], [100 + i, (k - 1) / S, 101 + i, u], [Math.cos(a) * .3, .95, Math.sin(a) * .3]); pr = e; } }
  const mat = E.mat({ name: 'arboles', roughness: .7, side: 'double', cast: false, uniforms: U_PLAZA(), glsl: GLSL + GLSL_PLAZA, vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ float k=smoothstep(2.,9.,P.y); P.x+=sin(uTime*.9+iData.x*40.+P.y*.4)*.10*k; if(aCol.r>.5) P.y+=sin(uTime*2.3+P.x*2.+iData.x*20.)*.04; }`,
    surf: `void surf(inout Surface s){ s.ao=1.; float d=length(vWP-uCam); bool hoja=vCol.r>.5; if(hoja){ if(vUV.x>99.){ if(d<140.&&abs(fract(vUV.x)-.5)>.04&&fract(vUV.y*24.+abs(fract(vUV.x)-.5)*4.)<.36) discard; } else { vec2 q=vec2(fract(vUV.x),vUV.y); float r=length(q-.5); float n=cN(q*9.+floor(vUV.x)*7.)*.6+cN(q*21.+floor(vUV.x)*3.)*.4; if(n<.30+r*.62) discard; } s.albedo=mix(vec3(.030,.062,.016),vec3(.07,.095,.022),cH(vec2(floor(vUV.x),vInst.x*50.))); s.rough=.55; } else { s.albedo=vec3(.11,.085,.06)*(.6+.7*cN(vUV*vec2(3.,9.))); }
      vec2 p=vWP.xz; float r=length(p); vec3 l=r<290.?cFarolas(p)*.7+cEstadio(p)*.8+cFeria(p)*.7:cSodio*(.25+.55*smoothstep(9.5,2.,vWP.y)*(.55+.45*cN(p*.12))); s.emissive=s.albedo*l*(.45+.55*max(hoja?1.:s.normal.y,0.))*1.5*uBrillo; }` });
  const A = [new Copias(), new Copias()], P = new Copias();
  const dentro = (r, x, z) => x < costa(z) - 14;
  AVENIDAS.forEach((a, i) => { for (let r = 318; r < (i === 0 ? 1500 : 950); r += 14) for (const s of i === 0 ? [-1, 0, 1] : [-1, 1]) { const l = s * (a.w / 2 - 1.8) + (R() - .5) * .6, x = a.x * r + a.z * l, z = a.z * r - a.x * l; if (!dentro(r, x, z)) continue; const y = nivel(r), g = R() * 6.28; if (i === 0) P.add(x, y, z, g, .85 + R() * .35, R()); else { const e = 1 + R() * .45; A[Math.floor((Math.atan2(z, x) / 6.2832 + 1) * 2) % 2].add(x, y, z, g, [e, e * (.9 + R() * .3), e], R()); } } });
  for (let i = 0; i < 96; i++) { const a = i / 96 * 6.283, g = a * 57.296; if ((g > 80 && g < 100) || (g > 319 || g < 52)) continue; const r = 271 + (i % 2) * 6; A[Math.floor((a / 6.2832 + 1) * 2) % 2].add(Math.cos(a) * r, -.2, Math.sin(a) * r, R() * 6.28, 1 + R() * .4, R()); }
  for (let i = 0; i < 330; i++) { const a = (174 + R() * 143) / 57.296, r = 189 + R() * 62, sec = 6.28318 / 24, u = a / sec + .5; if (Math.abs(u - Math.floor(u) - .5) * sec * r < 5.5) continue; const e = .8 + R() * .7; A[Math.floor((a / 6.2832 + 1) * 2) % 2].add(Math.cos(a) * r, -.05, Math.sin(a) * r, R() * 6.28, e, R()); }
  for (let z = -900; z < 1500; z += 15) { const x = costa(z) - 12; P.add(x, nivel(Math.hypot(x, z)), z, R() * 6.28, .8 + R() * .35, R()); }
  const g = E.group(), gc = E.geo(copa.datos()), gp = E.geo(palma.datos()); for (const c of A) if (c.n) g.add(E.obj({ geo: gc, mat, instances: c.inst, inst: c.data, count: c.n, static: true, bounds: c.esfera(10, 3) })); g.add(E.obj({ geo: gp, mat, instances: P.inst, inst: P.data, count: P.n, static: true, bounds: P.esfera(14, 5) })); return { g, mats: [mat] };
}
