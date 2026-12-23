// Cortes e impactos: el tajo (makeStrokes), la estela real de cada hoja (makeEstelas) y el golpeo (makeGolpeo).
// La idea es animación de acción moderna: silueta clara y golpe seco, pero con materiales creíbles (acero, aire, vapor).
//
// CÓMO SE USA, en una línea cada cosa:
//   ST.add(a, b, c, ancho, edad, vida, { seed, stay, gas, back, alpha, mundo })   tajo; mundo:1 → vive en 3D y los cuerpos lo tapan
//   GP.impacto(p, fuerza, edad, { dir, tinta, polvo, chispas })                   golpe en p (Vector3), edad = t − instante del golpe, en segundos
//   GP.frenos([{ t, f, e }])                                                      instantes que congelan la escena (t de escena, f fuerza, e retraso)
// Todo depende solo de la edad: se llama en cada fotograma (antes o después del golpe, da igual) y no guarda nada.
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), eo = (x, p = 3) => 1 - Math.pow(1 - cl(x), p), ei = (x, p = 3) => Math.pow(cl(x), p);
const rnd = (i) => { const s = Math.sin(i * 91.17 + 7.3) * 43758.5453; return s - Math.floor(s); };

// fuerza → qué se lleva: freno (s congelados), sac (sacudida, rad), zoom (tirón de cámara), onda (deformación del aire), aro, luz, polvo,
// chispas, lin (líneas de velocidad) y tinta (fotogramas de impacto si el plano no trae los suyos)
export const FUERZAS = [
  null,
  { nombre: 'roce', freno: 0, sac: .003, zoom: 0, onda: 0, aro: 0, luz: .25, polvo: .35, chispas: .5, lin: 0, tinta: [] },
  { nombre: 'golpe', freno: .042, sac: .008, zoom: .012, onda: .004, aro: .35, luz: .5, polvo: .7, chispas: .6, lin: .25, tinta: [] },
  { nombre: 'tajo', freno: .06, sac: .013, zoom: .022, onda: .007, aro: .6, luz: .75, polvo: .8, chispas: .8, lin: .45, tinta: [] },
  { nombre: 'remate', freno: .083, sac: .02, zoom: .035, onda: .011, aro: .85, luz: 1, polvo: 1, chispas: 1, lin: .7, tinta: [1] },
  { nombre: 'choque', freno: .1, sac: .028, zoom: .05, onda: .016, aro: 1, luz: 1.2, polvo: 1.3, chispas: 1.2, lin: .9, tinta: [1, 2] },
];

