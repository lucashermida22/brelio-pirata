// El pabellón: ring, cuerdas, esquinas, taburetes, público, focos y los efectos de luz (todo dirigido por uniforms).

export const HALF = 3.6;      // medio lado de la lona
const PHI = 2.399963;
const GAP = 1.0;              // hueco en la grada, del lado de la cámara (en vertical se aleja mucho)
const rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

function matTexture(cols) {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#67656a'; g.fillRect(0, 0, S, S);
  g.save(); g.translate(S / 2, S / 2);                       // emblema central
  g.strokeStyle = '#23252c'; g.lineWidth = 26; g.beginPath(); g.arc(0, 0, 470, 0, 7); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 432, 0, 7); g.stroke();
  g.fillStyle = '#23252c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '400 210px Anton, Impact, sans-serif'; g.fillText('LERELIO', 0, 8);
  g.font = '700 40px "Plus Jakarta Sans", sans-serif'; g.fillText('E L   Ú L T I M O   A S A L T O', 0, 158); g.fillRect(-250, -150, 500, 8);
  g.restore();
  const m = 90; g.lineWidth = 34; g.strokeStyle = cols[0]; g.beginPath(); g.moveTo(S / 2, m); g.lineTo(m, m); g.lineTo(m, S - m); g.lineTo(S / 2, S - m); g.stroke();
  g.strokeStyle = cols[1]; g.beginPath(); g.moveTo(S / 2, m); g.lineTo(S - m, m); g.lineTo(S - m, S - m); g.lineTo(S / 2, S - m); g.stroke();
  for (let i = 0; i < 900; i++) {                            // desgaste: rozaduras de botas y manchas
    const x = rnd(i) * S, y = rnd(i + 999) * S, r = 8 + rnd(i + 55) * 70, a = rnd(i + 7) * 6.3;
    g.strokeStyle = `rgba(${rnd(i + 3) > .5 ? '30,28,30' : '225,220,212'},${.03 + rnd(i + 21) * .07})`; g.lineWidth = 2 + rnd(i + 4) * 12;
    g.beginPath(); g.arc(x, y, r, a, a + .5 + rnd(i + 5)); g.stroke();
  }
  return c;
}
function apronTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#15171f'); gr.addColorStop(1, '#07080c'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 256);
  g.fillStyle = '#c9a24a'; g.fillRect(0, 0, 2048, 10); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 130px Anton, Impact, sans-serif';
  ['LERELIO', 'EL ÚLTIMO ASALTO', 'LERELIO'].forEach((t, i) => { g.fillStyle = i === 1 ? '#f1e8d2' : '#c9a24a'; g.fillText(t, [330, 1024, 1718][i], 136); });
  return c;
}

