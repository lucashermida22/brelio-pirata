// El cambio: del juego cutre a la catarata de verdad. Los fotogramas buenos vienen ya calculados; aquí se pintan el mundo malo, las ondas, los trozos y la luz.
import * as T from 'three';
import { mundo, azar } from './mundo.js';
import { marcador } from './marcador.js';
import { plano as segundo, ONDAS, CUELGUE, LATIDO, ESCAMAS, AGUA, RUGIDO, FALSO, CIELO } from './guion.js';

const lienzo = document.querySelector('#c'), P = await (await fetch('../../dragon/assets/plano.json')).json(), m = await mundo(P);
const re = new T.WebGLRenderer({ canvas: lienzo, antialias: false, preserveDrawingBuffer: true }); re.outputColorSpace = T.LinearSRGBColorSpace; re.autoClear = false; T.ColorManagement.enabled = false;
const cam = new T.PerspectiveCamera(44, 16 / 9, .3, 3000), SOL = new T.Vector3(-0.8409, 0.3907, -0.3744), pega = m.dr.hueso('pecho');

const ONDA = /* glsl */`
uniform float t; uniform vec4 onda[4]; uniform vec4 onda2[4]; uniform vec3 foco[4]; uniform vec3 ojo;
float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ru(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
// segundos desde que pasó la onda por el punto p (negativo: aún no ha llegado)
float pasada(vec3 p,int c,float az){ vec4 o=onda[c],q=onda2[c]; float d; if(c==3){ d=acos(clamp(dot(normalize(p-ojo),normalize(foco[3]-ojo)),-1.,1.))/3.1416; d+=(ru(normalize(p-ojo)*9.)-.5)*2.*q.y; } else { d=distance(p,foco[c])-o.y; d+=(ru(p*(c==0?1.1:c==1?.16:.05))-.5)*2.*q.y+(c==0?az*1.1:0.); }
  return t-(o.x+o.w*pow(max(d,0.)/o.z,q.x)); }
`;
const U = { t: { value: 0 }, onda: { value: ONDAS.map((o) => new T.Vector4(o.t0, o.d0, o.R, o.D)) }, onda2: { value: ONDAS.map((o) => new T.Vector4(o.q, o.ruido, 0, 0)) }, foco: { value: [0, 1, 2, 3].map(() => new T.Vector3()) }, ojo: { value: new T.Vector3() }, reloj: { value: 0 }, carga: { value: 0 } };

