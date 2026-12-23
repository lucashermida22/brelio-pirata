// Cielo real de noche: 3.398 estrellas con su sitio, brillo y color, la Luna con su fase y Saturno. Los datos los hornea tools/cielo_real.py.
//   const C = await buildCielo(E)      C.root · C.luna y C.saturno (dirección) · C.paso(v, camara, velo) una vez por fotograma
// No hay Vía Láctea ni estrellas de más: con la Luna casi llena no se ven. El brillo se comprime un poco para que quepa en una pantalla; el orden no cambia.
import { sphere } from '../engine/shapes.js';
const U = { cielo: new URL('../assets/rapitan-cielo.bin', import.meta.url).href, luna: new URL('../assets/rapitan-luna.webp', import.meta.url).href };
export const LEJOS = 88000, CERCA = 56000, bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

// luz del cielo en una dirección; la usan la bóveda y la bruma de los montes, así que el horizonte casa solo. uLuna: dirección de la Luna
export const AIRE = `
vec3 cieloEn(vec3 d){ float h=max(d.y,0.),m=max(dot(d,uLuna),-1.),a=acos(clamp(m,-1.,1.)),x=1./(h+.12*exp(-h*7.)+.02);
 float ray=.75*(1.+m*m),mie=.030*exp(-a*2.2)+.075*exp(-a*7.)+.16*exp(-a*30.);
 vec3 c=vec3(.0125,.0205,.0420)*ray*(1.+.115*min(x,14.)*vec3(1.05,.92,.68))+vec3(1.,.95,.86)*mie*(.6+.5*exp(-h*4.));
 vec2 q=normalize(d.xz+1e-5); float ja=max(dot(q,vec2(-.545,.838)),0.); c+=vec3(1.,.62,.32)*(.050*pow(ja,9.)*exp(-h*7.5)+.012*pow(ja,3.)*exp(-h*3.5));
 return c; }`;

const QUAD = { position: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) };
export const cartel = () => ({ position: QUAD.position.slice(), normal: QUAD.normal.slice(), uv: QUAD.uv.slice(), index: QUAD.index.slice() });

