// El dragón en la órbita: el mismo de la cascada (animations/dragon), a su tamaño, aguantando la respiración. La postura de cada segundo la da movimiento.js, dragon(s).
//   const D = creaDragon(T, S, gltf); escena.add(D.grupo); D.pon(estado)
//   estado: { clip, t, cabeza: [x, y, z] dónde queda la cabeza, en metros, q: giro del cuerpo, mira: [x, y, z] | null, aire: mofletes, de 0 a 1.4, boca: giro de la mandíbula, rojo: 0 a 1,
//             brazo: hacia dónde va cada tramo de la pata derecha, tres direcciones, alza: cuánto se levanta el hombro (queda fuera de cuadro), fuerza: 0 a 1 }
/** Giro de la mandíbula con la boca cerrada, en radianes. Los mofletes (la forma «mofletes» del GLB) están pensados así. */
export const CERRADA = -.462;
export function creaDragon(T, S, gltf) {
  const grupo = gltf.scene, h = {}, mez = new T.AnimationMixer(grupo), clips = {}, U = { rojo: S.uniform(0) }, mallas = [];
  for (const a of gltf.animations) { const c = clips[a.name] = mez.clipAction(a); c.play(); c.setEffectiveWeight(0); }
  grupo.traverse((o) => { h[o.name] ??= o; if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; const m = o.material; for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    if (m.name === 'ala') return;
    mallas.push(o);
    const n = new T.MeshStandardNodeMaterial(); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'roughness', 'metalness']) n[k] = m[k]; n.normalScale.copy(m.normalScale); n.name = 'cuerpo';
    const cara = S.smoothstep(5.0, 6.1, S.positionGeometry.z), c = S.texture(m.map).rgb; n.colorNode = S.vec4(S.mix(c.mul(1.9), S.vec3(S.luminance(c)).mul(S.vec3(5.2, 1.0, .8)).add(S.vec3(.05, .0, .0)), cara.mul(U.rojo).mul(.55)), 1); o.material = n; });
  const v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), YO = new T.Quaternion();
  const gira = (b, q) => { b.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(q).multiply(q2); b.quaternion.premultiply(q3); b.updateMatrixWorld(true); };
  const apunta = (b, hijo, d, k) => { b.getWorldPosition(v1); hijo.getWorldPosition(v2); v2.sub(v1).normalize(); v1.set(...d).normalize(); q1.setFromUnitVectors(v2, v1); gira(b, q1.slerp(YO, 1 - k)); };
  const huesos = Object.values(h).filter((o) => o.isBone), limpio = huesos.map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
  const quieta = h.mandibula.quaternion.clone();
  return { grupo,
    pon(e) {
      grupo.visible = !!e; if (!e) return; for (let i = 0; i < limpio.length; i++) { const l = limpio[i]; l[0].position.copy(l[1]); l[0].quaternion.copy(l[2]); l[0].scale.copy(l[3]); }
      for (const k in clips) clips[k].setEffectiveWeight(k === e.clip ? 1 : 0); mez.setTime(e.t); grupo.position.set(0, 0, 0); grupo.quaternion.set(...e.q); grupo.updateMatrixWorld(true);
      const n = h.cabeza.getWorldPosition(v1); grupo.position.set(e.cabeza[0] - n.x, e.cabeza[1] - n.y, e.cabeza[2] - n.z); grupo.updateMatrixWorld(true);
      if (e.mira) { // el cuello pone una parte y la cabeza el resto
        for (const [b, k] of [['cuello3', .25], ['cuello4', .35], ['cabeza', 1]]) { h.cabeza.getWorldQuaternion(q1); v2.set(0, 0, 1).applyQuaternion(q1); h.cabeza.getWorldPosition(v1); v1.set(e.mira[0] - v1.x, e.mira[1] - v1.y, e.mira[2] - v1.z).normalize(); q1.setFromUnitVectors(v2, v1); gira(h[b], q1.slerp(YO, 1 - k)); } }
      if (e.brazo) { const L = 'D', b1 = h['pataB1' + L]; if (e.alza) { b1.getWorldPosition(v1).addScaledVector(v2.set(...e.alza), e.fuerza); b1.position.copy(b1.parent.worldToLocal(v1)); b1.updateMatrixWorld(true); } apunta(h['pataB1' + L], h['pataB2' + L], e.brazo[0], e.fuerza); apunta(h['pataB2' + L], h['pataB3' + L], e.brazo[1], e.fuerza); apunta(h['pataB3' + L], h['pataBp' + L], e.brazo[2], e.fuerza); }
      if (e.boca !== undefined) { h.mandibula.quaternion.copy(quieta); h.mandibula.rotateX(e.boca); }
      grupo.updateMatrixWorld(true); for (const m of mallas) m.morphTargetInfluences[0] = e.aire; U.rojo.value = e.rojo ?? 0;
    } };
}
