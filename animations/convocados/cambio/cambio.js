// El cambio: cada rugido es una onda que dobla el mundo y sube una consola, de 8 bits a la catarata de verdad.
// Cada época se pinta entera en su lienzo, con su resolución y su ritmo; al final un solo sombreador decide qué época toca en cada punto y dobla la imagen al paso de las ondas.
import * as T from 'three';
import { FICHEROS } from '../../dragon/ficheros.js';
import { mundo, azar, malla } from './mundo.js';
import { marcadores } from './marcador.js';
import { plano, radio, vistas, EPOCAS, GUIONES } from './guion.js';

T.ColorManagement.enabled = false;
const VERDAD = [960, 540], TALLAS = [[192, 108], [320, 180], [720, 405]], PUNTOS = 1920 * 1080, PUNTOS_REAL = 1760 * 990, ULTIMA = 1280;      // con más puntos no se nota y la gráfica se ahoga

/** La escena, preparada y calentada.  const e = await crea({ canvas, ancho, alto, dpr, guion, real });  e.tam(w, h, dpr);  e.pinta(c, dt);  e.fuera();
 *  c: segundo de la escena, de 0 a dur.  guion: 'arenita', 'desconectado' o 'corto' (guion.js); e.guion(otro) lo cambia sin volver a cargar nada.  real: quien pinta lo de verdad (contrato en real.js); si no se dice, la catarata del motor. */
