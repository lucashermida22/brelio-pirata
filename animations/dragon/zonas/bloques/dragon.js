// El dragón dentro del mundo de cubos (WebGL2): lee el .glb con sus clips, lo mueve con sus huesos y lo ilumina con el mismo sol, cielo y sombras que los bloques.
const TIPO = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array, 5121: Uint8Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const PIEL = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aT;layout(location=3)in vec2 aU;layout(location=4)in uvec4 aJ;layout(location=5)in vec4 aW;uniform highp sampler2D tH;uniform mat4 M;uniform mat4 mundo;
mat4 hueso(uint i,int f){int x=int(i)*4;return mat4(texelFetch(tH,ivec2(x,f),0),texelFetch(tH,ivec2(x+1,f),0),texelFetch(tH,ivec2(x+2,f),0),texelFetch(tH,ivec2(x+3,f),0));}
mat4 piel(int f){return hueso(aJ.x,f)*aW.x+hueso(aJ.y,f)*aW.y+hueso(aJ.z,f)*aW.z+hueso(aJ.w,f)*aW.w;}`
const por = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s } return r }
const trs = (t, q, s) => { const [x, y, z, w] = q; return new Float32Array([(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]) }

export class Dragon {
  static async trae(ruta, S) { const r = await fetch(ruta); if (!r.ok) return null; const d = new Dragon(S); await d.monta(await r.arrayBuffer()); return d }
  constructor(S) {
    this.S = S; const { COMUN, SOM } = S.trozos
    this.P = S.programa(PIEL + `uniform mat4 antes,MA0;out vec3 vW,vN,vC,vD;out vec4 vT;out vec2 vU;void main(){mat4 k=piel(0);vec4 p=mundo*k*vec4(aP,1.);mat3 m=mat3(mundo)*mat3(k);vW=p.xyz;vN=m*aN;vT=vec4(m*aT.xyz,aT.w);vU=aU;gl_Position=M*p;vC=(MA0*vec4(p.xyz,1.)).xyw;vD=(antes*piel(1)*vec4(aP,1.)).xyw;}`,
      COMUN + SOM + `uniform sampler2D tCol,tNor,tMat;uniform float ala,blando,cielos;in vec3 vW,vN,vC,vD;in vec4 vT;in vec2 vU;layout(location=0)out vec4 o;layout(location=1)out vec4 oN;layout(location=2)out vec4 oM;
