// La vida de Jaca: la manada de ciervos del foso, gente de paseo, coches, humo de chimenea, pájaros y la hierba del primer plano.
// Los sitios donde hay césped, paseos, calles y aparcamiento salen de la foto aérea; dónde está cada ciervo, persona o coche es inventado.
import { rng, lerp } from '../engine/math.js';
import { ponCiervos } from './ciervo.js';
import { box, cylinder, extrude, merge, at, normals } from '../engine/shapes.js';

// la manada, en el fondo del foso y fuera del pasillo central: [x, z, rumbo, qué hace, escala, macho]
const MANADA = [[-141, -207.5, .9, 'pace', 1], [-138.5, -206.2, 2.2, 'mira', .98], [-137.5, -207.9, 1.2, 'pace', .62], [-133, -205.6, -1.2, 'pace', 1.02], [-129, -206.3, 1.6, 'anda', .97], [-131.2, -206.8, 1.6, 'anda', .61], [-124, -204.4, 2.6, 'pace', 1], [-120.5, -205, -.6, 'mira', 1.12, 1], [-116, -203.2, .5, 'pace', 1], [-111, -202, 2.9, 'pace', .98], [-134, -190.5, -1.9, 'pace', 1], [-131, -189, .4, 'mira', .6], [-126, -188, 1.2, 'pace', 1.03], [-119, -186.5, -2.4, 'pace', 1.1, 1], [-112, -185.5, .2, 'pace', .98], [-104, -199, -1.4, 'mira', 1], [-99, -201, .8, 'pace', 1], [-163.5, -211.3, 1.7, 'pace', 1], [-171, -204.6, 1.1, 'pace', .97], [-174, -211.5, 2.4, 'mira', 1.1, 1]];