export async function crea({ canvas: lienzo, ancho, alto, dpr = 1, guion = 'arenita', real, avisa = () => {} }) {
let gu = GUIONES[guion]; const segundo = (c) => plano(gu, c); avisa('Montando las consolas'); const hayReal = real ? Promise.resolve(real) : import('./real.js').then((x) => x.catarata({ ancho, alto, dpr, avisa })); hayReal.catch(() => {});
const P = await (await fetch(FICHEROS['plano.json'])).json(), m = await mundo(P);
const re = new T.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' }); re.outputColorSpace = T.LinearSRGBColorSpace; re.autoClear = false;
const cam = new T.PerspectiveCamera(44, 16 / 9, .3, 3000), SOL = new T.Vector3(-0.8409, 0.3907, -0.3744), pecho = m.dr.hueso('pecho'), cabeza = m.dr.hueso('cabeza');

// ---- el campo: por dónde va la onda. Crece desde el dragón y se retrasa con la distancia, así se pega al relieve. Lo usan la imagen y los vértices.
const CAMPO = /* glsl */`
uniform vec2 centro2; uniform float asp; uniform float rad[4]; uniform vec4 on[4]; uniform vec2 on2[4]; uniform int base,tras[4];      // on: grosor, cuánto dobla, ecos, fuerza que le queda
float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float ru(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float campo(vec2 u,float dist){ float n=length((u-centro2)*vec2(1.,1./asp)); return n*(1.+.17*clamp(log(max(dist,1.)/25.),-1.,1.7))+(ru(u*vec2(16.,9.)*1.6)-.5)*.022*min(n*6.,1.); }
float q2(float d,float a){ return exp(-d*d/(a*a)); }
float empuje(float F){ float e=0.; for(int i=0;i<4;i++){ if(rad[i]<0.) continue; float d=F-rad[i],a=on[i].x; float k=q2(d,a)-.55*q2(d+a*1.5,a*.8); for(int j=1;j<=3;j++){ if(float(j)>on[i].z) break; float x=d+a*2.9*float(j); k+=(q2(x,a*.75)-.5*q2(x+a,a*.6))*.5/float(j); } e+=k*on[i].y*on[i].w; } return e; }
`;
const U = { centro2: { value: new T.Vector2() }, asp: { value: 16 / 9 }, rad: { value: [-1, -1, -1, -1] }, base: { value: 0 }, tras: { value: [0, 0, 0, 0] }, on: { value: [0, 0, 0, 0].map(() => new T.Vector4()) }, on2: { value: [0, 0, 0, 0].map(() => new T.Vector2()) }, paf: { value: new T.Vector4() }, ojo: { value: new T.Vector3() }, foco: { value: new T.Vector3() }, reloj: { value: 0 }, sol: { value: SOL } };
const PIEL = /* glsl */`
#ifdef PIEL
uniform highp sampler2D huesos; attribute vec4 hj,hw;
mat4x3 hueso(float j){ int i=int(j+.5)*3; return transpose(mat3x4(texelFetch(huesos,ivec2(i,0),0),texelFetch(huesos,ivec2(i+1,0),0),texelFetch(huesos,ivec2(i+2,0),0))); }
mat4x3 piel(){ return hueso(hj.x)*hw.x+hueso(hj.y)*hw.y+hueso(hj.z)*hw.z+hueso(hj.w)*hw.w; }
#endif
`;
// los huesos del dragón en un instante, para el sombreador: una fila de tres puntos por hueso
function esqueleto() { const { H, nh, nf } = m.dr, a = new Float32Array(nh * 12), t = new T.DataTexture(a, nh * 3, 1, T.RGBAFormat, T.FloatType); return { t, pon(f) { f = Math.min(nf - 1.001, Math.max(0, f)); const i = Math.floor(f), k = f - i, x = i * nh * 12, y = x + nh * 12; for (let q = 0; q < a.length; q++) a[q] = H[x + q] + (H[y + q] - H[x + q]) * k; t.needsUpdate = true; } }; }
const huesos = [0, 1, 2, 3].map(esqueleto);

// ---- texturas del juego malo: 64 puntos, repetidas
const r = azar(9);
function baldosa(n, f) { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); return fija(new T.CanvasTexture(c)); }
function fija(t) { t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.magFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; return t; }
const mota = (x, n, cs, k, s) => { for (let i = 0; i < k; i++) { x.fillStyle = cs[Math.floor(r() * cs.length)]; x.fillRect(Math.floor(r() * n), Math.floor(r() * n), s, s); } };
const tRoca = baldosa(64, (x, n) => { x.fillStyle = '#a5805a'; x.fillRect(0, 0, n, n); mota(x, n, ['#8f6c49', '#b9946b', '#7d5c3c', '#c4a27a'], 420, 3); x.strokeStyle = '#6d4e31'; x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, i * 16 + 8); x.lineTo(20, i * 16 + 5); x.lineTo(44, i * 16 + 11); x.lineTo(64, i * 16 + 8); x.stroke(); } });
const tHierba = baldosa(64, (x, n) => { x.fillStyle = '#3f9a2c'; x.fillRect(0, 0, n, n); mota(x, n, ['#358424', '#4fb038', '#2d731f', '#62c247'], 700, 2); });
const tAgua = baldosa(64, (x, n) => { x.fillStyle = '#2f8df0'; x.fillRect(0, 0, n, n); mota(x, n, ['#2a7fe0', '#3f9bfa'], 60, 6); x.strokeStyle = '#d8efff'; x.lineWidth = 3; for (const a of [8, 27, 45]) { x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + 9, 20, a - 9, 44, a, 64); x.stroke(); } x.fillStyle = '#fff'; for (const [a, b] of [[14, 12], [36, 40], [54, 22]]) { x.beginPath(); x.ellipse(a, b, 4, 2, 0, 0, 7); x.fill(); } });
const tEsc = baldosa(64, (x, n) => { x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.strokeStyle = '#9a9a9a'; x.lineWidth = 3; for (let j = 0; j < 4; j++) for (let i = -1; i < 5; i++) { x.beginPath(); x.arc(i * 16 + (j % 2) * 8, j * 16, 9, 0, 3.1416); x.stroke(); } });
const tCielo = (() => { // cielo de dibujo: nubes copiadas y un sol con cara, justo donde está el de verdad
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#1c6fe8'); g.addColorStop(1, '#9fdcff'); x.fillStyle = g; x.fillRect(0, 0, 2048, 1024);
  const nube = (a, b) => { x.fillStyle = '#fff'; for (const [i, j, q] of [[-34, 6, 20], [-12, -8, 28], [16, -4, 25], [38, 8, 18], [0, 10, 24]]) { x.beginPath(); x.arc(a + i, b + j, q, 0, 7); x.fill(); } x.fillRect(a - 40, b + 8, 84, 20); }; for (let i = 0; i < 11; i++) nube(i * 190 + 60, 335 + (i % 3) * 62);
  x.save(); x.translate((Math.atan2(SOL.z, SOL.x) / 6.28318 + .5) * 2048, (1 - Math.asin(SOL.y) / 1.5708) * 512); x.fillStyle = '#ffc400'; for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(-11, 48); x.lineTo(11, 48); x.lineTo(0, 74); x.fill(); } x.fillStyle = '#ffe21a'; x.beginPath(); x.arc(0, 0, 44, 0, 7); x.fill(); x.strokeStyle = '#d98a00'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#222'; for (const a of [-15, 15]) { x.beginPath(); x.ellipse(a, -9, 5, 9, 0, 0, 7); x.fill(); } x.fillStyle = '#fff'; for (const a of [-13, 17]) { x.beginPath(); x.arc(a, -13, 2.3, 0, 7); x.fill(); } x.strokeStyle = '#7a3b00'; x.lineWidth = 5; x.beginPath(); x.arc(0, 4, 21, .3, 2.84); x.stroke(); x.fillStyle = '#ff8f5a'; for (const a of [-29, 29]) { x.beginPath(); x.arc(a, 8, 6, 0, 7); x.fill(); } x.restore(); return fija(new T.CanvasTexture(c)); })();
// ---- texturas de la consola buena: las fotos del valle, encogidas
async function foto(origen, n, h = n) { const b = await createImageBitmap(typeof origen === 'string' ? await (await fetch(origen)).blob() : origen, { resizeWidth: n, resizeHeight: h, resizeQuality: 'high', premultiplyAlpha: 'none' }), t = new T.Texture(b); fija(t); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
const deDragon = async (i) => { const d = await (await fetch(FICHEROS['dragon.glb'])).arrayBuffer(), v = new DataView(d), n = v.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 20, n))), im = j.images[i], w = j.bufferViews[im.bufferView]; return new Blob([new Uint8Array(d, 28 + n + (w.byteOffset || 0), w.byteLength)], { type: im.mimeType }); };
const [f0, f1, f2, fE, fP, fC, fD, fA] = await Promise.all([foto(FICHEROS['roca0-c.webp'], 256), foto(FICHEROS['roca2-c.webp'], 256), foto(FICHEROS['roca3-c.webp'], 256), foto(FICHEROS['agua-espuma.webp'], 256), foto(FICHEROS['plantas-c.webp'], 1024, 1536), foto(FICHEROS['cielo.webp'], 1024, 256), deDragon(0).then((b) => foto(b, 512)), deDragon(3).then((b) => foto(b, 256))]);