// ---- texturas malas: 64 puntos, repetidas y sin suavizar de lejos
const r = azar(9);
function baldosa(n, f) { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.magFilter = T.LinearFilter; return t; }
const mota = (x, n, cs, k, s) => { for (let i = 0; i < k; i++) { x.fillStyle = cs[Math.floor(r() * cs.length)]; x.fillRect(Math.floor(r() * n), Math.floor(r() * n), s, s); } };
const tRoca = baldosa(64, (x, n) => { x.fillStyle = '#a5805a'; x.fillRect(0, 0, n, n); mota(x, n, ['#8f6c49', '#b9946b', '#7d5c3c', '#c4a27a'], 420, 3); x.strokeStyle = '#6d4e31'; x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, i * 16 + 8); x.lineTo(20, i * 16 + 5); x.lineTo(44, i * 16 + 11); x.lineTo(64, i * 16 + 8); x.stroke(); } });
const tHierba = baldosa(64, (x, n) => { x.fillStyle = '#3f9a2c'; x.fillRect(0, 0, n, n); mota(x, n, ['#358424', '#4fb038', '#2d731f', '#62c247'], 700, 2); });
const tAgua = baldosa(64, (x, n) => { x.fillStyle = '#2f8df0'; x.fillRect(0, 0, n, n); mota(x, n, ['#2a7fe0', '#3f9bfa'], 60, 6); x.strokeStyle = '#d8efff'; x.lineWidth = 3; for (const a of [8, 27, 45]) { x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + 9, 20, a - 9, 44, a, 64); x.stroke(); } x.fillStyle = '#fff'; for (const [a, b] of [[14, 12], [36, 40], [54, 22]]) { x.beginPath(); x.ellipse(a, b, 4, 2, 0, 0, 7); x.fill(); } });
const tEsc = baldosa(64, (x, n) => { x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.strokeStyle = '#9a9a9a'; x.lineWidth = 3; for (let j = 0; j < 4; j++) for (let i = -1; i < 5; i++) { x.beginPath(); x.arc(i * 16 + (j % 2) * 8, j * 16, 9, 0, 3.1416); x.stroke(); } });
const cielo = (guina) => { // cielo de dibujo: cuatro nubes copiadas y un sol con cara, justo donde está el de verdad
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#1c6fe8'); g.addColorStop(1, '#9fdcff'); x.fillStyle = g; x.fillRect(0, 0, 2048, 1024);
  const nube = (a, b, s) => { x.fillStyle = '#fff'; for (const [i, j, q] of [[-34, 6, 20], [-12, -8, 28], [16, -4, 25], [38, 8, 18], [0, 10, 24]]) { x.beginPath(); x.arc(a + i * s, b + j * s, q * s, 0, 7); x.fill(); } x.fillRect(a - 40 * s, b + 8 * s, 84 * s, 20 * s); };
  for (let i = 0; i < 11; i++) nube(i * 190 + 60, 335 + (i % 3) * 62, 1);
  const u = (Math.atan2(SOL.z, SOL.x) / 6.28318 + .5) * 2048, w = (1 - Math.asin(SOL.y) / 1.5708) * 512; 
  x.save(); x.translate(u, w); x.fillStyle = '#ffc400'; for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(-11, 48); x.lineTo(11, 48); x.lineTo(0, 74); x.fill(); } x.fillStyle = '#ffe21a'; x.beginPath(); x.arc(0, 0, 44, 0, 7); x.fill(); x.strokeStyle = '#d98a00'; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#222'; for (const a of guina ? [-15] : [-15, 15]) { x.beginPath(); x.ellipse(a, -9, 5, 9, 0, 0, 7); x.fill(); } if (guina) { x.strokeStyle = '#222'; x.lineWidth = 4; x.beginPath(); x.arc(15, -3, 8, 3.5, 5.9); x.stroke(); } x.fillStyle = '#fff'; for (const a of guina ? [-13] : [-13, 17]) { x.beginPath(); x.arc(a, -13, 2.3, 0, 7); x.fill(); } x.strokeStyle = '#7a3b00'; x.lineWidth = 5; x.beginPath(); x.arc(0, 4, 21, .3, 2.84); x.stroke(); x.fillStyle = '#ff8f5a'; for (const a of [-29, 29]) { x.beginPath(); x.arc(a, 8, 6, 0, 7); x.fill(); } x.restore();
  const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; }, tCielo = cielo(false), tGuino = cielo(true);

// ---- mundo cutre: el mismo sombreador pinta lo que queda en pie (vuela = 0) y los triángulos que se han soltado (vuela = 1)
const VS = ONDA + /* glsl */`
attribute vec3 centro; attribute vec4 azar; attribute vec3 tinte; attribute float esquina; uniform int clase; uniform float vuela; uniform vec3 empuje; uniform float sinfin;
varying vec2 vuv; varying vec3 vn, vt, vp, vb; varying float tau, vida;
mat3 giro(vec3 a,float g){ float c=cos(g),s=sin(g),i=1.-c; return mat3(c+a.x*a.x*i,a.x*a.y*i+a.z*s,a.x*a.z*i-a.y*s,a.x*a.y*i-a.z*s,c+a.y*a.y*i,a.y*a.z*i+a.x*s,a.x*a.z*i+a.y*s,a.y*a.z*i-a.x*s,c+a.z*a.z*i); }
void main(){
  vuv=uv; vt=tinte; vb=vec3(equal(vec3(esquina),vec3(0.,1.,2.))); tau=pasada(centro,clase,azar.w); float L=(.55+.55*azar.x)*(clase==3?1.6:clase==2?1.35:1.); vida=tau/L; vec3 p=position,n=normal;
  if(vuela<.5){ if(tau>0.) { gl_Position=vec4(0.,0.,-9.,1.); return; } 
    // un instante antes de soltarse, el triángulo se levanta y se enciende
    float a=smoothstep(-.09,0.,tau); p+=n*a*(clase==3?0.:.012*distance(centro,ojo)); }
  else { if(tau<=0.||vida>=1.){ gl_Position=vec4(0.,0.,-9.,1.); return; }
    float dc=distance(centro,ojo); vec3 f=normalize(centro-foco[clase]+vec3(0.,.001,0.)); vec3 ej=normalize(azar.xyz-.5); float k=1.-pow(1.-vida,2.2);
    vec3 lado=normalize(cross(centro-ojo,vec3(0.,1.,0.))); float s=clase==3?.42:clase==0?.16:.2;
    vec3 va=clase==3?normalize(lado*dot(f,lado)+vec3(0.,.35,0.))*.7:f*.8+vec3(0.,.55,0.)+(azar.yzx-.5)*.9;
    p=centro+giro(ej,k*(4.+7.*azar.y))*(position-centro)*pow(1.-vida,.8)*(clase==0?1.:.92)+va*dc*s*k*(.4+azar.z)+vec3(0.,dc*s*.5*vida*vida,0.); n=giro(ej,k*(4.+7.*azar.y))*normal; }
  vn=n; vp=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const FS = /* glsl */`