export function buildArena(g, cols, U) {
  const { T, scene, tex, q } = g, std = (o) => new T.MeshStandardMaterial(o);
  const add = (geo, mat, x, y, z, sh = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; scene.add(m); return m; };
  scene.fog = new T.FogExp2(0x070a14, .032);

  // ---- ring ----
  const W = HALF + .55, H = 1.15;
  const mat = add(new T.PlaneGeometry(W * 2, W * 2), std({ map: tex(matTexture(cols)), roughness: .62, metalness: 0 }), 0, 0, 0, false); mat.rotation.x = -Math.PI / 2;
  const ap = std({ map: tex(apronTexture()), roughness: .8 });
  add(new T.BoxGeometry(W * 2, H, W * 2), [ap, ap, std({ color: 0x222228 }), std({ color: 0 }), ap, ap], 0, -H / 2 - .005, 0);
  add(new T.PlaneGeometry(90, 90), std({ color: 0x0c0d13, roughness: .75, metalness: 0 }), 0, -H, 0, false).rotation.x = -Math.PI / 2;
  const post = std({ color: 0x9aa0ab, metalness: .9, roughness: .3 }), padC = [cols[0], cols[1], '#e8e4da'];
  const pads = padC.map((c) => std({ color: c, roughness: .42 })), steel = std({ color: 0x30333c, metalness: .8, roughness: .4 });
  [[-1, -1, 0], [-1, 1, 0], [1, -1, 1], [1, 1, 1]].forEach(([x, z, p]) => {
    add(new T.CylinderGeometry(.075, .075, 2.95, 20), post, x * (HALF + .28), .3, z * (HALF + .28));
    add(new T.SphereGeometry(.1, 20, 12), post, x * (HALF + .28), 1.8, z * (HALF + .28));
    const pad = add(new T.RoundedBoxGeometry(.3, 1.36, .16, 5, .07), pads[p], x * (HALF + .08), .98, z * (HALF + .08)); pad.rotation.y = Math.atan2(-x, -z);
  });
  // cuerdas: cada lado en su grupo (el lado de la cámara se puede ocultar)
  const ropeC = [cols[0], '#f2efe8', cols[1], '#f2efe8'].map((c) => std({ color: c, roughness: .5 })), sides = [];
  for (let s = 0; s < 4; s++) {
    const gr = new T.Group(); gr.rotation.y = s * Math.PI / 2; scene.add(gr); sides.push(gr);
    for (let r = 0; r < 4; r++) {
      const y = .46 + r * .36, pts = []; for (let i = 0; i <= 14; i++) { const k = i / 14 * 2 - 1; pts.push(new T.Vector3(k * HALF, y - (1 - k * k) * .035, HALF + .08 - (1 - k * k) * .05)); }
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, .027, 10), ropeC[r]); m.castShadow = true; gr.add(m);
      [-1, 1].forEach((k) => { const t = new T.Mesh(new T.CylinderGeometry(.035, .035, .2, 12), steel); t.rotation.z = Math.PI / 2; t.rotation.y = k * .7; t.position.set(k * (HALF + .1), y, HALF + .14); gr.add(t); });
    }
    [-.34, .34].forEach((k) => { const t = new T.Mesh(new T.BoxGeometry(.03, 1.1, .02), ropeC[1]); t.position.set(k * HALF, .98, HALF + .04); gr.add(t); });
  }

  // ---- focos: truss, lámparas y haces ----
  const truss = [], bar = (x, y, z, rx, rz, L) => { const b = new T.CylinderGeometry(.045, .045, L, 6); b.rotateX(rx); b.rotateZ(rz); b.translate(x, y, z); truss.push(b); };
  for (const o of [-4.6, 4.6]) for (const d of [0, .45]) { bar(0, 7.6 + d, o, 0, Math.PI / 2, 10); bar(o, 7.6 + d, 0, Math.PI / 2, 0, 10); bar(0, 7.6 + d, o * 1.09, 0, Math.PI / 2, 10); bar(o * 1.09, 7.6 + d, 0, Math.PI / 2, 0, 10); }
  for (let i = 0; i < 22; i++) { const k = -4.8 + i * .457; for (const o of [-4.6, 4.6]) { bar(k, 7.82, o, 0, i % 2 ? .7 : -.7, .6); bar(o, 7.82, k, i % 2 ? .7 : -.7, 0, .6); } }
  const tm = new T.Mesh(T.mergeGeometries(truss), steel); scene.add(tm);
  const lampM = new T.MeshBasicMaterial({ color: 0xffffff }), lampG = new T.CircleGeometry(.17, 20), cans = new T.CylinderGeometry(.2, .15, .42, 18);
  const beamGeo = new T.CylinderGeometry(.16, 1.5, 8.4, 40, 1, true); beamGeo.translate(0, -4.2, 0);
  const beams = [];
  const beam = (x, z, tx, tz, col, u, k = 1) => {
    const p = new T.Vector3(x, 7.45, z), dir = new T.Vector3(tx, 0, tz).sub(p).normalize(), Q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), dir);
    const can = new T.Mesh(cans, steel); can.position.copy(p); can.quaternion.copy(Q); scene.add(can);
    const l = new T.Mesh(lampG, lampM); l.position.copy(p).addScaledVector(dir, .215); l.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir); scene.add(l);
    const m = new T.Mesh(beamGeo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uC: { value: new T.Color(col) }, uI: u, uK: { value: k }, uT: U.time },
      vertexShader: 'varying vec3 vN,vV; varying float vY; varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); vY=-position.y/8.4; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform vec3 uC; uniform float uI,uK,uT; varying vec3 vN,vV,vP; varying float vY;
        float n(vec3 p){ return .5+.25*sin(p.x*1.7+uT*.5+sin(p.y*1.3-uT*.35))+.25*sin(p.z*2.1-uT*.4+p.y*.9); }
        void main(){ float f=pow(clamp(abs(dot(normalize(vN),normalize(vV))),1e-4,1.),2.6); float a=f*pow(max(1e-4,1.-vY),1.3)*smoothstep(0.,.02,vY)*(.55+.45*n(vP)); gl_FragColor=vec4(uC*a*uI*uK*.42,1.); }` }));
    m.position.copy(p); m.quaternion.copy(Q); m.renderOrder = 5; scene.add(m); beams.push(m);
  };
  [-3.4, -1.2, 1.2, 3.4].forEach((z) => { beam(-4.6, z, -2.6, z * .55, cols[0], U.lightA); beam(4.6, z, 2.6, z * .55, cols[1], U.lightB); });
  [[-1.7, -4.6], [1.7, -4.6], [-1.7, 4.6], [1.7, 4.6]].forEach(([x, z]) => beam(x, z, x * .3, z * .1, '#ffdca8', U.light, .5));

  // ---- público: grada en bucle, con luces de móvil ----
  const body = new T.CapsuleGeometry(.24, .38, 3, 8), hd = new T.SphereGeometry(.135, 10, 8); body.scale(1, 1, .7); hd.translate(0, .56, 0);
  const pg = T.mergeGeometries([body, hd].map((x) => x.toNonIndexed())), rows = q.mob ? 7 : 11, list = [];
  for (let r = 0; r < rows; r++) { const R = 8.2 + r * 1.15, n = Math.floor(6.283 * R / .74); for (let i = 0; i < n; i++) { const a = (i + rnd(r * 99 + i) * .5) / n * 6.283; if (Math.abs(Math.atan2(Math.cos(a), Math.sin(a))) > GAP && rnd(r * 37 + i * 3) < .93) list.push([Math.cos(a) * R, -.72 + r * .58, Math.sin(a) * R, a, r * 1000 + i]); } }
  const cm = std({ roughness: .85 });
  cm.onBeforeCompile = (s) => { s.uniforms.uT = U.time; s.uniforms.uH = U.hype; s.vertexShader = 'uniform float uT,uH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph=instanceMatrix[3][0]*3.7+instanceMatrix[3][2]*5.3; transformed.y+=abs(sin(uT*(2.2+uH*5.)+ph))*(.03+uH*.2); transformed.x+=sin(uT*1.3+ph)*.03;'); };
  const crowd = new T.InstancedMesh(pg, cm, list.length), M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), S = new T.Vector3(), P = new T.Vector3(), C = new T.Color();
  list.forEach(([x, y, z, a, id], i) => { const s = .9 + rnd(id) * .25; M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, -a - Math.PI / 2), S.set(s, s, s)); crowd.setMatrixAt(i, M); crowd.setColorAt(i, C.setHSL(rnd(id + 5), rnd(id + 8) * .22, .02 + rnd(id + 2) * .07)); });
  crowd.frustumCulled = false; scene.add(crowd);
  for (let r = 0; r < rows; r++) { const R = 8.2 + r * 1.15; const t = new T.Mesh(new T.CylinderGeometry(R + .55, R + .55, .58, 80, 1, true, GAP, Math.PI * 2 - GAP * 2), std({ color: 0x0b0c12, roughness: .9, side: T.BackSide })); t.position.y = -1.15 + r * .58 + .29; scene.add(t); const f = new T.Mesh(new T.RingGeometry(R - .6, R + .55, 80, 1, -Math.PI / 2 + GAP, Math.PI * 2 - GAP * 2), std({ color: 0x0d0e15, roughness: .9 })); f.rotation.x = -Math.PI / 2; f.position.y = -1.15 + r * .58; scene.add(f); }
  // flashes de cámara y móviles
  const nf = 420, fp = new Float32Array(nf * 3), fs = new Float32Array(nf);
  for (let i = 0; i < nf; i++) { const p = list[Math.floor(rnd(i + 71) * list.length)]; fp.set([p[0] * .97, p[1] + .35 + rnd(i) * .4, p[2] * .97], i * 3); fs[i] = rnd(i + 300); }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); fg.setAttribute('s', new T.BufferAttribute(fs, 1));
  const fl = new T.Points(fg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: U.time, uH: U.hype, uP: U.px },
    vertexShader: 'attribute float s; uniform float uT,uH,uP; varying float vA; varying float vS; void main(){ float phone=step(.62,s); float k=fract(uT*(.13+s*.21)+s*17.); float fl=smoothstep(.03,.0,k)*(.5+uH); vA=phone*.35*(.7+.3*sin(uT*2.+s*50.))+fl*2.4; vS=phone; vec4 v=modelViewMatrix*vec4(position,1.); gl_PointSize=uP*(phone>.5?.11:.3)*(1.+fl*1.4)/-v.z; gl_Position=projectionMatrix*v; }',
    fragmentShader: 'varying float vA,vS; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(1e-4,1.-d),2.4)*vA; gl_FragColor=vec4(mix(vec3(.75,.87,1.),vec3(1.,.93,.8),vS)*a*2.2,1.); }' }));
  fl.frustumCulled = false; scene.add(fl);

  // polvo en suspensión dentro de los focos
  const nd = q.mob ? 260 : 700, dp = new Float32Array(nd * 3), ds = new Float32Array(nd);
  for (let i = 0; i < nd; i++) { const r = Math.sqrt((i + .5) / nd) * 6, a = i * PHI; dp.set([Math.cos(a) * r, rnd(i) * 5.5, Math.sin(a) * r], i * 3); ds[i] = rnd(i + 44); }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); dg.setAttribute('s', new T.BufferAttribute(ds, 1));
  const dust = new T.Points(dg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: U.dust, uL: U.light, uP: U.px, uF: U.blaze },
    vertexShader: 'attribute float s; uniform float uT,uP,uF; varying float vA; void main(){ vec3 p=position+vec3(sin(uT*.3+s*40.)*.35,mod(s*9.+uT*(.04+s*.09),1.)*.6,cos(uT*.25+s*70.)*.35); vA=.25+.75*s; vec4 v=modelViewMatrix*vec4(p,1.); gl_PointSize=uP*(.018+.03*s*s)*(1.+uF)/max(.6,-v.z); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'uniform float uL,uF; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.9,.72)*pow(max(1e-4,1.-d),1.6)*vA*(uL*.4+uF*1.6),1.); }' }));
  dust.frustumCulled = false; scene.add(dust);
  return { mat, sides, beams, lampM, stoolMat: steel };
}

// ---- efectos ----
export function buildFx(g, U) {
  const { T, scene, cam, q } = g;
  const quad = new T.PlaneGeometry(2, 2);
  // resplandor: un plano gigante detrás del choque, con rayos que salen del punto de impacto
  const blaze = new T.Mesh(quad, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uT: U.time, uB: U.blaze, uC1: { value: new T.Color('#ffd37a') }, uC2: { value: new T.Color('#e0561c') }, uC3: { value: new T.Color('#1c0708') } },
    vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT,uB; uniform vec3 uC1,uC2,uC3; varying vec2 p;
      float h(float n){ return fract(sin(n*91.7)*4375.85); }
      float ray(float a,float n,float sp){ float x=a*n/6.28318+uT*sp; float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(mod(i,n)),h(mod(i+1.,n)),f); }
      void main(){ float r=length(p), a=atan(p.y,p.x)+3.14159;
        float R=pow(max(1e-4,ray(a,46.,.05)),2.2)*.75+pow(max(1e-4,ray(a,150.,-.09)),3.)*.6+ray(a,14.,.02)*.35;
        float core=exp(-r*38.)*5.+exp(-r*13.)*.75;
        float body=exp(-r*3.6);
        vec3 c=mix(uC3,uC2,smoothstep(0.,.5,body)); c=mix(c,uC1,smoothstep(.45,.95,body));
        c=c*(.16+R*1.25)*(.35+body*1.15)+vec3(1.,.93,.8)*core;
        float al=smoothstep(1.,.45,r)*uB;
        gl_FragColor=vec4(c*uB,min(1.,al)); }` }));
  blaze.renderOrder = 1; blaze.visible = false; scene.add(blaze);

  // destello con estrella y halo, delante de todo lo que no lo tape
  const star = new T.Mesh(quad, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: { uI: U.star, uT: U.time },
    vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uI,uT; varying vec2 p; void main(){ float r=length(p); float t=.92+.08*sin(uT*23.);
      float s=exp(-abs(p.y)*110.)*exp(-abs(p.x)*3.2)*1.1+exp(-abs(p.x)*150.)*exp(-abs(p.y)*8.)*.7;
      vec2 d=vec2(p.x+p.y,p.x-p.y)*.7071; s+=(exp(-abs(d.y)*190.)*exp(-abs(d.x)*11.)+exp(-abs(d.x)*190.)*exp(-abs(d.y)*11.))*.5;
      float c=exp(-r*36.)*4.+exp(-r*12.)*.3; float e=smoothstep(1.,.6,r);
      gl_FragColor=vec4((vec3(1.,.95,.86)*c+vec3(1.,.78,.5)*s)*uI*t*e,1.); }` }));
  star.renderOrder = 30; scene.add(star);

  // líneas de velocidad de anime, pegadas a la cámara
  const lines = new T.Mesh(quad, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uA: U.lines, uT: U.time, uC: { value: new T.Vector2(0, 0) }, uAs: { value: 1 }, uInk: U.ink },
    vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform float uA,uT,uAs,uInk; uniform vec2 uC; varying vec2 p; float h(float n){ return fract(sin(n*127.1)*43758.5); }
      void main(){ if(uA<.003) discard; vec2 d=(p-uC)*vec2(uAs,1.); float a=atan(d.y,d.x)/6.28318+.5, r=length(d), fr=floor(uT*18.);
        float s=0.; for(int k=0;k<2;k++){ float n=k==0?90.:210.; float x=a*n; float i=floor(x), f=abs(fract(x)-.5)*2.; float v=h(i+fr*7.3+float(k)*31.); float st=.62+h(i*3.1+fr)*.75; s=max(s,step(.66,v)*smoothstep(1.,.0,f*(1.2+.6/r))*smoothstep(st,st+.55,r)); }
        gl_FragColor=vec4(mix(vec3(1.),vec3(0.),uInk),s*uA); }` }));
  lines.renderOrder = 60; lines.frustumCulled = false; scene.add(lines);

  // onda de choque: anillo que mira a cámara o tumbado en la lona
  const wave = () => { const u = { uK: { value: -1 }, uC: { value: new T.Color('#fff0d0') } };
    const m = new T.Mesh(quad, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uK; uniform vec3 uC; varying vec2 p; void main(){ if(uK<0.||uK>1.) discard; float r=length(p), R=1.-pow(max(1e-4,1.-uK),3.); R*=.95; float w=.02+.1*(1.-uK); float a=exp(-(r-R)*(r-R)/(w*w))+smoothstep(R,0.,R-r)*step(r,R)*.12; gl_FragColor=vec4(uC*a*pow(max(1e-4,1.-uK),1.4)*2.4,1.); }' }));
    m.renderOrder = 28; m.frustumCulled = false; scene.add(m); return { m, k: u.uK, c: u.uC }; };

  // estallido de partículas: chispas, polvo o sudor (la posición sale del tiempo, sin simular)
  const burst = (n, { color, speed = 6, up = 0, grav = 0, drag = 2, size = .06, flat = 0, add = true, life = 1.4, cone = 0, floor = .03, emit = 0, solid = false }) => {
    const d = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * PHI; d.set([Math.cos(a) * r, y * (1 - flat), Math.sin(a) * r], i * 3); s[i] = rnd(i + 13); }
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(d, 3)); ge.setAttribute('s', new T.BufferAttribute(s, 1));
    const u = { uT: { value: -1 }, uO: { value: new T.Vector3() }, uD: { value: new T.Vector3() }, uCone: { value: cone }, uC: { value: new T.Color(color) }, uV: { value: new T.Vector4(speed, up, grav, drag) }, uS: { value: size }, uL: { value: life }, uE: { value: emit }, uP: U.px };
    const m = new T.Points(ge, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: u,
      vertexShader: `attribute float s; uniform float uT,uS,uL,uP,uCone,uE; uniform vec3 uO,uD; uniform vec4 uV; varying float vA; varying vec3 vD; void main(){ vD=vec3(1.,0.,1.); float tt=uT-fract(s*7.13)*uE; float l=uL*(.5+.5*s); float k=tt/l; vA=(k<0.||k>1.)?0.:pow(max(1e-4,1.-k),1.3)*smoothstep(0.,.04,k); vec3 d=normalize(mix(position,uD,uCone)+position*.001); float dr=(1.-exp(-uV.w*tt))/uV.w; vec3 p=uO+d*uV.x*(.25+1.1*s*s)*dr; p.y+=uV.y*s*dr-uV.z*tt*tt*.5; p.y=max(p.y,${floor.toFixed(2)}); vec4 v=modelViewMatrix*vec4(p,1.); ${solid ? 'vec3 ve=d*uV.x*(.25+1.1*s*s)*exp(-uV.w*tt); ve.y+=uV.y*s*exp(-uV.w*tt)-uV.z*tt; vec4 c1=projectionMatrix*v, c2=projectionMatrix*modelViewMatrix*vec4(p+ve*.05,1.); vec2 dd=(c2.xy/max(.1,c2.w)-c1.xy/max(.1,c1.w))*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.); float dl=length(dd)+1e-5; vD=vec3(dd/dl,clamp(length(ve)*.05/uS*5.5,1.3,6.));' : ''} gl_PointSize=clamp(uP*uS*(.5+s)/max(.4,-v.z),1.,420.); gl_Position=projectionMatrix*v; if(vA<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform vec3 uC; varying float vA; varying vec3 vD; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(1e-4,1.-d),${add ? '1.5' : '1.1'})*vA; ${solid ? 'vec2 q=(gl_PointCoord-.5)*2.; q.y=-q.y; vec2 r=vec2(dot(q,vD.xy),dot(q,vec2(-vD.y,vD.x))); r.y*=vD.z*(1.+.55*max(0.,-r.x)); float e=length(r); if(e>1.) discard; float li=step(.12,r.y+.35*(1.-e))*step(e,.8); gl_FragColor=vec4(mix(uC*.38,uC,li),min(1.,vA*3.)); return;' : ''} gl_FragColor=${add ? 'vec4(uC*a*2.6,1.)' : 'vec4(uC,a*.42)'}; }` }));
    m.frustumCulled = false; m.renderOrder = 20; scene.add(m); return { t: u.uT, o: u.uO, d: u.uD, m };
  };

  // confeti: láminas que giran al caer
  const nc = q.mob ? 260 : 620, cg = new T.InstancedBufferGeometry(), base = new T.PlaneGeometry(.075, .045); cg.index = base.index; cg.setAttribute('position', base.attributes.position); cg.instanceCount = nc;
  const co = new Float32Array(nc * 4), cc = new Float32Array(nc * 3), pal = ['#ffd45a', '#fff3cf', '#e8b23a', '#ffffff'], C = new T.Color();
  for (let i = 0; i < nc; i++) { co.set([(rnd(i) - .5) * 11, rnd(i + 91), (rnd(i + 17) - .5) * 9, rnd(i + 33)], i * 4); C.set(pal[i % 4]); cc.set([C.r, C.g, C.b], i * 3); }
  cg.setAttribute('o', new T.InstancedBufferAttribute(co, 4)); cg.setAttribute('c', new T.InstancedBufferAttribute(cc, 3));
  const conf = new T.Mesh(cg, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uT: U.conf, uC: { value: null } },
    vertexShader: 'attribute vec4 o; attribute vec3 c; uniform float uT; varying vec3 vC; void main(){ float t=uT-o.y*2.6; float sp=.95+o.w*.8; float H=8.5; float y=H-mod(max(t,0.)*sp,H); float a=uT*(3.+o.w*5.)+o.w*40., b=uT*(2.+o.y*4.)+o.y*30.; vec3 p=position; p.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.yz; vec3 n=vec3(0.,-sin(a),cos(a)); p.xz=mat2(cos(b),-sin(b),sin(b),cos(b))*p.xz; n.xz=mat2(cos(b),-sin(b),sin(b),cos(b))*n.xz; vC=c*(.35+1.3*pow(abs(n.y*.7+n.z*.7),2.)); p+=vec3(o.x+sin(t*1.3+o.w*20.)*.4,y,o.z+cos(t*1.1+o.y*20.)*.4); gl_Position=(t<0.)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' }));
  delete conf.material.uniforms.uC; conf.frustumCulled = false; scene.add(conf);
  return { blaze, star, lines, wave, burst };
}