// piel cerrada por anillos en el plano YZ: [y, z, medio ancho, medio alto]; pieza y peso van en las uv para que el sombreador la mueva
function piel(C, pieza, { s = 10, x = 0, color = () => [.2, .13, .08], peso = (t) => t } = {}) {
  const p = [], uv = [], c = [], ix = [], n = C.length;
  C.forEach(([y, z, a, b], i) => { const A = C[Math.max(0, i - 1)], B = C[Math.min(n - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ty = (B[0] - A[0]) / l, tz = (B[1] - A[1]) / l; for (let k = 0; k <= s; k++) { const w = k / s * 2 * Math.PI, u = Math.cos(w) * a, v = Math.sin(w) * b; p.push(x + u, y + v * tz, z - v * ty); uv.push(pieza, peso(i / (n - 1))); const q = color(i / (n - 1), Math.sin(w) * Math.sign(tz || 1)); c.push(...q.map((e) => Math.sqrt(e) * 255), 255); } });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < s; k++) { const a = i * (s + 1) + k, b = a + s + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const position = new Float32Array(p), index = new Uint32Array(ix), normal = normals(position, index); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = i * (s + 1) * 3 + k, b = a + s * 3; normal[a] = normal[b] = (normal[a] + normal[b]) / 2; }
  return { position, normal, uv: new Float32Array(uv), color: new Uint8Array(c), index };
}
const viste = (g, pieza, peso, col) => { const n = g.position.length / 3, uv = new Float32Array(n * 2), c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { uv[i * 2] = pieza; uv[i * 2 + 1] = peso; for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.sqrt(col[k]) * 255; c[i * 4 + 3] = 255; } return { ...g, uv, uv2: undefined, color: c }; };
const mezcla = (a, b, t) => a.map((v, i) => lerp(v, b[i], t < 0 ? 0 : t > 1 ? 1 : t));

function persona() {      // caminante a +Z; el color lo pone cada uno
  const L = [], T = [1, 0, 0], B = [0, 1, 0], P = [0, 0, 1], N = [0, 0, 0], put = (C, pz, col, o = {}) => L.push(viste(piel(C, pz, { s: 8, ...o }), pz, 0, col));
  put([[.86, 0, .15, .10], [1.0, 0, .155, .11], [1.2, .01, .175, .12], [1.38, .0, .19, .11], [1.46, 0, .10, .07], [1.48, 0, .05, .05]], 0, T); put([[1.46, 0, .05, .05], [1.52, .01, .05, .05], [1.55, .02, .075, .085], [1.63, .02, .085, .1], [1.69, .02, .075, .085], [1.75, .02, .02, .02]], 0, P); put([[1.60, -.02, .09, .1], [1.70, -.005, .088, .1], [1.775, 0, .02, .02]], 0, N);
  for (const s of [-1, 1]) { L.push(piel([[.92, 0, .085, .10], [.5, .01, .06, .07], [.1, -.01, .045, .05], [.05, .03, .05, .09], [0, .04, .05, .11]], s < 0 ? 1 : 2, { s: 7, x: s * .085, color: (t) => (t > .8 ? N : B) })); L.push(piel([[1.40, 0, .055, .06], [1.12, -.01, .045, .05], [.86, .05, .035, .04], [.78, .06, .03, .04]], s < 0 ? 4 : 3, { s: 6, x: s * .225, color: (t) => (t > .9 ? P : T) })); }
  return merge(L);
}
const PERSONA_V = `uniform float uT; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=uv.x,f=iData.x*6.2832+uT*iData.y*4.4; if(k>.5&&iData.y>.01){ bool pierna=k<2.5; float a=sin(f+((k<1.5||(k>2.5&&k<3.5))?0.:3.14159))*(pierna?.5:.38); float y0=pierna?.92:1.4,c=cos(a),s=sin(a); vec3 q=P-vec3(0.,y0,0.); P=vec3(q.x,q.y*c-q.z*s+y0,q.y*s+q.z*c); N=vec3(N.x,N.y*c-N.z*s,N.y*s+N.z*c); } P.z+=iData.y*uT; P.y+=abs(cos(f))*.03*step(.01,iData.y); }`;
const PERSONA_S = `vec3 ropa(float h){ return h<.16?vec3(.42,.035,.03):h<.30?vec3(.03,.06,.20):h<.42?vec3(.62,.60,.55):h<.55?vec3(.025,.027,.03):h<.66?vec3(.05,.16,.10):h<.78?vec3(.55,.33,.05):h<.9?vec3(.20,.22,.25):vec3(.28,.10,.22); }
void surf(inout Surface s){ vec3 n=normalize(vN); float a=fract(vInst.z*7.31),b=fract(vInst.z*3.77); vec3 c=vCol.r>.5?ropa(a):vCol.g>.5?mix(vec3(.03,.045,.09),vec3(.12,.10,.08),step(.6,b)):vCol.b>.5?vec3(.42,.25,.17):mix(vec3(.02,.015,.012),vec3(.16,.10,.05),step(.7,b)); s.emissive=aire(pinta(c,n,vWP),vWP); s.albedo=vec3(0.); }`;

function coche() {      // utilitario a +Z; vCol: rojo pintura, verde cristal, azul faros; negro goma
  const g = (p, w, col) => { const e = extrude(p, w), P = e.position, N = e.normal; for (let i = 0; i < P.length; i += 3) { const x = P[i], z = P[i + 2]; P[i] = -z; P[i + 2] = x; const a = N[i], b = N[i + 2]; N[i] = -b; N[i + 2] = a; } return viste(e, 0, 0, col); };
  const L = [g([[-2.05, .32], [2.05, .32], [2.12, .55], [2.02, .74], [1.05, .93], [-1.75, .98], [-2.08, .86], [-2.12, .5]], 1.72, [1, 0, 0])], c = g([[-1.72, .96], [1.02, .92], [.32, 1.40], [-1.25, 1.42]], 1.56, [0, 1, 0]); const P = c.position; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > 1.2) P[i] *= .84; c.normal = normals(P, c.index); L.push(c);
  const t = g([[-1.28, 1.40], [.34, 1.38], [.26, 1.45], [-1.2, 1.47]], 1.32, [1, 0, 0]); L.push(t, viste(at(box(1.8, .02, 4.3), 0, .03, 0), 0, 0, [0, 0, 0])); for (const [x, z] of [[-.78, 1.32], [.78, 1.32], [-.78, -1.32], [.78, -1.32]]) { const r = cylinder(.32, .32, .22, 12), Q = r.position, N = r.normal; for (let i = 0; i < Q.length; i += 3) { const a = Q[i], b = Q[i + 1]; Q[i] = b + x; Q[i + 1] = a + .32; Q[i + 2] += z; const m = N[i]; N[i] = N[i + 1]; N[i + 1] = m; } L.push(viste(r, 0, 0, [0, 0, 0])); }
  for (const x of [-.62, .62]) L.push(viste(at(box(.32, .13, .06), x, .66, 2.06), 0, 0, [0, 0, 1])); return merge(L);
}
const COCHE_V = `uniform float uT; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P.z+=iData.y*uT; }`;
const COCHE_S = `void surf(inout Surface s){ vec3 n=normalize(vN),v=normalize(vWP-uCam); if(dot(n,v)>0.) n=-n; float h=vInst.x; vec3 p=h<.34?vec3(.42,.42,.41):h<.52?vec3(.30,.31,.32):h<.70?vec3(.035,.037,.04):h<.80?vec3(.38,.03,.025):h<.90?vec3(.04,.09,.22):vec3(.13,.14,.15); vec3 a=vCol.r>.5?p:vCol.g>.5?vec3(.015,.018,.02):vCol.b>.5?vec3(.6):vec3(.015); vec3 r=reflect(v,n); float f=.04+.96*pow(1.-max(dot(-v,n),0.),5.); float b=max(vCol.r,vCol.g); vec3 c=pinta(a,n,vWP)+b*f*cieloEn(vec3(r.x,abs(r.y),r.z),3.)*luz(vWP,vec3(0.,1.,0.)).y+b*uSolC*pow(max(dot(r,uSolD),0.),260.)*2.5*luz(vWP,vec3(0.,1.,0.)).x+vCol.b*step(.01,vInst.y)*vec3(2.4,2.2,1.8); s.emissive=aire(c,vWP); s.albedo=vec3(0.); }`;

