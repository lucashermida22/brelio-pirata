// La cabeza viva de la Bestia (tools/bestia_cabeza.py): malla fina con color, oclusión, pelaje y tipo de superficie por vértice.
const URL_ = new URL('./assets/bestia-cabeza.pack', import.meta.url).href; let data = null;
export const cargaCabeza = () => (data = data || (async () => {
  const r = await fetch(URL_); if (!r.ok) throw new Error('cabeza ' + r.status); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); let o = 4 + hl;
  const take = (C, k) => { const v = new C(b, o, k), n = k * C.BYTES_PER_ELEMENT; o += n + (4 - n % 4) % 4; return v; };
  return h.parts.map(({ n, ni, lo, hi }) => { const I = take(Uint32Array, ni), P = take(Uint16Array, n * 3), N = take(Int8Array, n * 4), C = take(Uint8Array, n * 4), M = take(Uint8Array, n * 2), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = lo[i % 3] + P[i] / 65535 * (hi[i % 3] - lo[i % 3]); return { I, p, N, C, M, n }; });
})().catch((e) => { data = null; throw e; }));

const RUIDO = 'float ch(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5); } float cn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }\n';
// cráneo (hijo del hueso de la cabeza), mandíbula (gira en su bisagra) y las mallas que llevan pelo
export async function makeCabeza(T, U, uBl) {
  const D = await cargaCabeza(), u = { uDmC: { value: 1 }, uBl, uTc: U.time, uOj: { value: 0 } }, uCu = { value: 0 };
  const geo = D.map((d) => { const g = new T.BufferGeometry(), col = new Float32Array(d.n * 3), fur = new Float32Array(d.n), mt = new Float32Array(d.n), ao = new Float32Array(d.n); for (let i = 0; i < d.n; i++) { for (let c = 0; c < 3; c++) col[i * 3 + c] = (d.C[i * 4 + c] / 255) ** 2; ao[i] = (d.C[i * 4 + 3] / 255) ** 2; fur[i] = d.M[i * 2] / 255; mt[i] = d.M[i * 2 + 1] / 255 * 4; }
    g.setAttribute('position', new T.BufferAttribute(d.p, 3)); g.setAttribute('normal', new T.Int8BufferAttribute(d.N, 4, true)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('fur', new T.BufferAttribute(fur, 1)); g.setAttribute('mt', new T.BufferAttribute(mt, 1)); g.setAttribute('oc', new T.BufferAttribute(ao, 1)); g.setIndex(new T.BufferAttribute(d.I, 1)); return g; });
  // cu: 1 = le falta el cuerno izquierdo; uOj: 1 = sin ojos
  const hazMat = (cu) => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, fog: false, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, { uCu: cu });
    s.vertexShader = 'attribute float mt,oc; varying float vM,vO; varying vec3 vB,vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB=position; vM=mt; vO=oc; vQ=color;');
    s.fragmentShader = 'uniform float uBl,uTc,uOj,uCu; varying float vM,vO; varying vec3 vB,vQ;\n' + RUIDO + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wet=smoothstep(.3,1.,vM)*step(vM,1.5), hornK=step(1.5,vM)*step(vM,3.), eyeK=step(3.,vM); if(uCu>.5&&hornK>.5&&vB.x>.058) discard; vec3 bq=vB*vec3(210.,150.,210.); float micro=0.;
        if(eyeK>.5){ vec3 q=vQ*2.-1.; float r=length(q.xy), a=atan(q.y,q.x); vec3 ir=vec3(.95,.36,.02)*(.35+1.1*cn(vec3(a*8.,r*5.,2.)))*(1.15-r*1.2); ir=mix(ir,vec3(.02,.008,.004),smoothstep(.44,.56,r)); float pu=r-.15; ir=mix(vec3(.001),ir,smoothstep(-.01,.03,pu)); vec3 bl=vec3(.38,.25,.17)*(1.-.7*smoothstep(.55,.95,r)); bl=mix(bl,vec3(.35,.05,.03),smoothstep(.55,.75,cn(vec3(q.xy*9.,4.)))*.6); diffuseColor.rgb=mix(mix(ir,bl,smoothstep(.54,.60,r)),vec3(.075,.003,.005)*(.5+cn(vec3(q.xy*7.,1.))),uOj); }
        else { micro=hornK>.5?cn(vB*vec3(70.,70.,70.))*.6+cn(vB*240.)*.4:mix(cn(vec3(vB.x*420.,vB.y*420.,vB.z*70.)),cn(vB*330.),wet); diffuseColor.rgb*=mix(.62,1.28,micro); float dirt=smoothstep(.55,.15,vO); diffuseColor.rgb*=mix(vec3(1.),vec3(.35,.24,.2),dirt*.8);
          float sang=smoothstep(.70,.80,cn(vB*vec3(26.,9.,26.))+.24*smoothstep(-.03,-.075,vB.y))*smoothstep(.06,.16,vB.z)*(1.-hornK); { vec2 e1=vec2(abs(vB.x)-.043,vB.y-.030), e2=vec2(abs(vB.x)-.080,vB.y-.073); float llora=max(smoothstep(.034,.012,length(e1*vec2(1.,e1.y<0.?.42:1.1))),smoothstep(.026,.009,length(e2*vec2(1.,e2.y<0.?.40:1.1)))); float tajo=smoothstep(.0075,.003,abs(vB.y-.050-vB.x*.16+(cn(vB*60.)-.5)*.006)); sang=max(sang,uOj*step(.05,vB.z)*max(llora*smoothstep(.2,.55,cn(vB*vec3(90.,14.,90.))+llora*.5),tajo)); } diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.004,.006),sang*.8); wet=max(wet,sang); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if(eyeK<.5){ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); float dx=dFdx(micro),dy=dFdy(micro); vec3 r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); vec3 gr=sign(dt)*(dx*r1+dy*r2); normal=normalize(abs(dt)*normal-gr*(hornK>.5?.30:.13)); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=eyeK>.5?.04:mix(mix(.82,.52,hornK),.14,wet);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vO; reflectedLight.directDiffuse*=.45+.55*vO; reflectedLight.indirectSpecular*=vO*vO; reflectedLight.directSpecular*=vO;')
      .replace('#include <opaque_fragment>', '{ float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.); outgoingLight+=(diffuseColor.rgb+.02)*vec3(1.,.42,.18)*pow(1.-nv,3.)*.9*vO*(1.-eyeK)*envMapIntensity; if(eyeK>.5) outgoingLight+=diffuseColor.rgb*.55*(1.-uOj)*envMapIntensity; }\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'cabeza-bestia'; return m; };
  const m = hazMat(uCu);
  // el cuerno que se puede perder, suelto
  const gc = new T.BufferGeometry(), g0 = geo[0], I0 = g0.index.array, mt0 = g0.attributes.mt, p0 = g0.attributes.position, IC = []; for (let i = 0; i < I0.length; i += 3) { const a = I0[i]; if (mt0.getX(a) > 1.8 && mt0.getX(a) < 2.2 && p0.getX(a) > .055) IC.push(a, I0[i + 1], I0[i + 2]); } Object.keys(g0.attributes).forEach((k) => gc.setAttribute(k, g0.attributes[k])); gc.setIndex(IC);
  const mk = (g, m_ = m) => { const o = new T.Mesh(g, m_); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
  return { craneo: mk(geo[0]), mandibula: mk(geo[1]), mat: m, geo, cuerno: mk(gc, hazMat({ value: 0 })), sinCuerno: uCu, sinOjos: u.uOj };
}
