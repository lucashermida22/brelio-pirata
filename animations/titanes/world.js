// El escenario: la muralla (su adarve es y = 0), la ciudad a sus pies y los titanes marchando al otro lado.
import { makeMiembros } from './miembros.js';
import { CAPS_BESTIA } from './cuerpos.js';
import { wetStone } from './cine.js';
import { buildEscenario, makeSky } from './escenario.js';
import { makeCasas } from './casas.js';
import { makeTitanKit } from './titan.js';
import { beastJaw, boxerGeometry, makeBoxer, mixPose, POSE } from '../ring/boxer.js';
const rnd = (i) => { const s = Math.sin(i * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };
export const GROUND = -30, STREET = 26, PERCH = { x: 66, y: -11.5 };

const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };

export const CARNE = (mob) => (mob ? ['a', 'b', 'c', 'e', 'soldado'] : ['a', 'b', 'c', 'd', 'e', 'f', 'soldado']);
// quién va en cada fila: [cuerpo, tamaño, tono de piel, pelo]
const FILAS = [[['e', .98], ['c', 1.16], ['b', .92], ['a', 1.12], ['d', 1.02], ['f', .84]], [['a', .92, 0xf2d8cc, [.06, .05, .05]], ['b', 1.12, 0xffe9df, [.42, .30, .18]], ['c', .95, 0xe8d6cf, [.12, .10, .09]], ['f', 1.1, 0xf6e0d6, [.42, .16, .07]], ['e', 1.1, 0xf0d9cf, [.10, .08, .07]], ['d', .95, 0xffeee4, [.44, .33, .2]], ['a', 1.02, 0xe9cfc4, [.5, .4, .26]]]];
export function buildWorld(g, U, win = false, carne = null, cabeza = null) {
  // un solo píxel no numérico (normal degenerada) ennegrecería toda la pantalla al pasar por el bloom
  const SC = g.T.ShaderChunk; if (SC && !SC.opaque_fragment.includes('/*sano*/')) SC.opaque_fragment += '\n/*sano*/ if(!(gl_FragColor.r<=200.&&gl_FragColor.g<=200.&&gl_FragColor.b<=200.&&gl_FragColor.r>=0.&&gl_FragColor.g>=0.&&gl_FragColor.b>=0.)) gl_FragColor=vec4(.1,.04,.02,1.);';
  const { T, scene, tex, q } = g, std = (o) => new T.MeshStandardMaterial(o);
  const rep = (c, x, y) => { const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(x, y); return t; };
  const sky = makeSky(T, U, q.mob); scene.add(sky);
  const { wet, casas } = buildEscenario(g, U, { wetStone, tex, GROUND, STREET, PERCH });

  // ---- titanes en marcha, a contraluz ----
  // variantes: piel, hueso/dientes, pelo, tamaño, cabeza, brazos y encorvado
  const NCUT = 14;
const KIND = [
    { skin: 0x9a3220, em: 0x2a0a05, head: 0xe2d2b4, bone: 0xe8dcc0, sc: 1, hd: 1, arm: 1, lean: 0 },
    { skin: 0xd3a184, em: 0x2e120a, head: 0xd8a88c, bone: 0xefe6d0, hair: 0x2a1710, sc: 1.1, hd: 1.2, arm: 1.04, lean: -.05 },
    { skin: 0xdb9d88, em: 0x30130c, head: 0xe0a590, bone: 0xf0e6d2, hair: 0x5a3618, sc: .9, hd: 1.12, arm: .96, lean: -.1 },
    { skin: 0x7d8790, em: 0x14161c, head: 0x8b959d, bone: 0xf2ead8, sc: 1.24, hd: 1.08, arm: 1.2, lean: .24 },
    { skin: 0x4a2b2c, em: 0x260806, head: 0xc9b48e, bone: 0xd6c39c, sc: 1.08, hd: 1, arm: 1.06, lean: .1 },
    { skin: 0x6b4128, em: 0x1e0e06, head: 0xd9ccb2, bone: 0xcbb98f, sc: 1, hd: 1.22, arm: 1.12, lean: 0 },
  ], CAST = q.mob ? [[3, 2, 1, 0, 4, 2]] : [[3, 2, 1, 0, 4, 2], [0, 3, 1, 2, 4, 1, 3]];
  let geo; const giants = [], boss = [], rows = q.mob ? [[-66, 6, 30]] : [[-62, 6, 29], [-92, 7, 34]];
  if (win) rows.push([-104, 1, 54]);      // el colosal, que solo sale al final de la victoria
  const drip = (m) => { const u = { value: 0 }; m.onBeforeCompile = (s) => { s.uniforms.uBl = u;      // la sangre baja por el pecho desde el cuello
    s.vertexShader = 'varying vec3 vBp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBp=position;');
    s.fragmentShader = 'uniform float uBl; varying vec3 vBp;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float moja=0.; if(uBl>0.){ float a=atan(vBp.x,vBp.z+.01); float n=.5+.28*sin(a*7.+1.3)+.22*sin(a*17.+vBp.y*3.); float reach=1.56-uBl*(.12+n*n*.95); float k=smoothstep(reach-.015,reach+.02,vBp.y)*step(abs(vBp.x),.3+n*.1); moja=k; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.004,.008),k*.95); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.16,moja);'); }; return u; };
  const kit = carne && makeTitanKit(T, g, U, U.sun);
  rows.forEach(([z, n, sc], r) => { const big = sc > 50; for (let i = 0; i < n; i++) {
    if (!big && kit) {
      let [key, es, tint, hair] = FILAS[r][i]; if (!carne[key]) key = key === 'f' ? 'a' : 'e'; const d = carne[key], G_ = kit.geos(key, d), { list, S: st } = kit.mats(key, d, { tint, hair, hz: r ? .28 : q.mob ? .1 : .05 }), b = makeBoxer(T, G_.base, list, null, null), far_ = r;
      b.mesh.castShadow = b.mesh.receiveShadow = !q.mob; b.mesh.frustumCulled = true; b.mesh.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 2.4); b.root.scale.setScalar(sc * es * (.97 + rnd(i + r * 9) * .06)); const x = (i - (n - 1) / 2) * (r ? 27 : 25) + (rnd(i * 3 + r) - .5) * 7; b.root.position.set(x, GROUND - 1.5, z - rnd(i + 40) * 8); scene.add(b.root);
      const eyes = new T.Object3D(); b.bones.head.add(eyes); giants.push({ ...b, carne: 1, tint: tint || 0xffffff, st, d, G_, kit, key, bl: st.uBl, big: false, eyes, row: r, sc: b.root.scale.x, v: key === 'a' ? 1 : 2, lean: { a: -.02, b: -.07, c: .2, d: .1, e: .14, f: -.03 }[key], mats: list, hy: b.bones.head.position.y, ph: (i + r) % 2, x, buf: new Float32Array(POSE.walkL.length), z0: b.root.position.z, id: i + r * 10 }); continue;
    }
    const v = big ? 5 : CAST[r][i], J_ = KIND[v], far_ = r && !big, warm_ = (c, k) => new T.Color(c).lerp(new T.Color(0xc8603c), far_ ? k : 0), gv = boxerGeometry(T, false, 'titan' + v); if (big) geo = gv;
    const mk = (c, em, rough) => new T.MeshStandardMaterial({ vertexColors: true, color: warm_(c, .42), emissive: far_ ? 0x57200f : em, roughness: rough, fog: false, transparent: true });
    const m = mk(J_.skin, J_.em, big ? .95 : .55), mb = mk(J_.bone, 0x2c1408, .5), mh = mk(J_.hair || 0x2a1710, 0x0c0403, .7), mf = mk(J_.head, v && v < 4 ? J_.em : 0x2c1408, .6);
    if (big) { relief(mf, 0); relief(mb, 1); }
    const bl = drip(m), b = makeBoxer(T, gv, [m, mb, mh, mf, m], null, null); b.mesh.castShadow = b.mesh.receiveShadow = false; b.mesh.renderOrder = big ? 1.5 : 3 - r; b.root.scale.setScalar(sc * J_.sc * (big ? 1 : .95 + rnd(i + r * 9) * .12)); b.bones.head.scale.setScalar(J_.hd); [b.bones.uaL, b.bones.uaR].forEach((a) => a.scale.set(J_.arm, 1, 1));
    const x = big ? 0 : (i - (n - 1) / 2) * (r ? 27 : 25) + (rnd(i * 3 + r) - .5) * 7; b.root.position.set(x, GROUND - 3, z - rnd(i + 40) * 8); scene.add(b.root);
    const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.Float32BufferAttribute(big ? [-.043, .030, .150, .043, .030, .150, -.080, .073, .114, .080, .073, .114] : [-.058, .035, .148, .058, .035, .148], 3));
    const e = new T.Points(eg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uP: U.px, uG: { value: 0 } }, vertexShader: 'uniform float uP,uG; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_PointSize=uP*('+(big?'1.1+uG*2.0':'1.7+uG*3.2')+')/-v.z; gl_Position=projectionMatrix*v; }', fragmentShader: 'void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4('+(big?'vec3(1.,.06,.03)':'vec3(1.,.5,.12)')+'*(pow(max(1e-4,1.-d),3.)*'+(big?'5.':'2.4')+'),1.); }' }));
    if (v > 0 && v < 4) e.material.visible = false;      // estos miran con ojos de carne (o no miran)
    e.renderOrder = big ? 31 : 4; e.position.y = .15; b.bones.head.add(e);
    (big ? boss : giants).push({ ...b, bl, big, eyes: e, row: r, sc: b.root.scale.x, v, lean: J_.lean, mats: [m, mb, mh, mf], hy: b.bones.head.position.y, ph: (i + r) % 2, x, buf: new Float32Array(POSE.walkL.length), z0: b.root.position.z, id: i + r * 10 });
  } });
  // vapor a sus pies y en la cima
  const ns = q.mob ? 26 : 60, sp = new Float32Array(ns * 3), ss = new Float32Array(ns); for (let i = 0; i < ns; i++) { sp.set([(rnd(i) - .5) * 210, GROUND + rnd(i + 5) * 34, -44 - rnd(i + 9) * 46], i * 3); ss[i] = rnd(i + 60); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('s', new T.BufferAttribute(ss, 1));
  const steam = new T.Points(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.dust, uP: U.px, uB: U.blaze }, vertexShader: 'attribute float s; uniform float uT,uP; varying float vA,vS; void main(){ float k=fract(uT*(.05+s*.05)+s*7.); vec3 p=position; p.y+=k*20.; p.x+=sin(uT*.2+s*30.)*3.; vA=sin(k*3.1416); vS=s; vec4 v=viewMatrix*vec4(p,1.); gl_PointSize=min(700.,uP*(13.+s*14.+k*12.)/-v.z); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'uniform float uB; varying float vA,vS; void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; float w=sin(p.x*11.+vS*40.)*sin(p.y*9.+vS*20.)*.18; float a=smoothstep(1.,.0,d+w)*vA*.3; gl_FragColor=vec4(mix(vec3(.62,.24,.1),vec3(.95,.5,.22),vS),a*(1.-uB*.4)); }' }));
  steam.frustumCulled = false; steam.renderOrder = 5; scene.add(steam);

  // pavesas por todas partes
  const ne = q.mob ? 260 : 800, ep = new Float32Array(ne * 3), es = new Float32Array(ne); for (let i = 0; i < ne; i++) { ep.set([rnd(i) * 40, rnd(i + 11) * 24, rnd(i + 23) * 40], i * 3); es[i] = rnd(i + 80); }
  const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(ep, 3)); eg.setAttribute('s', new T.BufferAttribute(es, 1));
  const ash = new T.Points(eg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: U.dust, uP: U.px }, vertexShader: 'attribute float s; uniform float uT,uP; varying float vA; void main(){ vec3 p=position+vec3(uT*(1.2+s*2.),uT*(.6+s)+sin(uT*1.3+s*40.)*.5,sin(uT*.9+s*70.)); vec3 b=vec3(40.,24.,40.); p=mod(p-cameraPosition+b*.5,b)-b*.5+cameraPosition; vec4 v=viewMatrix*vec4(p,1.); vA=(.4+.6*sin(uT*5.+s*90.))*smoothstep(20.,9.,-v.z)*smoothstep(.6,1.6,-v.z); gl_PointSize=uP*(.03+.05*s*s)/max(.6,-v.z); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.42,.12)*(pow(max(1e-4,1.-d),1.5)*max(0.,vA)*2.4),1.); }' })); ash.frustumCulled = false; ash.renderOrder = 6; scene.add(ash);

  const far = new T.Vector3(0, -8, 60);
  const dart = new T.Mesh(new T.ConeGeometry(.42, 2.6, 6).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0xc4ccd6, metalness: .85, roughness: .25 })), cord = new T.Mesh(new T.CylinderGeometry(.13, .13, 1, 8).rotateX(Math.PI / 2).translate(0, 0, .5), dart.material); dart.visible = cord.visible = false; scene.add(dart, cord);
  // la cabeza vieja (cráneo, cuernos y colmillos) sale de la malla y entra la viva; las garras se quedan
  function ponCabeza(b) {
    if (!cabeza) return; const id = geo.index.array, si = geo.attributes.skinIndex, I = [], gs = []; geo.groups.forEach((r) => { const s0 = I.length; if (r.materialIndex !== 3) for (let i = r.start; i < r.start + r.count; i += 3) if (r.materialIndex !== 1 || si.getX(id[i]) !== 4) I.push(id[i], id[i + 1], id[i + 2]); if (I.length > s0) gs.push([s0, I.length - s0, r.materialIndex]); });
    const g2 = new T.BufferGeometry(); Object.keys(geo.attributes).forEach((k) => g2.setAttribute(k, geo.attributes[k])); g2.setIndex(I); gs.forEach((r) => g2.addGroup(...r)); b.mesh.geometry = geo = g2; const c = cabeza.craneo; c.position.set(0, .145, .015); c.renderOrder = b.mesh.renderOrder; b.bones.head.add(c); b.mats.push(cabeza.mat); b.eyes.position.set(0, .148, .02); }
  const VI = { value: 0 };      // viento y sacudida del pelaje
  function fur(b) {
    ponCabeza(b); const gf = geo, fa = gf.attributes.fur, id = gf.index.array, gr = gf.groups, I = []; [0, 3].forEach((mi) => { const r = gr.find((x) => x.materialIndex === mi); if (!r) return; for (let i = r.start; i < r.start + r.count; i += 3) if (fa.getX(id[i]) + fa.getX(id[i + 1]) + fa.getX(id[i + 2]) > .1) I.push(id[i], id[i + 1], id[i + 2]); });
    const fg = new T.BufferGeometry(); Object.keys(gf.attributes).forEach((k) => fg.setAttribute(k, gf.attributes[k])); fg.setIndex(I); const N = q.mob ? 10 : 24, shell = [], shellM = [], cuts = Array.from({ length: NCUT }, () => new T.Vector4()); b.cuts = cuts;
    for (let i = 1; i <= N; i++) { const u = { uH: { value: i / N }, uO: { value: 1 }, uDm: { value: 1 }, uCut: { value: cuts }, uVi: VI, uT: U.time, uBl: b.bl }, m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, fog: false, transparent: false }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
      s.vertexShader = 'attribute float fur; uniform float uH,uT,uVi; varying vec3 vB; varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB=position; vF=fur; float ln=fur*.058*(.75+.5*sin(position.x*23.+position.y*17.)*sin(position.z*21.-position.y*9.)); transformed+=objectNormal*uH*ln+vec3(sin(uT*3.+position.y*14.)*(.12+uVi*.5)+sin(uT*31.+position.y*47.+position.z*29.)*uVi*.45,-.95+sin(uT*27.+position.x*53.)*uVi*.35,-.18-uVi*.5)*uH*uH*ln;');
      s.fragmentShader = 'uniform vec4 uCut['+NCUT+']; uniform float uH,uO,uBl,uDm; varying vec3 vB; varying float vF; vec3 h3(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if(vF<.04) discard; vec3 q=vB*vec3(138.,92.,138.); q.xz+=sin(vB.y*46.+vB.x*30.)*.7; vec3 c=floor(q), f=fract(q)-.5; vec3 r=h3(c); float d=length(f-(r-.5)*.55); if(d>.62*(1.-uH*.82)||r.x<uH*uH*.75||h3(c+9.).y>uO) discard;
        float cl=.5+.5*sin(vB.x*31.+sin(vB.y*27.)*2.)*sin(vB.y*24.+vB.z*19.); float me=.5+.5*sin(vB.x*13.+vB.y*9.+sin(vB.z*17.)*1.7); vec3 root=vec3(.052,.025,.010), tip=mix(mix(vec3(.235,.115,.046),vec3(.36,.19,.082),me),vec3(.60,.39,.21),smoothstep(1.3,2.3,vF)*.6+r.y*r.y*.34); diffuseColor.rgb=mix(root,tip*(.6+.6*cl),pow(uH,1.25)); if(vB.y>1.15&&length(vB.xz)<.36){ float ph=atan(vB.x,-(vB.z+.02)), gs=0.; for(int i=0;i<${NCUT};i++){ vec4 k=uCut[i]; if(k.x==k.y) continue; float q_=(ph-k.x)/(k.y-k.x); if(k.y>3.1416&&ph<k.y-6.28318) q_=(ph+6.28318-k.x)/(k.y-k.x); if(q_<0.||q_>1.) continue; float w_=.0125*pow(max(1e-4,sin(q_*3.1416)),.6), d_=abs(vB.y-.02*uH-mix(k.z,k.w,q_)+(r.z-.5)*.008); if(d_<w_&&uH>.22) discard; gs=max(gs,1.-smoothstep(w_*.9,w_*2.6+.004,d_)); } diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.003,.006)*(.5+uH),gs); } if(uBl>0.){ float a=atan(vB.x,vB.z); float rch=1.6-uBl*(.2+.5*pow(.5+.5*sin(a*7.),2.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.003,.006),smoothstep(rch-.03,rch+.03,vB.y)); }`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb=(gl_FragColor.rgb+diffuseColor.rgb*vec3(.72,.56,.46))*uDm;'); };
      const sm_ = new T.SkinnedMesh(fg, m); sm_.frustumCulled = false; sm_.renderOrder = b.mesh.renderOrder; b.mesh.parent.add(sm_); sm_.bind(b.mesh.skeleton, b.mesh.bindMatrix); shell.push(u); shellM.push(m); if (cabeza) { const m2 = m.clone(); m2.onBeforeCompile = m.onBeforeCompile; m2.customProgramCacheKey = () => 'pelo-cabeza'; shellM.push(m2); [cabeza.craneo, cabeza.mandibula].forEach((o) => { const c = new T.Mesh(pelo(o.geometry), m2); c.frustumCulled = false; c.renderOrder = sm_.renderOrder; o.add(c); }); } }
    b.pielG = fg; b.shell = shell; b.shellM = shellM; const jm = b.mats[1].clone(); jm.color.set(0xcdbf9f); relief(jm, 0); const jaw = cabeza ? cabeza.mandibula : new T.Mesh(beastJaw(T), jm); jaw.position.set(0, .145 - .062, .015 + .015); jaw.frustumCulled = false; jaw.renderOrder = b.mesh.renderOrder; b.bones.head.add(jaw); b.jaw = jaw; b.mats.push(jm); return b;
  }
  const pelos = new Map(), pelo = (g_) => { if (pelos.has(g_)) return pelos.get(g_); const f = g_.attributes.fur, id = g_.index.array, I = [], o = new T.BufferGeometry(); for (let i = 0; i < id.length; i += 3) if (f.getX(id[i]) + f.getX(id[i + 1]) + f.getX(id[i + 2]) > .2) I.push(id[i], id[i + 1], id[i + 2]); Object.keys(g_.attributes).forEach((k) => o.setAttribute(k, g_.attributes[k])); o.setIndex(I); pelos.set(g_, o); return o; };
  const tilt = new T.Quaternion(), ax = new T.Vector3(.35, 0, 1).normalize();
  // hueso viejo: grietas, mugre en los huecos y anillos en los cuernos
  function relief(m, horn) { m.onBeforeCompile = (s) => { s.vertexShader = 'varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB=position;'); s.fragmentShader = `varying vec3 vB; vec3 rh(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5); } float rn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(rh(i).x,rh(i+vec3(1,0,0)).x,f.x),mix(rh(i+vec3(0,1,0)).x,rh(i+vec3(1,1,0)).x,f.x),f.y),mix(mix(rh(i+vec3(0,0,1)).x,rh(i+vec3(1,0,1)).x,f.x),mix(rh(i+vec3(0,1,1)).x,rh(i+vec3(1,1,1)).x,f.x),f.y),f.z); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float g1=rn(vB*26.), g2=rn(vB*95.+g1*3.); ${horn ? 'vec2 hc=vec2(length(vB.zy-vec2(-.045,1.735)),atan(vB.y-1.735,vB.z+.045)); float ring=abs(vB.x)>.06&&vB.y>1.5?.5+.5*sin(hc.y*34.+g1*2.5):1.; diffuseColor.rgb*=mix(vec3(.3,.22,.16),vec3(1.),smoothstep(.0,.55,ring))*(.62+.5*g2);' : 'float cr=abs(rn(vB*vec3(17.,21.,11.)+g2*.5)-.5), c2=abs(rn(vB*vec3(43.,38.,30.)+7.)-.5); float crack=smoothstep(.0,.022,cr)*mix(1.,smoothstep(.0,.03,c2),.45); diffuseColor.rgb*=mix(vec3(.2,.13,.1),vec3(1.),crack)*mix(vec3(.62,.5,.38),vec3(1.05),smoothstep(.25,.7,g1))*(.82+.3*g2);'} `).replace('#include <opaque_fragment>', '#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'relief' + horn; }
  // corte del cuello de la Bestia: vértebra, músculo por haces y borde de piel, todo mojado
  function stump(b, rad = .128, py = .115, head = 0) { const cg_ = b.carne ? b.kit.capGeo(b.key, b.d) : null, m = new T.Mesh(cg_ || new T.CircleGeometry(.128, 48).rotateX(-Math.PI / 2), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, uniforms: { uO: { value: 1 } }, vertexShader: (cg_ ? 'attribute vec2 pq; ' : '') + 'varying vec2 p; varying vec3 vV; void main(){ p=' + (cg_ ? 'pq' : 'position.xz/.128') + '; vec3 q=position; q.y+=.018*(1.-dot(p,p))+.006*sin(p.x*13.)*sin(p.y*11.); vec4 v=modelViewMatrix*vec4(q,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }',
    fragmentShader: `uniform float uO; varying vec2 p; varying vec3 vV; vec2 h(vec2 q){ return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5); }
      float hgt(vec2 q){ float a=9.,b=9.; vec2 g=floor(q*8.),f=fract(q*8.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); float d=length(o+h(g+o)-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } float r=length(q-vec2(0.,-.12)); float m=smoothstep(.0,.22,b-a); float bone=smoothstep(.24,.17,r)*(1.-.8*smoothstep(.12,.07,r)); return max(m*.6*smoothstep(.26,.36,r),bone*1.3); }
      void main(){ float r=length(p-vec2(0.,-.12)), R=length(p), H=hgt(p), e=.012; vec2 g=vec2(hgt(p+vec2(e,0.))-H,hgt(p+vec2(0.,e))-H)/e; vec3 N=normalize(vec3(-g.x*.22,1.,-g.y*.22)); float bone=smoothstep(.24,.17,r); vec3 c=mix(vec3(.045,.001,.003),vec3(.13,.004,.006),H*1.3)*(.75+.5*sin(p.x*5.+p.y*7.)*sin(p.y*4.)); c=mix(c,mix(vec3(.07,.003,.004),vec3(.3,.12,.075),smoothstep(.1,.16,r)),bone*.8); c*=1.-.75*smoothstep(.8,1.,R); float s=pow(max(0.,dot(N,normalize(vec3(.25,.9,.35)))),60.); gl_FragColor=vec4(c*(.55+.5*N.y)+vec3(1.1,.8,.65)*s*.5,uO); }` })); if (cg_) { m.position.set(b.d.c[0], head ? -.0352 : .0745, b.d.c[1]); if (head) m.scale.y = -1; } else { m.position.set(0, py, 0); m.scale.setScalar(rad / .128); if (head) m.rotation.x = Math.PI; } m.frustumCulled = false; m.renderOrder = b.mesh.renderOrder; m.visible = false; b.bones[head ? 'head' : 'neck'].add(m); return m; }
  const hW = new T.Vector3(), hQ = new T.Quaternion(), dv = new T.Vector3(), UP_ = new T.Vector3(0, 1, 0);
  // vuelo de la cabeza en unidades de cuerpo: posición del centro y giro respecto a como estaba en el momento del tajo
  function simHead({ cx, ez = .3, hd = 1, ground, g = .56, free, R = .15 }) {
    const e = new T.Vector3(cx, 0, ez).normalize(), ax_ = new T.Vector3().crossVectors(UP_, e), com = .145 * hd, piv = new T.Vector3().copy(e).multiplyScalar(.06).add(new T.Vector3(0, -.03, 0)), arm_ = new T.Vector3(0, com, 0).sub(piv), D_ = 1 / 90, n = 450, P = new Float32Array(n * 3), Q_ = new Float32Array(n * 4), hits = [];
    const F0 = .1, F1 = .66, t0 = .03, t1 = .25, phi = (a) => (a < t0 ? F0 * a / t0 : F0 + (F1 - F0) * Math.pow((a - t0) / (t1 - t0), 1.6)), p = new T.Vector3(), q_ = new T.Quaternion(), v = new T.Vector3(), w = new T.Vector3(), c = new T.Vector3(), nn = new T.Vector3(), vt = new T.Vector3(), dq = new T.Quaternion(); let fr = !!free, last = -1;
    if (free) { p.set(0, com, 0); v.copy(free.v); w.copy(free.w); }
    for (let i = 0; i < n; i++) { const a = i * D_;
      if (!fr) { const f = phi(a); q_.setFromAxisAngle(ax_, f); p.copy(arm_).applyQuaternion(q_).add(piv).addScaledVector(e, .035 * Math.min(1, a / t1)); if (a >= t1) { fr = true; const wv = (F1 - F0) * 1.6 / (t1 - t0) * .8; w.copy(ax_).multiplyScalar(wv).add(new T.Vector3(0, cx * 1.1, 0)); v.crossVectors(ax_, c.copy(p).sub(piv)).multiplyScalar(wv * .75); v.y += .3; v.addScaledVector(e, .1); } }
      else { v.y -= g * D_; p.addScaledVector(v, D_); dq.set(w.x * D_ / 2, w.y * D_ / 2, w.z * D_ / 2, 1).normalize(); q_.premultiply(dq).normalize();
        const hit = (pen, rest, fric) => { p.addScaledVector(nn, pen); const vn = v.dot(nn); if (vn >= 0) return; v.addScaledVector(nn, -(1 + rest) * vn); vt.copy(nn).multiplyScalar(-R).applyAxisAngle(UP_, 0); c.crossVectors(w, vt).add(v); c.addScaledVector(nn, -c.dot(nn)).multiplyScalar(-fric); v.add(c); w.add(vt.cross(c).multiplyScalar(2.5 / (R * R) * .5)); if (vn < -.12 && a - last > .15) { hits.push([a, -vn, rest]); last = a; } };
        if (!free) { c.set(Math.max(-.24, Math.min(.24, p.x)), -.15 - Math.abs(p.x) * .1, 0); nn.copy(p).sub(c); const d = nn.length(); nn.divideScalar(d || 1); if (d < R + .075 && a > t1 + .05) hit(R + .075 - d, .28, .3); }
        if (p.y - R < ground) { nn.set(0, 1, 0); hit(ground - p.y + R, .3, .35); if (Math.abs(v.y) < .05) { v.multiplyScalar(.985); w.multiplyScalar(.98); } } }
      P.set([p.x, p.y, p.z], i * 3); Q_.set([q_.x, q_.y, q_.z, q_.w], i * 4); }
    return { P, Q: Q_, n, com, hits };
  }
  const hA = new T.Quaternion(), hB = new T.Quaternion(), hp_ = new T.Vector3();
  function headTo(b, f, a, W0, Q0, sc) { const x = Math.min(f.n - 1.001, a * 90), i = Math.floor(x), k = x - i, P = f.P, H = b.bones.head; hA.fromArray(f.Q, i * 4).slerp(hB.fromArray(f.Q, i * 4 + 4), k).multiply(Q0); hp_.set(P[i * 3] + (P[i * 3 + 3] - P[i * 3]) * k, P[i * 3 + 1] + (P[i * 3 + 4] - P[i * 3 + 1]) * k, P[i * 3 + 2] + (P[i * 3 + 5] - P[i * 3 + 2]) * k).multiplyScalar(sc).add(W0).sub(dv.set(0, f.com * sc, 0).applyQuaternion(hA)); hp_.add(dv.set(0, f.com * sc, 0).applyQuaternion(Q0)).sub(dv.set(0, f.com * sc, 0));
    b.bones.neck.worldToLocal(hp_); H.position.copy(hp_); b.bones.neck.getWorldQuaternion(hB); H.quaternion.copy(hB.invert().multiply(hA)); H.updateMatrixWorld(true); }
  // tendones: hilos que se estiran entre los dos lados del corte, adelgazan y se parten
  const sin_ = (() => { const K = 9, S = 12, C = 6, P = new Float32Array(K * (S + 1) * C * 3), N = new Float32Array(P.length), I = []; for (let k = 0; k < K; k++) for (let i = 0; i < S; i++) for (let c = 0; c < C; c++) { const o = (k * (S + 1) + i) * C, a = o + c, b_ = o + (c + 1) % C; I.push(a, b_, a + C, b_, b_ + C, a + C); }
    const ge = new T.BufferGeometry(), pa = new T.BufferAttribute(P, 3), na = new T.BufferAttribute(N, 3); ge.setAttribute('position', pa); ge.setAttribute('normal', na); ge.setIndex(I); const m = new T.Mesh(ge, new T.MeshStandardMaterial({ color: 0x4a0408, roughness: .38, metalness: 0, fog: false, side: T.DoubleSide })); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; scene.add(m);
    const A = new T.Vector3(), B = new T.Vector3(), c0 = new T.Vector3(), d = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3();
    return { m, set(b, a, r, y0, y1, Ls) { const sc = b.sc; m.visible = true; let any = false; for (let k = 0; k < K; k++) { const an = k / K * 6.283 + rnd(k + 4) * .5, rr = r * (.35 + .6 * rnd(k + 17)), x = Math.cos(an) * rr, z = Math.sin(an) * rr; b.bones.neck.localToWorld(A.set(x, y0, z)); b.bones.head.localToWorld(B.set(x, y1, z)); const L = A.distanceTo(B) / sc, br = Ls * (.55 + .9 * rnd(k + 31)), sn = Math.max(0, (L - br) / (Ls * .55)), th = sc * .0135 * (.7 + .6 * rnd(k + 8)) / Math.sqrt(1 + L * 16); if (sn < 1) any = true;
          d.subVectors(B, A).normalize(); u.set(.3, .2, 1).cross(d).normalize(); w.crossVectors(d, u);
          for (let i = 0; i <= S; i++) { const q0 = i / S; let q = q0, t_ = th * (1 + 1.6 * Math.pow(Math.abs(q0 - .5) * 2, 3)); if (sn > 0) { const h = q0 < .5 ? q0 / .5 : (1 - q0) / .5, l = .5 * Math.max(0, 1 - sn); q = q0 < .5 ? h * l : 1 - h * l; t_ *= (1 - h * .85) * Math.max(0, 1 - sn * .7); } c0.lerpVectors(A, B, q); c0.y -= Math.sin(q * 3.1416) * sc * .02 * Math.min(1, L * 6); c0.addScaledVector(u, Math.sin(q * 7 + k * 2 + a * 9) * sc * .004);
            for (let c = 0; c < C; c++) { const g_ = c / C * 6.283, o = ((k * (S + 1) + i) * C + c) * 3, cs = Math.cos(g_), si = Math.sin(g_); N[o] = u.x * cs + w.x * si; N[o + 1] = u.y * cs + w.y * si; N[o + 2] = u.z * cs + w.z * si; P[o] = c0.x + N[o] * t_; P[o + 1] = c0.y + N[o + 1] * t_; P[o + 2] = c0.z + N[o + 2] * t_; } } }
        m.visible = any; pa.needsUpdate = na.needsUpdate = true; } }; })();
  const bestia = boss[0] && { ...fur(boss[0]), key: 'bestia', caps: CAPS_BESTIA, sc: boss[0].sc, y0: GROUND - .5, z0: -100 }, miembros = bestia && makeMiembros({ T, scene, b: boss[0], geo, piel: boss[0].pielG, cabeza, stump, GROUND });
  const api = { giants, miembros, sky, kit, wet, casas: makeCasas(T, casas, GROUND),
  // ---- la Bestia ----
  beast: bestia,
  beastPose(p, { pos, jaw, eye, w, nod, sight, cut, yaw = 0, pitch = 0, roll = 0, ladeo = 0 }) {
    const b = boss[0]; b.root.visible = true; b.pose(p); b.root.position.copy(pos); b.root.rotation.set(pitch, yaw, roll, 'YXZ'); b.pivot.rotation.set(0, 0, 0); const H = b.bones.head; H.position.set(0, b.hy, 0); b.look(eye, w, nod); if (ladeo) H.rotateZ(ladeo); b.jaw.rotation.x = -.13 + jaw * 1.02; b.eyes.visible = sight; b.cutM = b.cutM || stump(b); b.cutM.visible = !!cut; b.bl.value = cut ? Math.min(.3, cut * .5) : 0;
    if (b.st2) b.st2.visible = !!cut; if (cut) { b.root.updateMatrixWorld(true); H.getWorldPosition(hW); H.getWorldQuaternion(hQ); const G_ = (GROUND - .5 - hW.y) / b.sc; if (!b.fly) { b.fly = simHead({ hd: H.scale.x, ground: G_ + .02, R: .16, g: .62, free: { v: new T.Vector3(.05, .05, .2), w: new T.Vector3(1.15, .25, -.35) } }); b.st2 = stump(b, .115, -.03, 1); } headTo(b, b.fly, cut, hW, hQ, b.sc); }
    b.root.updateMatrixWorld(true);
  },
  beastFur(k) { VI.value = k; },
  beastGlow(k) { boss[0].eyes.scale.setScalar(1); boss[0].eyes.material.uniforms.uG.value = k; boss[0].eyes.material.depthTest = !k; },
  beastDim(k) { const b = boss[0]; [...b.mats, ...b.shellM].forEach((m) => { if (!m.c0) { m.c0 = m.color.clone(); m.e0 = m.emissive.clone(); } m.color.copy(m.c0).multiplyScalar(k); m.emissive.copy(m.e0).multiplyScalar(k); m.envMapIntensity = k; }); b.shell.forEach((u) => { u.uDm.value = k; }); },
  beastFade(o) { boss[0].mats.forEach((m) => { m.opacity = o; }); boss[0].shell.forEach((u) => { u.uO.value = o; }); if (o < 1 && boss[0].cutM) boss[0].cutM.visible = o > .5; if (o <= .01) boss[0].root.visible = false; },
  beastPoint(n, x, y, z, o) { return boss[0].bones[n].localToWorld(o.set(x, y, z)); },
  beastCut(i, f0, f1, y0, y1) { boss[0].cuts[i].set(f0, f1, y0, y1); }, NCUT,
  beastHide() { boss[0].root.visible = false; },
  // punto real de la superficie: el vértice más cercano a (x,y,z) en reposo, ya deformado
  beastSkin(x, y, z, o) { const b = boss[0], P = geo.attributes.position, key = [x, y, z].join(); b.near = b.near || {}; let i = b.near[key]; if (i === undefined) { let m = 9; for (let k = 0; k < P.count; k++) { const d = Math.hypot(P.getX(k) - x, P.getY(k) - y, P.getZ(k) - z); if (d < m) { m = d; i = k; } } b.near[key] = i; } b.mesh.skeleton.update(); b.mesh.getVertexPosition(i, o); return b.mesh.localToWorld(o); },
  dart(a, b) { dart.visible = cord.visible = true; dart.position.copy(a); dart.lookAt(b); dart.rotateX(Math.PI); cord.position.copy(a); cord.lookAt(b); cord.scale.set(1, 1, a.distanceTo(b)); }, dartOff() { dart.visible = cord.visible = false; },
  swat(b, k) { b.bite = k > 0 && k < 1 ? .5 * Math.sin(k * Math.PI) : 0; if (k <= 0 || k >= 1) return; const e = (x) => x * x * (3 - 2 * x), up = e(Math.min(1, k / .42)), go = e(Math.max(0, Math.min(1, (k - .42) / .3))), back = e(Math.max(0, (k - .78) / .22)), t = b.tmp || (b.tmp = new Float32Array(b.buf.length)); mixPose(POSE.swatA, POSE.swatB, go, t); mixPose(b.buf, t, up * (1 - back), b.buf); b.pose(b.buf); },
  // titán abatido: la cabeza resbala, el cuerpo se arrodilla y todo se evapora (a = segundos desde el tajo)
  // decapitación con peso: la hoja muerde y arrastra la cabeza, el cuello hace de bisagra, se suelta con la inercia del tajo
  // y a partir de ahí es un sólido rígido (precalculado) que rebota en los hombros y en el suelo; el cuerpo recibe el tirón,
  // se queda sin tono, dobla las rodillas y se desploma
  slain(b, a) {
    const H = b.bones.head, N = b.bones.neck; H.position.set(0, b.hy, 0); b.pivot.rotation.set(0, 0, 0); b.root.quaternion.identity(); b.bl.value = 0; if (a < 0) { b.carne ? (b.st.uEv.value = 0, b.st.uNape.value = 0, b.nape && b.nape.off(), b.mesh.geometry = b.G_.base) : b.mats.forEach((m) => { m.opacity = 1; }); b.root.visible = true; if (!b.big && b.v < 1 || b.v > 3) b.eyes.visible = true; if (b.caps) b.caps.forEach((m) => { m.visible = false; }); return; }
    b.root.visible = a < 3.7; if (!b.root.visible) { b.nape && b.nape.off(); return; } b.eyes.visible = false; b.bl.value = Math.min(1, a * .75); const dec = !b.carne || b.dec; if (b.carne && dec) b.mesh.geometry = b.G_.cut; if (b.carne) b.st.uJaw.value = .12 + .4 * Math.exp(-a * 1.6); if (!dec && !b.nape) b.nape = b.kit.nape(b); if (!dec) b.caps = b.caps || []; if (!b.caps) b.caps = b.carne ? [stump(b, 0, 0, 0), stump(b, 0, 0, 1)] : [stump(b, .07, .083, 0), stump(b, .062, -.026, 1)];
    b.root.updateMatrixWorld(true); H.getWorldPosition(hW); H.getWorldQuaternion(hQ); const cx = b.cx || 1, sc = b.sc, im = Math.exp(-4.2 * a) * Math.sin(12 * a), sg = (x, y) => Math.max(0, Math.min(1, x / y)), sm = (x) => x * x * (3 - 2 * x), p = b.buf;
    if (!b.fly) b.fly = simHead({ cx, ez: b.id % 3 === 1 ? -.25 : .4, hd: H.scale.x, ground: -1.5 });
    mixPose(p, POSE.limp, sm(sg(a - .1, .55)), p); mixPose(p, POSE.kneel, Math.pow(sg(a - .5, .7), 1.6), p); p[9] += cx * .62 * im; p[10] -= cx * .34 * im; p[7] -= cx * .2 * im; p[8] += .16 * im; p[4] -= cx * .1 * im; b.pose(p);
    const ini = b.prisa ?? 1.1, T_ = sg(a - ini, 1), th = 1.5 * Math.pow(T_, 2.4) - (T_ === 1 ? .07 * Math.abs(Math.sin((a - ini - 1) * 9)) * Math.exp(-(a - ini - 1) * 6) : 0), s_ = b.cae ?? (b.id % 3 === 0 ? .25 : .9); b.root.quaternion.setFromAxisAngle(dv.set(Math.sqrt(1 - s_ * s_), 0, -cx * s_), th); b.root.position.x += cx * .02 * sc * sm(sg(a, .25));
    if (!dec) b.nape.chunk0(b);
    b.root.updateMatrixWorld(true); if (dec) headTo(b, b.fly, a, hW, hQ, sc); else { const lo = sm(sg(a - .06, .6)), sw = Math.exp(-a * 3) * Math.sin(a * 9); H.quaternion.multiply(tilt.setFromAxisAngle(dv.set(1, 0, 0), .62 * lo + .12 * sw)).multiply(tilt.setFromAxisAngle(dv.set(0, 0, 1), -cx * (.5 * lo + .2 * sw))); H.updateMatrixWorld(true); b.nape.fly(b, a, cx); }
    const o = 1 - sm(sg(a - 2.5, 1.1)); b.carne ? (b.st.uEv.value = 1 - o) : b.mats.forEach((m) => { m.opacity = o; }); b.caps.forEach((m) => { m.visible = a > .02 && (!b.carne || o > .45); m.material.uniforms.uO.value = o; });
  },
  stumpAt(b, o, d) { const N = b.bones.neck; if (b.carne && !b.dec) { N.localToWorld(o.set(0, .022, -.055)); if (d) d.set(0, .45, -.9).normalize().applyQuaternion(N.getWorldQuaternion(tilt)); return o; } N.localToWorld(o.set(0, .09, 0)); if (d) d.set(0, 1, 0).applyQuaternion(N.getWorldQuaternion(tilt)); return o; },
  headAt(b, o) { return b.bones.head.localToWorld(o.set(0, .14, 0)); },
  sinew(b, a, r, y0, y1, L) { sin_.set(b, a, r, y0, y1, L); }, sinewOff() { sin_.m.visible = false; },
  hitY(b) { return b.fly ? b.fly.hits : []; }, march(t, bar, eye) {      // un paso por compás, con el peso cayendo en el pulso
    giants.forEach((b) => { const p = t / bar + b.ph + (b.id % 3) * .04, i = Math.floor(p), f = p - i, k = f < .62 ? 0 : (f - .62) / .38, e = k * k * (3 - 2 * k), A = i % 2 ? POSE.walkL : POSE.walkR, Z = i % 2 ? POSE.walkR : POSE.walkL;
      mixPose(A, Z, e, b.buf); b.buf[5] += b.lean; b.buf[8] += b.lean * .6;
      // cada uno anda a su manera: brazos tendidos, desbocado, uno que intenta cazar algo al vuelo, y los que solo cuelgan
      { const g_ = (b.id * 7 + 2) % 5, s_ = Math.sin(t * 1.9 + b.id * 1.7), c_ = Math.cos(t * 1.3 + b.id * 2.3), P_ = g_ === 0 ? [.34, -.18 + s_ * .12, .92, .06, .16 + c_ * .2, 1, -.40, .02 - s_ * .14, .9, -.02, .3 - c_ * .2, 1] : g_ === 1 ? [.6, -.55, -.62, .5, -.35, -.8 + s_ * .3, -.62, -.5, -.62, -.5, -.3, -.8 - s_ * .3] : g_ === 2 ? [.35, -.9, .2, .1, -.8, .5, -.4, .72 + s_ * .1, .5, -.05, .75 + c_ * .15, .65] : g_ === 3 ? [.92, -.2 + s_ * .15, .3, .55, .2, .8, -.92, -.25 - s_ * .15, .3, -.5, .3, .8] : null;
        if (P_) for (let i_ = 0; i_ < 12; i_++) b.buf[11 + i_] += (P_[i_] - b.buf[11 + i_]) * .88; b.buf[4] += s_ * .05; b.buf[10] += c_ * .10; b.buf[9] += s_ * .16; if (g_ === 1) b.buf[2] += .2; b.gesto = (g_ - 2) * .13 + c_ * .06; }
      b.pose(b.buf); b.root.position.x = b.x; b.root.quaternion.identity(); b.root.position.z = b.z0 + Math.min(14, t * .35); b.root.position.y = GROUND - .4 + Math.sin(e * Math.PI) * .7; eye ? b.look(eye, .55, .05) : b.look(far, .15, .12); if (b.carne) b.bones.head.rotateZ(b.gesto || 0); if (b.carne) { b.st.uJaw.value = .05 + .05 * Math.sin(t * 1.3 + b.id * 2) + (b.bite || 0); if (eye) { const h = b.bones.head.worldToLocal(dv.copy(eye)); h.y -= b.d.h.eyes[0][1] - 1.58; h.z -= b.d.h.eyes[0][2]; const m = Math.max(.3, h.z / Math.max(1e-3, h.length())), c_ = (x) => Math.max(-1.3, Math.min(1.3, x)); b.st.uLook.value.set(c_(h.x / h.length() / m * 1.4), c_(h.y / h.length() / m * 1.4)); } else b.st.uLook.value.set(Math.sin(t * .4 + b.id) * .4, .15); } });
  } };
  if (boss[0]) { const b = boss[0]; b.pose(POSE.slam); b.root.position.set(0, 0, 0); b.root.updateMatrixWorld(true); api.handOff = b.bones.haR.localToWorld(new T.Vector3(-.12, 0, 0)); b.root.visible = false; }
  return api;
}

// cables con gancho: un cilindro finísimo estirado entre la cadera y el anclaje
export function makeCables(T, scene, n) {
  const g = new T.CylinderGeometry(1, 1, 1, 6, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, .5);
  const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0xcfd4dc, metalness: .8, roughness: .3, emissive: 0xffc890, emissiveIntensity: .1 }), n);
  const hg = new T.ConeGeometry(.035, .2, 8); hg.rotateX(Math.PI / 2); const h = new T.InstancedMesh(hg, new T.MeshStandardMaterial({ color: 0x9aa0ab, metalness: .9, roughness: .3 }), n);
  [m, h].forEach((x) => { x.frustumCulled = false; scene.add(x); });
  const M = new T.Matrix4(), Q = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), d = new T.Vector3(), S = new T.Vector3(), e = new T.Vector3(), O = new T.Matrix4().makeScale(0, 0, 0);
  return { set(i, a, b, k, r = .011) {
    if (k <= .001) { m.setMatrixAt(i, O); h.setMatrixAt(i, O); return; }
    d.subVectors(b, a); const L = d.length() * k; d.normalize(); Q.setFromUnitVectors(Z, d); m.setMatrixAt(i, M.compose(a, Q, S.set(r, r, L))); h.setMatrixAt(i, M.compose(e.copy(a).addScaledVector(d, L), Q, S.set(1, 1, 1)));
  }, flush() { m.instanceMatrix.needsUpdate = h.instanceMatrix.needsUpdate = true; } };
}

// chorros de gas: bocanadas colocadas en el recorrido que ya ha hecho cada uno
export function makeGas(T, scene, n, U) {
  const g = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(n * 3), 3), a = new T.BufferAttribute(new Float32Array(n * 2), 2); [p, a].forEach((x) => x.setUsage(T.DynamicDrawUsage)); g.setAttribute('position', p); g.setAttribute('k', a);
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uP: U.px }, vertexShader: 'attribute vec2 k; uniform float uP; varying float vA; void main(){ vA=k.y*(1.-k.x)*(1.-k.x); vec4 v=viewMatrix*vec4(position,1.); gl_PointSize=min(420.,uP*(.24+k.x*1.25)/max(.5,-v.z)); vA*=smoothstep(.8,2.4,-v.z); gl_Position=k.y<=0.?vec4(2.,2.,2.,1.):projectionMatrix*v; }',
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.,.9,.8,smoothstep(1.,.1,d)*vA*.55); }' })); m.frustumCulled = false; m.renderOrder = 18; scene.add(m);
  return { p: p.array, a: a.array, flush() { p.needsUpdate = a.needsUpdate = true; } };
}

// rayos amarillos: quebradas que se redibujan veinte veces por segundo
export function makeBolts(T, scene, n, S = 15) {
  const g = new T.BufferGeometry(), P = new Float32Array(n * S * 6), A = new Float32Array(n * S * 2), E = new Float32Array(n * S * 2), I = [];
  for (let b = 0; b < n; b++) for (let i = 0; i < S; i++) { const o = (b * S + i) * 2; E[o] = 1; E[o + 1] = -1; if (i < S - 1) I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const at = new T.BufferAttribute(P, 3), aa = new T.BufferAttribute(A, 1); g.setAttribute('position', at); g.setAttribute('a', aa); g.setAttribute('e', new T.BufferAttribute(E, 1)); g.setIndex(I);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'attribute float a,e; varying float vA,vE; void main(){ vA=a; vE=e; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float vA,vE; void main(){ float w=max(1e-4,1.-abs(vE)); gl_FragColor=vec4((vec3(1.,.72,.16)*pow(w,1.4)*1.5+vec3(1.,.97,.8)*pow(w,7.)*6.)*vA,1.); }' })); m.frustumCulled = false; m.renderOrder = 26; scene.add(m);
  const d = new T.Vector3(), c = new T.Vector3(), s = new T.Vector3(), p = new T.Vector3(), R = new Float32Array(S * 3);
  return { m, set(b, a, z, k, seed, cam, w = .16) {
    const L = a.distanceTo(z); for (let i = 0; i < S; i++) { const f = i / (S - 1), j = Math.sin(f * Math.PI) * L * .11 + L * .02 * (i && i < S - 1 ? 1 : 0); for (let q = 0; q < 3; q++) R[i * 3 + q] = (rnd(seed * 3.7 + b * 17 + i * 5 + q * 31) - .5) * 2 * j; }
    d.subVectors(z, a).normalize();
    for (let i = 0; i < S; i++) { const f = i / (S - 1); p.lerpVectors(a, z, f); p.x += R[i * 3]; p.y += R[i * 3 + 1]; p.z += R[i * 3 + 2]; c.subVectors(cam, p); s.crossVectors(d, c).normalize().multiplyScalar(w * (1 - f * .75)); const o = b * S + i; P.set([p.x + s.x, p.y + s.y, p.z + s.z, p.x - s.x, p.y - s.y, p.z - s.z], o * 6); A[o * 2] = A[o * 2 + 1] = k * (1 - f * .5); }
  }, flush() { at.needsUpdate = aa.needsUpdate = true; } };
}

// equipo de maniobras: vainas, bombonas, carrete y capa
export function gearGeometry(T) {
  const L = [], add = (g, x, y, z, rx = 0, rz = 0) => { const n = g.index ? g.toNonIndexed() : g; n.rotateX(rx); n.rotateZ(rz); n.translate(x, y, z); L.push(n); };
  [-1, 1].forEach((s) => {
    add(new T.RoundedBoxGeometry(.065, .135, .62, 2, .012), s * .262, -.09, -.1, -.5, 0);
    for (let i = 0; i < 4; i++) add(new T.BoxGeometry(.072, .012, .52), s * .262, -.045 - i * .032, -.085 - i * .017, -.5, 0);
    add(new T.CylinderGeometry(.048, .048, .5, 18), s * .262, .055, -.06, Math.PI / 2 - .5, 0); add(new T.SphereGeometry(.048, 14, 10), s * .262, .055 + .12, -.06 + .22, 0, 0);
    add(new T.CylinderGeometry(.02, .032, .1, 12), s * .262, -.075, -.3, Math.PI / 2 - .5, 0);
    add(new T.CylinderGeometry(.05, .05, .05, 16), s * .2, .05, .02, 0, Math.PI / 2);
  });
  add(new T.CylinderGeometry(.085, .085, .2, 24), 0, .06, -.17, 0, Math.PI / 2); add(new T.RoundedBoxGeometry(.24, .1, .1, 2, .02), 0, .02, -.14); add(new T.CylinderGeometry(.03, .05, .13, 14), 0, .0, -.27, Math.PI / 2);
  return T.mergeGeometries(L.map((g) => { ['uv2', 'uv1'].forEach((k) => g.deleteAttribute(k)); return g; }));
}
export function capeMaterial(T, map, uT) {
  const wind = { value: .2 }, m = new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: .85 });
  m.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.uniforms.uW = wind;
    s.vertexShader = `uniform float uT,uW;
      vec3 cp(vec2 q){ float v=1.-q.y, x=(q.x-.5); float w=mix(.44,.86+uW*.12,v); float th=v*(.16+uW*.42); float rp=(sin(v*7.-uT*(6.+uW*9.)+x*3.)*.05+sin(x*9.+v*4.-uT*(4.+uW*7.))*.035)*v*(.35+uW*1.7);
        return vec3(x*w, -v*.92*cos(th), -.02-v*.92*sin(th)+rp+x*x*.5*(1.-v*.6)); }\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 c0=cp(uv), cx=cp(uv+vec2(.02,0.))-c0, cy=cp(uv+vec2(0.,.02))-c0; vec3 objectNormal=normalize(cross(cx,cy));')
      .replace('#include <begin_vertex>', 'vec3 transformed=c0;'); };
  return { m, wind };
}
export const capeTexture = (col) => cv(512, 512, (g) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512); const v = g.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, 'rgba(0,0,0,.05)'); v.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = v; g.fillRect(0, 0, 512, 512);
  g.translate(256, 235); g.strokeStyle = g.fillStyle = '#efe6d2'; g.lineWidth = 13; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-112, -112); g.lineTo(112, -112); g.lineTo(112, 25); g.quadraticCurveTo(105, 100, 0, 145); g.quadraticCurveTo(-105, 100, -112, 25); g.closePath(); g.stroke();   // escudo con balón
  g.beginPath(); g.arc(0, -4, 68, 0, 7); g.fill(); g.fillStyle = col; const pent = (x, y, r, a) => { g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(x + Math.cos(a + i * 1.2566) * r, y + Math.sin(a + i * 1.2566) * r); g.fill(); }; pent(0, -4, 25, -1.57); for (let i = 0; i < 5; i++) { const a = -1.57 + i * 1.2566; pent(Math.cos(a) * 60, -4 + Math.sin(a) * 60, 17, a + Math.PI); g.strokeStyle = col; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(a) * 22, -4 + Math.sin(a) * 22); g.lineTo(Math.cos(a) * 46, -4 + Math.sin(a) * 46); g.stroke(); }
});

