// Afición de primer plano para el plano de calle: personas de verdad (Rocketbox) con bufanda y bandera de capa, cada una con su pancarta
import { GLSL, GLSL_PLAZA, U_PLAZA } from './plano.js';
import { azar } from './malla.js';
import { COUNTRIES } from '../../people/countries.js';

// rutas enteras y literales: es la única forma de que Vite las copie al compilar
const PACK = new URL('../../assets/gente.pack', import.meta.url).href, COLOR = new URL('../../assets/gente_c.webp', import.meta.url).href, NORMAL = new URL('../../assets/gente_n.webp', import.meta.url).href;
const img = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };
// lo que llevan escrito en la capa: %s es el nombre de camiseta de alguien de la convocatoria
const LEMAS = ['%s, TU|MADRE TE VE', 'YO VI A %s|CALENTAR', '%s, DEVUÉLVEME|LOS 20 €', 'VENGO POR|EL BOCADILLO', '%s: MÍNIMO|CORRE', 'SOY EL PRIMO|DE %s'];

// lienzo: 6 capas de 512×384 (2×3) y una tira con 8 banderas para bufandas y ropa
function atlas(paises, gente) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1280; const g = c.getContext('2d'), n = paises.length;
  for (let i = 0; i < 6; i++) {
    const X = (i % 2) * 512, Y = (i >> 1) * 384, P = paises[i % n], suyos = gente.filter(p => p.country === P), q = suyos[(i / n | 0) % Math.max(1, suyos.length)]; g.save(); g.beginPath(); g.rect(X, Y, 512, 384); g.clip(); P.flag(g, X, Y, 512, 384);
    const L = LEMAS[q ? i : 3].replace('%s', q?.shirt || '').toUpperCase().split('|'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    L.forEach((t, k) => { let s = 74; const f = () => { g.font = `italic 900 ${s}px "Arial Black", "Helvetica Neue", Arial, sans-serif`; }; f(); const w = g.measureText(t).width; if (w > 400) { s *= 400 / w; f(); } const y = Y + 150 + k * 78 + (i % 3) * 4; g.save(); g.translate(X + 256, y); g.rotate((i % 2 ? 1 : -1) * .03); g.strokeStyle = '#111'; g.lineWidth = s * .16; g.strokeText(t, 0, 0); g.fillStyle = '#fff'; g.fillText(t, 0, 0); g.restore(); }); g.restore();
  }
  for (let i = 0; i < 8; i++) { g.save(); g.beginPath(); g.rect(i * 128, 1152, 128, 128); g.clip(); paises[i % n].flag(g, i * 128, 1152, 128, 128); g.restore(); }
  return c;
}
// quién: [modelo, x, z, rumbo°, clip, capa, bufanda, velocidad relativa]. Rumbo 0 = hacia el estadio (−Z), positivo hacia el oeste
const REPARTO = [
  [0, 43.6, 202.6, 38, 1, 1, 0, .98], [2, 40.2, 205.0, 34, 1, 0, 1, 1], [1, 36.6, 197.4, 44, 1, 1, 0, .94], [3, 35.4, 199.0, 44, 1, 0, 1, .96], [1, 46.8, 205.6, 30, 1, 0, 1, 1.04], [0, 30.2, 203.4, 58, 1, 0, 1, .92],
  [2, 28.0, 194.0, 28, 1, 1, 0, 1], [3, 24.2, 200.4, 52, 1, 1, 0, 1.03], [1, 20.0, 190.0, 20, 1, 1, 0, .97], [0, 17.6, 193.0, 26, 1, 0, 1, .95], [1, 37.2, 190.6, 205, 0, 0, 1, 1], [2, 35.0, 189.6, 170, 0, 0, 1, 1], [2, 14.0, 199.0, 60, 1, 0, 1, 1], [3, 9.0, 192.0, 35, 1, 1, 0, .93],
];
export async function aficion(E, { teams = [], people = [] } = {}) {
  const [PK, ic, inn] = await Promise.all([E.pack(PACK), img(COLOR), img(NORMAL)]), I = PK.extras, R = azar(5);
  const paises = [...new Set(teams.map(t => t.country).filter(c => typeof c?.flag === 'function'))]; if (!paises.length) paises.push(COUNTRIES[0], COUNTRIES[1]);
  const mat = E.mat({ name: 'aficion', map: E.tex(ic, { srgb: true, wrap: 'clamp', aniso: 8 }), normalMap: E.tex(inn, { srgb: false, wrap: 'clamp', aniso: 4 }), roughness: .7, side: 'double', glsl: 'uniform vec4 uRopa; uniform sampler2D uTrapos;' + GLSL + GLSL_PLAZA,
    uniforms: { ...U_PLAZA(), uTrapos: E.tex(atlas(paises, people), { srgb: true, wrap: 'clamp', aniso: 8 }), uRopa: I.ropa },
    // iData: país+16·lema · tinte (0 = su ropa) · semilla · 1 capa, 2 bufanda, 3 las dos
    vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ float k=floor(aCol.r*255./16.+.5), q=iData.w; if((k==4.&&(q<.5||(q>1.5&&q<2.5)))||(k==3.&&q<1.5)){ P=vec3(0.,1.2,0.); return; }
      if(k==4.){ float t=uv.y, a=uTime*5.2+iData.z*30.; float o=sin(uv.x*7.+a*.6-t*5.)*.6+sin(uv.x*13.-a+t*3.)*.4; P.z-=(o*.045+.05+.03*sin(a*.3))*t*t*1.5; P.x+=sin(a*.7+t*4.)*.035*t*t; N=normalize(N+vec3(cos(uv.x*7.+a*.6-t*5.)*.42*t,0.,0.)); } }`,
    surf: `void surf(inout Surface s){ s.ao=1.; float k=floor(vCol.r*255./16.+.5), pais=mod(vInst.x,16.), lema=floor(vInst.x/16.); vec3 n0=normalize(vN)*(gl_FrontFacing?1.:-1.); vec2 f=vec2((pais+.06)/8.,1152./1280.);
      if(k==1.&&vInst.y>.5){ float L=lum(s.albedo)/uRopa[int(vUV.x*4.)]; vec3 c=texture(uTrapos,f+vec2(.44/8.,vInst.y>1.5?.012:.05)).rgb; s.albedo=c*clamp(L,.15,1.6); }
      if(k==3.){ s.normal=n0; vec2 w=vUV; float u=fract(w.x*.8); vec3 c=texture(uTrapos,f+vec2(u*.88/8.,(.08+.84*u)*.1)).rgb; float punto=abs(fract(w.x*46.+abs(fract(w.y*18.)-.5))-.5)*2.; s.albedo=c*(.55+.5*punto); s.rough=.95; s.sheen=.5; }
      if(k==4.){ s.normal=n0; vec2 w=clamp(vUV,.004,.996); s.albedo=texture(uTrapos,(vec2(mod(lema,2.),floor(lema/2.))*vec2(512.,384.)+w*vec2(512.,384.))/vec2(1024.,1280.)).rgb*(.9+.1*sin(vUV.y*900.)*sin(vUV.x*1100.)); s.rough=.62; s.sheen=.35; }
      if(k==0.){ s.rough=.52; s.albedo*=1.45; } if(k==2.) s.rough=.85;
      vec3 l=cLuzVol(vWP,s.normal); float tras=k==4.?.35*max(dot(-n0.xz,-normalize(vWP.xz)),0.):0.; vec2 p=vWP.xz; vec3 V=normalize(uCam-vWP); float borde=pow(1.-abs(dot(V,s.normal)),3.);
      s.emissive=s.albedo*(l*1.5+cEstadio(p)*(.2+tras)+mix(cSodio,cLed,.35)*(.34+.5*max(dot(s.normal,normalize(vec3(.55,.5,.67))),0.)))*uBrillo+cEstadio(p)*borde*.07*max(.3-dot(n0.xz,normalize(p)),0.); }` });
  const g = E.group(), N = [0, 1, 2, 3], crews = N.map(k => { const L = REPARTO.filter(r => r[0] === k); return E.crew(PK, { meshes: [{ geo: 'g' + k, mat }], count: L.length, bounds: [28, 1, 198, 45] }); });
  const L = N.map(k => REPARTO.filter(r => r[0] === k).map((r, i) => ({ r, i, fase: R() * 3, esc: .97 + R() * .07, pais: 0 }))), todos = L.flat(); todos.forEach((p, i) => { p.pais = i % paises.length; });
  let capa = 0; for (const p of todos) p.lema = p.r[5] ? capa++ % 6 : 0;
  crews.forEach((c, k) => { g.add(c); L[k].forEach(p => c.set(p.i, { scale: p.esc, data: [(p.r[5] ? p.lema % paises.length : p.pais) + 16 * p.lema, k === 3 ? 0 : 1 + (p.i % 2), p.fase, p.r[5] ? 1 : 2] })); });
  const pos = [0, 0, 0];
  return {
    g, mats: [mat], I,
    // t0: arranque del plano de calle; antes no hace falta moverlos
    update(t, t0 = 8.33) {
      for (let k = 0; k < 4; k++) { const c = crews[k]; for (const p of L[k]) { const r = p.r, anda = r[4], clip = 'g' + k + (anda ? 'anda' : 'salta'), v = anda ? I.clips[clip].v * r[7] : 0, d = v * (t - t0), a = Math.PI + r[3] / 57.296; pos[0] = r[1] + Math.sin(a) * d; pos[2] = r[2] + Math.cos(a) * d; c.set(p.i, { pos, yaw: a, clip, t: t * (anda ? r[7] : 1) + p.fase }); } c.flush(); }
    },
  };
}
