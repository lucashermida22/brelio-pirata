// Cielo real de noche: unas 20.000 estrellas con su sitio, brillo y color, la Vía Láctea, las figuras de las constelaciones que estaban fuera, la Luna con su fase y Saturno. Los datos los hornea tools/cielo_real.py.
//   const C = await buildCielo(E)      C.root · C.luna y C.saturno (dirección) · C.paso(v, camara, { hondo, figuras, saturno }) una vez por fotograma
//   hondo 0–1: cuánto se ha hecho el ojo a la oscuridad (salen la Vía Láctea y las estrellas flojas) · figuras: segundos desde que empiezan a dibujarse, o negativo · luce 0–1: cuánto se ven
// Las posiciones son las de verdad. El brillo es el de una foto de larga exposición: con la Luna casi llena, a simple vista no se verían ni la Vía Láctea ni las estrellas flojas.
import { sphere } from '../engine/shapes.js';
import { clamp, lerp, smooth } from '../engine/math.js';
const U = { cielo: new URL('../assets/rapitan-cielo.bin', import.meta.url).href, luna: new URL('../assets/rapitan-luna.webp', import.meta.url).href, via: new URL('../assets/rapitan-via.webp', import.meta.url).href };
export const LEJOS = 88000, CERCA = 56000, bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

// luz del cielo en una dirección; la usan la bóveda y la bruma de los montes, así que el horizonte casa solo. uLuna: dirección de la Luna
export const AIRE = `
vec3 pueblo(vec3 d){ float ja=max(dot(normalize(d.xz+1e-5),vec2(-.453,.891)),0.),h=max(d.y,0.); return vec3(1.,.60,.30)*(.036*pow(ja,14.)*exp(-h*13.)+.010*pow(ja,4.)*exp(-h*6.)); }
vec3 cieloEn(vec3 d){ float h=max(d.y,0.),m=max(dot(d,uLuna),-1.),a=acos(clamp(m,-1.,1.)),b=exp(-h*3.2);
 vec3 c=mix(vec3(.0030,.0062,.0185),vec3(.0080,.0205,.0400),b)+vec3(.0060,.0075,.0052)*exp(-pow((h-.10)/.085,2.));
 float mie=.013*exp(-a*2.0)+.034*exp(-a*6.)+.13*exp(-a*26.);
 return c*(1.+.35*m*m)+vec3(.80,.90,1.)*mie+pueblo(d); }`;

const QUAD = { position: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) };
export const cartel = () => ({ position: QUAD.position.slice(), normal: QUAD.normal.slice(), uv: QUAD.uv.slice(), index: QUAD.index.slice() });

// orden en que se dibujan, de Jaca hacia arriba y luego a los lados; el segundo dato mueve el nombre (grados: derecha, arriba)
const ORDEN = { Sagitario: [17, 3], Escudo: [7, 1], 'Águila': [-9, -2], Flecha: [-7, 1.5], 'Delfín': [-5, 1], Cisne: [-8, 2], Lira: [5.5, -2], Capricornio: [0, 0], Ofiuco: [0, 3], 'Hércules': [4, -4], Acuario: [2, -5], Pegaso: [0, 0] }, PASO = .75, TRAZA = 2.2;
const norma = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