// cuchillas: una por mano, desmontables a tramos como un cúter
export function bladeGeometry(T) {
  const sh = new T.Shape(); sh.moveTo(-.024, 0); sh.lineTo(.03, 0); sh.lineTo(.03, 1.02); sh.lineTo(-.024, 1.16); sh.closePath();
  const bl = new T.ExtrudeGeometry(sh, { depth: .008, bevelEnabled: true, bevelThickness: .004, bevelSize: .007, bevelSegments: 1 }); bl.rotateX(Math.PI / 2); bl.scale(1, -1, 1); bl.rotateX(Math.PI); bl.translate(0, .004, .12);
  const L = [bl.index ? bl.toNonIndexed() : bl]; const add = (g, y, z, rx = 0) => { const n = g.index ? g.toNonIndexed() : g; n.rotateX(rx); n.translate(0, y, z); L.push(n); };
  add(new T.BoxGeometry(.07, .05, .06), 0, .1); add(new T.CylinderGeometry(.02, .022, .2, 10), 0, 0, Math.PI / 2); add(new T.BoxGeometry(.025, .09, .03), -.045, .07);
  L.forEach((g) => { Object.keys(g.attributes).forEach((k) => { if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); }); }); const G = T.mergeGeometries(L);
  if (!G.attributes.normal) G.computeVertexNormals(); return G;
}

// remolino de aire alrededor del que gira
export function makeSwirl(T, scene, uT) {
  const u = { uA: { value: 0 }, uT }, m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uA,uT; varying vec2 p; void main(){ float r=length(p), a=atan(p.y,p.x)/6.28318; float s=0.; for(int i=0;i<4;i++){ float fi=float(i), R=.3+fi*.18; float t=fract(a+uT*(3.4-fi*.5)+fi*.37); float w=.008+.03*t*t; s+=exp(-(r-R-t*.06)*(r-R-t*.06)/(w*w))*t*t*(1.-fi*.17); } float e=1.-smoothstep(.8,1.,r); gl_FragColor=vec4((vec3(.3,.7,1.)*s+vec3(.9,.97,1.)*s*s)*uA*e,1.); }` }));
  m.renderOrder = 24; m.frustumCulled = false; m.visible = false; scene.add(m); return { m, a: u.uA };
}