// ---- los mundos. Los vértices también se apartan al paso de la onda: los árboles se doblan y el agua se abomba.
const VS = CAMPO + PIEL + /* glsl */`
attribute vec3 tinte; uniform int clase,epoca; uniform vec3 ojo,foco; uniform vec4 paf; varying vec2 vuv; varying vec3 vn,vt,vp; varying vec3 vaf;
void main(){ vuv=uv; vn=normal; vt=tinte; vec3 p=position;
#ifdef PIEL
  mat4x3 M=piel(); p=M*vec4(p,1.); vn=normalize(mat3(M)*normal);
  if(epoca==0){ vec3 a=normalize(ojo-foco),q=p-foco; p=foco+q-a*dot(q,a)*paf.w*.85+paf.xyz; }      // el porrazo: se viene a la pantalla y se aplasta
#endif
  vec4 c=projectionMatrix*viewMatrix*vec4(p,1.);
  if(clase!=0&&clase!=3&&c.w>0.){ float dist=distance(p,ojo),e=empuje(campo(c.xy/c.w*.5+.5,dist)); vec3 f=normalize(p-foco); float alto=clase==4?(epoca==2?tinte.x*1.6:clamp(fract(uv.y)*1.5,.2,1.)):.35; p+=(f*.8+normal*(clase==4?0.:.7)+vec3(0.,clase==4?-.35:.1,0.))*e*dist*alto*(clase==1?1.4:1.); c=projectionMatrix*viewMatrix*vec4(p,1.); }
  vp=p; if(epoca==1&&c.w>0.){ vec2 g=vec2(160.,90.); c.xy=floor(c.xy/c.w*g+.5)/g*c.w; }      // la segunda consola no sabe de medios píxeles: todo tiembla
  vaf=vec3(uv*c.w,c.w); gl_Position=c; }`;
const FS = /* glsl */`
precision highp float; uniform sampler2D tex,tex2,tex3; uniform int clase,epoca; uniform vec3 ojo,sol,foco; uniform float reloj; varying vec2 vuv; varying vec3 vn,vt,vp; varying vec3 vaf;
void main(){ vec3 n=normalize(vn),v=normalize(ojo-vp),c; vec3 d=-v; float lejos=distance(vp,ojo);
  if(epoca<2){ vec2 u=epoca==1?mix(vuv,vaf.xy/vaf.z,clase==0?.0:.55):vuv;
    if(clase==3){ c=texture2D(tex,vec2(atan(d.z,d.x)/6.28318+.5,.5+asin(clamp(d.y,-1.,1.))/3.1416)).rgb; if(epoca==1) c=mix(vec3(.55,.62,.86),c,.55); }
    else { if(dot(n,v)<0.) n=-n; vec3 s=normalize(vec3(.35,.8,.5)); float l=.52+.6*max(dot(n,s),0.),br=pow(max(dot(n,normalize(v+s)),0.),26.);
      if(clase==1) c=texture2D(tex,u+vec2(0.,-reloj*1.1)).rgb*(.8+.3*l); else if(clase==0) c=vt*mix(vec3(1.),texture2D(tex,u).rgb,.55)*l+br*.5; else if(clase==4) c=vt*(.55+.55*l); else c=mix(texture2D(tex,u).rgb,texture2D(tex2,u*1.7).rgb,smoothstep(.45,.62,n.y))*l;
      if(epoca==1){ c=pow(c,vec3(1.25))*vec3(.92,.9,1.); c=mix(vec3(.5,.56,.8),c,exp(-max(lejos-22.,0.)*.0055)); } else c=mix(vec3(.62,.86,1.),c,exp(-lejos*.0009)); } }
  else {
    if(clase==3){ c=pow(texture2D(tex,vec2(atan(d.z,d.x)/6.28318+.5,1.-asin(clamp(d.y,0.,1.))/1.5708)).rgb,vec3(.8))*vec3(1.15,1.1,1.05); float s=max(dot(d,sol),0.); c+=vec3(1.,.8,.5)*(pow(s,700.)*2.+pow(s,30.)*.35); }
    else { if(dot(n,v)<0.) n=-n; float l=max(dot(n,sol),0.),cie=.5+.5*n.y; vec3 luz=vec3(1.25,.98,.68)*l+mix(vec3(.3,.27,.24),vec3(.5,.6,.78),cie)*.95; vec3 h=normalize(v+sol);
      if(clase==0){ c=(vt.z>.5?texture2D(tex2,vuv).rgb*vec3(1.35,.8,.62):texture2D(tex,vuv).rgb*vec3(1.1,1.12,.9))*1.75*luz+vec3(1.,.95,.8)*pow(max(dot(n,h),0.),18.)*.4+pow(1.-max(dot(n,v),0.),3.)*vec3(.35,.45,.55)*.7; }
      else if(clase==1){ float a=texture2D(tex,vec2(vuv.x*.42,vuv.y*.09-reloj*.26)).r,b=texture2D(tex,vec2(vuv.x*.7+.3,vuv.y*.14-reloj*.38)).r; c=mix(vec3(.12,.3,.42),vec3(.86,.95,1.),smoothstep(.12,1.,a*.65+b*.5)); }
      else if(clase==4){ vec4 t=texture2D(tex,vuv); if(t.a<.45) discard; c=t.rgb*vec3(1.5,1.7,1.15)*(.65+.55*vt.x); }
      else { vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; vec3 a=texture2D(tex,vp.zy/7.).rgb*w.x+texture2D(tex,vp.xy/7.).rgb*w.z+texture2D(tex2,vp.xz/6.).rgb*w.y; a=mix(a,texture2D(tex3,vp.xz/5.).rgb,smoothstep(.6,.85,n.y)); c=a*vec3(2.,1.8,1.5)*luz; }
      if(clase!=0){ vec3 w=vp-foco; float t=dot(w,-sol); if(t>0.) c*=1.-.5*smoothstep(7.,2.5,length(w+sol*t)); }      // la sombra redonda del dragón
      c=mix(mix(vec3(.62,.7,.78),vec3(1.,.82,.56),pow(max(dot(d,sol),0.),3.)),c,exp(-max(lejos-18.,0.)*.0032)); } }
  gl_FragColor=vec4(c,1.); }`;