// sombra en el suelo: la misma malla aplastada en la dirección del sol, con el color de la hierba o del paseo a la sombra
const aplasta = (v) => v.replace(/\}\s*$/, ` vec3 S=transpose(mat3(iMat))*uSolD; float h=max(P.y,0.); P=vec3(P.x-S.x/S.y*h,.05,P.z-S.z/S.y*h); N=vec3(0.,1.,0.); }`);
const SOMBRA_S = (hierba) => `void surf(inout Surface s){ vec2 l=luz(vWP,vec3(0.,1.,0.)); if(l.x<.35) discard; vec3 a=foto(vWP.xz); ${hierba ? 'a=cesped(vec3(.15),vWP.xz,1.,length(vWP-uCam));' : ''} s.emissive=aire(a*(ambiente(vec3(0.,1.,0.))*l.y+uSolC*uSolD.y*.10),vWP); s.albedo=vec3(0.); }`;
const HUMO_V = `uniform float uT; out float vV; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=(iMat*vec4(0.,0.,0.,1.)).xyz; float v=fract(uT*.085+iData.x); vV=v; c+=vec3(-10.*v*v-3.*v+sin(v*9.+iData.y*6.)*.5,13.*pow(v,.75),3.5*v); vec3 f=normalize(uCam-c),r=normalize(vec3(f.z,0.,-f.x)),u=cross(f,r); float e=.7+5.5*v; P=c-(iMat*vec4(0.,0.,0.,1.)).xyz+(r*aPos.x+u*aPos.y)*e; N=vec3(0.,1.,0.); }`;
const HUMO_S = `in float vV; void surf(inout Surface s){ vec2 q=vUV*2.-1.; float n=fbm(vUV*2.6+vInst.xy*17.+vV*1.4); float a=smoothstep(1.,.1,length(q)+(n-.5)*1.1)*smoothstep(0.,.06,vV)*(1.-vV)*(1.-vV)*.34; vec3 v=normalize(vWP-uCam); s.albedo=vec3(0.); s.emissive=aire(vec3(.62,.64,.68)*(.75+.5*n)+uSolC*(.07+.30*pow(max(dot(v,uSolD),0.),3.)),vWP); s.alpha=a; }`;
const AVE_V = `uniform float uT; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float f=iData.x*6.2832,a=f+uT*iData.y,R=iData.z; float al=sin(uT*(11.+3.*iData.w)+f*5.)*.75*smoothstep(-.5,.3,sin(uT*1.3+f*2.)); vec3 q=vec3(P.x,P.y+abs(P.x)*al,P.z)*(.8+.5*iData.w); float b=.35; q=vec3(q.x*cos(b)-q.y*sin(b),q.x*sin(b)+q.y*cos(b),q.z); vec3 t=vec3(-sin(a),0.,cos(a)),o=vec3(cos(a),0.,sin(a)); P=o*R+vec3(0.,sin(a*2.+f)*3.,0.)-o*q.x+vec3(0.,q.y,0.)+t*q.z; N=vec3(0.,1.,0.); }`;
const AVE_S = `void surf(inout Surface s){ s.emissive=aire(vec3(.035,.034,.04)*(uSolC*.4+1.),vWP); s.albedo=vec3(0.); }`;
// matas de trece briznas; solo se levantan cerca de la cámara
const HIERBA_V = `uniform float uT; out vec3 vG; void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 c=(iMat*vec4(0.,0.,0.,1.)).xyz; float d=length(uCam-c),h=mix(.045,min(.12+.13*smoothstep(3.6,5.5,abs((c.z+203.2)*.98-(c.x+147.)*.2)),.23),iData.x*iData.x)*smoothstep(85.,55.,d),a=iData.y*6.2832; vec2 r=vec2(cos(a),sin(a)); float w=sin(uT*1.9+c.x*.35+c.z*.2)*.10+.05*sin(uT*4.3+iData.x*20.); P=vec3(r.x*aPos.x+(aPos.z*r.y+w)*aPos.y*aPos.y,0.,r.y*aPos.x-(aPos.z*r.x-w*.5)*aPos.y*aPos.y)*vec3(.05+h*.9)+vec3(0.,aPos.y*h,0.); N=normalize(vec3(r.y*.5,1.,-r.x*.5)); vG=vec3(aPos.y,iData.zw); }`;
const HIERBA_S = `in vec3 vG; void surf(inout Surface s){ vec3 v=normalize(uCam-vWP); vec3 a=verdeDe(vWP.xz)*mix(.70,1.12,vG.y)*vec3(.88,1.,.9); a=mix(a,vec3(.26,.21,.10),step(.95,vG.z)*.6); vec2 l=luz(vWP,vec3(0.,1.,0.)); vec3 c=pinta(a,normalize(vN),vWP)*mix(.55,1.15,vG.x)+a*uSolC*l.x*vG.x*(.16+.8*pow(max(dot(-v,uSolD),0.),4.)); s.emissive=aire(c,vWP); s.albedo=vec3(0.); }`;

