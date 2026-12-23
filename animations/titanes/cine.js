// Lo que separa un render de una película: el cielo reflejado en todo, la piedra mojada con espejo de verdad y una lente
// con desenfoque de movimiento, profundidad de campo y destellos anamórficos. Mismas ideas que el motor de Selecciones, sobre three.
export function skyEnv(T, g, scene, sky, sunDir) {
  const s = new T.Scene(), k = new T.Mesh(sky.geometry, sky.material), P = new T.PMREMGenerator(g.renderer); s.add(k);
  const gr = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshBasicMaterial({ color: new T.Color(.055, .028, .02), side: T.DoubleSide })); gr.rotation.x = -Math.PI / 2; gr.position.y = -14; s.add(gr);
  const d = new T.Mesh(new T.SphereGeometry(16, 20, 12), new T.MeshBasicMaterial({ color: new T.Color(46, 22, 8) })); d.position.copy(sunDir).normalize().multiplyScalar(300); s.add(d);
  const fr = k.frustumCulled; const rt = P.fromScene(s, .012, .1, 1000); k.frustumCulled = fr; P.dispose(); gr.geometry.dispose(); d.geometry.dispose(); scene.environment = rt.texture; return rt;
}

// adarve mojado: charcos que reflejan la escena (cámara espejo a media resolución, con mipmaps para lo rugoso)
export function wetStone(T, g, scene, mat, { q, time }) {
  const on = !q.mob, rt = on ? new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }) : null, cam2 = new T.PerspectiveCamera(), M = new T.Matrix4(), u = { tR: { value: rt && rt.texture }, uM: { value: M }, uOn: { value: 0 }, uT: time }, sz = new T.Vector2();
  mat.roughness = 1; mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform mat4 uM; varying vec4 vR; varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 w_=modelMatrix*vec4(transformed,1.); vW=w_.xyz; vR=uM*w_;');
    s.fragmentShader = `uniform sampler2D tR; uniform float uOn,uT; varying vec4 vR; varying vec3 vW; float ph(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float pn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y); } float pud,damp; \n` + s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n { float a=pn(vW.xz*.34+3.)*.62+pn(vW.xz*1.1)*.28+pn(vW.xz*4.3)*.1; float l=dot(diffuseColor.rgb,vec3(.33)); a+=(.10-l)*.9; pud=smoothstep(.50,.60,a)*step(vW.y,.06)*step(-.06,vW.y); damp=smoothstep(.30,.56,a); diffuseColor.rgb*=mix(1.,.42,max(pud,damp*.75)); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(mix(.88,.42,damp),.05,pud);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec2 rp=vec2(pn(vW.xz*5.+uT*.9)-.5,pn(vW.zx*5.-uT*.8)-.5)*.035; normal=normalize(mix(normal,normalize(up+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz),pud)); }')
      .replace('#include <opaque_fragment>', `if(uOn>0.&&vR.w>0.){ vec3 V=normalize(vViewPosition); float nv=clamp(dot(normal,V),0.,1.), F=.03+.97*pow(1.-nv,5.); vec2 q=vR.xy/vR.w; vec3 nw=(vec4(normal,0.)*viewMatrix).xyz; q+=nw.xz*mix(.05,.10,pud); q=clamp(q,.002,.998);
        vec3 r=textureLod(tR,q,mix(4.2,.4,pud)).rgb; r=min(r,vec3(6.)); outgoingLight=mix(outgoingLight,r,clamp((mix(.34*damp,1.,pud))*(F*1.25+.10*pud),0.,.96)*uOn); }\n#include <opaque_fragment>`); };
  let listo = false; const clip = new T.Plane(new T.Vector3(0, 1, 0), 0), v4 = new T.Vector4(), vq = new T.Vector4(), hid = [], tg = new T.Vector3(), up = new T.Vector3(), z = new T.Vector3();
  return { dispose() { rt && rt.dispose(); },
    render(cam, keep, want) { u.uOn.value = 0; if (!on || !want) return; const R = g.renderer; if (!listo) { listo = true; return; }      // el primer fotograma aún no hay mapa de sombras
      R.getDrawingBufferSize(sz); const w = Math.max(64, sz.x >> 1), h = Math.max(64, sz.y >> 1); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; cam2.fov = cam.fov; cam2.aspect = cam.aspect; cam2.near = cam.near; cam2.far = cam.far; cam2.position.set(e[12], -e[13], e[14]); z.set(-e[8], -e[9], -e[10]); tg.set(e[12] + z.x, -(e[13] + z.y), e[14] + z.z); up.set(-e[4], e[5], -e[6]); cam2.up.copy(up); cam2.lookAt(tg); cam2.updateMatrixWorld(); cam2.updateProjectionMatrix();
      M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam2.projectionMatrix).multiply(cam2.matrixWorldInverse);
      // recorte oblicuo: nada de lo que hay bajo el adarve entra en el espejo
      const pl = clip.clone().applyMatrix4(cam2.matrixWorldInverse), p = cam2.projectionMatrix.elements; v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant - .02); vq.set((Math.sign(v4.x) + p[8]) / p[0], (Math.sign(v4.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); v4.multiplyScalar(2 / v4.dot(vq)); p[2] = v4.x; p[6] = v4.y; p[10] = v4.z + 1; p[14] = v4.w; cam2.projectionMatrixInverse.copy(cam2.projectionMatrix).invert();
      hid.length = 0; scene.children.forEach((o) => { if (o.visible && !keep.includes(o) && (o.isPoints || (o.material && (o.material.isShaderMaterial || o.userData.sinReflejo)) || o.userData.sinReflejo)) { hid.push(o); o.visible = false; } });
      const t = R.getRenderTarget(), au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.clear(); R.render(scene, cam2); R.setRenderTarget(t); R.shadowMap.autoUpdate = au; hid.forEach((o) => { o.visible = true; }); u.uOn.value = 1; } };
}