// ---- el tajo: filo de acero nítido, canto caliente que se apaga y barrido translúcido con vetas ----
export function makeStrokes(T, scene, n = 40) {
  const N = 110, P = [], I = []; for (let i = 0; i <= N; i++) for (let j = 0; j < 5; j++) { P.push(i / N, j / 2 - 1, 0); if (i < N && j < 4) { const a = i * 5 + j; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setIndex(I);
  const L = Array.from({ length: n }, () => { const u = { a: { value: new T.Vector3() }, b: { value: new T.Vector3() }, c: { value: new T.Vector3() }, uW: { value: .1 }, uAs: { value: 1 }, uR: { value: new T.Vector2(0, 1) }, uSd: { value: 0 }, uG: { value: 0 }, uA: { value: 1 }, uK: { value: 0 }, uMu: { value: 0 } };
    const m = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, uniforms: u,
      vertexShader: `uniform vec3 a,b,c; uniform vec2 uR; uniform float uW,uAs,uG,uMu; varying vec2 v;
        vec3 bz(float s){ return mix(mix(a,b,s),mix(b,c,s),s); }
        void main(){ float q=position.x, s=mix(uR.x,uR.y,q); float w=uG>.5?uW*.62*mix(1.5,.22,pow(q,.7)):uW*.70*pow(max(1e-4,sin(3.14159*pow(q,.86))),.72); v=vec2(q,position.y); vec2 A=vec2(uAs,1.);
          if(uMu>.5){ mat4 M=projectionMatrix*viewMatrix; vec4 p=M*vec4(bz(s),1.), r=M*vec4(bz(s+.01),1.), m=M*vec4(bz(.5),1.); if(p.w<.1||r.w<.1){ gl_Position=vec4(2.,2.,2.,1.); return; } vec2 t=normalize((r.xy/r.w-p.xy/p.w)*A+1e-6); p.xy+=vec2(-t.y,t.x)/A*position.y*w*clamp(m.w/p.w,.4,2.5)*p.w; gl_Position=p; return; }
          vec2 p=bz(s).xy*A, t=normalize((mix(b.xy-a.xy,c.xy-b.xy,s))*A+1e-5); p+=vec2(-t.y,t.x)*position.y*w; gl_Position=vec4(p/A,0.,1.); }`,
      fragmentShader: `uniform float uSd,uG,uA,uK; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float q=v.x, x=fract(uSd*.5)<.5?v.y:-v.y;
          // vapor del equipo: se abre y se deshace hacia atrás
          if(uG>.5){ float e=1.-abs(v.y); float a=e*e*(.35+.65*n(vec2(q*7.-uSd,v.y*2.5+uSd)))*pow(q,1.1)*(1.-smoothstep(.93,1.,q))*.42; gl_FragColor=vec4(vec3(.92,.84,.78),a*uA); return; }
          float y=(x+1.)*.5, fin=pow(max(0.,sin(3.14159*pow(q,.75))),.85), an=fwidth(y)*1.2+.012;
          // vetas: hebras largas que siguen el arco; la cola se deshilacha con la edad
          float ve=n(vec2(q*2.2+uSd,x*13.))*.62+n(vec2(q*4.+uSd*3.,x*27.))*.38, de=smoothstep(uK*.75-.12+(1.-y)*.34*(.3+uK),uK*.75+.22+(1.-y)*.34,ve+.22*q);
          float barr=pow(y,1.35)*(1.-smoothstep(.90,.93,y))*(.22+1.1*smoothstep(.40,.72,ve))*.78*de;
          float filo=smoothstep(.90-an,.918,y)*(1.-smoothstep(.955,.965+an,y))*smoothstep(.10,.34,n(vec2(q*6.+uSd*2.,1.))+q*.4+.25-uK*.5);
          float calor=smoothstep(.70,.89,y)*(1.-smoothstep(.89,.91,y))*(1.-smoothstep(.0,.55,uK))*(.4+.6*q);      // canto al rojo, solo al principio
          float som=smoothstep(.955,.985,y)*(1.-smoothstep(.985,1.,y))*.55*(1.-uK);                                        // línea oscura: recorta el filo contra el cielo
          vec3 col=mix(vec3(.66,.67,.74),vec3(1.05,1.06,1.15),smoothstep(.5,.9,ve)); col=mix(col,vec3(1.9,.62,.20),calor*.75); col=mix(col,vec3(2.5,2.35,2.15),filo); col=mix(col,vec3(.03,.02,.03),som*(1.-filo));
          float al=clamp(barr+calor*.34+filo*.94+som,0.,1.)*fin*uA; if(al<.004) discard; gl_FragColor=vec4(col,al); }` })); m.frustumCulled = false; m.renderOrder = 40; m.visible = false; scene.add(m); return { m, u }; });
  let Q = [], as = 1; const v = new T.Vector3();
  return {
    begin(aspect) { Q = []; as = aspect; },
    // puntos en pantalla [-1,1] o en el mundo (Vector3); age y life en segundos
    add(a, b, c, w, age, life, o = {}) { if (!o.gas) life *= .85; if (age < 0 || age > life) return; Q.push([a, b, c, w, age / life, o]); },
    end(cam) { let used = 0; L.forEach((s) => { s.m.visible = false; }); Q.slice(0, n).forEach(([a, b, c, w, k, o]) => { const s = L[used], u = s.u, mu = !!o.mundo && a.isVector3 && b.isVector3 && c.isVector3; let ok = true;
      [['a', a], ['b', b], ['c', c]].forEach(([key, p]) => { if (mu) u[key].value.copy(p); else if (p.isVector3) { v.copy(p).project(cam); if (v.z > 1) ok = false; u[key].value.set(v.x, v.y, 0); } else u[key].value.set(p[0], p[1], 0); }); if (!ok) return; used++;
      u.uW.value = o.gas ? w : w * Math.min(1, .3 + .6 * as); u.uAs.value = as; u.uMu.value = mu ? 1 : 0; s.m.material.depthTest = mu; u.uK.value = o.stay ? k * .6 : k; u.uR.value.set(o.stay ? 0 : ei((k - .3) / .7, 1.7) * .92, eo(k / .24, 2.6)); u.uSd.value = o.seed || 0; u.uG.value = o.gas ? 1 : 0; u.uA.value = (o.alpha ?? 1) * (o.stay ? 1 - ei(k, 2) : 1 - ei((k - .6) / .4, 2) * .6); s.m.renderOrder = o.back ? 21 : 40; s.m.visible = true; }); },
  };
}