const mat = (clase, epoca, t) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, blending: T.NoBlending, defines: clase ? {} : { PIEL: 1 }, uniforms: { ...U, huesos: { value: huesos[epoca].t }, clase: { value: clase }, epoca: { value: epoca }, tex: { value: t[0] }, tex2: { value: t[1] ?? t[0] }, tex3: { value: t[2] ?? t[0] } } });
const boveda = (() => { const g = new T.SphereGeometry(900, 40, 24), { position: p, uv, normal: n } = g.attributes; return malla({ p: p.array, n: n.array, uv: uv.array, ix: g.index.array }); })();
const TX = [{ 0: [tEsc], 1: [tAgua], 2: [tRoca, tHierba], 3: [tCielo], 4: [tRoca] }, null, { 0: [fD, fA], 1: [fE], 2: [f0, f1, f2], 3: [fC], 4: [fP] }]; TX[1] = TX[0];
const cielos = [], esc = [0, 1, 2].map((e) => { const s = new T.Scene(); for (const [g, k] of [...(e < 2 ? m.malas : m.medias), [boveda, 3]]) { const o = new T.Mesh(g, mat(k, e, TX[e][k])); o.frustumCulled = false; s.add(o); if (k === 3) { cielos.push(o); o.matrixAutoUpdate = false; } } return s; });
// La bóveda va con la cámara: se mueve en el sombreador, que es quien sabe dónde está.
for (const o of cielos) o.material.vertexShader = VS.replace('vec3 p=position;', 'vec3 p=position+ojo;'), o.material.needsUpdate = true;
// ojos saltones y salpicadura de gotas de cuatro caras, solo en las dos primeras
const liso = (a, b, c) => new T.ShaderMaterial({ blending: T.NoBlending, uniforms: { c: { value: new T.Vector3(a, b, c) } }, vertexShader: 'varying vec3 n; void main(){ n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 n; uniform vec3 c; void main(){ vec3 m=normalize(n); gl_FragColor=vec4(c*(.62+.45*max(dot(m,normalize(vec3(.3,.8,.5))),0.))+pow(max(m.z,0.),40.)*.3,1.); }' });
const extra = new T.Group(), ojos = [1, -1].map((s) => { const o = new T.Mesh(new T.SphereGeometry(.2, 10, 8), liso(1, 1, 1)), q = new T.Mesh(new T.SphereGeometry(.1, 8, 6), liso(.05, .05, .05)); q.position.set(s * .03, 0, .14); o.add(q); o.userData.s = s; extra.add(o); return o; });
const gB = new T.ConeGeometry(.55, 2.2, 4), mB = liso(.78, .92, 1), bolas = Array.from({ length: 110 }, () => { const o = new T.Mesh(gB, mB); o.userData = { a: r() * 6.28, v: 6 + r() * 14, u: 4 + r() * 12, s: .1 + r() * .2, t: 3.95 + r() * .9 }; extra.add(o); return o; });