precision highp float; uniform sampler2D tex,tex2; uniform int clase,tipo; uniform float vuela,reloj,carga; uniform vec3 ojo,sol; uniform sampler2D tV; uniform vec2 lado; varying vec2 vuv; varying vec3 vn,vt,vp,vb; varying float tau,vida;
void main(){
  if(vuela>.5){ vec4 w=texture2D(tV,gl_FragCoord.xy/lado); if(w.a>0.&&w.a<1.&&clase!=0&&distance(vp,ojo)>distance(w.xyz,ojo)) discard; }      // lo que vuela por detrás del dragón no lo tapa
  vec3 n=normalize(vn), v=normalize(ojo-vp); vec3 c; float a=1.;
  if(tipo==3){ vec3 d=normalize(vp-ojo); vec2 q=vec2(atan(d.z,d.x)/6.28318+.5,1.-(1.-asin(clamp(d.y,-1.,1.))/1.5708)*.5); c=texture2D(tex,vuela>.5?vuv:q).rgb; }
  else { if(dot(n,v)<0.) n=-n; float l=.52+.6*max(dot(n,normalize(vec3(.35,.8,.5))),0.);
    if(tipo==1){ c=texture2D(tex,vuv+vec2(0.,-reloj*1.1)).rgb*(.8+.3*l); vec3 h=normalize(v+normalize(vec3(.35,.8,.5))); c+=pow(max(dot(n,h),0.),30.)*.5; }
    else if(tipo==0){ c=vt*mix(vec3(1.),texture2D(tex,vuv).rgb,.55)*l; vec3 h=normalize(v+normalize(vec3(.35,.8,.5))); c+=pow(max(dot(n,h),0.),24.)*.55; }
    else if(tipo==4) c=vt*(.55+.55*l); else c=mix(texture2D(tex,vuv).rgb,texture2D(tex2,vuv*1.7).rgb,smoothstep(.45,.62,n.y))*l;
    c=mix(vec3(.62,.86,1.),c,exp(-distance(vp,ojo)*.0009)); }
  // el oro: las aristas se encienden antes de soltarse, y el canto del trozo mientras vuela
  float e=min(vb.x,min(vb.y,vb.z)); float ar=1.-smoothstep(0.,fwidth(e)*1.6+.012,e); vec3 oro=vec3(1.,.62,.2);
  float antes=vuela>.5?0.:smoothstep(-.16,0.,tau); float brillo=vuela>.5?ar*.55*(1.-vida)+pow(1.-vida,9.)*.5:antes*antes*(.12+ar*1.5)+(tipo==0?carga*(ar*.9+.12)*exp(-distance(vp,ojo)*.0):0.);
  gl_FragColor=vec4(c,1.); if(vuela>.5) gl_FragColor=vec4(c*(1.-.5*vida),1.);
  gl_FragColor.a=clamp(brillo/4.,0.,1.)+(vuela>.5?1.:0.);      // el brillo va en el canal alfa: la mezcla lo suma ya en luz
}`;
const uV = { value: null }, uLado = { value: new T.Vector2() }, escM = new T.Scene(), escV = new T.Scene(), escR = new T.Scene(), blanda = new T.Vector3();
const mat = (clase, tipo, tex, tex2, vuela) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, blending: T.NoBlending, extensions: { derivatives: true }, uniforms: { ...U, clase: { value: clase }, tipo: { value: tipo }, tex: { value: tex }, tex2: { value: tex2 }, vuela: { value: vuela }, sol: { value: SOL }, empuje: { value: blanda }, sinfin: { value: 0 }, tV: uV, lado: uLado } });
const TX = { 0: tEsc, 1: tAgua, 2: tRoca, 2.5: tRoca }, pon = (g, k) => { const cl = Math.floor(k), ti = k === 2.5 ? 4 : k; for (const [e, u] of [[escM, 0], [escV, 1]]) { const o = new T.Mesh(g, mat(cl, ti, TX[k] ?? tCielo, tHierba, u)); o.frustumCulled = false; e.add(o); } };
for (const [g, k] of m.malas) pon(g, k);
const liso = (a, b, c) => new T.ShaderMaterial({ blending: T.NoBlending, uniforms: { c: { value: new T.Vector3(a, b, c) } }, vertexShader: 'varying vec3 n; void main(){ n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 n; uniform vec3 c; void main(){ vec3 m=normalize(n); gl_FragColor=vec4(c*(.62+.45*max(dot(m,normalize(vec3(.3,.8,.5))),0.))+pow(max(m.z,0.),40.)*.3,0.); }' });
// ojos saltones, pegados a la cabeza de cualquier manera
const ojos = [1, -1].map((s) => { const g = new T.SphereGeometry(.2, 10, 8), o = new T.Mesh(g, liso(1, 1, 1)), q = new T.Mesh(new T.SphereGeometry(.1, 8, 6), liso(.05, .05, .05)); q.position.set(s * .03, .0, .14); o.add(q); o.userData.s = s; escM.add(o); return o; });
// salpicadura: bolas azules
let bolas_g, bolas_m;
const bolas = Array.from({ length: 70 }, () => { const o = new T.Mesh(bolas_g ??= new T.IcosahedronGeometry(1, 0), bolas_m ??= liso(.35, .68, 1)); o.userData = { a: r() * 6.28, v: 6 + r() * 14, u: 4 + r() * 12, s: .25 + r() * .55, t: 3.85 + r() * .9 }; escM.add(o); return o; });

// cielo malo: cuadrados grandes que se despegan
{ const p = [], n = [], uv = [], ix = [], R = 900, nx = 40, ny = 13; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx * 6.28318, e = -.35 + j / ny * 1.9, d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; p.push(...d.map((x) => x * R)); n.push(...d.map((x) => -x)); uv.push(((a + Math.PI) / 6.28318) % 1 || (i ? 1 : 0), 1 - (1 - e / 1.5708) * .5); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const { suelta } = await import('./mundo.js'); const g = suelta({ p: new Float32Array(p), n: new Float32Array(n), uv: new Float32Array(uv), ix: new Uint32Array(ix), clase: 3, tinte: [1, 1, 1] }, r); pon(g, 3); }
const cielos = [escM, escV].map((e) => e.children.at(-1));

// ---- lo de verdad: dónde está y qué es cada punto de los fotogramas buenos
const matR = (c) => new T.ShaderMaterial({ side: T.DoubleSide, blending: T.NoBlending, uniforms: { c: { value: c } }, vertexShader: 'varying vec3 p; varying vec2 u; void main(){ p=position; u=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; varying vec3 p; varying vec2 u; uniform float c; float h(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5); } void main(){ gl_FragColor=vec4(p,c+(c<.5?.02+.9*h(floor(u*vec2(90.,90.)+vec2(.5*mod(floor(u.y*90.),2.),0.))):.5)); }' });
for (const [g, c] of m.reales) { const o = new T.Mesh(g, matR(c)); o.frustumCulled = false; escR.add(o); }

// ---- chispas: nacen en los trozos cuando pasa la onda
const NC = 9000, chG = new T.BufferGeometry(), chM = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...U, alto: { value: 1080 }, tV: { value: null } }, vertexShader: ONDA + /* glsl */`attribute float clase; attribute vec4 azar; uniform float alto; varying float k; varying vec4 q; void main(){ int c=int(clase+.5); float ta=pasada(position,c,.5)-azar.w*.12; float L=.5+azar.x*.9; k=ta/L; gl_Position=vec4(0.,0.,-9.,1.); if(ta<=0.||k>=1.) return; float dc=distance(position,ojo); vec3 f=normalize(position-foco[c]+.001); float e=1.-exp(-3.*ta); vec3 p=position+(f*.7+(azar.xyz-.5)*1.5+vec3(0.,.5,0.))*dc*.16*e+vec3(sin(ta*7.+azar.y*20.),0.,cos(ta*6.+azar.z*20.))*dc*.008+vec3(0.,ta*ta*dc*.03,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); q=vec4(gl_Position.xy/gl_Position.w*.5+.5,distance(p,ojo),0.); gl_PointSize=max(1.5,alto*(.0016+.0045*azar.z*azar.z)*(1.-k*.6)); }`, fragmentShader: 'precision highp float; uniform sampler2D tV; uniform vec3 ojo; varying float k; varying vec4 q; void main(){ vec4 v=texture2D(tV,q.xy); if(v.a>0.&&q.z>distance(v.xyz,ojo)+3.) discard; vec2 d=gl_PointCoord-.5; float a=smoothstep(.5,.05,length(d)); gl_FragColor=vec4(mix(vec3(1.,.85,.5),vec3(1.,.4,.08),k)*a*(1.-k)*2.2,1.); }' });
chG.setAttribute('position', new T.BufferAttribute(new Float32Array(NC * 3), 3)); chG.setAttribute('clase', new T.BufferAttribute(new Float32Array(NC), 1)); chG.setAttribute('azar', new T.BufferAttribute(Float32Array.from({ length: NC * 4 }, r), 4));
const chispas = new T.Points(chG, chM); chispas.frustumCulled = false; const escC = new T.Scene(); escC.add(chispas);
const deDonde = Array.from({ length: NC }, (_, i) => { const k = i < 3000 ? 0 : i < 5200 ? 1 : 2 + Math.floor(r() * 2), [g] = m.malas[k]; return [g, Math.floor(r() * g.attributes.centro.count), Math.min(k, 2)]; });
function siembra() { const a = chG.attributes, p = a.position.array; deDonde.forEach(([g, i, c], j) => { const q = g.attributes.centro.array; p[j * 3] = q[i * 3]; p[j * 3 + 1] = q[i * 3 + 1]; p[j * 3 + 2] = q[i * 3 + 2]; a.clase.array[j] = c; }); a.position.needsUpdate = a.clase.needsUpdate = true; }

// ---- mezcla
const lona = new T.Mesh(new T.PlaneGeometry(2, 2)), escL = new T.Scene(), camL = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); lona.frustumCulled = false; escL.add(lona);
const pase = (fs, u) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: u, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; varying vec2 q;\n${fs}` });
const uM = { ...U, tM: { value: null }, tV: { value: null }, tF: { value: null }, tB: { value: null }, tC: { value: null }, golpe: { value: 0 }, vp: { value: new T.Matrix4() }, ivp: { value: new T.Matrix4() }, asp: { value: 16 / 9 }, luz: { value: 1 } };
const mezcla = pase(ONDA + /* glsl */`
uniform sampler2D tM,tV,tF,tB,tC; uniform mat4 ivp; uniform float asp,luz;
vec3 lin(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
float tauDe(vec2 u,out int c){ vec4 v=texture2D(tV,u); if(v.a<=0.){ c=3; vec4 w=ivp*vec4(u*2.-1.,1.,1.); return pasada(w.xyz/w.w,3,0.); } c=int(floor(v.a)); return pasada(v.xyz,c,fract(v.a)); }
void main(){
  int c; float ta=tauDe(q,c); 
  // la onda dobla la imagen un poco al pasar
  float cerca=exp(-abs(ta)*16.); vec2 g=vec2(dFdx(ta),dFdy(ta)); float lg=length(g); vec2 d=lg>1e-6&&lg<.2?g/lg:vec2(0.); vec2 u=q-d*cerca*vec2(1./asp,1.)*.012;
  int c2; float tb=tauDe(u,c2); vec3 malo=texture2D(tM,u).rgb; vec4 mb=texture2D(tM,u); vec3 bueno=texture2D(tB,u).rgb; 
  float ya=smoothstep(-.012,.02,tb); vec3 oro=vec3(1.,.55,.16);
  vec3 L=lin(malo)+oro*mb.a*4.*.9; 
  float tras=max(tb,0.); vec3 B=lin(bueno)*luz; float lu=dot(B,vec3(.3,.6,.1)); B*=1.+1.5*exp(-tras*5.)*vec3(1.,.78,.5); B+=oro*(.05+lu)*exp(-tras*7.)*.9;
  vec3 o=mix(L,B,ya); float filo=exp(-abs(tb)*(c2==3?34.:46.)); o+=mix(oro,vec3(1.,.9,.7),filo)*filo*1.5;
  vec4 f=texture2D(tF,q); if(f.a>.5) o=lin(f.rgb)+oro*(f.a-1.)*4.;
  gl_FragColor=vec4(o,1.);
}`, uM);
mezcla.extensions.derivatives = true;
const baja4 = pase('uniform sampler2D a; uniform vec2 d; uniform float um; void main(){ vec3 s=vec3(0.); for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)/14.); vec3 c=texture2D(a,q+d*float(i)).rgb; s+=max(c-um,0.)*w; } gl_FragColor=vec4(s/6.45,1.); }', { a: { value: null }, d: { value: new T.Vector2() }, um: { value: 0 } });
const uF = { a: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, tCh: { value: null }, sac: { value: new T.Vector3() }, fl: { value: 0 }, franja: { value: 0 }, cuelga: { value: 0 }, tQ: { value: null }, cromo: { value: 0 } };
const final = pase(/* glsl */`uniform sampler2D a,b1,b2,b3,tCh; uniform vec3 sac; uniform float fl,franja,cromo;
void main(){ vec2 u=(q-.5)/(1.+sac.z)+.5+sac.xy; vec2 r=(u-.5)*cromo; vec3 c=vec3(texture2D(a,u+r).r,texture2D(a,u).g,texture2D(a,u-r).b); vec3 ch=texture2D(tCh,u).rgb;
  vec3 g=texture2D(b1,u).rgb*.35+texture2D(b2,u).rgb*.3+texture2D(b3,u).rgb*.35+ch*1.6+vec3(1.,.8,.5)*fl; vec3 b=pow(clamp(c,0.,1.),vec3(1./2.2)); vec3 s=max(c-1.,0.)*.5+g; vec3 o=1.-(1.-b)*exp(-s*1.5);
  if(q.y<franja||q.y>1.-franja) o=vec3(0.); gl_FragColor=vec4(o,1.); }`, uF);