void main(){vec4 t=texture(tCol,vU);vec3 mr=texture(tMat,vU).rgb,al=pow(t.rgb,vec3(2.2));vec3 n0=normalize(vN);if(!gl_FrontFacing)n0=-n0;vec3 tg=normalize(vT.xyz-n0*dot(vT.xyz,n0)),b=cross(n0,tg)*vT.w,m=texture(tNor,vU).xyz*2.-1.;vec3 n=normalize(tg*m.x+b*m.y+n0*m.z);float d=length(vW);vec3 dir=vW/d;
 float a=ign(gl_FragCoord.xy)*6.2832,s=0.;vec3 p=vW+n0*(.10+d*.0008),x=normalize(cross(sol,vec3(.3,.9,.2))),y=cross(x,sol);for(int i=0;i<6;i++){float k=sqrt((float(i)+.5)/6.),q=a+float(i)*2.39996;s+=una(p+(x*cos(q)+y*sin(q))*k*.09*blando);}s=s/6.*nubSom(vW);
 float nl=dot(n,sol),ru=max(mr.g,.28),oc=mr.r;vec3 h=normalize(sol-dir);float nh=max(dot(n,h),0.),nv=max(dot(n,-dir),.001),a2=ru*ru*ru*ru,D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)),F=.04+.96*pow(1.-max(dot(h,-dir),0.),5.),k=ru*ru*.5,G=1./((nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k)*4.);
 vec3 dif=luz*max(nl,0.)*s;if(ala>.5)dif+=luz*max(-nl,0.)*s*t.a*vec3(1.5,.75,.45)*1.3;vec3 A=mix(amb*.62+borde*.35,amb*1.05+arriba*.5,.5+.5*n.y)*oc*cielos+luz*max(sol.y,.12)*vec3(.17,.16,.09)*(.62-.38*n.y)*cielos;vec3 r=reflect(dir,n);
 vec3 c=al*(dif+A)+luz*max(nl,0.)*s*D*G*F*PI*.32+cielo(vec3(r.x,abs(r.y),r.z))*(.03+.5*pow(1.-nv,5.))*(1.-ru*.75)*oc*cielos;o=vec4(min(c,vec3(60.)),clamp(dot(al*A,vec3(1.))/max(dot(c,vec3(1.)),1e-4),0.,1.));oN=vec4(n0*.5+.5,1.);oM=vec4((vC.xy/vC.z-vD.xy/vD.z)*.5,1.,1.);}`)
    this.PS = S.programa(PIEL + `void main(){gl_Position=M*mundo*piel(0)*vec4(aP,1.);}`, `void main(){}`)
  }
  async monta(b) {
    const { gl } = this.S, dv = new DataView(b), n = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), bin = 28 + n
    const lee = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = bin + (v.byteOffset || 0) + (a.byteOffset || 0), k = a.count * N[a.type], C = TIPO[a.componentType]; return new C(b.slice(o, o + k * C.BYTES_PER_ELEMENT)) }
    const im = await Promise.all(j.images.map(i => { const v = j.bufferViews[i.bufferView]; return createImageBitmap(new Blob([new Uint8Array(b, bin + (v.byteOffset || 0), v.byteLength)], { type: i.mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) }))
    const fot = im.map(q => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); q.close(); return t }), de = r => { const t = j.textures[r.index]; return fot[t.source ?? t.extensions.EXT_texture_webp.source] }
    this.partes = j.meshes[0].primitives.map(p => { const v = gl.createVertexArray(); gl.bindVertexArray(v); ['POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].forEach((k, i) => { const d = lee(p.attributes[k]), q = N[j.accessors[p.attributes[k]].type]; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); if (i === 4) gl.vertexAttribIPointer(i, q, gl.UNSIGNED_SHORT, 0, 0); else gl.vertexAttribPointer(i, q, gl.FLOAT, false, 0, 0) }); const d = Uint32Array.from(lee(p.indices)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d, gl.STATIC_DRAW); const m = j.materials[p.material], r = m.pbrMetallicRoughness; return { v, n: d.length, ala: m.doubleSided ? 1 : 0, c: de(r.baseColorTexture), nn: de(m.normalTexture), m: de(r.metallicRoughnessTexture) } }); gl.bindVertexArray(null)
    const s = j.skins[0]; this.hu = s.joints; this.inv = lee(s.inverseBindMatrices); this.nodos = j.nodes.map(q => ({ t: q.translation || [0, 0, 0], r: q.rotation || [0, 0, 0, 1], s: q.scale || [1, 1, 1] })); this.orden = []; const baja = (i, p) => { this.orden.push([i, p]); (j.nodes[i].children || []).forEach(h => baja(h, i)) }; j.scenes[j.scene || 0].nodes.forEach(i => baja(i, -1))
    this.clips = {}; for (const a of j.animations) { const e = new Map(), q = i => { if (!e.has(i)) e.set(i, lee(i)); return e.get(i) }; const c = a.channels.map(h => ({ i: h.target.node, q: { translation: 't', rotation: 'r', scale: 's' }[h.target.path], T: q(a.samplers[h.sampler].input), V: q(a.samplers[h.sampler].output) })); this.clips[a.name] = { c, dur: Math.max(...c.map(h => h.T[h.T.length - 1])) } }
    this.tH = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tH); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.hu.length * 4, 2); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); this.dat = new Float32Array(this.hu.length * 32); this.vivo = false
  }
  postura(clip, t) {
    const c = this.clips[clip], X = this.nodos.map(q => ({ ...q })); t = (t % c.dur + c.dur) % c.dur
    for (const { i, q, T, V } of c.c) { const k = q === 'r' ? 4 : 3; let a = 0, b = T.length - 1; while (b - a > 1) { const m = a + b >> 1; if (T[m] <= t) a = m; else b = m } const f = Math.min(1, Math.max(0, (t - T[a]) / (T[b] - T[a] || 1))), r = []; let s = 1; if (k === 4) { let d = 0; for (let e = 0; e < 4; e++) d += V[a * 4 + e] * V[b * 4 + e]; if (d < 0) s = -1 } for (let e = 0; e < k; e++) r.push(V[a * k + e] * (1 - f) + V[b * k + e] * f * s); if (k === 4) { const l = Math.hypot(...r); for (let e = 0; e < 4; e++) r[e] /= l } X[i][q] = r }
    return X
  }
  /** mezclas: [[clip, segundo, peso], …]; donde: matriz del mundo (con traslado absoluto, en doble precisión) */
  pon(mezclas, donde) {
    const P = mezclas.map(([c, t]) => this.postura(c, t)); let X = P[0]; const tot = mezclas.reduce((s, q) => s + q[2], 0)
    if (P.length > 1) X = X.map((n0, i) => { const r = { t: [0, 0, 0], r: [0, 0, 0, 0], s: [0, 0, 0] }; P.forEach((p, k) => { const w = mezclas[k][2] / tot, q = p[i]; let d = 0; for (let e = 0; e < 4; e++) d += q.r[e] * n0.r[e]; for (let e = 0; e < 3; e++) { r.t[e] += q.t[e] * w; r.s[e] += q.s[e] * w } for (let e = 0; e < 4; e++) r.r[e] += q.r[e] * w * (d < 0 ? -1 : 1) }); const l = Math.hypot(...r.r); r.r = r.r.map(v => v / l); return r })
    const M = []; for (const [i, p] of this.orden) { const m = trs(X[i].t, X[i].r, X[i].s); M[i] = p < 0 ? m : por(M[p], m) }
    const L = this.hu.length * 16; this.dat.copyWithin(L, 0, L); this.hu.forEach((h, i) => this.dat.set(por(M[h], this.inv.subarray(i * 16, i * 16 + 16)), i * 16)); if (!this.vivo) this.dat.copyWithin(L, 0, L)
    this.antes = this.vivo ? this.donde : donde; this.donde = donde; this.vivo = true; const { gl } = this.S; gl.bindTexture(gl.TEXTURE_2D, this.tH); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.hu.length * 4, 2, gl.RGBA, gl.FLOAT, this.dat)
  }
  rel(m, o) { const r = Float32Array.from(m); for (let i = 0; i < 3; i++) r[12 + i] = m[12 + i] - o[i]; return r }
  sombra(M, o) { const { gl } = this.S, { p, u } = this.PS; gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tH); gl.uniform1i(u.tH, 0); gl.uniformMatrix4fv(u.M, false, M); gl.uniformMatrix4fv(u.mundo, false, this.rel(this.donde, o)); gl.disable(gl.CULL_FACE); for (const q of this.partes) { gl.bindVertexArray(q.v); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0) } gl.enable(gl.CULL_FACE) }
  opaco(o, M0, pas) {
    const { S } = this, { gl } = S, w = this.rel(this.donde, o), an = pas ? por(pas.M, this.rel(this.antes, pas.o)) : por(M0, w)
    gl.disable(gl.CULL_FACE); for (const q of this.partes) { S.usa(this.P, { tH: this.tH, tCol: q.c, tNor: q.nn, tMat: q.m }, { mundo: w, antes: an, MA0: M0, ala: q.ala, cielos: 1 }); gl.bindVertexArray(q.v); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0) } gl.enable(gl.CULL_FACE)
  }
}

/** Vuelta alrededor de un sitio: { M, mezclas, p, v }. Bate las alas al subir y planea al bajar. */
export function vuelta(c, radio, t, { vel = 17, alto = 8, fase = 0 } = {}) {
  const w = vel / radio, en = s => { const a = fase + s * w; return [c[0] + Math.sin(a) * radio, c[1] + Math.sin(a * 2 + 1) * alto, c[2] + Math.cos(a) * radio] }, p = en(t), q = en(t + .05), r = en(t - .05), v = [0, 1, 2].map(i => (q[i] - r[i]) * 10), l = Math.hypot(...v), f = v.map(x => x / l), sube = f[1]
  const giro = -Math.atan(vel * vel / radio / 9.8) * .9; let x = [f[2], 0, -f[0]]; const lx = Math.hypot(...x); x = x.map(k => k / lx); let y = [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]]; const co = Math.cos(giro), se = Math.sin(giro), X = x.map((k, i) => k * co + y[i] * se), Y = y.map((k, i) => k * co - x[i] * se)
  const bate = Math.min(1, Math.max(0, .55 + sube * 5)); return { M: [...X, 0, ...Y, 0, ...f, 0, ...p, 1], mezclas: [['planea', t, 1.001 - bate], ['vuela', t, bate + .001]], p, f }
}