/** Añade la vida a la escena. alzada(x, z) da la altura de lo que haya debajo; chim, las bocas de chimenea [x, y, z]. Devuelve pon(segundos), que lo mueve todo. */
export async function ponVida(E, { root, mat, alzada, chim, hi, D }) {
  const uT = { v: 0 }, mats = [], M = (o) => { const m = mat({ ...o, uniforms: { ...(o.uniforms || {}), uT: 0 } }); mats.push(m); return m; }, R = rng(29);
  // matriz con rumbo a (0 = +Z) y cabeceo según la cuesta
  const pose = (A, x, y, z, a, e = 1, cuesta = 0) => { const c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, cuesta), h = cuesta / l, q = 1 / l; A.push(c * e, 0, -s * e, 0, -s * h * e, q * e, -c * h * e, 0, s * q * e, h * e, c * q * e, 0, x, y, z, 1); };
  const pone = (geo, A, I, name, vert, surf, { sombra, ...o } = {}) => { const g = E.geo(geo), uno = (m) => root.add(E.obj({ geo: g, mat: M(m), instances: new Float32Array(A), inst: new Float32Array(I), bounds: [0, 0, 0, 1e5], cull: false })); uno({ name, side: 'double', vert, surf, ...o }); if (sombra) uno({ name: name + '-sombra', side: 'double', vert: aplasta(vert), surf: SOMBRA_S(sombra > 1) }); };

  // ciervos: el del primer plano, la manada al fondo del foso norte y unos cuantos repartidos por el resto del foso
  const L = [{ x: -152.5, z: -204.2, yaw: -2.61, modo: 'pace', macho: 1, escala: 1.08, fase: 0, tono: 0 }], uno = (x, z, yaw, modo, escala, macho = 0) => L.push({ x, z, yaw, modo, escala, macho, fase: R(), tono: R() * 2 - 1 });
  for (const a of MANADA) uno(...a); for (const [x, z, k] of [[-198, -150, 4], [-222, -70, 4], [-50, -214, 4], [-60, 45, 3]]) for (let i = 0; i < k; i++) uno(x + (R() - .5) * 7, z + (R() - .5) * 7, R() * 6.28, R() < .8 ? 'pace' : 'mira', R() < .2 ? .62 : .95 + R() * .1, R() < .15 ? 1 : 0);
  const ciervos = await ponCiervos(E, { root, mat, piso: alzada, D, lista: L, hi });

  // gente: por el paseo del glacis, el puente y la avenida
  { const A = [], I = [], anda = (x0, z0, x1, z1, n, ancho) => { const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L; for (let i = 0; i < n; i++) { const t = (i + R()) / n * L, s = R() < .5 ? 1 : -1, o = (R() - .5) * ancho, v = R() < .14 ? 0 : 1.1 + R() * .4, pareja = R() < .45 ? 2 : 1; for (let k = 0; k < pareja; k++) { const x = x0 + dx * t - dz * (o + k * .65), z = z0 + dz * t + dx * (o + k * .65), y = alzada(x, z); pose(A, x, y, z, Math.atan2(dx * s, dz * s), R() < .12 ? .68 : .94 + R() * .12, v ? (alzada(x + dx * s * 4, z + dz * s * 4) - y) / 4 : 0); I.push(R(), v, R(), 0); } } };
    anda(-215, -271, 18, -297, 26, 2.6); anda(-38, -26, -10, -1, 6, 2.6); anda(-10, -1, 20, 57, 10, 2.4); anda(30, 60, 118, 0, 16, 5); anda(-250, -200, -262, -120, 9, 2); anda(62, -150, 76, -120, 5, 2); anda(35, -215, 48, -190, 5, 2); pone(persona(), A, I, 'jaca-gente', PERSONA_V, PERSONA_S, { sombra: 1 }); }

  // coches: las hileras del aparcamiento, tal y como están en la foto, y unos cuantos en marcha
  { const A = [], I = [], hilera = (x0, z0, x1, z1, a, paso = 2.75, lleno = .86) => { const n = Math.floor(Math.hypot(x1 - x0, z1 - z0) / paso); for (let i = 0; i <= n; i++) if (R() < lleno) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); pose(A, x, alzada(x, z), z, a + (R() < .5 ? Math.PI : 0) + (R() - .5) * .05, .95 + R() * .1); I.push(R(), 0, 0, 0); } }, va = (x0, z0, x1, z1, n, v) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i < n; i++) { const t = (i + .2 + R() * .5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = alzada(x, z); pose(A, x, y, z, a, 1, (alzada(lerp(x0, x1, 1), lerp(z0, z1, 1)) - alzada(x0, z0)) / L); I.push(R(), v, 0, 0); } };
    hilera(-105, -326, -22, -315, .62); hilera(-103, -315, -36, -307.5, 2.45); hilera(-97, -309.5, -53, -304, 2.45); hilera(-101, -290, 16, -302, 2.3); hilera(-117, -326, -115, -296, 1.57, 2.9, .5); hilera(-76, -327, -48, -324, 1.46, 6); hilera(-18, -319, 8, -316, 1.46, 5.4);
    va(-150, -339.5, 14, -321, 3, 9); va(12, -324.5, -150, -342.5, 3, 8.5); va(-244, -262, -184, -344, 3, 8); va(-294, -112, -252, -250, 3, 8.5); pone(coche(), A, I, 'jaca-coches', COCHE_V, COCHE_S, { sombra: 1 }); }

  // humo de leña en unas pocas chimeneas del casco viejo y del ensanche
  if (hi && chim.length) { const A = [], I = []; for (let c = 0, n = 0; n < 16 && c < 400; c++) { const [x, y, z] = chim[Math.floor(R() * chim.length)]; if (Math.hypot(x - 90, z - 40) > 330) continue; n++; for (let k = 0; k < 9; k++) { A.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1); I.push(k / 9 + R() * .04, R(), 0, 0); } }
    pone({ position: new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) }, A, I, 'jaca-humo', HUMO_V, HUMO_S, { blend: 'alpha' }); }

  // pájaros: una bandada sobre los baluartes y otra alrededor de la catedral
  { const A = [], I = []; for (const [x, y, z, n, r] of [[-120, 40, -170, 26, 26], [168, 52, 86, 22, 24], [20, 62, -40, 14, 40]]) for (let i = 0; i < n; i++) { A.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x + (R() - .5) * 20, y + (R() - .5) * 14, z + (R() - .5) * 20, 1); I.push(R() * .35, .32 + R() * .06, r * (.8 + R() * .5), R()); }
    pone({ position: new Float32Array([0, 0, .16, 0, 0, -.18, .42, .03, -.06, -.42, .03, -.06, .20, .02, .08, -.20, .02, .08]), normal: new Float32Array(18), index: new Uint16Array([0, 1, 4, 1, 2, 4, 0, 5, 1, 1, 5, 3]) }, A, I, 'jaca-pajaros', AVE_V, AVE_S); }

  // hierba suelta en el foso y el glacis del primer plano
  if (hi) { const A = [], I = [], p = [], ix = []; for (let k = 0; k < 13; k++) { const x = (k / 6 - 1) * 1.15 + (R() - .5) * .3, d = R() * 1.5 - .75; const o = p.length / 3; p.push(x - .042, 0, d, x + .042, 0, d, x + d * .6, .6 + R() * .4, d); ix.push(o, o + 1, o + 2); }
    for (let i = 0; i < 42000; i++) { const u = R(), c = i & 1, x = c ? -158 + (u - .4) * (18 + 22 * u) : -178 + u * 72, z = c ? x * .2 - 173.5 + (R() - .5) * 11 : -217 + R() * 32, y = alzada(x, z); if (Math.abs(alzada(x + .8, z) - y) > .5 || Math.abs(alzada(x, z + .8) - y) > .5) continue; A.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y - .02, z, 1); I.push(R(), R(), R(), R()); }
    pone({ position: new Float32Array(p), normal: new Float32Array(p.length), index: new Uint16Array(ix) }, A, I, 'jaca-hierba', HIERBA_V, HIERBA_S); }
  return { ciervos, pon(t) { for (const m of mats) m.u.uT = t; ciervos.pon(t); } };
}