// ---- lo de verdad: a qué distancia está cada punto de la imagen buena
const escR = new T.Scene(), deVerdad = (clase) => new T.ShaderMaterial({ side: T.DoubleSide, blending: T.NoBlending, defines: clase ? {} : { PIEL: 1 }, uniforms: { ojo: U.ojo, huesos: { value: huesos[3].t }, drag: { value: clase ? 0 : 1 } }, vertexShader: PIEL + 'varying vec3 p; void main(){ p=position;\n#ifdef PIEL\n p=piel()*vec4(p,1.);\n#endif\n gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'precision highp float; varying vec3 p; uniform vec3 ojo; uniform float drag; void main(){ gl_FragColor=vec4(distance(p,ojo),drag,0.,1.); }' }); for (const [g, k] of m.reales) { const o = new T.Mesh(g, deVerdad(k)); o.frustumCulled = false; escR.add(o); }

// ---- pases de imagen
const lona = new T.Mesh(new T.PlaneGeometry(2, 2)), escL = new T.Scene(), camL = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); lona.frustumCulled = false; escL.add(lona);
const pase = (fs, u, o = {}) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: u, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; varying vec2 q;\n${fs}`, ...o });
const BAYER = 'float by(vec2 p){ p=mod(floor(p),4.); float a=mod(p.x,2.),b=mod(p.y,2.),c=floor(p.x/2.),d=floor(p.y/2.); return (4.*mod(2.*b+3.*a-4.*a*b+4.,4.)+mod(2.*d+3.*c-4.*c*d+4.,4.))/16.-.47; }\n';
const PAL = [[0, 0, 0], [252, 252, 252], [188, 188, 188], [0, 88, 248], [60, 188, 252], [164, 228, 252], [0, 168, 0], [184, 248, 24], [0, 88, 0], [248, 56, 0], [168, 16, 0], [228, 92, 16], [136, 80, 0], [248, 184, 0], [80, 48, 0], [252, 224, 168]].map((x) => new T.Vector3(...x.map((y) => y / 255)));
const uP = { a: { value: null }, hud: { value: null }, d: { value: new T.Vector2() } };
const POST = [
  pase(`uniform sampler2D a,hud; uniform vec3 pal[16]; ${BAYER} void main(){ vec3 c=texture2D(a,q).rgb; c=(c-.5)*1.15+.5+by(gl_FragCoord.xy)*.16; float m=9.; vec3 o; for(int i=0;i<16;i++){ vec3 d=(c-pal[i])*vec3(.9,1.2,.8); float x=dot(d,d); if(x<m){ m=x; o=pal[i]; } } vec4 h=texture2D(hud,q); gl_FragColor=vec4(mix(o,h.rgb,h.a),1.); }`, { ...uP, pal: { value: PAL } }),
  pase(`uniform sampler2D a,hud; ${BAYER} void main(){ vec3 c=texture2D(a,q).rgb; c=floor(c*21.+.5+by(gl_FragCoord.xy)*1.1)/21.; vec4 h=texture2D(hud,q); gl_FragColor=vec4(mix(c,h.rgb,h.a),1.); }`, uP),
  pase('uniform sampler2D a,hud; uniform vec2 d; void main(){ vec3 c=texture2D(a,q).rgb,s=vec3(0.); for(int i=0;i<16;i++){ float w=float(i)*2.399,k=sqrt(float(i)+.5)*2.6; vec3 x=texture2D(a,q+vec2(cos(w),sin(w))*k*d).rgb; s+=max(x-.55,0.); } c=c*.92+s/16.*1.1; c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.22); vec4 h=texture2D(hud,q); gl_FragColor=vec4(mix(c,h.rgb,h.a),1.); }', uP),
  // la última consola: la imagen buena, pero pasada de nitidez, de color y de contraste, y con destello de objetivo
  pase('uniform sampler2D a,hud; uniform vec2 d,so; vec3 A(vec2 p){ return texture2D(a,vec2(p.x,1.-p.y)).rgb; } void main(){ vec3 c,b; { vec3 M[4]; vec3 V[4]; for(int k=0;k<4;k++){ vec2 s=vec2(k==0||k==2?-1.:1.,k<2?-1.:1.); vec3 u=vec3(0.),w=vec3(0.); for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec3 x=A(q+s*vec2(float(i),float(j))*d*1.15); u+=x; w+=x*x; } u/=16.; M[k]=u; V[k]=abs(w/16.-u*u); } float m=9.; for(int k=0;k<4;k++){ float x=V[k].r+V[k].g+V[k].b; if(x<m){ m=x; c=M[k]; } } } b=(A(q+vec2(d.x,0.))+A(q-vec2(d.x,0.))+A(q+vec2(0.,d.y))+A(q-vec2(0.,d.y)))*.25; c+=(c-b)*.9; c=pow(max(c,0.),vec3(.66)); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.75); c=mix(c,c*vec3(.8,1.02,1.2),smoothstep(.55,.1,l)*.8); c=mix(c,c*vec3(1.18,1.,.78),smoothstep(.45,.9,l)); float e=exp(-abs(q.y-so.y)*70.)*exp(-abs(q.x-so.x)*2.); c+=vec3(.25,.5,1.)*e*.6; for(int i=1;i<5;i++){ vec2 p=mix(so,1.-so,float(i)*.27); float r=length((q-p)*vec2(1.78,1.)); c+=vec3(.15,.3,.2)*smoothstep(.05*float(i),.045*float(i),r)*.18; } vec4 h=texture2D(hud,q); gl_FragColor=vec4(mix(c,h.rgb,h.a),1.); }', { ...uP, so: { value: new T.Vector2() } }),
];
const uM = { ...U, tV: { value: null }, e0: { value: null }, e1: { value: null }, e2: { value: null }, e3: { value: null }, e4: { value: null }, traga: { value: 0 }, sombra: { value: 0 } };
const mezcla = pase(CAMPO + /* glsl */`
uniform sampler2D tV,e0,e1,e2,e3,e4; uniform float traga,sombra;
vec3 lin(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
vec3 epoca(int k,vec2 u){ u=clamp(u,vec2(.001),vec2(.999)); vec3 c=k==0?texture2D(e0,u).rgb:k==1?texture2D(e1,u).rgb:k==2?texture2D(e2,u).rgb:k==3?texture2D(e3,u).rgb:texture2D(e4,vec2(u.x,1.-u.y)).rgb; return lin(c); }
void main(){ vec4 v=texture2D(tV,q); float dist=v.a>.5?v.r/v.a:900.,F=campo(q,dist); vec2 w=(q-centro2)*vec2(1.,1./asp); float n=length(w)+1e-4; vec2 dir=w/n*vec2(1.,asp);
  int k=base; float borde=9.; for(int i=0;i<4;i++){ if(rad[i]>F) k=tras[i]; if(rad[i]>0.&&abs(F-rad[i])<abs(borde)) borde=F-rad[i]; }
  float emp=empuje(F); 
  float yo=v.g>.5?.22:1.;      // el dragón es quien manda la onda: a él casi no lo deforma
  // antes de cada golpe todo se encoge hacia el pecho
  float tr=traga*.1*mix(1.,.45,step(yo,.5))*exp(-n*n/.07)*min(n/.05,1.); vec2 des=-dir*emp*yo+dir*tr; float sep=.3*max(yo,.35)*(1.-.7*min(traga,1.));
  vec3 c=vec3(epoca(k,q+des*(1.-sep)).r,epoca(k,q+des).g,epoca(k,q+des*(1.+sep)).b); vec3 L=vec3(0.);
  // el frente es un cuerpo de cristal: luz por arriba, sombra por debajo
  float lado=w.y/n*.8-w.x/n*.35;
  for(int i=0;i<4;i++){ if(rad[i]<0.) continue; float a=on[i].x,f=on[i].w,d=F-rad[i],x=d/a,b=x*exp(-x*x)*2.3; for(int j=1;j<=3;j++){ if(float(j)>on[i].z) break; float y=(d+a*2.9*float(j))/(a*.75); b+=y*exp(-y*y)*2.3*.45/float(j); }
    c*=max(1.+.95*b*lado*f,0.); c*=1.-.5*q2(d-a*1.6,a*.7)*f; float tras=d<0.?exp(d/(a*3.5)):0.; c*=1.+tras*f*on2[i].x*vec3(1.1,.85,.55);
    L+=(exp(-abs(d)/.0035)*1.6+exp(-abs(d)/.02)*.22)*f*on2[i].x*mix(vec3(1.,.72,.38),vec3(.55,.8,1.),clamp(b*lado*2.+.3,0.,1.)); L+=pow(max(b*lado,0.),2.)*f*vec3(.6,.8,1.)*.5; }
  c*=mix(1.,.32+.68*exp(-n*n/.06),sombra); L+=vec3(1.,.72,.38)*traga*(exp(-n*n/.0011)*3.+.5*exp(-pow((n-.13*(1.3-traga))/.012,2.))*traga);
  gl_FragColor=vec4(c+L,1.); }`, uM);
const baja4 = pase('uniform sampler2D a; uniform vec2 d; uniform float um; void main(){ vec3 s=vec3(0.); for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)/14.); vec3 c=texture2D(a,q+d*float(i)).rgb; s+=max(c-um,0.)*w; } gl_FragColor=vec4(s/6.45,1.); }', { a: { value: null }, d: { value: new T.Vector2() }, um: { value: 0 } });
const uF = { a: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, sac: { value: new T.Vector3() }, fl: { value: 0 }, franja: { value: 0 }, tele: { value: -1 }, cromo: { value: 0 } };
const final = pase(/* glsl */`uniform sampler2D a,b1,b2,b3; uniform vec3 sac; uniform float fl,franja,cromo,tele;
// como una tele vieja: una raya, un punto y nada
void main(){ vec2 cae=vec2(1.); if(tele>0.) cae=vec2(mix(1.,.004,smoothstep(.16,.38,tele)),mix(1.,.006,smoothstep(0.,.15,tele))); vec2 z=(q-.5)/cae+.5; vec2 u=(z-.5)/(1.+sac.z)+.5+sac.xy; vec2 r=(u-.5)*cromo; vec3 c=vec3(texture2D(a,u+r).r,texture2D(a,u).g,texture2D(a,u-r).b); vec3 g=texture2D(b1,u).rgb*.35+texture2D(b2,u).rgb*.32+texture2D(b3,u).rgb*.4+vec3(1.,.85,.6)*fl; vec3 b=pow(clamp(c,0.,1.),vec3(1./2.2)); vec3 o=1.-(1.-b)*exp(-(max(c-1.,0.)*.5+g)*1.5); if(q.y<franja||q.y>1.-franja) o=vec3(0.); if(tele>0.){ vec2 h=abs(q-.5)-.5*cae; float f=length(max(h,0.)*vec2(1.78,1.)),k=smoothstep(0.,.15,tele)*(1.-smoothstep(.45,.75,tele)); o=(max(h.x,h.y)<0.?mix(o,vec3(1.),smoothstep(.03,.15,tele))*(1.-smoothstep(.45,.75,tele)):vec3(0.))+vec3(.7,.85,1.)*k*exp(-f*90.)*.8; } gl_FragColor=vec4(o,1.); }`, uF);

let W = 0, H = 0, L = null; const objetivo = (w, h, tipo = T.HalfFloatType, prof = false, filtro = T.LinearFilter) => new T.WebGLRenderTarget(w, h, { type: tipo, format: T.RGBAFormat, depthBuffer: prof, minFilter: filtro, magFilter: filtro, generateMipmaps: false });
const tira = () => { if (L) for (const x of Object.values(L).flat()) x.dispose(); };
function tam(w, h, d = 1) {
  const k = Math.min(d, Math.sqrt(PUNTOS / (w * h))), a = Math.round(w * k), b = Math.round(h * k); if (a === W && b === H) return; W = a; H = b; tira(); hechas.fill(-1);
  re.setPixelRatio(1); re.setSize(W, H, false); cam.aspect = W / H; U.asp.value = W / H;
  L = { cruda: TALLAS.map(([x, y]) => objetivo(x, y, T.UnsignedByteType, true)), lista: [...TALLAS, [Math.min(W, ULTIMA), Math.round(H * Math.min(1, ULTIMA / W))]].map(([x, y], i) => objetivo(x, y, T.UnsignedByteType, false, i < 2 ? T.NearestFilter : T.LinearFilter)), verdad: objetivo(...VERDAD, T.HalfFloatType, true), junto: objetivo(W, H) }; for (const [q, x] of [['x', 4], ['y', 12], ['z', 36]]) L[q] = [0, 1].map(() => objetivo(Math.ceil(W / x), Math.ceil(H / x)));
}
const hechas = [-1, -1, -1, -1], huds = marcadores(); let cual = null, tB = null;
const pinta = (e, o, fondo = 0, a = 0) => { re.setRenderTarget(o); re.setClearColor(fondo, a); re.clear(); re.render(e, cam); }, pasa = (mt, o) => { lona.material = mt; re.setRenderTarget(o); re.render(escL, camL); };
const mez = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), enF = (q, f) => { const i = Math.min(359, Math.floor(f)), a = q[i], b = q[i + 1], k = f - i; return Array.isArray(a) ? mez(a, b, k) : a + (b - a) * k; };
function camara(s) { const f = s * 30; cam.position.set(...enF(P.camara.pos, f)); cam.fov = enF(P.camara.fov, f); cam.lookAt(...enF(P.camara.target, f)); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const p = pecho(s), q = cabeza(s), c = new T.Vector3(...p).multiplyScalar(.6).addScaledVector(new T.Vector3(...q), .4); U.ojo.value.copy(cam.position); U.foco.value.copy(c); c.project(cam); U.centro2.value.set(Math.min(.8, Math.max(.2, c.x * .5 + .5)), Math.min(.8, Math.max(.2, c.y * .5 + .5))); U.reloj.value = s; }
const ARRIBA = new T.Vector3(0, 1, 0), hacia = new T.Vector3(); function detalles(s) { const c = new T.Vector3(...cabeza(s)), F = c.clone().sub(new T.Vector3(...pecho(s))).normalize(), l = new T.Vector3().crossVectors(F, new T.Vector3(0, 1, 0)).normalize(); for (const o of ojos) { o.position.copy(c).addScaledVector(l, o.userData.s * .42).addScaledVector(F, .35); o.position.y += .42; o.position.add(U.paf.value); o.lookAt(cam.position); } for (const b of bolas) { const { a, v, u, s: q, t } = b.userData, k = s - t; b.visible = k > 0 && k < 2; if (b.visible) { b.position.set(-17.7 + Math.cos(a) * v * k, 74 + Math.sin(a) * v * .6 * k + u * .4 * k - 4.9 * k * k, -418 + 9 * k + Math.sin(a * 3) * 4 * k); b.scale.setScalar(q); b.quaternion.setFromUnitVectors(ARRIBA, hacia.set(-Math.cos(a) * v, 4.9 * k - Math.sin(a) * v * .6 - u * .4, -9).normalize()); } } }

let vivo = false, sAnt = 0;
// El porrazo: el dragón malo se viene encima, se estampa contra la pantalla y resbala. x: segundos desde el golpe
const lado = new T.Vector3(); function choca(x) { const p = U.paf.value; if (x < -.5) return p.set(0, 0, 0, 0); const k = Math.min(1, (x + .5) / .5) ** 2, d = cam.position.distanceTo(U.foco.value); lado.copy(cam.position).sub(U.foco.value).multiplyScalar(k * Math.max(0, 1 - 4.5 / d)); const cae = Math.max(0, x - .35) ** 1.6 * 9; p.set(lado.x, lado.y - cae, lado.z, x < 0 ? 0 : Math.min(1, x / .06)); }
// La imagen de verdad del segundo s, a la gráfica. Hay que leer su lienzo en el mismo turno en que se pinta: después el navegador lo vacía.
function trae(s) { const corte = !vivo || Math.abs(s - sAnt) > .25; vivo = true; if (cual.pinta(s, corte ? 1 / 60 : Math.max(0, s - sAnt), corte)) { tB.needsUpdate = true; re.initTexture(tB); } sAnt = s; }

/** Pinta el segundo c. Solo se calculan las consolas que se ven, y cada una a su ritmo: entre fotograma y fotograma se queda la imagen anterior. */
function pintaTodo(c) {
  const { golpes, cuelga, calla = 1e9, bandas = 1e9, porrazo = 1e9, cartel = 1e9, apaga = 1e9 } = gu; U.base.value = gu.base;
  for (let i = 0; i < 4; i++) { const g = golpes[i], x = g ? radio(g, c) : -1; U.rad.value[i] = x; U.tras.value[i] = g?.a ?? 0; if (g) { U.on.value[i].set(g.an, g.dobla, g.ecos, x < 0 ? 0 : Math.max(0, 1 - Math.max(0, x - 1.5) / 1.2)); U.on2.value[i].set(g.luz, 0); } }
  const ve = vistas(gu, c), quieto = cuelga && c > cuelga[0] && c < cuelga[1] ? cuelga[0] : c;
  // el motor empieza a pintar un poco antes de que se le vea, tapado, para llegar con el agua ya en marcha
  if (ve.some((e) => e > 2) || golpes.some((g) => g.a > 2 && c < g.t && c > g.t - 1.1)) trae(segundo(c)); else { vivo = false; if (cuelga && c > cuelga[0] + .5 && c < cuelga[0] + .7) trae(segundo(golpes[2].t)); }      // y unos fotogramas durante el cuelgue: el primero da un tirón, y con la imagen parada no se nota
  for (const e of ve) { if (e > 3) continue;
    const f = Math.floor(quieto * EPOCAS[e] + 1e-6); if (f === hechas[e]) continue; hechas[e] = f; const s = segundo(f / EPOCAS[e]); if (e < 3) { huds[e].pinta(quieto, c - porrazo, c >= cartel); huds[e].t.needsUpdate = true; } uP.hud.value = huds[e].t; camara(s);
    if (e < 3) { huesos[e].pon(s * 30); if (e < 2) { choca(c - porrazo); detalles(s); esc[e].add(extra); } pinta(esc[e], L.cruda[e], 0x9fdcff, 1); uP.a.value = L.cruda[e].texture; uP.d.value.set(1 / TALLAS[e][0], 1 / TALLAS[e][1]); }
    else { const v = cam.position.clone().addScaledVector(SOL, 500).project(cam); POST[3].uniforms.so.value.set(v.x * .5 + .5, v.y * .5 + .5); uP.a.value = tB; uP.d.value.set(1.3 / 1920, 1.3 / 1080); }
    pasa(POST[e], L.lista[e]);
  }
  const s = segundo(c); camara(s); huesos[3].pon(s * 30); if (golpes.some((g) => c >= g.t && radio(g, c) < 2.75)) pinta(escR, L.verdad);      // solo hace falta mientras pasa una onda
  let tr = 0; for (const g of golpes) { const k = 1 - (g.t - c) / (g === golpes[3] ? g.t - calla : .28); if (k > 0 && c < g.t) tr = Math.max(tr, k * k * g.traga); if (c >= g.t) tr = Math.max(tr, g.traga * Math.exp(-(c - g.t) / .03)); }
  uM.traga.value = tr; uM.sombra.value = Math.min(1, tr * 1.1); uM.tV.value = L.verdad.texture; L.lista.forEach((x, i) => { uM[`e${i}`].value = x.texture; }); uM.e4.value = tB; pasa(mezcla, L.junto);
  const B = baja4.uniforms; for (const k of ['x', 'y', 'z']) { const [a, b] = L[k], de = k === 'x' ? L.junto : k === 'y' ? L.x[1] : L.y[1]; B.a.value = de.texture; B.um.value = k === 'x' ? 1 : 0; B.d.value.set(1.2 / a.width, 0); pasa(baja4, a); B.a.value = a.texture; B.um.value = 0; B.d.value.set(0, 1.2 / a.height); pasa(baja4, b); }
  let tie = 0, luz = 0; if (c >= porrazo) tie += 1.6 * Math.exp(-(c - porrazo) / .16); for (const g of golpes) if (c >= g.t) { tie += g.tiembla * Math.exp(-(c - g.t) / .2); luz += g.luz * Math.exp(-(c - g.t) / .07); } const w = c * 47;
  uF.a.value = L.junto.texture; uF.b1.value = L.x[1].texture; uF.b2.value = L.y[1].texture; uF.b3.value = L.z[1].texture; uF.sac.value.set(Math.sin(w) * .006 * tie, Math.cos(w * 1.31) * .008 * tie, .03 * tie + .05 * tr); uF.fl.value = luz * .2; uF.cromo.value = tie * .006; uF.franja.value = c < bandas ? 0 : .128 * (1 - (1 - Math.min(1, c - bandas)) ** 3); uF.tele.value = c - apaga; pasa(final, null);
}
avisa('Encendiendo la consola buena'); cual = await hayReal; tB = new T.Texture(cual.lienzo); fija(tB); tB.wrapS = tB.wrapT = T.ClampToEdgeWrapping; tB.flipY = false; tB.premultiplyAlpha = false;
const mide = (w, h, d) => { tam(w, h, d); const k = Math.min(d, Math.sqrt(PUNTOS_REAL / (w * h))); cual.tam(w, h, k); tB.dispose(); vivo = false; };
let esc0 = 0; const afina = () => { if (gu.escala !== esc0) { esc0 = gu.escala; cual.escala?.(esc0); } }; mide(ancho, alto, dpr); afina(); huds[3].pinta(0); huds[3].t.needsUpdate = true;
// se pinta a escondidas un instante de cada consola, para que luego ninguna dé un tirón
avisa('Calentando'); { const suyo = gu; gu = GUIONES.corto; for (const c of [.5, 2, 3.5, 5.3, 8.1, 8.2]) { pintaTodo(c); await cual.espera?.(); await new Promise((r) => setTimeout(r)); } gu = suyo; } hechas.fill(-1); vivo = false;
return {
  get dur() { return gu.dura; }, guion(otro) { gu = GUIONES[otro]; afina(); hechas.fill(-1); vivo = false; }, tam: mide, pinta: (c) => { c = Math.min(gu.dura, Math.max(0, c)); if (EPOCAS.some((f, i) => hechas[i] > Math.floor(c * f + 1e-6))) hechas.fill(-1); pintaTodo(c); },
  datos: () => cual.datos?.() ?? '', fuera() { tira(); re.dispose(); re.forceContextLoss(); cual.fuera?.(); },
};
}