let W = 0, H = 0, L = {}; const objetivo = (w, h, tipo = T.HalfFloatType, prof = true, filtro = T.LinearFilter) => new T.WebGLRenderTarget(w, h, { type: tipo, format: T.RGBAFormat, depthBuffer: prof, minFilter: filtro, magFilter: filtro, generateMipmaps: false });
function medida(w, h) { W = w; H = h; re.setPixelRatio(1); re.setSize(w, h, false); cam.aspect = w / h; L = { malo: objetivo(w, h), verdad: objetivo(w, h, T.FloatType, true, T.NearestFilter), vuelo: objetivo(w, h), hay: null, junto: objetivo(w, h, T.HalfFloatType, false), ch: objetivo(w, h, T.HalfFloatType, false) }; for (const [k, d] of [['x', 4], ['y', 12], ['z', 36]]) L[k] = [objetivo(Math.ceil(w / d), Math.ceil(h / d), T.HalfFloatType, false), objetivo(Math.ceil(w / d), Math.ceil(h / d), T.HalfFloatType, false)]; chM.uniforms.alto.value = h; }
const hud = marcador(), cargador = new T.ImageLoader(), tB = new T.Texture(); tB.generateMipmaps = false; tB.minFilter = T.LinearFilter; tB.colorSpace = T.NoColorSpace;
const pinta = (e, c, o, fondo, a = 0) => { re.setRenderTarget(o); re.setClearColor(fondo ?? 0, a); re.clear(); re.render(e, c); };
const pasa = (mt, o) => { lona.material = mt; re.setRenderTarget(o); re.render(escL, camL); };
const mez = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), enF = (q, f) => { const i = Math.min(359, Math.floor(f)), a = q[i], b = q[i + 1], k = f - i; return Array.isArray(a) ? mez(a, b, k) : a + (b - a) * k; };
const golpes = [[ESCAMAS, .5], [AGUA, .7], [RUGIDO, 1.3], [CIELO, 1.2]], pico = (c, t, d) => (c < t ? 0 : Math.exp(-(c - t) / d));