// corte limpio de un miembro: hueso, músculo a haces, grasa y piel, en un disco local yz de radio r
export const makeCarne = (T, r) => new T.ShaderMaterial({ uniforms: { uR: { value: r } }, vertexShader: 'varying vec3 p; varying vec3 n; uniform float uR; void main(){ p=position/uR; n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 p; varying vec3 n; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float no(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec2 q=p.yz; q+=(vec2(no(q*5.),no(q*5.+9.))-.5)*.16; float d=length(q), fi=no(q*13.); vec3 c=mix(vec3(.07,.002,.004),vec3(.34,.018,.018),fi); c*=.7+.5*smoothstep(.25,.7,no(q*4.+3.)); for(int i=0;i<2;i++){ float b=length(q-vec2(i==0?-.22:.26,i==0?.06:-.08)); c=mix(c,vec3(.62,.46,.32),1.-smoothstep(.13,.16,b)); c=mix(c,vec3(.22,.03,.02),1.-smoothstep(.05,.08,b)); } c=mix(c,vec3(.52,.24,.15),smoothstep(.80,.87,d)); float s=pow(max(0.,normalize(n+vec3((fi-.5)*.7,.3,.2)).z),30.); gl_FragColor=vec4(c+vec3(1.1,.75,.55)*s*.35,1.); }` });

// ---- la estela de verdad: una cinta entre la base y la punta de cada hoja, muestreada en el tiempo ----
// Solo se ve cuando la hoja va rápida respecto a su tamaño. Una única malla para todos: una llamada de dibujo.
export function makeEstelas(T, scene, B, tipZ, { vida = .10, M = 9, S = 4 } = {}) {
  const H = B.length * 2, R = (M - 1) * S + 1, P = new Float32Array(H * R * 6), A = new Float32Array(H * R * 6), I = [];
  for (let h = 0; h < H; h++) for (let i = 0; i < R; i++) { const o = (h * R + i) * 2; A[o * 3] = A[o * 3 + 3] = 0; A[o * 3 + 1] = 0; A[o * 3 + 4] = 1; if (i < R - 1) I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const g = new T.BufferGeometry(), pa = new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage), aa = new T.BufferAttribute(A, 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('k', aa); g.setIndex(I);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute vec3 k; varying vec3 v; void main(){ v=k; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    // k: x edad 0..1, y base→punta, z rapidez
    fragmentShader: `varying vec3 v; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ if(v.z<.01) discard; float e=1.-v.x, ve=n(vec2(v.x*1.5,v.y*24.)); float filo=smoothstep(.90,.97,v.y)*pow(e,1.4), cu=pow(v.y,1.7)*pow(e,1.8)*(.35+.8*ve); vec3 c=mix(vec3(.74,.77,.86),vec3(2.0,1.75,1.45),filo); float a=(cu*.36+filo*.55)*v.z; if(a<.004) discard; gl_FragColor=vec4(c,a); }` }));
  m.frustumCulled = false; m.renderOrder = 23; m.visible = false; scene.add(m);
  // historia de cada hoja: [t, base, punta]
  const C = Array.from({ length: H }, () => []), cp = new T.Vector3(), cd = new T.Vector3(), d = new T.Vector3(), b0 = new T.Vector3(), b1 = new T.Vector3(); let lt = -9;
  const cr = (a, b, c, e, x) => .5 * (2 * b + (c - a) * x + (2 * a - 5 * b + 4 * c - e) * x * x + (3 * b - a - 3 * c + e) * x * x * x);
  return { m, malla: m,
    update(B_, t, cam) {
      cam.getWorldDirection(d); const dt = t - lt, corte = dt < 0 || dt > .12 || cp.distanceTo(cam.position) > Math.max(1.5, 95 * dt) || d.dot(cd) < .86; cp.copy(cam.position); cd.copy(d); if (corte) C.forEach((c) => { c.length = 0; }); if (dt === 0) return; lt = t; let hay = false;
      B_.forEach((b, i) => b.blades.forEach((bl, j) => { const h = i * 2 + j, c = C[h], o0 = h * R * 2; if (!b.root.visible || !bl.visible || bl.scale.z < .5) { c.length = 0; } else {
        bl.updateWorldMatrix(true, false); b0.set(0, 0, tipZ * .3).applyMatrix4(bl.matrixWorld); b1.set(0, 0, tipZ).applyMatrix4(bl.matrixWorld); const u = c[0], e = b0.distanceTo(b1); let z = 0;
        if (u) { const s = Math.hypot(b1.x - u[4], b1.y - u[5], b1.z - u[6]); if (s > Math.max(3.2, 150 * dt) * Math.max(1, e)) c.length = 0; else z = cl((s / Math.max(dt, .004) / Math.max(.6, e) - 9) / 22); }
        c.unshift([t, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z, z]); if (c.length > M) c.length = M; while (c.length > 1 && t - c[c.length - 1][0] > vida * 1.6) c.pop(); }
        const n = c.length; for (let r = 0; r < R; r++) { const o = o0 + r * 2, x = r / S; if (n < 2 || x > n - 1) { A[o * 3 + 2] = A[o * 3 + 5] = 0; if (n) { const q = c[n - 1]; for (let w = 0; w < 6; w++) P[o * 3 + w] = q[1 + w]; } continue; }
          const k = Math.min(n - 2, Math.floor(x)), f = x - k, q0 = c[Math.max(0, k - 1)], q1 = c[k], q2 = c[k + 1], q3 = c[Math.min(n - 1, k + 2)]; for (let w = 1; w < 7; w++) P[o * 3 + w - 1] = cr(q0[w], q1[w], q2[w], q3[w], f);
          const ed = cl((t - (q1[0] + (q2[0] - q1[0]) * f)) / vida), ra = q1[7] + (q2[7] - q1[7]) * f, z = (ed >= 1 || r === R - 1 ? 0 : ra); A[o * 3] = A[o * 3 + 3] = ed; A[o * 3 + 2] = A[o * 3 + 5] = z; if (z > .02) hay = true; } }));
      m.visible = hay; if (hay) { pa.needsUpdate = aa.needsUpdate = true; }
    } };
}

// ---- el golpeo: una sola llamada para todo lo que se nota en un impacto ----
export function makeGolpeo({ T, scene, F, q, calm, plazas = 3 }) {
  const quad = new T.PlaneGeometry(2, 2), nc = q.mob ? 18 : 34;
  const D = new Float32Array(nc * 4); for (let i = 0; i < nc; i++) { const y = 1 - 2 * (i + .5) / nc, r = Math.sqrt(1 - y * y), a = i * 2.399963; D.set([Math.cos(a) * r, y, Math.sin(a) * r, rnd(i + 5)], i * 4); }
  const Z = Array.from({ length: plazas }, () => {
    // luz corta en el punto + aro de presión: un solo plano que mira a cámara
    const u = { uA: { value: 0 }, uL: { value: 0 }, uR: { value: 0 }, uSd: { value: 0 } }, luz = new T.Mesh(quad, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uA,uL,uR,uSd; varying vec2 p; float h(float n){ return fract(sin(n*127.1)*43758.5); } void main(){ float r=length(p), a=atan(p.y,p.x)/6.28318+.5, k=uA/.34; vec3 c=vec3(0.);
        if(uL>0.&&uA<.11){ float f=1.-uA/.11, s=0.; for(int j=0;j<7;j++){ float g=h(float(j)+uSd), w=abs(fract(a-g+.5)-.5)*6.28318*r; s+=smoothstep(.010+.012*f,.0,w)*smoothstep(.16+.34*h(g*9.),.02,r); } c+=vec3(2.6,1.9,1.2)*uL*f*(exp(-r*r*420.)*2.+exp(-r*r*60.)*.35+s*.5); }
        if(uR>0.&&k<1.){ float R=.9*(1.-pow(1.-k,2.6)), w=.006+.030*(1.-k), x=(r-R)/w, br=.45+.55*sin(a*37.7+uSd*9.)*sin(a*69.1+uSd*3.); c+=vec3(1.,.90,.78)*exp(-x*x)*pow(1.-k,1.6)*uR*max(0.,br)*.55; }
        gl_FragColor=vec4(c*(1.-smoothstep(.92,1.,r)),1.); }` })); luz.frustumCulled = false; luz.renderOrder = 41; luz.visible = false; scene.add(luz);
    // chispas: rayas con peso, no estrellas
    const ge = new T.InstancedBufferGeometry(); ge.index = quad.index; ge.setAttribute('position', quad.attributes.position); ge.setAttribute('A', new T.InstancedBufferAttribute(D, 4)); ge.instanceCount = nc;
    const cu = { uT: { value: -1 }, uO: { value: new T.Vector3() }, uD: { value: new T.Vector3() }, uE: { value: 1 } }, ch = new T.Mesh(ge, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: cu,
      vertexShader: `attribute vec4 A; uniform float uT,uE; uniform vec3 uO,uD; varying float vA; varying vec2 q; vec3 en(float t,vec3 d,float s){ float dr=(1.-exp(-3.2*t))/3.2; vec3 p=uO+d*uE*(4.+15.*s*s)*dr; p.y-=uE*2.6*t*t; return p; }
        void main(){ q=position.xy; float s=A.w, l=.16+.42*s, k=uT/l; vA=0.; gl_Position=vec4(2.,2.,2.,1.); if(k<0.||k>=1.) return; vec3 d=normalize(A.xyz+uD*1.5); vec4 a=viewMatrix*vec4(en(uT,d,s),1.), b=viewMatrix*vec4(en(max(0.,uT-.028),d,s),1.); if(a.z>-.3||b.z>-.3) return; vec2 e=a.xy-b.xy; float L=length(e)+1e-5; e/=L; vec4 v=mix(b,a,position.x*.5+.5); v.xy+=vec2(-e.y,e.x)*position.y*max(uE*.016,-v.z*.0011)*(1.-k*.6); vA=1.-k*k; gl_Position=projectionMatrix*v; }`,
      fragmentShader: 'varying float vA; varying vec2 q; void main(){ float e=(1.-q.y*q.y)*smoothstep(-1.,.7,q.x)*(1.-smoothstep(.85,1.,q.x)); gl_FragColor=vec4(mix(vec3(1.6,.42,.08),vec3(3.2,2.2,1.2),vA*vA)*e*vA,1.); }' })); ch.frustumCulled = false; ch.renderOrder = 27; ch.visible = false; scene.add(ch);
    const po = F.burst(q.mob ? 9 : 16, { color: '#c08a72', speed: 1, up: .25, grav: -.02, drag: 3.4, size: 1, flat: .25, add: false, life: 1.1, floor: -60 }); po.m.visible = false; return { luz, u, ch, cu, po, pu: po.m.material.uniforms };
  });
  let Q = [], off = 0, FR = []; const v = new T.Vector3(), w = new T.Vector3(), CATCH = .2;
  const G = { FUERZAS, imp: 0, ip: new T.Vector3(), is: 0, lin: 0, lp: new T.Vector2(), hay: false, onda: null,
    // lista de instantes que congelan la escena; los que caen pegados al anterior no cuentan
    frenos(L) { let u = -9; FR = calm ? [] : L.map(({ t, f, e = .02 }) => ({ t: t + e, d: FUERZAS[f].freno })).filter((o) => o.d > 0).sort((a, b) => a.t - b.t).filter((o) => o.t > u && ((u = o.t + o.d + CATCH), true)); },
    // reloj de la escena: se para en el golpe y recupera el retraso en una quinta de segundo. Función pura de t
    tiempo(t) { for (const o of FR) { const x = t - o.t; if (x <= 0) return t; if (x < o.d) return o.t; if (x < o.d + CATCH) return o.t + (x - o.d) * (o.d + CATCH) / CATCH; } return t; },
    begin(t, real = t) { Q = []; off = Math.max(0, real - t); G.imp = 0; G.lin = 0; G.onda = null; },
    impacto(p, fuerza = 3, edad = 0, o = {}) { const f = FUERZAS[cl(Math.round(fuerza), 1, 5)], a = edad + off; if (!p || edad < 0 || a > 1.6) return; Q.push({ p: p.clone(), f, a, o: o.dir ? { ...o, dir: o.dir.clone() } : o }); const i = Math.floor(edad / .0417); if (!calm && o.tinta !== false && i < f.tinta.length) { G.imp = f.tinta[i]; G.ip.copy(p); G.is = i + Math.floor(Math.abs(p.x) * 7); } },
    // sacudida con dirección y tirón de zoom: se gira la cámara, no se mueve (así nunca se mete en un cuerpo)
    camara(cam) { if (calm || !Q.length) return; let x = 0, y = 0, r = 0, z = 0; Q.forEach(({ f, a, o }) => { const e = f.sac * Math.exp(-a * 8.5); w.copy(o.dir || v.set(.6, -.8, 0)); if (o.dir) w.transformDirection(cam.matrixWorldInverse); const l = Math.hypot(w.x, w.y) || 1, c = Math.cos(a * 74), s = Math.sin(a * 101 + 1); x += e * (w.x / l * c - w.y / l * s * .3); y += e * (w.y / l * c + w.x / l * s * .3); r += e * .5 * s; z = Math.max(z, f.zoom * Math.exp(-a * 9)); });
      cam.rotateY(-x); cam.rotateX(y); cam.rotateZ(r); cam.fov *= 1 - z; cam.updateProjectionMatrix(); G.fov = true; cam.updateMatrixWorld(); },
    end(cam) { Q.sort((a, b) => a.a - b.a); Z.forEach((s, i) => { const o = Q[i]; s.luz.visible = s.ch.visible = s.po.m.visible = false; if (!o) return; const { p, f, a } = o, d = Math.max(1.5, p.distanceTo(cam.position)), e = Math.min(4, d * .07) * (o.o.escala || 1);
        if (a < .34 && !calm) { s.luz.visible = true; s.luz.position.copy(p); s.luz.quaternion.copy(cam.quaternion); s.luz.scale.setScalar(d * .30); s.u.uA.value = a; s.u.uL.value = f.luz; s.u.uR.value = f.aro; s.u.uSd.value = Math.floor(Math.abs(p.x + p.z) * 13) % 17; }
        if (o.o.chispas !== false && a < .6) { s.ch.visible = true; s.cu.uT.value = a; s.cu.uO.value.copy(p); s.cu.uE.value = e * f.chispas; o.o.dir ? s.cu.uD.value.copy(o.o.dir).normalize() : s.cu.uD.value.set(0, .3, 0); }
        if (o.o.polvo !== false) { s.po.m.visible = a < (o.o.dir ? .4 : 1.1); s.po.t.value = a; s.po.o.value.copy(p); s.pu.uV.value.set(e * 7 * f.polvo, e * 1.5, -e * .3, 3.4); s.pu.uS.value = e * (o.o.dir ? 1.1 : 2.1) * f.polvo; if (o.o.polvo) s.pu.uC.value.set(o.o.polvo); else s.pu.uC.value.set(o.o.dir ? '#5e1712' : '#c08a72');      // con dirección es carne: neblina de sangre, no polvo
        }
        if (!calm) { const l = f.lin * .8 * (1 - cl((a - .04) / .08)); v.copy(p).project(cam); if (v.z < 1) { if (l > G.lin) { G.lin = l; G.lp.set(v.x, v.y); } const k = a / .3; if (!G.onda && f.onda && k < 1) G.onda = [v.x * .5 + .5, v.y * .5 + .5, .05 + .55 * (1 - Math.pow(1 - k, 2.4)), f.onda * Math.pow(1 - k, 1.5)]; } } }); },
  };
  return G;
}