export async function buildCielo(E) {
  const [buf, im, iv] = await Promise.all([fetch(U.cielo).then((r) => r.arrayBuffer()), bmp(U.luna), bmp(U.via)]), D = new DataView(buf), n0 = D.getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), N = J.n, P = new Int16Array(buf.slice(4 + n0, 4 + n0 + N * 6)), M = new Uint8Array(buf, 4 + n0 + N * 6, N), B = new Uint8Array(buf, 4 + n0 + N * 7, N), luna = J.luna.slice(0, 3), sat = J.saturno, root = E.group();
  const uC = { uLuna: luna }, caja = [0, 0, 0, 1e6], din = { uPx: .001, uHondo: 0, uFig: -1, uSat: 0, uLuce: 1 }, alfa = (o) => E.obj({ cull: false, bounds: caja, ...o });
  root.add(alfa({ geo: E.geo(sphere(1, 48, 32)), mat: E.mat({ name: 'rapitan-cielo', unlit: true, side: 'double', cast: false, uniforms: { ...uC, uHondo: 0, uVia: E.tex(iv, { srgb: false, wrap: 'clamp' }) }, glsl: AIRE, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P=uCam+normalize(P)*${LEJOS}.; }`,
    surf: `void surf(inout Surface s){ vec3 d=normalize(vWP-uCam); float z=acos(clamp(d.y,-1.,1.))/1.6580628; vec2 u=normalize(d.xz+1e-6)*z*.5+.5; vec3 v=vec3(0.); if(z<1.){ v=textureLod(uVia,u,0.).rgb; v=v*v*.45; }
 float l=lum(v),a=acos(clamp(dot(d,uLuna),-1.,1.)); v=max(mix(vec3(l),v,mix(.62,.98,smoothstep(.15,.6,d.y))),0.); v=v/(1.+l*3.6); float q=smoothstep(.004,.16,l); v*=mix(vec3(.62,.82,1.55),vec3(1.06,.98,.98),q)*(.62+.9*q); v=max(v-vec3(.0022,.0024,.0030),0.);
 s.albedo=vec3(0.); s.emissive=(cieloEn(d)+v*1.15*uHondo*smoothstep(.12,.9,a)*smoothstep(.0,.10,d.y))*(1.+.02*(ign(gl_FragCoord.xy)-.5)); }` }) }));

  // estrellas
  const VE = 8.1, im4 = [], id = [], color = (bv) => { const t = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)), k = clamp((t - 3200) / 7800); return [1 - .52 * k ** .75, .74 + .14 * Math.sin(k * 3), .42 + .58 * Math.min(1, k * 1.6)].map((x) => lerp(.84, x, .72)); };
  const mete = (d, m, c, fijo) => { const f = clamp((VE - m) / 1.4); if (f <= 0) return; const b = 1.25 * 10 ** (-.4 * .86 * (m - 1.7)) * f, l = .3 * c[0] + .6 * c[1] + .1 * c[2]; im4.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, d[0], d[1], d[2], 1); id.push(c[0] / l * b, c[1] / l * b, c[2] / l * b, fijo ? -1 : (im4.length * .618) % 1); };
  for (let i = 0; i < N; i++) mete([P[i * 3] / 32767, P[i * 3 + 1] / 32767, P[i * 3 + 2] / 32767], M[i] / 25 - 2, color(B[i] / 100 - .4), false); mete(sat, sat[3] - .3, [1, .86, .58], true); const vistas = id.length / 4;
  root.add(alfa({ geo: E.geo(cartel()), instances: new Float32Array(im4), inst: new Float32Array(id), order: 1, mat: E.mat({ name: 'rapitan-estrellas', unlit: true, side: 'double', blend: 'add', cast: false, uniforms: { uPx: .001, uHondo: 0 },
    glsl: `
#ifdef VERTEX
flat out vec2 vGr;
#else
flat in vec2 vGr;
#endif
`,
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 d=iMat[3].xyz,x=normalize(cross(d,vec3(0.,1.,0.))),y=cross(x,d); float b=dot(iData.rgb,vec3(.3,.6,.1)),k=clamp((b-.55)*.45,0.,1.),g=uPx*(2.7+16.*k); vGr=vec2(g/uPx,k); P=uCam+(d+(x*aPos.x+y*aPos.y)*g)*${CERCA}.-d; uv=aPos.xy; }`,
    surf: `void surf(inout Surface s){ vec2 q=vUV*vGr.x; float r=length(q),ap=vInst.w<0.?0.:1.; vec3 d=normalize(vWP-uCam); float b=dot(vInst.rgb,vec3(.3,.6,.1)),ti=1.+ap*(.14+.34*exp(-d.y*5.))*sin(uTime*(5.+7.*vInst.w)+vInst.w*80.)*sin(uTime*(3.1+4.*vInst.w)+vInst.w*31.);
 float n=.70+.42*vGr.y,c=exp(-r*r/(2.*n*n)),h=vGr.y*(.060*exp(-r*.42)+.05*(exp(-abs(q.x)*2.4-abs(q.y)*.34)+exp(-abs(q.y)*2.4-abs(q.x)*.34))); vec3 k=vInst.rgb; s.albedo=vec3(0.);
 s.emissive=(mix(k,vec3(b),.45*vGr.y)*c+k*h)*ti*mix(smoothstep(.02,.5,b)*.8+.1,1.,uHondo)*smoothstep(1.,.75,length(vUV)); s.alpha=1.; }` }) }));

  // figuras: cada trazo va de estrella a estrella y no llega a tocarlas
  const FI = J.figuras.map((f) => ({ ...f, n: f.n.replace(/[\u2000-\u200a]/g, ' ') })), claves = Object.keys(ORDEN), turno = (n) => { const i = claves.indexOf(n); return i < 0 ? claves.length + .5 : i; }, mL = [], dL = [];
  for (const f of FI) for (const l of f.l) for (let i = 0; i + 5 < l.length; i += 3) { const a = norma(l.slice(i, i + 3)), b = norma(l.slice(i + 3, i + 6)); mL.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, turno(f.n) * PASO + .5 * i / l.length, Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)), claves.includes(f.n) ? 1 : .45, 1); dL.push(...a.slice(0, 2), ...b.slice(0, 2)); dL[dL.length - 3] = Math.asin(a[1]); dL[dL.length - 4] = Math.atan2(a[0], -a[2]); dL[dL.length - 1] = Math.asin(b[1]); dL[dL.length - 2] = Math.atan2(b[0], -b[2]); }
  root.add(alfa({ geo: E.geo(cartel()), instances: new Float32Array(mL), inst: new Float32Array(dL), order: 1.5, mat: E.mat({ name: 'rapitan-figuras', unlit: true, side: 'double', blend: 'add', cast: false, uniforms: { uPx: .001, uFig: -1, uLuce: 1 },
    glsl: `
#ifdef VERTEX
flat out vec3 vTr;
#else
flat in vec3 vTr;
#endif
`,
    // iData: rumbo y altura de las dos estrellas; la traslación lleva cuándo se dibuja, cuánto mide y cuánto pesa
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vTr=iMat[3].xyz; vec4 k=iData; vec3 a=vec3(sin(k.x)*cos(k.y),sin(k.y),-cos(k.x)*cos(k.y)),b=vec3(sin(k.z)*cos(k.w),sin(k.w),-cos(k.z)*cos(k.w)); float t=aPos.x*.5+.5,m=min(.013/max(vTr.y,1e-4),.3); vec3 d=normalize(mix(a,b,mix(m,1.-m,t))),l=normalize(b-a),y=normalize(cross(d,l)); P=uCam+(d+y*aPos.y*uPx*2.1)*${CERCA + 500}.-vTr; uv=vec2(t,aPos.y); }`,
    surf: `void surf(inout Surface s){ float k=clamp((uFig-vTr.x)/${TRAZA.toFixed(1)},0.,1.),y=vUV.y*2.2,p=smoothstep(vUV.x-.25,vUV.x,k*1.25)*smoothstep(0.,.06,k); s.albedo=vec3(0.); s.emissive=vec3(.52,.72,1.)*.070*uLuce*vTr.z*p*exp(-y*y*1.1)*(1.+1.6*exp(-pow((vUV.x-k*1.25+.1)*7.,2.))*(1.-k)); s.alpha=1.; }` }) }));
  // nombres: letra pequeña que mira a la cámara
  const NO = [...claves.map((n) => [n, FI.find((f) => f.n === n), ORDEN[n]]).filter((q) => q[1]), ['Saturno', { c: sat.slice(0, 3) }, null]], cv = document.createElement('canvas'), AL = 64, AN = 512; cv.width = AN; cv.height = AL * NO.length; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = 'italic 400 34px Georgia,"Times New Roman",serif'; if ('letterSpacing' in cx) cx.letterSpacing = '5px';
  const mN = [], dN = []; NO.forEach(([n, f, o], i) => { cx.fillText(n, AN / 2, AL * (i + .5)); const c = norma(f.c), x = norma([-c[2], 0, c[0]]), y = [-x[2] * c[1], x[2] * c[0] - x[0] * c[2], x[0] * c[1]], g = Math.PI / 180, [dx, dy] = o || [0, -1.9]; mN.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...norma(c.map((v, k) => v + x[k] * dx * g + y[k] * dy * g)), 1); dN.push(i, o ? i * PASO + 1.1 : -1, NO.length, 0); });
  root.add(alfa({ geo: E.geo(cartel()), instances: new Float32Array(mN), inst: new Float32Array(dN), order: 1.6, mat: E.mat({ name: 'rapitan-nombres', unlit: true, side: 'double', blend: 'add', cast: false, uniforms: { uPx: .001, uFig: -1, uSat: 0, uLuce: 1, uLetra: E.tex(cv, { srgb: false, wrap: 'clamp' }) },
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 d=iMat[3].xyz,x=normalize(cross(d,vec3(0.,1.,0.))),y=cross(x,d); P=uCam+(d+(x*aPos.x*${(AN / AL).toFixed(1)}+y*aPos.y)*uPx*11.)*${CERCA + 800}.; uv=aPos.xy; }`,
    surf: `void surf(inout Surface s){ float a=texture(uLetra,vec2(vUV.x*.5+.5,(vInst.x+.5-vUV.y*.5)/vInst.z)).a,k=vInst.y<0.?uSat:uLuce*smoothstep(0.,1.8,uFig-vInst.y); s.albedo=vec3(0.); s.emissive=vec3(.66,.80,1.)*.13*a*k; s.alpha=1.; }` }) }));

  // la Luna: disco con su foto ya iluminada y, alrededor, el resplandor
  const R = Math.tan(J.luna[3] / 2) * 1.1;
  const disco = (k, order) => alfa({ geo: E.geo(cartel()), order, mat: E.mat({ name: 'rapitan-luna' + k, unlit: true, side: 'double', cast: false, uniforms: { ...uC, uTam: R * k, ...(k === 1 ? { uDisco: E.tex(im, { srgb: false, wrap: 'clamp' }) } : {}) }, blend: 'add',
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 d=uLuna,x=normalize(cross(d,vec3(0.,1.,0.))),y=cross(x,d); P=uCam+(d+(x*aPos.x+y*aPos.y)*uTam)*${CERCA + 3000}.; uv=aPos.xy; }`,
    surf: k === 1 ? `void surf(inout Surface s){ vec4 t=texture(uDisco,vec2(vUV.x,-vUV.y)*.5+.5); s.albedo=vec3(0.); s.emissive=t.rgb*t.rgb*vec3(1.,.96,.88)*2.3*t.a; s.alpha=1.; }`
      : `void surf(inout Surface s){ float r=length(vUV); s.albedo=vec3(0.); s.emissive=(vec3(.95,.95,.90)*.26*exp(-r*20.)+vec3(.62,.76,1.)*.050*exp(-r*5.)+vec3(1.,.62,.40)*.016*exp(-pow((r-.24)*14.,2.)))*smoothstep(1.,.55,r); s.alpha=1.; }` }) });
  root.add(disco(16, 2), disco(1, 3));
  // estrellas fugaces: inventadas, no son del cielo de verdad. Pasan solas
  const rumbo = (az, al) => { const g = Math.PI / 180; return [Math.sin(az * g) * Math.cos(al * g), Math.sin(al * g), -Math.cos(az * g) * Math.cos(al * g)]; }, FUGAZ = [[33.6, 1.1, rumbo(216, 62), rumbo(234, 42), 1], [45.6, 1.3, rumbo(172, 66), rumbo(150, 44), 1.1]];
  const fugaz = alfa({ geo: E.geo(cartel()), order: 2.5, mat: E.mat({ name: 'rapitan-fugaz', unlit: true, side: 'double', blend: 'add', cast: false, uniforms: { uPx: .001, uA: [0, 1, 0], uB: [0, 1, .1], uK: -1, uF: 1 },
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float t=aPos.x*.5+.5; vec3 d=normalize(mix(uA,uB,t)),l=normalize(uB-uA),y=normalize(cross(d,l)); P=uCam+(d+y*aPos.y*uPx*7.)*${CERCA + 200}.; uv=vec2(t,aPos.y*7.); }`,
    surf: `void surf(inout Surface s){ float c=uK*1.35,x=c-vUV.x,e=smoothstep(0.,.02,x)*exp(-x*6.5),w=mix(1.,.45,clamp(x*2.,0.,1.)),l=exp(-vUV.y*vUV.y/(w*w*1.6)),b=exp(-(x*x*9000.+vUV.y*vUV.y*.10))*.9; s.albedo=vec3(0.); s.emissive=mix(vec3(1.,.97,.90),vec3(.42,.72,1.),clamp(x*2.6,0.,1.))*(e*l*1.9+b)*uF*sin(3.1416*clamp(uK,0.,1.)); s.alpha=1.; }` }) });
  fugaz.visible = false; root.add(fugaz);
  const cruza = (v) => FUGAZ.find((f) => v >= f[0] && v <= f[0] + f[1]);
  return { root, luna, saturno: sat.slice(0, 3), vistas, nombres: FI.map((f) => f.n),
    paso(v, cam, { hondo = 1, figuras = -1, saturno = 0, luce = 1 } = {}) { din.uPx = 2 * Math.tan(cam.fov * Math.PI / 360) / clamp(E.canvas.height, 540, 1080); din.uHondo = hondo; din.uFig = figuras; din.uLuce = luce; din.uSat = saturno; const f = cruza(v); fugaz.visible = !!f; if (f) Object.assign(fugaz.mat.u, { uA: f[2], uB: f[3], uF: f[4], uK: (v - f[0]) / f[1] }); for (const o of root.children) for (const k in din) if (k in o.mat.u) o.mat.u[k] = din[k]; } };
}