export async function buildCielo(E) {
  const [buf, im] = await Promise.all([fetch(U.cielo).then((r) => r.arrayBuffer()), bmp(U.luna)]), D = new DataView(buf), n0 = D.getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), N = J.n, P = new Int16Array(buf.slice(4 + n0, 4 + n0 + N * 6)), M = new Uint8Array(buf, 4 + n0 + N * 6, N), B = new Uint8Array(buf, 4 + n0 + N * 7, N), luna = J.luna.slice(0, 3), sat = J.saturno, root = E.group();
  const uC = { uLuna: luna }, uE = { uPx: .001, uVelo: 1, uVer: 1 }, caja = [0, 0, 0, 1e6];
  root.add(E.obj({ geo: E.geo(sphere(1, 48, 32)), cull: false, bounds: caja, mat: E.mat({ name: 'rapitan-cielo', unlit: true, side: 'double', cast: false, uniforms: uC, glsl: AIRE, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P=uCam+normalize(P)*${LEJOS}.; }`, surf: `void surf(inout Surface s){ vec3 d=normalize(vWP-uCam); s.albedo=vec3(0.); s.emissive=cieloEn(d)*(1.+.012*(ign(gl_FragCoord.xy)-.5)); }` }) }));
  // estrellas: hasta la magnitud 5,2 más o menos, que es lo que deja la Luna a esa altura
  const VE = 5.35, im4 = [], id = [], color = (bv) => { const t = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)), k = Math.min(1, Math.max(0, (t - 3200) / 7800)); return [1 - .30 * k ** .8, .80 + .10 * Math.sin(k * 3), .58 + .42 * Math.min(1, k * 1.5)]; };
  const mete = (d, m, c, fijo) => { const f = Math.min(1, (VE - m) / 1.1); if (f <= 0) return; const b = .72 * 10 ** (-.4 * .86 * (m - 2)) * f * f * (3 - 2 * f), l = .3 * c[0] + .6 * c[1] + .1 * c[2]; im4.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, d[0], d[1], d[2], 1); id.push(c[0] / l * b, c[1] / l * b, c[2] / l * b, fijo ? -1 : (im4.length * .618) % 1); };
  for (let i = 0; i < N; i++) mete([P[i * 3] / 32767, P[i * 3 + 1] / 32767, P[i * 3 + 2] / 32767], M[i] / 25 - 2, color(B[i] / 100 - .4), false); mete(sat, sat[3], [1, .90, .70], true); const vistas = id.length / 4;
  root.add(E.obj({ geo: E.geo(cartel()), instances: new Float32Array(im4), inst: new Float32Array(id), cull: false, bounds: caja, order: 1, mat: E.mat({ name: 'rapitan-estrellas', unlit: true, side: 'double', blend: 'add', cast: false, uniforms: uE,
    glsl: `
#ifdef VERTEX
flat out float vGr;
#else
flat in float vGr;
#endif
`,
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 d=iMat[3].xyz,x=normalize(cross(d,vec3(0.,1.,0.))),y=cross(x,d); float b=dot(iData.rgb,vec3(.3,.6,.1)),g=uPx*(4.2+5.5*clamp(b*.22,0.,1.)); vGr=g/uPx; P=uCam+(d+(x*aPos.x+y*aPos.y)*g)*${CERCA}.-d; uv=aPos.xy; }`,
    surf: `void surf(inout Surface s){ float r=length(vUV)*vGr,ap=vInst.w<0.?0.:1.; vec3 d=normalize(vWP-uCam); float b=dot(vInst.rgb,vec3(.3,.6,.1)),ti=1.+ap*(.10+.30*exp(-d.y*5.))*sin(uTime*(5.+7.*vInst.w)+vInst.w*80.)*sin(uTime*(3.1+4.*vInst.w)+vInst.w*31.);
 float n=1.05,c=exp(-r*r/(2.*n*n))+.045*exp(-r*r/14.)*smoothstep(.8,4.,b); s.albedo=vec3(0.); s.emissive=vInst.rgb*c*ti*uVer*smoothstep(1.,.8,length(vUV)); s.alpha=1.; }` }) }));
  // la Luna: disco con su foto ya iluminada y, alrededor, el resplandor
  const R = Math.tan(J.luna[3] / 2) * 1.1;
  const disco = (k, extra) => E.obj({ geo: E.geo(cartel()), cull: false, bounds: caja, ...extra, mat: E.mat({ name: 'rapitan-luna' + k, unlit: true, side: 'double', cast: false, uniforms: { ...uC, uTam: R * k, ...(k === 1 ? { uDisco: E.tex(im, { srgb: false, wrap: 'clamp' }) } : {}) }, blend: 'add',
    vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 d=uLuna,x=normalize(cross(d,vec3(0.,1.,0.))),y=cross(x,d); P=uCam+(d+(x*aPos.x+y*aPos.y)*uTam)*${CERCA + 3000}.; uv=aPos.xy; }`,
    surf: k === 1 ? `void surf(inout Surface s){ vec4 t=texture(uDisco,vec2(vUV.x,-vUV.y)*.5+.5); s.albedo=vec3(0.); s.emissive=t.rgb*t.rgb*vec3(1.,.95,.84)*3.4*t.a; s.alpha=1.; }`
      : `void surf(inout Surface s){ float r=length(vUV); s.albedo=vec3(0.); s.emissive=vec3(1.,.93,.80)*(.40*exp(-r*18.)+.10*exp(-r*5.))*smoothstep(1.,.55,r); s.alpha=1.; }` }) });
  root.add(disco(14, { order: 2 }), disco(1, { order: 3 }));
  return { root, luna, saturno: sat.slice(0, 3), vistas,
    paso(v, cam, ver = 1) { uE.uPx = 2 * Math.tan(cam.fov * Math.PI / 360) / Math.min(1080, Math.max(540, E.canvas.height)); uE.uVer = ver; for (const o of root.children) for (const k of ['uPx', 'uVer']) if (k in o.mat.u) o.mat.u[k] = uE[k]; } };
}