async function coloca(c, s, sm) {
  const f = s * 30;
  const pos = enF(P.camara.pos, f), tar = enF(P.camara.target, f); cam.position.set(...pos); cam.fov = enF(P.camara.fov, f); cam.lookAt(...tar); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  U.t.value = c; U.ojo.value.copy(cam.position); U.reloj.value = s; U.carga.value = c < LATIDO || c > ESCAMAS + .4 ? 0 : (c - LATIDO) / (ESCAMAS - LATIDO) * (.55 + .45 * Math.cos((c - LATIDO) * 25));
  for (let i = 0; i < 4; i++) { const w = i ? segundo(Math.max(ONDAS[i].t0, 0)) : s; U.foco.value[i].set(...pega(w)); } U.foco.value[3].set(...cam.position.clone().addScaledVector(SOL, 500));
  m.anima(f, sm * 30); siembra();      // el malo va a 12 poses por segundo
  const cab = m.dr.hueso('cabeza')(sm), atras = pega(sm), F = new T.Vector3(...cab).sub(new T.Vector3(...atras)).normalize(), lado = new T.Vector3().crossVectors(F, new T.Vector3(0, 1, 0)).normalize();
  for (const o of ojos) { o.position.set(...cab).addScaledVector(lado, o.userData.s * .42).addScaledVector(F, .35).add(new T.Vector3(0, .42, 0)); o.lookAt(cam.position); o.visible = c < ESCAMAS + .06; }
  for (const b of bolas) { const { a, v, u, s: q, t } = b.userData, k = s - t; b.visible = k > 0 && k < 2.4 && c < AGUA + .12; if (b.visible) { b.position.set(-17.7 + Math.cos(a) * v * k, 74 + Math.sin(a) * v * .6 * k + u * .4 * k - 4.9 * k * k, -418 + 9 * k + Math.sin(a * 3) * 4 * k); b.scale.setScalar(q); } }
  for (const o of cielos) o.material.uniforms.tex.value = c > 5.68 && c < 5.9 ? tGuino : tCielo;      // el sol guiña el ojo en la nota tonta
  // los trozos de cielo están centrados en la cámara: se mueven los vértices, no el objeto
  if (!cielos[0].userData.base) { const A = cielos[0].geometry.attributes; cielos[0].userData.base = [A.position.array.slice(), A.centro.array.slice()]; } { const A = cielos[0].geometry.attributes, [p, q] = cielos[0].userData.base; for (let i = 0; i < p.length; i++) { A.position.array[i] = p[i] + pos[i % 3]; A.centro.array[i] = q[i] + pos[i % 3]; } A.position.needsUpdate = A.centro.needsUpdate = true; }
}
/** Pinta el segundo c del clip. `bueno(s)` devuelve la dirección del fotograma de verdad del segundo s del plano. */
export async function fotograma(c, bueno, sinMarcador) {
  const s = segundo(c); tB.image = await cargador.loadAsync(bueno(s)); tB.needsUpdate = true; if (tB.userData.w !== tB.image.width) { tB.dispose(); tB.userData.w = tB.image.width; }
  await coloca(c, s, c < CUELGUE ? Math.floor(s * 12) / 12 : s);
  pinta(escM, cam, L.malo, 0x9fdcff); pinta(escR, cam, L.verdad, 0, 0); uV.value = L.verdad.texture; uLado.value.set(W, H); pinta(escV, cam, L.vuelo, 0, 0);
  chM.uniforms.tV.value = L.verdad.texture; pinta(escC, cam, L.ch, 0, 1);
  uM.tM.value = L.malo.texture; uM.tV.value = L.verdad.texture; uM.tF.value = L.vuelo.texture; uM.tB.value = tB; uM.ivp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); uM.luz.value = 1 + .45 * (1 - Math.min(1, Math.max(0, (c - CIELO) / 1.1))); pasa(mezcla, L.junto);      // hasta que sale el sol, el plano va algo más abierto
  const B = baja4.uniforms; for (const k of ['x', 'y', 'z']) { const [a, b] = L[k], de = k === 'x' ? L.junto : k === 'y' ? L.x[1] : L.y[1]; B.a.value = de.texture; B.um.value = k === 'x' ? 1 : 0; B.d.value.set(1.2 / a.width, 0); pasa(baja4, a); B.a.value = a.texture; B.um.value = 0; B.d.value.set(0, 1.2 / a.height); pasa(baja4, b); }
  let tie = 0, luz = 0; for (const [t, k] of golpes) { tie += k * pico(c, t, .16); luz += k * pico(c, t, .07); } const w = c * 47;
  uF.a.value = L.junto.texture; uF.b1.value = L.x[1].texture; uF.b2.value = L.y[1].texture; uF.b3.value = L.z[1].texture; uF.tCh.value = L.ch.texture; uF.sac.value.set(Math.sin(w) * .006 * tie, Math.cos(w * 1.31) * .008 * tie, .03 * tie); uF.fl.value = luz * .16; uF.cromo.value = tie * .006;
  uF.franja.value = .128 * (1 - Math.pow(1 - Math.min(1, Math.max(0, (c - CIELO - .15) / .9)), 3)) * (c > CIELO ? 1 : 0); pasa(final, null);
  if (!sinMarcador) hud.pinta(re, c, s, W, H);
}
const copia = pase('uniform sampler2D a; void main(){ gl_FragColor=vec4(texture2D(a,q).rgb,1.); }', { a: { value: null } });
const enPantalla = (v) => { const q = new T.Vector3(...v).project(cam); return [(q.x * .5 + .5) * W, (.5 - q.y * .5) * H]; };
/** Capas sueltas del segundo s del plano: el juego malo, y de lo de verdad la distancia a la cámara en metros y la clase (0 dragón, 1 agua, 2 roca, 3 cielo). */
export async function capas(s, sinDragon) {
  await coloca(-100, s, Math.floor(s * 12) / 12); escM.children[0].visible = !sinDragon; if (sinDragon) for (const o of ojos) o.visible = false; pinta(escM, cam, L.malo, 0x9fdcff); copia.uniforms.a.value = L.malo.texture; pasa(copia, null); const malo = lienzo.toDataURL('image/png');
  pinta(escR, cam, L.verdad, 0, 0); const p = new Float32Array(W * H * 4), d = new Uint16Array(W * H), k = new Uint8Array(W * H), o = cam.position; re.readRenderTargetPixels(L.verdad, 0, 0, W, H, p);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((H - 1 - y) * W + x) * 4, j = y * W + x; if (p[i + 3] <= 0) { d[j] = 65535; k[j] = 3; } else { d[j] = Math.min(65534, Math.hypot(p[i] - o.x, p[i + 1] - o.y, p[i + 2] - o.z) * 64); k[j] = Math.floor(p[i + 3]); } }
  const b64 = (a) => { const u = new Uint8Array(a.buffer); let q = ''; for (let i = 0; i < u.length; i += 32768) q += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(q); };
  return { malo, d: b64(d), k: b64(k), camara: { s, pos: o.toArray(), mira: enF(P.camara.target, s * 30), fov: cam.fov, pecho: [...pega(s)], cabeza: [...m.dr.hueso('cabeza')(s)], dragon: { pos: enF(P.dragon.pos, s * 30), quat: enF(P.dragon.quat, s * 30) }, pantalla: { cabeza: enPantalla(m.dr.hueso('cabeza')(s)), pecho: enPantalla(pega(s)), ojosCutre: ojos.map((o) => enPantalla(o.position.toArray())) } } };
}
export { medida };
Object.assign(window, { fotograma, medida, capas }); medida(+(new URLSearchParams(location.search).get('an') || 1920), +(new URLSearchParams(location.search).get('al') || 1080)); window.listo = true;