export function makeLens(T, g, q) {
  const P = T.PP; if (!g.composer || !P) return { set() {}, focus() {} }; const hi = !q.mob, U = { uIV: new T.Uniform(new T.Matrix4()), uPV: new T.Uniform(new T.Matrix4()), uMB: new T.Uniform(1), uF: new T.Uniform(10), uAp: new T.Uniform(0), uSt: new T.Uniform(.05), uJ: new T.Uniform(0), uInk: new T.Uniform(1), uImp: new T.Uniform(0), uIc: new T.Uniform(new T.Vector2(.5, .5)), uIs: new T.Uniform(0), uVin: new T.Uniform(0) };
  const frag = `uniform mat4 uIV,uPV; uniform float uMB,uF,uAp,uSt,uJ,uInk,uImp,uIs,uVin; uniform vec2 uIc;
    float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
    float h1(float x){ return fract(sin(x*91.7+uIs*17.13)*43758.5); }
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ign(i*7.3),ign((i+vec2(1,0))*7.3),f.x),mix(ign((i+vec2(0,1))*7.3),ign((i+vec2(1,1))*7.3),f.x),f.y); }
    // fotograma de impacto: papel, tinta en bruto, trama de plumilla y púas que entran desde los bordes
    vec3 impacto(vec2 uv,vec3 c,float ek){ float as=resolution.x/resolution.y; vec2 q=(uv-uIc)*vec2(as,1.); float r=length(q), a=atan(q.y,q.x), l=dot(min(c,vec3(4.)),vec3(.32,.5,.18)); l=l/(1.+l)+(n2(uv*vec2(as,1.)*90.)-.5)*.05;
      float ink=1.-smoothstep(.17,.185,l); float hz=smoothstep(.27,.17,l)*(1.-ink), u=(uv.x*as*.8+uv.y)*70.+n2(uv*14.)*1.5; ink=max(ink,step(1.-hz*.62,abs(fract(u)-.5)*2.)); ink=max(ink,smoothstep(.25,.5,ek));
      float sp=0.; for(int k=0;k<2;k++){ float N=k==0?46.:118., x=a/6.28318*N+uIs*.37, id=mod(floor(x),N), f=abs(fract(x)-.5)*2., ri=(k==0?.34:.24)+.62*h1(id+float(k)*50.), w=(r-ri)*(k==0?1.5:.8)*h1(id+9.); sp=max(sp,step(f,w)*step(.35,h1(id+3.))); }
      if(uImp<1.5) return mix(vec3(.93),vec3(0.),max(ink,sp)); if(uImp<2.5) return mix(vec3(0.),vec3(.95),max(ink*(.75+.25*step(.3,n2(uv*vec2(as,1.)*220.))),sp)); return mix(mix(vec3(.82,.015,.01),vec3(.95,.9,.85),smoothstep(.22,.02,r)*.0+step(r,.05+.05*h1(floor(a*9.)))),vec3(0.),max(ink,sp)); }
    float vz(float d){ return -getViewZ(d); }
    void mainImage(const in vec4 inputColor,const in vec2 uv,const in float depth,out vec4 outputColor){ vec3 c=inputColor.rgb; float j=ign(uv*resolution+uJ*17.3), lv=0., bl=0., ek=0.;
      if(uMB>0.){ vec4 w=uIV*vec4(vec3(uv,depth)*2.-1.,1.); w/=w.w; vec4 p=uPV*w; vec2 vel=(uv-(p.xy/p.w*.5+.5))*uMB; float l=length(vel*vec2(resolution.x/resolution.y,1.)); lv=l; if(p.w>0.&&l>.0012){ vel*=min(1.,.055/l); vec3 s=vec3(0.); for(int i=0;i<${hi ? 11 : 6};i++){ vec2 o=vel*((float(i)+j)/${hi ? '11.' : '6.'}-.5); s+=min(texture2D(inputBuffer,uv+o).rgb,vec3(14.)); } c=s/${hi ? '11.' : '6.'}; } }
      ${hi ? `if(uAp>0.){ float z=vz(depth), C=clamp(abs(z-uF)/max(z,.01)*uAp,0.,.022); bl=C; vec3 s=c; float t=1., r=.0011; vec2 as=vec2(resolution.y/resolution.x,1.); for(int i=0;i<34;i++){ float a=float(i)*2.39996+j*6.283, R=sqrt((float(i)+.5)/34.)*.022; vec2 o=vec2(cos(a),sin(a))*R*as; float zs=vz(readDepth(uv+o)), cs=clamp(abs(zs-uF)/max(zs,.01)*uAp,0.,.022); if(zs>z+.02*z) cs=min(cs,C*1.6); float m=smoothstep(R-.0025,R+.0025,cs); vec3 k=min(texture2D(inputBuffer,uv+o).rgb,vec3(18.)); float b=1.+max(0.,dot(k,vec3(.33))-1.)*1.4; s+=k*m*b; t+=m*b; } c=mix(c,s/t,smoothstep(.0008,.003,max(C,t>1.5?.003:0.))); }
      { vec3 s=vec3(0.); for(int i=1;i<=9;i++){ float x=(float(i)-.5+j)*(float(i)*.0048+.004), w=exp(-float(i)*.30); s+=(max(vec3(0.),min(texture2D(inputBuffer,uv+vec2(x,0.)).rgb,vec3(20.))-1.7)+max(vec3(0.),min(texture2D(inputBuffer,uv-vec2(x,0.)).rgb,vec3(20.))-1.7))*w; } c+=s*uSt*vec3(.62,.80,1.25); }` : ''}
      // tinta: contorno que engorda en la silueta y afina en los pliegues, con el pulso temblón de lo dibujado a mano
      if(uInk>0.){ float z=vz(depth); if(z<170.){ float w=resolution.y/1080.*(1.25+.9*smoothstep(60.,4.,z)); vec2 px=vec2(w)/resolution, wb=(vec2(ign(floor(uv*resolution/9.)+floor(uJ/5.)*7.),ign(floor(uv*resolution/11.)+floor(uJ/5.)*13.))-.5)*px*.7; vec2 q=uv+wb;
        float a=vz(readDepth(q+vec2(px.x,0.))),b=vz(readDepth(q-vec2(px.x,0.))),d=vz(readDepth(q+vec2(0.,px.y))),e=vz(readDepth(q-vec2(0.,px.y))),f=vz(readDepth(q+px)),g=vz(readDepth(q-px)); float m=max(max(max(a,b),max(d,e)),max(f,g)); float sil=smoothstep(.035,.09,(m-z)/z); float cr=smoothstep(.006,.022,(max(abs(a+b-2.*z),max(abs(d+e-2.*z),abs(f+g-2.*z))))/z)*.6; float k=max(sil,cr)*(1.-smoothstep(60.,170.,z)*.8)*(1.-clamp(lv*45.,0.,.85))*(1.-smoothstep(.001,.006,bl))*uInk; ek=max(sil,cr)*(1.-smoothstep(90.,170.,z)); c=mix(c,c*.10+vec3(.012,.004,.004),k*.86); } }
      if(uVin>0.){ vec2 q=(uv-.5)*vec2(1.25,1.5); c*=mix(1.,smoothstep(.92,.42,length(q)+(n2(uv*7.)-.5)*.08),uVin); }
      if(uImp>.5) c=impacto(uv,c,ek);
      outputColor=vec4(c,inputColor.a); }`;
  let e; try { e = new P.Effect('Lente', frag, { attributes: P.EffectAttribute.DEPTH | P.EffectAttribute.CONVOLUTION, uniforms: new Map(Object.entries(U)) }); g.composer.addPass(new P.EffectPass(g.cam, e), 1); } catch (x) { console.warn('lente:', x); return { set() {}, focus() {} }; }
  const VP = new T.Matrix4(), last = new T.Vector3(), dir = new T.Vector3(), ld = new T.Vector3(); let first = true, lt = 0, lf = 0;
  return { impacto(m, x = .5, y = .5, s = 0) { U.uImp.value = m; U.uIc.value.set(x, y); U.uIs.value = s % 97; }, vineta(k) { U.uVin.value = k; }, ink(k) { U.uInk.value = k; }, focus(d, a = 0) { U.uF.value = d; U.uAp.value = a; }, streak(k) { U.uSt.value = k; },
    set(cam, t, k = 1) { cam.updateMatrixWorld(); VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uIV.value.copy(VP).invert(); cam.getWorldDirection(dir); const dt = Math.max(1 / 240, Math.abs(t - lt)), cut = first || last.distanceTo(cam.position) > Math.max(1.2, 95 * dt) || ld.dot(dir) < Math.cos(Math.min(.5, 9 * dt)) || Math.abs(lf - cam.fov) > 6; if (!this.prev) this.prev = new T.Matrix4(); U.uPV.value.copy(cut ? VP : this.prev); U.uMB.value = k * Math.min(1.4, .5 * (1 / 48) / dt * 1.6); this.prev.copy(VP); last.copy(cam.position); ld.copy(dir); lt = t; lf = cam.fov; first = false; U.uJ.value = (U.uJ.value + 1) % 64; } };
}