// estela de luz detrás de cada puño: cinta con memoria de sus últimas posiciones
export function makeTrail(T, scene, color, N = 18, W = .075) {
  const g = new T.BufferGeometry(), P = new Float32Array(N * 6), A = new Float32Array(N * 2), I = [];
  for (let i = 0; i < N; i++) { A[i * 2] = i / (N - 1); A[i * 2 + 1] = -i / (N - 1) - 1e-4; if (i < N - 1) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const at = new T.BufferAttribute(P, 3); at.setUsage(T.DynamicDrawUsage); g.setAttribute('position', at); g.setAttribute('k', new T.BufferAttribute(A, 1)); g.setIndex(I);
  const u = { uC: { value: new T.Color(color) }, uA: { value: 0 } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u,
    vertexShader: 'attribute float k; varying float v,e; void main(){ v=abs(k); e=k<0.?-1.:1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 uC; uniform float uA; varying float v,e; void main(){ float w=1.-e*e; float a=pow(max(1e-4,1.-v),1.5)*uA; gl_FragColor=vec4(mix(uC,vec3(1.),pow(max(1e-4,1.-v),4.)*w)*a*w*1.1,1.); }' }));
  m.frustumCulled = false; m.renderOrder = 22; scene.add(m);
  const H = Array.from({ length: N }, () => new T.Vector3()), d = new T.Vector3(), s = new T.Vector3(), c = new T.Vector3(); let init = false;
  return { a: u.uA, m, path(fn, cam, wide) { for (let i = 1; i < N; i++) fn(i, H[i]); fn(0, H[0]); init = true; this.push(H[0], cam, wide, true); },   // recorrido exacto en vez de memoria
  push(p, cam, wide, exact) {
    if (!init) { H.forEach((h) => h.copy(p)); init = true; }
    if (!exact) if (H[1].distanceTo(p) > .035) H.unshift(H.pop().copy(p)); else H[0].copy(p);
    for (let i = 0; i < N; i++) { const a = H[Math.max(0, i - 1)], b = H[Math.min(N - 1, i + 1)]; d.subVectors(a, b); c.subVectors(cam, H[i]); s.crossVectors(d, c); const l = s.length(); l > 1e-6 ? s.multiplyScalar((wide || W) * (1 - i / N * .8) / l) : s.set(0, 0, 0);
      P.set([H[i].x + s.x, H[i].y + s.y, H[i].z + s.z, H[i].x - s.x, H[i].y - s.y, H[i].z - s.z], i * 6); }
    at.needsUpdate = true;
  }, reset() { init = false; } };
}
